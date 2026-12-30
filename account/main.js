import {GoogleAuthProvider, signInWithPopup, reauthenticateWithPopup, reauthenticateWithCredential, deleteUser} from 'firebase/auth';
import {open, watch} from './core.js';
import * as S from './secret.js';
const K = window.KIT, M = window.BEES, page = document.querySelector('#page'), auth = open(true);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const inApp = /Instagram|FBAN|FBAV|Line\/|; wv\)/.test(navigator.userAgent);
const QUESTIONS = ['What was the name of your first pet?', 'Which street did you live on as a child?', 'What was your first school called?', 'What did your family call you as a child?', 'Which dish does someone at home cook best?'];
let user = null, me = null, orders = null, view = location.hash === '#new' ? 'new' : 'in', said = '', busy = false, hold = false, timer = 0, asked = '', shown = '';
const keep = {}; // what is typed, so a message doesn't clear the form
const box = (() => { try { return JSON.parse(localStorage.getItem('bees-box')) || {}; } catch { return {}; } })();
const val = (id, v = '') => esc(keep[id] ?? v), get = id => (document.getElementById(id)?.value ?? '').trim(), raw = id => document.getElementById(id)?.value ?? '';
const input = (id, label, attrs, v) => `<label for="${id}">${label}</label><input id="${id}" ${attrs} value="${val(id, v)}">`;
const pass = (id, label, auto) => `<label for="${id}">${label}</label><div class="peek"><input id="${id}" type="password" autocomplete="${auto}" maxlength="100" value="${val(id)}"><button type="button" data-do="peek" data-for="${id}" aria-pressed="false">Show</button></div>`;
const secret = () => { const own = keep.q === 'own'; return `<label for="q">Secret question</label><select id="q"><option value="">Choose a question</option>${QUESTIONS.map(q => `<option ${keep.q === q ? 'selected' : ''}>${q}</option>`).join('')}<option value="own" ${own ? 'selected' : ''}>Write my own question</option></select>
<div id="ownbox" ${own ? '' : 'hidden'}>${input('own', 'Your question', 'maxlength="120"')}</div>${input('answer', 'Your answer', 'maxlength="100" autocomplete="off" autocapitalize="none"')}<p class="help">This is how you get back in if you forget your password. Pick something only you know. Anyone who types your username can see the question.</p>`; };
const google = () => !M.google ? '' : inApp ? '<p class="notice">To use Google, open this page in Chrome or Safari. A username works right here.</p>' : `<button type="button" class="add outline" data-do="google"><svg viewBox="0 0 48 48" width="22" height="22" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.600c0-1.600-.2-3.100-.4-4.600H24v9h12.900c-.6 3-2.200 5.500-4.700 7.200l7.700 6C44.400 38 47 31.900 47 24.600z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600l8-6.200z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.500-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>Continue with Google</button><p class="or"><span>or</span></p>`;
const status = () => `<p id="said" role="status">${esc(said)}</p>`;

function outside() {
  if (view === 'new') return `<h1>Create your login</h1><p class="sub">Save your details, see your orders and order again in a few taps.</p>${google()}
<form data-form="new">${input('name', 'Username', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}<p class="help">3 to 20 letters, numbers or _.</p>${pass('pass', 'Password', 'new-password')}<p class="help">At least 8 characters.</p>${secret()}<button class="add dark">Create login</button>${status()}</form>
<button class="line" data-do="view" data-view="in">I already have a login</button>`;
  if (view === 'lost') return `<h1>Reset your password</h1>${asked ? `<p class="sub">${esc(asked)}</p><form data-form="reset">${input('answer', 'Your answer', 'maxlength="100" autocomplete="off" autocapitalize="none"')}${pass('next', 'New password', 'new-password')}<p class="help">At least 8 characters.</p><button class="add dark">Save new password</button>${status()}</form>`
    : `<p class="sub">We’ll ask your secret question.</p><form data-form="lost">${input('name', 'Username', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}<button class="add dark">Continue</button>${status()}</form>`}
<p class="help">If you used Google, go back and choose Continue with Google. If you can’t remember your answer, <a href="${esc(K.wa(M.whatsapp, 'Hi Bee’s! I can’t log in to the website.'))}" target="_blank" rel="noopener">message us on WhatsApp</a>. You can always order without a login.</p><button class="line" data-do="view" data-view="in">Back to log in</button>`;
  return `<h1>Log in</h1><p class="sub">See your orders and order again.</p>${google()}
<form data-form="in">${input('name', 'Username', 'maxlength="20" autocomplete="username" autocapitalize="none" spellcheck="false"')}${pass('pass', 'Password', 'current-password')}<button class="add dark">Log in</button>${status()}</form>
<button class="line" data-do="view" data-view="lost">I forgot my password</button><button class="line" data-do="view" data-view="new">Create a login</button>`;
}
const LABEL = {new: 'Received. We’re checking the date.', confirmed: 'Confirmed. Please pay to book it.', paid: 'Paid and booked', ready: 'On its way', done: 'Delivered', declined: 'We couldn’t take this order', cancelled: 'Cancelled'}, OVER = ['done', 'declined', 'cancelled'];
const word = o => o.status === 'confirmed' && o.paidClaim ? 'We’re checking your payment' : o.mode === 'pickup' && o.status === 'ready' ? 'Ready to pick up' : o.mode === 'pickup' && o.status === 'done' ? 'Collected' : LABEL[o.status] || 'We can’t show the status right now';
const at = o => ['new', 'confirmed', 'paid', 'ready', 'done'].indexOf(o.status);
const card = o => `<article class="card"><header><h3>${K.day(o.date)}</h3><span>${K.code(o.id)}</span></header><p class="state ${o.status === 'confirmed' && !o.paidClaim ? 'hot' : ''}">${word(o)}</p>
${OVER.includes(o.status) || at(o) < 0 ? '' : `<div class="bar" aria-hidden="true">${[0, 1, 2, 3, 4].map(i => `<i class="${i <= at(o) ? 'on' : ''}"></i>`).join('')}</div>`}
<p>${K.lines(o.items).map(i => `${i.q} x ${esc(i.n)}${i.d ? ` <small>(${esc(i.d)})</small>` : ''}`).join('<br>')}</p><p><b>${K.rs(o.total + (o.delivery || 0))}</b>${o.delivery === undefined && o.mode === 'delivery' && !OVER.includes(o.status) ? ' before delivery' : ''}</p>
<div class="row"><a class="pill" href="order.html#${o.id}">${o.status === 'confirmed' && !o.paidClaim ? 'Pay now' : 'See order'}</a><button class="pill" data-do="again" data-id="${o.id}">Order again</button></div></article>`;
function inside() {
  const name = S.nameOf(user), first = String(me.name || user.displayName || name || '').split(' ')[0];
  if (!me.phone) return `<h1>Hi${first ? ' ' + esc(first) : ''}</h1><p class="sub">Add your details once and we’ll fill them in for you.</p>${details()}<button class="line" data-do="out">Log out</button>`;
  const live = orders?.filter(o => !OVER.includes(o.status)) || [], old = orders?.filter(o => OVER.includes(o.status)) || [];
  return `<h1>Hi ${esc(first)}</h1>${status()}
<h2>Current orders</h2>${!orders ? '<p>Loading your orders</p>' : live.map(card).join('') || '<p>Nothing on the way right now.</p><a class="add wa" href="./#menu">See the menu</a>'}
${old.length ? `<h2>Previous orders</h2>${old.map(card).join('')}` : ''}
<details ${view === 'details' ? 'open' : ''}><summary data-do="fold" data-view="details">My details</summary>${details()}</details>
${name ? `<details ${view === 'pass' ? 'open' : ''}><summary data-do="fold" data-view="pass">Password and secret question</summary><form data-form="pass"><p>Your username is <b>${esc(name)}</b></p>${pass('pass', 'Password you use now', 'current-password')}${pass('next', 'New password (leave empty to keep it)', 'new-password')}${secret()}<button class="add dark">Save</button></form></details>` : ''}
<details ${view === 'gone' ? 'open' : ''}><summary data-do="fold" data-view="gone">Delete my login</summary><form data-form="gone"><p>This deletes your login and saved details. We keep the orders you placed, so we can still deliver them.</p>${name ? pass('bye', 'Your password', 'current-password') : ''}<button class="add dark">Delete my login</button></form></details>
<button class="line" data-do="out">Log out</button>`;
}
const details = () => `<form data-form="details">${input('who', 'Your name', 'maxlength="60" autocomplete="name"', me.name || user.displayName || box.who)}${input('phone', 'WhatsApp number', 'type="tel" inputmode="tel" maxlength="20" autocomplete="tel"', me.phone || box.phone)}<label for="address">Address (optional)</label><textarea id="address" rows="3" maxlength="300" autocomplete="street-address">${val('address', me.address || box.address)}</textarea>${input('area', 'Area and pincode (optional)', 'maxlength="80"', me.area || box.area)}<button class="add dark">Save my details</button>${me.phone ? '' : status()}</form>`;
function draw() {
  const a = document.activeElement?.id; page.innerHTML = user && me ? inside() : user ? '<p class="wait">Loading your account</p>' : outside(); shown = JSON.stringify(orders);
  if (a) document.getElementById(a)?.focus({preventScroll: true});
}
const wipe = () => { for (const k in keep) delete keep[k]; };

/* ---------- orders ---------- */
async function load() {
  clearTimeout(timer); const uid = user?.uid; if (!uid || !me?.phone) return;
  try {
    const list = (await K.myOrders(uid)).sort((a, b) => String(b.created).localeCompare(a.created)).slice(0, 60), was = Object.fromEntries((orders || []).map(o => [o.id, o]));
    const full = await Promise.all(list.map(async o => was[o.id] && OVER.includes(was[o.id].status) ? was[o.id] : {...o, ...await K.get('track/' + o.id).catch(() => null)}));
    if (user?.uid !== uid) return; orders = full; if (JSON.stringify(orders) !== shown && !typing()) draw();
  } catch { if (!orders) { said = 'Your orders didn’t load. Check your internet.'; draw(); } }
  if (!document.hidden) timer = setTimeout(load, 15000);
}
const typing = () => /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
// orders placed on this phone before logging in, if they have the same phone number
async function collect() { let n = 0; for (const id of K.mine()) if (await K.commit([K.change('orders/' + id, {uid: user.uid})]).catch(() => 0) === 200) n++; return n; }
async function enter(u) {
  user = u; if (hold) return; me = null; orders = null; clearTimeout(timer); draw(); if (!u) return;
  try { me = await K.get('customers/' + u.uid) || {}; } catch { said = 'Your account didn’t load. Check your internet and reload the page.'; me = null; page.innerHTML = `<h1>That didn’t load</h1>${status()}<button class="line" data-do="out">Log out</button>`; return; }
  draw(); if (me.phone) { load(); collect().then(n => n && load()); }
}

/* ---------- actions ---------- */
const NOPE = 'That username or password isn’t right.', WRONG = {'auth/user-not-found': NOPE, 'auth/wrong-password': NOPE, 'auth/invalid-credential': NOPE, 'auth/email-already-in-use': 'That username is taken. Try another one.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/network-request-failed': 'No internet. Try again when you’re connected.', 'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site and try again.', 'auth/popup-closed-by-user': '', 'auth/cancelled-popup-request': '', 'auth/operation-not-allowed': 'Google login isn’t available yet. Please create a username.', wrong: 'That answer doesn’t match. You have 5 tries a day.', locked: 'Too many tries today. Try again tomorrow, or message us on WhatsApp.'};
const problem = e => { const c = e?.code || e; if (!(c in WRONG)) console.error(e); return WRONG[c] ?? 'That didn’t work. Check your internet and try again.'; };
class Stop extends Error { constructor(text, id) { super(text); this.id = id; } }
const need = (ok, text, id) => { if (!ok) throw new Stop(text, id); };
function theSecret() { const q = raw('q') === 'own' ? get('own') : raw('q'); need(q, 'Choose a secret question.', raw('q') === 'own' ? 'own' : 'q'); need(S.cleanAnswer(raw('answer')).length >= 3, 'Your answer needs at least 3 letters.', 'answer'); return [q, raw('answer')]; }
const forms = {
  async in() { const n = S.cleanName(raw('name')); need(S.okName(n), 'Enter your username.', 'name'); need(raw('pass'), 'Enter your password.', 'pass'); await S.logIn(auth, n, raw('pass')); wipe(); said = ''; },
  async new() {
    const n = S.cleanName(raw('name')), p = raw('pass'); need(S.okName(n), 'Use 3 to 20 letters, numbers or _ for your username.', 'name'); need(p.length >= 8, 'Use at least 8 characters for your password.', 'pass'); need(p.toLowerCase() !== n, 'Your password can’t be your username.', 'pass');
    const s = theSecret(); need(S.cleanAnswer(s[1]) !== S.cleanAnswer(p), 'Your answer can’t be your password.', 'answer');
    hold = true; let ok; try { ok = await S.signUp(auth, n, p, ...s); } finally { hold = false; }
    wipe(); view = ''; said = ok ? '' : 'Your login works, but your secret question wasn’t saved. Add it again under Password and secret question.'; await enter(auth.currentUser);
  },
  async lost() { const n = S.cleanName(raw('name')); need(S.okName(n), 'Enter your username.', 'name'); const q = await S.question(n); need(q, 'We can’t find that username.', 'name'); keep.name = n; asked = q; said = ''; },
  async reset() { need(raw('answer').trim(), 'Type your answer.', 'answer'); need(raw('next').length >= 8, 'Use at least 8 characters for your password.', 'next'); hold = true; try { await S.reset(auth, keep.name, raw('answer'), raw('next')); } finally { hold = false; } wipe(); asked = ''; view = ''; said = 'Your new password is saved.'; await enter(auth.currentUser); },
  async details() {
    const o = {name: get('who'), phone: K.phone(raw('phone')), address: get('address'), area: get('area'), username: S.nameOf(user)}, first = !me.phone; need(o.name, 'Tell us your name.', 'who'); need(o.phone, 'Enter a 10-digit Indian mobile number.', 'phone');
    const r = await K.commit([K.put('customers/' + user.uid, o)]); if (r !== 200) throw r; me = o; wipe(); view = '';
    try { localStorage.setItem('bees-box', JSON.stringify({...JSON.parse(localStorage.getItem('bees-box') || '{}'), who: o.name, phone: o.phone, address: o.address, area: o.area})); } catch { /* private window */ }
    const n = await collect(); said = first && n ? `Saved. We added ${n === 1 ? 'the order' : `the ${n} orders`} you placed on this phone.` : 'Your details are saved.'; load();
  },
  async pass() { need(raw('pass'), 'Enter the password you use now.', 'pass'); need(!raw('next') || raw('next').length >= 8, 'Use at least 8 characters for your password.', 'next'); await S.change(auth, raw('pass'), raw('next'), ...theSecret()); wipe(); view = ''; said = 'Saved.'; },
  async gone() {
    const name = S.nameOf(user), u = user; if (name) { need(raw('bye'), 'Enter your password.', 'bye'); await S.logIn(auth, name, raw('bye')); } else await reauthenticateWithPopup(u, new GoogleAuthProvider());
    if (name) await S.forget(name); const r = await K.commit([K.drop('customers/' + u.uid)]); if (r !== 200) throw r; await deleteUser(auth.currentUser); wipe(); view = 'in'; said = 'Your login is deleted.';
  },
};
const acts = {
  view: d => { view = d.view; asked = ''; said = ''; delete keep.pass; delete keep.answer; delete keep.next; }, fold: d => { view = view === d.view ? '' : d.view; wipe(); },
  peek: null, async google() { const g = new GoogleAuthProvider(); g.setCustomParameters({prompt: 'select_account'}); await signInWithPopup(auth, g); said = ''; }, async out() { await S.signOut(auth); wipe(); view = 'in'; said = ''; },
  again: d => { K.again(orders.find(o => o.id === d.id).items); location.href = './#order'; },
};
async function run(f, b) {
  if (busy) return; busy = true; let focus; const t = b?.textContent; if (b?.matches('.dark')) { b.disabled = true; b.textContent = 'One moment'; }
  try { await f(); } catch (e) { said = e instanceof Stop ? e.message : problem(e); focus = e.id; }
  busy = false; if (b) { b.disabled = false; b.textContent = t; } draw();
  if (focus) document.getElementById(focus)?.focus(); if (said) document.querySelector('#said')?.scrollIntoView({block: 'nearest'});
}
page.addEventListener('click', e => {
  const b = e.target.closest('[data-do]'); if (!b) return; if (b.matches('summary')) e.preventDefault();
  if (b.dataset.do === 'peek') { const i = document.getElementById(b.dataset.for), on = i.type === 'password'; i.type = on ? 'text' : 'password'; b.textContent = on ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', on); return; }
  run(() => acts[b.dataset.do](b.dataset), b.matches('.add') ? b : null);
});
page.addEventListener('input', e => { if (e.target.id) keep[e.target.id] = e.target.value; if (e.target.id === 'q') document.querySelector('#ownbox').hidden = e.target.value !== 'own'; });
page.addEventListener('submit', e => { e.preventDefault(); run(forms[e.target.dataset.form], e.target.querySelector('.add')); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
watch(auth, enter);

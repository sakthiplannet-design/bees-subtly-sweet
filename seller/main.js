import {initializeApp} from 'firebase/app';
import {getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut} from 'firebase/auth';
import {getFirestore, connectFirestoreEmulator, collection, doc, getDoc, setDoc, onSnapshot, writeBatch, deleteField} from 'firebase/firestore';
const M = window.BEES, K = window.KIT, EMU = window.BEES_EMU, app = document.querySelector('#app');
const fb = initializeApp({apiKey: M.db.key, projectId: M.db.project, authDomain: M.db.project + '.firebaseapp.com'});
const auth = getAuth(fb), db = getFirestore(fb);
if (EMU) { connectAuthEmulator(auth, 'http://' + EMU.auth, {disableWarnings: true}); connectFirestoreEmulator(db, ...EMU.firestore.split(':').map((x, i) => i ? +x : x)); }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const setup = new URLSearchParams(location.hash.slice(1)).get('setup');
let user = null, owner = false, tab = 'orders', said = '', known = null, stops = [], tell = '', busy = false;
let orders = {}, tracks = {}, shop = K.defaults(), pay = {}, got = {}, online = navigator.onLine;
const draft = {}, open = {}, closedStates = ['done', 'declined', 'cancelled'];

/* ---------- login ---------- */
const mistakes = {'auth/invalid-credential': 'That email or password isn’t right.', 'auth/email-already-in-use': 'This email already has a login. Use "I already have a login".', 'auth/weak-password': 'Use a password with at least 8 characters.', 'auth/invalid-email': 'Check the email address.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/network-request-failed': 'No internet. Try again when you’re connected.', 'permission-denied': 'This setup link has already been used, or it isn’t complete.'};
const problem = x => { console.error(x); return !navigator.onLine || x.code === 'unavailable' ? 'That didn’t save. Check your internet and try again.' : x.code === 'not-found' ? 'This order was changed or deleted somewhere else. Reload the page.' : x.code === 'permission-denied' ? 'That didn’t save because this login isn’t allowed to. Log out and in again.' : mistakes[x.code] || `That didn’t save (${x.code || x.message}). Reload the page and try again.`; };
let fresh = !!setup;
function login() {
  app.innerHTML = `<form class="login" data-form="login"><h1>${fresh ? 'Create your seller login' : 'Your orders'}</h1>
<p>${fresh ? 'Only this login will be able to see customer orders.' : 'Log in to see customer orders.'}</p>
<label for="email">Email</label><input id="email" type="email" autocomplete="username" required>
<label for="pass">Password</label><input id="pass" type="password" autocomplete="${fresh ? 'new-password' : 'current-password'}" minlength="8" required>
<button class="add dark">${fresh ? 'Create login' : 'Log in'}</button><p id="said" role="status">${esc(said)}</p>
${setup ? `<button type="button" class="line" data-do="swap">${fresh ? 'I already have a login' : 'Create a new login'}</button>` : ''}
${fresh ? '' : '<button type="button" class="line" data-do="forgot">I forgot my password</button>'}</form>`;
}
async function claim() {
  if (setup) await setDoc(doc(db, 'private/owner'), {uid: user.uid, code: setup});
}
async function enter(u) {
  user = u; owner = false; stops.forEach(f => f()); stops = []; orders = {}; tracks = {}; got = {}; known = null;
  if (!u) return login();
  const mine = () => getDoc(doc(db, 'private/owner')).then(d => d.exists(), e => { if (e.code === 'permission-denied') return false; throw e; });
  try {
    owner = await mine();
    if (!owner && setup) { await claim(); owner = await mine(); }
  } catch (e) { said = mistakes[e.code] || 'This didn’t load. Check your internet and try again.'; }
  if (!owner) {
    app.innerHTML = `<div class="login"><h1>This login can’t see orders</h1><p>${esc(said || 'Use the login you made with your setup link.')}</p><button class="add dark" data-do="retry">Try again</button><button class="line" data-do="out">Log out</button></div>`;
    said = ''; return;
  }
  said = ''; if (setup) history.replaceState(null, '', location.pathname);
  const all = (name, put) => onSnapshot(collection(db, name), s => { const o = {}; s.forEach(d => { o[d.id] = d.data({serverTimestamps: 'estimate'}); }); put(o); got[name] = true; arrived(); render(); }, () => { said = 'Orders stopped updating. Reload this page.'; render(); });
  stops = [all('orders', o => { orders = o; }), all('track', o => { tracks = o; }),
    onSnapshot(doc(db, 'shop/settings'), d => { shop = {...K.defaults(), ...d.data()}; render(); }),
    onSnapshot(doc(db, 'private/payment'), d => { pay = d.data() || {}; render(); })];
  render();
}

/* ---------- alerts ---------- */
let sound = null;
addEventListener('pointerdown', () => { sound ||= new AudioContext(); sound.resume?.(); }, {passive: true});
function ring() {
  if (sound?.state === 'running') [0, .22, .44].forEach((t, i) => { const o = sound.createOscillator(), g = sound.createGain(), at = sound.currentTime + t; o.frequency.value = [660, 880, 1100][i]; g.gain.setValueAtTime(.25, at); g.gain.exponentialRampToValueAtTime(.001, at + .4); o.connect(g).connect(sound.destination); o.start(at); o.stop(at + .4); });
  navigator.vibrate?.([200, 100, 200]);
}
const canAlert = () => 'Notification' in window && Notification.permission === 'granted';
async function notify(title, body, tag) {
  ring(); if (!canAlert()) return;
  try { const r = await navigator.serviceWorker.ready; await r.showNotification(title, {body, tag, icon: 'favicon.svg'}); } catch { /* the page itself still shows it */ }
}
function arrived() {
  if (!got.orders || !got.track) return;
  const now = {}; for (const id in orders) now[id] = [tracks[id]?.paidClaim, tracks[id]?.cancelAsked];
  if (known) for (const id in now) {
    if (!known[id]) notify('New order from ' + orders[id].name, `${K.rs(orders[id].total)} for ${K.day(orders[id].date)}`, id);
    else if (now[id][0] && !known[id][0]) notify(orders[id].name + ' says they’ve paid', K.code(id), id);
    else if (now[id][1] && !known[id][1]) notify(orders[id].name + ' wants to cancel', K.code(id), id);
  }
  known = now;
}

/* ---------- orders ---------- */
// Orders saved before customers had an order page. They have no phone number or status, so they can only be deleted.
const isOld = id => !/^[2-9A-Z]{20}$/.test(id);
const st = id => isOld(id) ? 'old' : tracks[id]?.status || 'new', due = id => (orders[id].total || 0) + (tracks[id]?.delivery || 0);
const ago = t => { const m = t ? Math.round((Date.now() - t.toMillis()) / 6e4) : 0; return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : Math.round(m / 1440) + (m < 2160 ? ' day ago' : ' days ago'); };
function message(id) {
  const o = orders[id], t = tracks[id] || {}, hi = `Hi ${o.name}! `, d = K.day(o.date) + (K.slot(o.slot) ? ', ' + K.slot(o.slot) : ''), c = K.code(id), see = '\n\nYour order: ' + K.link(id);
  return {
    new: `${hi}This is Bee’s Subtly Sweet about your order ${c} for ${d}. `,
    confirmed: `${hi}Your Bee’s order ${c} is confirmed for ${d}.\n\nItems ${K.rs(o.total)}${o.mode === 'pickup' ? '' : `\nDelivery ${t.delivery ? K.rs(t.delivery) : 'free'}`}\nTotal ${K.rs(due(id))}${t.upi ? `\n\nPlease pay by UPI to ${t.upi} to book it.` : ''}${see}`,
    paid: `${hi}We’ve received ${K.rs(due(id))} for order ${c}. We’ll bake it fresh for ${d}.${see}`,
    ready: o.mode === 'pickup' ? `${hi}Your order ${c} is ready to pick up.` : `${hi}Your order ${c} is on its way.`,
    done: `${hi}We hope you enjoy your bakes! We’d love to hear what you think.`,
    declined: `${hi}Sorry, we can’t take your order ${c} for ${d}. ${t.reason || ''}`,
    cancelled: `${hi}Your order ${c} is cancelled. ${t.reason || ''}`}[st(id)];
}
const field = (k, attrs, v = '') => `<input id="${k}" data-draft="${k}" value="${esc(draft[k] ?? v)}" ${attrs}>`;
function card(id) {
  const o = orders[id], t = tracks[id] || {}, s = st(id), first = String(o.name || 'Customer').split(' ')[0], L = K.lines(o.items), up = o.mode === 'pickup', late = !closedStates.includes(s) && o.date < K.today();
  const times = o.phone ? Object.values(orders).filter(x => x.phone === o.phone).length : 0;
  const act = {
    new: `${up ? '' : `<label for="fee-${id}">Delivery charge in ₹</label>${field('fee-' + id, 'type="number" inputmode="numeric" min="0" max="5000" placeholder="0 for free"')}`}<button class="add dark" data-do="accept" data-id="${id}">Accept order</button><button class="line" data-do="more" data-id="${id}" data-part="no">Decline</button>`,
    confirmed: `<button class="add dark" data-do="to" data-to="paid" data-id="${id}">Payment received</button>`,
    paid: `<button class="add dark" data-do="to" data-to="ready" data-id="${id}">${up ? 'Ready to pick up' : 'Out for delivery'}</button>`,
    ready: `<button class="add dark" data-do="to" data-to="done" data-id="${id}">${up ? 'Collected' : 'Delivered'}</button>`}[s] || '';
  const label = {new: '', confirmed: t.paidClaim ? 'Says they’ve paid. Check your UPI app.' : 'Waiting for payment', paid: 'Paid', ready: up ? 'Ready to pick up' : 'Out for delivery', done: 'Finished', declined: 'Declined', cancelled: 'Cancelled'}[s];
  return `<article class="card" id="o-${id}"><header><h3>${esc(o.name || 'Customer')}</h3><span>${K.code(id)}, ${ago(o.created)}</span></header>
${label ? `<p class="state ${t.paidClaim && s === 'confirmed' ? 'hot' : ''}">${label}</p>` : ''}${t.cancelAsked && !closedStates.includes(s) ? `<p class="notice">${esc(first)} asked to cancel. <button class="line" data-do="to" data-to="cancelled" data-id="${id}">Cancel this order</button></p>` : ''}
<p class="due${late ? ' late' : ''}">${K.day(o.date) || esc(o.date)}${K.slot(o.slot) ? ', ' + K.slot(o.slot) : ''}, ${up ? 'pick up' : 'delivery'}${late ? '. This date has passed.' : ''}</p>
<ul class="list">${L.length ? L.map(i => `<li><span>${i.q} x ${esc(i.n)}<small>${esc(i.d)}</small>${i.odd ? '<small class="bad">Price is different from today’s menu</small>' : ''}</span><b>${K.rs(i.q * i.p)}</b></li>`).join('') : `<li>${esc(o.items)}</li>`}
${t.delivery !== undefined && !up ? `<li><span>Delivery</span><b>${t.delivery ? K.rs(t.delivery) : 'Free'}</b></li>` : ''}<li class="sum"><span>Total</span><b>${K.rs(due(id))}</b></li></ul>
${o.note ? `<p class="notice">Note: ${esc(o.note)}</p>` : ''}
${up || !o.area ? '' : `<p>${esc(o.address)}<br>${esc(o.area)} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address + ', ' + o.area)}" target="_blank" rel="noopener">Map</a></p>`}
${o.phone ? `<p><b>${esc(o.phone)}</b>${times > 1 ? `, ${times} orders so far` : ''}</p><div class="row"><a class="pill ${tell === id ? 'hot' : ''}" href="${esc(K.wa('91' + o.phone, message(id)))}" target="_blank" rel="noopener" data-do="told">${tell === id ? `Tell ${esc(first)} on WhatsApp` : 'WhatsApp'}</a><a class="pill" href="tel:+91${esc(o.phone)}">Call</a></div>` : ''}
<div class="acts">${act}</div>
${open[id] === 'no' ? `<div class="sub"><label for="why-${id}">Reason the customer will see</label>${field('why-' + id, 'maxlength="200"', 'We’re full that day.')}<label class="tick"><input type="checkbox" id="shut-${id}" data-draft="shut-${id}" ${draft['shut-' + id] ? 'checked' : ''}> Stop taking orders for ${K.day(o.date)}</label><button class="add dark" data-do="decline" data-id="${id}">Decline order</button></div>` : ''}
<button class="line" data-do="more" data-id="${id}" data-part="edit">${open[id] === 'edit' ? 'Close' : 'More'}</button>
${open[id] === 'edit' ? `<div class="sub">${closedStates.includes(s) ? '' : `<label for="day-${id}">Agreed a different date?</label>${field('day-' + id, `type="date" min="${K.today()}"`, o.date)}<button class="line" data-do="redate" data-id="${id}">Save new date</button>`}
${{confirmed: 1, paid: 1, ready: 1, done: 1, declined: 1, cancelled: 1}[s] ? `<button class="line" data-do="back" data-id="${id}">Move back one step</button>` : ''}${['confirmed', 'paid', 'ready'].includes(s) ? `<button class="line" data-do="to" data-to="cancelled" data-id="${id}">Cancel this order</button>` : ''}
${open['del' + id] ? `<button class="add dark" data-do="erase" data-id="${id}">Delete it and the customer’s details</button>` : `<button class="line" data-do="sure" data-id="${id}">Delete order</button>`}</div>` : ''}</article>`;
}
const oldCard = id => `<article class="card" id="o-${id}"><header><h3>${esc(orders[id].name || 'Order')}</h3><span>${esc(id)}, ${ago(orders[id].created)}</span></header><p>${esc(orders[id].items)}</p><button class="line" data-do="erase" data-id="${esc(id)}">Delete</button></article>`;
function ordersView() {
  const ids = Object.keys(orders), when = id => orders[id].created?.toMillis() || 0;
  const fresh = ids.filter(i => st(i) === 'new').sort((a, b) => when(a) - when(b)), live = ids.filter(i => ['confirmed', 'paid', 'ready'].includes(st(i))).sort((a, b) => String(orders[a].date).localeCompare(orders[b].date) || when(a) - when(b)), old = ids.filter(i => closedStates.includes(st(i))).sort((a, b) => when(b) - when(a));
  if (!got.orders || !got.track) return '<p class="wait">Loading orders</p>';
  return `${canAlert() ? '' : '<p class="notice">Get a sound and a notification for new orders while this page is open. <button class="line" data-do="alerts">Turn on alerts</button></p>'}
<h2>New${fresh.length ? ` (${fresh.length})` : ''}</h2>${fresh.map(card).join('') || '<p>No new orders. They appear here by themselves.</p>'}
<h2>In progress</h2>${live.map(card).join('') || '<p>Orders you accept move here, soonest date first.</p>'}
${ids.some(isOld) ? `<h2>From the first test version</h2><p>These have no phone number, so they can’t be accepted. You can delete them.</p>${ids.filter(isOld).map(oldCard).join('')}` : ''}
${old.length ? `<details ${open.old ? 'open' : ''}><summary data-do="old">Finished (${old.length})</summary>${old.slice(0, 60).map(card).join('')}</details>` : ''}`;
}
function bakeView() {
  const days = {};
  for (const id in orders) if (['confirmed', 'paid'].includes(st(id))) { const o = orders[id], D = days[o.date] ||= {items: {}, notes: [], n: 0}; D.n++; for (const i of K.lines(o.items)) { const pop = i.k.startsWith('pop:'), key = pop ? i.k.split(':').slice(0, 2).join(':') : i.k, e = D.items[key] ||= {n: i.n, d: pop ? i.d.split(', ')[1] : i.d, pop, paid: 0, wait: 0}; e[st(id) === 'paid' ? 'paid' : 'wait'] += i.q * (pop ? +i.k.split(':')[2] * 100 : 1); } if (o.note) D.notes.push([o.name, o.note]); }
  const q = (e, x) => e.pop ? e[x] + 'g' : e[x];
  return Object.keys(days).sort().map(d => `<h2>${K.day(d)}</h2><p>${days[d].n} ${days[d].n === 1 ? 'order' : 'orders'}</p><ul class="list bake">${Object.values(days[d].items).sort((a, b) => a.n.localeCompare(b.n)).map(e => `<li><b>${q(e, 'paid')}</b><span>${esc(e.n)}<small>${esc(e.d)}</small>${e.wait ? `<small class="bad">${q(e, 'wait')} more waiting for payment</small>` : ''}</span></li>`).join('')}</ul>${days[d].notes.map(([n, t]) => `<p class="notice">${esc(n)}: ${esc(t)}</p>`).join('')}`).join('') || '<h2>Nothing to bake yet</h2><p>Accepted orders are added up here for each date.</p>';
}
const stock = [['Cheesecakes', 'cake', M.cheesecakes.flavours], ['Millet cookies', 'cookie', M.cookies], ['Add ons', 'add', M.addons], ['Popcorn cookies', 'pop', M.popcorn.coats]];
function shopView() {
  return `<h2>${shop.open ? 'Taking orders' : 'Orders are paused'}</h2><button class="add ${shop.open ? '' : 'dark'}" data-do="pause">${shop.open ? 'Pause new orders' : 'Start taking orders'}</button>
<label for="pausedNote">Message customers see while paused</label>${field('pausedNote', 'maxlength="160" placeholder="Back on Monday"', shop.pausedNote)}
<h2>Dates</h2><label for="noticeDays">Days of notice you need</label>${field('noticeDays', 'type="number" inputmode="numeric" min="0" max="60"', shop.noticeDays)}<p class="help">0 allows orders for today, 1 means tomorrow or later.</p>
<label for="shutday">Close a date</label><div class="row">${field('shutday', `type="date" min="${K.today()}"`)}<button class="pill" data-do="shut">Close date</button></div>
<div class="row">${shop.closed.filter(d => d >= K.today()).sort().map(d => `<button class="pill" data-do="unshut" data-day="${esc(d)}">${K.day(d)}: open again</button>`).join('')}</div>
<h2>Sold out today</h2>${stock.map(([n, p, a]) => `<fieldset class="chips"><legend>${n}</legend>${a.map(x => `<label><input type="checkbox" data-sold="${p}:${x.id}" id="sold-${p}-${x.id}" ${shop.soldOut.includes(p + ':' + x.id) ? 'checked' : ''}>${x.name}</label>`).join('')}</fieldset>`).join('')}<p class="help">Highlighted items can’t be ordered until you tap them again.</p>
<h2>Delivery and payment</h2><label class="tick"><input type="checkbox" data-pickup ${shop.pickup ? 'checked' : ''}> Customers can pick up</label>
<label for="areas">Areas you deliver to</label>${field('areas', 'maxlength="200" placeholder="Adyar, Velachery and Guindy"', shop.areas)}
<label for="upi">Your UPI ID</label>${field('upi', 'maxlength="100" placeholder="name@bank" autocapitalize="none"', pay.upi || '')}<label for="upiName">Name on that UPI account</label>${field('upiName', 'maxlength="60"', pay.upiName || '')}<p class="help">Customers see this only after you accept their order.</p>
<button class="add dark" data-do="save">Save changes</button><button class="line" data-do="out">Log out</button>`;
}
function render() {
  if (!owner) return;
  const a = document.activeElement, focus = a?.id && app.contains(a) ? [a.id, a.selectionStart] : null;
  const n = Object.keys(orders).filter(i => st(i) === 'new').length; document.title = `${n ? `(${n}) ` : ''}Orders, Bee’s Subtly Sweet`;
  app.innerHTML = `<nav class="tabs">${[['orders', 'Orders'], ['bake', 'To bake'], ['shop', 'Shop']].map(([k, v]) => `<button data-do="tab" data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${v}${k === 'orders' && n ? ` <b>${n}</b>` : ''}</button>`).join('')}</nav>
<p id="said" role="status">${online ? esc(said) : 'No internet. New orders will show when you’re back online.'}</p><div class="view">${{orders: ordersView, bake: bakeView, shop: shopView}[tab]()}</div>`;
  if (focus) { const e = document.getElementById(focus[0]); e?.focus({preventScroll: true}); try { e?.setSelectionRange(focus[1], focus[1]); } catch { /* number and date fields */ } }
}

/* ---------- actions ---------- */
const now = () => Date.now(), settings = f => setDoc(doc(db, 'shop/settings'), {...shop, ...f});
async function move(id, f, o) { const b = writeBatch(db); b.update(doc(db, 'track/' + id), {...f, updated: now()}); if (o) b.update(doc(db, 'orders/' + id), o); await b.commit(); tell = id; }
const acts = {
  tab: d => { tab = d.tab; said = ''; scrollTo(0, 0); }, more: d => { open[d.id] = open[d.id] === d.part ? '' : d.part; open['del' + d.id] = false; }, sure: d => { open['del' + d.id] = true; }, old: () => { open.old = !open.old; }, told: () => { tell = ''; },
  async accept({id}) {
    const up = orders[id].mode === 'pickup', raw = draft['fee-' + id] ?? '', fee = up ? 0 : Number(raw);
    if (!up && (raw === '' || !Number.isInteger(fee) || fee < 0 || fee > 5000)) { said = 'Enter the delivery charge first. Use 0 if it’s free.'; return `fee-${id}`; }
    await move(id, {status: 'confirmed', delivery: fee, ...(pay.upi ? {upi: pay.upi, upiName: pay.upiName || ''} : {})});
    said = pay.upi ? 'Accepted. Now tell the customer on WhatsApp.' : 'Accepted. Add your UPI ID in Shop so customers can pay from their order page.';
  },
  async decline({id}) { const why = (draft['why-' + id] ?? 'We’re full that day.').trim(); await move(id, {status: 'declined', reason: why}); if (draft['shut-' + id]) await settings({closed: [...new Set([...shop.closed, orders[id].date])]}); open[id] = ''; open.old = true; said = 'Declined. Let the customer know on WhatsApp.'; },
  async to({id, to}) { await move(id, {status: to, ...(to === 'cancelled' ? {reason: ''} : {})}); open[id] = ''; if (closedStates.includes(to)) open.old = true; said = 'Updated. The customer’s order page shows it now.'; },
  async back({id}) { const s = st(id), prev = {confirmed: 'new', paid: 'confirmed', ready: 'paid', done: 'ready', declined: 'new', cancelled: 'new'}[s]; await move(id, {status: prev, ...(prev === 'new' ? {delivery: deleteField(), upi: deleteField(), upiName: deleteField(), paidClaim: deleteField(), cancelAsked: deleteField(), reason: deleteField()} : {})}); tell = ''; said = 'Moved back one step.'; },
  async redate({id}) { const d = draft['day-' + id]; if (!d || d < K.today()) { said = 'Pick a date from today onwards.'; return `day-${id}`; } await move(id, {date: d}, {date: d}); said = 'Date changed to ' + K.day(d) + '.'; },
  async erase({id}) { const b = writeBatch(db); b.delete(doc(db, 'orders/' + id)); b.delete(doc(db, 'track/' + id)); await b.commit(); said = 'Order deleted.'; },
  async pause() { await settings({open: !shop.open, pausedNote: (draft.pausedNote ?? shop.pausedNote).trim()}); said = shop.open ? 'Customers can order again.' : 'Paused. Customers can look but not order.'; },
  async shut() { const d = draft.shutday; if (!d) { said = 'Pick the date to close.'; return 'shutday'; } await settings({closed: [...new Set([...shop.closed.filter(x => x >= K.today()), d])]}); delete draft.shutday; said = K.day(d) + ' is closed for new orders.'; },
  async unshut({day}) { await settings({closed: shop.closed.filter(x => x !== day)}); said = K.day(day) + ' is open again.'; },
  async save() {
    const n = Number(draft.noticeDays ?? shop.noticeDays), upi = (draft.upi ?? pay.upi ?? '').trim();
    if (!Number.isInteger(n) || n < 0 || n > 60) { said = 'Days of notice must be 0 to 60.'; return 'noticeDays'; }
    if (upi && !/^[\w.-]{2,}@[a-zA-Z][\w.-]+$/.test(upi)) { said = 'Check your UPI ID. It looks like name@bank.'; return 'upi'; }
    await settings({noticeDays: n, pausedNote: (draft.pausedNote ?? shop.pausedNote).trim(), areas: (draft.areas ?? shop.areas).trim().replace(/\.$/, '')});
    await setDoc(doc(db, 'private/payment'), {upi, upiName: (draft.upiName ?? pay.upiName ?? '').trim()});
    for (const k of ['noticeDays', 'pausedNote', 'areas', 'upi', 'upiName']) delete draft[k]; said = 'Saved. The website uses it now.';
  },
  async alerts() { if (!('Notification' in window)) { said = 'This browser can’t show alerts. On iPhone, add this page to your home screen first.'; return; } const p = await Notification.requestPermission(); said = p === 'granted' ? 'Alerts are on. Keep this page open to get them.' : 'Alerts are blocked. Allow notifications for this site in your browser settings.'; if (p === 'granted') ring(); },
  async forgot() { const e = document.querySelector('#email'); if (!e.value) { said = 'Type your email first.'; return 'email'; } await sendPasswordResetEmail(auth, e.value.trim()); said = 'If that email has a login, a reset link is on its way.'; },
  swap: () => { fresh = !fresh; said = ''; }, retry: () => enter(user), out: () => signOut(auth),
};
app.addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b || busy) return; const a = b.dataset.do; if (a === 'old') e.preventDefault();
  let focus; busy = true; if (b.matches('button')) b.disabled = true;
  try { focus = await acts[a]({...b.dataset}); } catch (x) { said = problem(x); }
  busy = false; if (a === 'retry' || a === 'out') return;
  if (owner) render(); else { const v = document.querySelector('#email')?.value; login(); if (v) document.querySelector('#email').value = v; }
  if (focus) document.getElementById(focus)?.focus(); if (said && a !== 'told') document.querySelector('#said')?.scrollIntoView({block: 'nearest'});
});
app.addEventListener('input', e => { const k = e.target.dataset.draft; if (k) draft[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; });
app.addEventListener('change', async e => {
  const {sold} = e.target.dataset, pick = 'pickup' in e.target.dataset; if (!sold && !pick) return;
  try { await settings(pick ? {pickup: e.target.checked} : {soldOut: e.target.checked ? [...new Set([...shop.soldOut, sold])] : shop.soldOut.filter(x => x !== sold)}); said = 'Saved. The website uses it now.'; } catch (x) { said = problem(x); }
  render();
});
app.addEventListener('submit', async e => {
  e.preventDefault(); const m = document.querySelector('#email').value.trim(), p = document.querySelector('#pass').value, b = e.target.querySelector('.add'); b.disabled = true;
  try { await (fresh ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, m, p); } catch (x) { said = mistakes[x.code] || 'That didn’t work. Try again.'; login(); document.querySelector('#email').value = m; document.querySelector('#pass').focus(); }
});
for (const n of ['online', 'offline']) addEventListener(n, () => { online = n === 'online'; render(); });
setInterval(() => { if (owner && tab === 'orders' && !document.hidden && !busy) render(); }, 60000);
if ('serviceWorker' in navigator && !EMU) navigator.serviceWorker.register('seller-sw.js').catch(() => {});
onAuthStateChanged(auth, enter);

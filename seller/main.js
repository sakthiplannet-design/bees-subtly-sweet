import {initializeApp} from 'firebase/app';
import {getAuth, connectAuthEmulator, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut} from 'firebase/auth';
import {getFirestore, connectFirestoreEmulator, collection, doc, getDoc, setDoc, onSnapshot, writeBatch, deleteField, updateDoc, deleteDoc, increment, FieldPath, serverTimestamp} from 'firebase/firestore';
import * as C from './kitchen.js';
const M = window.BEES, K = window.KIT, EMU = window.BEES_EMU, app = document.querySelector('#app');
const fb = initializeApp({apiKey: M.db.key, projectId: M.db.project, authDomain: M.db.project + '.firebaseapp.com'});
const auth = getAuth(fb), db = getFirestore(fb);
if (EMU) { connectAuthEmulator(auth, 'http://' + EMU.auth, {disableWarnings: true}); connectFirestoreEmulator(db, ...EMU.firestore.split(':').map((x, i) => i ? +x : x)); }

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const setup = new URLSearchParams(location.hash.slice(1)).get('setup');
let user = null, owner = false, tab = 'home', said = '', known = null, stops = [], tell = '', busy = false;
let orders = {}, tracks = {}, shop = K.defaults(), pay = {}, got = {}, kit = {items: {}, recipes: {}}, hasKit = false, usage = {}, notes = {}, people = {}, jump = '', online = navigator.onLine;
const draft = {}, open = {}, closedStates = ['done', 'declined', 'cancelled'];

/* ---------- login ---------- */
const NOPE = 'That email or password isn’t right.', mistakes = {'auth/user-not-found': NOPE, 'auth/wrong-password': NOPE, 'auth/invalid-credential': NOPE, 'auth/email-already-in-use': 'This email already has a login. Use "I already have a login".', 'auth/weak-password': 'Use a password with at least 8 characters.', 'auth/invalid-email': 'Check the email address.', 'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.', 'auth/network-request-failed': 'No internet. Try again when you’re connected.', 'permission-denied': 'This setup link has already been used, or it isn’t complete.'};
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
  user = u; owner = false; stops.forEach(f => f()); stops = []; orders = {}; tracks = {}; got = {}; usage = {}; notes = {}; people = {}; kit = {items: {}, recipes: {}}; hasKit = false; known = null;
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
  stops = [all('orders', o => { orders = o; }), all('track', o => { tracks = o; }), all('usage', o => { usage = o; }), all('crm', o => { notes = o; }), all('customers', o => { people = o; }),
    onSnapshot(doc(db, 'kitchen/main'), d => { hasKit = d.exists(); kit = {items: {}, recipes: {}, ...d.data()}; render(); }),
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
    if (!known[id]) { said = `New order from ${orders[id].name}.`; notify('New order from ' + orders[id].name, `${K.rs(orders[id].total)} for ${K.day(orders[id].date)}`, id); }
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
  const times = o.phone ? Object.values(orders).filter(x => x.phone === o.phone).length : 0, find = [o.name, o.phone, K.code(id), o.area, FROM[o.source], K.day(o.date), ...L.map(i => i.n)].join(' ').toLowerCase();
  const act = {
    new: `${up ? '' : `<label for="fee-${id}">Delivery charge in ₹</label>${field('fee-' + id, 'type="number" inputmode="numeric" min="0" max="5000" placeholder="0 for free"')}`}<button class="add dark" data-do="accept" data-id="${id}">Accept order</button><button class="line" data-do="more" data-id="${id}" data-part="no">Decline</button>`,
    confirmed: `<button class="add dark" data-do="to" data-to="paid" data-id="${id}">Payment received</button>`,
    paid: `<button class="add dark" data-do="to" data-to="ready" data-id="${id}">${up ? 'Ready to pick up' : 'Out for delivery'}</button>`,
    ready: `<button class="add dark" data-do="to" data-to="done" data-id="${id}">${up ? 'Collected' : 'Delivered'}</button>`}[s] || '';
  const label = {new: '', confirmed: t.paidClaim ? 'Says they’ve paid. Check your UPI app.' : 'Waiting for payment', paid: 'Paid', ready: up ? 'Ready to pick up' : 'Out for delivery', done: 'Finished', declined: 'Declined', cancelled: 'Cancelled'}[s];
  return `<article class="card" id="o-${id}" data-find="${esc(find)}"><header><h3>${esc(o.name || 'Customer')}</h3><span>${K.code(id)}, ${ago(o.created)}</span></header>
${label ? `<p class="state ${t.paidClaim && s === 'confirmed' ? 'hot' : ''}">${label}</p>` : ''}${t.cancelAsked && !closedStates.includes(s) ? `<p class="notice">${esc(first)} asked to cancel. <button class="line" data-do="to" data-to="cancelled" data-id="${id}">Cancel this order</button></p>` : ''}
<p class="due${late ? ' late' : ''}">${K.day(o.date) || esc(o.date)}${K.slot(o.slot) ? ', ' + K.slot(o.slot) : ''}, ${up ? 'pick up' : 'delivery'}${late ? '. This date has passed.' : ''}</p>
${FROM[o.source] ? `<p>Came from: ${FROM[o.source]}</p>` : ''}<ul class="list">${L.length ? L.map(i => `<li><span>${i.q} x ${esc(i.n)}<small>${esc(i.d)}</small>${i.odd ? '<small class="bad">Price is different from today’s menu</small>' : ''}</span><b>${K.rs(i.q * i.p)}</b></li>`).join('') : `<li>${esc(o.items)}</li>`}
${t.delivery !== undefined && !up ? `<li><span>Delivery</span><b>${t.delivery ? K.rs(t.delivery) : 'Free'}</b></li>` : ''}<li class="sum"><span>Total</span><b>${K.rs(due(id))}</b></li></ul>
${o.note ? `<p class="notice">Note: ${esc(o.note)}</p>` : ''}
${up || !(o.area || o.address) ? '' : `<p>${esc(o.address)}<br>${esc(o.area)} <a href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([o.address, o.area].filter(Boolean).join(', '))}" target="_blank" rel="noopener">Map</a></p>`}
${o.phone ? `<p><b>${esc(o.phone)}</b>${times > 1 ? `, <button class="line" data-do="person" data-phone="${esc(o.phone)}">${times} orders so far</button>` : ''}${notes[o.phone]?.note ? `<br>Your note: ${esc(notes[o.phone].note)}` : ''}</p><div class="row"><a class="pill ${tell === id ? 'hot' : ''}" href="${esc(K.wa('91' + o.phone, message(id)))}" target="_blank" rel="noopener" data-do="told">${tell === id ? `Tell ${esc(first)} on WhatsApp` : 'WhatsApp'}</a><a class="pill" href="tel:+91${esc(o.phone)}">Call</a></div>` : `<button class="pill" data-do="copymsg" data-id="${id}">Copy message for ${esc(first)}</button>`}
${stuff(id)}<div class="acts">${act}</div>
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
<button class="add dark" data-do="manopen">Add an order</button>
<label for="find">Find an order</label>${field('find', 'type="search" placeholder="Name, phone, order number or item" autocomplete="off"')}
<h2>New${fresh.length ? ` (${fresh.length})` : ''}</h2>${fresh.map(card).join('') || '<p>No new orders. They appear here by themselves.</p>'}
<h2>In progress</h2>${live.map(card).join('') || '<p>Orders you accept move here, soonest date first.</p>'}
${ids.some(isOld) ? `<h2>From the first test version</h2><p>These have no phone number, so they can’t be accepted. You can delete them.</p>${ids.filter(isOld).map(oldCard).join('')}` : ''}
${old.length ? `<details ${open.old || draft.find ? 'open' : ''}><summary data-do="old">Finished (${old.length})</summary>${old.slice(0, 200).map(card).join('')}</details>` : ''}`;
}
/* ---------- orders the owner types in ---------- */
const FROM = {phone: 'Phone call', instagram: 'Instagram', whatsapp: 'WhatsApp', person: 'In person'};
let man = null; // items of the order being typed
const pickOf = (k, o, v) => `<select id="${k}" data-draft="${k}">${Object.entries(o).map(([i, n]) => `<option value="${i}" ${(draft[k] ?? v) === i ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select>`;
const manTotal = () => man.reduce((n, i) => n + i.q * i.p, 0);
function addView() {
  const groups = [...new Set(C.products.map(p => p.group))].filter(g => g !== 'Cookie add ons'), what = draft.mitem || '', up = draft.mmode === 'pickup';
  return `<h2>Add an order</h2><p>For orders you took outside the website.</p>
<label for="mfrom">Where did it come from?</label>${pickOf('mfrom', FROM, 'phone')}
<label for="mname">Customer’s name</label>${field('mname', 'maxlength="60" autocomplete="off"')}
<label for="mphone">Phone number (optional)</label>${field('mphone', 'type="tel" inputmode="tel" maxlength="20" autocomplete="off"')}
<h3>Items</h3>${man.length ? `<ul class="list">${K.lines(JSON.stringify(man)).map((i, n) => `<li><span>${i.q} x ${esc(i.n)}<small>${esc(i.d)}</small><button class="line" data-do="manless" data-n="${n}" aria-label="Remove ${esc(i.n)}">Remove</button></span><b>${K.rs(i.q * i.p)}</b></li>`).join('')}<li class="sum"><span>Total before delivery</span><b>${K.rs(manTotal())}</b></li></ul>` : '<p>Nothing added yet.</p>'}
<div class="sub"><label for="mitem">Item</label><select id="mitem" data-draft="mitem" data-redraw><option value="">Choose an item</option>${groups.map(g => `<optgroup label="${g}">${C.products.filter(p => p.group === g).map(p => `<option value="${p.key}" ${what === p.key ? 'selected' : ''}>${esc(p.name)}${g === 'Popcorn cookies' ? ', 100g' : ''}</option>`).join('')}</optgroup>`).join('')}</select>
${what.startsWith('cookie') ? `<div>${M.addons.map(a => `<label class="tick"><input type="checkbox" id="mx-${a.id}" data-draft="mx-${a.id}" ${draft['mx-' + a.id] ? 'checked' : ''}> ${a.name}, ${K.rs(a.price)} more</label>`).join('')}</div>` : ''}
<label for="mqty">How many</label>${field('mqty', 'type="number" inputmode="numeric" min="1" max="500"', '1')}<button class="pill" data-do="manadd">Add item</button></div>
<h3>When and where</h3><label for="mdate">Date</label>${field('mdate', 'type="date"', K.today(1))}<label for="mslot">Time</label>${pickOf('mslot', Object.fromEntries(K.slots.map(x => [x.id, x.name])), 'any')}
<label for="mmode">Delivery or pick up</label><select id="mmode" data-draft="mmode" data-redraw><option value="delivery">Delivery</option><option value="pickup" ${up ? 'selected' : ''}>Pick up</option></select>
${up ? '' : `<label for="maddress">Address (optional)</label>${field('maddress', 'maxlength="300" autocomplete="off"')}<label for="marea">Area and pincode (optional)</label>${field('marea', 'maxlength="80" autocomplete="off"')}<label for="mfee">Delivery charge in ₹</label>${field('mfee', 'type="number" inputmode="numeric" min="0" max="5000" placeholder="0 for free"')}`}
<label for="mnote">Note (optional)</label>${field('mnote', 'maxlength="300"')}
<label for="mstate">Payment</label>${pickOf('mstate', {confirmed: 'Not paid yet', paid: 'Paid', done: 'Paid and already delivered'}, 'confirmed')}
<button class="add dark" data-do="mansave">Save order</button><button class="line" data-do="manclose">Back without saving</button>`;
}
/* ---------- home ---------- */
const active = ['new', 'confirmed', 'paid'], sold = ['paid', 'ready', 'done'];
const byDate = () => Object.keys(orders).filter(i => !isOld(i)).map(id => ({...orders[id], id, s: st(id)})).sort((a, b) => String(a.date).localeCompare(b.date) || (a.created?.toMillis() || 0) - (b.created?.toMillis() || 0));
// orders that still need ingredients; what was used is taken off the stock when an order is marked ready
const toMake = () => byDate().filter(o => active.includes(o.s) && !usage[o.id]);
const list = use => Object.entries(use).filter(([id]) => kit.items[id]).map(([id, n]) => `${esc(kit.items[id].name)} ${C.amount(n, kit.items[id].unit)}`).join(', ');
let planned = {};
function stuff(id) {
  const p = planned[id]; if (!p || !Object.keys(kit.recipes).length) return '';
  const short = list(p.short), use = list(p.use);
  return `<div class="stuff">${short ? `<p class="bad">Buy for this order: ${short}</p>` : use && !p.missing.length ? '<p>You have all the ingredients.</p>' : ''}${p.missing.length ? `<p>No recipe yet for ${p.missing.map(k => esc(C.nameOf(k))).join(', ')}.</p>` : ''}${use ? `<details ${open['use' + id] ? 'open' : ''}><summary data-do="fold" data-k="use${id}">Ingredients needed</summary><p>${use}</p></details>` : ''}</div>`;
}
const STATE = {new: 'Not answered yet', confirmed: 'Waiting for payment', paid: 'Paid', ready: 'Ready', done: 'Finished', declined: 'Declined', cancelled: 'Cancelled'};
const slim = (o, day) => `<li><button data-do="show" data-id="${o.id}"><span><b>${esc(o.name)}</b><small>${day ? K.day(o.date) + ', ' : ''}${K.lines(o.items).map(i => `${i.q} x ${esc(i.n)}`).join(', ')}</small>${Object.keys(planned[o.id]?.short || {}).length ? '<small class="bad">Ingredients to buy</small>' : ''}</span><span class="end"><b>${K.rs(due(o.id))}</b><small class="${o.s === 'new' || tracks[o.id]?.paidClaim && o.s === 'confirmed' ? 'bad' : ''}">${tracks[o.id]?.paidClaim && o.s === 'confirmed' ? 'Says they’ve paid' : STATE[o.s]}</small></span></button></li>`;
const rows = (a, day) => `<ul class="slim">${a.map(o => slim(o, day)).join('')}</ul>`;
const paidDay = o => new Date(o.paidAt || o.created?.toMillis() || 0).toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'});
const sales = (from, to) => byDate().filter(o => sold.includes(o.s) && paidDay(o) >= from && paidDay(o) <= to);
const sum = a => a.reduce((n, o) => n + (o.total || 0), 0);
function homeView() {
  if (!got.orders || !got.track) return '<p class="wait">Loading orders</p>';
  const all = byDate(), t = K.today(), live = all.filter(o => [...active, 'ready'].includes(o.s)), fresh = all.filter(o => o.s === 'new'), wait = all.filter(o => o.s === 'confirmed'), soon = K.today(3), month = sales(t.slice(0, 7) + '-01', t);
  const late = live.filter(o => o.date < t), later = live.filter(o => o.date > soon && o.s !== 'new'), buy = C.shopping(toMake(), kit, soon).filter(x => x.buy), tile = (n, label, to) => `<button class="tile" data-do="tab" data-tab="${to}"><b>${n}</b><span>${label}</span></button>`;
  return `${canAlert() ? '' : '<p class="notice">Get a sound and a notification for new orders while this page is open. <button class="line" data-do="alerts">Turn on alerts</button></p>'}
<div class="tiles">${tile(fresh.length, fresh.length === 1 ? 'new order' : 'new orders', 'orders')}${tile(wait.length, 'waiting for payment', 'orders')}${tile(live.filter(o => o.date === t).length, 'for today', 'bake')}${tile(K.rs(sum(month)), 'sales this month', 'sales')}</div>
<button class="line" data-do="manopen">Add a phone or Instagram order</button>
<h2>New orders</h2>${fresh.length ? rows(fresh, 1) : '<p>No new orders. They appear here by themselves.</p>'}
${late.length ? `<h2>Date has passed</h2><p>Mark these as finished or change the date.</p>${rows(late, 1)}` : ''}
<h2>Next 3 days</h2>${!live.some(o => o.date >= t && o.date <= soon) ? '<p>Nothing booked yet.</p>' : [0, 1, 2, 3].map(n => { const d = K.today(n), a = live.filter(o => o.date === d); return `<h3>${n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : K.day(d)}</h3>${a.length ? rows(a) : '<p>Nothing booked.</p>'}`; }).join('')}
<h2>Pre-bookings</h2>${later.length ? rows(later, 1) : '<p>Accepted orders for later dates show here.</p>'}
<h2>To buy for the next 3 days</h2>${buy.length ? `<ul class="list">${buy.map(x => `<li><span>${esc(x.name)}</span><b>${C.amount(x.buy, x.unit)}</b></li>`).join('')}</ul><button class="line" data-do="tab" data-tab="stock">Open the shopping list</button>` : Object.keys(kit.recipes).length ? '<p>Nothing to buy for the orders that have recipes.</p>' : '<p>Add your recipes once, and this list fills itself from your orders.</p><button class="line" data-do="recipes">Add recipes</button>'}`;
}

/* ---------- stock ---------- */
let part = 'buy', span = '3', rec = null;
const units = {g: 'grams (g)', ml: 'millilitres (ml)', pcs: 'pieces'}, unitPick = (k, v) => `<select id="${k}" data-draft="${k}">${Object.entries(units).map(([u, n]) => `<option value="${u}" ${(draft[k] ?? v) === u ? 'selected' : ''}>${n}</option>`).join('')}</select>`;
const picks = (name, now, o) => `<div class="row seg">${Object.entries(o).map(([k, v]) => `<button class="pill" data-do="${name}" data-k="${k}" aria-pressed="${now === k}">${v}</button>`).join('')}</div>`;
const names = () => Object.entries(kit.items).sort((a, b) => a[1].name.localeCompare(b[1].name)), num = 'type="number" inputmode="decimal" min="0" step="any"';
const until = () => span === 'all' ? '9999' : K.today(+span);
function buyPart() {
  const a = C.shopping(toMake(), kit, until()), miss = [...new Set(toMake().filter(o => o.date <= until()).flatMap(o => C.needs(o, kit).missing))];
  return `<h2>Shopping list</h2><p>Counted from new, accepted and paid orders.</p>${picks('span', span, {3: 'Next 3 days', 7: 'Next 7 days', all: 'All orders'})}
${miss.length ? `<p class="notice">Not counted, because these have no recipe yet: ${miss.map(k => esc(C.nameOf(k))).join(', ')}. <button class="line" data-do="recipes">Add recipes</button></p>` : ''}
${a.length ? `<ul class="list buy">${a.map(x => `<li><div><span>${esc(x.name)}</span><small>Need ${C.amount(x.need, x.unit)}, have ${C.amount(x.have || 0, x.unit)}</small>${x.buy ? '' : x.low && x.have < x.low ? '<small class="bad">Running low</small>' : '<small>Enough in stock</small>'}</div>${x.buy ? `<b>${C.amount(x.buy, x.unit)}</b>` : ''}<div class="got"><label for="got-${x.id}">Bought (${x.unit})</label>${field('got-' + x.id, num, x.buy || '')}<button class="pill" data-do="bought" data-id="${x.id}">Add to stock</button></div></li>`).join('')}</ul>${a.some(x => x.buy) ? '<button class="add dark" data-do="copylist">Copy shopping list</button>' : ''}` : '<p>Nothing needed for these dates.</p>'}`;
}
function itemsPart() {
  return `<h2>Ingredients</h2>${names().length ? `<ul class="slim">${names().map(([id, x]) => `<li><button data-do="fold" data-k="i${id}" aria-expanded="${!!open['i' + id]}"><span><b>${esc(x.name)}</b>${x.low && x.have < x.low ? '<small class="bad">Running low</small>' : ''}</span><span class="end"><b>${C.amount(x.have || 0, x.unit)}</b></span></button>
${open['i' + id] ? `<div class="sub"><label for="in-${id}">Name</label>${field('in-' + id, 'maxlength="40"', x.name)}<label for="iu-${id}">Measured in</label>${unitPick('iu-' + id, x.unit)}<label for="ih-${id}">How much you have now</label>${field('ih-' + id, num, x.have || 0)}<label for="il-${id}">Warn me when it’s below (optional)</label>${field('il-' + id, num, x.low || '')}<button class="add dark" data-do="saveitem" data-id="${id}">Save</button>${open['di' + id] ? `<button class="add dark" data-do="dropitem" data-id="${id}">Remove it, also from recipes</button>` : `<button class="line" data-do="fold" data-k="di${id}">Remove ingredient</button>`}</div>` : ''}</li>`).join('')}</ul>` : '<p>Nothing here yet. Add what you bake with, one by one, or start with names from your menu.</p><button class="add" data-do="starter">Add names from my menu</button>'}
<h3>Add an ingredient</h3><div class="sub"><label for="newname">Name</label>${field('newname', 'maxlength="40" placeholder="Butter"')}<label for="newunit">Measured in</label>${unitPick('newunit', 'g')}<label for="newhave">How much you have now</label>${field('newhave', num + ' placeholder="0"')}<button class="add dark" data-do="additem">Add ingredient</button></div>`;
}
function recipesPart() {
  if (rec) {
    const p = C.products.find(x => x.key === rec.key), rest = names().filter(([id]) => !(id in rec.uses)), others = C.products.filter(x => x.key !== rec.key && kit.recipes[x.key]);
    return `<h2>${esc(p.name)}</h2><label for="makes">One batch makes how many ${p.per}?</label><input id="makes" data-rec="makes" ${num} value="${esc(rec.makes)}">
<h3>In one batch</h3>${Object.keys(rec.uses).length ? `<ul class="uses">${Object.entries(rec.uses).map(([id, v]) => `<li><label for="u-${id}">${esc(kit.items[id]?.name)} (${kit.items[id]?.unit})</label><input id="u-${id}" data-rec="${id}" ${num} value="${esc(v)}"><button class="line" data-do="unuse" data-id="${id}" aria-label="Remove ${esc(kit.items[id]?.name)}">Remove</button></li>`).join('')}</ul>` : '<p>Add each ingredient below, then fill in how much one batch takes.</p>'}
${rest.length ? `<label for="pick">Add an ingredient</label><select id="pick" data-pick><option value="">Choose one</option>${rest.map(([id, x]) => `<option value="${id}">${esc(x.name)}</option>`).join('')}</select>` : ''}
<label for="quick">Not in the list? Type its name</label><div class="row">${field('quick', 'maxlength="40"')}${unitPick('quicku', 'g')}<button class="pill" data-do="quick">Add</button></div>
${others.length && !Object.keys(rec.uses).length ? `<label for="copy">Or copy another recipe and change it</label><select id="copy" data-copy><option value="">Choose a recipe</option>${others.map(x => `<option value="${x.key}">${esc(x.name)}</option>`).join('')}</select>` : ''}
<button class="add dark" data-do="saverec">Save recipe</button><button class="line" data-do="closerec">Back without saving</button>${kit.recipes[rec.key] ? '<button class="line" data-do="droprec">Delete this recipe</button>' : ''}`;
  }
  return `<h2>Recipes</h2><p>Add each one once. Orders then work out what they need.</p>${[...new Set(C.products.map(p => p.group))].map(g => `<h3>${g}</h3><ul class="slim">${C.products.filter(p => p.group === g).map(p => { const r = kit.recipes[p.key], n = r && Object.keys(r.uses).length; return `<li><button data-do="openrec" data-key="${p.key}"><span><b>${esc(p.name)}</b></span><span class="end"><small class="${r ? '' : 'bad'}">${r ? `${n} ${n === 1 ? 'ingredient' : 'ingredients'}` : 'Add recipe'}</small></span></button></li>`; }).join('')}</ul>`).join('')}`;
}
const stockView = () => picks('part', part, {buy: 'To buy', items: 'Ingredients', recipes: 'Recipes'}) + {buy: buyPart, items: itemsPart, recipes: recipesPart}[part]();

/* ---------- customers and sales ---------- */
function peopleView() {
  const by = {}; for (const o of byDate()) (by[o.phone || 'name ' + o.name] ||= {phone: o.phone || '', id: o.phone || 'name ' + o.name, all: []}).all.push(o);
  for (const c of Object.values(people)) (by[c.phone] ||= {phone: c.phone, id: c.phone, all: [], name: c.name}).login = true;
  const a = Object.values(by).map(c => { const last = c.all.reduce((m, o) => (o.created?.toMillis() || 0) >= (m?.created?.toMillis() || 0) ? o : m, null); return {...c, name: last?.name || c.name, last, spent: sum(c.all.filter(o => sold.includes(o.s))), next: c.all.find(o => active.includes(o.s) && o.date >= K.today()), login: c.login || c.all.some(o => o.uid)}; }).sort((x, y) => (y.last?.created?.toMillis() || 0) - (x.last?.created?.toMillis() || 0));
  return `<h2>Customers${a.length ? ` (${a.length})` : ''}</h2>${a.length ? `<label for="find">Find a customer</label>${field('find', 'type="search" placeholder="Name or phone" autocomplete="off"')}<ul class="slim">${a.map(c => `<li id="c-${esc(c.id)}" data-find="${esc((c.name + ' ' + c.phone).toLowerCase())}"><button data-do="fold" data-k="c${esc(c.id)}" aria-expanded="${!!open['c' + c.id]}"><span><b>${esc(c.name)}</b><small>${c.next ? 'Next order ' + K.day(c.next.date) : c.last ? 'Last order for ' + K.day(c.last.date) : 'No orders yet'}</small></span><span class="end"><b>${K.rs(c.spent)}</b><small>${c.all.length} ${c.all.length === 1 ? 'order' : 'orders'}</small></span></button>
${open['c' + c.id] ? `<div class="sub"><p><b>${esc(c.phone) || 'No phone number'}</b>${c.login ? ', has a login' : ''}</p>${c.last?.area ? `<p>${esc(c.last.address)}<br>${esc(c.last.area)}</p>` : ''}${c.phone ? `<div class="row"><a class="pill" href="${esc(K.wa('91' + c.phone, `Hi ${c.name}! This is Bee’s Subtly Sweet. `))}" target="_blank" rel="noopener">WhatsApp</a><a class="pill" href="tel:+91${esc(c.phone)}">Call</a></div>
<label for="note-${esc(c.phone)}">Your private note</label>${field('note-' + c.phone, 'maxlength="300" placeholder="Birthday in March, likes dark chocolate"', notes[c.phone]?.note || '')}<button class="line" data-do="note" data-phone="${esc(c.phone)}">Save note</button>` : ''}${c.all.length ? rows([...c.all].reverse(), 1) : ''}</div>` : ''}</li>`).join('')}</ul>` : '<p>Everyone who orders is added here by themselves.</p>'}`;
}
let period = 'month';
function range() {
  const t = K.today(), m = t.slice(0, 7), prev = K.add(m + '-01', -1);
  return {week: [K.today(-6), t], month: [m + '-01', t], last: [prev.slice(0, 7) + '-01', prev], all: ['0', '9999']}[period];
}
function salesView() {
  const a = sales(...range()), items = {}, fee = a.reduce((n, o) => n + (tracks[o.id]?.delivery || 0), 0), months = {};
  for (const o of a) for (const i of K.lines(o.items)) { const e = items[i.k.startsWith('cookie') ? i.k.split(':').slice(0, 2).join(':') : i.k.startsWith('pop') ? i.k.split(':').slice(0, 2).join(':') : i.k] ||= {n: i.n + (i.k.startsWith('cake') ? ', ' + i.d.toLowerCase() : i.k.startsWith('pop') ? ', ' + i.d.split(', ')[1] : ''), pop: i.k.startsWith('pop'), q: 0, v: 0}; e.q += i.q * (e.pop ? +i.k.split(':')[2] * 100 : 1); e.v += i.q * i.p; }
  for (const o of sales('0', '9999')) { const e = months[paidDay(o).slice(0, 7)] ||= {n: 0, v: 0}; e.n++; e.v += o.total; }
  return `<h2>Sales</h2>${picks('period', period, {week: 'Last 7 days', month: 'This month', last: 'Last month', all: 'All time'})}
<div class="tiles">${[[K.rs(sum(a)), 'from bakes'], [a.length, a.length === 1 ? 'paid order' : 'paid orders'], [K.rs(a.length ? Math.round(sum(a) / a.length) : 0), 'average order'], [K.rs(fee), 'delivery charges']].map(([n, l]) => `<div class="tile"><b>${n}</b><span>${l}</span></div>`).join('')}</div>
<p class="help">An order counts from the day you tap Payment received. Cancelled orders don’t count.</p>
<h2>Best sellers</h2>${a.length ? `<ul class="list">${Object.values(items).sort((x, y) => y.v - x.v).map(e => `<li><span>${esc(e.n)}<small>${e.pop ? e.q + 'g' : e.q} sold</small></span><b>${K.rs(e.v)}</b></li>`).join('')}</ul>` : '<p>No paid orders in this period.</p>'}
${Object.keys(months).length ? `<h2>Month by month</h2><ul class="list">${Object.keys(months).sort().reverse().slice(0, 12).map(m => `<li><span>${new Date(m + '-01T00:00:00Z').toLocaleDateString('en-IN', {month: 'long', year: 'numeric', timeZone: 'UTC'})}<small>${months[m].n} ${months[m].n === 1 ? 'order' : 'orders'}</small></span><b>${K.rs(months[m].v)}</b></li>`).join('')}</ul>` : ''}
${a.length ? '<button class="line" data-do="csv">Download these orders for Excel</button>' : ''}`;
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
  planned = C.plan(toMake(), kit); const nav = app.querySelector('.tabs')?.scrollLeft || 0, a = document.activeElement, focus = a?.id && app.contains(a) ? [a.id, a.selectionStart] : null;
  const n = Object.keys(orders).filter(i => st(i) === 'new').length; document.title = `${n ? `(${n}) ` : ''}Bee’s dashboard`;
  app.innerHTML = `<nav class="tabs">${[['home', 'Home'], ['orders', 'Orders'], ['bake', 'To bake'], ['stock', 'Stock'], ['people', 'Customers'], ['sales', 'Sales'], ['shop', 'Shop']].map(([k, v]) => `<button data-do="tab" data-tab="${k}" ${tab === k ? 'aria-current="page"' : ''}>${v}${k === 'orders' && n ? ` <b>${n}</b>` : ''}</button>`).join('')}</nav>
<p id="said" role="status">${online ? esc(said) : 'No internet. New orders will show when you’re back online.'}</p><div class="view">${{home: homeView, orders: man ? addView : ordersView, bake: bakeView, stock: stockView, people: peopleView, sales: salesView, shop: shopView}[tab]()}</div>`;
  app.querySelector('.tabs').scrollLeft = nav; filter();
  if (jump) { const e = document.getElementById(jump); jump = ''; e?.scrollIntoView({block: 'start'}); }
  if (focus) { const e = document.getElementById(focus[0]); e?.focus({preventScroll: true}); try { e?.setSelectionRange(focus[1], focus[1]); } catch { /* number and date fields */ } }
}

// hides what doesn't match, without redrawing the box being typed in
function filter() { const q = (draft.find || '').trim().toLowerCase(); app.querySelectorAll('[data-find]').forEach(e => { e.hidden = !!q && !e.dataset.find.includes(q); }); }

/* ---------- actions ---------- */
const kitchen = doc(db, 'kitchen/main'), newKey = () => K.newId().slice(0, 8).toLowerCase();
async function saveKit(...pairs) { if (!hasKit) await setDoc(kitchen, {items: {}, recipes: {}}, {merge: true}); await updateDoc(kitchen, ...pairs.flatMap(([path, v]) => [new FieldPath(...path), v])); }
const okNum = v => v !== '' && Number.isFinite(+v) && +v >= 0 && +v < 1e7, clear = (...a) => a.forEach(k => { delete draft[k]; });
const taken = n => names().some(([, x]) => x.name.toLowerCase() === n.toLowerCase());
// taking ingredients off the stock when an order is made, and giving back exactly the same if that is undone
function makeUse(b, id, o = orders[id]) { if (usage[id]) return; const {use} = C.needs(o, kit), used = {}; for (const i in use) { const n = Math.min(use[i], kit.items[i].have || 0); if (n > 0) used[i] = n; } if (!Object.keys(use).length) return; b.set(doc(db, 'usage/' + id), {used}); for (const i in used) b.update(kitchen, new FieldPath('items', i, 'have'), increment(-used[i])); }
function giveBack(b, id) { if (!usage[id]) return; b.delete(doc(db, 'usage/' + id)); for (const i in usage[id].used) if (kit.items[i]) b.update(kitchen, new FieldPath('items', i, 'have'), increment(usage[id].used[i])); }
const now = () => Date.now(), settings = f => setDoc(doc(db, 'shop/settings'), {...shop, ...f});
async function move(id, f, o, more) { const b = writeBatch(db); more?.(b, id); b.update(doc(db, 'track/' + id), {...f, updated: now()}); if (o) b.update(doc(db, 'orders/' + id), o); await b.commit(); tell = id; }
const acts = {
  tab: d => { tab = d.tab; man = null; said = ''; delete draft.find; scrollTo(0, 0); }, fold: d => { open[d.k] = !open[d.k]; }, part: d => { part = d.k; rec = null; }, span: d => { span = d.k; }, period: d => { period = d.k; },
  manopen: () => { tab = 'orders'; man = []; said = ''; delete draft.find; scrollTo(0, 0); }, manclose: () => { man = null; said = ''; }, manless: d => { man.splice(+d.n, 1); },
  manadd() {
    const q = Number(draft.mqty ?? 1); let k = draft.mitem; if (!k) { said = 'Choose an item.'; return 'mitem'; } if (!Number.isInteger(q) || q < 1 || q > 500) { said = 'Enter how many, from 1 to 500.'; return 'mqty'; }
    if (k.startsWith('pop')) k += ':1'; if (k.startsWith('cookie')) { const x = M.addons.filter(a => draft['mx-' + a.id]).map(a => a.id).join('.'); if (x) k += ':' + x; }
    const had = man.find(i => i.k === k); had ? had.q += q : man.push({k, q, p: K.item(k).p}); clear('mitem', 'mqty', ...M.addons.map(a => 'mx-' + a.id)); said = ''; return 'mitem';
  },
  async mansave() {
    const v = k => String(draft[k] ?? '').trim(), date = draft.mdate ?? K.today(1), mode = draft.mmode || 'delivery', s = draft.mstate || 'confirmed', phone = K.phone(v('mphone')), fee = mode === 'pickup' ? 0 : Number(v('mfee'));
    if (!v('mname')) { said = 'Enter the customer’s name.'; return 'mname'; } if (v('mphone') && !phone) { said = 'Enter a 10-digit Indian mobile number, or leave it empty.'; return 'mphone'; }
    if (draft.mitem) { said = 'Tap Add item first, or clear the item you chose.'; return 'mitem'; } if (!man.length) { said = 'Add at least one item.'; return 'mitem'; }
    if (!/^\d{4}-\d\d-\d\d$/.test(date)) { said = 'Pick a date.'; return 'mdate'; } if (s !== 'done' && date < K.today()) { said = 'This date has passed. Pick a later date, or choose Paid and already delivered.'; return 'mdate'; }
    if (mode !== 'pickup' && (v('mfee') === '' || !Number.isInteger(fee) || fee < 0 || fee > 5000)) { said = 'Enter the delivery charge. Use 0 if it’s free.'; return 'mfee'; }
    const id = K.newId(), b = writeBatch(db), base = {items: JSON.stringify(man), total: manTotal(), date, slot: draft.mslot || 'any', mode, created: serverTimestamp()};
    // a past order counts as a sale on its own date
    const paidAt = s === 'confirmed' ? {} : {paidAt: date < K.today() ? Date.parse(date + 'T12:00:00+05:30') : now()};
    const o = {...base, name: v('mname'), phone, address: mode === 'pickup' ? '' : v('maddress'), area: mode === 'pickup' ? '' : v('marea'), note: v('mnote'), source: draft.mfrom || 'phone', ...paidAt};
    b.set(doc(db, 'orders/' + id), o); b.set(doc(db, 'track/' + id), {...base, status: s, updated: now(), delivery: fee, ...(pay.upi ? {upi: pay.upi, upiName: pay.upiName || ''} : {})}); if (s === 'done') makeUse(b, id, o);
    if (known) known[id] = []; await b.commit();
    clear(...Object.keys(draft).filter(k => /^m(from|name|phone|item|qty|date|slot|mode|address|area|fee|note|state|x-)/.test(k))); man = null; if (s === 'done') open.old = true; else tell = id; jump = 'o-' + id; said = `Order ${K.code(id)} saved.`;
  },
  async copymsg({id}) { try { await navigator.clipboard.writeText(message(id)); said = 'Message copied. Paste it in your chat with the customer.'; } catch { said = 'This browser didn’t allow copying.'; } },
  show: d => { tab = 'orders'; man = null; delete draft.find; jump = 'o-' + d.id; if (closedStates.includes(st(d.id))) open.old = true; }, person: d => { tab = 'people'; man = null; delete draft.find; open['c' + d.phone] = true; jump = 'c-' + d.phone; }, recipes: () => { tab = 'stock'; part = 'recipes'; rec = null; scrollTo(0, 0); },
  async bought({id}) { const v = draft['got-' + id] ?? document.getElementById('got-' + id).value; if (!okNum(v) || !+v) { said = 'Enter how much you bought.'; return 'got-' + id; } await saveKit([['items', id, 'have'], increment(+v)]); clear('got-' + id); said = `${kit.items[id].name} added to stock.`; },
  async copylist() { const t = C.shopping(toMake(), kit, until()).filter(x => x.buy).map(x => `${x.name}: ${C.amount(x.buy, x.unit)}`).join('\n'); try { await navigator.clipboard.writeText(t); said = 'Shopping list copied. Paste it anywhere.'; } catch { said = 'This browser didn’t allow copying.'; } },
  async starter() { const a = [['Cream cheese', 'g'], ['Dark chocolate', 'g'], ['White chocolate', 'g'], ['Milk chocolate', 'g'], ['Nutella', 'g'], ['Lotus Biscoff', 'g'], ['Millet flour', 'g'], ['Blueberries', 'g'], ['Coconut', 'g'], ['Nuts', 'g'], ['Popcorn', 'g']]; await saveKit(...a.filter(([n]) => !taken(n)).map(([name, unit]) => [['items', newKey()], {name, unit, have: 0, low: 0}])); said = 'Added. Tap each one to enter how much you have.'; },
  async additem() { const n = (draft.newname || '').trim(), h = draft.newhave || '0'; if (!n) { said = 'Type a name.'; return 'newname'; } if (taken(n)) { said = `${n} is already in your list.`; return 'newname'; } if (!okNum(h)) { said = 'Enter how much you have as a number.'; return 'newhave'; } await saveKit([['items', newKey()], {name: n, unit: draft.newunit || 'g', have: +h, low: 0}]); clear('newname', 'newhave', 'newunit'); said = n + ' added.'; return 'newname'; },
  async saveitem({id}) { const x = kit.items[id], n = (draft['in-' + id] ?? x.name).trim(), h = draft['ih-' + id] ?? x.have ?? 0, l = draft['il-' + id] || (draft['il-' + id] === '' ? 0 : x.low || 0); if (!n) { said = 'Type a name.'; return 'in-' + id; } if (!okNum(h)) { said = 'Enter how much you have as a number.'; return 'ih-' + id; } if (!okNum(l)) { said = 'Enter the warning amount as a number.'; return 'il-' + id; } await saveKit([['items', id], {name: n, unit: draft['iu-' + id] || x.unit, have: +h, low: +l}]); clear('in-' + id, 'iu-' + id, 'ih-' + id, 'il-' + id); open['i' + id] = false; said = n + ' saved.'; },
  async dropitem({id}) { const n = kit.items[id].name; await saveKit([['items', id], deleteField()], ...Object.keys(kit.recipes).filter(k => id in kit.recipes[k].uses).map(k => [['recipes', k, 'uses', id], deleteField()])); open['i' + id] = false; said = n + ' removed.'; },
  openrec: ({key}) => { const r = kit.recipes[key]; rec = {key, makes: r?.makes ?? 1, uses: Object.fromEntries(Object.entries(r?.uses || {}).filter(([i]) => kit.items[i]))}; said = ''; scrollTo(0, 0); }, closerec: () => { rec = null; }, unuse: d => { delete rec.uses[d.id]; },
  async quick() { const n = (draft.quick || '').trim(); if (!n) { said = 'Type a name.'; return 'quick'; } let id = names().find(([, x]) => x.name.toLowerCase() === n.toLowerCase())?.[0]; if (!id) { id = newKey(); const x = {name: n, unit: draft.quicku || 'g', have: 0, low: 0}; await saveKit([['items', id], x]); kit.items[id] ||= x; } rec.uses[id] ??= ''; clear('quick', 'quicku'); said = ''; return 'u-' + id; },
  async saverec() {
    if (!okNum(rec.makes) || !+rec.makes) { said = 'Enter how many one batch makes.'; return 'makes'; } const ids = Object.keys(rec.uses), bad = ids.find(i => !okNum(rec.uses[i]) || !+rec.uses[i]);
    if (!ids.length) { said = 'Add at least one ingredient.'; return 'pick'; } if (bad) { said = `Enter how much ${kit.items[bad]?.name} one batch takes.`; return 'u-' + bad; }
    await saveKit([['recipes', rec.key], {makes: +rec.makes, uses: Object.fromEntries(ids.map(i => [i, +rec.uses[i]]))}]); said = C.nameOf(rec.key) + ' recipe saved.'; rec = null;
  },
  async droprec() { await saveKit([['recipes', rec.key], deleteField()]); rec = null; said = 'Recipe deleted.'; },
  async note({phone}) { const n = (draft['note-' + phone] ?? '').trim(); if (draft['note-' + phone] === undefined) { said = 'Nothing changed.'; return; } n ? await setDoc(doc(db, 'crm/' + phone), {note: n}) : await deleteDoc(doc(db, 'crm/' + phone)); clear('note-' + phone); said = 'Note saved. Only you can see it.'; },
  csv() {
    const cell = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }, a = sales(...range()), out = [['Paid on', 'Order', 'Customer', 'Phone', 'Items', 'For date', 'Bakes (Rs)', 'Delivery (Rs)', 'Status', 'Came from'], ...a.map(o => [paidDay(o), K.code(o.id), o.name, o.phone, K.lines(o.items).map(i => `${i.q} x ${i.n}${i.d ? ` (${i.d})` : ''}`).join('; '), o.date, o.total, tracks[o.id]?.delivery || 0, STATE[o.s], FROM[o.source] || 'Website'])].map(x => x.map(cell).join(',')).join('\r\n');
    const l = document.createElement('a'); l.href = URL.createObjectURL(new Blob(['\ufeff' + out], {type: 'text/csv'})); l.download = `bees-sales-${K.today()}.csv`; l.click(); setTimeout(() => URL.revokeObjectURL(l.href), 5000); said = 'Downloaded.';
  }, more: d => { open[d.id] = open[d.id] === d.part ? '' : d.part; open['del' + d.id] = false; }, sure: d => { open['del' + d.id] = true; }, old: () => { open.old = !open.old; }, told: () => { tell = ''; },
  async accept({id}) {
    const up = orders[id].mode === 'pickup', raw = draft['fee-' + id] ?? '', fee = up ? 0 : Number(raw);
    if (!up && (raw === '' || !Number.isInteger(fee) || fee < 0 || fee > 5000)) { said = 'Enter the delivery charge first. Use 0 if it’s free.'; return `fee-${id}`; }
    await move(id, {status: 'confirmed', delivery: fee, ...(pay.upi ? {upi: pay.upi, upiName: pay.upiName || ''} : {})});
    said = pay.upi ? 'Accepted. Now tell the customer on WhatsApp.' : 'Accepted. Add your UPI ID in Shop so customers can pay from their order page.';
  },
  async decline({id}) { const why = (draft['why-' + id] ?? 'We’re full that day.').trim(); await move(id, {status: 'declined', reason: why}); if (draft['shut-' + id]) await settings({closed: [...new Set([...shop.closed, orders[id].date])]}); open[id] = ''; open.old = true; said = 'Declined. Let the customer know on WhatsApp.'; },
  async to({id, to}) { await move(id, {status: to, ...(to === 'cancelled' ? {reason: ''} : {})}, to === 'paid' ? {paidAt: now()} : null, to === 'ready' ? makeUse : null); open[id] = ''; if (closedStates.includes(to)) open.old = true; said = 'Updated. The customer’s order page shows it now.'; },
  async back({id}) { const s = st(id), prev = {confirmed: 'new', paid: 'confirmed', ready: 'paid', done: 'ready', declined: 'new', cancelled: 'new'}[s]; await move(id, {status: prev, ...(prev === 'new' ? {delivery: deleteField(), upi: deleteField(), upiName: deleteField(), paidClaim: deleteField(), cancelAsked: deleteField(), reason: deleteField()} : {})}, ['confirmed', 'new'].includes(prev) ? {paidAt: deleteField()} : null, prev === 'paid' ? giveBack : null); tell = ''; said = 'Moved back one step.'; },
  async redate({id}) { const d = draft['day-' + id]; if (!d || d < K.today()) { said = 'Pick a date from today onwards.'; return `day-${id}`; } await move(id, {date: d}, {date: d}); said = 'Date changed to ' + K.day(d) + '.'; },
  async erase({id}) { const b = writeBatch(db); b.delete(doc(db, 'orders/' + id)); b.delete(doc(db, 'track/' + id)); if (usage[id]) b.delete(doc(db, 'usage/' + id)); await b.commit(); said = 'Order deleted.'; },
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
  const b = e.target.closest('[data-do]'); if (!b || busy) return; const a = b.dataset.do; if (b.matches('summary')) e.preventDefault();
  let focus; busy = true; if (b.matches('button')) b.disabled = true;
  try { focus = await acts[a]({...b.dataset}); } catch (x) { said = problem(x); }
  busy = false; if (a === 'retry' || a === 'out') return;
  if (owner) render(); else { const v = document.querySelector('#email')?.value; login(); if (v) document.querySelector('#email').value = v; }
  if (focus) document.getElementById(focus)?.focus(); if (said && a !== 'told') document.querySelector('#said')?.scrollIntoView({block: 'nearest'});
});
app.addEventListener('input', e => { const k = e.target.dataset.draft; if (k) draft[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value; if (k === 'find') filter(); const u = e.target.dataset.rec; if (u && rec) u === 'makes' ? rec.makes = e.target.value : rec.uses[u] = e.target.value; });
app.addEventListener('change', async e => {
  if ('redraw' in e.target.dataset) { render(); return; }
  if (rec && e.target.value && 'pick' in e.target.dataset) { const id = e.target.value; rec.uses[id] = ''; render(); document.getElementById('u-' + id)?.focus(); return; }
  if (rec && e.target.value && 'copy' in e.target.dataset) { const x = kit.recipes[e.target.value]; rec.makes = x.makes; rec.uses = {...x.uses}; render(); return; }
  const {sold} = e.target.dataset, pick = 'pickup' in e.target.dataset; if (!sold && !pick) return;
  try { await settings(pick ? {pickup: e.target.checked} : {soldOut: e.target.checked ? [...new Set([...shop.soldOut, sold])] : shop.soldOut.filter(x => x !== sold)}); said = 'Saved. The website uses it now.'; } catch (x) { said = problem(x); }
  render();
});
app.addEventListener('submit', async e => {
  e.preventDefault(); const m = document.querySelector('#email').value.trim(), p = document.querySelector('#pass').value, b = e.target.querySelector('.add'); b.disabled = true;
  try { await (fresh ? createUserWithEmailAndPassword : signInWithEmailAndPassword)(auth, m, p); } catch (x) { said = mistakes[x.code] || 'That didn’t work. Try again.'; login(); document.querySelector('#email').value = m; document.querySelector('#pass').focus(); }
});
for (const n of ['online', 'offline']) addEventListener(n, () => { online = n === 'online'; render(); });
setInterval(() => { if (owner && !man && ['orders', 'home'].includes(tab) && !document.hidden && !busy) render(); }, 60000);
if ('serviceWorker' in navigator && !EMU) navigator.serviceWorker.register('seller-sw.js').catch(() => {});
onAuthStateChanged(auth, enter);

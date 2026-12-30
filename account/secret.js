// Usernames, passwords and the secret question, without any server code of our own.
// Firebase needs an email, so a username becomes an address nobody can receive mail on.
// The typed password never leaves the browser: Firebase gets a key made from it, and that key is what the secret answer unlocks.
// The database allows 5 answers a day per username (see firestore.rules), so answers can't be guessed by trying many.
import {createUserWithEmailAndPassword, signInWithEmailAndPassword, updatePassword, reauthenticateWithCredential, EmailAuthProvider, signOut} from 'firebase/auth';
const K = window.KIT, te = new TextEncoder(), DOMAIN = '@login.bees-subtly-sweet.web.app';
const hex = b => Array.from(new Uint8Array(b), x => x.toString(16).padStart(2, '0')).join(''), unhex = s => new Uint8Array(s.match(/../g).map(x => parseInt(x, 16)));
async function stretch(text, salt, bytes) {
  const k = await crypto.subtle.importKey('raw', te.encode(text), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({name: 'PBKDF2', hash: 'SHA-256', salt: te.encode(salt), iterations: 310000}, k, bytes * 8);
}
export const cleanName = n => n.trim().toLowerCase();
export const okName = n => /^[a-z0-9_]{3,20}$/.test(n);
export const nameOf = u => u?.email?.endsWith(DOMAIN) ? u.email.slice(0, -DOMAIN.length) : '';
export const cleanAnswer = a => a.normalize('NFKC').toLowerCase().replace(/[\s.,'’"!?-]+/g, '');
const loginKey = async (name, pass) => hex(await stretch(pass, 'bees-login:' + name, 32));
async function fromAnswer(answer, salt) { const b = await stretch(cleanAnswer(answer), 'bees-answer:' + salt, 64); return {id: hex(b.slice(0, 32)), key: await crypto.subtle.importKey('raw', b.slice(32), 'AES-GCM', false, ['encrypt', 'decrypt'])}; }
async function saveSecret(name, pass, question, answer) {
  const salt = hex(crypto.getRandomValues(new Uint8Array(16))), {id, key} = await fromAnswer(answer, salt), iv = crypto.getRandomValues(new Uint8Array(12));
  const box = hex(iv) + hex(await crypto.subtle.encrypt({name: 'AES-GCM', iv}, key, te.encode(pass)));
  const r = await K.commit([K.put('recover/' + name, {question, salt}), K.put('recoverkey/' + name, {id, box})]); if (r !== 200) throw r;
}
export async function signUp(auth, name, pass, question, answer) {
  const k = await loginKey(name, pass), c = await createUserWithEmailAndPassword(auth, name + DOMAIN, k);
  K.uid = c.user.uid; K.token = () => c.user.getIdToken();
  try { await saveSecret(name, k, question, answer); } catch { return false; }
  return true;
}
export const logIn = async (auth, name, pass) => signInWithEmailAndPassword(auth, name + DOMAIN, await loginKey(name, pass));
export async function change(auth, pass, next, question, answer) {
  const u = auth.currentUser, name = nameOf(u), k = await loginKey(name, pass);
  await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, k));
  const n = next ? await loginKey(name, next) : k;
  if (next) await updatePassword(u, n);
  await saveSecret(name, n, question, answer);
}
export const question = async name => (await K.get('recover/' + name))?.question || '';
// throws 'wrong', 'locked' or a network error
export async function reset(auth, name, answer, next) {
  const r = await K.get('recover/' + name); if (!r) throw 'wrong';
  const {id, key} = await fromAnswer(answer, r.salt), t = await K.get('tries/' + name), old = t && Date.now() - Date.parse(t.first) > 864e5 + 6e4;
  if (t && !old && t.n >= 5) throw 'locked';
  const s = await K.commit([t && !old ? K.put('tries/' + name, {first: {time: t.first}, n: t.n + 1}, ['at']) : K.put('tries/' + name, {n: 1}, ['first', 'at']), K.put('guesses/' + name, {guess: id}, ['at'])]);
  if (s === 403) throw 'locked'; if (s !== 200) throw s;
  let k; try { k = await K.get('recoverkey/' + name); } catch (e) { if (e === 403) throw 'wrong'; throw e; }
  if (!k) throw 'wrong';
  const b = unhex(k.box), pass = new TextDecoder().decode(await crypto.subtle.decrypt({name: 'AES-GCM', iv: b.slice(0, 12)}, key, b.slice(12)));
  const c = await signInWithEmailAndPassword(auth, name + DOMAIN, pass), n = await loginKey(name, next);
  K.uid = c.user.uid; K.token = () => c.user.getIdToken();
  await updatePassword(c.user, n); await saveSecret(name, n, r.question, answer);
  await K.commit([K.drop('guesses/' + name), K.drop('tries/' + name)]).catch(() => {});
}
export const forget = name => K.commit([K.drop('recoverkey/' + name), K.drop('recover/' + name), K.drop('guesses/' + name), K.drop('tries/' + name)]);
export {signOut};

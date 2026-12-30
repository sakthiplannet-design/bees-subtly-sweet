// Customer login, used by the shop (small) and the account page. It is separate from the seller's login, so both can be open in one browser.
import {initializeApp} from 'firebase/app';
import {initializeAuth, connectAuthEmulator, onAuthStateChanged, indexedDBLocalPersistence, browserLocalPersistence, browserPopupRedirectResolver} from 'firebase/auth';
const M = window.BEES, K = window.KIT, EMU = window.BEES_EMU;
export function open(popup) {
  const app = initializeApp({apiKey: M.db.key, projectId: M.db.project, authDomain: M.db.project + '.firebaseapp.com'}, 'customer');
  const auth = initializeAuth(app, {persistence: [indexedDBLocalPersistence, browserLocalPersistence], ...(popup ? {popupRedirectResolver: browserPopupRedirectResolver} : {})});
  if (EMU) connectAuthEmulator(auth, 'http://' + EMU.auth, {disableWarnings: true});
  return auth;
}
export const watch = (auth, f) => onAuthStateChanged(auth, u => {
  K.uid = u?.uid || ''; K.token = u ? () => u.getIdToken() : null;
  try { u ? localStorage.setItem('bees-in', '1') : localStorage.removeItem('bees-in'); } catch { /* private window */ }
  f(u);
});

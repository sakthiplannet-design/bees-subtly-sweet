// Loaded by the shop only when this browser was logged in before: fills in saved details and ties new orders to the account.
import {open, watch} from './core.js';
const K = window.KIT;
export default new Promise(done => watch(open(false), async u => {
  let me = null; if (u) try { me = await K.get('customers/' + u.uid) || {}; } catch { me = {}; }
  done(me);
}));

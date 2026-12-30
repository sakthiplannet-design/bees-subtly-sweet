// Ingredient sums. A recipe is {makes, uses: {ingredient id: amount}}; amounts are in the ingredient's own unit (g, ml or pieces).
const K = window.KIT, M = window.BEES;
export const products = [
  ...M.cheesecakes.flavours.flatMap(f => M.cheesecakes.sizes.map(s => ({key: `cake:${f.id}:${s.id}`, name: `${f.name} cheesecake, ${s.name.toLowerCase()}`, group: 'Cheesecakes', per: 'cakes'}))),
  ...M.cookies.map(c => ({key: 'cookie:' + c.id, name: c.name, group: 'Millet cookies', per: 'cookies'})),
  ...M.addons.map(a => ({key: 'add:' + a.id, name: a.name, group: 'Cookie add ons', per: 'cookies'})),
  ...M.popcorn.coats.map(c => ({key: 'pop:' + c.id, name: `Popcorn cookies, ${c.name.toLowerCase()} chocolate`, group: 'Popcorn cookies', per: 'packs of 100g'})),
];
export const nameOf = key => products.find(p => p.key === key)?.name || key;
// what one order line is made of: [recipe key, how many]
const parts = i => { const [t, a, b = ''] = i.k.split(':'); return t === 'cake' ? [[i.k, i.q]] : t === 'cookie' ? [['cookie:' + a, i.q], ...(b ? b.split('.').map(x => ['add:' + x, i.q]) : [])] : t === 'pop' ? [['pop:' + a, i.q * (+b || 1)]] : []; };
const tidy = n => Math.round(n * 100) / 100;
export function needs(order, kit) {
  const use = {}, missing = new Set();
  for (const line of K.lines(order.items)) for (const [key, n] of parts(line)) {
    const r = kit.recipes[key]; if (!r) { missing.add(key); continue; }
    for (const id in r.uses) if (kit.items[id]) use[id] = tidy((use[id] || 0) + r.uses[id] * n / r.makes);
  }
  return {use, missing: [...missing]};
}
// Stock goes to the earliest date first, so a shortage shows on the order that would really run out.
export function plan(list, kit) {
  const left = Object.fromEntries(Object.entries(kit.items).map(([id, x]) => [id, x.have || 0])), per = {};
  for (const o of list) {
    const {use, missing} = needs(o, kit), short = {};
    for (const id in use) { if (use[id] > left[id]) short[id] = tidy(use[id] - left[id]); left[id] = Math.max(0, tidy(left[id] - use[id])); }
    per[o.id] = {use, missing, short};
  }
  return per;
}
export function shopping(list, kit, until) {
  const total = {}; for (const o of list) if (o.date <= until) { const {use} = needs(o, kit); for (const id in use) total[id] = tidy((total[id] || 0) + use[id]); }
  return Object.entries(kit.items).map(([id, x]) => ({id, ...x, need: total[id] || 0, buy: tidy(Math.max(0, (total[id] || 0) - (x.have || 0)))}))
    .filter(x => x.need || (x.low && x.have < x.low)).sort((a, b) => (b.buy > 0) - (a.buy > 0) || a.name.localeCompare(b.name));
}
export const amount = (n, unit) => unit === 'pcs' ? tidy(n) + (n === 1 ? ' piece' : ' pieces') : n >= 1000 ? tidy(n / 1000) + (unit === 'g' ? ' kg' : ' litres') : tidy(n) + ' ' + unit;

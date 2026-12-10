// Logique pure : fusion des ingrédients en liste d'épicerie.

export function norm(name) {
  let k = String(name ?? '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().replace(/\s+/g, ' ');
  // Pluriel simple, mot par mot (pommes de terre → pomme de terre)
  k = k.split(' ').map(w => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ');
  return k;
}

const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');

export function mergeQty(qtys) {
  const num = new Map();
  const other = [];
  for (const raw of qtys || []) {
    const q = String(raw ?? '').trim();
    if (!q) continue;
    const m = q.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
    if (m) {
      const unit = m[2].trim();
      num.set(unit, (num.get(unit) || 0) + parseFloat(m[1].replace(',', '.')));
    } else if (!other.includes(q)) {
      other.push(q);
    }
  }
  return [...[...num].map(([u, n]) => fmt(n) + (u ? ' ' + u : '')), ...other].join(' + ');
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' });

export function buildGrocery(state) {
  const map = new Map();
  const add = (name, qty, from, extra) => {
    const key = norm(name);
    if (!key) return;
    let it = map.get(key);
    if (!it) { it = { key, name: String(name).trim(), qtys: [], from: [], extra: false }; map.set(key, it); }
    if (qty) it.qtys.push(qty);
    if (from && !it.from.includes(from)) it.from.push(from);
    if (extra) it.extra = true;
  };
  const selected = new Set(state.selected || []);
  for (const m of state.meals || []) {
    if (!selected.has(m.id)) continue;
    for (const i of m.ingredients || []) add(i.name, i.qty, m.name, false);
  }
  for (const x of state.extras || []) add(x.name, '', '', true);

  const home = new Set((state.pantry || []).map(p => norm(p.name)));
  const checked = state.checked || {};
  const items = [...map.values()].map(({ qtys, ...it }) => ({
    ...it, qty: mergeQty(qtys), home: home.has(it.key), done: !!checked[it.key],
  }));
  const byName = (a, b) => collator.compare(a.name, b.name);
  return {
    buy: items.filter(i => !i.home).sort((a, b) => (a.done - b.done) || byName(a, b)),
    have: items.filter(i => i.home).sort(byName),
  };
}

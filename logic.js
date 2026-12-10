// Logique pure : fusion des ingrédients en liste d'épicerie.

export function norm(name) {
  let k = String(name ?? '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[’‘`´]/g, "'").replace(/[-‐–—_]/g, ' ')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .trim().replace(/\s+/g, ' ');
  // Pluriel simple, mot par mot (pommes de terre → pomme de terre)
  k = k.split(' ').map(w => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ');
  return k;
}

const unitKey = u => norm(u);

const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');

export function mergeQty(qtys) {
  const num = new Map();
  const other = [];
  for (const raw of qtys || []) {
    const q = String(raw ?? '').trim();
    if (!q) continue;
    // Un nombre suivi de rien, d'un espace ou d'une lettre (pas 1/2, pas 2-3)
    const m = q.match(/^(\d+(?:[.,]\d+)?)(?![\d\/\-–.,])\s*(.*)$/);
    if (m) {
      const label = m[2].trim();
      const k = unitKey(label);
      const cur = num.get(k) || { n: 0, label, plural: '' };
      cur.n += parseFloat(m[1].replace(',', '.'));
      if (/[sx]$/i.test(label) && !cur.plural) cur.plural = label;
      num.set(k, cur);
    } else if (!other.includes(q)) {
      other.push(q);
    }
  }
  const nums = [...num.values()].map(({ n, label, plural }) => {
    const u = n > 1 && plural ? plural : label;
    return fmt(n) + (u ? ' ' + u : '');
  });
  return [...nums, ...other].join(' + ');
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
    ...it, qty: mergeQty(qtys), home: home.has(it.key) && !it.extra, done: !!checked[it.key],
  }));
  const byName = (a, b) => collator.compare(a.name, b.name);
  return {
    buy: items.filter(i => !i.home).sort((a, b) => (a.done - b.done) || byName(a, b)),
    have: items.filter(i => i.home).sort(byName),
  };
}

// Valide un état lu du stockage ; null si inutilisable.
const TABS = ['repas', 'epicerie', 'maison'];
const str = v => (v == null ? '' : String(v));
const rid = () => Math.random().toString(36).slice(2, 10);

export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.meals)) return null;
  const arr = v => (Array.isArray(v) ? v : []);
  const meals = raw.meals
    .filter(m => m && typeof m === 'object' && str(m.name).trim())
    .map(m => ({
      id: str(m.id) || rid(),
      name: str(m.name).trim(),
      emoji: str(m.emoji) || '🍽️',
      ingredients: arr(m.ingredients)
        .filter(i => i && typeof i === 'object' && str(i.name).trim())
        .map(i => ({ name: str(i.name).trim(), qty: str(i.qty).trim() })),
    }));
  const items = v => arr(v).filter(x => x && typeof x === 'object' && str(x.name).trim())
    .map(x => ({ id: str(x.id) || rid(), name: str(x.name).trim() }));
  const checked = raw.checked && typeof raw.checked === 'object' && !Array.isArray(raw.checked) ? { ...raw.checked } : {};
  return {
    meals,
    selected: arr(raw.selected).map(str).filter(Boolean),
    pantry: items(raw.pantry),
    extras: items(raw.extras),
    checked,
    tab: TABS.includes(raw.tab) ? raw.tab : 'repas',
  };
}

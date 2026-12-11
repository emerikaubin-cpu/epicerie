// Logique pure : import d'une liste collée, classement des rayons, validation de l'état.

export function norm(name) {
  let k = String(name ?? '').toLowerCase()
    .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
    .replace(/[’‘`´]/g, "'").replace(/[-‐–—_/]/g, ' ')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^\p{L}\p{N}'& ]/gu, ' ').replace(/'/g, ' ')
    .trim().replace(/\s+/g, ' ');
  return k.split(' ').map(w => (w.length > 3 ? w.replace(/[sx]$/, '') : w)).join(' ');
}

const cap = s => s.charAt(0).toLocaleUpperCase('fr') + s.slice(1);

// « Tomates 🍅 6 » → { name: 'Tomates 🍅', note: '6' }
// La note commence au premier mot (après le premier) qui est un nombre, « x2 », un prix ou 🏠 / 🧔.
export function splitNote(line) {
  const words = String(line ?? '').trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  const isNote = w => /^\d/.test(w) || /^x\d/i.test(w) || /^(🏠|🧔)/u.test(w);
  let i = words.findIndex((w, k) => k > 0 && isNote(w));
  if (i < 0) i = words.length;
  return { name: cap(words.slice(0, i).join(' ')), note: words.slice(i).join(' ') };
}

// ---------- Rayons ----------
const RAYONS = {
  'Boulangerie': {
    first: 'pain baguette bagel brioche chocolatine croissant danoise muffin gateau tarte profiterole miche naan tortilla pita madeleine crouton kaiser vapeur tiramisu dessert',
    phrases: ['pizza froide', 'pate a pizza', 'boule pate pizza', 'pizza kit'],
  },
  'Fruits et légumes': {
    first: 'mais melon cantaloup brocoli tomate banane framboise fraise bleuet mure raisin cerise ananas mangue clementine orange pamplemousse nectarine kiwi citron lime pomme poire oignon patate rutabaga betterave carotte courgette fenouil rapini poireau champignon shiitake aubergine celeri ail gingembre echalote chou poivron panais avocat laitue romaine radis feve asperge bok epinard bb jalapeno salade mesclun concombre persil ciboulette basilic menthe coriandre romarin haricot legume pdt mandarine',
    phrases: ['pois sucre', 'mini carotte', 'mini concombre'],
  },
  'Viandes et poissons': {
    first: 'homard poulet canard dinde haut filet morue crevette petoncle goberge cotelette epaule roti saumon truite bavette cube saucisse brochette laniere boeuf porc jarret os surlonge steak flanc cote aiglefin poisson viande tournedos burger galette thon fish aile cordon poitrine rondelle',
    phrases: [],
  },
  'Fromages et charcuteries': {
    first: 'fromage cheddar parmesan gruyere emmenthal peccorino pecorino havarti boursin feta bocconcini mozzarina mozzarella brie provolone ricotta suisse raclette fondue capicolli capicollo salami pepperoni saucisson jambon speck pancetta antipasto prosciutto bacon creton olive hummu tzatziki carre tranche trempette',
    phrases: ['pate de campagne', 'viande froide', 'poitrine dinde fumee', 'poitrine de dinde', 'pot d olive', 'sauce tzatziki'],
  },
  'Produits laitiers': {
    first: 'lait oeuf creme yogourt yop kefir beurre cottage single philadelphia cheezwhiz oiko',
    phrases: ['fromage a la creme', 'boule mozzarella'],
  },
  'Surgelés': {
    first: 'frite sorbet popsicle drumstick gaufre edamame dumpling pizza tourtiere',
    phrases: ['creme glacee', 'congele', 'surgele', 'vol au vent', 'pate au poulet', 'patate rissolee', 'patate en cube', 'riz frit', 'mini tartelette', 'soupe thai', 'tortellini'],
  },
  'Boissons': {
    first: 'eau jus liqueur tonic biere vin gatorade bubbly cafe the',
    phrases: [],
  },
  'Collations': {
    first: 'chip dorito tostito bonbon arachide popcorn gomme biscuit barre craquelin noix amande cashew chocolat m&m crisper eggie pouding compote fruit patte celebration chocomax meli',
    phrases: ['raisins sec', 'raisin chocolat', 'galette de riz', 'petits poisson', 'mangue sechee', 'fruits seche'],
  },
  'Épicerie': {
    first: 'sauce pate fusilli rotini rigatoni penne macaroni coquille farfalle fettucini spaghetti spaghettoni spaghettini linguini tortiglioni bucatini orzo nouille vermicelle riz quinoa couscous soupe bouillon huile vinaigre vinaigrette moutarde ketchup mayonnaise relish cornichon capre coeur epice sel poivre sucre cassonade melasse farine levure cacao cereale gruau flocon miel confiture nutella sirop essence poudre bicarbonate corn fecule chapelure panko origan curcuma cumin cari cardamone paprika piment sarriette herbe feuille harissa sambal bragg tamari salsa pesto can granola croque cherrio enveloppe sidekick ramen herbamare canneberge gelee brisure pepite conserve',
    phrases: ['beurre arachide', 'lait de coco', 'lait amande', 'lait d amande', 'mais en creme', 'mais en grain', 'tomates de', 'tomate broyee', 'tomates sechee', 'champignons en bte', 'champignons seche', 'haricots rouge', 'haricots blanc', 'haricots noir', 'haricots verts coupe', 'pois chiche', 'pois jaune', 'petits poi', 'carottes et poi', 'chou marine', 'oignons sucre', 'patates ronde', 'ananas en conserve', 'poires conserve', 'salade de fruit', 'salade macaroni', 'cruche vinaigre', 'jus de tomate', 'legumes sauce a spaghetti', 'legumes a soupe'],
  },
  'Ménage': {
    first: 'essuie mouchoir papier sac tide assouplissant vim sos pastille eponge chiffon finish hertel scrubbing moule serviettes',
    phrases: ['savon vaisselle', 'savon linge', 'savon a linge', 'sacs poubelle', 'serviettes humide'],
  },
  'Santé et beauté': {
    first: 'dentifrice soie shampooing deodorant antisudorifique savon gel tampon demaquillant mascara cepacol coton cure advil tylenol probiotique genacol goutte brosse lame',
    phrases: ['creme solaire', 'serviettes sanitaire', 'sel d epsom', 'tampons yeux'],
  },
  'Divers': {
    first: 'bas culotte t mitaine ceinture tape semence balai lave gaterie carte cadeau',
    phrases: ['essuie glace', 'sacs caca'],
  },
};

const FIRST = new Map();
const PHRASES = [];
for (const [rayon, { first, phrases }] of Object.entries(RAYONS)) {
  for (const w of first.split(' ')) { const k = norm(w); if (k && !FIRST.has(k)) FIRST.set(k, rayon); }
  for (const p of phrases) PHRASES.push([norm(p), rayon]);
}
PHRASES.sort((a, b) => b[0].length - a[0].length); // la phrase la plus précise d'abord

export function classify(name) {
  const k = norm(name);
  if (!k) return null;
  const padded = ` ${k} `;
  for (const [p, r] of PHRASES) if (padded.includes(` ${p}`)) return r;
  const words = k.split(' ');
  if (FIRST.has(words[0])) return FIRST.get(words[0]);
  for (const w of words.slice(1)) if (FIRST.has(w)) return FIRST.get(w);
  return null;
}

function labelGroup(items) {
  const count = new Map();
  let total = 0;
  for (const it of items) {
    const r = classify(it.name);
    if (!r) continue;
    total++;
    count.set(r, (count.get(r) || 0) + 1);
  }
  if (!total) return 'Divers';
  const [first, second] = [...count].sort((a, b) => b[1] - a[1]); // tri stable : ordre d'apparition en cas d'égalité
  if (second && second[1] >= 2 && second[1] >= total * 0.3) return `${first[0]} · ${second[0]}`;
  return first[0];
}

// ---------- Import d'une liste collée ----------
const BULLET = /^\s*(?:[◦•●○▪▫◻◼☐☑✓✔✗✘*·‣⁃-]|\[[ xX✓]?\])\s*/u;

export function parseList(text) {
  const lines = String(text ?? '').split(/\r?\n/);
  const hasBullets = lines.some(l => BULLET.test(l) && l.replace(BULLET, '').trim());
  const stores = [];
  let store = null, group = null;
  const newStore = name => { store = { name, groups: [] }; stores.push(store); group = null; };

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { group = null; continue; }
    const isItem = hasBullets ? BULLET.test(raw) : true;
    if (!isItem) { newStore(line.replace(/[:：]\s*$/, '').trim()); continue; }
    const content = raw.replace(BULLET, '').trim();
    if (!content) continue;
    if (!store) newStore('Ma liste');
    if (!group) { group = []; store.groups.push(group); }
    group.push(splitNote(content));
  }

  const out = [];
  for (const s of stores) {
    const seen = new Set();
    const aisles = [];
    for (const g of s.groups) {
      const items = g.filter(it => { const k = norm(it.name); if (!k || seen.has(k)) return false; seen.add(k); return true; });
      if (!items.length) continue;
      const name = labelGroup(items);
      const same = aisles.find(a => a.name === name);
      if (same) same.items.push(...items); else aisles.push({ name, items });
    }
    if (aisles.length) out.push({ name: s.name, aisles });
  }
  return out;
}

// ---------- Validation de l'état sauvegardé ----------
const str = v => (v == null ? '' : String(v));
const rid = () => Math.random().toString(36).slice(2, 10);
const arr = v => (Array.isArray(v) ? v : []);

export function sanitizeState(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.stores)) return null;
  const stores = raw.stores
    .filter(s => s && typeof s === 'object' && str(s.name).trim())
    .map(s => ({
      id: str(s.id) || rid(),
      name: str(s.name).trim(),
      aisles: arr(s.aisles).filter(a => a && typeof a === 'object').map(a => ({
        id: str(a.id) || rid(),
        name: str(a.name).trim() || 'Divers',
        items: arr(a.items).filter(i => i && typeof i === 'object' && str(i.name).trim()).map(i => ({
          id: str(i.id) || rid(),
          name: str(i.name).trim(),
          note: str(i.note).trim(),
          need: !!i.need,
          got: !!i.got,
        })),
      })),
    }));
  return {
    stores,
    current: stores.some(s => s.id === raw.current) ? raw.current : (stores[0]?.id ?? null),
    mode: raw.mode === 'liste' ? 'liste' : 'catalogue',
  };
}

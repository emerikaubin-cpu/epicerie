import { norm, buildGrocery, sanitizeState } from './logic.js';

const KEY = 'epicerie.v1';
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const collator = new Intl.Collator('fr', { sensitivity: 'base' });
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const tap = () => { try { navigator.vibrate?.(8); } catch {} };

const I = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 4.5v15M4.5 12h15"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><circle cx="7.6" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.4" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
  info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9.6"/><path d="M12 10.8v6"/><circle cx="12" cy="7.5" r="1.1" fill="currentColor" stroke="none"/></svg>',
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 11 12 4l8.5 7"/><path d="M5.8 9.4V20h12.4V9.4"/></svg>',
  cart: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h3l2.6 12.3h12.2L23.6 9H7.4"/><circle cx="10.5" cy="21.6" r="1.6"/><circle cx="19.5" cy="21.6" r="1.6"/></svg>',
};

// ---------- État ----------
function seed() {
  const m = (emoji, name, list) => ({
    id: uid(), emoji, name,
    ingredients: list.map(([n, q = '']) => ({ name: n, qty: q })),
  });
  return {
    meals: [
      m('🍝', 'Spaghetti bolognaise', [['Spaghetti', '1 paquet'], ['Bœuf haché', '1 lb'], ['Sauce tomate', '1 pot'], ['Oignon', '1'], ['Ail'], ['Parmesan']]),
      m('🌮', 'Tacos', [['Tortillas', '1 paquet'], ['Bœuf haché', '1 lb'], ['Laitue'], ['Tomates', '2'], ['Fromage râpé'], ['Crème sure']]),
      m('🥧', 'Pâté chinois', [['Bœuf haché', '1 lb'], ['Maïs en crème', '1 boîte'], ['Pommes de terre', '5'], ['Oignon', '1'], ['Beurre'], ['Lait']]),
      m('🍗', 'Sauté au poulet', [['Poitrines de poulet', '2'], ['Brocoli', '1'], ['Poivron', '1'], ['Riz'], ['Sauce soya']]),
      m('🍲', 'Soupe aux légumes', [['Bouillon de poulet', '1 L'], ['Carottes', '3'], ['Céleri'], ['Pommes de terre', '2'], ['Oignon', '1']]),
      m('🥞', 'Crêpes du dimanche', [['Farine'], ['Œufs', '3'], ['Lait'], ["Sirop d'érable"]]),
    ],
    selected: [],
    pantry: ['Beurre', 'Riz', 'Sauce soya', 'Farine'].map(name => ({ id: uid(), name })),
    extras: [],
    checked: {},
    tab: 'repas',
  };
}

function loadState() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (!raw) return seed();
  try {
    const s = sanitizeState(JSON.parse(raw));
    if (s) return s;
  } catch {}
  try { localStorage.setItem(KEY + '.backup', raw); } catch {}
  return seed();
}
const S = loadState();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };
const commit = () => { save(); render(); };

let editing = false; // mode Modifier de l'onglet Maison

// ---------- Rendu ----------
function render() {
  const g = buildGrocery(S);
  renderRepas(g);
  renderEpicerie(g);
  renderMaison();
  const left = g.buy.filter(i => !i.done).length;
  const b = $('#badge');
  b.hidden = !left; b.textContent = left;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.tab === S.tab));
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('on', v.id === 'v-' + S.tab));
}

function renderRepas(g) {
  const sel = S.selected.filter(id => S.meals.some(m => m.id === id)).length;
  const left = g.buy.filter(i => !i.done).length;
  const meals = [...S.meals].sort((a, b) => collator.compare(a.name, b.name));
  $('#v-repas').innerHTML = `
    <div class="nav">
      ${sel ? '<button class="navbtn" data-act="clear-sel">Tout décocher</button>' : '<span></span>'}
      <button class="navbtn" data-act="new-meal" aria-label="Nouveau repas">${I.plus}</button>
    </div>
    <h1 class="large">Repas</h1>
    <p class="sub">${sel ? `${plural(sel, 'repas')} cette semaine · ${plural(left, 'article')} à acheter` : 'Coche les repas que tu veux faire cette semaine.'}</p>
    ${meals.length ? `
    <div class="sec-h">Mes repas</div>
    <div class="group">${meals.map(m => {
      const on = S.selected.includes(m.id);
      const n = m.ingredients.filter(i => i.name.trim()).length;
      return `<div class="row tap" data-act="toggle-meal" data-id="${esc(m.id)}" role="checkbox" aria-checked="${on}" tabindex="0">
        <span class="check ${on ? 'on' : ''}"></span>
        <span class="emoji">${esc(m.emoji || '🍽️')}</span>
        <div class="rb"><div class="tt"><div class="t1">${esc(m.name)}</div><div class="t2">${plural(n, 'ingrédient')}</div></div>
        <button class="info" data-act="edit-meal" data-id="${esc(m.id)}" aria-label="Modifier ${esc(m.name)}">${I.info}</button></div>
      </div>`;
    }).join('')}</div>
    <p class="sec-f">Touche ⓘ pour modifier les ingrédients d'un repas.</p>` : `
    <div class="empty"><b>Aucun repas</b>Ajoute ton premier repas avec le bouton +.</div>`}
    <div class="group" style="margin-top:24px"><button class="row tap center" data-act="new-meal"><div class="rb link">Nouveau repas</div></button></div>`;
}

function renderEpicerie(g) {
  const total = g.buy.length, done = g.buy.filter(i => i.done).length;
  const empty = !total && !g.have.length;
  $('#v-epicerie').innerHTML = `
    <div class="nav"><span></span><button class="navbtn" data-act="grocery-menu" aria-label="Options">${I.more}</button></div>
    <h1 class="large">Épicerie</h1>
    ${total ? `<p class="sub">${done} sur ${total} dans le panier</p><div class="progress"><i style="width:${(done / total) * 100}%"></i></div>` : ''}
    ${empty ? `<div class="empty">${I.cart}<b>Ta liste est vide</b>Coche des repas dans l'onglet Repas, ou ajoute un article ci-dessous.</div>` : ''}
    <div class="sec-h">${total ? `À acheter · ${total - done}` : 'À acheter'}</div>
    <div class="group">
      ${g.buy.map(i => `<div class="row tap ${i.done ? 'done' : ''}" data-act="check-item" data-key="${esc(i.key)}" role="checkbox" aria-checked="${i.done}" tabindex="0">
        <span class="check ${i.done ? 'on' : ''}"></span>
        <div class="rb"><div class="tt"><div class="t1">${esc(i.name)}</div>${i.from.length || i.extra ? `<div class="t2">${esc(i.from.length ? i.from.join(', ') : 'Ajouté à la main')}</div>` : ''}</div>
        ${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div>
      </div>`).join('')}
      <div class="row"><span class="plusc"></span><div class="rb"><input id="add-extra" placeholder="Ajouter un article" enterkeyhint="done" autocomplete="off" aria-label="Ajouter un article"></div></div>
    </div>
    ${g.have.length ? `
    <div class="sec-h">Déjà à la maison · ${g.have.length}</div>
    <div class="group">${g.have.map(i => `<div class="row tap muted" data-act="have-item" data-key="${esc(i.key)}" data-name="${esc(i.name)}" tabindex="0">
        <span class="homeic">${I.home}</span>
        <div class="rb"><div class="tt"><div class="t1">${esc(i.name)}</div></div>${i.qty ? `<span class="qty">${esc(i.qty)}</span>` : ''}</div>
      </div>`).join('')}</div>
    <p class="sec-f">Touche un article si tu n'en as plus : il revient dans la liste.</p>` : ''}`;
}

function renderMaison() {
  const pantry = [...S.pantry].sort((a, b) => collator.compare(a.name, b.name));
  const have = new Set(S.pantry.map(p => norm(p.name)));
  const seen = new Set(), sugg = [];
  for (const m of S.meals) {
    if (!S.selected.includes(m.id)) continue;
    for (const i of m.ingredients) {
      const k = norm(i.name);
      if (k && !have.has(k) && !seen.has(k)) { seen.add(k); sugg.push(i.name.trim()); }
    }
  }
  sugg.sort(collator.compare);
  $('#v-maison').innerHTML = `
    <div class="nav"><span></span>${pantry.length ? `<button class="navbtn ${editing ? 'bold' : ''}" data-act="toggle-edit">${editing ? 'OK' : 'Modifier'}</button>` : ''}</div>
    <h1 class="large">Maison</h1>
    <p class="sub">Ce que tu as déjà. Ces articles sont retirés de ta liste d'épicerie.</p>
    <div class="sec-h">Dans mon garde-manger · ${pantry.length}</div>
    <div class="group">
      ${pantry.map(p => `<div class="row">
        ${editing ? `<button class="minus" data-act="del-pantry" data-id="${esc(p.id)}" aria-label="Retirer ${esc(p.name)}"></button>` : `<span class="homeic">${I.home}</span>`}
        <div class="rb"><div class="tt t1">${esc(p.name)}</div></div></div>`).join('')}
      <div class="row"><span class="plusc"></span><div class="rb"><input id="add-pantry" placeholder="Ajouter un article" enterkeyhint="done" autocomplete="off" aria-label="Ajouter au garde-manger"></div></div>
    </div>
    ${sugg.length ? `
    <div class="sec-h">Dans tes repas de la semaine</div>
    <div class="chips">${sugg.map(n => `<button class="chip" data-act="add-sugg" data-name="${esc(n)}"><span>+</span>${esc(n)}</button>`).join('')}</div>
    <p class="sec-f">Touche ce que tu as déjà pour le retirer de la liste.</p>` : ''}`;
}

// ---------- Feuille d'édition d'un repas ----------
let draft = null;

function openMeal(id) {
  const m = S.meals.find(x => x.id === id);
  draft = m ? JSON.parse(JSON.stringify(m)) : { id: null, name: '', emoji: '🍽️', ingredients: [{ name: '', qty: '' }] };
  if (!draft.ingredients.length) draft.ingredients.push({ name: '', qty: '' });
  renderSheet();
  $('#sheet').classList.add('on'); $('#dim').classList.add('on'); document.body.classList.add('locked');
  if (!m) setTimeout(() => $('#m-name')?.focus(), 380);
}
function closeSheet() {
  $('#sheet').classList.remove('on'); $('#dim').classList.remove('on'); document.body.classList.remove('locked');
  document.activeElement?.blur?.();
  draft = null;
}
function renderSheet() {
  $('#sheet').innerHTML = `
    <div class="grab"></div>
    <div class="sheet-nav">
      <button class="navbtn" data-act="sheet-cancel">Annuler</button>
      <h2>${draft.id ? 'Modifier le repas' : 'Nouveau repas'}</h2>
      <button class="navbtn bold" data-act="sheet-save">OK</button>
    </div>
    <div class="sheet-body">
      <div class="group"><div class="row">
        <input class="emoji-in" id="m-emoji" value="${esc(draft.emoji)}" aria-label="Emoji du repas" autocomplete="off">
        <div class="rb"><input id="m-name" placeholder="Nom du repas" value="${esc(draft.name)}" autocomplete="off" enterkeyhint="next"></div>
      </div></div>
      <div class="sec-h">Ingrédients</div>
      <div class="group">
        ${draft.ingredients.map((g, i) => `<div class="row">
          <button class="minus" data-act="ing-del" data-i="${i}" aria-label="Retirer l'ingrédient"></button>
          <div class="rb">
            <input data-ing="name" data-i="${i}" placeholder="Ingrédient" value="${esc(g.name)}" autocomplete="off" enterkeyhint="next">
            <input class="qty-in" data-ing="qty" data-i="${i}" placeholder="Qté" value="${esc(g.qty)}" autocomplete="off" enterkeyhint="next">
          </div></div>`).join('')}
        <button class="row tap" data-act="ing-add"><span class="plusc"></span><div class="rb link">Ajouter un ingrédient</div></button>
      </div>
      <p class="sec-f">La quantité est optionnelle (ex. 500 g, 2 boîtes). Les mêmes unités s'additionnent dans la liste.</p>
      ${draft.id ? `<div class="group" style="margin-top:32px"><button class="row tap center destr" data-act="meal-del"><div class="rb">Supprimer le repas</div></button></div>` : ''}
    </div>`;
}
function addIngredient() {
  draft.ingredients.push({ name: '', qty: '' });
  renderSheet();
  const inputs = document.querySelectorAll('[data-ing="name"]');
  inputs[inputs.length - 1]?.focus();
}
function saveMeal() {
  const name = draft.name.trim();
  if (!name) { const el = $('#m-name'); el.parentElement.classList.remove('shake'); void el.offsetWidth; el.parentElement.classList.add('shake'); el.focus(); return; }
  const meal = {
    id: draft.id || uid(), name, emoji: draft.emoji.trim() || '🍽️',
    ingredients: draft.ingredients.map(i => ({ name: i.name.trim(), qty: i.qty.trim() })).filter(i => i.name),
  };
  const idx = S.meals.findIndex(m => m.id === meal.id);
  if (idx >= 0) S.meals[idx] = meal; else { S.meals.push(meal); S.selected.push(meal.id); }
  closeSheet(); commit();
}

// ---------- Feuille d'actions ----------
function actionSheet(title, actions) {
  const as = $('#as');
  as.innerHTML = `<div class="as-g">${title ? `<div class="as-t">${esc(title)}</div>` : ''}${actions.map((a, i) => `<button class="as-b ${a.destr ? 'destr' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>
    <button class="as-b as-c" data-i="-1">Annuler</button>`;
  as.onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    closeAS(); const i = +b.dataset.i; if (i >= 0) actions[i].fn();
  };
  as.classList.add('on'); $('#dim2').classList.add('on');
}
function closeAS() { $('#as').classList.remove('on'); $('#dim2').classList.remove('on'); }

// ---------- Actions ----------
const actions = {
  'toggle-meal': el => {
    const id = el.dataset.id;
    S.selected = S.selected.includes(id) ? S.selected.filter(x => x !== id) : [...S.selected, id];
    tap(); commit();
  },
  'edit-meal': el => openMeal(el.dataset.id),
  'new-meal': () => openMeal(null),
  'clear-sel': () => { S.selected = []; commit(); },
  'check-item': el => { const k = el.dataset.key; if (S.checked[k]) delete S.checked[k]; else S.checked[k] = true; tap(); commit(); },
  'have-item': el => actionSheet(el.dataset.name, [{
    label: "Je n'en ai plus — l'ajouter à la liste",
    fn: () => { S.pantry = S.pantry.filter(p => norm(p.name) !== el.dataset.key); commit(); },
  }]),
  'grocery-menu': () => {
    const acts = [];
    if (Object.keys(S.checked).length) acts.push({ label: 'Tout décocher', fn: () => { S.checked = {}; commit(); } });
    if (S.extras.length) acts.push({ label: 'Retirer les articles ajoutés à la main', fn: () => { S.extras = []; commit(); } });
    acts.push({ label: 'Nouvelle semaine', destr: true, fn: () => { S.selected = []; S.checked = {}; S.extras = []; commit(); } });
    actionSheet('« Nouvelle semaine » décoche tous les repas et vide la liste. Tes repas et ta section Maison sont conservés.', acts);
  },
  'toggle-edit': () => { editing = !editing; render(); },
  'del-pantry': el => { S.pantry = S.pantry.filter(p => p.id !== el.dataset.id); if (!S.pantry.length) editing = false; commit(); },
  'add-sugg': el => { S.pantry.push({ id: uid(), name: el.dataset.name }); tap(); commit(); },
  'sheet-cancel': closeSheet,
  'sheet-save': saveMeal,
  'ing-add': addIngredient,
  'ing-del': el => {
    draft.ingredients.splice(+el.dataset.i, 1);
    if (!draft.ingredients.length) draft.ingredients.push({ name: '', qty: '' });
    renderSheet();
  },
  'meal-del': () => actionSheet(`Supprimer « ${draft.name || 'ce repas'} » ?`, [{
    label: 'Supprimer le repas', destr: true,
    fn: () => {
      const id = draft.id;
      S.meals = S.meals.filter(m => m.id !== id);
      S.selected = S.selected.filter(x => x !== id);
      closeSheet(); commit();
    },
  }]),
};

document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) {
    if (S.tab === tab.dataset.tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    S.tab = tab.dataset.tab; editing = false; save(); render(); window.scrollTo(0, 0); return;
  }
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('[role="checkbox"][data-act], .row.tap[data-act]') && t.tagName !== 'BUTTON') {
    e.preventDefault(); actions[t.dataset.act]?.(t); return;
  }
  if (e.key === 'Escape') { if ($('#as').classList.contains('on')) closeAS(); else if (draft) closeSheet(); return; }
  if (e.key !== 'Enter' || t.tagName !== 'INPUT') return;
  e.preventDefault();
  const v = t.value.trim();
  if (t.id === 'add-extra' || t.id === 'add-pantry') {
    if (!v) { t.blur(); return; }
    if (t.id === 'add-extra') S.extras.push({ id: uid(), name: v });
    else if (!S.pantry.some(p => norm(p.name) === norm(v))) S.pantry.push({ id: uid(), name: v });
    commit(); $('#' + t.id)?.focus();
  } else if (t.id === 'm-name') {
    document.querySelector('[data-ing="name"]')?.focus();
  } else if (t.dataset.ing) {
    const i = +t.dataset.i;
    if (t.dataset.ing === 'name') document.querySelector(`[data-ing="qty"][data-i="${i}"]`)?.focus();
    else if (i === draft.ingredients.length - 1) addIngredient();
    else document.querySelector(`[data-ing="name"][data-i="${i + 1}"]`)?.focus();
  }
});
$('#sheet').addEventListener('input', e => {
  const t = e.target; if (!draft) return;
  if (t.id === 'm-name') draft.name = t.value;
  else if (t.id === 'm-emoji') draft.emoji = t.value;
  else if (t.dataset.ing) draft.ingredients[+t.dataset.i][t.dataset.ing] = t.value;
});
$('#dim').addEventListener('click', closeSheet);
$('#dim2').addEventListener('click', closeAS);

render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch {}
}

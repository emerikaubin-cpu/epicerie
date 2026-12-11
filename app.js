import { norm, parseList, sanitizeState } from './logic.js';

const KEY = 'epicerie.v2';
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 10);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;
const tap = () => { try { navigator.vibrate?.(8); } catch {} };

const I = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 4.5v15M4.5 12h15"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="9.5"/><circle cx="7.6" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="16.4" cy="12" r="1.2" fill="currentColor" stroke="none"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 4.5 4.5"/></svg>',
  cart: '<svg viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M3 5h3l2.6 12.3h12.2L23.6 9H7.4"/><circle cx="10.5" cy="21.6" r="1.6"/><circle cx="19.5" cy="21.6" r="1.6"/></svg>',
};

// ---------- État ----------
function loadState() {
  let raw = null;
  try { raw = localStorage.getItem(KEY); } catch {}
  if (raw) {
    try { const s = sanitizeState(JSON.parse(raw)); if (s) return s; } catch {}
    try { localStorage.setItem(KEY + '.backup', raw); } catch {}
  }
  return { stores: [], current: null, mode: 'catalogue' };
}
const S = loadState();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} };

let query = '';
let editing = false;

const store = () => S.stores.find(s => s.id === S.current) || S.stores[0] || null;
const allItems = st => st.aisles.flatMap(a => a.items);
const needCount = st => allItems(st).filter(i => i.need).length;
function findItem(id) {
  for (const st of S.stores) for (const a of st.aisles) {
    const i = a.items.findIndex(x => x.id === id);
    if (i >= 0) return { st, a, i, item: a.items[i] };
  }
  return null;
}
function withIds(parsed) {
  return parsed.map(s => ({
    id: uid(), name: s.name,
    aisles: s.aisles.map(a => ({ id: uid(), name: a.name, items: a.items.map(i => ({ id: uid(), name: i.name, note: i.note, need: false, got: false })) })),
  }));
}

// ---------- Rendu ----------
function render() { renderHdr(); renderList(); }
function commit() { save(); render(); }

function renderHdr() {
  const st = store();
  if (!st) { renderWelcome(); return; }
  const n = needCount(st);
  $('#hdr').innerHTML = `
    <div class="nav">
      <button class="navbtn ${editing ? 'bold' : ''}" data-act="toggle-edit">${editing ? 'OK' : 'Modifier'}</button>
      <div style="display:flex">
        <button class="navbtn" data-act="add-item" aria-label="Ajouter un article">${I.plus}</button>
        <button class="navbtn" data-act="menu" aria-label="Options">${I.more}</button>
      </div>
    </div>
    <h1 class="large">${esc(st.name)}</h1>
    ${S.stores.length > 1 ? `<div class="stores" role="tablist">${S.stores.map(s => {
      const c = needCount(s);
      return `<button class="store ${s.id === st.id ? 'on' : ''}" data-act="store" data-id="${esc(s.id)}" role="tab" aria-selected="${s.id === st.id}">${esc(s.name)}${c ? `<span class="n">${c}</span>` : ''}</button>`;
    }).join('')}</div>` : ''}
    <div class="seg" role="tablist">
      <button class="${S.mode === 'catalogue' ? 'on' : ''}" data-act="mode" data-mode="catalogue" role="tab">Catalogue</button>
      <button class="${S.mode === 'liste' ? 'on' : ''}" data-act="mode" data-mode="liste" role="tab">Ma liste${n ? ` · ${n}` : ''}</button>
    </div>
    ${editing ? '<div class="edit-hint">Touche un article pour le modifier ou le supprimer.</div>' : ''}
    ${S.mode === 'catalogue' ? `<label class="search">${I.search}<input id="q" type="search" placeholder="Rechercher" value="${esc(query)}" autocomplete="off" enterkeyhint="search" aria-label="Rechercher un article">${query ? '<button class="clear" data-act="clear-q" aria-label="Effacer">✕</button>' : ''}</label>` : ''}`;
}

function rowHtml(i, mode) {
  const on = mode === 'liste' ? i.got : i.need;
  return `<div class="row tap ${mode === 'liste' && i.got ? 'done' : ''}" data-act="item" data-id="${esc(i.id)}" role="checkbox" aria-checked="${on}" tabindex="0">
    <span class="check ${on ? 'on' : ''}"></span>
    <div class="rb"><div class="tt t1">${esc(i.name)}</div>${i.note ? `<span class="note">${esc(i.note)}</span>` : ''}</div>
  </div>`;
}

function renderList() {
  const st = store();
  if (!st) { $('#list').innerHTML = ''; return; }
  let html = '';
  if (S.mode === 'catalogue') {
    const q = norm(query);
    let hits = 0;
    for (const a of st.aisles) {
      const items = q ? a.items.filter(i => norm(i.name + ' ' + i.note).includes(q)) : a.items;
      if (!items.length) continue;
      hits += items.length;
      html += `<div class="sec-h">${esc(a.name)}<span class="c">${items.length}</span></div><div class="group">${items.map(i => rowHtml(i, 'catalogue')).join('')}</div>`;
    }
    if (q && !hits) {
      const other = S.stores.filter(s => s.id !== st.id && allItems(s).some(i => norm(i.name).includes(q)));
      html = `<div class="empty"><b>Aucun article</b>${other.length ? `Trouvé chez : ${other.map(s => esc(s.name)).join(', ')}` : `« ${esc(query)} » n'est pas dans ce magasin.`}</div>
        <button class="big-btn sec" data-act="add-item" data-name="${esc(query)}">Ajouter « ${esc(query)} »</button>`;
    } else if (!hits) {
      html = `<div class="empty"><b>Aucun article</b>Ajoute un article avec le bouton +.</div>`;
    }
  } else {
    const all = allItems(st).filter(i => i.need);
    const got = all.filter(i => i.got).length;
    if (!all.length) {
      html = `<div class="empty">${I.cart}<b>Ta liste est vide</b>Dans le Catalogue, touche les articles à acheter chez ${esc(st.name)}.</div>
        <button class="big-btn sec" data-act="mode" data-mode="catalogue">Ouvrir le catalogue</button>`;
    } else {
      html = `<p class="sub" style="margin-top:12px">${got} sur ${all.length} dans le panier</p><div class="progress"><i style="width:${(got / all.length) * 100}%"></i></div>`;
      for (const a of st.aisles) {
        const items = a.items.filter(i => i.need);
        if (!items.length) continue;
        items.sort((x, y) => x.got - y.got);
        html += `<div class="sec-h">${esc(a.name)}<span class="c">${items.filter(i => !i.got).length}</span></div><div class="group">${items.map(i => rowHtml(i, 'liste')).join('')}</div>`;
      }
      html += `<button class="big-btn" data-act="finish" ${got ? '' : 'disabled'}>Terminer l'épicerie${got ? ` (${got})` : ''}</button>
        <p class="sec-f" style="text-align:center">Retire de la liste les articles cochés. Ils restent dans ton catalogue.</p>`;
    }
  }
  $('#list').innerHTML = html;
}

function renderWelcome() {
  $('#list').innerHTML = '';
  $('#hdr').innerHTML = `
    <div class="welcome">
      <img class="ic" src="icons/icon-192.png" alt="">
      <h1 style="font-size:34px;line-height:41px;font-weight:700">Épicerie</h1>
      <p>Colle ta liste ici pour l'importer. Par exemple : ouvre ta note dans Notes, Tout sélectionner, Copier, puis colle ci-dessous.</p>
      <p class="found">Les lignes sans puce deviennent des magasins (Costco, Maxi…). Une ligne vide sépare deux rayons.</p>
    </div>
    <textarea class="paste" id="paste" placeholder="Colle ta liste ici…" aria-label="Liste à importer"></textarea>
    <button class="big-btn" data-act="parse-welcome">Importer ma liste</button>
    <button class="big-btn sec" data-act="start-empty">Commencer avec une liste vide</button>
    <div style="height:40px"></div>`;
}

// ---------- Feuilles ----------
let sheetKind = null;
function openSheet(kind, html) {
  sheetKind = kind;
  $('#sheet').innerHTML = html;
  $('#sheet').classList.add('on'); $('#dim').classList.add('on'); document.body.classList.add('locked');
}
function closeSheet() {
  $('#sheet').classList.remove('on'); $('#dim').classList.remove('on'); document.body.classList.remove('locked');
  document.activeElement?.blur?.();
  sheetKind = null; draft = null; importDraft = null;
}
const sheetNav = (title, okLabel = 'OK') => `<div class="grab"></div><div class="sheet-nav">
  <button class="navbtn" data-act="sheet-cancel">Annuler</button><h2>${esc(title)}</h2>
  <button class="navbtn bold" data-act="sheet-ok">${okLabel}</button></div>`;

// Article
let draft = null;
function openItem(id, prefill = '') {
  const f = id ? findItem(id) : null;
  const st = f ? f.st : store();
  draft = f
    ? { id, name: f.item.name, note: f.item.note, storeId: f.st.id, aisleId: f.a.id, newAisle: '' }
    : { id: null, name: prefill, note: '', storeId: st.id, aisleId: st.aisles[0]?.id || '__new', newAisle: '' };
  openSheet('item', itemSheetHtml());
  if (!id) setTimeout(() => $('#f-name')?.focus(), 380);
}
function itemSheetHtml() {
  const st = S.stores.find(s => s.id === draft.storeId);
  return `${sheetNav(draft.id ? "Modifier l'article" : 'Nouvel article')}
  <div class="sheet-body">
    <div class="group">
      <div class="row"><div class="rb"><input id="f-name" placeholder="Nom de l'article" value="${esc(draft.name)}" autocomplete="off" enterkeyhint="next"></div></div>
      <div class="row"><div class="rb"><input id="f-note" placeholder="Note : quantité, prix, pour qui…" value="${esc(draft.note)}" autocomplete="off" enterkeyhint="done"></div></div>
    </div>
    <div class="group" style="margin-top:24px">
      <label class="row"><div class="rb"><span class="tt">Magasin</span>
        <select class="sel" id="f-store">${S.stores.map(s => `<option value="${esc(s.id)}" ${s.id === draft.storeId ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select></div></label>
      <label class="row"><div class="rb"><span class="tt">Rayon</span>
        <select class="sel" id="f-aisle">${st.aisles.map(a => `<option value="${esc(a.id)}" ${a.id === draft.aisleId ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}
        <option value="__new" ${draft.aisleId === '__new' ? 'selected' : ''}>Nouveau rayon…</option></select></div></label>
      ${draft.aisleId === '__new' ? `<div class="row"><div class="rb"><input id="f-newaisle" placeholder="Nom du nouveau rayon" value="${esc(draft.newAisle)}" autocomplete="off"></div></div>` : ''}
    </div>
    ${draft.id ? `<div class="group" style="margin-top:32px"><button class="row tap center destr" data-act="item-del"><div class="rb">Supprimer l'article</div></button></div>` : ''}
  </div>`;
}
function saveItem() {
  const name = draft.name.trim();
  if (!name) { const el = $('#f-name'); el.closest('.row').classList.remove('shake'); void el.offsetWidth; el.closest('.row').classList.add('shake'); el.focus(); return; }
  const st = S.stores.find(s => s.id === draft.storeId);
  let aisle = st.aisles.find(a => a.id === draft.aisleId);
  if (!aisle) {
    const nm = draft.newAisle.trim() || 'Divers';
    aisle = st.aisles.find(a => norm(a.name) === norm(nm));
    if (!aisle) { aisle = { id: uid(), name: nm, items: [] }; st.aisles.push(aisle); }
  }
  let item;
  if (draft.id) {
    const f = findItem(draft.id);
    item = f.item;
    if (f.a !== aisle) { f.a.items.splice(f.i, 1); aisle.items.push(item); }
  } else {
    item = { id: uid(), need: true, got: false };
    aisle.items.push(item);
  }
  item.name = name; item.note = draft.note.trim();
  if (!draft.id && st.id !== S.current) S.current = st.id;
  closeSheet(); query = ''; commit();
}

// Magasins
function openStores() {
  openSheet('stores', `${sheetNav('Magasins')}
  <div class="sheet-body">
    <div class="group">${S.stores.map((s, k) => `<div class="row">
      <button class="minus" data-act="store-del" data-id="${esc(s.id)}" aria-label="Supprimer ${esc(s.name)}"></button>
      <div class="rb"><input data-store-name="${esc(s.id)}" value="${esc(s.name)}" autocomplete="off" aria-label="Nom du magasin"><span class="found">${allItems(s).length}</span>
      <button class="up" data-act="store-up" data-id="${esc(s.id)}" aria-label="Monter ${esc(s.name)}" ${k === 0 ? 'disabled' : ''}>▲</button></div></div>`).join('')}
      <button class="row tap" data-act="store-add"><span class="plusc"></span><div class="rb link">Ajouter un magasin</div></button>
    </div>
    <p class="sec-f">Touche un nom pour le renommer. ▲ monte le magasin dans les onglets.</p>
  </div>`);
}
function syncStoreNames() {
  document.querySelectorAll('[data-store-name]').forEach(inp => {
    const s = S.stores.find(x => x.id === inp.dataset.storeName);
    if (s && inp.value.trim()) s.name = inp.value.trim();
  });
}

// Import
let importDraft = null;
function openImportText() {
  openSheet('import-text', `${sheetNav('Importer une liste', 'Suivant')}
  <div class="sheet-body">
    <p class="sec-f" style="padding-top:0;padding-bottom:10px">Colle ta liste. Les lignes sans puce deviennent des magasins, une ligne vide sépare deux rayons.</p>
    <textarea class="paste" id="paste2" placeholder="Colle ta liste ici…" aria-label="Liste à importer"></textarea>
  </div>`);
  setTimeout(() => $('#paste2')?.focus(), 380);
}
function openImportPreview(text) {
  const parsed = parseList(text);
  if (!parsed.length) {
    actionSheet("Je n'ai trouvé aucun article dans ce texte. Vérifie que tu as bien collé ta liste.", []);
    return;
  }
  importDraft = withIds(parsed);
  const total = importDraft.reduce((n, s) => n + allItems(s).length, 0);
  openSheet('import-preview', `${sheetNav('Vérifier', 'Importer')}
  <div class="sheet-body">
    <p class="sec-f" style="padding-top:0">${plural(total, 'article')} dans ${plural(importDraft.length, 'magasin')}. Renomme les magasins au besoin (ex. « Épicerie » → « Super C »).</p>
    ${importDraft.map(s => `<div class="sec-h" style="position:static">${plural(allItems(s).length, 'article')} · ${plural(s.aisles.length, 'rayon')}</div>
      <div class="group"><div class="row"><div class="rb"><input data-imp-name="${esc(s.id)}" value="${esc(s.name)}" autocomplete="off" aria-label="Nom du magasin"></div></div></div>
      <p class="sec-f">${s.aisles.map(a => esc(a.name)).join(' · ')}</p>`).join('')}
  </div>`);
}
function applyImport(mode) {
  document.querySelectorAll('[data-imp-name]').forEach(inp => {
    const s = importDraft.find(x => x.id === inp.dataset.impName);
    if (s && inp.value.trim()) s.name = inp.value.trim();
  });
  const first = importDraft[0];
  if (mode === 'replace') S.stores = importDraft;
  else {
    for (const ns of importDraft) {
      const ex = S.stores.find(s => norm(s.name) === norm(ns.name));
      if (!ex) { S.stores.push(ns); continue; }
      const seen = new Set(allItems(ex).map(i => norm(i.name)));
      for (const na of ns.aisles) {
        const items = na.items.filter(i => !seen.has(norm(i.name)));
        if (!items.length) continue;
        const a = ex.aisles.find(x => norm(x.name) === norm(na.name));
        if (a) a.items.push(...items); else ex.aisles.push({ ...na, items });
      }
    }
  }
  S.current = (S.stores.find(s => norm(s.name) === norm(first.name)) || S.stores[0])?.id ?? null;
  S.mode = 'catalogue'; query = '';
  closeSheet(); commit(); window.scrollTo(0, 0);
}

// Feuille d'actions
function actionSheet(title, acts) {
  const as = $('#as');
  as.innerHTML = `<div class="as-g">${title ? `<div class="as-t">${esc(title)}</div>` : ''}${acts.map((a, i) => `<button class="as-b ${a.destr ? 'destr' : ''}" data-i="${i}">${esc(a.label)}</button>`).join('')}</div>
    <button class="as-b as-c" data-i="-1">${acts.length ? 'Annuler' : 'OK'}</button>`;
  as.onclick = e => {
    const b = e.target.closest('[data-i]'); if (!b) return;
    closeAS(); const i = +b.dataset.i; if (i >= 0) acts[i].fn();
  };
  as.classList.add('on'); $('#dim2').classList.add('on');
}
function closeAS() { $('#as').classList.remove('on'); $('#dim2').classList.remove('on'); }

// ---------- Actions ----------
const actions = {
  item: el => {
    if (editing) { openItem(el.dataset.id); return; }
    const f = findItem(el.dataset.id); if (!f) return;
    if (S.mode === 'liste') f.item.got = !f.item.got;
    else { f.item.need = !f.item.need; if (!f.item.need) f.item.got = false; }
    tap(); save(); render();
  },
  store: el => { S.current = el.dataset.id; query = ''; save(); render(); window.scrollTo(0, 0); },
  mode: el => { S.mode = el.dataset.mode; save(); render(); window.scrollTo(0, 0); },
  'toggle-edit': () => { editing = !editing; render(); },
  'clear-q': () => { query = ''; render(); $('#q')?.focus(); },
  'add-item': el => openItem(null, el.dataset.name || ''),
  menu: () => {
    const st = store();
    const acts = [
      { label: 'Gérer les magasins', fn: openStores },
      { label: 'Importer une liste', fn: openImportText },
    ];
    if (needCount(st)) acts.push({ label: `Vider ma liste de ${st.name}`, destr: true, fn: () => { allItems(st).forEach(i => { i.need = false; i.got = false; }); commit(); } });
    actionSheet('', acts);
  },
  finish: () => {
    const got = allItems(store()).filter(i => i.need && i.got);
    actionSheet(`${plural(got.length, 'article')} coché${got.length > 1 ? 's' : ''} ${got.length > 1 ? 'seront retirés' : 'sera retiré'} de ta liste.`, [
      { label: 'Terminer', fn: () => { got.forEach(i => { i.need = false; i.got = false; }); commit(); } },
    ]);
  },
  'sheet-cancel': closeSheet,
  'sheet-ok': () => {
    if (sheetKind === 'item') saveItem();
    else if (sheetKind === 'stores') { syncStoreNames(); closeSheet(); commit(); }
    else if (sheetKind === 'import-text') openImportPreview($('#paste2').value);
    else if (sheetKind === 'import-preview') {
      if (!S.stores.length) applyImport('replace');
      else actionSheet('Tu as déjà un catalogue. Que veux-tu faire ?', [
        { label: 'Ajouter aux magasins existants', fn: () => applyImport('merge') },
        { label: 'Tout remplacer', destr: true, fn: () => applyImport('replace') },
      ]);
    }
  },
  'item-del': () => actionSheet(`Supprimer « ${draft.name} » du catalogue ?`, [{
    label: "Supprimer l'article", destr: true,
    fn: () => { const f = findItem(draft.id); if (f) f.a.items.splice(f.i, 1); closeSheet(); commit(); },
  }]),
  'store-up': el => {
    syncStoreNames();
    const k = S.stores.findIndex(x => x.id === el.dataset.id);
    if (k > 0) { [S.stores[k - 1], S.stores[k]] = [S.stores[k], S.stores[k - 1]]; save(); openStores(); render(); }
  },
  'store-add': () => {
    syncStoreNames();
    const s = { id: uid(), name: 'Nouveau magasin', aisles: [{ id: uid(), name: 'Divers', items: [] }] };
    S.stores.push(s); save(); openStores();
    const inp = document.querySelector(`[data-store-name="${s.id}"]`); inp?.focus(); inp?.select();
  },
  'store-del': el => {
    syncStoreNames();
    const s = S.stores.find(x => x.id === el.dataset.id); if (!s) return;
    actionSheet(`Supprimer ${s.name} et ses ${plural(allItems(s).length, 'article')} ?`, [{
      label: 'Supprimer le magasin', destr: true,
      fn: () => {
        S.stores = S.stores.filter(x => x !== s);
        if (S.current === s.id) S.current = S.stores[0]?.id ?? null;
        save();
        if (S.stores.length) openStores(); else closeSheet();
        render();
      },
    }]);
  },
  'parse-welcome': () => openImportPreview($('#paste').value),
  'start-empty': () => {
    const s = { id: uid(), name: 'Mon épicerie', aisles: [{ id: uid(), name: 'Divers', items: [] }] };
    S.stores = [s]; S.current = s.id; commit();
  },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (el && actions[el.dataset.act]) actions[el.dataset.act](el);
});
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') {
    query = t.value; renderList();
    const lbl = t.closest('.search');
    if (query && !lbl.querySelector('.clear')) lbl.insertAdjacentHTML('beforeend', '<button class="clear" data-act="clear-q" aria-label="Effacer">✕</button>');
    if (!query) lbl.querySelector('.clear')?.remove();
    return;
  }
  if (!draft) return;
  if (t.id === 'f-name') draft.name = t.value;
  else if (t.id === 'f-note') draft.note = t.value;
  else if (t.id === 'f-newaisle') draft.newAisle = t.value;
});
document.addEventListener('change', e => {
  const t = e.target; if (!draft) return;
  if (t.id === 'f-store') {
    draft.storeId = t.value;
    const st = S.stores.find(s => s.id === t.value);
    draft.aisleId = st.aisles[0]?.id || '__new';
    $('#sheet').innerHTML = itemSheetHtml();
  } else if (t.id === 'f-aisle') {
    draft.aisleId = t.value; $('#sheet').innerHTML = itemSheetHtml();
    if (t.value === '__new') $('#f-newaisle')?.focus();
  }
});
document.addEventListener('keydown', e => {
  const t = e.target;
  if ((e.key === 'Enter' || e.key === ' ') && t.matches?.('.row.tap[data-act]') && t.tagName !== 'BUTTON') {
    e.preventDefault(); actions[t.dataset.act]?.(t);
    document.querySelector(`[data-id="${t.dataset.id}"]`)?.focus();
    return;
  }
  if (e.key === 'Escape') { if ($('#as').classList.contains('on')) closeAS(); else if (sheetKind) closeSheet(); return; }
  if (e.key === 'Enter' && t.tagName === 'INPUT') {
    if (t.id === 'q') { t.blur(); return; }
    if (t.id === 'f-name') { e.preventDefault(); $('#f-note')?.focus(); return; }
    if (t.id === 'f-note' || t.id === 'f-newaisle') { e.preventDefault(); saveItem(); }
  }
});
$('#dim').addEventListener('click', closeSheet);
$('#dim2').addEventListener('click', closeAS);

render();

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  try { navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch {}
}

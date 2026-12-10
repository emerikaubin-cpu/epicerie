import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, mergeQty, buildGrocery } from '../logic.js';

test('norm ignore accents, œ, casse et pluriel', () => {
  assert.equal(norm('Bœuf haché'), norm('boeuf hache'));
  assert.equal(norm('Tomates'), norm('Tomate'));
  assert.equal(norm('  Pommes   de terre '), norm('pomme de terre'));
});

test('mergeQty additionne les mêmes unités', () => {
  assert.equal(mergeQty(['1 lb', '1 lb', '1 pot', '']), '2 lb + 1 pot');
  assert.equal(mergeQty(['0,5 L', '1 L']), '1,5 L');
  assert.equal(mergeQty(['2', '3']), '5');
  assert.equal(mergeQty([]), '');
});

const state = () => ({
  meals: [
    { id: 'a', name: 'Tacos', ingredients: [{ name: 'Oignon', qty: '1' }, { name: 'Bœuf haché', qty: '1 lb' }, { name: '', qty: '2' }] },
    { id: 'b', name: 'Pâté chinois', ingredients: [{ name: 'oignons', qty: '1' }, { name: 'boeuf hache', qty: '1 lb' }, { name: 'Beurre', qty: '' }] },
    { id: 'c', name: 'Non coché', ingredients: [{ name: 'Caviar', qty: '' }] },
  ],
  selected: ['a', 'b', 'zzz'],
  pantry: [{ id: 'p', name: 'beurre' }],
  extras: [{ id: 'x', name: 'Café' }],
  checked: {},
});

test('buildGrocery fusionne et sépare ce qui est à la maison', () => {
  const { buy, have } = buildGrocery(state());
  const names = buy.map(i => i.name);
  assert.deepEqual(names, ['Bœuf haché', 'Café', 'Oignon']);
  const oignon = buy.find(i => i.name === 'Oignon');
  assert.equal(oignon.qty, '2');
  assert.deepEqual(oignon.from, ['Tacos', 'Pâté chinois']);
  assert.equal(buy.find(i => i.name === 'Bœuf haché').qty, '2 lb');
  assert.equal(buy.find(i => i.name === 'Café').extra, true);
  assert.deepEqual(have.map(i => i.name), ['Beurre']);
  assert.ok(!names.includes('Caviar'));
});

test('buildGrocery place les articles cochés à la fin', () => {
  const s = state();
  s.checked[norm('Bœuf haché')] = true;
  const { buy } = buildGrocery(s);
  assert.deepEqual(buy.map(i => i.name), ['Café', 'Oignon', 'Bœuf haché']);
  assert.equal(buy[2].done, true);
});

import { sanitizeState } from '../logic.js';

test('norm : apostrophe iOS et traits d\'union', () => {
  assert.equal(norm('Sirop d’érable'), norm("Sirop d'érable"));
  assert.equal(norm('Pommes-de-terre'), norm('pommes de terre'));
});

test('mergeQty : fractions et intervalles ne deviennent pas des nombres faux', () => {
  assert.equal(mergeQty(['1/2 tasse', '1/2 tasse']), '1/2 tasse');
  assert.equal(mergeQty(['2-3', '1']), '1 + 2-3');
});

test('mergeQty : unités écrites différemment s\'additionnent', () => {
  assert.equal(mergeQty(['2 boîtes', '1 boîte']), '3 boîtes');
  assert.equal(mergeQty(['1 L', '1 l']), '2 L');
});

test('article ajouté à la main reste à acheter même s\'il est à la maison', () => {
  const s = { meals: [], selected: [], pantry: [{ id: 'p', name: 'Lait' }], extras: [{ id: 'x', name: 'lait' }], checked: {} };
  const { buy, have } = buildGrocery(s);
  assert.deepEqual(buy.map(i => i.name), ['lait']);
  assert.equal(have.length, 0);
});

test('sanitizeState répare un stockage partiellement corrompu', () => {
  assert.equal(sanitizeState(null), null);
  assert.equal(sanitizeState({ meals: 'x' }), null);
  const s = sanitizeState({ meals: [{ id: 'a', name: 'Tacos', ingredients: null }, { name: 5 }, null, { id: 'b', name: 'X', ingredients: [{ qty: 2 }, { name: 'Ail', qty: null }] }], selected: null, pantry: [null, { name: 'Riz' }], extras: 'oups', checked: null, tab: 'bidon' });
  assert.deepEqual(s.selected, []);
  assert.deepEqual(s.extras, []);
  assert.deepEqual(s.checked, {});
  assert.equal(s.tab, 'repas');
  assert.deepEqual(s.meals.map(m => m.name), ['Tacos', '5', 'X']);
  assert.deepEqual(s.meals[0].ingredients, []);
  assert.deepEqual(s.meals[2].ingredients, [{ name: 'Ail', qty: '' }]);
  assert.ok(s.meals.every(m => typeof m.id === 'string' && m.id));
  assert.deepEqual(s.pantry.map(p => p.name), ['Riz']);
  assert.doesNotThrow(() => buildGrocery(s));
});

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

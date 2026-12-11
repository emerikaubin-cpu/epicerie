import { test } from 'node:test';
import assert from 'node:assert/strict';
import { norm, splitNote, classify, parseList, sanitizeState } from '../logic.js';

test('norm ignore accents, œ, apostrophes, casse et pluriel', () => {
  assert.equal(norm('Bœuf haché'), norm('boeuf hache'));
  assert.equal(norm('Sirop d’érable'), norm("Sirop d'érable"));
  assert.equal(norm('Tomates'), norm('tomate'));
});

test('splitNote sépare le nom de la note (quantité, prix, pour qui)', () => {
  assert.deepEqual(splitNote('Tomates 🍅 6'), { name: 'Tomates 🍅', note: '6' });
  assert.deepEqual(splitNote('Gâteaux Marianne 2 pqts de 12'), { name: 'Gâteaux Marianne', note: '2 pqts de 12' });
  assert.deepEqual(splitNote('Lait 1 litre 1x vissé 🧔🏻'), { name: 'Lait', note: '1 litre 1x vissé 🧔🏻' });
  assert.deepEqual(splitNote('Pains hot-dogs 🏠 3x 24'), { name: 'Pains hot-dogs', note: '🏠 3x 24' });
  assert.deepEqual(splitNote('Fenouil x2'), { name: 'Fenouil', note: 'x2' });
  assert.deepEqual(splitNote('Bœuf (veau) haché mi'), { name: 'Bœuf (veau) haché mi', note: '' });
  assert.deepEqual(splitNote('pain ail'), { name: 'Pain ail', note: '' });
  assert.deepEqual(splitNote('Crevettes 18$ '), { name: 'Crevettes', note: '18$' });
  assert.deepEqual(splitNote('7 Up'), { name: '7 Up', note: '' });
});

test('classify reconnaît les rayons courants', () => {
  assert.equal(classify('Baguette'), 'Boulangerie');
  assert.equal(classify('Brocoli 🥦'), 'Fruits et légumes');
  assert.equal(classify('Hauts de cuisse'), 'Viandes et poissons');
  assert.equal(classify('Yogourt grec'), 'Produits laitiers');
  assert.equal(classify('Cheddar fort'), 'Fromages et charcuteries');
  assert.equal(classify('Dentifrice'), 'Santé et beauté');
  assert.equal(classify('Truc inconnu'), null);
});

const SAMPLE = [
  'Épicerie ',
  '',
  '\t◦\tBaguette ',
  '\t◦\tMuffins',
  '\t◦\tBagels 1',
  '',
  '\t◦\tBrocoli 🥦 ',
  '\t✓\tTomates 🍅 6',
  '\t◦\tCarottes (5lbs)',
  '\t◦\tbaguette',
  '',
  'Marché Richelieu ',
  '',
  'Costco',
  '',
  '\t◦\tYogourt grec',
  '\t◦\tLait (2)',
  '\t◦\tBeurre (4)',
  'Véronique',
  'Tu as toutes mes listes.',
].join('\r\n');

test('parseList : magasins, rayons, doublons et magasins vides', () => {
  const r = parseList(SAMPLE);
  assert.deepEqual(r.map(s => s.name), ['Épicerie', 'Costco']);
  const epi = r[0];
  assert.deepEqual(epi.aisles.map(a => a.name), ['Boulangerie', 'Fruits et légumes']);
  assert.deepEqual(epi.aisles[0].items.map(i => i.name), ['Baguette', 'Muffins', 'Bagels']);
  assert.equal(epi.aisles[0].items[2].note, '1');
  // « baguette » en double dans le même magasin : ignoré
  assert.deepEqual(epi.aisles[1].items.map(i => i.name), ['Brocoli 🥦', 'Tomates 🍅', 'Carottes (5lbs)']);
  assert.equal(r[1].aisles[0].name, 'Produits laitiers');
});

test('parseList : rayons de même nom fusionnés, texte sans puces accepté', () => {
  const r = parseList('Magasin\n\n- Baguette\n\n- Brocoli\n\n- Muffins\n');
  assert.deepEqual(r[0].aisles.map(a => a.name), ['Boulangerie', 'Fruits et légumes']);
  assert.deepEqual(r[0].aisles[0].items.map(i => i.name), ['Baguette', 'Muffins']);
  const plain = parseList('Lait\nPain\n\nPommes');
  assert.equal(plain.length, 1);
  assert.equal(plain[0].name, 'Ma liste');
  assert.equal(plain[0].aisles.flatMap(a => a.items).length, 3);
  assert.deepEqual(parseList('   \n\n'), []);
});

test('sanitizeState répare un état corrompu', () => {
  assert.equal(sanitizeState(null), null);
  assert.equal(sanitizeState({ stores: 'x' }), null);
  const s = sanitizeState({ stores: [null, { name: 'Costco', aisles: [{ name: 'A', items: [{ name: 'Lait', need: 1 }, { name: '' }, null] }, null] }], current: 'zz', mode: 'bidon' });
  assert.equal(s.stores.length, 1);
  const it = s.stores[0].aisles[0].items;
  assert.deepEqual(it.map(i => [i.name, i.note, i.need, i.got]), [['Lait', '', true, false]]);
  assert.equal(s.current, s.stores[0].id);
  assert.equal(s.mode, 'catalogue');
  assert.ok(s.stores[0].aisles[0].id && it[0].id);
});

test('rayon mélangé : nom double quand deux rayons sont bien représentés', () => {
  const r = parseList('M\n- Mouchoirs\n- Essuie tout\n- Vim\n- Dentifrice\n- Shampooing\n- Déodorant\n- Advil\n');
  assert.equal(r[0].aisles[0].name, 'Santé et beauté · Ménage');
  const r2 = parseList('M\n- Lait\n- Beurre\n- Crème sure\n- Yogourt\n- Tex-mex\n- Mozzarella\n');
  assert.equal(r2[0].aisles[0].name, 'Produits laitiers');
});

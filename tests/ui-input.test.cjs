// Number input on the 2 Nov based screen and in the bot, plus quick add parsing.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { fn, between, nodes } = require('./helpers/ui.cjs');
const { parseMeasurement } = require('../api/telegram-webhook');
const QA = require('../quick-add/parse.js');

function qtySandbox(){
  const node = nodes();
  const c = vm.createContext({ document: { getElementById: node } });
  vm.runInContext(between("const stepFor = {", "};") + '\n' + fn('adjustQtyField'), c);
  return { node, step: (unit, value, dir) => { node('n').value = value; node('u').value = unit; vm.runInContext(`adjustQtyField('n','u',${dir})`, c); return node('n').value; } };
}

test('+ and − change quantity in steps that fit the unit', () => {
  const q = qtySandbox();
  assert.equal(q.step('шт', '2', 1), 3);
  assert.equal(q.step('г', '200', 1), 210);
  assert.equal(q.step('кг', '0.5', 1), 0.6);
  assert.equal(q.step('мл', '500', -1), 450);
  assert.equal(q.step('л', '1', -1), 0.9);
});

test('− never goes below zero, and an empty field starts from zero', () => {
  const q = qtySandbox();
  assert.equal(q.step('кг', '0.05', -1), 0);
  assert.equal(q.step('шт', '', -1), 0);
  assert.equal(q.step('шт', '', 1), 1);
});

test('editing a product with an empty or zero quantity keeps the old quantity instead of sending 0',
  { todo: 'known issue 13.12: the edit screen sends 0, the server refuses it and «Не удалось сохранить» appears' }, () => {
  const node = nodes(); const sent = [];
  const product = { name: 'Молоко', qtyNum: 1, unit: 'л', location: 'Средняя полка', expiresOn: '2026-12-20' };
  const c = vm.createContext({
    document: { getElementById: node }, currentProduct: { list: 'fridge', idx: 0 }, fridgeData: [product], freezerData: [],
    getArr: l => l === 'freezer' ? c.freezerData : c.fridgeData, dbUpdateItem: p => sent.push(p.qtyNum),
    updateSummary(){}, renderFridgeList(){}, renderMissingAlert(){}, renderSuggestRow(){}, showToast(){}, openProduct(){},
    history: { pop(){} }, currentCompartment: 'fridge',
  });
  Object.assign(node('edit-name'), { value: 'Молоко' }); Object.assign(node('edit-qty-num'), { value: '' });
  Object.assign(node('edit-qty-unit'), { value: 'л' }); Object.assign(node('edit-location'), { value: 'Средняя полка' });
  const body = between("document.getElementById('save-edit-btn').addEventListener('click', ()=>{", '\n});');
  vm.runInContext(body.replace("document.getElementById('save-edit-btn').addEventListener('click', ()=>{", '(function(){').replace(/\n\}\);$/, '\n})();'), c);
  assert.notDeepEqual(sent, [0]);
});

test('bot reads weight with a comma or a dot, and rejects nonsense', () => {
  assert.deepEqual(parseMeasurement('92,4', 'weight'), { weight: 92.4 });
  assert.deepEqual(parseMeasurement('92.4 кг', 'weight'), { weight: 92.4 });
  for(const bad of ['', 'abc', '1', '900', '92 80']) assert.equal(parseMeasurement(bad, 'weight'), null, bad);
});

test('bot reads body measurements and lets «-» skip one', () => {
  assert.deepEqual(parseMeasurement('92,4 38 - 95 104', 'measure'), { weight: 92.4, neck: 38, belly: 95, hips: 104 });
  assert.equal(parseMeasurement('92 5', 'measure'), null);
});

test('quick add reads a pasted list with units, counts and bullets', () => {
  const items = QA.parseList('• молоко 2 л\nяйца 10 шт\nХлеб x2\n0,5 кг помидоры\nсыр');
  assert.deepEqual(items.map(i => [i.name, i.qty, i.unit]), [
    ['Молоко', 2, 'л'], ['Яйца', 10, 'шт'], ['Хлеб', 2, 'шт'], ['Помидоры', 0.5, 'кг'], ['Сыр', 1, 'шт']]);
});

test('quick add merges repeats and skips receipt totals', () => {
  const items = QA.parseList('Молоко 1 л\nмолоко 1 л\nИТОГО 1318,00\nКассир Айгуль');
  assert.deepEqual(items.map(i => [i.name, i.qty, i.unit]), [['Молоко', 2, 'л']]);
});

test('quick add reads receipt lines with price', () => {
  const [item] = QA.parseList('Кефир 2,5% 1 л   2 x 659,00 = 1318,00');
  assert.equal(item.name, 'Кефир 2,5% 1 л'); assert.equal(item.qty, 2); assert.equal(item.unit, 'шт'); assert.equal(item.price, 659); assert.equal(item.source, 'receipt');
});

test('receipt link is accepted only from known fiscal sites', () => {
  assert.equal(QA.receiptLink('http://consumer.oofd.kz/?i=1'), 'https://consumer.oofd.kz/?i=1');
  for(const bad of ['https://oofd.kz.evil.com/x', 'https://evil.com/?consumer.oofd.kz', 'javascript:alert(1)', 'https://user:pw@oofd.kz/', 'не ссылка'])
    assert.equal(QA.receiptLink(bad), null, bad);
});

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

function editSandbox(qtyValue, saved = true){
  const node = nodes(); const sent = [], toasts = [];
  let screenClosed = false;
  const product = { name: 'Молоко', qtyNum: 1, unit: 'л', location: 'Средняя полка', expiresOn: '2026-12-20' };
  const c = vm.createContext({
    document: { getElementById: node }, currentProduct: { list: 'fridge', idx: 0 }, fridgeData: [product], freezerData: [],
    dbUpdateItem: async p => { sent.push(p.qtyNum); return saved ? {} : null; },
    updateSummary(){}, renderFridgeList(){}, renderMissingAlert(){}, renderSuggestRow(){}, openProduct(){},
    showToast: (msg, isError = false) => toasts.push({ msg, isError }), loadUserData: async () => true,
    history: { pop(){ screenClosed = true; } }, currentCompartment: 'fridge',
  });
  vm.runInContext(fn('toastWhenSaved'), c);
  c.getArr = l => l === 'freezer' ? c.freezerData : c.fridgeData;
  Object.assign(node('edit-name'), { value: 'Молоко' }); Object.assign(node('edit-qty-num'), { value: qtyValue });
  Object.assign(node('edit-qty-unit'), { value: 'л' }); Object.assign(node('edit-location'), { value: 'Средняя полка' });
  const head = "document.getElementById('save-edit-btn').addEventListener('click', ()=>{";
  const body = between(head, '\n});');
  vm.runInContext(body.replace(head, '(function(){').replace(/\n\}\);$/, '\n})();'), c);
  return { product, sent, toasts, screenClosed: () => screenClosed };
}

test('editing a product with an empty or zero quantity sends nothing, asks for a quantity and keeps the screen open', () => {
  for(const value of ['', '0', '-1']){
    const s = editSandbox(value);
    assert.deepEqual(s.sent, [], value);
    assert.deepEqual(s.toasts, [{ msg: 'Укажите количество больше нуля', isError: true }], value);
    assert.equal(s.product.qtyNum, 1, value);
    assert.equal(s.screenClosed(), false, value);
  }
});

test('editing a product with a normal quantity saves it and says so after the server answers', async () => {
  const s = editSandbox('0.5');
  assert.deepEqual(s.toasts, []);
  await new Promise(setImmediate);
  assert.deepEqual(s.sent, [0.5]);
  assert.equal(s.product.qtyNum, 0.5);
  assert.deepEqual(s.toasts, [{ msg: 'Сохранено', isError: false }]);
  assert.equal(s.screenClosed(), true);
});

test('editing a product that could not be saved does not say «Сохранено»', async () => {
  const s = editSandbox('0.5', false);
  await new Promise(setImmediate);
  assert.deepEqual(s.toasts, []);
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

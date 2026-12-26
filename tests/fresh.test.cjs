// New look (ux/fresh.*) and the three pieces brought back from the live version:
// product search, the «Добавить в покупки» form and «Сколько использовать».
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { html, fn, nodes } = require('./helpers/ui.cjs');
const css = fs.readFileSync(path.join(__dirname, '../ux/fresh.css'), 'utf8');
const js = fs.readFileSync(path.join(__dirname, '../ux/fresh.js'), 'utf8');

test('menu is in Russian on the phone tabs and the iPad sidebar', () => {
  for(const english of ['>Home<', '>Fridge<', '>Vision<']) assert.ok(!html.includes(english), english);
  for(const ru of ['Сегодня', 'Продукты', 'Сканировать', 'Покупки']){
    assert.ok(html.includes(`<span class="ic">`) && new RegExp(`class="nav-item[^"]*"[^>]*>.*${ru}</button>`).test(html), 'tab ' + ru);
    assert.ok(new RegExp(`class="side-item[^"]*"[^>]*>.*${ru}</button>`).test(html), 'sidebar ' + ru);
  }
});

test('«Сколько использовать» accepts part of the product and refuses empty, zero or more than is left', () => {
  const c = vm.createContext({}); vm.runInContext(fn('useAmountFrom'), c);
  const use = (v, left) => vm.runInContext(`useAmountFrom(${JSON.stringify(v)}, ${left})`, c);
  assert.equal(use('', 3), null);
  assert.equal(use('0', 3), null);
  assert.equal(use('-1', 3), null);
  assert.equal(use('4', 3), null);
  assert.equal(use('1,5', 3), 1.5);
  assert.equal(use('3', 3), 3);
  assert.ok(html.includes('id="use-product-qty"'));
});

test('using part of a product sends only that amount, checked against the saved quantity', async () => {
  const calls = [];
  const c = vm.createContext({
    stockOp: async (kind, body) => { calls.push({ kind, body }); return { op_id: 'op', data: { fridge_items: [{ id: 'p1', qty_num: 300, unit: 'г' }] } }; },
    notSavedYet: async () => null,
  });
  vm.runInContext(fn('rowFrom') + '\n' + fn('dbLogFoodEvent'), c);
  c.item = { _id: 'p1', _row: { id: 'p1', qty_num: 500, unit: 'г' } };
  await vm.runInContext("dbLogFoodEvent(item, 'used', 0.2, 200)", c);
  assert.deepEqual(JSON.parse(JSON.stringify(calls)), [{ kind: 'used', body: { id: 'p1', amount: 200, expected_qty: 500, expected_unit: 'г' } }]);
  assert.equal(c.item._row.qty_num, 300, 'next operation is checked against the new remainder');
  await vm.runInContext("dbLogFoodEvent(item, 'wasted', 0.3)", c);
  assert.equal(calls[1].body.amount, 300, 'without an amount the whole remainder goes, as before');
});

test('«Добавить в покупки» needs a name and a quantity above zero', () => {
  const c = vm.createContext({}); vm.runInContext(fn('cartDraftFrom'), c);
  const draft = (n, q, u) => JSON.parse(JSON.stringify(vm.runInContext(`cartDraftFrom(${JSON.stringify(n)}, ${JSON.stringify(q)}, ${JSON.stringify(u)})`, c)));
  assert.equal(draft('', '1', 'шт'), null);
  assert.equal(draft('Молоко', '0', 'л'), null);
  assert.deepEqual(draft('  Молоко ', '1,5', 'л'), { name: 'Молоко', qtyNum: 1.5, unit: 'л' });
  assert.ok(html.includes('id="cart-add-form"') && html.includes('Добавить в покупки</button>'));
});

test('shopping list shows names safely, as typed', () => {
  const body = fn('renderCart');
  assert.ok(body.includes('${escapeHtml(p.name)}'), 'name is escaped');
  assert.ok(!/\$\{p\.name\}/.test(body), 'no raw name left');
});

test('product search hides rows without the typed text and says when nothing is found', () => {
  const node = nodes();
  const row = name => ({ hidden: false, querySelector: () => ({ textContent: name }) });
  const rows = [row('Молоко 2,5%'), row('Ёжевика'), row('Сыр')];
  const c = vm.createContext({ document: { getElementById: node, querySelectorAll: () => rows } });
  vm.runInContext(fn('applyStockSearch'), c);
  node('stock-search').value = 'еж';
  assert.equal(vm.runInContext('applyStockSearch()', c), 1);
  assert.deepEqual(rows.map(r => r.hidden), [true, false, true]);
  assert.equal(node('stock-search-count').textContent, 'Найдено: 1');
  node('stock-search').value = 'хлеб';
  vm.runInContext('applyStockSearch()', c);
  assert.equal(node('stock-search-count').textContent, 'Ничего не найдено. Очистите поиск.');
  node('stock-search').value = '';
  vm.runInContext('applyStockSearch()', c);
  assert.ok(rows.every(r => !r.hidden));
});

test('new look is loaded after the device layouts and every animation respects reduced motion', () => {
  assert.ok(html.indexOf('/ux/fresh.css') > html.indexOf('/ux/device-layout.css'));
  assert.ok(html.indexOf('/ux/fresh.js') > html.indexOf('/ux/device-layout.js'));
  const motion = css.slice(css.indexOf('@media (prefers-reduced-motion:no-preference)'));
  const outside = css.slice(0, css.indexOf('@media (prefers-reduced-motion:no-preference)'));
  assert.ok(!/animation\s*:/.test(outside), 'no animation outside the no-preference block');
  assert.ok(/fresh-enter[^}]*animation/.test(motion));
  assert.ok(css.includes('@media (prefers-reduced-motion:reduce)'));
  assert.ok(js.includes("matchMedia('(prefers-reduced-motion: reduce)')"));
});

test('dish photos come only from the credited open-licence list', () => {
  const credits = fs.readFileSync(path.join(__dirname, '../PHOTO-CREDITS.md'), 'utf8');
  const support = fs.readFileSync(path.join(__dirname, '../support.html'), 'utf8');
  const files = [...js.matchAll(/file:'([^']+)'/g)].map(m => m[1]);
  assert.ok(files.length >= 3);
  for(const f of files){
    const page = decodeURIComponent(f.split('/').pop());
    assert.ok(credits.includes(page), 'credited in PHOTO-CREDITS.md: ' + page);
    assert.ok(support.includes(page), 'credited in support.html: ' + page);
  }
  const ctx = vm.createContext({ document: { documentElement: { classList: { toggle(){} } }, readyState: 'loading', addEventListener(){} },
    window: { matchMedia: () => ({ matches: false }) }, globalThis: {} });
  ctx.globalThis = ctx;
  vm.runInContext(js, ctx);
  assert.equal(ctx.sfFresh.photoFor('Греческий салат с курицей').alt, 'Греческий салат');
  assert.equal(ctx.sfFresh.photoFor('Шакшука').alt, 'Шакшука в сковороде');
  assert.equal(ctx.sfFresh.photoFor('Борщ'), null);
});

test('product card shows its picture large and centred', () => {
  assert.ok(fn('openProduct').includes('<div class="hero-photo-media">${productThumbHtml(p)}</div>'));
});

test('screen titles match the menu', () => {
  assert.ok(html.includes('<h1>Продукты</h1>') && html.includes('<h1>Покупки</h1>'));
  assert.ok(!html.includes('<h1>Холодильник</h1>') && !html.includes('<h1>Корзина</h1>'));
});

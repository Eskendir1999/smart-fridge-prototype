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

test('new look is loaded after the device layouts and motion respects «Уменьшение движения»', () => {
  assert.ok(html.indexOf('/ux/fresh.css') > html.indexOf('/ux/device-layout.css'));
  assert.ok(html.indexOf('/ux/fresh.js') > html.indexOf('/ux/device-layout.js'));
  const block = start => { const i = css.indexOf(start); let d = 0; for(let k = css.indexOf('{', i); k < css.length; k++){ if(css[k] === '{') d++; else if(css[k] === '}' && !--d) return css.slice(i, k + 1); } };
  const motion = block('@media (prefers-reduced-motion:no-preference)');
  const calm = block('@media (prefers-reduced-motion:reduce)');
  const outside = css.replace(motion, '').replace(calm, '');
  assert.ok(!/animation\s*:/.test(outside), 'no animation outside the two motion blocks');
  assert.ok(/fresh-enter[^}]*animation/.test(motion));
  const calmNames = [...calm.matchAll(/animation\s*:\s*([\w-]+)/g)].map(m => m[1]);
  assert.ok(calmNames.length && calmNames.every(n => n === 'freshFade'), 'reduced motion only fades');
  const fade = css.slice(css.indexOf('@keyframes freshFade'), css.indexOf('}', css.indexOf('}', css.indexOf('@keyframes freshFade')) + 1));
  assert.ok(!/transform/.test(fade), 'fade has no movement');
  assert.ok(js.includes("matchMedia('(prefers-reduced-motion: reduce)')"));
});

test('dish and product photos are credited, open-licence and match the dish', () => {
  const credits = fs.readFileSync(path.join(__dirname, '../PHOTO-CREDITS.md'), 'utf8');
  const support = fs.readFileSync(path.join(__dirname, '../support.html'), 'utf8');
  const data = fs.readFileSync(path.join(__dirname, '../recipes/data.js'), 'utf8');
  const rows = credits.split('\n').filter(l => l.startsWith('| ') && l.includes('commons.wikimedia.org'));
  assert.ok(rows.length >= 30, 'credited photos: ' + rows.length);
  const usedFiles = new Set([...(data + html).matchAll(/upload\.wikimedia\.org\/wikipedia\/commons\/(?:thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/([^/'"]+)/g)].map(m => decodeURIComponent(m[1])));
  for(const row of rows){
    const [, what, author, licence, page] = row.split('|').map(x => x.trim());
    assert.ok(what && author, row);
    assert.match(licence, /^(CC0|Public domain|CC BY(-SA)? \d\.\d)$/, 'open licence: ' + row);
    const file = decodeURIComponent(page.split('File:')[1]);
    assert.ok(usedFiles.has(file), 'used in the app: ' + file);
    assert.ok(support.includes(page), 'credited in support.html: ' + page);
  }
  // The photos the review caught as wrong are gone: salmon on the avocado-egg salad, mango as berry smoothie,
  // drumsticks for grilled fillet, lettuce for greek salad, a branded chicken package, a branded kefir bottle.
  for(const wrong of ['1549542994.jpg', 'pjbaq11784731571.jpg', 'cj56fs1762340001.jpg', '6awyvm1782685205.jpg']) assert.ok(!data.includes(wrong), wrong);
  for(const wrong of ['Chicken%20Breast.png', 'Kefir_Ariani_bottles']) assert.ok(!html.includes(wrong), wrong);
});

test('a diet meal card borrows the photo of the recipe with the same name', () => {
  const ctx = vm.createContext({ document: { documentElement: { classList: { toggle(){} } }, readyState: 'loading', addEventListener(){} },
    window: { matchMedia: () => ({ matches: false }) },
    RECIPES: [{ title: 'Шакшука', photo: 'https://upload.wikimedia.org/x.jpg' }, { title: 'Борщ' }] });
  ctx.globalThis = ctx;
  vm.runInContext(js, ctx);
  assert.equal(ctx.sfFresh.photoFor('шакшука ').src, 'https://upload.wikimedia.org/x.jpg');
  assert.equal(ctx.sfFresh.photoFor('Борщ'), null, 'no photo, no guess');
  assert.equal(ctx.sfFresh.photoFor('Шакшука с сыром'), null, 'only the same dish');
});

test('tabs have labels and one icon set; «Сканировать» moves into the + menu on the phone', () => {
  for(const name of ['home', 'fridge', 'vision', 'diet', 'recipes', 'cart', 'profile']){
    assert.ok(new RegExp(`\\b${name}:\\s*\``).test(js), 'icon for ' + name);
  }
  assert.ok(/\.bottom-nav \[data-nav="vision"\]\{ display:none; \}/.test(css));
  assert.ok(!/\.nav-item\{[^}]*font-size:0/.test(css), 'inactive tabs keep their labels');
  assert.ok(html.includes('id="fab" data-mode="meal" aria-label="Добавить"'));
  assert.ok(html.includes("['home','fridge','recipes','diet','cart'].includes(name)"), '+ on every main tab');
});

test('product card puts «Использовать» first and takes a comma decimal', () => {
  const i = html.indexOf('id="use-product-btn"'), e = html.indexOf('id="edit-open-btn"');
  assert.ok(i > 0 && e > i, '«Использовать» before «Изменить»');
  assert.ok(/class="primary-btn" id="use-product-btn"/.test(html));
  assert.ok(html.includes('id="use-product-qty" type="text" inputmode="decimal"'));
  assert.ok(fn('openProduct').includes("String(p.qtyNum).replace('.', ',')"));
});

test('product card shows its picture large and centred', () => {
  assert.ok(fn('openProduct').includes('<div class="hero-photo-media">${productThumbHtml(p)}</div>'));
});

test('screen titles match the menu', () => {
  assert.ok(html.includes('<h1>Продукты</h1>') && html.includes('<h1>Покупки</h1>'));
  assert.ok(!html.includes('<h1>Холодильник</h1>') && !html.includes('<h1>Корзина</h1>'));
});

test('Liquid Glass stays on the control layer and turns solid with reduced transparency or more contrast', () => {
  const glass = css.slice(css.indexOf('Liquid Glass: вид как у приложения iPhone'));
  assert.ok(/\.bottom-nav, \.fab, \.sf-glass-btn, \.sheet, \.sf-navbar\{[^}]*backdrop-filter/.test(glass), 'glass only on bar, +, back, sheets, top bar');
  assert.ok(!/\.(product-row|recipe-card|summary-card|expire-card)[^{]*\{[^}]*backdrop-filter/.test(glass), 'no glass on content');
  const solid = glass.slice(glass.indexOf('@media (prefers-reduced-transparency:reduce)'));
  assert.ok(/backdrop-filter:none/.test(solid.slice(0, solid.indexOf('}\n}') + 3)));
  assert.ok(glass.includes('@media (prefers-contrast:more)'));
  assert.ok(js.includes("b.setAttribute('aria-label', 'Назад')"), 'round back button keeps its name');
});

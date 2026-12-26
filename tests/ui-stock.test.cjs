// Interface checks for the 2 Nov based screen: saving stock, «Отменить», double tap.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { fn, between, nodes, classList } = require('./helpers/ui.cjs');

function stockSandbox({ error = null, signedIn = true } = {}){
  const calls = [], toasts = [];
  let reloads = 0, n = 0;
  const c = vm.createContext({
    currentUserId: signedIn ? 'u1' : null, currentHouseholdId: signedIn ? 'h1' : null,
    crypto: { randomUUID: () => 'op-' + (++n) },
    showToast: (msg, isError = false, retry = null) => toasts.push(retry ? { msg, isError, retry } : { msg, isError }),
    loadState: 'ready', loadUserData: async () => { reloads++; return true; },
    sb: { rpc: async (name, args) => { calls.push({ name, args }); return typeof error === 'function' ? error(args) : { data: { fridge_items: [], cart_items: [] }, error }; } },
  });
  vm.runInContext(['isNetworkError', 'stockOp', 'toastWhenSaved', 'notSavedYet', 'rowFrom', 'expectedOf', 'dbUpdateItem', 'dbLogFoodEvent'].map(fn).join('\n'), c);
  return { c, calls, toasts, reloads: () => reloads, run: code => vm.runInContext(code, c) };
}

test('saving stock: nothing is sent when nobody is signed in', async () => {
  const s = stockSandbox({ signedIn: false });
  assert.equal(await s.run("stockOp('add_item', {name:'Молоко'})"), null);
  assert.equal(s.calls.length, 0);
});

test('saving stock: success goes through stock_mutate and returns the operation id', async () => {
  const s = stockSandbox();
  const res = await s.run("stockOp('used', {id:'p1'})");
  assert.equal(s.calls.length, 1);
  assert.equal(s.calls[0].name, 'stock_mutate');
  assert.deepEqual(JSON.parse(JSON.stringify(s.calls[0].args)), { op_id: 'op-1', hh_id: 'h1', kind: 'used', body: { id: 'p1' } });
  assert.equal(res.op_id, 'op-1');
  assert.equal(s.toasts.length, 0);
});

test('saving stock: a given operation id is reused, so a retry is not a second action', async () => {
  const s = stockSandbox();
  await s.run("stockOp('used', {id:'p1'}, 'same-op')");
  await s.run("stockOp('used', {id:'p1'}, 'same-op')");
  assert.deepEqual(s.calls.map(x => x.args.op_id), ['same-op', 'same-op']);
});

test('saving stock: a server refusal shows an error, reloads the list and does not report success', async () => {
  const s = stockSandbox({ error: { message: 'quantity must be positive' } });
  assert.equal(await s.run("stockOp('edit', {id:'p1', qty_num:0})"), null);
  assert.equal(s.reloads(), 1);
  assert.deepEqual(s.toasts, [{ msg: 'Не удалось сохранить — обновляю список', isError: true }]);
});

test('saving stock: without a connection it says so, and «Повторить» repeats the same operation', async () => {
  let offline = true;
  const s = stockSandbox({ error: () => offline ? { data: null, error: { message: 'TypeError: Failed to fetch' } } : { data: {}, error: null } });
  assert.equal(await s.run("stockOp('used', {id:'p1'})"), null);
  assert.equal(s.toasts.length, 1);
  assert.match(s.toasts[0].msg, /Нет связи.*не сохранено/);
  offline = false;
  await s.toasts[0].retry();
  assert.deepEqual(s.calls.map(x => x.args.op_id), ['op-1', 'op-1']);
  assert.equal(s.toasts.at(-1).msg, 'Сохранено');
});

test('«Сохранено» appears only when every write succeeded', async () => {
  const s = stockSandbox();
  assert.equal(await s.run("toastWhenSaved([Promise.resolve({}), Promise.resolve({})], 'Добавлено: 2')"), true);
  assert.deepEqual(s.toasts, [{ msg: 'Добавлено: 2', isError: false }]);
  s.toasts.length = 0;
  assert.equal(await s.run("toastWhenSaved([Promise.resolve({}), Promise.resolve(null)], 'Добавлено: 2')"), false);
  assert.equal(s.toasts.length, 1);
  assert.match(s.toasts[0].msg, /^Сохранено 1 из 2/); assert.equal(s.toasts[0].isError, true);
  s.toasts.length = 0;
  assert.equal(await s.run("toastWhenSaved([Promise.resolve(null)], 'Сохранено')"), false);
  assert.equal(s.toasts.length, 0, 'stockOp has already shown the reason');
});

test('a product the server does not know is not reported as changed', async () => {
  const s = stockSandbox();
  assert.equal(await s.run("dbUpdateItem({name:'Молоко'})"), null);
  assert.equal(await s.run("dbLogFoodEvent({name:'Молоко'}, 'used')"), null);
  assert.equal(s.calls.length, 0);
  assert.equal(s.toasts.length, 2); assert.ok(s.toasts.every(t => t.isError));
});

function undoSandbox({ failUndo = false } = {}){
  const node = nodes();
  const calls = [], toasts = [], timers = [];
  let reloads = 0;
  const c = vm.createContext({
    document: { getElementById: node },
    toastEl: { classList: classList() }, toastTimer: null,
    setTimeout: (f, ms) => { timers.push({ f, ms }); return timers.length; }, clearTimeout: () => {},
    showToast: (msg, isError = false) => toasts.push({ msg, isError }),
    loadUserData: async () => { reloads++; },
    stockOp: async (kind, body) => { calls.push({ kind, body }); return failUndo ? null : { op_id: 'undo-' + calls.length }; },
  });
  vm.runInContext(between('let undoTimer = null, undoSeq = 0;', '\n}\n'), c);
  return { c, node, calls, toasts, timers, reloads: () => reloads, run: code => vm.runInContext(code, c) };
}

test('«Отменить» undoes every operation of the action in reverse order and reloads', async () => {
  const s = undoSandbox();
  s.run("offerUndo('Куплено: 2', Promise.resolve([{op_id:'a'}, {op_id:'b'}]))");
  assert.ok(s.node('undo-bar').classList.contains('show'));
  await s.node('undo-btn').onclick();
  assert.deepEqual(s.calls.map(x => x.body.operation_id), ['b', 'a']);
  assert.ok(s.calls.every(x => x.kind === 'undo'));
  assert.equal(s.reloads(), 1);
  assert.deepEqual(s.toasts, [{ msg: 'Отменено', isError: false }]);
  assert.ok(!s.node('undo-bar').classList.contains('show'));
});

test('«Отменить» pressed twice undoes only once', async () => {
  const s = undoSandbox();
  s.run("offerUndo('Использовано', Promise.resolve({op_id:'a'}))");
  const btn = s.node('undo-btn');
  await Promise.all([btn.onclick(), btn.onclick()]);
  assert.equal(s.calls.length, 1);
});

test('«Отменить» that fails says so when there was nothing to undo', async () => {
  const s = undoSandbox();
  s.run("offerUndo('Использовано', Promise.resolve(null))");
  await s.node('undo-btn').onclick();
  assert.equal(s.calls.length, 0);
  assert.deepEqual(s.toasts, [{ msg: 'Не удалось отменить', isError: true }]);
});

test('«Отменить» stops at a failed undo and does not claim success', async () => {
  const s = undoSandbox({ failUndo: true });
  s.run("offerUndo('Куплено: 2', Promise.resolve([{op_id:'a'}, {op_id:'b'}]))");
  await s.node('undo-btn').onclick();
  assert.equal(s.calls.length, 1);
  assert.ok(!s.toasts.some(t => t.msg === 'Отменено'));
});

test('«Отменить» bar hides after 6 seconds, and a newer action keeps its own bar', async () => {
  const s = undoSandbox();
  s.run("offerUndo('Первое', Promise.resolve({op_id:'a'}))");
  const first = s.timers.at(-1);
  assert.equal(first.ms, 6000);
  s.run("offerUndo('Второе', Promise.resolve({op_id:'b'}))");
  first.f();
  assert.ok(s.node('undo-bar').classList.contains('show'), 'old timer must not hide the newer bar');
  assert.equal(s.node('undo-text').textContent, 'Второе');
  s.timers.at(-1).f();
  assert.ok(!s.node('undo-bar').classList.contains('show'));
  await s.node('undo-btn').onclick();
  assert.deepEqual(s.calls.map(x => x.body.operation_id), ['b']);
});

function tapSandbox(){
  let listener = null, now = 0;
  const c = vm.createContext({
    performance: { now: () => now },
    document: { addEventListener: (type, f, capture) => { assert.equal(type, 'click'); assert.equal(capture, true); listener = f; } },
  });
  vm.runInContext(between('document.addEventListener(\'click\', e => {\n  const b = e.target.closest(', '}, true);'), c);
  const button = (opts = {}) => ({ classList: { contains: c => (opts.classes || []).includes(c) }, closest(sel){ if(sel === '.qty-stepper') return opts.inStepper ? {} : null; return this; } });
  function click(target, at){
    now = at; let blocked = false;
    listener({ target, stopImmediatePropagation(){ blocked = true; }, preventDefault(){} });
    return !blocked;
  }
  return { button, click };
}

test('double tap: a second press within 0.7 s is ignored, later presses work', () => {
  const t = tapSandbox(); const b = t.button();
  assert.equal(t.click(b, 1000), true);
  assert.equal(t.click(b, 1300), false);
  assert.equal(t.click(b, 1800), true);
});

test('double tap: quantity + and − buttons are never blocked', () => {
  const t = tapSandbox();
  const plus = t.button({ classes: ['qty-btn'] }); const inStepper = t.button({ inStepper: true });
  assert.equal(t.click(plus, 1000), true); assert.equal(t.click(plus, 1100), true);
  assert.equal(t.click(inStepper, 1000), true); assert.equal(t.click(inStepper, 1100), true);
});

test('double tap: two different buttons pressed quickly both work', () => {
  const t = tapSandbox();
  assert.equal(t.click(t.button(), 1000), true);
  assert.equal(t.click(t.button(), 1100), true);
});

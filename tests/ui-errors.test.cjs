// Clear error messages: what counts as «нет связи», sign-in errors, and a failed first load.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { html, fn } = require('./helpers/ui.cjs');

function authSandbox(){
  const c = vm.createContext({});
  vm.runInContext(fn('isNetworkError') + '\n' + fn('authErrorText'), c);
  return c;
}

test('lost connection and server failures are told apart from refusals', () => {
  const { isNetworkError } = authSandbox();
  for(const e of [{ message: 'TypeError: Failed to fetch' }, { message: 'Load failed' }, { name: 'AuthRetryableFetchError', message: '{}' },
    { message: 'AbortError: signal is aborted without reason' }, { status: 503, message: 'x' }]) assert.equal(isNetworkError(e), true, JSON.stringify(e));
  for(const e of [null, undefined, { message: 'quantity must be positive' }, { status: 400, message: 'Invalid login credentials' }]) assert.equal(isNetworkError(e), false, JSON.stringify(e));
});

test('known sign-in errors are in plain Russian, unknown ones are left to the caller', () => {
  const { authErrorText } = authSandbox();
  assert.match(authErrorText({ message: 'Failed to fetch' }), /Нет связи/);
  assert.match(authErrorText({ status: 429, message: 'x' }), /Слишком много попыток/);
  assert.match(authErrorText({ code: 'same_password', message: 'x' }), /прежний пароль/);
  assert.equal(authErrorText({ status: 400, message: 'Invalid login credentials' }), null);
  assert.equal(authErrorText(null), null);
});

function loadSandbox({ fail = {}, user = { id: 'u1', email: 'a@b.c' }, userError = null, loaded = false } = {}){
  const states = [], rpcs = []; let signedOut = 0;
  const reply = t => fail[t] ? { data: null, error: { message: 'boom' } }
    : { data: t === 'household_members' ? { household_id: 'h1' } : t === 'food_stats' ? null : [], error: null };
  const query = t => { const q = { select: () => q, eq: () => q, maybeSingle: async () => reply(t), order: async () => reply(t) }; return q; };
  const noop = () => {};
  const c = vm.createContext({
    console: { error: noop }, userDataLoaded: loaded, currentUserId: null, currentHouseholdId: null, currentCompartment: 'fridge',
    usedCount: 0, usedWeightKg: 0, wastedCount: 0,
    fridgeData: [{ name: 'Молоко' }], freezerData: [], cartData: [{ name: 'Хлеб' }],
    setLoadState: s => states.push(s), showSignedOut: () => { signedOut++; },
    sb: { auth: { getUser: async () => ({ data: { user }, error: userError }) }, from: query, rpc: async n => { rpcs.push(n); return { data: 'h1', error: null }; } },
    loadFamilyProfiles: async () => {},
    ...Object.fromEntries(['updateGreetingName', 'renderFridgeList', 'revealSummary', 'renderCart', 'renderMissingAlert', 'renderSuggestRow', 'renderRecipesList',
      'playHomeIntro', 'initPushUI', 'refreshTelegramStatus', 'initBiometricUI', 'initMealTimerUI', 'queueNativeSync', 'maybeShowOnboarding'].map(n => [n, noop])),
  });
  vm.runInContext(['isNetworkError', 'loadUserData', 'fetchUserData', 'initEmptyAccount'].map(fn).join('\n'), c);
  return { c, states, rpcs, signedOut: () => signedOut, load: () => vm.runInContext('loadUserData()', c) };
}

test('first load: any failed table shows the error screen, never «0 продуктов»', async () => {
  for(const t of ['household_members', 'fridge_items', 'cart_items', 'food_stats']){
    const s = loadSandbox({ fail: { [t]: true } });
    assert.equal(await s.load(), false, t);
    assert.deepEqual(s.states, ['error'], t);
    assert.equal(s.c.fridgeData.length, 1, t);
    assert.deepEqual(s.rpcs, [], 'a failure must not look like a new account: ' + t);
  }
});

test('a failed refresh keeps the products on screen and marks them as possibly old', async () => {
  const s = loadSandbox({ fail: { cart_items: true }, loaded: true });
  assert.equal(await s.load(), false);
  assert.deepEqual(s.states, ['stale']);
  assert.equal(s.c.cartData.length, 1);
});

test('a good load clears the message and fills the lists', async () => {
  const s = loadSandbox();
  assert.equal(await s.load(), true);
  assert.deepEqual(s.states, ['ready']);
  assert.equal(s.c.fridgeData.length, 0);
});

test('an ended session returns to sign-in, a lost connection does not', async () => {
  const ended = loadSandbox({ user: null, userError: { name: 'AuthApiError', status: 403, message: 'session_not_found' } });
  await ended.load();
  assert.equal(ended.signedOut(), 1); assert.deepEqual(ended.states, []);
  const offline = loadSandbox({ user: null, userError: { name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' } });
  await offline.load();
  assert.equal(offline.signedOut(), 0); assert.deepEqual(offline.states, ['error']);
});

test('no demo products are left in the page, and password reset uses the browser history', () => {
  assert.match(html, /const fridgeData = \[\];/); assert.match(html, /const freezerData = \[\];/); assert.match(html, /const cartData = \[\];/);
  assert.match(html, /window\.history\.replaceState\(/); assert.doesNotMatch(html, /[^.]history\.replaceState\(/);
});

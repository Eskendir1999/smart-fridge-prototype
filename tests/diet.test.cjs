// Calorie target and weekly menu checks for nutrition/core.js (used by the bot and the app),
// plus a check that the app's own copy of the calorie formula gives the same numbers.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const D = require('../nutrition/core.js');
const { fn } = require('./helpers/ui.cjs');

const woman = { sex: 'female', height_cm: 165, age: 30, activity_level: 'moderate', goal: 'keep' };
const man = { sex: 'male', height_cm: 180, age: 30, activity_level: 'moderate', goal: 'keep' };

test('calorie target follows Mifflin–St Jeor and the activity level', () => {
  assert.equal(D.kcal(man, 80), 2448);                                   // (800+1125-150+5)×1.375
  assert.equal(D.kcal(woman, 60), 1815);                                 // (600+1031.25-150-161)×1.375
  assert.equal(D.kcal({ ...woman, activity_level: 'low' }, 60), 1584);   // ×1.2
  assert.equal(D.kcal({ ...woman, activity_level: 'high' }, 60), 2046);  // ×1.55
  assert.equal(D.kcal({ ...woman, activity_level: undefined }, 60), 1815, 'unknown level counts as moderate');
});

test('losing weight takes 500 kcal off', () => {
  assert.equal(D.kcal({ ...man, goal: 'lose' }, 80), 1948);
});

test('losing weight never goes below the safe minimum', () => {
  assert.equal(D.kcal({ ...woman, activity_level: 'low', goal: 'lose' }, 60), 1200);
  assert.equal(D.kcal({ sex: 'male', height_cm: 160, age: 60, activity_level: 'low', goal: 'lose' }, 50), 1500);
  assert.equal(D.kcal({ sex: 'female', height_cm: 160, age: 16, activity_level: 'moderate', goal: 'lose' }, 50), 1400, 'under 18');
  assert.equal(D.kcal({ sex: 'male', height_cm: 160, age: 60, activity_level: 'low', goal: 'keep' }, 50), 1446, 'no floor without a weight-loss goal');
});

test('breastfeeding adds 330 kcal before 6 months and 400 after', () => {
  const bf = { ...woman, diet_mode: 'breastfeeding' };
  assert.equal(D.kcal({ ...bf, baby_age_months: 3 }, 60), 2145);
  assert.equal(D.kcal({ ...bf, baby_age_months: 8 }, 60), 2215);
  assert.equal(D.kcal({ ...bf, baby_age_months: '' }, 60), 2145, 'unknown baby age counts as under 6 months');
});

test('breastfeeding with weight loss takes at most 300 kcal off and stays at 1800 or more', () => {
  const bf = { ...woman, diet_mode: 'breastfeeding', goal: 'lose', baby_age_months: 3 };
  assert.equal(D.kcal(bf, 60), 1845);
  assert.equal(D.kcal({ ...bf, activity_level: 'low' }, 60), 1800);
});

test('breastfeeding mode only applies to women', () => {
  assert.equal(D.isBF({ ...man, diet_mode: 'breastfeeding' }), false);
  assert.equal(D.kcal({ ...man, diet_mode: 'breastfeeding' }, 80), 2448);
});

test('the app and the bot calculate the same calorie target', () => {
  const c = vm.createContext({ dietColumnsMissing: false, dietLocal: () => ({}) });
  for(const name of ['dietField', 'isBreastfeeding', 'babyAgeMonths', 'calcBMR', 'activityMultiplier', 'calcBreastfeedingKcal', 'calcKcalTarget'])
    vm.runInContext(fn(name), c);
  let compared = 0;
  for(const sex of ['female', 'male']) for(const age of [16, 30, 55]) for(const height_cm of [155, 175, 190])
  for(const activity_level of ['low', 'moderate', 'high', null]) for(const goal of ['keep', 'lose'])
  for(const diet_mode of [null, 'breastfeeding']) for(const baby_age_months of [null, 2, 9]) for(const w of [45, 70, 110]){
    const p = { id: 'p', sex, age, height_cm, activity_level, goal, diet_mode, baby_age_months };
    c.p = p; c.w = w;
    assert.equal(vm.runInContext('calcKcalTarget(p, w)', c), D.kcal(p, w), JSON.stringify({ ...p, w }));
    compared++;
  }
  assert.ok(compared > 1000);
});

test('weekly menu: 7 days, three meals, and a fasting day on day 7', () => {
  const week = D.week(woman);
  assert.equal(week.length, 7);
  for(const day of week.slice(0, 6)) assert.deepEqual(day.slots.map(s => s.slot), ['b', 'l', 'd']);
  assert.deepEqual(week[6].slots.map(s => s.slot), ['f']);
  assert.equal(week[0].slots[0].dish.id, 'b_cheese');
});

test('weekly menu for a breastfeeding mum: snacks every day and no fasting day', () => {
  const week = D.week({ ...woman, diet_mode: 'breastfeeding' });
  for(const day of week) assert.deepEqual(day.slots.map(s => s.slot), ['b', 's', 'l', 'd'], 'day ' + day.d);
  assert.deepEqual(week[6].slots.map(s => s.dish.id), ['b_oat', 's_yogurt', 'l_turkey', 'd_greek']);
  for(const day of week) for(const { dish } of day.slots) assert.notEqual(dish.bf, 'avoid', dish.id);
});

test('weekly menu keeps the dishes a person picked', () => {
  const week = D.week({ ...woman, meal_choices: { 1: { b: 'b_oat' }, 3: { d: 'd_greek' } } });
  assert.equal(week[0].slots[0].dish.id, 'b_oat');
  assert.equal(week[2].slots[2].dish.id, 'd_greek');
  assert.equal(week[1].slots[0].dish.id, 'b_tongue', 'other days stay as in the programme');
});

test('weekly menu never shows a dish with an excluded food, even a picked one', () => {
  for(const tag of Object.keys(D.EXCLUSION_LABELS)){
    const p = { ...woman, excluded_foods: [tag], meal_choices: { 1: { b: 'b_cheese', l: 'l_fish', d: 'd_caviar' } } };
    for(const day of D.week(p).slice(0, 6)) for(const { dish } of day.slots)
      assert.ok(!(dish.tags || []).includes(tag), `${tag} found in ${dish.id} on day ${day.d}`);
  }
});

test('weekly menu removes dishes whose name holds a word the person excluded', () => {
  const p = { ...woman, meal_choices: { _exclude: ['икра', 'мясо'] } };
  for(const day of D.week(p).slice(0, 6)) for(const { dish } of day.slots){
    assert.equal(D.blockReason(dish, p), null, dish.id);
    assert.ok(!/икр|мяс/i.test(dish.title), dish.title);
  }
  const caviar = D.week(woman)[0].slots[2].dish;
  assert.equal(caviar.id, 'd_caviar');
  assert.equal(D.blockReason(caviar, p), 'Исключено: икра');
});

test('weekly menu removes a dish whose ingredient list holds an excluded word',
  { todo: 'known issue 13.12: own words are checked in the name and description but not in the ingredient list' }, () => {
  const p = { ...woman, meal_choices: { _exclude: ['кефир'] } };
  const lunch = D.week(p)[0].slots[1].dish;
  assert.ok(!lunch.items.some(i => /кефир/i.test(i.name)), lunch.title);
});

test('a dish that is not advised while breastfeeding is held back only for breastfeeding mums', () => {
  const dish = { title: 'Тест', tags: [], bf: 'avoid', bfNote: 'Не при ГВ' };
  assert.equal(D.blockReason(dish, { ...woman, diet_mode: 'breastfeeding' }), 'Не при ГВ');
  assert.equal(D.blockReason(dish, woman), null);
});

test('«Не хватает продуктов» leaves out what is at home and keeps the daily basics', () => {
  const empty = D.missing(woman, []).map(x => x.name);
  assert.ok(empty.some(n => /огурц/i.test(n)), 'vegetables are a daily need');
  assert.ok(empty.includes('Яйца'));
  assert.ok(!D.missing(woman, ['Яйца куриные С1']).map(x => x.name).includes('Яйца'));
  const yogurt = D.missing(woman, ['Йогурт греческий']).map(x => x.name);
  assert.ok(yogurt.some(n => /огурц/i.test(n)), 'yogurt does not count as cucumbers');
});

test('«Не хватает продуктов» in the bot stops asking for vegetables once cucumbers are at home',
  { todo: 'known issue 13.12: the bot compares a list of word variants as one string, so vegetables always look missing' }, () => {
  const home = D.missing(woman, ['Огурцы свежие']).map(x => x.name);
  assert.ok(!home.some(n => /огурц/i.test(n)));
});

test('«Можно приготовить» skips excluded dishes and puts the most ready ones first', () => {
  const home = ['Яйца', 'Помидоры', 'Хлеб отрубной', 'Огурцы', 'Курица', 'Кефир'];
  const all = D.cookable(home, woman);
  assert.ok(all.length > 0);
  for(let i = 1; i < all.length; i++) assert.ok(all[i - 1].score >= all[i].score);
  assert.ok(all.every(x => x.score >= 0.5 && x.have.length));
  const noEggs = D.cookable(home, { ...woman, excluded_foods: ['egg'] });
  assert.ok(noEggs.every(x => !(x.dish.tags || []).includes('egg')));
});

test('portions grow and shrink with weight', () => {
  assert.equal(D.portion({ portion: 200 }, 1.1), '220 г белка');
  assert.equal(D.portion({ portionMl: 220 }, 0.9), '198 мл салата');
  assert.equal(D.portion({}, 1), '');
});

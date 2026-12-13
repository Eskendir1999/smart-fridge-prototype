/* Smart Fridge — общая логика питания: данные программы, блюда, калории, меню на неделю.
 * Один файл для приложения (подключается обычным <script>, константы становятся глобальными)
 * и для сервера/Telegram-бота (require). Профиль — строка family_profiles как есть. */
const dietDays = [
  {d:1, breakfastT:'Бутерброд с сыром', breakfastS:'Отрубной хлеб + масло + твёрдый сыр, чай/кофе', lunchT:'Мясо + овощной салат', lunchS:'Курица/баранина/говядина/конина, любым способом + салат из 3 овощей', lunchBase:200, dinnerT:'Салат с красной икрой', dinnerS:'Овощной салат с бобовыми + красная икра 1 ст.л. + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Масло сливочное',qty:'1 ч.л.'},{name:'Сыр твёрдый',qty:'80 г'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Куриное филе (или мясо)',qty:'200 г'},{name:'Овощи свежие, 3 вида',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные',qty:'220 мл'},{name:'Красная икра',qty:'55 г'},{name:'Хлеб отрубной',qty:'55 г'},{name:'Сок фреш',qty:'290 мл'}]},
  {d:2, breakfastT:'Мясо/казы + масло', breakfastS:'Отрубной хлеб + растительное масло + мясо или отварной язык, чай/кофе', lunchT:'Рыба или морепродукты', lunchS:'Любая рыба/морепродукты, любым способом + овощной салат', lunchBase:210, dinnerT:'Салат оливье', dinnerS:'Овощной салат с мясом и бобовыми, лёгкий майонез/йогурт + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Масло растительное',qty:'2 ч.л.'},{name:'Говяжий язык отварной',qty:'80 г'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Рыба или морепродукты',qty:'210 г'},{name:'Овощи свежие',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные с мясом',qty:'220 мл'},{name:'Хлеб отрубной',qty:'55 г'},{name:'Сок фреш',qty:'290 мл'}]},
  {d:3, breakfastT:'Бутерброд с сыром', breakfastS:'Отрубной хлеб + масло + твёрдый сыр, чай/кофе', lunchT:'Мясо + овощной салат', lunchS:'Мясо любым способом + салат из 3 овощей', lunchBase:200, dinnerT:'Салат с авокадо', dinnerS:'Овощной салат с бобовыми + авокадо + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Масло сливочное',qty:'1 ч.л.'},{name:'Сыр твёрдый',qty:'80 г'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Куриное филе (или мясо)',qty:'200 г'},{name:'Овощи свежие, 3 вида',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные',qty:'210 мл'},{name:'Авокадо мякоть',qty:'55 г'},{name:'Хлеб отрубной',qty:'по вкусу'},{name:'Сок фреш',qty:'280 мл'}]},
  {d:4, breakfastT:'Мясо/казы + масло', breakfastS:'Отрубной хлеб + растительное масло + мясо или отварной язык, чай/кофе', lunchT:'Рыба или морепродукты', lunchS:'Любая рыба/морепродукты + овощной салат', lunchBase:210, dinnerT:'Салат оливье', dinnerS:'Овощной салат с мясом и бобовыми + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Масло растительное',qty:'2 ч.л.'},{name:'Говяжий язык отварной',qty:'80 г'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Рыба или морепродукты',qty:'210 г'},{name:'Овощи свежие',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные с мясом',qty:'220 мл'},{name:'Хлеб отрубной',qty:'55 г'},{name:'Сок фреш',qty:'290 мл'}]},
  {d:5, breakfastT:'Омлет / яичница', breakfastS:'3 средних яйца, без хлеба, чай/кофе', lunchT:'Мясо + овощной салат', lunchS:'Мясо любым способом + салат из свежих овощей', lunchBase:200, dinnerT:'Салат с печенью трески', dinnerS:'Овощной салат с бобовыми + консервированная печень трески + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Яйца средние',qty:'3 шт'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Куриное филе (или мясо)',qty:'200 г'},{name:'Овощи свежие',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные',qty:'200 мл'},{name:'Хлеб отрубной',qty:'50 г'},{name:'Печень трески консерв.',qty:'1 ст.л.'},{name:'Сок фреш',qty:'290 мл'}]},
  {d:6, breakfastT:'Мясо/казы + масло', breakfastS:'Отрубной хлеб + растительное масло + мясо или язык, чай/кофе', lunchT:'Рыба или морепродукты', lunchS:'Любая рыба/морепродукты + овощной салат', lunchBase:210, dinnerT:'Салат оливье', dinnerS:'Овощной салат с мясом и бобовыми + хлеб + фреш', dinnerBase:220,
   breakfastItems:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Масло растительное',qty:'2 ч.л.'},{name:'Говяжий язык отварной',qty:'80 г'},{name:'Чай/кофе/вода',qty:'300 мл'}],
   lunchItems:[{name:'Рыба или морепродукты',qty:'210 г'},{name:'Овощи свежие',qty:'220 мл'},{name:'Кефир/йогурт/молоко',qty:'260 мл'}],
   dinnerItems:[{name:'Овощи отварные с мясом',qty:'220 мл'},{name:'Хлеб отрубной',qty:'55 г'},{name:'Сок фреш',qty:'290 мл'}]},
  {d:7, breakfastT:'Разгрузочный день', breakfastS:'Кефир/молоко, творог, орехи, мёд, яблоки — 5-6 приёмов в течение дня', lunchT:'—', lunchS:'Приёмы пищи распределены равномерно, жидкости — до 2 л', lunchBase:0, dinnerT:'—', dinnerS:'Повторяется каждую неделю в один и тот же день', dinnerBase:0,
   breakfastItems:[{name:'Кефир/молоко',qty:'670 мл'},{name:'Творог 9%',qty:'300 г'},{name:'Орехи (грецкий/миндаль)',qty:'30 г'},{name:'Мёд жидкий',qty:'2 ст.л.'},{name:'Яблоки',qty:'3 шт'}],
   lunchItems:[], dinnerItems:[]},
];

const tips = [
  {text:'Вы вышли из категории ожирения 3-й степени — снижение веса идёт за счёт жировой массы, а не воды или мышц. Продолжайте в том же темпе.', source:'human'},
  {text:'Важен каждый грамм и каждый миллилитр: старайтесь взвешивать порции, а не оценивать на глаз.', source:'human'},
  {text:'На разгрузочный день выбирайте один и тот же день недели каждую неделю — так организму легче адаптироваться.', source:'human'},
  {text:'Замену завтрака на кашу (овсяная, гречневая, пшённая, перловая) можно делать не чаще 2 раз в неделю — только из цельной крупы.', source:'human'},
  {text:'Пейте стакан воды за 20 минут до еды — это помогает лучше чувствовать сытость и не переедать.', source:'ai'},
  {text:'Добавляйте зелень почти в каждый приём пищи: она почти без калорий, но даёт объём и клетчатку.', source:'ai'},
  {text:'Старайтесь ужинать за 2-3 часа до сна — это может улучшить пищеварение и качество сна.', source:'ai'},
  {text:'Замените одну чашку кофе в день на травяной чай без сахара — небольшая, но устойчивая привычка.', source:'ai'},
  // Советы ниже пересказаны своими словами по материалам реальных диетологов (см. коммит)
  {text:'Делите тарелку по правилу: половина — некрахмалистые овощи, четверть — белок, четверть — цельные злаки. Так проще держать сахар в крови стабильным и не переедать.', source:'human'},
  {text:'Добавляйте овощи или зелень в каждый приём пищи, даже понемногу — в омлет, в смузи, в гарнир. Клетчатка накапливается за день быстрее, чем кажется.', source:'human'},
  {text:'Не пропускайте завтрак: сочетание белка, клетчатки и полезных жиров с утра даёт энергию на весь день и снижает тягу к перекусам.', source:'human'},
  {text:'Жёсткие ограничения и голодание чаще всего уводят воду и мышцы, а не жир — и вес после такой диеты обычно быстро возвращается. Постепенные изменения работают устойчивее.', source:'human'},
  {text:'Разрешайте себе немного любимой, не самой полезной еды — постоянные жёсткие запреты чаще заканчиваются срывом, чем умеренность.', source:'human'},
];

/* ===================== DIET: библиотека блюд для замен и разнообразия ===================== */
// slot: b — завтрак, l — обед, d — ужин, s — перекус (только для кормящей мамы), f — разгрузочный день.
// tags — что есть в блюде, по ним работают «Исключить из меню»: dairy, egg, fish, nuts, gluten.
// bf: 'avoid' — не предлагать при грудном вскармливании, 'limit' — можно, но с оговоркой bfNote.
// need — что придётся докупить (сверяется с холодильником по ключу k, попадает в «Не хватает продуктов»);
// uses — остальные ключи, по которым блюдо считается «из холодильника» (массив = любой из вариантов).
// Блюда с day берут название, описание и состав из dietDays — это исходная программа.
const SLOT_META = {
  b:{name:'Завтрак', icon:'🍳'}, s:{name:'Перекус', icon:'🍎'}, l:{name:'Обед', icon:'🍽️'},
  d:{name:'Ужин', icon:'🥗'}, f:{name:'Разгрузочный день', icon:'♻️'},
};
const EXCLUSION_LABELS = {dairy:'молочное', egg:'яйца', fish:'рыбу и икру', nuts:'орехи', gluten:'глютен'};
const DISHES = [
  // — исходная программа —
  {id:'b_cheese', slot:'b', day:1, tags:['dairy','gluten'], uses:['сыр','хлеб']},
  {id:'b_tongue', slot:'b', day:2, tags:['gluten'], uses:[['язык','казы','мяс','говя'],'хлеб']},
  {id:'b_eggs', slot:'b', day:5, tags:['egg'], need:[{n:'Яйца', k:'яйц'}]},
  {id:'l_meat', slot:'l', day:1, tags:['dairy'], uses:[['кур','мяс','говя','баран','конин','индейк'],['огурц','огурец','помидор','томат','капуст','перец'],['кефир','йогурт','молок']]},
  {id:'l_fish', slot:'l', day:2, tags:['fish','dairy'], uses:[['рыб','лосос','сёмг','треск','минтай','хек','кревет'],['огурц','огурец','помидор','капуст'],['кефир','йогурт','молок']],
   bf:'limit', bfNote:'При ГВ берите рыбу с низким содержанием ртути: лосось, треску, минтай, хек, сельдь. Без крупного тунца, меч-рыбы и акулы.'},
  {id:'d_caviar', slot:'d', day:1, tags:['fish','gluten'], need:[{n:'Красная икра или икра рыбы', k:'икра'}], uses:['хлеб'],
   bf:'limit', bfNote:'Икра солёная — при ГВ хватит 1 ч.л., и выпейте лишний стакан воды.'},
  {id:'d_olivier', slot:'d', day:2, tags:['gluten','egg'], uses:[['мяс','кур','говя'],['огурц','огурец','картоф','морков'],'хлеб']},
  {id:'d_avocado', slot:'d', day:3, tags:['gluten'], uses:['авокадо',['огурц','огурец','помидор','морков'],'хлеб']},
  {id:'d_codliver', slot:'d', day:5, tags:['fish','gluten'], need:[{n:'Консервированная печень трески', k:'печень трески'}], uses:['хлеб'],
   bf:'limit', bfNote:'В печени трески очень много витамина A — при ГВ не чаще раза в неделю.'},
  {id:'f_fast', slot:'f', day:7, tags:['dairy','nuts'],
   need:[{n:'Грецкий орех или миндаль', k:'орех'}, {n:'Мёд жидкий', k:'мёд'}, {n:'Творог (жирность не более 9%)', k:'творог'}],
   bf:'avoid', bfNote:'Разгрузочные дни при ГВ могут уменьшить количество молока.'},

  // — завтраки —
  {id:'b_oat', slot:'b', title:'Овсянка с ягодами и орехами', desc:'Каша на молоке или воде + ягоды или яблоко + горсть орехов', tags:['dairy','nuts','gluten'],
   items:[{name:'Овсяные хлопья (цельные)',qty:'50 г'},{name:'Молоко или вода',qty:'200 мл'},{name:'Ягоды или яблоко',qty:'100 г'},{name:'Орехи',qty:'15 г'}],
   need:[{n:'Овсяные хлопья', k:'овсян'}], uses:[['молок'],['ягод','яблок','банан'],'орех']},
  {id:'b_buckwheat', slot:'b', title:'Гречка с яйцом и огурцом', desc:'Рассыпчатая гречка + яйцо всмятку + свежий огурец', tags:['egg'],
   items:[{name:'Гречка (сухая)',qty:'50 г'},{name:'Яйцо',qty:'1 шт'},{name:'Огурец',qty:'100 г'}],
   need:[{n:'Гречка', k:'греч'}], uses:['яйц','огурц','огурец']},
  {id:'b_syrniki', slot:'b', title:'Сырники в духовке', desc:'Творог + яйцо + немного муки, без жарки в масле, со сметаной 10%', tags:['dairy','egg','gluten'],
   items:[{name:'Творог 5%',qty:'150 г'},{name:'Яйцо',qty:'1 шт'},{name:'Мука цельнозерновая',qty:'1 ст.л.'},{name:'Сметана 10%',qty:'1 ст.л.'}],
   need:[{n:'Творог (жирность не более 9%)', k:'творог'}], uses:['яйц','сметан']},
  {id:'b_curd', slot:'b', title:'Творог с фруктами', desc:'Мягкий творог + банан или яблоко + ложка мёда', tags:['dairy'],
   items:[{name:'Творог 5%',qty:'180 г'},{name:'Банан или яблоко',qty:'1 шт'},{name:'Мёд',qty:'1 ч.л.'}],
   need:[{n:'Творог (жирность не более 9%)', k:'творог'}], uses:[['банан','яблок','груш'],'мёд']},
  {id:'b_veg_omelet', slot:'b', title:'Омлет с овощами и зеленью', desc:'2 яйца + помидор + шпинат или зелень + ломтик хлеба', tags:['egg','gluten'],
   items:[{name:'Яйца',qty:'2 шт'},{name:'Помидор',qty:'100 г'},{name:'Шпинат или зелень',qty:'30 г'},{name:'Хлеб отрубной',qty:'30 г'}],
   need:[{n:'Яйца', k:'яйц'}], uses:[['помидор','томат'],['шпинат','зелен','укроп','петруш'],'хлеб']},
  {id:'b_avo_toast', slot:'b', title:'Тост с авокадо и яйцом', desc:'Отрубной хлеб + пюре из авокадо + яйцо пашот', tags:['egg','gluten'],
   items:[{name:'Хлеб отрубной',qty:'55 г'},{name:'Авокадо',qty:'50 г'},{name:'Яйцо',qty:'1 шт'}],
   need:[{n:'Авокадо', k:'авокадо'}], uses:['хлеб','яйц']},
  {id:'b_millet', slot:'b', title:'Пшённая каша с тыквой', desc:'Пшено + запечённая тыква, на молоке или воде', tags:['dairy'],
   items:[{name:'Пшено',qty:'50 г'},{name:'Тыква',qty:'150 г'},{name:'Молоко или вода',qty:'150 мл'}],
   need:[{n:'Пшено', k:'пшен'}], uses:['тыкв','молок']},
  {id:'b_rice_fruit', slot:'b', title:'Рисовая каша на воде с бананом', desc:'Без молока, яиц и глютена — для тех, у кого много исключений', tags:[],
   items:[{name:'Рис',qty:'50 г'},{name:'Банан',qty:'1 шт'},{name:'Масло растительное',qty:'1 ч.л.'}],
   uses:['рис','банан']},

  // — обеды —
  {id:'l_turkey', slot:'l', title:'Индейка с гречкой и овощами', desc:'Запечённое филе индейки + гречка + свежие овощи', portion:180, tags:[],
   items:[{name:'Филе индейки',qty:'180 г'},{name:'Гречка (сухая)',qty:'50 г'},{name:'Овощи свежие',qty:'200 г'}],
   need:[{n:'Филе индейки', k:'индейк'}], uses:['греч',['огурц','огурец','помидор','перец','капуст']]},
  {id:'l_beef_stew', slot:'l', title:'Тушёная говядина с овощами', desc:'Говядина + кабачок, морковь, перец — потушить 40 минут', portion:180, tags:[],
   items:[{name:'Говядина',qty:'180 г'},{name:'Кабачок',qty:'150 г'},{name:'Морковь',qty:'80 г'},{name:'Перец болгарский',qty:'80 г'}],
   uses:[['говя','мяс'],'кабач','морков','перец']},
  {id:'l_chicken_soup', slot:'l', title:'Куриный суп с овощами', desc:'Наваристый суп: курица, картофель, морковь, немного лапши', portion:150, tags:['gluten'],
   items:[{name:'Курица',qty:'150 г'},{name:'Картофель',qty:'100 г'},{name:'Морковь',qty:'60 г'},{name:'Лапша',qty:'30 г'}],
   uses:['кур','картоф','морков']},
  {id:'l_salmon_rice', slot:'l', title:'Запечённый лосось с рисом и брокколи', desc:'Источник омега-3 — 1–2 раза в неделю', portion:160, tags:['fish'],
   items:[{name:'Лосось',qty:'160 г'},{name:'Рис',qty:'60 г'},{name:'Брокколи',qty:'150 г'}],
   need:[{n:'Лосось или другая красная рыба', k:'лосос'}], uses:['рис','брокк']},
  {id:'l_lentil', slot:'l', title:'Чечевичное рагу с овощами', desc:'Красная чечевица + морковь, лук, томаты — сытно и без мяса', tags:[],
   items:[{name:'Чечевица красная',qty:'70 г'},{name:'Морковь',qty:'80 г'},{name:'Лук',qty:'50 г'},{name:'Томаты',qty:'150 г'}],
   need:[{n:'Чечевица', k:'чечевиц'}], uses:['морков','лук',['помидор','томат']]},
  {id:'l_cutlets', slot:'l', title:'Паровые котлеты с картофельным пюре', desc:'Фарш из курицы или индейки на пару + пюре на воде + салат', portion:170, tags:['egg'],
   items:[{name:'Фарш куриный/индейки',qty:'170 г'},{name:'Яйцо (в фарш)',qty:'½ шт'},{name:'Картофель',qty:'150 г'},{name:'Овощи свежие',qty:'150 г'}],
   uses:[['фарш','кур','индейк'],'картоф',['огурц','огурец','помидор']]},
  {id:'l_pollock', slot:'l', title:'Минтай с овощами на пару', desc:'Нежирная белая рыба + цветная капуста и морковь', portion:200, tags:['fish'],
   items:[{name:'Минтай или хек',qty:'200 г'},{name:'Цветная капуста',qty:'150 г'},{name:'Морковь',qty:'80 г'}],
   need:[{n:'Минтай или хек', k:'минтай'}], uses:['капуст','морков']},

  // — ужины —
  {id:'d_greek', slot:'d', title:'Греческий салат с курицей', desc:'Огурец, помидор, перец, брынза + куриное филе и оливковое масло', tags:['dairy'],
   items:[{name:'Куриное филе',qty:'120 г'},{name:'Огурец',qty:'120 г'},{name:'Помидор',qty:'120 г'},{name:'Брынза или фета',qty:'50 г'},{name:'Масло оливковое',qty:'1 ч.л.'}],
   uses:['кур','огурц','огурец',['помидор','томат'],['брынз','фета','сыр']]},
  {id:'d_vinaigrette', slot:'d', title:'Винегрет с фасолью', desc:'Свёкла, картофель, морковь, фасоль, немного квашеной капусты', tags:[],
   items:[{name:'Свёкла',qty:'120 г'},{name:'Картофель',qty:'80 г'},{name:'Морковь',qty:'60 г'},{name:'Фасоль отварная',qty:'80 г'},{name:'Масло растительное',qty:'1 ч.л.'}],
   need:[{n:'Свёкла', k:'свёкл'}], uses:['картоф','морков','фасол']},
  {id:'d_baked_veg', slot:'d', title:'Запечённые овощи с курицей', desc:'Кабачок, перец, морковь и куриное бедро без кожи в духовке', tags:[],
   items:[{name:'Курица без кожи',qty:'130 г'},{name:'Кабачок',qty:'150 г'},{name:'Перец болгарский',qty:'100 г'},{name:'Морковь',qty:'60 г'}],
   uses:['кур','кабач','перец','морков']},
  {id:'d_shakshuka', slot:'d', title:'Шакшука', desc:'Яйца, запечённые в томатах с перцем и зеленью + ломтик хлеба', tags:['egg','gluten'],
   items:[{name:'Яйца',qty:'2 шт'},{name:'Томаты',qty:'200 г'},{name:'Перец болгарский',qty:'80 г'},{name:'Хлеб отрубной',qty:'30 г'}],
   need:[{n:'Яйца', k:'яйц'}], uses:[['помидор','томат'],'перец','хлеб']},
  {id:'d_cottage_veg', slot:'d', title:'Творог со свежими овощами и зеленью', desc:'Лёгкий ужин: творог + огурец, редис, зелень', tags:['dairy'],
   items:[{name:'Творог 5%',qty:'170 г'},{name:'Огурец',qty:'120 г'},{name:'Редис',qty:'60 г'},{name:'Зелень',qty:'20 г'}],
   need:[{n:'Творог (жирность не более 9%)', k:'творог'}], uses:['огурц','огурец','редис',['зелен','укроп','петруш']]},
  {id:'d_herring', slot:'d', title:'Сельдь с картофелем и салатом', desc:'Слабосолёная сельдь + отварной картофель + свежий салат', tags:['fish'],
   items:[{name:'Сельдь слабосолёная',qty:'80 г'},{name:'Картофель отварной',qty:'150 г'},{name:'Овощи свежие',qty:'150 г'}],
   need:[{n:'Сельдь слабосолёная', k:'сельд'}], uses:['картоф',['огурц','огурец','помидор','капуст']],
   bf:'limit', bfNote:'Сельдь солёная — небольшая порция и побольше воды.'},
  {id:'d_chickpea', slot:'d', title:'Тёплый салат с нутом и овощами', desc:'Нут, печёный перец, огурец, зелень и лимонная заправка', tags:[],
   items:[{name:'Нут отварной',qty:'120 г'},{name:'Перец печёный',qty:'100 г'},{name:'Огурец',qty:'100 г'},{name:'Масло оливковое',qty:'1 ч.л.'}],
   need:[{n:'Нут', k:'нут'}], uses:['перец','огурц','огурец']},

  // — перекусы (добавляются в меню кормящей мамы) —
  {id:'s_yogurt', slot:'s', title:'Натуральный йогурт с ягодами', desc:'Без сахара, ягоды можно замороженные', tags:['dairy'],
   items:[{name:'Йогурт натуральный',qty:'150 г'},{name:'Ягоды',qty:'80 г'}], uses:['йогурт','ягод']},
  {id:'s_nuts', slot:'s', title:'Горсть орехов и кураги', desc:'Полезные жиры и железо', tags:['nuts'],
   items:[{name:'Орехи',qty:'25 г'},{name:'Курага',qty:'20 г'}], uses:['орех','кураг']},
  {id:'s_apple_cheese', slot:'s', title:'Яблоко и кусочек сыра', desc:'Кальций + клетчатка', tags:['dairy'],
   items:[{name:'Яблоко',qty:'1 шт'},{name:'Сыр твёрдый',qty:'30 г'}], uses:['яблок','сыр']},
  {id:'s_hummus', slot:'s', title:'Хлебцы с хумусом и огурцом', desc:'Сытный перекус на бобовых', tags:['gluten'],
   items:[{name:'Хлебцы цельнозерновые',qty:'2 шт'},{name:'Хумус',qty:'50 г'},{name:'Огурец',qty:'80 г'}], uses:['хумус','огурц','огурец']},
  {id:'s_kefir_banana', slot:'s', title:'Кефир с бананом', desc:'Можно взбить в смузи', tags:['dairy'],
   items:[{name:'Кефир',qty:'250 мл'},{name:'Банан',qty:'1 шт'}], uses:['кефир','банан']},
  {id:'s_banana_seeds', slot:'s', title:'Банан и тыквенные семечки', desc:'Без молочного, орехов и глютена', tags:[],
   items:[{name:'Банан',qty:'1 шт'},{name:'Семечки тыквенные',qty:'15 г'}], uses:['банан','семеч']},
];
// Блюда исходной программы получают текст и состав из dietDays.
DISHES.forEach(dish => {
  if(!dish.day) return;
  const day = dietDays.find(x => x.d === dish.day);
  const f = dish.slot === 'f' ? 'breakfast' : {b:'breakfast', l:'lunch', d:'dinner'}[dish.slot];
  dish.title = day[f+'T'];
  dish.desc = day[f+'S'];
  dish.items = day[f+'Items'];
  if(dish.slot === 'l') dish.portion = day.lunchBase;
  if(dish.slot === 'd') dish.portionMl = day.dinnerBase;
});
const DISH_BY_ID = Object.fromEntries(DISHES.map(x => [x.id, x]));
// Какое блюдо стоит в программе по умолчанию в каждый из 7 дней.
const PROGRAM_DAYS = {
  1:{b:'b_cheese', l:'l_meat', d:'d_caviar'},
  2:{b:'b_tongue', l:'l_fish', d:'d_olivier'},
  3:{b:'b_cheese', l:'l_meat', d:'d_avocado'},
  4:{b:'b_tongue', l:'l_fish', d:'d_olivier'},
  5:{b:'b_eggs', l:'l_meat', d:'d_codliver'},
  6:{b:'b_tongue', l:'l_fish', d:'d_olivier'},
  7:{f:'f_fast'},
};
// У кормящей мамы разгрузочного дня нет — на 7-й день обычное меню.
const BF_DAY7 = {b:'b_oat', l:'l_turkey', d:'d_greek'};
const SNACK_ROTATION = ['s_yogurt','s_nuts','s_apple_cheese','s_kefir_banana','s_hummus','s_banana_seeds','s_yogurt'];
// Нужны каждый день при любом меню — остаются в «Не хватает продуктов» как раньше.
// keyword может быть массивом вариантов ("огур" ловил и «йогурт», поэтому основы огурца).
const DAILY_NEEDS = [
  {name:'Свежие фрукты для сока (яблоко, груша)', keyword:'яблок', forText:'Ужин · ежедневно'},
  {name:'Разнообразные свежие овощи (огурцы, капуста, морковь)', keyword:['огурц','огурец','огурч'], forText:'Обед/ужин · ежедневно'},
];

// Подсказки для режима «Кормящая мама» — показываются вместо части общих советов.
const BF_TIPS = [
  {text:'Выпивайте стакан воды каждый раз, когда садитесь кормить, — так проще набрать около 3 л жидкости за день.', source:'human'},
  {text:'Худеть при грудном вскармливании лучше медленно, до 0,5 кг в неделю: резкий дефицит калорий может уменьшить количество молока.', source:'human'},
  {text:'Рыбу с низким содержанием ртути (лосось, сельдь, треска, минтай) стоит есть 2–3 раза в неделю — омега-3 переходит в молоко и нужна для развития мозга малыша.', source:'human'},
  {text:'Кофе можно, но не больше 2–3 чашек в день. Лучше пить его сразу после кормления, а не перед ним.', source:'human'},
  {text:'Исключать молочное, яйца или другие продукты «на всякий случай» не нужно — только если у малыша есть признаки аллергии и это посоветовал педиатр.', source:'human'},
  {text:'Новые продукты пробуйте по одному и пару дней наблюдайте за малышом — так легче понять, что ему не подходит.', source:'ai'},
  {text:'Держите под рукой перекус, который можно съесть одной рукой: банан, йогурт, орехи. С малышом на руках это спасает от долгих голодных перерывов.', source:'ai'},
];

// История замеров текущего открытого члена семьи (шея/грудь/живот/бёдра/вес) —
// заполняется в openFamilyMember() из family_measurements при открытии профиля.
// Свои исключения (то, чего нет среди 5 категорий) — слова, которые ищутся в названии, описании и составе блюда.
// Хранятся в meal_choices._exclude: эта колонка уже есть в базе, отдельная миграция не нужна.
const EXCLUSION_PRESETS = [
  {word:'свинина', label:'🐖 Свинина', stems:['свинин','бекон','ветчин','сало ']},
  {word:'грибы', label:'🍄 Грибы', stems:['гриб','шампиньон']},
  {word:'мёд', label:'🍯 Мёд', stems:['мёд','мед,','мед ','медом','мёдом']},
  {word:'цитрусовые', label:'🍊 Цитрусовые', stems:['апельсин','лимон','мандарин','грейпфрут','цитрус']},
  {word:'томаты', label:'🍅 Томаты', stems:['томат','помидор','кетчуп']},
  {word:'бобовые', label:'🫘 Бобовые', stems:['фасол','горох','нут ','нута','чечевиц','боб']},
  {word:'лук', label:'🧅 Лук', stems:['лук ','лука','луком','лук,','лук.']},
  {word:'острое', label:'🌶️ Острое', stems:['остр','чили','халапеньо']},
];
function exclusionStems(word){
  const w = String(word||'').toLowerCase().trim();
  const preset = EXCLUSION_PRESETS.find(x => x.word === w);
  if(preset) return preset.stems;
  // грубая основа слова: «кинза» → «кинз», «баклажаны» → «баклажан»
  let stem = w.replace(/[^a-zа-яё0-9 -]/gi,'').trim();
  while(stem.length > 4 && /[аеёиоуыэюяйь]$/.test(stem)) stem = stem.slice(0,-1);
  return stem.length >= 3 ? [stem] : [];
}
function profileWords(profile){
  const v = profile && profile.meal_choices && profile.meal_choices._exclude;
  return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, 12) : [];
}
function dishText(dish){
  // Состав хранится как {name, qty}: берём название, иначе свои слова не находились в составе.
  const parts = [dish.title, dish.desc, ...(dish.items || []).map(i => (i && i.name) || i), ...(dish.need || []).map(n => n.n)];
  return (' ' + parts.filter(Boolean).join(' ') + ' ').toLowerCase();
}

// ---- чистые функции для сервера (в браузере у приложения свои обёртки с теми же формулами) ----
const SFDiet = (() => {
  const isBF = p => !!p && p.sex === 'female' && p.diet_mode === 'breastfeeding';
  const babyAge = p => { const v = p && p.baby_age_months; return v == null || v === '' || isNaN(Number(v)) ? null : Number(v); };
  const exclusions = p => Array.isArray(p && p.excluded_foods) ? p.excluded_foods.filter(x => x in EXCLUSION_LABELS) : [];
  const words = p => { const v = p && p.meal_choices && p.meal_choices._exclude; return Array.isArray(v) ? v.filter(x => typeof x === 'string' && x.trim()).slice(0, 12) : []; };
  function bmr(sex, w, h, age){ const base = 10*w + 6.25*h - 5*age; return sex === 'male' ? base + 5 : base - 161; }
  function kcal(p, w){
    const tdee = bmr(p.sex, w, Number(p.height_cm), Number(p.age)) * ({low:1.2, moderate:1.375, high:1.55}[p.activity_level] || 1.375);
    if(isBF(p)){
      const a = babyAge(p); const need = tdee + (a != null && a >= 6 ? 400 : 330);
      return p.goal !== 'lose' ? Math.round(need) : Math.max(Math.round(need - 300), 1800);
    }
    if(p.goal !== 'lose') return Math.round(tdee);
    const floor = Number(p.age) < 18 ? 1400 : (p.sex === 'male' ? 1500 : 1200);
    return Math.max(Math.round(tdee - 500), floor);
  }
  function blockReason(dish, p){
    const hit = (dish.tags || []).filter(t => exclusions(p).includes(t));
    if(hit.length) return 'Исключено: ' + hit.map(t => EXCLUSION_LABELS[t]).join(', ');
    const ws = words(p);
    if(ws.length){ const text = dishText(dish); const w = ws.find(x => exclusionStems(x).some(st => text.includes(st))); if(w) return 'Исключено: ' + w; }
    if(isBF(p) && dish.bf === 'avoid') return dish.bfNote || 'Не рекомендуется при грудном вскармливании';
    return null;
  }
  const allowed = (slot, p) => DISHES.filter(x => x.slot === slot && !blockReason(x, p));
  function slots(d, p){ const bf = isBF(p); if(d === 7 && !bf) return ['f']; return bf ? ['b','s','l','d'] : ['b','l','d']; }
  function defaultId(d, slot, p){
    if(slot === 's') return SNACK_ROTATION[(d-1) % SNACK_ROTATION.length];
    if(d === 7 && isBF(p)) return BF_DAY7[slot];
    return PROGRAM_DAYS[d][slot];
  }
  function resolve(d, slot, p, choices){
    const defId = defaultId(d, slot, p);
    const chosen = ((choices || {})[d] || {})[slot];
    const dish = DISH_BY_ID[chosen] || DISH_BY_ID[defId];
    if(!blockReason(dish, p)) return dish;
    const alts = allowed(slot, p);
    return alts.length ? alts[(d-1) % alts.length] : dish;
  }
  function week(p){
    const choices = p && p.meal_choices && typeof p.meal_choices === 'object' ? p.meal_choices : {};
    const out = [];
    for(let d = 1; d <= 7; d++) out.push({d, slots: slots(d, p).map(slot => ({slot, dish: resolve(d, slot, p, choices)}))});
    return out;
  }
  const norm = s => String(s || '').toLowerCase().replace(/ё/g, 'е');
  function missing(p, inventory){
    const byKey = new Map();
    week(p).forEach(({slots}) => slots.forEach(({dish}) => (dish.need || []).forEach(n => { if(!byKey.has(n.k)) byKey.set(n.k, {name:n.n, keyword:n.k}); })));
    const all = [...byKey.values()].concat(DAILY_NEEDS);
    // keyword бывает списком вариантов (огурц/огурец/огурч): сверяем каждый, как в приложении.
    return all.filter(x => ![].concat(x.keyword).some(k => inventory.some(name => norm(name).includes(norm(k)))));
  }
  // Что из блюд можно приготовить из того, что есть дома (как «Можно приготовить» в приложении).
  function cookable(inventory, p){
    const groupsOf = dish => [...(dish.need || []).map(x => ({keys:[x.k], label:x.n})),
      ...(dish.uses || []).map(k => ({keys: Array.isArray(k) ? k : [k], label: Array.isArray(k) ? k[0] : k}))];
    const seen = new Set();
    return DISHES.filter(d => d.slot !== 'f' && d.title && !(p && blockReason(d, p))).map(dish => {
      const groups = groupsOf(dish); const have = []; const lack = [];
      groups.forEach(g => { const n = inventory.find(name => g.keys.some(k => norm(name).includes(norm(k))));
        if(n){ if(!have.includes(n)) have.push(n); } else lack.push(g.label); });
      return {dish, have, lack, score: groups.length ? (groups.length - lack.length) / groups.length : 0};
    }).filter(x => x.have.length && x.score >= 0.5 && !seen.has(x.dish.title) && seen.add(x.dish.title))
      .sort((a, b) => b.score - a.score || a.lack.length - b.lack.length);
  }
  function portion(dish, ratio){
    return dish.portion ? Math.round(dish.portion*ratio) + ' г белка' : dish.portionMl ? Math.round(dish.portionMl*ratio) + ' мл салата' : '';
  }
  return {isBF, babyAge, kcal, blockReason, week, missing, cookable, portion, SLOT_META, EXCLUSION_LABELS};
})();
if(typeof module === 'object' && module.exports) module.exports = SFDiet;

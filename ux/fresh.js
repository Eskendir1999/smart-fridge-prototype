/* Smart Fridge · движение и фото блюд для нового вида (ux/fresh.css).
 * Только оформление: данные не пишет, RPC не вызывает, ID и обработчики index.html не трогает.
 * При «Уменьшении движения» анимации не включаются, фото и полоска показываются сразу. */
(function(){
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion(){ root.classList.toggle('fresh-motion', !reduce.matches); }
  syncMotion();
  if(reduce.addEventListener) reduce.addEventListener('change', syncMotion);

  // Фото с открытой лицензией (Wikimedia Commons). Авторы и лицензии: PHOTO-CREDITS.md и support.html.
  const C = 'https://upload.wikimedia.org/wikipedia/commons/';
  const PHOTOS = [
    {test:/греческ/i, alt:'Греческий салат', file:'7/7a/Greek_Salad_from_Thessaloniki.jpg'},
    {test:/шакшук/i, alt:'Шакшука в сковороде', file:'f/f0/Shakshuka_%28Unsplash%29.jpg'},
    {test:/тост с авокадо/i, alt:'Тост с авокадо и яйцом', file:'b/bd/Avocado_toast_with_eggs_%2828508171495%29.jpg'}
  ];
  function photoFor(title){
    const t = String(title || '');
    return PHOTOS.find(p => p.test.test(t)) || null;
  }
  function photoImg(p){
    const img = document.createElement('img');
    const name = p.file.split('/').pop();
    img.src = C + 'thumb/' + p.file + '/960px-' + name;
    img.alt = p.alt; img.loading = 'lazy'; img.decoding = 'async'; img.className = 'fresh-photo';
    img.referrerPolicy = 'no-referrer';
    let tried = false;
    img.addEventListener('error', () => {
      if(!tried){ tried = true; img.src = C + p.file; return; }
      img.remove(); // остаётся прежняя картинка-эмодзи
    });
    return img;
  }
  // Карточка без своего фото (эмодзи на цветном фоне) получает фото блюда, если оно есть.
  function applyPhotos(scope){
    (scope || document).querySelectorAll('.recipe-card, .suggest-card, .meal-card').forEach(card => {
      if(card.dataset.freshPhoto) return;
      const title = card.querySelector('.t')?.textContent;
      const p = photoFor(title);
      card.dataset.freshPhoto = '1';
      if(!p) return;
      const box = card.querySelector('.recipe-img, .suggest-photo, .meal-card-head .ic');
      if(!box || box.querySelector('img')) return;
      box.textContent = '';
      box.classList.add('has-photo');
      box.appendChild(photoImg(p));
    });
  }

  // Полоска «сохранено» под сводкой: ширина = доля продуктов, использованных до срока.
  function syncMeter(){
    const card = document.getElementById('summary-loaded');
    const pctEl = document.getElementById('sum-saved-pct');
    if(!card || !pctEl) return;
    let meter = card.querySelector('.fresh-meter');
    if(!meter){
      meter = document.createElement('div');
      meter.className = 'fresh-meter';
      meter.setAttribute('aria-hidden', 'true');
      meter.innerHTML = '<i></i>';
      card.appendChild(meter);
    }
    const pct = Math.max(0, Math.min(100, parseInt(pctEl.textContent, 10) || 0));
    requestAnimationFrame(() => meter.style.setProperty('--fresh-pct', pct + '%'));
  }

  // Большая цифра на главной считает до значения один раз, когда данные пришли.
  function countUp(el){
    const target = parseInt(el.textContent, 10);
    if(!(target > 0) || reduce.matches || el.dataset.freshCounted) return;
    el.dataset.freshCounted = '1';
    const start = performance.now(), dur = 700;
    function step(now){
      const k = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - k, 3);
      el.textContent = String(Math.round(target * e));
      if(k < 1) requestAnimationFrame(step); else el.textContent = String(target);
    }
    el.textContent = '0';
    requestAnimationFrame(step);
  }

  // Появление экрана в ответ на переход: карточки поднимаются по очереди, ряды выезжают сбоку.
  const ENTER = '.summary-card, .section-head, .stock-search, .segmented, .product-row, .meal-card, .save-banner, .detail-block, .hero-photo, .cart-add, .info-tile';
  const SLIDE = '.hscroll > *, .chip-row > *, .suggest-row > *';
  function animateScreen(screen){
    if(reduce.matches || !screen) return;
    let i = 0;
    screen.querySelectorAll(ENTER).forEach(el => { if(i < 14) tag(el, 'fresh-enter', i++); });
    let j = 0;
    screen.querySelectorAll(SLIDE).forEach(el => { if(j < 8) tag(el, 'fresh-slide', j++); });
  }
  function tag(el, cls, i){
    if(el.closest('[hidden]') || el.offsetParent === null) return;
    el.classList.remove('fresh-enter', 'fresh-slide');
    void el.offsetWidth;
    el.style.setProperty('--i', i);
    el.classList.add(cls);
    el.addEventListener('animationend', () => el.classList.remove(cls), {once:true});
  }

  function init(){
    const sheetTitle = document.querySelector('#add-sheet h3');
    if(sheetTitle) sheetTitle.textContent = 'Что добавить?';
    applyPhotos();
    syncMeter();

    const sum = document.getElementById('sum-total');
    if(sum){
      const summary = document.getElementById('summary-loaded');
      const once = new MutationObserver(() => {
        if(summary && summary.style.display !== 'none'){ countUp(sum); once.disconnect(); }
      });
      once.observe(summary || sum, {attributes:true, attributeFilter:['style']});
    }
    const pct = document.getElementById('sum-saved-pct');
    if(pct) new MutationObserver(syncMeter).observe(pct, {childList:true, characterData:true, subtree:true});

    let queued = false;
    const main = document.querySelector('.main-col') || document.body;
    new MutationObserver(() => {
      if(queued) return; queued = true;
      requestAnimationFrame(() => { queued = false; applyPhotos(main); });
    }).observe(main, {childList:true, subtree:true});

    document.querySelectorAll('.main-col > .screen').forEach(screen => {
      let was = screen.classList.contains('active');
      new MutationObserver(() => {
        const now = screen.classList.contains('active');
        if(now && !was) animateScreen(screen);
        was = now;
      }).observe(screen, {attributes:true, attributeFilter:['class']});
    });
    const home = document.getElementById('screen-home');
    if(home && home.classList.contains('active')) animateScreen(home);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  globalThis.sfFresh = {photoFor, applyPhotos, PHOTOS};
})();

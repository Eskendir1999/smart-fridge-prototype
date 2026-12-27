/* Smart Fridge · движение, значки и фото для нового вида (ux/fresh.css).
 * Только оформление: данные не пишет, RPC не вызывает, обработчики index.html не трогает.
 * При «Уменьшении движения» сдвигов нет: экраны только проявляются (это делает fresh.css). */
(function(){
  'use strict';
  const root = document.documentElement;
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  function syncMotion(){ root.classList.toggle('fresh-motion', !reduce.matches); }
  syncMotion();
  if(reduce.addEventListener) reduce.addEventListener('change', syncMotion);

  // Линейные значки одного набора для вкладок и бокового меню (вместо эмодзи).
  const P = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
  const ICONS = {
    home: `<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1z"/>`,
    fridge: `<rect x="6" y="3" width="12" height="18" rx="2.5"/><path d="M6 10h12M9 6.5v1.5M9 13v2.5"/>`,
    vision: `<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="13" r="3.5"/>`,
    diet: `<path d="M12 21c4.4 0 8-3.6 8-8H4c0 4.4 3.6 8 8 8z"/><path d="M8 13c0-3 1.8-5.5 4-6.5M16 13c0-2-1-3.8-2.5-4.8M12 6.5V3"/>`,
    recipes: `<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H18v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H18v-3M9 7.5h5"/>`,
    cart: `<path d="M3.5 4h2l2.2 10.2a1.5 1.5 0 0 0 1.5 1.2h7.6a1.5 1.5 0 0 0 1.5-1.1L20 8H6.6"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="16.5" cy="19.5" r="1.3"/>`,
    profile: `<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.3-3.6 4.2-5.5 7.5-5.5s6.2 1.9 7.5 5.5"/>`
  };
  function svg(name){ return `<svg viewBox="0 0 24 24" ${P} aria-hidden="true" focusable="false">${ICONS[name]}</svg>`; }
  function applyIcons(){
    document.querySelectorAll('.nav-item[data-nav] .ic, .side-item[data-nav] > span:first-child').forEach(box => {
      const name = box.closest('[data-nav]').dataset.nav;
      if(!ICONS[name] || box.querySelector('svg')) return;
      [...box.childNodes].forEach(n => { if(n.nodeType === 3) n.remove(); }); // эмодзи уходит, значок покупок остаётся
      box.insertAdjacentHTML('afterbegin', svg(name));
      box.setAttribute('aria-hidden', 'true');
    });
  }

  // Фото блюда для карточки, у которой своего фото нет (например, приём пищи в диете):
  // берём из рецепта с тем же названием. Фото и авторы — в recipes/data.js и PHOTO-CREDITS.md.
  function photoFor(title){
    const t = String(title || '').trim().toLowerCase();
    const list = typeof RECIPES !== 'undefined' ? RECIPES : (globalThis.RECIPES || []);
    if(!t) return null;
    const r = list.find(x => x.photo && x.title.toLowerCase() === t);
    return r ? {src:r.photo, alt:r.title} : null;
  }
  function applyPhotos(scope){
    (scope || document).querySelectorAll('.meal-card').forEach(card => {
      if(card.dataset.freshPhoto) return;
      card.dataset.freshPhoto = '1';
      const p = photoFor(card.querySelector('.t')?.textContent);
      const box = card.querySelector('.meal-card-head .ic');
      if(!p || !box || box.querySelector('img')) return;
      const img = document.createElement('img');
      img.src = p.src; img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.className = 'fresh-photo';
      img.addEventListener('error', () => { img.remove(); box.classList.remove('has-photo'); box.textContent = box.dataset.emoji || ''; });
      box.dataset.emoji = box.textContent;
      box.textContent = '';
      box.classList.add('has-photo');
      box.appendChild(img);
    });
  }

  // «Докупить по плану»: три строки сразу, остальные по кнопке.
  const LOW_VISIBLE = 3;
  function collapseLowStock(){
    const row = document.getElementById('low-stock-row');
    if(!row) return;
    const chips = [...row.querySelectorAll('.chip')];
    let more = row.querySelector('.low-stock-more');
    const open = row.dataset.open === '1';
    chips.forEach((c, i) => { c.hidden = !open && i >= LOW_VISIBLE; });
    const rest = chips.length - LOW_VISIBLE;
    if(rest <= 0 || open){ if(more) more.remove(); return; }
    if(!more){
      more = document.createElement('button');
      more.type = 'button'; more.className = 'low-stock-more';
      more.addEventListener('click', () => { row.dataset.open = '1'; collapseLowStock(); });
      row.appendChild(more);
    }
    more.textContent = 'Ещё ' + rest;
  }

  // Пока идёт поиск по продуктам, ряд рецептов над списком скрыт.
  function syncSearching(){
    const input = document.getElementById('stock-search');
    const screen = document.getElementById('screen-fridge');
    if(input && screen) screen.classList.toggle('searching', input.value.trim() !== '');
  }

  // Полоска «съедено вовремя» под сводкой: ширина = доля продуктов, использованных до срока.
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

  // Появление экрана в ответ на переход: блоки поднимаются по очереди, ряды выезжают сбоку.
  const ENTER = '.summary-card, .section-head, .stock-search, .segmented, .product-row, .meal-card, .save-banner, .detail-block, .hero-photo, .cart-add, .info-tile, #low-stock-row';
  const SLIDE = '.hscroll > *, .suggest-row > *';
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

  // Состояния для VoiceOver: открытая вкладка, нижние меню как диалоги, значки в меню не читаются.
  function syncCurrent(){
    document.querySelectorAll('.nav-item, .side-item').forEach(b => {
      if(b.classList.contains('active')) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    const badge = document.getElementById('cart-badge');
    const tab = document.querySelector('.nav-item[data-nav="cart"]');
    if(tab) tab.setAttribute('aria-label', badge && badge.style.display !== 'none' && badge.textContent.trim() ? 'Покупки, позиций: ' + badge.textContent.trim() : 'Покупки');
  }
  function labelSheets(){
    document.querySelectorAll('.sheet').forEach((sheet, i) => {
      const h = sheet.querySelector('h3');
      sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true');
      if(h){ h.id = h.id || 'sheet-title-' + i; sheet.setAttribute('aria-labelledby', h.id); }
      sheet.querySelectorAll('.sheet-option .ic').forEach(ic => ic.setAttribute('aria-hidden', 'true'));
    });
  }

  // Верхняя стеклянная полоса как в iOS: появляется при прокрутке, с коротким названием экрана.
  let navbar = null;
  function screenTitle(screen){
    if(!screen) return '';
    if(screen.id === 'screen-home') return 'Сегодня';
    if(screen.id === 'screen-product') return document.getElementById('product-name')?.textContent || '';
    return screen.querySelector('.topbar h1, h1')?.textContent?.trim() || '';
  }
  function syncNavbar(e){
    if(!navbar) return;
    const screen = document.querySelector('.main-col > .screen.active');
    const t = e && e.target && e.target.nodeType === 1 && e.target !== document.documentElement ? e.target : null;
    const y = Math.max(window.scrollY || 0, document.querySelector('.main-col')?.scrollTop || 0, screen?.scrollTop || 0, t?.scrollTop || 0);
    const title = screenTitle(screen);
    if(navbar.textContent !== title) navbar.textContent = title;
    root.classList.toggle('sf-scrolled', y > 56 && !!title);
  }
  function glassBack(){
    document.querySelectorAll('.back-btn').forEach(b => {
      b.classList.add('sf-glass-btn');
      if(!b.hasAttribute('aria-label')) b.setAttribute('aria-label', 'Назад');
    });
  }

  function init(){
    navbar = document.createElement('div');
    navbar.className = 'sf-navbar'; navbar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(navbar);
    document.addEventListener('scroll', syncNavbar, {capture:true, passive:true});
    glassBack();
    const sheetTitle = document.querySelector('#add-sheet h3');
    if(sheetTitle) sheetTitle.textContent = 'Что добавить?';
    labelSheets();
    syncCurrent();
    document.querySelectorAll('.nav-item, .side-item').forEach(b => new MutationObserver(syncCurrent).observe(b, {attributes:true, attributeFilter:['class']}));
    const badge = document.getElementById('cart-badge');
    if(badge) new MutationObserver(syncCurrent).observe(badge, {attributes:true, childList:true, characterData:true, subtree:true});
    applyIcons();
    applyPhotos();
    syncMeter();
    collapseLowStock();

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
    const low = document.getElementById('low-stock-row');
    if(low) new MutationObserver(m => { if(m.some(x => [...x.addedNodes].some(n => n.classList && n.classList.contains('chip')))){ delete low.dataset.open; collapseLowStock(); } }).observe(low, {childList:true});
    const search = document.getElementById('stock-search');
    if(search){ search.addEventListener('input', syncSearching); search.addEventListener('search', syncSearching); }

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
        if(now && !was){ animateScreen(screen); root.classList.remove('sf-scrolled'); requestAnimationFrame(syncNavbar); }
        was = now;
      }).observe(screen, {attributes:true, attributeFilter:['class']});
    });
    const home = document.getElementById('screen-home');
    if(home && home.classList.contains('active')) animateScreen(home);
  }

  if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  globalThis.sfFresh = {photoFor, applyPhotos, applyIcons, collapseLowStock, ICONS};
})();

/* Smart Fridge · device layouts (iPhone, iPhone Duo, iPad 13").
 * Presentation-only layer, same contract as ux/core-flow.js: it never writes data,
 * never calls RPCs and keeps every existing ID, listener and data array untouched.
 *
 *  phone  – bottom tabs, FAB, bottom sheets, sticky search (CSS only)
 *  fold   – navigation rail + list/detail for products (iPhone Duo unfolded)
 *  tablet – sidebar + list/detail + shopping-list inspector in landscape + keyboard shortcuts (iPad 13")
 */
(function(){
  'use strict';
  const root=document.documentElement;
  const mq={
    landscapePhone:window.matchMedia('(min-width:600px) and (max-height:499px)'),
    fold:window.matchMedia('(min-width:600px) and (max-width:1023px) and (min-height:500px)'),
    tablet:window.matchMedia('(min-width:1024px) and (min-height:500px)'),
    wide:window.matchMedia('(min-width:1280px)')
  };
  function device(){
    if(mq.tablet.matches)return 'tablet';
    if(mq.fold.matches)return 'fold';
    if(mq.landscapePhone.matches)return 'phone-landscape';
    return 'phone';
  }
  function activeScreen(){
    const s=document.querySelector('.main-col > .screen.active');
    return s?s.id.replace(/^screen-/,''):'';
  }
  function navButton(name){return document.querySelector('.sidebar .side-item[data-nav="'+name+'"]');}

  function update(){
    const d=device();
    root.dataset.sfDevice=d;
    const screen=activeScreen();
    const roomy=d==='fold'||d==='tablet';
    const split=roomy && (screen==='product'||screen==='edit');
    const cartNav=navButton('cart');
    const cartAvailable=!!document.getElementById('screen-cart') && !!cartNav && cartNav.style.display!=='none';
    const inspector=d==='tablet' && mq.wide.matches && cartAvailable && (screen==='home'||screen==='fridge');
    root.toggleAttribute('data-sf-split',split);
    root.toggleAttribute('data-sf-inspector',inspector);
    if(!split)document.querySelectorAll('#fridge-list .product-row[aria-current]').forEach(r=>r.removeAttribute('aria-current'));
  }

  function mirrorCartBadge(){
    const badge=document.getElementById('cart-badge');
    const nav=navButton('cart');
    if(!badge||!nav)return;
    const n=badge.textContent.trim();
    if(badge.style.display!=='none' && n && n!=='0'){
      nav.dataset.sfBadge=n;
      nav.setAttribute('aria-label',nav.textContent.trim()+', '+n);
    }else{
      delete nav.dataset.sfBadge;
      nav.removeAttribute('aria-label');
    }
  }

  function isTyping(target){
    return !!target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
  }
  function openSearch(){
    navButton('fridge')?.click();
    const input=document.getElementById('sf-stock-search');
    if(input){input.focus();input.select();}
  }
  function openAddProduct(){
    const fab=document.getElementById('fab');
    if(!fab)return;
    if(getComputedStyle(fab).display==='none')navButton('fridge')?.click();
    if(getComputedStyle(fab).display!=='none')fab.click();
  }
  function onKey(event){
    // Escape closes an open sheet on every device with a keyboard.
    if(event.key==='Escape' && document.querySelector('.sheet.open') && typeof closeSheet==='function'){
      closeSheet();
      return;
    }
    if(root.dataset.sfDevice!=='tablet' || event.altKey)return;
    const mod=event.metaKey||event.ctrlKey;
    if(mod && /^[1-9]$/.test(event.key)){
      const items=Array.from(document.querySelectorAll('.sidebar .side-item[data-nav]'))
        .filter(b=>!b.disabled && b.style.display!=='none');
      const target=items[Number(event.key)-1];
      if(target){event.preventDefault();target.click();}
      return;
    }
    if(mod && event.key.toLowerCase()==='k'){event.preventDefault();openSearch();return;}
    if(mod||isTyping(event.target)||document.querySelector('.sheet.open'))return;
    if(event.key==='/'){event.preventDefault();openSearch();}
    else if(event.key.toLowerCase()==='n'||event.key.toLowerCase()==='т'){event.preventDefault();openAddProduct();}
  }

  function init(){
    if(root.dataset.sfDeviceMounted==='yes')return;
    const main=document.querySelector('.main-col');
    if(!main)return;
    root.dataset.sfDeviceMounted='yes';

    const sidebar=document.querySelector('.sidebar');
    if(sidebar && !sidebar.querySelector('.sf-shortcuts')){
      const help=document.createElement('div');
      help.className='sf-shortcuts';
      help.setAttribute('aria-label','Сочетания клавиш');
      help.innerHTML='<b>Клавиатура</b><br><kbd>⌘1</kbd>–<kbd>⌘6</kbd> разделы<br><kbd>⌘K</kbd> или <kbd>/</kbd> поиск<br><kbd>N</kbd> добавить продукт<br><kbd>Esc</kbd> закрыть окно';
      sidebar.appendChild(help);
    }

    // List/detail: remember which product row is open so the list can highlight it.
    const list=document.getElementById('fridge-list');
    list?.addEventListener('click',event=>{
      const row=event.target.closest('.product-row[data-list]');
      if(!row)return;
      list.querySelectorAll('.product-row[aria-current]').forEach(r=>r.removeAttribute('aria-current'));
      row.setAttribute('aria-current','true');
    });
    // In list/detail the product's "Back" closes the detail pane instead of walking history.
    document.addEventListener('click',event=>{
      if(!root.hasAttribute('data-sf-split'))return;
      const back=event.target.closest('#screen-product [data-back]');
      if(!back)return;
      event.preventDefault();
      event.stopPropagation();
      navButton('fridge')?.click();
    },true);

    new MutationObserver(update).observe(main,{subtree:true,attributes:true,attributeFilter:['class']});
    const badge=document.getElementById('cart-badge');
    if(badge)new MutationObserver(mirrorCartBadge).observe(badge,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['style']});
    Object.values(mq).forEach(m=>m.addEventListener('change',update));
    document.addEventListener('keydown',onKey);
    update();
    mirrorCartBadge();
  }
  // Mark the device class as early as possible so CSS hooks are ready before first paint.
  root.dataset.sfDevice=device();
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

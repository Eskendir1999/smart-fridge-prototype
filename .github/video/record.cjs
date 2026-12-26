// Temporary: records the new look on fixture data (no real database) for the owner's review.
const {chromium}=require('playwright');const http=require('node:http');const fs=require('node:fs');const path=require('node:path');
const {createStockDb,user,household}=require('../../tests/helpers/stock-db.cjs');
const root=path.join(__dirname,'..','..');const out=process.env.OUT||path.join(root,'video-out');fs.mkdirSync(out,{recursive:true});
const day=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));const log=(...a)=>console.log(new Date().toISOString().slice(11,19),...a);
(async()=>{
  const f=await createStockDb();
  const items=[['Молоко 2,5%','🥛',1,'л',2],['Йогурт греческий','🥣',400,'г',1],['Куриное филе','🍗',600,'г',3],['Яйца','🥚',10,'шт',9],['Помидоры','🍅',500,'г',4],['Огурцы','🥒',400,'г',5],['Сыр твёрдый','🧀',250,'г',14],['Авокадо','🥑',2,'шт',2],['Лосось','🐟',350,'г',2],['Мёд жидкий','🍯',300,'г',90]];
  for(const [name,emoji,qty,unit,d] of items){const {randomUUID}=require('node:crypto');await f.rpc('add_item',{name,emoji,qty_num:qty,unit,compartment:'fridge',location:'Средняя полка',expires_on:day(d),expiry_estimated:false},{id:randomUUID()});}
  await f.cart();
  const stub=`window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:{user:{id:'${user}',email:'fixture@example.test'}}}}),getUser:async()=>({data:{user:{id:'${user}',email:'fixture@example.test'}}}),onAuthStateChange:()=>{}},rpc:async()=>({data:null,error:null}),from(table){let single=false;const chain={select(){return this},eq(){return this},order(){return this},limit(){return this},maybeSingle(){single=true;return this},single(){single=true;return this},then(ok,bad){return fetch('/fixture/read?table='+table).then(r=>r.json()).then(rows=>({data:single?(rows[0]||null):rows,error:null,count:rows.length})).then(ok,bad)}};return chain}})};`;
  const server=http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');
    if(url.pathname==='/fixture/read'){const table=url.searchParams.get('table');let rows=table==='household_members'?[{household_id:household,user_id:user}]:table==='households'?[{invite_code:'FIRST1'}]:[];
      if(['fridge_items','cart_items','food_stats','food_events'].includes(table))rows=(await f.db.query('select * from public.'+table)).rows.map(r=>r.expires_on?{...r,expires_on:new Date(r.expires_on).toISOString().slice(0,10)}:r);
      res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(rows));}
    const file=url.pathname==='/'?'dist/index.html':'dist'+url.pathname;const abs=path.join(root,file);
    if(!fs.existsSync(abs)){res.statusCode=404;return res.end();}
    res.setHeader('Content-Type',file.endsWith('html')?'text/html':file.endsWith('js')?'application/javascript':file.endsWith('css')?'text/css':file.endsWith('json')?'application/json':'image/png');res.end(fs.readFileSync(abs));
  }catch(e){res.statusCode=500;res.end(e.message);}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  async function session(name,vp,opts,run){log('session',name);
    const context=await browser.newContext({viewport:vp,deviceScaleFactor:2,hasTouch:vp.width<900,reducedMotion:opts.reduced?'reduce':'no-preference',serviceWorkers:'block',recordVideo:opts.video?{dir:path.join(out,name),size:vp}:undefined,locale:'ru-RU'});
    await context.route('**/*',async route=>{const r=route.request(),u=r.url();
      if(u.startsWith(base))return route.continue();
      if(u.includes('@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',body:stub});
      if(r.resourceType()==='image'||r.resourceType()==='font'||r.resourceType()==='stylesheet')return route.continue();
      return route.fulfill({contentType:'application/javascript',body:''});});
    const page=await context.newPage();page.on('pageerror',e=>console.log('PAGEERROR',name,e.message));
    await page.addInitScript(uid=>localStorage.setItem('sf_onboarding_seen_'+uid,'1'),user);
    log('goto');await page.goto(base,{waitUntil:'domcontentloaded',timeout:20000});log('loaded');await page.waitForFunction(()=>typeof userDataLoaded!=='undefined'&&userDataLoaded);
    try{await run(page);}catch(e){log('step failed',name,e.message.split('\n')[0]);}await context.close();log('closed',name);
  }
  const nav=(page,n)=>page.evaluate(n=>{const b=[...document.querySelectorAll('[data-nav="'+n+'"]')].find(x=>x.offsetParent);b&&b.click();},n);
  const row=(page,t)=>page.locator('#fridge-list .product-row[data-list]',{hasText:t}).first();
  await session('phone',{width:402,height:874},{video:true},async page=>{
    await sleep(3200);await page.screenshot({path:path.join(out,'phone-home.png')});
    for(let i=0;i<6;i++){await page.mouse.wheel(0,150);await sleep(260);} await sleep(1200);await page.screenshot({path:path.join(out,'phone-home-meals.png')});
    await page.mouse.wheel(0,-3000);await sleep(500);
    await nav(page,'fridge');await sleep(1800);await page.screenshot({path:path.join(out,'phone-products.png')});
    await page.click('#stock-search');await page.keyboard.type('мол',{delay:180});await sleep(1300);await page.screenshot({path:path.join(out,'phone-search.png')});
    await page.fill('#stock-search','');await page.dispatchEvent('#stock-search','input');await sleep(700);
    await row(page,'Молоко').click();await sleep(1800);
    await page.fill('#use-product-qty','0,5');await sleep(1000);await page.screenshot({path:path.join(out,'phone-product.png')});
    await page.click('#screen-product [data-back]');await sleep(800);
    await nav(page,'cart');await sleep(1300);await page.click('#cart-add-name');await page.keyboard.type('Хлеб',{delay:160});await sleep(1000);await page.screenshot({path:path.join(out,'phone-cart.png')});
    await nav(page,'home');await sleep(1200);
    await page.click('#fab');await sleep(1500);await page.screenshot({path:path.join(out,'phone-add-sheet.png')});
    await page.click('#sheet-cancel');await sleep(900);
    await nav(page,'recipes');await sleep(2600);await page.screenshot({path:path.join(out,'phone-recipes.png')});
    for(let i=0;i<5;i++){await page.mouse.wheel(0,220);await sleep(300);} await sleep(1500);await page.screenshot({path:path.join(out,'phone-recipes-2.png')});
    await nav(page,'home');await sleep(1500);
  });
  await session('ipad',{width:1194,height:834},{video:true},async page=>{
    await sleep(3000);await page.screenshot({path:path.join(out,'ipad-home.png')});
    await nav(page,'fridge');await sleep(1200);
    await row(page,'Куриное').click();await sleep(1800);await page.screenshot({path:path.join(out,'ipad-product.png')});
    await nav(page,'recipes');await sleep(2500);await page.screenshot({path:path.join(out,'ipad-recipes.png')});
    await nav(page,'home');await sleep(1600);
  });
  await session('reduced',{width:402,height:874},{reduced:true},async page=>{
    await sleep(1500);await page.screenshot({path:path.join(out,'phone-reduced-motion.png')});
    const anim=await page.evaluate(()=>document.getAnimations().filter(a=>a.playState==='running').length);
    fs.writeFileSync(path.join(out,'reduced-motion.txt'),'running animations with reduced motion: '+anim+'\nmotion class: '+await page.evaluate(()=>document.documentElement.classList.contains('fresh-motion'))+'\n');
  });
  await browser.close();log('done');process.exit(0);
})().catch(e=>{console.error(e);process.exit(1);});

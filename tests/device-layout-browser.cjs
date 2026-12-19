// Device layouts on the real app: iPhone, iPhone Duo (folded/unfolded), iPad 13" (portrait/landscape).
// Same isolated fixture as stock-browser.cjs: PGlite database, stubbed Supabase, no network.
// Run: npm run build && npm run test:device-browser (uses an installed Chrome or CHROME_PATH).
const {chromium}=require('playwright');const http=require('node:http');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const {createStockDb,user,household}=require('./helpers/stock-db.cjs');
// iPhone Duo points are derived from Apple's specs (inner 1878×2670 px, outer 1398×2034 px) at @3x.
const devices=[
  {name:'iphone',width:402,height:874,expect:'phone'},
  {name:'iphone-landscape',width:874,height:402,expect:'phone-landscape'},
  {name:'iphone-duo-folded',width:466,height:678,expect:'phone'},
  {name:'iphone-duo-open',width:626,height:890,expect:'fold'},
  {name:'iphone-duo-open-landscape',width:890,height:626,expect:'fold'},
  {name:'ipad-13-portrait',width:1032,height:1376,expect:'tablet'},
  {name:'ipad-13-landscape',width:1376,height:1032,expect:'tablet'}
];
(async()=>{
  const f=await createStockDb();await f.add();await f.cart();
  const errors=[];
  const stub=`window.supabase={createClient:()=>({
    auth:{getSession:async()=>({data:{session:{user:{id:'${user}',email:'fixture@example.test'}}}}),getUser:async()=>({data:{user:{id:'${user}',email:'fixture@example.test'}}}),onAuthStateChange:()=>{}},
    rpc:async()=>({data:null,error:null}),
    from(table){let single=false;const chain={select(){return this},eq(){return this},order(){return this},limit(){return this},maybeSingle(){single=true;return this},single(){single=true;return this},then(ok,bad){return fetch('/fixture/read?table='+table).then(r=>r.json()).then(rows=>({data:single?(rows[0]||null):rows,error:null,count:rows.length})).then(ok,bad)}};return chain}
  })};`;
  const server=http.createServer(async(req,res)=>{
    try{
      const url=new URL(req.url,'http://localhost');
      if(url.pathname==='/fixture/read'){
        const table=url.searchParams.get('table');
        let rows=table==='household_members'?[{household_id:household,user_id:user}]:table==='households'?[{invite_code:'FIRST1'}]:[];
        if(['fridge_items','cart_items','food_stats','food_events'].includes(table))rows=(await f.db.query('select * from public.'+table)).rows;
        res.setHeader('Content-Type','application/json');return res.end(JSON.stringify(rows));
      }
      const file=url.pathname==='/'?'dist/index.html':'dist'+url.pathname;
      if(!fs.existsSync(path.join(__dirname,'..',file))){res.statusCode=404;return res.end();}
      res.setHeader('Content-Type',file.endsWith('html')?'text/html':file.endsWith('js')?'application/javascript':file.endsWith('css')?'text/css':file.endsWith('json')?'application/json':'image/png');
      res.end(fs.readFileSync(path.join(__dirname,'..',file)));
    }catch(e){res.statusCode=500;res.end(e.message);}
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const port=server.address().port;
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH||undefined});
  const out=process.env.SF_EVIDENCE_DIR||'/tmp/sf-device-evidence';fs.mkdirSync(out,{recursive:true});
  const summary=[];
  try{
    for(const d of devices){
      const context=await browser.newContext({viewport:{width:d.width,height:d.height},hasTouch:d.expect!=='tablet',reducedMotion:'reduce',serviceWorkers:'block'});
      await context.route('**/*',async route=>{
        const url=route.request().url();if(url.startsWith('http://127.0.0.1:'))return route.continue();
        if(url.includes('@supabase/supabase-js'))return route.fulfill({contentType:'application/javascript',body:stub});
        return route.fulfill({contentType:'application/javascript',body:''});
      });
      const page=await context.newPage();page.on('pageerror',e=>errors.push(d.name+': '+e.message));
      await page.addInitScript(uid=>localStorage.setItem('sf_onboarding_seen_'+uid,'1'),user);
      await page.goto('http://127.0.0.1:'+port);
      await page.waitForFunction(()=>userDataLoaded&&document.getElementById('login-screen').style.display==='none');
      await page.waitForSelector('.sf-home-grid');
      const shown=sel=>page.evaluate(s=>{const n=document.querySelector(s);return !!n&&getComputedStyle(n).display!=='none'&&n.getBoundingClientRect().width>0},sel);
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.sfDevice),d.expect,d.name+' device class');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,d.name+' no horizontal overflow');
      const phone=d.expect==='phone';
      assert.equal(await shown('.bottom-nav'),phone,d.name+' bottom tabs only on phone');
      assert.equal(await shown('.sidebar'),!phone,d.name+' rail/sidebar off phone');
      if(!phone){
        const w=await page.evaluate(()=>document.querySelector('.sidebar').getBoundingClientRect().width);
        if(d.expect==='tablet')assert.ok(w>=200,d.name+' full sidebar');else assert.ok(w<=96,d.name+' compact rail '+w);
      }
      const inspector=d.name==='ipad-13-landscape';
      assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-sf-inspector')),inspector,d.name+' cart inspector');
      assert.equal(await shown('#screen-cart'),inspector,d.name+' cart beside home');
      await page.screenshot({path:path.join(out,d.name+'-home.png')});

      await page.evaluate(()=>{document.querySelector('[data-nav="fridge"]').click();});
      await page.locator('#fridge-list .product-row[data-list]').first().click();
      const split=d.expect==='fold'||d.expect==='tablet';
      assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-sf-split')),split,d.name+' list/detail');
      assert.equal(await shown('#screen-fridge'),split,d.name+' list beside detail');
      assert.ok(await shown('#screen-product'),d.name+' detail visible');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>window.innerWidth),false,d.name+' detail fits');
      await page.screenshot({path:path.join(out,d.name+'-product.png')});
      if(split){
        await page.click('#screen-product [data-back]');
        assert.equal(await page.evaluate(()=>document.documentElement.hasAttribute('data-sf-split')),false,d.name+' back closes the detail pane');
        assert.ok(await page.evaluate(()=>document.getElementById('screen-fridge').classList.contains('active')));
      }
      if(d.expect==='tablet'){
        await page.keyboard.press('Control+1');
        assert.ok(await page.evaluate(()=>document.getElementById('screen-home').classList.contains('active')),'⌘1 → home');
        await page.keyboard.press('Control+k');
        assert.equal(await page.evaluate(()=>document.activeElement?.id),'sf-stock-search','⌘K → search');
        await page.locator('#sf-stock-search').blur();
        await page.keyboard.press('n');
        await page.waitForFunction(()=>document.getElementById('add-sheet').classList.contains('open'));
        await page.keyboard.press('Escape');
        await page.waitForFunction(()=>!document.getElementById('add-sheet').classList.contains('open'));
        assert.ok(await shown('.sf-shortcuts'),'shortcut hints on iPad');
      }else{
        await page.keyboard.press('n');
        assert.equal(await page.evaluate(()=>document.getElementById('add-sheet').classList.contains('open')),false,d.name+' no single-key shortcuts off iPad');
      }
      summary.push({device:d.name,viewport:[d.width,d.height],layout:d.expect,split,inspector});
      console.log('PASS device: '+d.name+' ('+d.width+'×'+d.height+') → '+d.expect+(split?' + list/detail':'')+(inspector?' + cart inspector':''));
      await context.close();
    }
    assert.deepEqual(errors,[]);console.log('PASS device: no uncaught page errors');
    fs.writeFileSync(path.join(out,'device-summary.json'),JSON.stringify(summary,null,2));
  }finally{await browser.close();await new Promise(r=>server.close(r));await f.db.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

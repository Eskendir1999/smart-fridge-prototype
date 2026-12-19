const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const css=fs.readFileSync(path.join(root,'ux/device-layout.css'),'utf8');
const js=fs.readFileSync(path.join(root,'ux/device-layout.js'),'utf8');
const build=fs.readFileSync(path.join(root,'build.js'),'utf8');

test('device layer is wired after the core UX layer and copied by the build',()=>{
  assert.doesNotThrow(()=>new vm.Script(js,{filename:'ux/device-layout.js'}));
  assert.ok(html.indexOf('/ux/device-layout.css')>html.indexOf('/ux/core-flow.css'));
  assert.ok(html.indexOf('/ux/device-layout.js')>html.indexOf('/ux/core-flow.js'));
  assert.ok(build.includes("'ux', 'device-layout.css'"));
  assert.ok(build.includes("'ux', 'device-layout.js'"));
});
test('device layer is presentation only',()=>{
  assert.doesNotMatch(js,/\bstock_mutate\b|\brunStockOperation\s*\(|\bsaveStockItem\s*\(|\.rpc\s*\(|\bfetch\s*\(|localStorage|navigator\.userAgent/);
});
test('each device class has its own layout',()=>{
  assert.match(css,/@media \(max-width:599px\)/);                                         // iPhone
  assert.match(css,/@media \(min-width:600px\) and \(max-width:1023px\) and \(min-height:500px\)/); // iPhone Duo unfolded
  assert.match(css,/@media \(min-width:1024px\) and \(min-height:500px\)/);              // iPad 13"
  assert.match(css,/horizontal-viewport-segments:2/);                                    // hinge
  assert.match(css,/html\[data-sf-split\]/);
  assert.match(css,/html\[data-sf-inspector\]/);
});
test('split and inspector are limited to roomy screens; shortcuts only on tablet',()=>{
  assert.match(js,/const roomy=d==='fold'\|\|d==='tablet'/);
  assert.match(js,/const inspector=d==='tablet' && mq\.wide\.matches/);
  assert.match(js,/if\(root\.dataset\.sfDevice!=='tablet' \|\| event\.altKey\)return;/);
  assert.match(js,/typeof closeSheet==='function'/);
});

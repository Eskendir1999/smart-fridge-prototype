// Pulls pieces of index.html into a sandbox so interface logic can be checked without a browser.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const html = fs.readFileSync(path.join(__dirname, '../../index.html'), 'utf8');
function fn(name){
  const start = html.search(new RegExp('(?:async )?function ' + name + '\\('));
  assert.ok(start >= 0, 'function ' + name + ' not found in index.html');
  const tail = html.slice(start); const end = tail.indexOf('\n}');
  assert.ok(end >= 0, name);
  return tail.slice(0, end + 2);
}
// Text between a start marker and the first end marker after it, both included.
function between(startMarker, endMarker){
  const start = html.indexOf(startMarker);
  assert.ok(start >= 0, 'marker not found: ' + startMarker);
  const end = html.indexOf(endMarker, start);
  assert.ok(end >= 0, 'end marker not found after: ' + startMarker);
  return html.slice(start, end + endMarker.length);
}
function classList(){
  const set = new Set();
  return { add: c => set.add(c), remove: c => set.delete(c), contains: c => set.has(c), toggle: c => set.has(c) ? set.delete(c) : set.add(c) };
}
function nodes(){
  const map = new Map();
  return id => { if(!map.has(id)) map.set(id, { id, value: '', textContent: '', disabled: false, style: {}, dataset: {}, classList: classList(), onclick: null }); return map.get(id); };
}
module.exports = { html, fn, between, nodes, classList };

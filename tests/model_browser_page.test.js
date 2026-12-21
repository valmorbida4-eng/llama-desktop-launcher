'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const pg=require('../build/app/model_browser_page.js');

test('scripts do navegador são JavaScript válido',()=>{
  assert.doesNotThrow(()=>new Function(pg.COLLECT_SCRIPT(3)));
  assert.doesNotThrow(()=>new Function(pg.TARGET_SCRIPT(3,12)));
  assert.match(pg.TARGET_SCRIPT(3,12),/'g' \+ GEN/);assert.match(pg.TARGET_SCRIPT(3,12),/\)\(3,12\)$/);
  assert.match(pg.BAR_HTML(),/Parar/);assert.match(pg.BAR_HTML(),/O modelo está usando este navegador/);
});

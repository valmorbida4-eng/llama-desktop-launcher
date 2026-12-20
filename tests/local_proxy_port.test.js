'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const network=require('../build/app/network.js');
const {engineCatalog}=require('../build/app/engines.js');

test('o proxy local usa uma faixa fixa por motor, para a interface manter a origem (histórico do navegador)',()=>{
  const byId=Object.fromEntries(engineCatalog('win32').map(e=>[e.id,e]));
  const llama=network.localProxyRange(byId.llamacpp),strata=network.localProxyRange(byId.strata),vllm=network.localProxyRange(byId.vllm);
  assert.deepEqual(llama,[8300,8339]);
  assert.deepEqual(strata,[8340,8379]);
  assert.deepEqual(vllm,[8380,8419]);
  for(const [a,b] of [llama,strata,vllm]){assert.ok(a>8280||b<8080,'fora das faixas 8080–8280 já usadas');}
});

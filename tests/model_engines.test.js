'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const roles=require('../build/app/role_engines');

const a=path.resolve('engines','vulkan-a'),b=path.resolve('engines','vulkan-b'),c=path.resolve('engines','cuda');
const installed=[{dir:a},{dir:b}];

test('o motor salvo com o modelo vale enquanto estiver instalado', () => {
  const map={'m.gguf':b,'outro.gguf':c};
  assert.equal(roles.modelEngine(map,'m.gguf',installed),b,'duas builds do mesmo tipo: vale a salva');
  assert.equal(roles.modelEngine(map,'outro.gguf',installed),'','motor removido não é usado');
  assert.equal(roles.modelEngine(map,'sem-motor.gguf',installed),'');
  assert.equal(roles.modelEngine(undefined,'m.gguf',installed),'');
  assert.equal(roles.modelEngine({},'constructor',installed),'');
});

test('configuração inválida de motor por modelo é descartada', () => {
  assert.deepEqual(roles.normalizeModelEngines({'m.gguf':b,x:3,y:'',z:null}),{'m.gguf':b});
  for(const bad of [undefined,null,[],'x',4])assert.deepEqual(roles.normalizeModelEngines(bad),{});
});

test('download do mesmo tipo leva os modelos do motor antigo para o novo', () => {
  assert.deepEqual(roles.repointModelEngines({'m.gguf':a,'n.gguf':c},a,b),{'m.gguf':b,'n.gguf':c});
});

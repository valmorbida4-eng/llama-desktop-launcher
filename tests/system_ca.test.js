'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {trustSystem,explainTls}=require('../build/app/system_ca');
const api=(def,sys)=>{const calls=[];return {calls,getCACertificates:k=>k==='system'?sys:def,setDefaultCACertificates:c=>calls.push(c)};};
test('soma as autoridades do sistema sem perder as embutidas nem repetir',()=>{
  const a=api(['A','B'],['B','EMPRESA']);
  assert.equal(trustSystem(a),1);
  assert.deepEqual(a.calls,[['A','B','EMPRESA']]);
});
test('sem novidade no sistema, ou se a leitura falhar, mantém o padrão',()=>{
  const a=api(['A'],['A']);assert.equal(trustSystem(a),0);assert.equal(a.calls.length,0);
  assert.equal(trustSystem({getCACertificates(){throw Error('sem acesso');}}),0);
});
test('explica o certificado não confiável e não mexe nos outros erros',()=>{
  const e=explainTls(Object.assign(Error('self signed certificate in certificate chain'),{code:'SELF_SIGNED_CERT_IN_CHAIN'}),'api.github.com');
  assert.match(e.message,/api\.github\.com não é confiável.*antivírus/);assert.equal(e.code,'SELF_SIGNED_CERT_IN_CHAIN');
  const net=Object.assign(Error('x'),{code:'ENOTFOUND'});assert.equal(explainTls(net,'h'),net);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const net=require('node:net');
const http=require('node:http');
const fp=require('../build/app/filter_proxy.js');

const auth=p=>'Basic '+Buffer.from(p.user+':'+p.secret).toString('base64');
function rawRequest(port,text){
  return new Promise((resolve,reject)=>{
    const s=net.connect(port,'127.0.0.1',()=>s.write(text));
    let buf='';s.on('data',d=>{buf+=d;const m=/^HTTP\/1\.[01] (\d{3})/.exec(buf);if(m&&buf.includes('\r\n\r\n')){s.destroy();resolve(Number(m[1]));}});
    s.on('error',reject);s.on('close',()=>resolve(null));
  });
}
const connectStatus=(p,target,authHeader)=>rawRequest(p.port,'CONNECT '+target+' HTTP/1.1\r\nHost: '+target+'\r\n'+(authHeader?'Proxy-Authorization: '+authHeader+'\r\n':'')+'\r\n');
const fakeLookup=map=>(host,options,cb)=>{const ip=map[host];if(!ip)return cb(Object.assign(Error('Endereço fora da internet pública'),{code:'EPRIVATE'}));cb(null,ip,4);};

test('recusa sem senha, IP privado, localhost e nome que resolve para privado',async()=>{
  const p=await fp.createFilterProxy({lookup:fakeLookup({'example.com':'93.184.216.34'})});
  try{
    assert.equal(await connectStatus(p,'example.com:443',null),407);
    assert.equal(await connectStatus(p,'example.com:443','Basic '+Buffer.from('x:y').toString('base64')),407);
    for(const t of ['127.0.0.1:80','192.168.0.1:80','[::1]:443','10.1.2.3:443','100.72.143.42:80','localhost:8080','app.localhost:80','rebind.test:443'])assert.equal(await connectStatus(p,t,auth(p)),403,t);
    const viaGet=await rawRequest(p.port,'GET http://192.168.0.1/ HTTP/1.1\r\nHost: 192.168.0.1\r\nProxy-Authorization: '+auth(p)+'\r\n\r\n');
    assert.equal(viaGet,403);
  }finally{p.close();}
});

test('repassa HTTP e CONNECT para endereço aprovado',async()=>{
  const target=http.createServer((req,res)=>{res.writeHead(200,{'content-type':'text/plain'});res.end('ok '+req.url+' '+req.headers.host);});
  await new Promise(r=>target.listen(0,'127.0.0.1',r));
  const port=target.address().port;
  const p=await fp.createFilterProxy({lookup:fakeLookup({'publico.test':'127.0.0.1'}),isAllowed:ip=>ip==='127.0.0.1'});
  try{
    const body=await new Promise((resolve,reject)=>{
      const req=http.request({host:'127.0.0.1',port:p.port,method:'GET',path:'http://publico.test:'+port+'/a?b=1',headers:{host:'publico.test:'+port,'proxy-authorization':auth(p)}},res=>{let b='';res.on('data',d=>b+=d);res.on('end',()=>resolve(res.statusCode+' '+b));});
      req.on('error',reject);req.end();
    });
    assert.equal(body,'200 ok /a?b=1 publico.test:'+port);
    assert.equal(await connectStatus(p,'publico.test:'+port,auth(p)),200);
  }finally{p.close();target.close();}
});

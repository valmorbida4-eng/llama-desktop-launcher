// Repassa tudo para o servidor do Strata e responde /props (que só o llama-server tem), para as baterias v1/v2 rodarem sem mudança.
const http=require('http');const [,,PORT,ALVO,NCTX,MODELO]=process.argv;
http.createServer((q,r)=>{if(q.url.startsWith('/props')){r.setHeader('content-type','application/json');return r.end(JSON.stringify({model_path:MODELO,default_generation_settings:{n_ctx:Number(NCTX)}}))}
 const p=http.request({host:'127.0.0.1',port:ALVO,path:q.url,method:q.method,headers:q.headers},x=>{r.writeHead(x.statusCode,x.headers);x.pipe(r)});p.on('error',e=>{r.statusCode=502;r.end(JSON.stringify({error:String(e)}))});q.pipe(p)}).listen(PORT,'127.0.0.1');

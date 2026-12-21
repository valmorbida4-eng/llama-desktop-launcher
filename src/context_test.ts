'use strict';
// Teste de contexto cheio: um texto longo com 3 códigos escondidos (a 10%, 50% e 90% do texto). A janela só passa se
// a resposta trouxer os 3. Mede a leitura do prompt (tok/s), o tempo até o primeiro token e a geração com a janela cheia.
// Fala com qualquer motor pela API OpenAI (/v1/chat/completions em streaming); /tokenize, quando existe, calibra o tamanho.
const http=require('node:http');

const MARGIN_TOKENS=1024;
const CODE_RE=/[A-Z]{2}-\d{4}-[A-Z]{2}/g;
const LETTERS='ABCDEFGHJKLMNPQRSTUVWXYZ';

function makeCodes(rand: ()=>number=Math.random): string[] {
  const pick=()=>LETTERS[Math.floor(rand()*LETTERS.length)%LETTERS.length];
  const codes=new Set<string>();
  while(codes.size<3)codes.add(`${pick()}${pick()}-${String(Math.floor(rand()*10000)%10000).padStart(4,'0')}-${pick()}${pick()}`);
  return [...codes];
}

// Frases de enchimento variadas e determinísticas (sem códigos no formato do teste).
const SUBJECTS=['O relatório trimestral','A equipe de manutenção','O inventário do depósito','A previsão do tempo','O conselho da cidade','A biblioteca municipal','O laboratório de física','A cooperativa agrícola'];
const VERBS=['registrou','revisou','publicou','adiou','comparou','organizou','descreveu','corrigiu'];
const OBJECTS=['as medições da semana','o cronograma de entregas','as notas da reunião anterior','os custos de transporte','o consumo de energia','a lista de fornecedores','os resultados das amostras','o horário de atendimento'];
const TAILS=['sem alterações relevantes.','com pequenas diferenças entre os turnos.','depois de uma longa discussão.','antes do prazo combinado.','seguindo o procedimento padrão.','com apoio de voluntários.','para o próximo período.','conforme o pedido da diretoria.'];
function sentence(i: number): string {
  return `${SUBJECTS[i%8]} ${VERBS[(i>>3)%8]} ${OBJECTS[(i>>6)%8]} ${TAILS[(i*7+(i>>9))%8]} `;
}

function buildHaystack(targetTokens: number,codes: string[],charsPerToken=3.6): {text: string; approxTokens: number} {
  if(!Number.isFinite(targetTokens)||targetTokens<512)throw Error('Tamanho pequeno demais para o teste.');
  const targetChars=Math.round(targetTokens*charsPerToken);
  const marks=[0.1,0.5,0.9].map(f=>Math.round(targetChars*f));
  const parts: string[]=[];let length=0,next=0,i=0;
  while(length<targetChars){
    if(next<3&&length>=marks[next]){const line=`Código secreto ${next+1}: ${codes[next]}. `;parts.push(line);length+=line.length;next++;continue;}
    const s=sentence(i++);parts.push(s);length+=s.length;
  }
  while(next<3){const line=`Código secreto ${next+1}: ${codes[next]}. `;parts.push(line);length+=line.length;next++;}
  const text=parts.join('');
  return {text,approxTokens:Math.round(text.length/charsPerToken)};
}

function checkCodes(answer: string,codes: string[]): {found: boolean[]; pass: boolean} {
  const upper=String(answer||'').toUpperCase();
  const found=codes.map(c=>upper.includes(c.toUpperCase()));
  return {found,pass:found.every(Boolean)};
}

function targetTokens(context: number,fill=1): number {
  if(!Number.isSafeInteger(context)||context<MARGIN_TOKENS+512)throw Error('Contexto pequeno demais para o teste.');
  if(fill<1)return Math.max(512,Math.round(context*fill));
  return context-MARGIN_TOKENS;
}

type Target={host: string; port: number; key?: string|null};
function post(t: Target,pathName: string,body: any,timeoutMs: number): Promise<any> {
  return new Promise((resolve,reject)=>{
    const data=Buffer.from(JSON.stringify(body));
    const req=http.request({hostname:t.host,port:t.port,path:pathName,method:'POST',timeout:timeoutMs,
      headers:{'content-type':'application/json','content-length':data.length,...(t.key?{Authorization:`Bearer ${t.key}`}:{})}},resolve);
    req.on('timeout',()=>req.destroy(Error('Prazo esgotado.')));
    req.on('error',reject);
    req.end(data);
  });
}
function readAll(res: any): Promise<string> {
  return new Promise((resolve,reject)=>{const parts: Buffer[]=[];res.on('data',(d: Buffer)=>parts.push(d));res.on('end',()=>resolve(Buffer.concat(parts).toString('utf8')));res.on('error',reject);});
}

// Caracteres por token medidos no próprio motor (amostra do texto de enchimento). null se o motor não tiver /tokenize.
async function calibrate(t: Target): Promise<number|null> {
  try{
    const sample=Array.from({length:120},(_,i)=>sentence(i*13+5)).join('');
    const res=await post(t,'/tokenize',{content:sample},10000);
    const body=await readAll(res);
    if(res.statusCode!==200)return null;
    const n=JSON.parse(body)?.tokens?.length;
    return Number.isSafeInteger(n)&&n>0?sample.length/n:null;
  }catch{return null;}
}

const QUESTION='No texto acima há três códigos secretos no formato AA-0000-AA. Responda somente com os três códigos, na ordem em que aparecem, separados por vírgula.';

type Options={host: string; port: number; key?: string|null; model: string; context: number; fill?: number; maxTokens?: number; timeoutMs?: number; rand?: ()=>number};
async function runContextTest(o: Options) {
  const t={host:o.host,port:o.port,key:o.key||null};
  const measured=await calibrate(t);
  const charsPerToken=measured||3.6;
  const codes=makeCodes(o.rand);
  const target=targetTokens(o.context,o.fill??1);
  const {text,approxTokens}=buildHaystack(target,codes,charsPerToken);
  const body={model:o.model,stream:true,stream_options:{include_usage:true},temperature:0,max_tokens:o.maxTokens??256,
    chat_template_kwargs:{enable_thinking:false},
    messages:[{role:'user',content:`${text}\n\n${QUESTION}`}]};
  const start=Date.now();
  const res=await post(t,'/v1/chat/completions',body,o.timeoutMs??3600000);
  if(res.statusCode!==200){const detail=(await readAll(res).catch(()=>'')).slice(0,300);throw Error(`O motor respondeu HTTP ${res.statusCode}: ${detail}`);}
  let answer='',reasoning='',firstAt=0,chunks=0,usage: any=null,buffer='';
  await new Promise<void>((resolve,reject)=>{
    res.setEncoding('utf8');
    res.on('data',(d: string)=>{
      buffer+=d;let nl: number;
      while((nl=buffer.indexOf('\n'))>=0){
        const line=buffer.slice(0,nl).trim();buffer=buffer.slice(nl+1);
        if(!line.startsWith('data:'))continue;
        const payload=line.slice(5).trim();if(payload==='[DONE]')continue;
        let ev: any;try{ev=JSON.parse(payload);}catch{continue;}
        if(ev.usage)usage=ev.usage;
        const delta=ev.choices?.[0]?.delta||{};
        const piece=(delta.content||'')+(delta.reasoning_content||delta.reasoning||'');
        if(piece&&!firstAt)firstAt=Date.now();
        if(piece)chunks++;
        answer+=delta.content||'';reasoning+=delta.reasoning_content||delta.reasoning||'';
      }
    });
    res.on('end',()=>resolve());res.on('error',reject);
  });
  const end=Date.now();
  const checked=checkCodes(answer,codes);
  const promptTokens=Number.isSafeInteger(usage?.prompt_tokens)?usage.prompt_tokens:approxTokens;
  const completionTokens=Number.isSafeInteger(usage?.completion_tokens)?usage.completion_tokens:chunks;
  const firstTokenMs=firstAt?firstAt-start:end-start;
  const genSeconds=firstAt?(end-firstAt)/1000:0;
  return {pass:checked.pass,found:checked.found,codes,onlyInReasoning:!checked.pass&&checkCodes(reasoning,codes).pass,
    answer:answer.slice(0,500),context:o.context,targetTokens:target,promptTokens,completionTokens,calibrated:measured!=null,
    firstTokenMs,promptTps:firstTokenMs>0?promptTokens/(firstTokenMs/1000):0,genTps:genSeconds>0&&completionTokens>1?(completionTokens-1)/genSeconds:0,
    totalMs:end-start};
}

module.exports={MARGIN_TOKENS,CODE_RE,makeCodes,buildHaystack,checkCodes,targetTokens,calibrate,runContextTest};

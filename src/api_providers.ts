'use strict';
// Provedores de API das funções (Principal, Revisor, Decisor): tabela fixa, erros fixos e lista de modelos.
// Nenhum provedor é digitado pelo usuário. Todos usam `Authorization: Bearer <chave>` e o chat no formato da OpenAI.
// Fontes (conferidas em 2026-12-17):
// OpenRouter openrouter.ai/docs/api-reference/overview (base /api/v1, /chat/completions, /models, POST /decisions e
// GET /models?output_modalities=decisions); OpenAI developers.openai.com/api/reference/overview (Bearer);
// Gemini aistudio.google.com/docs/openai (base /v1beta/openai/, Bearer, GET /models);
// Anthropic platform.claude.com/docs/en/cli-sdks-libraries/libraries/openai-sdk (base api.anthropic.com/v1/, chat em
// /chat/completions; GET /v1/models com Bearer responde 401 "Invalid bearer token", ou seja, o esquema é reconhecido);
// OpenCode Zen opencode.ai/zen/v1 (responde ao Bearer em /models e /chat/completions; a página opencode.ai/docs/zen
// cita também opencode.ai/inference/openai/v1); Fireworks docs.fireworks.ai/api-reference/post-chatcompletions;
// Groq console.groq.com/docs/api-reference; ZenMux zenmux.ai/docs/api/openai/create-chat-completion.html.
const {PROGRAM_IDS}=require('./cli_programs');
const PROVIDERS=Object.freeze([
  Object.freeze({id:'openrouter',label:'OpenRouter',baseUrl:'https://openrouter.ai/api/v1',envVar:'OPENROUTER_API_KEY'}),
  Object.freeze({id:'openai',label:'OpenAI',baseUrl:'https://api.openai.com/v1',envVar:'OPENAI_API_KEY'}),
  Object.freeze({id:'gemini',label:'Gemini',baseUrl:'https://generativelanguage.googleapis.com/v1beta/openai',envVar:'GEMINI_API_KEY'}),
  Object.freeze({id:'anthropic',label:'Anthropic',baseUrl:'https://api.anthropic.com/v1',envVar:'ANTHROPIC_API_KEY'}),
  Object.freeze({id:'opencode',label:'OpenCode Zen',baseUrl:'https://opencode.ai/zen/v1',envVar:'OPENCODE_API_KEY'}),
  Object.freeze({id:'fireworks',label:'Fireworks',baseUrl:'https://api.fireworks.ai/inference/v1',envVar:'FIREWORKS_API_KEY'}),
  Object.freeze({id:'groq',label:'Groq',baseUrl:'https://api.groq.com/openai/v1',envVar:'GROQ_API_KEY'}),
  Object.freeze({id:'zenmux',label:'ZenMux',baseUrl:'https://zenmux.ai/api/v1',envVar:'ZENMUX_API_KEY'}),
]);
const DECISION_PROVIDER='openrouter';
const MODEL_ID=/^[A-Za-z0-9][A-Za-z0-9._:\/@+-]{0,199}$/;
const LIMIT_SIGNAL=/rate.?limit|quota|insufficient|credit|balance/i;
const MAX_MODELS=2000;
const LIST_TIMEOUT=15000;

function providerById(id: string) {
  const p=PROVIDERS.find(x=>x.id===id);
  if(!p)throw Error(`Provedor desconhecido: ${id}.`);
  return p;
}

// O corpo do erro só serve para detectar limite ou saldo; nunca entra na mensagem (pode ecoar a chave).
function providerFailure(label: string, status: number, bodyText: string): string {
  if(status===401||status===403)return `A ${label} recusou a chave.`;
  if(status===402||status===429||LIMIT_SIGNAL.test(String(bodyText||'')))return `A ${label} recusou o pedido por limite de uso ou saldo.`;
  return `A ${label} falhou (HTTP ${status}).`;
}
const networkFailure=(label: string): string=>`Não foi possível falar com a ${label}.`;
const missingKeyMessage=(p: {label: string; envVar: string}): string=>`Cadastre a chave da ${p.label} ou defina ${p.envVar}.`;

function normalizeOrigin(raw: any, role: 'chat'|'reviewer'|'decider') {
  const r=raw&&typeof raw==='object'?raw:{};
  const origin=r.origin==='api'||r.origin==='cli'?r.origin:'local';
  let provider=PROVIDERS.some(p=>p.id===r.provider)?String(r.provider):DECISION_PROVIDER;
  if(role==='decider')provider=DECISION_PROVIDER;
  const model=typeof r.model==='string'&&MODEL_ID.test(r.model)?r.model:'';
  const program: string=(PROGRAM_IDS as readonly string[]).includes(r.program)?r.program:'claude';
  const cliModel=typeof r.cliModel==='string'&&MODEL_ID.test(r.cliModel)?r.cliModel:'';
  const host=typeof r.host==='string'&&/^[A-Za-z0-9.:\[\]-]{1,255}$/.test(r.host)?r.host:'';
  return {origin: origin as 'local'|'api'|'cli',provider,model,program,cliModel,host};
}

async function listModels(o: {provider: {id?: string; label: string; baseUrl: string; envVar: string}; key: string|null; decisions?: boolean;
  fetchFn?: typeof fetch; timeoutMs?: number}): Promise<{id: string; context?: number}[]> {
  const {provider,key}=o;
  // O OpenRouter lista modelos sem chave; os demais exigem.
  if(!key&&provider.id!=='openrouter')throw Error(missingKeyMessage(provider));
  const url=`${provider.baseUrl}/models${o.decisions?'?output_modalities=decisions':''}`;
  const headers: Record<string,string>={};
  if(key)headers.authorization=`Bearer ${key}`;
  const fetchFn=o.fetchFn||fetch;
  let res: any;
  let text: string;
  try{
    res=await fetchFn(url,{headers,redirect:'error',signal:AbortSignal.timeout(o.timeoutMs||LIST_TIMEOUT)});
    text=String(await res.text()).slice(0,res.ok?8*1024*1024:16*1024);
  }catch{throw Error(networkFailure(provider.label));}
  if(!res.ok)throw Error(providerFailure(provider.label,res.status,text));
  let data: any;
  try{data=JSON.parse(text);}catch{throw Error(networkFailure(provider.label));}
  const rows=Array.isArray(data?.data)?data.data:[];
  const out: {id: string; context?: number}[]=[];
  for(const row of rows){
    if(out.length>=MAX_MODELS)break;
    if(typeof row?.id!=='string'||!MODEL_ID.test(row.id))continue;
    const item: {id: string; context?: number}={id:row.id};
    if(Number.isFinite(row.context_length)&&row.context_length>0)item.context=row.context_length;
    out.push(item);
  }
  return out.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
}

module.exports={PROVIDERS,DECISION_PROVIDER,MODEL_ID,providerById,providerFailure,networkFailure,missingKeyMessage,normalizeOrigin,listModels};

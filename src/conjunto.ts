'use strict';
// Modo conjunto: um servidor sem modelo que passa cada pedido pelo Decisor, Principal e Revisor e devolve uma resposta só.
// Esta parte é pura (sem rede): monta o estado para o Decisor, interpreta o Revisor e monta as mensagens de conferência/refação.

const MODEL_ID='conjunto';
const PORTS=Object.freeze({first:8200,last:8209});
const DECIDE_THRESHOLD=0.5;
const JUDGE_THRESHOLD=0.8;

const DECIDE_QUESTION='Este pedido é complexo ou arriscado o bastante para a resposta ser conferida por um segundo modelo antes de ir ao usuário?';
const JUDGE_QUESTION='A resposta atende ao pedido, sem erros nem informações inventadas?';
const REVIEWER_SYSTEM='Você confere a resposta de outro modelo. Comece com APROVADO se ela estiver correta e completa, ou com PROBLEMAS: seguido da lista do que está errado ou faltando. Não reescreva a resposta.';
const JUDGE_NOTE='Um verificador automático reprovou a resposta, sem dizer o motivo. Confira fatos, números e se tudo o que foi pedido foi atendido.';

function contentText(content: any): string {
  if(typeof content==='string')return content;
  if(Array.isArray(content))return content.map(p=>typeof p==='string'?p:p?.type==='text'?String(p.text||''):'').join('');
  return '';
}

// Resumo da conversa para o Decisor: mensagens mais recentes, limitado a maxChars (corta pelo começo).
function conversationState(messages: any[], maxChars=6000): string {
  const label: Record<string,string>={system:'Sistema',developer:'Sistema',user:'Usuário',assistant:'Assistente',tool:'Ferramenta'};
  const lines: string[]=[];
  for(const m of Array.isArray(messages)?messages:[]){const role=label[m?.role];if(role)lines.push(`${role}: ${contentText(m.content)}`);}
  while(lines.length>1&&lines.join('\n').length>maxChars)lines.shift();
  const text=lines.join('\n');
  return text.length>maxChars?text.slice(text.length-maxChars):text;
}

function decideBody(state: string) {
  return {state,questions:{conferir:{type:'noul' as const,instructions:DECIDE_QUESTION}}};
}
function judgeBody(request: string, answer: string) {
  return {state:{pedido:request,resposta:answer},questions:{aprovada:{type:'noul' as const,instructions:JUDGE_QUESTION}}};
}

// Texto fora do formato conta como aprovado (parsed=false) para não refazer sem motivo.
function parseReview(text: string): {approved: boolean; parsed: boolean; problems: string} {
  const lines=String(text||'').split(/\r?\n/);
  const i=lines.findIndex(l=>l.trim());
  if(i<0)return {approved:true,parsed:false,problems:''};
  const first=lines[i].trim();
  if(/^APROVADO/i.test(first))return {approved:true,parsed:true,problems:''};
  const m=/^PROBLEMAS\s*:?\s*(.*)$/i.exec(first);
  if(m)return {approved:false,parsed:true,problems:[m[1],...lines.slice(i+1)].join('\n').trim()};
  return {approved:true,parsed:false,problems:''};
}

function reviewMessages(messages: any[], draft: string): any[] {
  return [{role:'system',content:REVIEWER_SYSTEM},{role:'user',content:`Pedido:\n${conversationState(messages)}\n\nResposta a conferir:\n${draft}`}];
}
function redoMessages(messages: any[], draft: string, note: string): any[] {
  return [...messages,{role:'assistant',content:draft},{role:'user',content:`Um revisor apontou problemas na sua resposta anterior:\n${note}\nResponda de novo ao pedido, corrigindo esses pontos. Escreva só a nova resposta.`}];
}

module.exports={MODEL_ID,PORTS,DECIDE_THRESHOLD,JUDGE_THRESHOLD,JUDGE_NOTE,conversationState,decideBody,judgeBody,parseReview,reviewMessages,redoMessages};

// Cliente de chat pela API (SSE) para o terminal integrado: Principal com servidor rodando ou Conjunto.
// O histórico fica só na memória.
export interface ApiChat {
  send(text: string,onText: (t: string)=>void): Promise<{text: string; info?: any}>;
  stop(): void;
  history(): any[];
  tag: string;
}

async function errorMessage(res: Response): Promise<string> {
  const raw=await res.text().catch(()=>'');
  try{const m=JSON.parse(raw)?.error?.message;if(m)return String(m);}catch{}
  return raw.trim()||`Erro HTTP ${res.status}.`;
}

export const CONVERSATION_TAG_HEADER='x-conjunto-tag';

export function createApiChat(o: {endpoint: string; key: string; model: string}): ApiChat {
  const messages: any[]=[];
  let ctrl: AbortController|null=null;
  const tag=crypto.randomUUID();
  async function send(text: string,onText: (t: string)=>void){
    if(ctrl)throw Error('Aguarde a resposta anterior terminar.');
    const mine=new AbortController();ctrl=mine;
    try{
      const res=await fetch(`${o.endpoint.replace(/\/+$/,'')}/chat/completions`,{method:'POST',signal:mine.signal,
        headers:{'content-type':'application/json',authorization:`Bearer ${o.key}`,[CONVERSATION_TAG_HEADER]:tag},
        body:JSON.stringify({model:o.model,stream:true,messages:[...messages,{role:'user',content:text}]})});
      if(!res.ok)throw Error(await errorMessage(res));
      if(!res.body)throw Error('Resposta sem corpo.');
      let full='',info: any,buffer='',done=false,finishReason: string|null=null;
      const decoder=new TextDecoder();
      const handle=(line: string)=>{
        if(!line.startsWith('data:'))return;
        const data=line.slice(5).trim();
        if(!data)return;
        if(data==='[DONE]'){done=true;return;}
        let chunk: any;try{chunk=JSON.parse(data);}catch{return;}
        if(chunk?.error)throw Error(String(chunk.error.message||chunk.error));
        if(chunk?.x_conjunto)info=chunk.x_conjunto;
        const reason=chunk?.choices?.[0]?.finish_reason;
        if(typeof reason==='string'&&reason)finishReason=reason;
        const piece=chunk?.choices?.[0]?.delta?.content;
        if(typeof piece==='string'&&piece){full+=piece;onText(piece);}
      };
      for await(const part of res.body as any){
        buffer+=decoder.decode(part,{stream:true});
        let i: number;
        while((i=buffer.search(/\r?\n/))>=0){const line=buffer.slice(0,i);buffer=buffer.slice(buffer[i]==='\r'?i+2:i+1);handle(line);}
        if(done)break;
      }
      buffer+=decoder.decode();
      if(buffer.trim())handle(buffer.trim());
      if(mine.signal.aborted)throw Error('Conversa interrompida.');
      // Sem [DONE] e sem finish_reason, o stream acabou no meio: não entra no histórico.
      if(!done&&!finishReason)throw Error('A resposta foi interrompida antes do fim.');
      messages.push({role:'user',content:text},{role:'assistant',content:full});
      return {text:full,...(info?{info}:{})};
    }finally{if(ctrl===mine)ctrl=null;}
  }
  return {send,tag,stop:()=>ctrl?.abort(),history:()=>messages.slice()};
}

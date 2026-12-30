'use strict';
// Esquema dos parâmetros de cada motor: quais existem, quando se aplicam ao modelo e ao hardware, como
// validar e como viram argumentos. Valor '' = automático (o launcher não passa a opção e o motor decide).
// Conferido em common/arg.cpp do llama.cpp b12359 (v1.0.0), vllm/engine/arg_utils.py do vLLM 0.34.0 e no
// serve/server.py do Strata e do PolyStrata. Ver docs/adr/model-parameters-per-engine.md.

const strataRun=require('./strata_run');
const PROFILE_VERSION=2;
const CACHE_TYPES=['f16','q8_0','q4_0','q5_0','q4_1','q5_1','f32','bf16','iq4_nl'];
const QUANTIZED_CACHE=new Set(['q8_0','q4_0','q5_0','q4_1','q5_1','iq4_nl']);
const SPEC_TYPES=['none','ngram-mod','ngram-simple','ngram-map-k','draft-simple','draft-eagle3','draft-mtp','draft-dflash','draft-dflash2'];
const DRAFT_SPEC=new Set(['draft-simple','draft-eagle3','draft-dflash','draft-dflash2']);
// Cabeça MTP em arquivo separado (Avalon, tandem.cpp): um GGUF das pastas de modelos com "mtp" no nome.
function hasMtpHead(c: any) {return (c.draftModels||[]).some((m: any)=>/mtp/i.test(String(m.path).split(/[\\/]/).pop()||''));}
const VLLM_KV_DTYPES=['auto','float16','bfloat16','fp8','fp8_e4m3','fp8_e5m2'];
const DEVICE_NAME=/^[A-Za-z][A-Za-z0-9:_-]{0,63}$/;

type Ctx = {
  engine: string; info?: any; settings?: Record<string, any>; reasoning?: boolean; reasoningBudget?: boolean; specTypes?: string[];
  devices?: {name: string; description?: string; totalMiB?: number; freeMiB?: number}[] | null;
  gpuCount?: number | null; parallel?: number; hw?: any; draftModels?: {path: string; name: string}[];
  distribution?: string; strataOptions?: string[]; strataEngines?: string[];
  projector?: string | null; // null = sem mmproj na pasta; ausente = não se sabe
};
type Field = {
  key: string; engine: string; group: string; label: string; flag: string; kind: 'int'|'float'|'select'|'toggle'|'text'|'model'|'info';
  min?: number; max?: number; step?: number; options?: string[] | ((c: Ctx) => string[]); pattern?: RegExp; hint?: string;
  modes?: string[]; legacyAuto?: string[]; when?: (c: Ctx) => string | null;
};

const knownInfo=(c: Ctx)=>c.info&&!c.info.error;
const hasGpu=(c: Ctx)=>c.devices==null?true:c.devices.length>0; // desconhecido: não esconder
const gpuCount=(c: Ctx)=>c.gpuCount??(c.devices?c.devices.length:null);
const multiGpu=(c: Ctx)=>{const n=gpuCount(c);return n===null?null:n>=2;};
const isMoe=(c: Ctx)=>knownInfo(c)?c.info.expertCount>0:null;
const val=(c: Ctx,key: string)=>String(c.settings?.[key]??'');
const noGpu='Nenhuma GPU encontrada: o modelo roda na CPU.';
const needMulti='Só com 2 ou mais GPUs.';
// Motor que se sabe antigo ou template sem ajuste: nada a oferecer. Template desconhecido: as opções comuns.
function effortOptions(c: Ctx) {
  if(c.reasoning===false)return [];
  const effort=knownInfo(c)?c.info.effort:null;
  return effort?[...effort.levels,...(effort.off?['off']:[])]:['low','medium','high','off'];
}
const isPoly=(c: Ctx)=>c.distribution==='Strata'?'Só no PolyStrata: no Strata, a configuração do instalador define.':null;
// Sem o texto da configuração (combinação importada), só dá para conferir o formato.
const strataArg=(key: string)=>(c: Ctx)=>c.distribution!=='Strata'||strataRun.valueOf(c.info?.args,key)?null:'A configuração deste modelo no Strata não usa esta opção.';
const strataHas=(flag: string)=>(c: Ctx)=>(c.strataOptions||[]).includes(flag)?null:`A versão instalada do ${c.distribution||'Strata'} não aceita ${flag}.`;

const FIELDS: Field[]=[
  // llama.cpp · GPU e memória
  {key:'gpuLayers',engine:'llamacpp',group:'GPU e memória',label:'Camadas na GPU',flag:'-ngl',kind:'text',pattern:/^(all|\d{1,4})$/,legacyAuto:['auto'],when:c=>hasGpu(c)?null:noGpu},
  {key:'context',engine:'llamacpp',group:'GPU e memória',label:'Contexto (tokens)',flag:'-c',kind:'int',min:1,max:4194304},
  {key:'fitCtx',engine:'llamacpp',group:'GPU e memória',label:'Contexto mínimo do ajuste automático',flag:'-fitc',kind:'int',min:1,max:4194304,
    when:c=>val(c,'context')===''?null:'Só vale com o contexto em automático.'},
  {key:'fitTarget',engine:'llamacpp',group:'GPU e memória',label:'Margem livre por GPU (MiB)',flag:'-fitt',kind:'int',min:0,max:1048576,when:c=>hasGpu(c)?null:noGpu},
  {key:'device',engine:'llamacpp',group:'GPU e memória',label:'Dispositivo',flag:'-dev',kind:'text',pattern:/^[A-Za-z][A-Za-z0-9:_-]{0,63}(,[A-Za-z][A-Za-z0-9:_-]{0,63}){0,7}$/,
    options:c=>[...(c.devices||[]).map(d=>d.name),'none'],hint:'Nome do --list-devices, como CUDA0 ou Vulkan0; vários separados por vírgula; none = só CPU.',when:c=>hasGpu(c)?null:noGpu},
  {key:'splitMode',engine:'llamacpp',group:'GPU e memória',label:'Divisão entre GPUs',flag:'-sm',kind:'select',options:['none','layer','row','tensor'],when:c=>multiGpu(c)===false?needMulti:null},
  {key:'tensorSplit',engine:'llamacpp',group:'GPU e memória',label:'Proporção por GPU',flag:'-ts',kind:'text',pattern:/^\d+(\.\d+)?(,\d+(\.\d+)?){1,7}$/,hint:'Ex.: 3,1',when:c=>multiGpu(c)===false?needMulti:null},
  {key:'noKvOffload',engine:'llamacpp',group:'GPU e memória',label:'Cache KV fora da GPU',flag:'-nkvo',kind:'toggle',when:c=>hasGpu(c)?null:noGpu},
  {key:'loadMode',engine:'llamacpp',group:'GPU e memória',label:'Modo de carga',flag:'-lm',kind:'select',options:['auto','none','mmap','mlock','mmap+mlock','dio']},
  // llama.cpp · MoE
  {key:'cpuMoe',engine:'llamacpp',group:'Especialistas MoE',label:'Camadas de especialistas na CPU',flag:'-ncmoe',kind:'int',min:0,max:4096,
    when:c=>isMoe(c)===false?'Modelo denso: não tem especialistas MoE.':null},
  {key:'cpuMoeAll',engine:'llamacpp',group:'Especialistas MoE',label:'Todos os especialistas na CPU',flag:'-cmoe',kind:'toggle',
    hint:'Liga -cmoe: os especialistas ficam na RAM e o resto na GPU. Desliga o ajuste automático (-fit); combine com o cache de especialistas.',
    when:c=>isMoe(c)===false?'Modelo denso: não tem especialistas MoE.':null},
  {key:'moeCacheMib',engine:'llamacpp',group:'Especialistas MoE',label:'Cache de especialistas na GPU (MiB)',flag:'--moe-cache-mib',kind:'int',min:0,max:1048576,
    hint:'Só ajuda com especialistas na CPU. Um cache pequeno com fração de CPU 0 pode ficar mais lento que sem cache: prefira o autotuning. Deixe VRAM livre para o projetor de visão (mmproj).',
    when:c=>isMoe(c)===false?'Modelo denso: não tem especialistas MoE.':!hasGpu(c)?noGpu:null},
  {key:'moeCacheCpuShare',engine:'llamacpp',group:'Especialistas MoE',label:'Fração das faltas do cache feita na CPU',flag:'--moe-cache-cpu-share',kind:'float',min:0,max:1,step:0.05,
    hint:'Automático: 0,95 com os especialistas em mmap (padrão de carga) e 0 com eles fixados na memória (-lm none, mlock ou dio). O melhor valor depende da máquina; o autotuning mede.',
    when:c=>isMoe(c)===false?'Modelo denso: não tem especialistas MoE.':!hasGpu(c)?noGpu:Number(val(c,'moeCacheMib'))>0?null:'Só com o cache de especialistas ligado (MiB > 0).'},
  // llama.cpp · modelo denso
  {key:'cpuFfn',engine:'llamacpp',group:'Modelo denso',label:'Camadas com FFN na CPU',flag:'-ncffn',kind:'int',min:0,max:4096,
    when:c=>isMoe(c)?'Modelo MoE: use as camadas de especialistas na CPU.':!hasGpu(c)?noGpu:null},
  // llama.cpp · CPU e lotes
  {key:'threads',engine:'llamacpp',group:'CPU e lotes',label:'Threads de geração',flag:'-t',kind:'int',min:1,max:1024},
  {key:'threadsBatch',engine:'llamacpp',group:'CPU e lotes',label:'Threads de prompt',flag:'-tb',kind:'int',min:1,max:1024},
  {key:'batch',engine:'llamacpp',group:'CPU e lotes',label:'Batch',flag:'-b',kind:'int',min:1,max:1048576},
  {key:'ubatch',engine:'llamacpp',group:'CPU e lotes',label:'Microbatch',flag:'-ub',kind:'int',min:1,max:1048576},
  // llama.cpp · cache KV e atenção
  {key:'cacheK',engine:'llamacpp',group:'Cache KV e atenção',label:'Cache K',flag:'-ctk',kind:'select',options:CACHE_TYPES},
  {key:'cacheV',engine:'llamacpp',group:'Cache KV e atenção',label:'Cache V',flag:'-ctv',kind:'select',options:CACHE_TYPES,hint:'Cache V quantizado exige Flash Attention.'},
  {key:'flash',engine:'llamacpp',group:'Cache KV e atenção',label:'Flash Attention',flag:'-fa',kind:'select',options:['on','off'],legacyAuto:['auto']},
  {key:'swaFull',engine:'llamacpp',group:'Cache KV e atenção',label:'Cache SWA completo',flag:'--swa-full',kind:'toggle',
    when:c=>knownInfo(c)&&!c.info.slidingWindow?'O modelo não usa atenção com janela deslizante (SWA).':null},
  {key:'ctxCheckpoints',engine:'llamacpp',group:'Cache KV e atenção',label:'Checkpoints de contexto por sessão',flag:'-ctxcp',kind:'int',min:0,max:1024,modes:['server','cli'],
    when:c=>knownInfo(c)&&!c.info.slidingWindow&&!c.info.recurrent?'Só é usado por modelos SWA, híbridos ou recorrentes.':null},
  {key:'cacheReuse',engine:'llamacpp',group:'Cache KV e atenção',label:'Reuso de cache por deslocamento (tokens)',flag:'--cache-reuse',kind:'int',min:0,max:1048576,modes:['server']},
  {key:'kvUnified',engine:'llamacpp',group:'Cache KV e atenção',label:'Cache KV unificado entre sessões',flag:'-kvu',kind:'toggle',modes:['server'],
    when:c=>(c.parallel||1)>=2?null:'Só faz diferença com 2 ou mais sessões simultâneas.'},
  // llama.cpp · raciocínio
  {key:'effort',engine:'llamacpp',group:'Raciocínio',label:'Esforço',flag:'--reasoning-effort',kind:'select',modes:['server','cli'],options:effortOptions,
    hint:'Só as opções que o template deste modelo aceita; vale também para ele como revisor. O cliente pode mudar a cada pedido: no DepTriagem, o esforço do modelo precisa ser o do servidor',
    when:c=>effortOptions(c).length?null:c.reasoning===false?'Este llama.cpp não aceita --reasoning-effort: atualize o motor.':'O template deste modelo não tem ajuste de esforço.'},
  {key:'reasoningBudget',engine:'llamacpp',group:'Raciocínio',label:'Limite do raciocínio (tokens)',flag:'--reasoning-budget',kind:'int',min:0,max:1048576,modes:['server','cli'],
    hint:'Ao chegar no limite, o motor encerra o raciocínio e o modelo responde. 0 encerra logo no início. Vale também para ele como revisor.',
    when:c=>c.reasoningBudget===false?'Este llama.cpp não aceita um limite em --reasoning-budget: atualize o motor.':null},
  // llama.cpp · especulativa
  {key:'specType',engine:'llamacpp',group:'Decodificação especulativa',label:'Tipo',flag:'--spec-type',kind:'select',modes:['server','cli'],
    options:c=>SPEC_TYPES.filter(t=>t==='none'||!c.specTypes?.length||c.specTypes.includes(t)).filter(t=>t!=='draft-mtp'||!knownInfo(c)||c.info.nextnLayers>0||hasMtpHead(c)).filter(t=>!DRAFT_SPEC.has(t)||c.draftModels==null||c.draftModels.length>0),
    hint:'draft-mtp usa as camadas MTP do próprio modelo ou uma cabeça MTP separada (arquivo com mtp no nome, como no Avalon e no tandem.cpp); draft-simple usa um modelo rascunho menor; draft-dflash e draft-dflash2 usam o rascunho DFlash feito para o modelo.'},
  {key:'draftModel',engine:'llamacpp',group:'Decodificação especulativa',label:'Modelo rascunho',flag:'-md',kind:'model',modes:['server','cli'],
    options:c=>(c.draftModels||[]).map(m=>m.path),when:c=>DRAFT_SPEC.has(val(c,'specType'))||val(c,'specType')==='draft-mtp'?null:'Só para os tipos draft-simple, draft-eagle3, draft-dflash, draft-dflash2 e draft-mtp (cabeça MTP separada).'},
  {key:'draftMax',engine:'llamacpp',group:'Decodificação especulativa',label:'Tokens por rascunho',flag:'--spec-draft-n-max',kind:'int',min:1,max:64,modes:['server','cli'],
    when:c=>val(c,'specType').startsWith('draft-')?null:'Só para os tipos draft-* (os tipos n-gram usam o próprio limite).'},

  {key:'vision',engine:'llamacpp',group:'Imagens',label:'Leitura de imagens',flag:'--mmproj',kind:'select',options:['on','cpu','off'],modes:['server','cli'],
    hint:'No Revisor, o automático deixa desligada. Desligada libera a memória do leitor de imagens (mmproj); na CPU, ele não ocupa a placa, mas cada imagem demora mais. Em modelos com áudio, vale também para o áudio.',
    when:c=>c.projector===null?'Sem leitor de imagens: se o modelo tiver um, deixe um único arquivo mmproj*.gguf na pasta dele.':null},
  // llama.cpp · avançado: opções e variáveis de forks (Avalon, tandem.cpp) ou de builds mais novos.
  {key:'extraArgs',engine:'llamacpp',group:'Avançado',label:'Argumentos extras do llama-server',flag:'(extra)',kind:'text',modes:['server'],
    hint:'Separados por espaço; aspas para valores com espaço. Ex.: --moe-cache-cpu-overlap 2 -ubd 256. Rede, porta, chave, modelo e sessões ficam com o launcher.'},
  {key:'lazyMode',engine:'llamacpp',group:'Avançado',label:'Carga preguiçosa (--lazy-mode)',flag:'--lazy-mode',kind:'toggle',modes:['server'],
    hint:'Opção de forks como o Avalon; o llama.cpp oficial recusa. Desliga o ajuste automático (-fit).'},
  {key:'extraEnv',engine:'llamacpp',group:'Avançado',label:'Variáveis de ambiente',flag:'(env)',kind:'text',
    hint:'NOME=valor separados por ";". Só variáveis GGML_, LLAMA_, AVALON_, TANDEM_, CUDA_, HIP_, HSA_ ou ROCR_. Ex.: GGML_CUDA_MOE_TAIL_SKIP=0'},
  // vLLM
  {key:'context',engine:'vllm',group:'Memória',label:'Contexto (tokens)',flag:'--max-model-len',kind:'int',min:1,max:4194304},
  {key:'gpuMemoryUtilization',engine:'vllm',group:'Memória',label:'Uso de memória da GPU',flag:'--gpu-memory-utilization',kind:'float',min:0.05,max:0.99,step:0.01,hint:'No vLLM 0.34, informar um valor desliga o cache KV extensível; deixe em Auto salvo se a latência por token subir'},
  {key:'kvCacheDtype',engine:'vllm',group:'Memória',label:'Tipo do cache KV',flag:'--kv-cache-dtype',kind:'select',options:VLLM_KV_DTYPES,hint:'fp8 depende da GPU.'},
  {key:'cpuOffloadGb',engine:'vllm',group:'Memória',label:'Pesos na RAM (GiB)',flag:'--cpu-offload-gb',kind:'float',min:0,max:4096,step:0.5},
  {key:'kvOffloadGb',engine:'vllm',group:'Memória',label:'Cache KV na RAM (GiB)',flag:'--kv-offloading-size',kind:'float',min:0,max:4096,step:0.5},
  {key:'maxNumBatchedTokens',engine:'vllm',group:'Lotes e execução',label:'Tokens por lote',flag:'--max-num-batched-tokens',kind:'int',min:1,max:1048576},
  {key:'prefixCaching',engine:'vllm',group:'Lotes e execução',label:'Cache de prefixo',flag:'--enable-prefix-caching',kind:'toggle'},
  {key:'enforceEager',engine:'vllm',group:'Lotes e execução',label:'Sem CUDA graphs (eager)',flag:'--enforce-eager',kind:'toggle'},
  {key:'dtype',engine:'vllm',group:'Lotes e execução',label:'Precisão',flag:'--dtype',kind:'select',options:['auto','float16','bfloat16','float32'],
    when:c=>knownInfo(c)&&c.info.quantization?`Modelo quantizado (${c.info.quantization}): a precisão vem do checkpoint.`:null},
  {key:'tensorParallel',engine:'vllm',group:'Várias GPUs',label:'GPUs (paralelismo de tensor)',flag:'--tensor-parallel-size',kind:'int',min:1,max:16,when:c=>multiGpu(c)===false?needMulti:null},
  {key:'expertParallel',engine:'vllm',group:'Várias GPUs',label:'Paralelismo de especialistas',flag:'--enable-expert-parallel',kind:'toggle',
    when:c=>isMoe(c)===false?'Modelo denso: não tem especialistas MoE.':multiGpu(c)===false?needMulti:Number(val(c,'tensorParallel'))>1?null:'Só com 2 ou mais GPUs em paralelismo de tensor.'},
  {key:'vllmSpec',engine:'vllm',group:'Decodificação especulativa',label:'Método',flag:'--speculative-config',kind:'select',
    options:c=>['none','ngram',...(!knownInfo(c)||c.info.nextnLayers>0?['mtp']:[])],hint:'mtp usa as camadas MTP do próprio modelo.'},
  {key:'vllmSpecTokens',engine:'vllm',group:'Decodificação especulativa',label:'Tokens especulativos',flag:'num_speculative_tokens',kind:'int',min:1,max:16,
    when:c=>['','none'].includes(val(c,'vllmSpec'))?'Escolha um método de decodificação especulativa.':null},

  // Strata / PolyStrata. Memória e motor entram numa cópia da configuração (strata_run.ts); o arquivo do instalador não muda.
  {key:'strataEngine',engine:'strata',group:'Motor',label:'Versão do motor',flag:'pasta instalada',kind:'select',options:c=>c.strataEngines||[],hint:'Outra pasta já adicionada em Configurações › 01B. Automático usa a pasta da própria configuração.',when:c=>c.strataEngines&&!c.strataEngines.length?'Só há uma pasta deste motor.':null},
  {key:'strataContext',engine:'strata',group:'Memória',label:'Contexto máximo (tokens)',flag:'--max-context',kind:'int',min:1024,max:4194304,when:strataArg('strataContext')},
  {key:'strataReserve',engine:'strata',group:'Memória',label:'Reserva de VRAM (MiB)',flag:'--vram-reserve-mib',kind:'int',min:256,max:1048576,hint:'VRAM que o motor deixa livre. Aumente para outro modelo caber na mesma placa.',when:strataArg('strataReserve')},
  {key:'strataKv',engine:'strata',group:'Memória',label:'Formato do cache KV',flag:'--kv',kind:'select',options:['fp16','q8_0','q4_0','nvfp4'],hint:'q8_0 ocupa cerca de metade do fp16. Nem todo modelo aceita todos.',when:isPoly},
  {key:'strataThreads',engine:'strata',group:'Processamento',label:'Threads da CPU',flag:'--threads',kind:'int',min:1,max:512,when:strataArg('strataThreads')},
  {key:'strataWindow',engine:'strata',group:'Processamento',label:'Tokens por passada',flag:'--window',kind:'int',min:1,max:256,when:strataArg('strataWindow')},
  {key:'strataBudget',engine:'strata',group:'Raciocínio',label:'Limite do raciocínio (tokens)',flag:'--reasoning-budget-tokens',kind:'int',min:1,max:9999999,hint:'O modelo para de pensar neste ponto e responde.',when:strataHas('--reasoning-budget-tokens')},
  {key:'strataVision',engine:'strata',group:'Imagens',label:'Leitura de imagens',flag:'vision',kind:'select',
    options:c=>[...(!knownInfo(c)||c.info.vision?.cpu?['cpu']:[]),'off'],
    hint:'Automático segue a configuração do modelo. Desligada não carrega o leitor de imagens; a reserva de VRAM continua a mesma e pode ser reduzida acima.',
    when:c=>knownInfo(c)&&!c.info.vision?'A configuração deste modelo não tem leitor de imagens. Ele é incluído pelo instalador do motor, não pelo launcher.':null},
  {key:'strataEnv',engine:'strata',group:'Avançado',label:'Variáveis de ambiente',flag:'env',kind:'text',hint:'NOME=valor;NOME2=valor. Ex.: STRATA_POLY_MIRROR=0 quando o modelo é grande para a RAM.'},
  {key:'strataGpu',engine:'strata',group:'Servidor',label:'GPU(s)',flag:'--gpu',kind:'text',pattern:/^\d{1,2}(,\d{1,2}){0,7}$/,hint:'Números do nvidia-smi; vários dividem as camadas.',when:strataHas('--gpu')},
  {key:'strataMaxQueue',engine:'strata',group:'Servidor',label:'Fila máxima de pedidos',flag:'--max-queue',kind:'int',min:0,max:100000,when:strataHas('--max-queue')},
  {key:'strataIdleUnload',engine:'strata',group:'Servidor',label:'Descarregar após ociosidade (s)',flag:'--idle-unload',kind:'float',min:1,max:604800,when:strataHas('--idle-unload')},
  {key:'strataMinFreeVram',engine:'strata',group:'Servidor',label:'VRAM livre mínima para carregar (MiB)',flag:'--min-free-vram-mib',kind:'int',min:0,max:1048576,when:strataHas('--min-free-vram-mib')},

  // Basalt (GPU NVIDIA Blackwell): nomes das opções de bin/basalt serve.
  {key:'context',engine:'basalt',group:'Memória',label:'Contexto (tokens)',flag:'--max-context',kind:'int',min:1024,max:1048576},
  {key:'basaltKv',engine:'basalt',group:'Memória',label:'Cache KV',flag:'--kv',kind:'select',options:['fp16','int8','nvfp4'],hint:'int8 é o recomendado; nvfp4 cabe cerca do dobro de contexto.'},
  {key:'basaltKvResident',engine:'basalt',group:'Memória',label:'Células de KV na VRAM',flag:'--kv-resident',kind:'int',min:0,max:4194304,hint:'0 = todo o KV na VRAM. Com N, o resto vai para a RAM (Qwen4-35B-A3B: mínimo 20480).'},
  {key:'basaltPleIo',engine:'basalt',group:'Memória',label:'Tabela n-gram',flag:'--ple-io',kind:'select',options:['direct','ram'],hint:'direct lê do SSD; ram carrega na memória (mais rápido, usa mais RAM).'},
  {key:'basaltVramReserve',engine:'basalt',group:'Memória',label:'Reserva de VRAM (MiB)',flag:'--vram-reserve-mib',kind:'int',min:0,max:1048576,hint:'VRAM que o motor deixa livre. Aumente para outro modelo caber na mesma placa; vazio usa o padrão de cada modelo (512 a 1024).'},
  {key:'basaltRamReserve',engine:'basalt',group:'Memória',label:'RAM livre para o sistema (MiB)',flag:'--ram-reserve-mib',kind:'int',min:0,max:1048576},
  {key:'basaltDrafter',engine:'basalt',group:'Decodificação especulativa',label:'Rascunho',flag:'--drafter',kind:'select',options:['dmtp','dflash2','mtp']},
  {key:'basaltSpec',engine:'basalt',group:'Decodificação especulativa',label:'Tokens por verificação',flag:'--spec',kind:'int',min:0,max:16,hint:'0 desliga a decodificação especulativa.'},
  {key:'basaltVision',engine:'basalt',group:'Servidor',label:'Imagens',flag:'--vision',kind:'select',options:['off','dynamic','cpu']},

  // NInfer (GPU NVIDIA Blackwell, sm_120a): nomes das opções do ninfer-serve.
  {key:'context',engine:'ninfer',group:'Memória',label:'Contexto (tokens)',flag:'--max-context',kind:'int',min:1024,max:1048576},
  {key:'ninferKv',engine:'ninfer',group:'Memória',label:'Cache KV',flag:'--kv-dtype',kind:'select',options:['fp8','bf16']},
  {key:'ninferCapacity',engine:'ninfer',group:'Memória',label:'Capacidade de contexto',flag:'--context-capacity',kind:'text',pattern:/^(auto|\d{1,7}(\.\d{1,3})?[KMG]iB)$/,hint:'auto ou um tamanho, como 8GiB.'},
  {key:'ninferReserve',engine:'ninfer',group:'Memória',label:'Reserva para a área de trabalho',flag:'--desktop-reserve',kind:'text',pattern:/^\d{1,7}(\.\d{1,3})?[KMG]iB$/,hint:'VRAM deixada para o sistema, como 6GiB.'},
  {key:'ninferYarn',engine:'ninfer',group:'Memória',label:'Extensão YaRN',flag:'--yarn-factor',kind:'select',options:['2','4']},
  {key:'ninferSpec',engine:'ninfer',group:'Decodificação especulativa',label:'Método',flag:'--spec',kind:'select',options:['none','mtp','dflash','dflash2','dspark']},
  {key:'ninferDraftTokens',engine:'ninfer',group:'Decodificação especulativa',label:'Tokens por rascunho',flag:'--draft-tokens',kind:'int',min:1,max:16,
    when:c=>['','none'].includes(val(c,'ninferSpec'))?'Escolha um método de decodificação especulativa.':null},
  {key:'ninferVision',engine:'ninfer',group:'Servidor',label:'Imagens',flag:'--vision',kind:'toggle'}
];
function fieldsFor(engine: string) {return FIELDS.filter(f=>f.engine===engine);}
function optionsOf(field: Field,c: Ctx) {return typeof field.options==='function'?field.options(c):field.options||null;}
function isAuto(field: Field,value: unknown) {const text=String(value??'').trim();return text===''||(field.legacyAuto||[]).includes(text);}

// Perfis salvos antes da v0.9.0: mesmos valores (o comportamento não muda); '-ngl auto' e '-fa auto'
// passam a ser o estado automático, que tem o mesmo efeito.
function migrateProfile(profile: any) {
  if(!profile||typeof profile!=='object') return {version:PROFILE_VERSION};
  if(profile.version>=PROFILE_VERSION) return profile;
  const next: Record<string, any>={};
  for(const [key,value] of Object.entries(profile)) next[key]=value==null?'':String(value);
  if(next.gpuLayers==='auto') next.gpuLayers='';
  if(next.flash==='auto') next.flash='';
  next.version=PROFILE_VERSION;
  return next;
}

function validateField(field: Field,value: unknown,c: Ctx) {
  if(isAuto(field,value)) return;
  if(field.key==='reasoningBudget'&&c.reasoningBudget===false)throw Error('Este llama.cpp não aceita um limite de raciocínio (--reasoning-budget): deixe o campo em automático ou atualize o motor.');
  const text=String(value).trim(),label=`${field.label} (${field.flag})`;
  if(field.kind==='int'){const n=Number(text);if(!/^\d+$/.test(text)||!Number.isSafeInteger(n)||n<(field.min??0)||n>(field.max??Number.MAX_SAFE_INTEGER))throw Error(`${label}: valor inválido.`);return;}
  if(field.kind==='float'){const n=Number(text);if(!/^\d+(\.\d+)?$/.test(text)||!Number.isFinite(n)||n<(field.min??0)||n>(field.max??Infinity))throw Error(`${label}: valor inválido.`);return;}
  if(field.kind==='toggle'){if(!['on','off'].includes(text))throw Error(`${label}: use ligado ou desligado.`);return;}
  // Sem o modelo só dá para conferir o formato: os níveis mudam de um template para outro.
  if(field.key==='effort'&&!knownInfo(c)&&c.reasoning!==false){if(!EFFORT_VALUE.test(text))throw Error(`${label}: valor inválido.`);return;}
  if(field.key==='strataEngine'&&!c.strataEngines){if(text.length>120||/[\u0000-\u001f]/.test(text))throw Error(`${label}: valor inválido.`);return;}
  if(field.kind==='select'){const options=optionsOf(field,c)||[];if(!options.includes(text))throw Error(`${label}: opção não disponível para este modelo.`);return;}
  if(field.key==='extraArgs'){splitExtraArgs(text);return;}
  if(field.key==='extraEnv'){parseExtraEnv(text);return;}
  if(field.key==='strataEnv'){strataRun.parseEnv(text);return;}
  if(field.kind==='text'){if(field.pattern&&!field.pattern.test(text))throw Error(`${label}: valor inválido.`);return;}
  if(field.kind==='model'){if(c.draftModels&&!c.draftModels.some(m=>m.path===text))throw Error(`${label}: escolha um GGUF das pastas de modelos.`);if(!c.draftModels&&/[\0\r\n]/.test(text))throw Error(`${label}: valor inválido.`);return;}
}
// Argumentos extras: o launcher monta o processo sem shell, então só divide em palavras (aspas agrupam).
// Opções que o launcher controla (rede, porta, chave, modelo, sessões) ou que abrem o servidor a
// ferramentas e URLs privadas ficam de fora: valeriam sobre as do launcher.
const MANAGED_ARGS=new Set(['-m','--model','-mu','--model-url','-hf','--hf-repo','--host','--port','--api-key','--api-key-file','-a','--alias',
  '-np','--parallel','-mm','--mmproj','--mmproj-url','--ssl-key-file','--ssl-cert-file','--path','--tools','--agent',
  '--allow-unauthenticated-tools','--media-allow-private-urls','--cors-origin','--cors-origins']);
function splitExtraArgs(text: string) {
  const value=String(text??'').trim();
  if(!value) return [];
  if(value.length>2000) throw Error('Argumentos extras: no máximo 2000 caracteres.');
  if(/[\u0000-\u001f\u007f]/.test(value)) throw Error('Argumentos extras: caracteres de controle não são aceitos.');
  const out: string[]=[];const re=/"([^"]*)"|'([^']*)'|(\S+)/g;let m: RegExpExecArray | null;
  while((m=re.exec(value))) out.push(m[1]??m[2]??m[3]);
  for(const token of out) {
    const name=token.split('=')[0];
    if(MANAGED_ARGS.has(name)) throw Error(`Argumentos extras: ${name} é controlado pelo launcher.`);
  }
  return out;
}
const ENV_NAME=/^(GGML|LLAMA|AVALON|TANDEM|CUDA|HIP|HSA|ROCR)_[A-Z0-9_]{1,64}$/;
function parseExtraEnv(text: string) {
  const env: Record<string, string>={};
  for(const part of String(text??'').split(';').map(s=>s.trim()).filter(Boolean)) {
    const at=part.indexOf('=');
    const name=at>0?part.slice(0,at).trim():'',value=at>0?part.slice(at+1).trim():'';
    if(!ENV_NAME.test(name)) throw Error(`Variáveis de ambiente: "${name||part}" não é permitida. Use NOME=valor com prefixo GGML_, LLAMA_, AVALON_, TANDEM_, CUDA_, HIP_, HSA_ ou ROCR_.`);
    if(value.length>256||/[\u0000-\u001f\u007f]/.test(value)) throw Error(`Variáveis de ambiente: valor inválido em ${name}.`);
    env[name]=value;
  }
  return env;
}
const EFFORT_VALUE=/^[a-z]{2,16}$/;
function effortArgs(settings: any): string[] {
  const value=String(settings?.effort??'').trim();
  if(!value)return [];
  if(!EFFORT_VALUE.test(value))throw Error('Esforço inválido.');
  return value==='off'?['--reasoning','off']:['--reasoning-effort',value];
}
const EFFORT_FLAGS=new Set(['-rea','--reasoning','--reasoning-effort']);
const REASONING_KEYS=['effort','reasoningBudget'];
// Esforço e limite do raciocínio. A mesma opção nos argumentos extras vale mais: as duas juntas poderiam se contradizer.
function reasoningArgs(settings: any,typed: string[]=[]): string[] {
  const has=(test: (flag: string)=>boolean)=>typed.some(token=>test(token.split('=')[0]));
  const a=has(f=>EFFORT_FLAGS.has(f))?[]:effortArgs(settings);
  const budget=String(settings?.reasoningBudget??'').trim();
  if(budget&&!/^\d{1,7}$/.test(budget))throw Error('Limite do raciocínio inválido.');
  if(budget&&!has(f=>f==='--reasoning-budget'))a.push('--reasoning-budget',budget);
  return a;
}
function validateReasoning(settings: any,c: Ctx) {for(const field of fieldsFor('llamacpp').filter(f=>REASONING_KEYS.includes(f.key)))validateField(field,settings?.[field.key],{...c,settings});}
function llamaEnv(settings: any) {return parseExtraEnv(settings?.extraEnv||'');}
// Valida os campos do motor. Sem informações do modelo (ctx.info ausente) valida só o formato; com elas,
// também recusa o que o modelo não suporta (ex.: draft-mtp sem camadas MTP).
function validateParams(settings: any,c: Ctx) {
  if(!settings||typeof settings!=='object') throw Error('Ajustes ausentes.');
  const ctx={...c,settings};
  // Motivos específicos antes da checagem genérica de cada campo.
  if(c.engine==='llamacpp'&&settings.specType==='draft-mtp'&&!settings.draftModel&&knownInfo(c)&&!c.info.nextnLayers) throw Error('Este modelo não tem camadas MTP (draft-mtp).');
  if(c.engine==='vllm'&&settings.vllmSpec==='mtp'&&knownInfo(c)&&!c.info.nextnLayers) throw Error('Este modelo não tem camadas MTP.');
  for(const field of fieldsFor(c.engine)) validateField(field,settings[field.key],ctx);
  if(c.engine==='llamacpp') {
    checkVision(settings,settings.extraArgs);
    const batch=String(settings.batch??''),ubatch=String(settings.ubatch??'');
    if(Number(ubatch)>Number(batch||2048)&&ubatch!=='') throw Error('Microbatch não pode exceder batch.');
    if(QUANTIZED_CACHE.has(String(settings.cacheV||''))&&settings.flash==='off') throw Error('Cache V quantizado exige Flash Attention ligado ou automático.');
    if(DRAFT_SPEC.has(String(settings.specType||''))&&!settings.draftModel) throw Error('Escolha o modelo rascunho para a decodificação especulativa.');
    if(settings.specType==='draft-mtp'&&!settings.draftModel&&knownInfo(c)&&!c.info.nextnLayers) throw Error('Este modelo não tem camadas MTP (draft-mtp).');
  }
  if(c.engine==='vllm') {
    const tp=Number(settings.tensorParallel||1);
    if(tp>1&&knownInfo(c)&&c.info.attentionHeads&&c.info.attentionHeads%tp!==0) throw Error(`O número de GPUs (${tp}) precisa dividir as ${c.info.attentionHeads} cabeças de atenção do modelo.`);
    if(tp>1&&gpuCount(c)!=null&&tp>gpuCount(c)) throw Error(`Só há ${gpuCount(c)} GPU(s) para o paralelismo de tensor.`);
    if(settings.vllmSpec==='mtp'&&knownInfo(c)&&!c.info.nextnLayers) throw Error('Este modelo não tem camadas MTP.');
  }
  return true;
}

// Distribuição manual na GPU: camadas fixas, -cmoe ou --lazy-mode (nos campos ou nos argumentos extras).
// Nesse caso o launcher não passa -fit on nem roda o llama-fit-params, que reorganizaria o que o usuário fixou.
const MANUAL_FLAGS=new Set(['-ngl','--gpu-layers','--n-gpu-layers','-cmoe','--cpu-moe','--lazy-mode']);
// lazyMode e os argumentos extras só valem no servidor: na CLI não desligam o -fit.
function manualPlacement(settings: any,mode='server') {
  const layers=String(settings?.gpuLayers??'').trim();
  if(layers&&layers!=='auto')return true;
  if(String(settings?.cpuMoeAll||'')==='on')return true;
  if(mode!=='server')return false;
  if(String(settings?.lazyMode||'')==='on')return true;
  try{return splitExtraArgs(String(settings?.extraArgs||'')).some(t=>MANUAL_FLAGS.has(t.split('=')[0]));}catch{return false;}
}
// -ngl e -cmoe digitados nos argumentos extras, para a estimativa de memória repetir o que o servidor recebe.
function typedPlacement(settings: any): {ngl?: string; cmoe: boolean; lazy: boolean} {
  let tokens: string[]=[];try{tokens=splitExtraArgs(String(settings?.extraArgs||''));}catch{}
  const out: {ngl?: string; cmoe: boolean; lazy: boolean}={cmoe:false,lazy:false};
  tokens.forEach((t,i)=>{const [flag,inline]=t.split('=');
    if(['-ngl','--gpu-layers','--n-gpu-layers'].includes(flag)){const v=inline??tokens[i+1];if(v&&/^(all|auto|\d{1,4})$/.test(v))out.ngl=v==='all'||v==='auto'?'999':v;}
    if(flag==='-cmoe'||flag==='--cpu-moe')out.cmoe=true;
    if(flag==='--lazy-mode')out.lazy=true;});
  return out;
}
function visionOnCpu(extra: any): boolean {try{return splitExtraArgs(String(extra||'')).includes('--no-mmproj-offload');}catch{return false;}}
function checkVision(settings: any,extra: any): void {
  if(settings?.vision==='on'&&visionOnCpu(extra))throw Error('Leitura de imagens está em Ligada na GPU, mas os argumentos extras têm --no-mmproj-offload, que a põe na CPU. Apague esse argumento ou escolha Ligada na CPU.');
}
// Onde fica o leitor de imagens (mmproj): 'gpu', 'cpu' ou 'off'. Em automático, o Principal o carrega e o Revisor não.
// extra: argumentos digitados da função (no Principal, os do perfil). --no-mmproj-offload neles põe o leitor na CPU.
function visionMode(model: any,settings: any,role='main',extra: any=role==='main'?settings?.extraArgs:''): 'gpu'|'cpu'|'off' {
  if(!model?.projector)return 'off';
  const value=String(settings?.vision??'').trim();
  if(value==='off'||!value&&role!=='main')return 'off';
  return value==='cpu'||visionOnCpu(extra)?'cpu':'gpu';
}
function visionArgs(model: any,settings: any,role='main',extra?: any): string[] {
  const typed=extra===undefined&&role==='main'?settings?.extraArgs:extra,mode=visionMode(model,settings,role,typed);
  return mode==='off'?[]:['--mmproj',model.projector,...(mode==='cpu'&&!visionOnCpu(typed)?['--no-mmproj-offload']:[])];
}
// Argumentos do llama.cpp. mode: 'server' | 'cli' | 'fit' (llama-fit-params aceita só as opções comuns).
function llamaArgs(settings: any,mode='server') {
  const a: string[]=[];let extra: string[]=[];
  const typed=mode==='server'&&settings?.extraArgs?splitExtraArgs(settings.extraArgs):[];
  // Sem um tipo draft-*, o -md carregaria o rascunho à toa (e o motor poderia passar a usá-lo).
  const drafting=String(settings?.specType||'').startsWith('draft-')||typed.some(t=>t.split('=')[0]==='--spec-type');
  for(const field of fieldsFor('llamacpp')) {
    const value=settings?.[field.key];
    if(isAuto(field,value)) continue;
    if(field.modes&&!field.modes.includes(mode)) continue;
    if(mode==='fit'&&['threads','threadsBatch','specType','draftModel','draftMax','loadMode','lazyMode'].includes(field.key)) continue;
    const text=String(value).trim();
    if(field.kind==='toggle') {
      if(field.key==='kvUnified') a.push(text==='on'?'-kvu':'-no-kvu');
      else if(text==='on') a.push(field.flag);
      continue;
    }
    if(field.key==='specType'&&text==='none') continue;
    if(['draftModel','draftMax'].includes(field.key)&&!drafting) continue;
    if(field.key==='extraEnv'||field.key==='vision') continue;
    if(field.key==='extraArgs') {extra=splitExtraArgs(text);continue;}
    if(REASONING_KEYS.includes(field.key)) continue;
    a.push(field.flag,text);
  }
  if(mode!=='fit') a.push(...reasoningArgs(settings,typed));
  // Fração de CPU automática do cache MoE: o padrão do llama.cpp é 0, mas com os especialistas em mmap
  // (não fixados) a CPU costuma calcular as faltas mais rápido do que o PCIe as envia.
  if(mode!=='fit'&&Number(settings?.moeCacheMib)>0) {
    const shareField=fieldsFor('llamacpp').find(f=>f.key==='moeCacheCpuShare');
    if(isAuto(shareField,settings?.moeCacheCpuShare)) a.push('--moe-cache-cpu-share',autoMoeCpuShare(settings));
  }
  return [...a,...extra];
}
// Especialistas fixados na memória (-lm none, mlock, dio): a GPU os envia na velocidade total do PCIe.
const PINNED_LOAD_MODES=new Set(['none','mlock','dio']);
function autoMoeCpuShare(settings: any) {return PINNED_LOAD_MODES.has(String(settings?.loadMode||'').trim())?'0':'0.95';}
function vllmArgs(settings: any) {
  const a: string[]=[];
  for(const field of fieldsFor('vllm')) {
    const value=settings?.[field.key];
    if(isAuto(field,value)||field.key==='vllmSpec'||field.key==='vllmSpecTokens'||field.key==='context') continue;
    const text=String(value).trim();
    if(field.key==='prefixCaching') {a.push(text==='on'?'--enable-prefix-caching':'--no-enable-prefix-caching');continue;}
    if(field.kind==='toggle') {if(text==='on')a.push(field.flag);continue;}
    a.push(field.flag,text);
  }
  const method=String(settings?.vllmSpec||'');
  if(method&&method!=='none') {
    const tokens=Number(settings.vllmSpecTokens)||(method==='mtp'?1:3);
    const config: Record<string, any>={method,num_speculative_tokens:tokens};
    if(method==='ngram') Object.assign(config,{prompt_lookup_max:4,prompt_lookup_min:2});
    a.push('--speculative-config',JSON.stringify(config));
  }
  return a;
}
// Campos que vão na cópia da configuração, não na linha de comando do servidor.
const STRATA_COPY=new Set(['strataEngine','strataEnv','strataVision',...Object.keys(strataRun.ARG_FIELDS)]);
function strataArgs(settings: any,options: string[]=[]) {
  const a: string[]=[];
  for(const field of fieldsFor('strata')) {
    const value=settings?.[field.key];
    if(isAuto(field,value)||STRATA_COPY.has(field.key)||!options.includes(field.flag)) continue;
    a.push(field.flag,String(value).trim());
  }
  return a;
}

// Basalt e NInfer: cada campo preenchido vira a opção dele; o contexto e as sessões ficam com o serverCommand.
function blackwellArgs(engine: string,settings: any) {
  const a: string[]=[];
  for(const field of fieldsFor(engine)) {
    const value=settings?.[field.key];
    if(field.key==='context'||isAuto(field,value)) continue;
    const text=String(value).trim();
    if(field.kind==='toggle') {if(text==='on')a.push(field.flag);continue;}
    if(field.key==='ninferSpec'&&text==='none') continue;
    if(field.key==='ninferDraftTokens'&&['','none'].includes(String(settings?.ninferSpec??'').trim())) continue;
    a.push(field.flag,text);
  }
  return a;
}
const basaltArgs=(settings: any)=>blackwellArgs('basalt',settings);
const ninferArgs=(settings: any)=>blackwellArgs('ninfer',settings);

// Valores automáticos que dá para conhecer sem rodar o motor. fit = saída do llama-fit-params já lida.
function autoValues(c: Ctx,fit: any=null) {
  const out: Record<string, {value: string; source: string}>={};
  const put=(key: string,value: unknown,source: string)=>{if(value!==null&&value!==undefined&&value!=='')out[key]={value:String(value),source};};
  const info=knownInfo(c)?c.info:{};
  const physical=c.hw?.physicalCores||null;
  if(c.engine==='llamacpp') {
    put('gpuLayers',fit?.ngl==='all'?'todas':fit?.ngl,'ajuste automático (fit)');
    if(fit?.ctx)put('context',fit.ctx,'ajuste automático (fit)');else put('context',info.contextLength,'contexto de treino do modelo');
    put('fitCtx',4096,'padrão do llama.cpp');put('fitTarget',1024,'padrão do llama.cpp');
    put('device',c.devices?.length?c.devices.map(d=>d.name).join(','):null,'todos os dispositivos');
    put('splitMode','layer','padrão do llama.cpp');put('tensorSplit',fit?.ts||'proporcional à memória livre',fit?.ts?'ajuste automático (fit)':'padrão do llama.cpp');
    put('noKvOffload','off','padrão do llama.cpp');put('loadMode','auto (mmap)','padrão do llama.cpp');
    if(info.expertCount>0)put('cpuMoe',fit?fit.cpuMoe??0:null,'ajuste automático (fit)');
    put('moeCacheMib',0,'desligado');
    put('moeCacheCpuShare',autoMoeCpuShare(c.settings),PINNED_LOAD_MODES.has(String(c.settings?.loadMode||'').trim())?'especialistas fixados na memória':'especialistas em mmap (escolha do launcher)');put('cpuFfn',0,'padrão do llama.cpp');
    put('threads',physical,'núcleos físicos');put('threadsBatch',c.settings?.threads||physical,'igual às threads de geração');
    put('batch',2048,'padrão do llama.cpp');put('ubatch',512,'padrão do llama.cpp');
    put('cacheK','f16','padrão do llama.cpp');put('cacheV','f16','padrão do llama.cpp');put('flash','auto','o llama.cpp liga quando o backend suporta');
    put('swaFull','off','padrão do llama.cpp');put('ctxCheckpoints',32,'padrão do llama.cpp');put('cacheReuse',0,'desligado');
    put('effort','padrão do modelo','template');put('reasoningBudget','sem limite','padrão do llama.cpp');put('kvUnified','off','o launcher fixa as sessões');if(visionOnCpu(c.settings?.extraArgs))put('vision','cpu','--no-mmproj-offload nos argumentos extras');else put('vision','on','só no Principal');put('specType','none','padrão do llama.cpp');put('draftMax',3,'padrão do llama.cpp');
  }
  if(c.engine==='vllm') {
    put('context',info.contextLength,'max_position_embeddings do modelo');put('gpuMemoryUtilization','memória livre após o aquecimento','cache KV extensível do vLLM 0.34');
    put('kvCacheDtype',info.dtype?`auto (${info.dtype})`:'auto','tipo do modelo');put('cpuOffloadGb',0,'padrão do vLLM');put('kvOffloadGb',0,'padrão do vLLM');
    put('maxNumBatchedTokens','o vLLM decide','padrão do vLLM');put('prefixCaching','on','padrão do vLLM');put('enforceEager','off','padrão do vLLM');
    put('dtype',info.dtype?`auto (${info.dtype})`:'auto','config.json');put('tensorParallel',1,'padrão do vLLM');put('expertParallel','off','padrão do vLLM');
    put('vllmSpec','none','desligado');put('vllmSpecTokens',val(c,'vllmSpec')==='mtp'?info.nextnLayers||1:3,'padrão do launcher');
  }
  if(c.engine==='basalt') {
    put('context',8192,'padrão do Basalt');put('basaltKv','fp16','padrão do Basalt (int8 é o recomendado)');put('basaltKvResident',0,'todo o KV na VRAM');
    put('basaltPleIo','direct','padrão do Basalt');put('basaltRamReserve',2048,'padrão do Basalt');put('basaltDrafter','escolha do Basalt para o modelo','padrão do Basalt');
    put('basaltSpec','padrão do modelo','padrão do Basalt');put('basaltVision','off','padrão do Basalt');
  }
  if(c.engine==='ninfer') {
    put('ninferKv','padrão do NInfer','padrão do NInfer');put('ninferCapacity','auto','padrão do NInfer');put('ninferSpec','none','desligado');put('ninferVision','off','padrão do NInfer');
  }
  if(c.engine==='strata') {
    for(const key of Object.keys(strataRun.ARG_FIELDS))put(key,strataRun.valueOf(info.args,key)||'padrão do motor',strataRun.valueOf(info.args,key)?'configuração do modelo':'padrão do motor');
    put('strataEnv',Object.entries(info.env||{}).map(([k,v])=>`${k}=${v}`).join(';')||'nenhuma','configuração do modelo');put('strataBudget',info.budget||'sem limite','configuração do modelo');
    if(info.vision)put('strataVision',info.vision.gpu?'on':'cpu','configuração do modelo');
    put('strataEngine','a da configuração','pasta do modelo');
    put('strataGpu',info.gpu??'0','configuração do Strata');put('strataMaxQueue','sem limite','padrão do Strata');
    put('strataIdleUnload','nunca','padrão do Strata');put('strataMinFreeVram','sempre carrega','padrão do Strata');
  }
  return out;
}

// Esquema pronto para a interface: campos do motor, aplicáveis ou não (com o motivo), e valores automáticos.
function schemaFor(c: Ctx,fit: any=null) {
  const autos=autoValues(c,fit);
  const fields=fieldsFor(c.engine).map(field=>{
    const reason=field.when?field.when(c):null;
    return {key:field.key,group:field.group,label:field.label,flag:field.flag,kind:field.kind,min:field.min,max:field.max,step:field.step,
      options:optionsOf(field,c),hint:field.hint||null,applicable:!reason,reason,auto:autos[field.key]||null,
      serverOnly:!!field.modes&&!field.modes.includes('cli')};
  });
  return {engine:c.engine,version:PROFILE_VERSION,fields,info:c.info||null,readOnly:readOnlyInfo(c)};
}
function readOnlyInfo(c: Ctx) {
  const info=knownInfo(c)?c.info:null;const rows: {label: string; value: string}[]=[];
  if(!info) return rows;
  if(c.engine==='llamacpp') {
    rows.push({label:'Arquitetura',value:info.architecture||'—'});
    if(info.blockCount)rows.push({label:'Camadas',value:String(info.blockCount)});
    if(info.contextLength)rows.push({label:'Contexto de treino',value:String(info.contextLength)});
    rows.push({label:'Tipo',value:[info.expertCount>0?`MoE (${info.expertUsedCount}/${info.expertCount} especialistas)`:'denso',info.slidingWindow?`SWA ${info.slidingWindow}`:'',info.recurrent?'híbrido/recorrente':'',info.nextnLayers?`MTP ${info.nextnLayers}`:''].filter(Boolean).join(' · ')});
  }
  if(c.engine==='vllm') {
    rows.push({label:'Arquitetura',value:info.architecture||'—'});
    if(info.quantization)rows.push({label:'Quantização',value:info.quantization});
    if(info.contextLength)rows.push({label:'Contexto máximo',value:String(info.contextLength)});
    rows.push({label:'Tipo',value:[info.expertCount>0?`MoE (${info.expertCount} especialistas)`:'denso',info.nextnLayers?`MTP ${info.nextnLayers}`:''].filter(Boolean).join(' · ')});
  }
  if(c.engine==='strata') {
    if(info.modelName)rows.push({label:'Modelo',value:String(info.modelName)});
    if(info.gpu)rows.push({label:'GPU da configuração',value:info.gpu});
    if(info.parallel)rows.push({label:'Sessões da configuração',value:String(info.parallel)});
    if(info.args?.length)rows.push({label:'Argumentos do motor',value:info.args.join(' ')});
  }
  return rows;
}

// Saída do llama-fit-params: "-c 32768 -ngl 49 [-ts 3,1] [-ot "blk\.30\.ffn_(...)_exps=CPU,..."]".
function parseFitOutput(text: string,blockCount: number | null=null) {
  const line=String(text||'').split(/\r?\n/).map(l=>l.trim()).filter(l=>/^-c \d+ -ngl -?\d+/.test(l)).pop();
  if(!line) return null;
  // -ngl -1 = todas as camadas (o modelo inteiro coube na GPU).
  const ctx=Number(/-c (\d+)/.exec(line)[1]),nglValue=Number(/-ngl (-?\d+)/.exec(line)[1]),ngl=nglValue<0?'all':String(nglValue);
  const ts=/-ts ([\d,]+)/.exec(line)?.[1]||null;
  const ot=/-ot "([^"]*)"/.exec(line)?.[1]||'';
  let cpuMoe=0;
  if(ot) {
    const layers=new Set<number>();let all=false;
    for(const entry of ot.split(',')) {
      if(!/exps/.test(entry)||!/=CPU/i.test(entry)) continue;
      const one=/blk\\?\.(\d+)\\?\./.exec(entry);
      if(one)layers.add(Number(one[1]));else if(/blk\\?\.\\d\+/.test(entry))all=true;
    }
    cpuMoe=all?(blockCount||layers.size):layers.size;
  }
  return {ctx,ngl,ts,ot:ot||null,cpuMoe};
}
// Saída do "llama-server --list-devices": "  CUDA0: NVIDIA GeForce RTX 4070 (12281 MiB, 11000 MiB free)".
// GPU integrada (memória compartilhada com a RAM e, quase sempre, a placa que desenha a tela). Pelo nome, quando o
// motor não informa: AMD "Radeon(TM) Graphics", Radeon 680M/780M/890M e Vega N Graphics; Intel UHD, Iris, HD Graphics
// e "Intel(R) Graphics"/"Arc(TM) Graphics" sem número de modelo. CUDA fica de fora.
const INTEGRATED_NAME=/\bintegrated\b|(?:^|\s)(?:AMD\s+)?Radeon(?:\(TM\))?\s+(?:Graphics|\d{3}M|Vega\s+\d+\s+Graphics)\b|\bVega\s+\d+\s+Graphics\b|\bIntel\b.*\b(?:UHD|Iris|HD\s+Graphics)\b|^Intel\(R\)\s+(?:Arc\(TM\)\s+)?Graphics\b/i;
function isIntegratedGpu(name: string,description: string,uma: boolean|null=null) {
  if(/^(?:cuda|cpu)/i.test(String(name||'')))return false;
  if(uma!==null)return uma;
  return INTEGRATED_NAME.test(String(description||'').trim());
}
// O Vulkan do llama.cpp lista cada placa com "ggml_vulkan: 0 = <nome> (<driver>) | uma: 1 | ..."; uma: 1 é memória unificada.
function vulkanUma(text: string) {
  const uma=new Map<string,boolean>();
  for(const m of String(text||'').matchAll(/ggml_vulkan:\s*(\d+)\s*=.*?\|\s*uma:\s*([01])\b/g))uma.set(`Vulkan${m[1]}`,m[2]==='1');
  return uma;
}
function parseDevices(text: string) {
  const devices=[],uma=vulkanUma(text);
  for(const line of String(text||'').split(/\r?\n/)) {
    const m=/^\s*([A-Za-z][A-Za-z0-9_-]*\d+):\s*(.*?)\s*\((\d+) MiB,\s*(\d+) MiB free\)\s*$/.exec(line);
    if(m&&DEVICE_NAME.test(m[1]))devices.push({name:m[1],description:m[2],totalMiB:Number(m[3]),freeMiB:Number(m[4]),integrated:isIntegratedGpu(m[1],m[2],uma.get(m[1])??null)});
  }
  return devices;
}
// Valores em uso lidos do registro do motor depois que o servidor sobe.
function parseRuntimeLog(engine: string,text: string) {
  const out: Record<string, string>={};
  const last=(re: RegExp)=>{let m=null,x;const g=new RegExp(re.source,re.flags.includes('g')?re.flags:re.flags+'g');while((x=g.exec(text)))m=x;return m;};
  if(engine==='llamacpp') {
    const layers=last(/offloaded (\d+)\/(\d+) layers to GPU/);if(layers)out.gpuLayers=`${layers[1]}/${layers[2]}`;
    const ctx=last(/n_ctx\s*=\s*(\d+)/);if(ctx)out.context=ctx[1];
    const ub=last(/n_ubatch\s*=\s*(\d+)/);if(ub)out.ubatch=ub[1];
    const fa=last(/flash_attn\s*=\s*(\w+)/);if(fa)out.flash=fa[1];
  }
  if(engine==='vllm') {
    const kv=last(/GPU KV cache size:\s*([\d,]+) tokens/);if(kv)out.kvTokens=kv[1].replace(/,/g,'');
    const conc=last(/Maximum concurrency for ([\d,]+) tokens per request:\s*([\d.]+)x/);if(conc){out.context=conc[1].replace(/,/g,'');out.concurrency=conc[2];}
  }
  return out;
}
module.exports={checkVision,visionMode,visionArgs,basaltArgs,ninferArgs,isIntegratedGpu,vulkanUma,manualPlacement,typedPlacement,effortArgs,reasoningArgs,validateReasoning,splitExtraArgs,parseExtraEnv,llamaEnv,MANAGED_ARGS,autoMoeCpuShare,PINNED_LOAD_MODES,parseRuntimeLog,PROFILE_VERSION,CACHE_TYPES,QUANTIZED_CACHE,SPEC_TYPES,VLLM_KV_DTYPES,FIELDS,fieldsFor,isAuto,migrateProfile,validateParams,llamaArgs,vllmArgs,strataArgs,
  autoValues,schemaFor,parseFitOutput,parseDevices};

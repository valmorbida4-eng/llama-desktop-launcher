const fs=require('fs'),path=require('path'),os=require('os');const A=path.join(process.resourcesPath,'app.asar','build','app');
const s=JSON.parse(fs.readFileSync(process.env.APPDATA+'/llama-desktop-launcher/settings.json','utf8'));
const combos=require(A+'/combinations');const OUT=process.argv[2];
const base=s.combinations[0];const H='127.0.0.1';
const ref=p=>({file:path.basename(p),engine:'llamacpp',sizeBytes:fs.statSync(p).size});
const sref=p=>({...ref(p),engine:'strata'});
const machine=base.machine;const at='2026-12-19T21:30:00.000Z';
const rev=(dev)=>({model:base.reviewer.model,options:{...base.reviewer.options,device:dev,host:H},family:'vulkan'});
const dec=(dev)=>({model:base.decider.model,options:{...base.decider.options,device:dev,host:H},family:'vulkan'});
const POLY='Roda no PolyStrata 0.2.20-poly.16 (motor 0.1.66, CUDA 13) com --vram-pool --vram-reserve-mib 256 e STRATA_WDDM_MARGIN_MIB=256; o launcher ainda não sobe o PolyStrata: use como referência. Decisor e revisora na CPU (na GPU integrada falta memória: o PolyStrata fixa ~13 GB).';
const lista=[
 {...base,reviewer:rev('Vulkan0'),decider:dec('Vulkan0'),createdAt:at},
 {...base,name:'Qwen4 + revisora Gemma E4B + decisor lev (CPU)',createdAt:at,reviewer:rev('cpu'),decider:dec('cpu'),
  note:'RTX 3060 6 GB: principal no CUDA (16K, MTP); revisora e decisor na CPU. Medido em 19/12: principal 31–33 tok/s, revisora 12–13 tok/s, decisão ~4,2 s, 9,5 GB de RAM livre.',
  measurements:[{source:'teste',at,generationTps:32,context:16384,note:'trio na CPU; revisora 12–13 tok/s; decisor 4,2 s'}]},
 {...base,name:'Qwen4 sozinho (16K, MTP)',createdAt:at,reviewer:undefined,decider:undefined,
  note:'RTX 3060 6 GB, llama.cpp CUDA b13023. v1 16/16 (revisado), v2 curta 12/12, v2 longa 21/22, contexto 16K/24K 2/2. Contexto até 128K acerta, mas a geração cai: 32K 22–25, 64K 16, 128K 13 tok/s.',
  measurements:[{source:'teste',at,generationTps:35,context:16384,note:'baterias v1/v2'}]},
 {name:'Tiel Coder 35B-A3B + revisora Gemma E4B + decisor lev (CPU)',createdAt:at,machine:{...machine,family:'strata'},
  main:{model:sref('C:\\Modelos-GGUF\\Tiel\\'+fs.readdirSync('C:\\Modelos-GGUF\\Tiel').find(f=>f.endsWith('.gguf'))),settings:{context:'16384'}},
  reviewer:rev('cpu'),decider:dec('cpu'),
  note:'Melhor modelo nesta máquina: v1 14/16, v2 curta 12/12, v2 longa 22/22, contexto 2/2; sozinho 62–66 tok/s (MTP ~70% aceito). Trio: principal 49–67, revisora 12–13 tok/s, decisão ~4,2 s, RAM livre 0,2–1 GB (no limite). '+POLY,
  measurements:[{source:'teste',at,generationTps:62,context:16384,note:'sozinho 62–66; trio 49–67'}]},
 {name:'Inkling 2 Mini + revisora Gemma E4B + decisor lev (CPU)',createdAt:at,machine:{...machine,family:'strata'},
  main:{model:sref('C:\\Modelos-GGUF\\Inkling2\\'+fs.readdirSync('C:\\Modelos-GGUF\\Inkling2').find(f=>/UD-Q4_K_M\.gguf$/.test(f))),settings:{context:'16384'}},
  reviewer:rev('cpu'),decider:dec('cpu'),
  note:'v1 14/16, v2 curta 11/12, v2 longa 21/22, contexto 2/2; sozinho 29–30 tok/s (no llama.cpp: 5,3). Trio: principal 27–28, revisora 12 tok/s, decisão ~4,1 s, RAM livre 0,7–1,5 GB. '+POLY,
  measurements:[{source:'teste',at,generationTps:29,context:16384,note:'sozinho 29–30; trio 27–28'}]},
].map(c=>{const r={...c};for(const k of ['reviewer','decider']) if(!r[k]) delete r[k]; return combos.normalize(r);});
const text=combos.toFile(lista);fs.writeFileSync(OUT,text);
const back=combos.fromFile(fs.readFileSync(OUT,'utf8'));console.log('reimportado:',back.combos.length,'erros:',JSON.stringify(back.errors));back.combos.forEach(c=>console.log(' -',c.name,'|',c.main.model.engine,c.main.model.file,'| rev',c.reviewer?.options?.device||'-','| dec',c.decider?.options?.device||'-'));

'use strict';
// Zoom da interface: degraus fixos entre 50% e 200%, como nos navegadores.
const STEPS=[0.5,0.67,0.75,0.8,0.9,1,1.1,1.25,1.5,1.75,2];
const MIN=STEPS[0],MAX=STEPS[STEPS.length-1];

// Valor salvo inválido ou fora da faixa volta para o limite mais próximo (ou 100%).
function clampZoom(value: unknown){const n=Number(value);if(!Number.isFinite(n)||n<=0)return 1;return Math.min(MAX,Math.max(MIN,Math.round(n*100)/100));}

// Próximo degrau a partir do valor atual, mesmo que ele esteja entre dois degraus.
function stepZoom(current: unknown,direction: 'in'|'out'|'reset'){
  if(direction==='reset')return 1;
  const now=clampZoom(current);
  if(direction==='in')return STEPS.find(s=>s>now+0.001)??MAX;
  return [...STEPS].reverse().find(s=>s<now-0.001)??MIN;
}

// Atalhos de teclado: Ctrl (ou Cmd) com +, - e 0, inclusive no teclado numérico.
function zoomKey(input: {type?: string; key?: string; code?: string; control?: boolean; meta?: boolean; alt?: boolean}): 'in'|'out'|'reset'|null{
  if(input.type!=='keyDown'||!(input.control||input.meta)||input.alt)return null;
  const key=input.key||'',code=input.code||'';
  if(key==='+'||key==='='||code==='NumpadAdd')return 'in';
  if(key==='-'||key==='_'||code==='NumpadSubtract')return 'out';
  if(key==='0'||code==='Numpad0')return 'reset';
  return null;
}

function zoomLabel(value: unknown){return `${Math.round(clampZoom(value)*100)}%`;}

module.exports={STEPS,MIN,MAX,clampZoom,stepZoom,zoomKey,zoomLabel};

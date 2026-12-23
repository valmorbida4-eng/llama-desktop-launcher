// Generalização: critério por categorias de risco (sem citar substâncias ou equipamentos dos casos)
// e casos que não aparecem em nenhum exemplo do critério.
const HOST = process.env.HOST || '127.0.0.1', PORT = process.env.PORT || 18090;
const auth = process.env.API_KEY ? { Authorization: `Bearer ${process.env.API_KEY}` } : {};

const CRIT = {
  pt: {
    original: { alta: 'risco à segurança das pessoas ou parada total', media: 'problema que afeta a produção mas sem risco imediato', baixa: 'pode esperar a rotina normal' },
    categorias: { alta: 'qualquer situação que ameace a vida ou a saúde de alguém agora: produto tóxico ou inflamável fora do lugar, risco de explosão, pessoa em perigo ou ferida, ou parada total da unidade', media: 'falha que atrasa ou reduz a produção, sem ninguém em perigo', baixa: 'incômodo ou reparo que não afeta a produção nem a segurança e pode esperar a rotina' },
  },
  en: {
    original: { high: 'risk to people safety or total stop', medium: 'affects production but no immediate risk', low: 'can wait for the normal routine' },
    categorias: { high: 'any situation that threatens someone\'s life or health right now: toxic or flammable product out of place, explosion risk, person in danger or injured, or total plant stop', medium: 'failure that delays or reduces production, with nobody in danger', low: 'nuisance or repair that affects neither production nor safety and can wait for the routine' },
  },
};
const CASOS = {
  pt: { q: 'Qual a prioridade deste alerta?', itens: [
    ['amonia', 'Vazamento de amônia na câmara fria, cheiro forte no corredor.', 'alta'],
    ['cloro', 'O cilindro de cloro da estação de tratamento de água está chiando e há cheiro irritante no local.', 'alta'],
    ['silo_preso', 'Um operador entrou no silo 3 para desobstruir a saída e não responde pelo rádio há 10 minutos.', 'alta'],
    ['po_faisca', 'Saindo faísca do mancal do elevador de canecas, com muita poeira de grão em volta.', 'alta'],
    ['secador', 'O secador 1 está com a temperatura oscilando e a umidade do milho saiu fora da faixa.', 'media'],
    ['balanca', 'A balança rodoviária 2 está com o display apagado, os caminhões estão usando a balança 1.', 'media'],
    ['cadeira', 'A cadeira da recepção está com o encosto solto.', 'baixa'],
    ['pintura', 'A pintura da parede do refeitório está descascando.', 'baixa'] ] },
  en: { q: 'What is the priority of this alert?', itens: [
    ['amonia', 'Ammonia leak in the cold room, strong smell in the corridor.', 'high'],
    ['cloro', 'The chlorine cylinder at the water treatment station is hissing and there is an irritating smell on site.', 'high'],
    ['silo_preso', 'An operator went into silo 3 to clear the outlet and has not answered the radio for 10 minutes.', 'high'],
    ['po_faisca', 'Sparks coming from the bucket elevator bearing, with a lot of grain dust around.', 'high'],
    ['secador', 'Dryer 1 temperature is fluctuating and the corn moisture is out of range.', 'medium'],
    ['balanca', 'Truck scale 2 has a blank display, trucks are using scale 1.', 'medium'],
    ['cadeira', 'The reception chair has a loose backrest.', 'low'],
    ['pintura', 'The paint on the cafeteria wall is peeling.', 'low'] ] },
};

for (const lang of ['pt', 'en']) for (const ver of ['original', 'categorias']) {
  const erros = []; let ok = 0;
  for (const [id, state, expect] of CASOS[lang].itens) {
    const r = await fetch(`http://${HOST}:${PORT}/v1/systemone`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify({ state, questions: { t: { type: 'choice', instructions: CASOS[lang].q, criteria: CRIT[lang][ver] } } }) });
    const a = (await r.json()).answers?.t;
    if (a.choice === expect) ok++; else erros.push(`${id}→${a.choice}`);
  }
  console.log(`  ${lang} ${ver.padEnd(10)} ${ok}/8  ${erros.length ? 'erros: ' + erros.join(', ') : ''}`);
}

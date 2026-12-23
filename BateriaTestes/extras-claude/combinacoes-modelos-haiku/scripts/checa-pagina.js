// Verificação automática da página de busca de preços. Rodar no console da página aberta (ou pelo navegador do teste).
// Devolve um objeto com cada requisito e a nota (requisitos cumpridos / 7).
(async () => {
  const espera = () => new Promise((r) => setTimeout(r, 150));
  const vis = () => [...document.querySelectorAll('.produto')].filter((e) => e.offsetParent !== null && getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden');
  const nomeDe = (e) => ((e.querySelector('.nome') || e).textContent || '').trim();
  // Lê 'R$ 1.234,56' e também 'R$ 1234.56' (o formato errado é cobrado só no requisito de formato).
  const precoDe = (e) => { const t = ((e.querySelector('.preco') || {}).textContent || '').replace(/[^\d,.]/g, ''); return /,\d{1,2}$/.test(t) ? parseFloat(t.replace(/\./g, '').replace(',', '.')) : parseFloat(t.replace(/,/g, '')); };
  const dispara = (el, v) => { el.value = v; for (const ev of ['input', 'change', 'keyup']) el.dispatchEvent(new Event(ev, { bubbles: true })); };
  const r = {};
  const b = document.getElementById('busca'), pm = document.getElementById('preco-max'), o = document.getElementById('ordenar');
  r.campos = !!(b && pm && o);
  const todos = vis(); r.produtos = todos.length; r.dez_produtos = todos.length >= 10;
  r.formato_preco = todos.length > 0 && todos.every((e) => /R\$\s?\d{1,3}(\.\d{3})*,\d{2}/.test((e.querySelector('.preco') || {}).textContent || ''));
  const base = todos.map((e) => ({ nome: nomeDe(e).toLowerCase(), preco: precoDe(e) }));
  if (r.campos && todos.length) {
    // Busca: primeira palavra do primeiro produto, em maiúsculas (a busca não deve diferenciar).
    const termo = base[0].nome.split(/\s+/)[0];
    dispara(b, termo.toUpperCase()); await espera();
    const esperado = base.filter((x) => x.nome.includes(termo)).length, v1 = vis();
    r.busca = v1.length === esperado && v1.every((e) => nomeDe(e).toLowerCase().includes(termo));
    dispara(b, ''); await espera();
    // Preço máximo: mediana dos preços.
    const lim = base.map((x) => x.preco).toSorted((a, c) => a - c)[Math.floor(base.length / 2)];
    dispara(pm, String(lim)); await espera();
    const v2 = vis(); r.preco_max = v2.length === base.filter((x) => x.preco <= lim).length && v2.every((e) => precoDe(e) <= lim);
    dispara(pm, ''); await espera();
    // Ordenação.
    dispara(o, 'asc'); await espera(); const asc = vis().map(precoDe);
    dispara(o, 'desc'); await espera(); const desc = vis().map(precoDe);
    r.ordenar = asc.length === base.length && asc.every((x, i) => i === 0 || asc[i - 1] <= x) && desc.every((x, i) => i === 0 || desc[i - 1] >= x) && asc[0] !== desc[0];
    // Mensagem de vazio.
    dispara(b, 'zzqqxxkk'); await espera();
    r.vazio = vis().length === 0 && document.body.innerText.includes('Nenhum produto encontrado');
    dispara(b, ''); await espera();
  }
  const req = ['campos', 'dez_produtos', 'formato_preco', 'busca', 'preco_max', 'ordenar', 'vazio'];
  r.nota = req.filter((k) => r[k] === true).length + '/' + req.length;
  return r;
})();

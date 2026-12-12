# Auditoria de interface com práticas do Impeccable

Data: 2026-12-12  
Escopo: interface Electron do Llama Desktop Launcher.  
Estado: plano executável com evidências estruturais; não é um laudo de execução
manual das telas.

## Por que aplicar

O Impeccable é uma referência de revisão de design de interface, não um novo
framework de interface. Este projeto já tem escolhas próprias que devem ser
preservadas: Electron com HTML/CSS/TypeScript, identidade visual verde, fonte
Inter, temas Sistema/Claro/Escuro, tokens CSS e quatro áreas principais (Llama,
Modelos, Monitor e Configurações). Esta matriz transforma a referência em uma
revisão focalizada do produto.

## Evidências atuais no código

- `src/index.html`: `<html lang="pt-BR">`, cabeçalho, navegação principal com
  rótulo acessível e áreas principais separadas por seções.
- `src/style.css`: `color-scheme: light dark`, `light-dark()` para pares de
  cores, `data-theme` para os temas fixos e fonte Inter com fallback para Segoe
  UI/Arial.
- A árvore HTML inclui chamadas a tarefas longas, escolhas de modelos/motores,
  estados vazios/ajuda e saídas de erro em diferentes seções; cada fluxo precisa
  de inspeção visual e teclado no app executando.

## Matriz para a próxima revisão visual

| Área | Exercício | Critério de aceite |
| --- | --- | --- |
| Llama | Sem motor/modelo, modelo selecionado, servidor iniciando/ativo/erro | Próxima ação é evidente; estado é textual e não depende só de cor; nenhum botão contradiz o estado |
| Modelos | Catálogo sem resultado, busca, filtros, ficha e download | Busca e filtros são fáceis de descobrir; rótulos e comandos cabem na largura mínima suportada |
| Monitor | Serviço parado, inicialização, uso ativo, erro e atualização | Atividade recente tem hierarquia; progresso e cancelamento ficam juntos; erros indicam como recuperar |
| Configurações | Navegação entre seções, formulário inválido, alterações pendentes e salvamento | Cabeçalho da seção permanece claro; validação fica junto do campo; confirmação de descarte é explícita |
| Tema | Sistema, Claro e Escuro em cada uma das áreas acima | Texto, foco, campos, badges e alertas mantêm contraste e significado nos três modos |
| Teclado | Percorrer header, navegação, cartões, formulários, diálogos e ações | Ordem segue a leitura; foco visível; `Esc` fecha diálogo quando aplicável; foco volta ao disparador |
| Largura | Tela larga e janela reduzida até o mínimo suportado | Sem rolagem horizontal inesperada, colisão, rótulo oculto ou botão inacessível |
| Acessibilidade | Leitura de títulos, nomes dos controles, status e alertas | Preferir controles HTML nativos; nomes e estados ARIA correspondem ao comportamento real; anúncios apenas para mudanças relevantes |

## Procedimento

1. Rodar o launcher de desenvolvimento e registrar os estados inicial, vazio,
   carregando, sucesso e erro em cada fluxo crítico.
2. Verificar as oito linhas da matriz, em Sistema/Claro/Escuro e na largura
   mínima suportada. Usar capturas apenas para registrar os achados confirmados.
3. Para cada achado, escrever `tela / estado / elemento / impacto / evidência /
   correção sugerida`, classificando bloqueio, usabilidade ou acabamento.
4. Corrigir um fluxo por vez, preservar o comportamento de negócio, e validar a
   área alterada. Não fazer uma troca de cores ou layout global só para copiar
   outra marca.
5. Se uma mudança envolver navegação, contraste, diálogo, foco ou formulário,
   consultar primeiro o Modern Web Guidance. As recomendações recuperadas para
   esta revisão foram: semântica HTML nativa, rótulos e estados fiéis, foco
   visível e não encoberto, movimentação previsível do foco, controles e erros
   acessíveis; diálogo modal usa foco confinado e uma ação visível de fechar.

## Limites desta rodada

- Nenhum ajuste visual foi aplicado ao launcher; o CSS atual é denso/minificado,
  então precisa ser lido com a tela executando antes de qualquer patch.
- Não há capturas do launcher nesta revisão; as capturas HyperFrames são apenas
  da demonstração do Voz.
- O banner “Remix any video / Download free for Windows” da captura do usuário
  é uma promoção dentro do HyperFrames. Não pertence à interface do launcher e
  não deve entrar nesta auditoria.
- O alerta de lint no preview da demo Voz é da estrutura editável do cartão
  ilustrativo; a validação atual não reporta erro de composição, runtime,
  layout ou contraste. Veja `Voz/docs/fluxo-demo-video.md`.

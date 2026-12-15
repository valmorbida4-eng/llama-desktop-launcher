# Combinações de modelos — desenho

## Intenção

Guardar o que funcionou numa máquina — 1, 2 ou 3 modelos (Principal, Decisor, Revisor), cada um com motor e
parâmetros otimizados — e voltar a isso num clique. As combinações testadas no Colab (L4 22,5 GB, T4 15 GB)
precisam servir também no PC, então uma combinação viaja entre máquinas como arquivo.

## Objetivos

- Salvar a configuração atual dos papéis em uso como uma **combinação** com nome e nota livre.
- Aplicar uma combinação: preenche o Principal (modelo, motor, perfil), o Decisor e o Revisor; papel ausente fica desligado.
- *Iniciar tudo*: sobe os papéis da combinação na ordem Principal → Decisor → Revisor.
- Exportar combinações escolhidas num único `.json`; importar de um `.json`, também escolhendo quais.
- Funcionar entre máquinas: modelos achados pelo nome do arquivo, não pelo caminho.

## Não objetivos

- Sincronizar pela nuvem ou com outros usuários.
- Baixar modelos ausentes automaticamente (o launcher só mostra o que falta e, quando souber, de onde vem).
- Substituir os perfis por modelo e motor (`engineProfiles`): a combinação os usa, não os elimina.

## Anti-objetivos (falha mesmo que funcione)

- Aplicar ou importar apagar um perfil existente sem perguntar.
- O arquivo exportado levar caminhos absolutos como identidade do modelo, tokens, a chave da API do servidor
  (`server-api-key.txt`) ou o token da API de controle.
- Uma combinação de 1 ou 2 modelos se comportar diferente de uma de 3 além do papel desligado.

## Abordagens consideradas

| Abordagem | Como | Troca |
|---|---|---|
| **A. Combinação com cópia completa dos ajustes** (escolhida) | Cada combinação guarda, por papel, a identidade do modelo, o motor e uma cópia dos ajustes. | Viaja entre máquinas e não muda se o perfil do modelo mudar depois. Duplica dados (pequenos). |
| B. Combinação que só aponta para perfis existentes | Guarda modelo + tipo de motor; os ajustes vêm de `engineProfiles`. | Leve, mas quebra noutra máquina (o perfil não existe lá) e muda sozinha quando o perfil muda. |
| C. Exportar o `settings.json` inteiro | Copia a configuração toda. | Simples, mas leva caminhos, chaves e tudo o mais; não escolhe o que levar. |

O usuário escolheu levar entre máquinas e aprovou o desenho A.

## O que o usuário vê

Na tela Llama, acima dos cartões de papéis, uma faixa **Combinação**:

```
Combinação: [ L4 · Qwen 35B + Kev-4B + Inkling  ▾ ]  [Aplicar] [Iniciar tudo]
            [Salvar atual…] [Exportar…] [Importar…] [Excluir]
            Nota: L4 22 GB, contexto 512k, 41 tok/s
```

- **Salvar atual…**: pede nome e nota. Guarda os papéis que estão configurados agora (Principal sempre; Decisor e
  Revisor se houver modelo escolhido). Nome repetido → pergunta se substitui.
- **Aplicar**: confere os modelos nesta máquina e preenche os três cartões. Se o perfil do Principal para aquele
  modelo e motor já existe e é diferente, pergunta antes de substituí-lo. Papel sem modelo na combinação fica desligado.
- **Iniciar tudo**: aplica (se ainda não aplicada) e sobe Principal, depois Decisor, depois Revisor, cada um só
  depois do anterior ficar pronto. Para no primeiro erro e diz qual papel falhou.
- **Exportar…**: lista as combinações com caixas, **todas marcadas**; gera um único `.json` com as marcadas.
- **Importar…**: lê um `.json`, lista as combinações dele com caixas (todas marcadas) e, ao lado de cada uma, se os
  modelos foram encontrados aqui. Nome já existente → pergunta: substituir ou salvar como cópia ("nome (2)").
- **Excluir**: remove a combinação selecionada, com confirmação. Não mexe nos perfis por modelo.

Modelo ausente nesta máquina: a combinação aparece com aviso "faltam: <arquivo>" e o botão Aplicar fica desligado
para ela; se a combinação trouxer a origem (URL do Hugging Face), o aviso mostra o link.

## Regras

**Identidade do modelo.** Por papel: nome do arquivo (ou da pasta, no vLLM, ou o `strata-*.json`), tamanho em bytes
quando conhecido, e origem opcional (URL). Na aplicação, procura entre os modelos já listados pelo launcher o de
mesmo nome (sem diferenciar maiúsculas); se houver mais de um, prefere o de mesmo tamanho; se ainda houver mais de
um, pergunta qual. Nunca usa o caminho salvo como identidade; o caminho absoluto não vai para o arquivo exportado.

**Motor.** Guarda o tipo (`llamacpp`, `vllm`, `strata`) e, no llama.cpp, a família (CUDA, Vulkan, CPU…) e a versão
(build) de origem, só como informação. Ao aplicar, os ajustes vão para o perfil do modelo na família indicada, se
ela estiver instalada aqui; senão, vão para a família atual sem o campo de dispositivo (`device`), com aviso
"combinação feita em CUDA, aplicada em Vulkan: confira o dispositivo".

**Ajustes.** Principal: o perfil completo do modelo e motor (os mesmos campos de `engineProfiles`, inclusive
argumentos extras). Decisor e Revisor: modelo, dispositivo, contexto e, no Revisor, `fit`, `cpuMoe` e
`moeCacheMib` e o motor por papel. Os valores passam pela mesma validação de hoje (`validateSettings`,
`validateOptions`) ao importar e ao aplicar; uma combinação inválida é recusada com a mensagem da validação.

**Máquina de origem** (pedido do usuário). Guarda, como informação, os recursos da máquina onde foi salva: sistema
e arquitetura, CPU (modelo, núcleos físicos e lógicos), RAM total, GPU (nome) e VRAM, motor e build do llama.cpp.
Vem de `core.detectHardware()` e `gpuDetails()`. Ao aplicar numa máquina com menos VRAM ou RAM, avisa ("feita para
22,5 GB de VRAM, esta tem 15 GB"); não bloqueia. A tela mostra a máquina de origem junto da nota.

**Dados de teste** (pedido do usuário). Cada combinação tem uma lista de medições: data, origem (`autotuning`,
`teste` ou `manual`), tok/s de prompt e de geração, contexto usado, aceitação do rascunho quando houver, e uma nota.
Ao salvar, entra o melhor resultado do último autotuning do Principal nesta sessão, se houver (o launcher guarda em
memória o resultado de `tune` por modelo). O usuário pode acrescentar uma medição à mão (botão *Anotar medição*).
As medições viajam no arquivo exportado.

**Dados de uso** (pedido do usuário). Por combinação, nesta máquina: quantas vezes foi aplicada e iniciada, e a
data do último uso. São locais: não vão para o arquivo exportado (o uso é de cada máquina).

**Formato do arquivo.** JSON com `formato: "llama-launcher-combinacoes"`, `versao: 1` e a lista `combinacoes`.
Importar recusa outro formato ou versão maior que a conhecida. Campos desconhecidos são ignorados.

**Guarda local.** `settings.json` ganha `combinations` (lista). Mesma regra de hoje: o launcher grava; editar o
arquivo à mão só com o launcher fechado.

## Restrições

- Electron + TypeScript, testes `node:test` (`npm test`), `tsc --noEmit` limpo.
- Toda a regra (montar, validar, achar modelos, formatar o arquivo) fica no processo principal, em módulo próprio
  testável; a tela só mostra e chama IPC.
- Diálogos de arquivo pelo `dialog` do Electron; nenhum caminho vindo da tela é usado sem validação.
- SemVer: recurso novo → versão MINOR (0.27.0).

## Chamadas minhas (o usuário pode corrigir)

- Exportar e importar com lista de caixas, todas marcadas por padrão, num único arquivo.
- Modelo ausente desliga Aplicar só para aquela combinação, em vez de aplicar parcialmente.
- Família de motor ausente → aplica na atual sem `device`, com aviso.
- Aviso, sem bloqueio, quando a VRAM ou a RAM daqui é menor que a de origem.
- Dados de uso ficam só na máquina; medições e máquina de origem viajam no arquivo.

## Para quem constrói decidir

- Nome do módulo e dos canais IPC; layout exato da faixa (seguir o estilo atual da tela Llama).
- Como esperar "pronto" de cada papel no *Iniciar tudo* (reusar o estado que a tela já acompanha).
- Texto exato das mensagens, mantendo o tom das atuais.

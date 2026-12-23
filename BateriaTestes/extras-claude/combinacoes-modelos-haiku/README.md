# Combinações de modelos (chat, decisor e revisor) e Claude Haiku

Testes de 02 a 04/12/2026 dos três papéis do launcher trabalhando juntos: **chat** (GPU), **decisor** (`/v1/systemone`, CPU)
e **revisor** (CPU). O objetivo foi achar a melhor combinação para uso real e comparar com o Claude Haiku (esforço medium)
em cada papel. O relatório completo está em [`relatorio.html`](relatorio.html).

## Máquina do teste

| Item | Valor |
|---|---|
| CPU | AMD Ryzen 7 6800H (8 núcleos / 16 threads) |
| RAM | 32 GB DDR5-4800 |
| GPU | NVIDIA GeForce RTX 3060 Laptop, 6 GB VRAM (driver 616.87); Radeon 680M integrada não usada |
| Disco | SSD NVMe 1 TB |
| Sistema | Windows 11 Pro 25H2 (build 26200) |
| Launcher | 0.17.1 |
| Motores | llama.cpp b12359 (CUDA 12.4 para o chat, CPU para decisor e revisor); b11514 nos testes antigos de decisores |
| Haiku | `claude-haiku-5-5`, esforço medium, via CLI do Claude Code 2.1.327 |

## Resultado em resumo

| Pergunta | Resposta |
|---|---|
| Melhor combinação local | **Jan-Nano (chat) + d3-nano (decisor) + regra fixa de prioridade + testes executáveis para código**: tipo 14/14, prioridade 6/6 com a regra, código 4/4, ~7 s por pedido, 21 s para 3 ao mesmo tempo. |
| Melhor decisor | **Haiku**: 6/6 nas prioridades sem a regra e 14/14 nos tipos, ~4,5 s. Entre os locais, d3-nano (rápido) e lev (mais preciso sozinho, mas ~13 s com o chat carregado). |
| Código complexo | Só o **Haiku** resolveu a Torre de Hanói com 5 torres e 8 discos no ótimo (23 movimentos) e fez a página de busca de preços com os 7 requisitos, nas duas tentativas. Jan-Nano: Hanói inválida, página 6/7. Coder: Hanói com erro, página 1/7 e 4/7. |
| Revisor | Nenhum serve de barreira sozinho. Em Hanói, Coder e Haiku acertaram 6/6; o Jan-Nano reprova tudo. Em erros sutis, o Coder deixa passar e o Haiku acha o erro no motivo mas às vezes escreve o veredito oposto. |
| Prioridade de segurança | Sem a regra fixa, todo decisor local errou algum alerta de vida (faísca, cloro, operador preso). Com a regra, 6/6 em todas as combinações. |

## Arquivos

| Pasta / arquivo | Conteúdo |
|---|---|
| `scripts/decisor.mjs` | Bateria de 12 casos para decisores (PT e EN). |
| `scripts/prioridade2.mjs` | 8 casos de prioridade que não aparecem nos critérios. |
| `scripts/test-decisores2.sh` | Sobe um decisor de teste por modelo e roda as duas baterias. `MODELS_DIR` = pasta dos GGUF. |
| `scripts/conjunto.mjs` | Fluxo completo com os 3 papéis no ar (primeira rodada). |
| `scripts/combos.mjs` | Combinações de 2 e 3 modelos trocando os serviços pela API de controle do launcher. |
| `scripts/combos-haiku.mjs` | As 4 melhores combinações com o Haiku em cada papel. |
| `scripts/complexo.mjs` | Bateria complexa: Torre de Hanói 5×8 (validada por simulação) e página de busca de preços. |
| `scripts/checa-pagina.js` | Verificação automática da página no navegador (7 requisitos). |
| `scripts/gerar-relatorio.mjs` | Gera `relatorio.html` a partir dos JSON. |
| `scripts/papel.ps1`, `scripts/coder-gpu.ps1` | Auxiliares para trocar papéis e subir o Coder na GPU. |
| `resultados/` | JSON de cada rodada, códigos e páginas gerados e a ficha da máquina (`maquina.json`). |

## Como rodar

Requer Node 18+, Python 3 e a API de controle do launcher ligada (Configurações › 08). Os tokens ficam em arquivos e são
passados por variável de ambiente, nunca no código:

```powershell
$env:API_KEY = (Get-Content "$env:APPDATA\llama-desktop-launcher\server-api-key.txt" -Raw).Trim()
$env:CONTROL_TOKEN = (Get-Content "$env:APPDATA\llama-desktop-launcher\control-api-token.txt" -Raw).Trim()
node .\scripts\combos.mjs 2-jan-d3 3-jan-lev-coder
```

- Os IDs de modelo em `combos.mjs` são do catálogo do launcher (`GET /v1/control/state`); ajuste para a sua máquina.
- O Haiku é chamado pelo CLI (`claude -p --model haiku --effort medium`, sem ferramentas, MCP nem configurações);
  é preciso estar logado no CLI. O tempo dele inclui ~3 s de partida do CLI por chamada.
- A API de controle sobe os serviços só em `127.0.0.1`. Para acesso remoto, inicie pela interface do launcher.
- O perfil de chat do Qwen2.5-Coder que estava salvo usava o dispositivo `Vulkan1`, que não existe no motor CUDA; por isso o Coder
  como chat foi iniciado à parte (`coder-gpu.ps1`, com `MOTOR` e `MODELS_DIR`).

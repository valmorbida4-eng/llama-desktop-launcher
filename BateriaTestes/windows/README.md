# Executor das baterias no Windows (RTX 3060 Laptop)

Scripts usados para gerar `resultados/rtx3060-laptop/`. Eles sobem um `llama-server` por modelo com os mesmos argumentos do launcher, lidos do `app.asar` instalado. Precisam ficar na mesma pasta que `bateria-testes.js`, e os resultados vão para `resultados-rtx3060/`, `resultados-v2-curta/` e `resultados-v2-longa/`.

| Arquivo | O que faz |
|---|---|
| `rodar-windows.js` | Roda a bateria em cada modelo da lista `RUNS`: sobe o servidor na porta 8350, mede a VRAM a cada 2 s e encerra só o processo que iniciou. |
| `orquestrar.js` | Para cada modelo novo: espera o download, testa 4 ajustes de memória, escolhe o mais rápido (só troca se ganhar mais de 3%) e roda v1, v2 curta e v2 longa, um passo de cada vez. |
| `teste-velocidade.js` | Sobe o servidor com os argumentos dados, faz 2 pedidos de 300 tokens e grava a geração e a VRAM em `velocidade.jsonl`. |
| `otimizar-moe.ps1` | A mesma medição de ajustes, chamada à mão para um modelo. |

Variáveis de `rodar-windows.js`:
- `SO=slug1,slug2` roda só esses modelos;
- `BATERIA` escolhe o script da bateria (por exemplo `bateria-v2\bateria-v2.js`) e `SAIDA` a pasta de resultados;
- `NIVEL=curta|longa` vale para a v2;
- `AJUSTE='{"fitTarget":"128"}'` aplica um ajuste a modelos sem perfil salvo;
- `DRY=1` só mostra os argumentos.

Rodar sempre pelo executável do launcher, com `ELECTRON_RUN_AS_NODE=1`, para ele achar o `app.asar`:

```powershell
$env:ELECTRON_RUN_AS_NODE='1'; $env:SO='gemma-4-E4B-it-Q4_K_M-12K'
& "$env:LOCALAPPDATA\Programs\Llama Desktop Launcher\Llama Desktop Launcher.exe" .\rodar-windows.js
```

No PowerShell, chamadas seguidas ao `.exe` não esperam umas às outras, porque ele é um programa de janela. Para encadear, use `orquestrar.js`, que usa `spawnSync`.

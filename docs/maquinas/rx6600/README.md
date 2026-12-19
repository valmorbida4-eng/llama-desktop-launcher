# Máquina RX 6600: configurações e resultados

Medido de 15 a 19/12/2026. Os resultados completos estão no [guia de ajustes](../../TUNING-pt-BR.md), nas seções da RX 6600.

## A máquina

| Item | Valor |
|---|---|
| GPU | AMD Radeon RX 6600, 8 GB (gfx1032) |
| CPU | AMD Ryzen 5 PRO 4650G, 6 núcleos e 12 threads |
| RAM | 31,4 GB DDR4. O Windows sozinho usa ~7 GB, e ~10 GB com o WSL ligado |
| Sistema | Windows 11 Pro |
| Motores | llama.cpp Vulkan b13002 e PolyStrata 0.2.20-poly.15 (motor HIP RDNA2, ROCm 10.2) |

## Melhores perfis

| Uso | Modelo e motor | Geração | Combinação |
|---|---|---|---|
| Código | Tiel Coder 35B-A3B UD-Q3_K_XL, Strata 128K | 42–55 tok/s | `Tiel Coder 128K · RX 6600 · Strata` |
| Geral, mais rápido | Ornith 1.5 I-Compact ou Qwen3.6 UD-Q4_K_M, Strata 128K | 41–48 tok/s | `Ornith 1.5 128K`, `Qwen3.6 128K` |
| Geral, contexto grande | Qwen4-35B-A3B IQ4_XS, Strata 128K a 512K | 30–45 tok/s | `Qwen4 128K + decisor` |
| Três modelos | Qwen4 no Strata, com revisor gemma-4-E4B e decisor Kev-4B na CPU | 22–27 tok/s | `Qwen4 + revisor + decisor` |
| Sem Strata | Qwen3-Coder-30B-A3B Q4_K_M, llama.cpp 32K | 15–18 tok/s | `Qwen3-Coder 32K + decisor` |

## Regras desta máquina

- **RAM livre manda.** Rode `wsl --shutdown` antes, porque o WSL e o Docker seguram ~10 GB. Com 12–15 GB livres o Strata cai pela metade.
- **Decisor e revisor sempre na CPU**, com 4 threads. Na GPU eles tiram a VRAM do Strata, e o Qwen4 cai para 2,7 tok/s.
- **Uma sessão por vez.** Com 2 ou 3 sessões em paralelo, o total cai para 10–11 tok/s.
- **As duas primeiras respostas saem mais lentas**, enquanto o Strata escolhe os especialistas da VRAM.
- **Não use KV q8_0 no Strata** aqui: ficou mais lento.

## Arquivos

- `strata/*.json`: configurações do servidor do PolyStrata. Troque `MODELOS/` pela pasta dos seus modelos.
- `combinacoes-rx6600.json`: as combinações. No launcher, use **Combinações → Importar**.

## Como montar o Strata nesta placa

1. Baixe `strata-poly-windows-x64-hip-rdna2-<hash>.zip` da release do [PolyStrata](https://github.com/simplexai-labs/PolyStrata/releases) e confira o SHA-256. O motor RDNA2 inclui gfx1032 desde a 0.2.16. Não use `HSA_OVERRIDE_GFX_VERSION`.
2. Baixe o código-fonte da mesma tag. Na pasta `terminal`, crie o ambiente e instale as dependências: `py -3 -m venv .venv` e `.venv\Scripts\python -m pip install -r requirements.txt`.
3. Extraia o motor em `terminal\engine\`.
4. Gere o tokenizer de cada modelo: `.venv\Scripts\python tools\strata_tokenizer.py --gguf ARQUIVO.gguf --out packs\NOME`.
5. Copie as configurações de `strata/` para `terminal\`, ajustando os caminhos. Elas já trazem `lib_dirs: ["engine/rocm/bin"]`.
6. No launcher, aponte a pasta do Strata para `terminal\`. Inicie os modelos com `STRATA_WDDM_MARGIN_MIB=256`; as configurações já incluem `--vram-reserve-mib 256`.

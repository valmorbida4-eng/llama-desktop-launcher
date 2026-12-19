# Máquina remota: i3-8100, 16 GB, RTX 2070 8 GB, Debian 13

Resultados de dezembro de 2026, medidos com o Llama Desktop Launcher nesta máquina. O resumo, comparado com as outras máquinas, está em [TUNING-pt-BR.md](../../TUNING-pt-BR.md).

| | |
|---|---|
| CPU | Intel Core i3-8100 (4 núcleos, 4 threads) |
| RAM | 16 GB (15,5 GiB úteis) + swap |
| GPU | NVIDIA GeForce RTX 2070, 8 GB |
| Disco | SSD SATA |
| Sistema | Debian 13 |
| Motores | llama.cpp CUDA b13023 (principal), llama.cpp CPU b13435 (revisor e decisor), PolyStrata v0.2.20-poly.15 (Inkling 2) |

## Arquivos

- [relatorio-qwen4-inkling.md](relatorio-qwen4-inkling.md): o relatório completo. Ajuste do Qwen4 com cache de especialistas, comparação de motores, Inkling 2 no PolyStrata, combinações com revisor e decisor, LoRA com 128K, 2 sessões de 64K, Qwen Coder com o Inkling de revisor, motores b13435 e revisor na GPU com 12K.
- [combinacoes.json](combinacoes.json): as 12 combinações, no formato que o launcher importa em **Combinações › Importar**.
- [perfis-modelos.json](perfis-modelos.json): os perfis dos modelos, no formato que o launcher importa (exportados em 2026-12-16).
- [perfis-modelos.md](perfis-modelos.md): os mesmos perfis com os argumentos que o launcher gera para cada um.
- [strata-inkling-2-mini-poly.json](strata-inkling-2-mini-poly.json): a configuração do PolyStrata para o Inkling 2 Mini.

## Antes de importar

- Os valores foram calibrados para uma GPU de 8 GB e 16 GB de RAM. Em outra máquina, use-os como ponto de partida e rode o **Ajuste automático**.
- As combinações com o Qwen4 em 2 sessões de 64K pedem **Sessões = 2**; o LoRA de 128K e as de Qwen Coder pedem **Sessões = 1**.
- O perfil do Qwen4 de 2 sessões em `perfis-modelos.json` está no ajuste da combinação com revisor na GPU (32K, cache de 1000 MiB), porque foi a última aplicada antes da exportação. O ajuste de 2×64K está nas combinações.

## O que foi trocado para publicar

- O endereço de acesso dos revisores e decisores (um IP da rede privada) virou `127.0.0.1` nas combinações.
- O nome da máquina virou "máquina remota".
- Os caminhos da pasta pessoal começam em `~/`.

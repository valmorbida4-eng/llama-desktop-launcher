# Mistral 5 Nano 95B (2 bits) como revisor do Qwen4 na RTX 2070 (28/12/2026)

Só notas e medidas: enunciados, respostas e gabaritos ficam fora.

**Método:** 36 respostas prontas do Qwen4 `high` (24 certas, 12 erradas). O Nano 95B 2 bits (`high`, PolyStrata poly.18, `STRATA_POLY_MIRROR=0`) revisa; o Qwen4 (`high`, poly.17) recebe a revisão e devolve a resposta final. Contexto 49.152, temperatura 0,3, até 900 s e 30.000 tokens por chamada (o motor corta o raciocínio em 22.500). Nenhum modelo viu nota, gabarito ou detalhe. As 72 chamadas terminaram sem tempo esgotado.

| Grupo | n | Certas antes | Certas depois | Consertadas | Estragadas | Nota média | Revisão | Final |
|---|---|---|---|---|---|---|---|---|
| Lote 1, testes novos | 10 | 5 | 8 | 3 | 0 | 81,4 → 88,9 | 169,3 s | 113,0 s |
| Lote 1, programação | 8 | 7 | 7 | 0 | 0 | 87,5 → 87,5 | 493,8 s | 149,8 s |
| Lote 2, testes novos | 10 | 6 | 8 | 3 | 1 | 85,9 → 87,5 | 159,2 s | 69,8 s |
| Lote 2, programação | 8 | 6 | 6 | 0 | 0 | 77,2 → 85,8 | 515,0 s | 149,9 s |
| **Total** | **36** | **24** | **29** | **6** | **1** | **83,1 → 87,5** | **315,4 s** | **117,4 s** |

- Veredito do Nano: apontou erro em 12 das 12 erradas; alarme falso em 6 das 24 certas, sem estragar nenhuma.
- Estragada: `l-deps-semver` r2 do lote 2 (100 → 0). O Nano disse SEM ERRO e o Qwen4 mudou a resposta por conta própria.
- Continuaram erradas: `l-mcdc` (3 de 4) e `c-central-asyncio` (3 de 3).
- Regra alternativa, calculada depois sobre os mesmos dados: só chamar o Qwen4 quando o Nano aponta erro daria 30/36 e 398,9 s a mais por resposta, em vez de 432,8 s.
- Nano sozinho: 17/18 (10/10 e 7/8), cerca de 306 s por resposta. O par: 29/36 e cerca de 658 s somando a resposta original.

**Conclusão:** o par melhora o Qwen4, mas não passa do Nano sozinho e leva o dobro do tempo. Nas perguntas difíceis, usar o Nano direto. Amostra pequena: poucos testes repetidos, e o Nano sozinho tem só 18 respostas.

O lote 1 são respostas do Qwen4 dadas nesta máquina; o lote 2, no notebook com RTX 3060. As notas de cada etapa estão em `notas.csv`. O mesmo teste em outras placas, com os dois modelos abertos juntos: `../../placas-alugadas/COMPARACAO-PAR-QWEN4-NANO.md`.

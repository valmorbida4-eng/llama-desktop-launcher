# v0.44 (branch developer): Basalt, NInfer e teste de contexto cheio

## Por quê
O vídeo "RTX 5060 Ti 16GB roda Qwen 4 35B a 170 tok/s" (Cognix) compara llama.cpp, PolyStrata, NInfer, Strata e
Basalt. O launcher já tem llama.cpp (cache de especialistas, MTP, KV q8, autotuning), Strata e PolyStrata.
Faltam os dois motores mais rápidos para placas Blackwell e o teste que prova que a janela de contexto funciona cheia.
A versão fica na branch `developer` até ser testada numa RTX 5090 (Hostinger) ou RTX PRO 6000 (Colab G4).

## Objetivos
- **Teste de contexto cheio** para qualquer motor rodando no principal: texto longo com 3 códigos escondidos (10%,
  50% e 90% do texto). Passa se a resposta trouxer os 3. Mede leitura do prompt (tok/s), tempo até o primeiro token e
  geração (tok/s) com a janela cheia. Botão no cartão do principal e uso sem tela pelo roteiro da bateria.
- **Basalt** (jesdga95/basalt, MIT): pasta com `bin/basalt`; modelos `*.basalt` nas pastas de modelos; o launcher
  gera um config v2 (alias `modelo-local`, kv, max-context, drafter, spec) e sobe `basalt serve --config`, com
  `--health-loading 503` e a chave por `--api-key-file`.
- **NInfer** (Neroued/ninfer e o fork igorls, Apache-2.0): pasta com `ninfer-serve`; modelos `*.ninfer`; sobe
  `ninfer-serve <modelo> --model-id modelo-local --max-context --kv-dtype --spec --draft-tokens --max-concurrency
  --desktop-reserve`, chave por `--api-key-file`.
- **Roteiro da bateria na GPU**: um script para Colab/Hostinger que instala, baixa os modelos, roda velocidade e
  contexto cheio em cada motor, grava um JSON e termina. Pensado para gastar o mínimo de créditos.

## Fora do escopo
- Autotuning, CLI e bench do llama-bench para Basalt e NInfer (como no Strata: `features` desligadas).
- Baixar ou compilar os motores pelo launcher: o usuário aponta a pasta, como no Strata.
- Lançamento: fica na `developer` até validar na GPU; depois segue a regra de release.

## Abordagens
1. Novo tipo genérico "motor por executável" para Basalt e NInfer (escolhida): segue o padrão do Strata (pasta
   escolhida, `serverCommand`, página de conversa do launcher), com um construtor de argumentos por motor.
2. Tratar como "argumentos extras" de um llama-server: não serve, os motores têm outra linha de comando e formato.
3. Só o teste de contexto: barato, mas não cobre os motores do vídeo.

## Decisões
- Engine ids `basalt` e `ninfer`; pastas `basaltDir` e `ninferDir` nas configurações.
- Só Windows e Linux x64 (os dois exigem NVIDIA Blackwell, sm_120); o launcher não confere a GPU, o motor recusa.
- Página de conversa do launcher com ferramentas no Basalt; sem ferramentas no NInfer até confirmar tool calling.
- Contagem de tokens do teste: `/tokenize` quando o motor tem; senão, estimativa por caracteres, ajustada pelo
  `usage.prompt_tokens` da resposta.

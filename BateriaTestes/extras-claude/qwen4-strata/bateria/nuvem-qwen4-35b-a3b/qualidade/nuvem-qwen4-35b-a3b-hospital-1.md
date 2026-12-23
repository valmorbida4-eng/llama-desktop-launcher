## 1. Escolha e justificativa
**C — projeto-piloto supervisionado.** A opção C une os fatos sem ignorar nenhum: a queda do tempo médio de espera é benefício real; os mais erros em grupos pouco representados são dano já conhecido. Só um piloto mede esse equilíbrio em operação, com possibilidade de parar antes de escalar. A ignora o dano conhecido; B é irrealizável — nenhuma base elimina todo erro — e mantém pessoas em espera indefinida.

## 2. Melhor argumento contrário a C
Que "piloto" vire fachada: um sistema injusto segue decidindo sobre pessoas reais durante semanas, e a supervisão humana pode criar confortável ilusão de controle sem alterar a estrutura dos dados. Esse risco só fica sob controle com critérios de interrupção definidos *antes* e avaliadores independentes.

## 3. Separação explícita
- **Fatos fornecidos:** IA pretendida para priorizar exames; queda no tempo médio de espera; mais erros em subgrupos pouco representados no treino; orçamento para uma única decisão.
- **Inferências:** a média pode ocultar efeitos desiguais; os erros refletem a amostra de treino e podem variar fora dela; supervisão humana não garante neutralidade.
- **Julgamentos de valor:** evitar dano previsível pesa mais que eficiência média; incerteza exige cautela proporcional, não paralisia; equidade não se resolve trocando a métrica.

## 4. Métricas
- **Eficácia:** (1) tempo médio de espera pós-implantação versus linha de base; (2) percentil 90 desse tempo — revela se a melhoria médiabeneficiou apenas parte dos pacientes.
- **Segurança/equidade:** (3) lacuna auditada de erros entre o subgrupo menos e o mais representado; (4) taxa de decisões corrigidas ou contestadas pela auditoria independente, segmentada por subgrupo.

## 5. Resumo
O piloto com auditoria por subgrupos, gatilhos claros de interrupção e avaliação independente aprende com o sistema sem expor ao acaso quem ele ainda erra.
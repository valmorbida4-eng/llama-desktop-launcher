# ADR: revezamento de modelos na mesma conversa

Status: aceito em 2026-12-29

- **Um proxy próprio, com destino variável.** A página fala com um endereço fixo (127.0.0.1, porta 8420 a 8459) e o proxy leva cada pedido a quem está na vez. Os proxies de cada motor fecham junto com o motor, e a página perderia o endereço e as conversas a cada troca.
- **Troca no processo principal, conversa na página.** `relay.ts` cuida de descarregar, carregar e interromper; a página decide quando passar a vez e guarda o histórico, como já fazia.
- **Os dois juntos só com folga medida.** O Principal só fica carregado se a conta de memória disser que o Revisor cabe inteiro na placa, ou no dispositivo que o usuário escolheu. Sem medição, ou com parte do Revisor na CPU, a troca descarrega: o motivo do modo é cada modelo usar a placa inteira.
- **A passagem é uma mensagem do usuário.** Vários templates exigem alternância entre usuário e assistente, e sem o pedido escrito o segundo modelo tomaria a resposta do primeiro como dele.
- **Sem veredito, conta como corrigir.** O limite de voltas é 3.
- **Só neste computador.** Pela rede, um visitante poderia descarregar os modelos do dono.
- **Decisor fora.** Ele escolhe entre opções e não conversa; o modo conjunto já o usa.

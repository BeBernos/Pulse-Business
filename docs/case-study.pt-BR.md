# Estudo de caso — Pulse

*[Read in English](case-study.md)*

**Papel:** produto, UX e engenharia, de ponta a ponta · **Período:** 2026 – hoje, 58 versões · **Usuários:** duas pessoas
na casa, em todo dia de treino

## O problema

Os programas de treino eram escritos em conversas longas com uma IA: blocos de 13 semanas, progressão de carga por semana,
deloads, supersets. Na academia, viviam em prints e anotações. A carga era lembrada (ou não), o descanso era cronometrado em
outro app e ninguém sabia dizer se o bloco estava funcionando — então o próximo bloco era planejado por impressão. Os apps
comerciais ignoravam a estrutura do programa ou queriam vender os próprios planos e bibliotecas de vídeo.

## Objetivos

- Abrir o app e ver o treino **de hoje** com a prescrição desta semana — nada para digitar antes da primeira série.
- Registrar uma série com um toque, com o celular numa mão e sem sinal.
- Explicar cada exercício visualmente, sem vídeos ou links de terceiros.
- Transformar os números da última vez na meta de hoje, sem o app decidir no lugar do atleta.
- Mandar dados reais para a IA (cargas, RIR, dores, dias pulados, corpo) montar o próximo bloco, e importar a resposta com
  segurança.

## Decisões principais

| Decisão | Por quê | Custo |
|---|---|---|
| **Um contrato de plano documentado e validado com Zod** | A IA escreve programas que o app com certeza entende; erros são explicados antes de importar | O contrato evolui junto com o prompt e os testes, nunca sozinho |
| **Desenhar as animações a partir de dados de movimento** | Sem licença de vídeo, estilo consistente, 446 exercícios cobertos; os mesmos dados alimentam 2D e 3D | Ajuste à mão de poses para exercícios incomuns, protegido por teste. O corpo 3D nunca chegou ao nível de um bom vídeo, então vídeos próprios vão entrando no lugar do desenho |
| **Um treinador por regras, que propõe** | Sem meta, a série tende a repetir a carga e as repetições da última vez. Agora cada uma tem a sua e cada treino termina com um alvo | Mais regras para testar; toda proposta precisa de um jeito visível de recusar |
| **Offline primeiro com sincronização por registro** | Academia tem sinal ruim; uma série nunca pode se perder | "Vence o carimbo maior" por registro e lápides → uma lixeira para recuperar o que foi apagado |
| **Derivar a senha no aparelho** | O plano grátis do Workers dá ~10 ms de CPU por pedido; PBKDF2 com 600 mil rodadas não cabe lá | O servidor guarda um hash da chave derivada, então a senha nunca viaja |
| **Notificação web em vez de app nativo** | No Android, notificação ao vivo com o anel do descanso e botões; no iPhone, um alarme no servidor (Durable Object) que toca com a tela apagada | Cada plataforma precisa do seu caminho; uma casca nativa foi feita e depois deixada de lado |

## O que saiu

- O treino da semana abre com um toque; supersets, aquecimento e cardio fazem parte do mesmo fluxo.
- O dia se adapta a energia, sono, dor e tempo, e o treino termina com um alvo em vez de toneladas.
- Recordes são reconhecidos na hora; adesão, volume por músculo e composição corporal estão sempre a uma tela de distância.
- A IA recebe um relatório estruturado e devolve o próximo bloco por um conector MCP, depois de mostrar o que muda.
- Uma ponte na casa: o peso é dividido com o app de alimentação da família (Mesa), e a agenda de treino diz à Mesa quais
  dias são de treino.

## O que eu faria a seguir

Um modo treinador em que um personal publica programas para vários alunos a partir do mesmo contrato, e licenciar o motor
de movimento sozinho.

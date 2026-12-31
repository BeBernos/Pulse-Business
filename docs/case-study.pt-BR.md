# Estudo de caso — Pulse

*[Read in English](case-study.md)*

**Papel:** produto, UX e engenharia, de ponta a ponta · **Período:** 2026 – hoje, 79 versões · **Usuários:** duas pessoas
na casa, em todo dia de treino

## O problema

Os programas de treino eram escritos em conversas longas com uma IA: blocos de 13 semanas, progressão de carga por semana,
deloads, supersets. Na academia, viviam em prints e anotações. A carga era lembrada (ou não), o descanso era cronometrado em
outro app e ninguém sabia dizer se o bloco estava funcionando — então o próximo bloco era planejado por impressão. Os apps
comerciais ignoravam a estrutura do programa ou queriam vender os próprios planos e bibliotecas de vídeo.

## Objetivos

- Abrir o app e ver o treino **de hoje** com a prescrição desta semana — nada para digitar antes da primeira série.
- Registrar uma série com um toque, com o celular numa mão e sem sinal.
- Mostrar cada exercício, sem banco de vídeos nem links externos.
- Transformar os números da última vez na meta de hoje, sem o app decidir no lugar do atleta.
- Mandar dados reais para a IA (cargas, RIR, dores, dias pulados, corpo) montar o próximo bloco, e importar a resposta com
  segurança.

## Decisões principais

| Decisão | Por quê | Custo |
|---|---|---|
| **Um contrato de plano documentado e validado com Zod** | A IA escreve programas que o app com certeza entende; erros são explicados antes de importar | O contrato evolui junto com o prompt e os testes, nunca sozinho |
| **Renderizar os vídeos a partir de um corpo anatômico só** | Primeiro vieram desenhos 2D a partir de dados de movimento, depois um corpo em three.js que nunca chegou ao nível de um bom vídeo. Posicionar um único modelo anatômico para cada exercício e renderizar no Blender deu 445 vídeos num estilo só, e o motor 3D saiu do app | Uns 70 MB de vídeos, então cada um só baixa quando é aberto. O desenho 2D fica de reserva. O corpo é CC BY-SA, então os vídeos também são |
| **Fila de treinos, não dias fixos** | Com dias fixos, o treino de perna perdido sumia até a outra semana. Agora ele é o próximo, e uma semana corrida fica só com os treinos que cabem | O dia da semana é só sugestão, então lembretes, calendário e o app de alimentação precisam perguntar à mesma fila |
| **Um treinador por regras, que propõe** | Sem meta, a série tende a repetir a carga e as repetições da última vez. Agora cada uma tem a sua, cada treino termina com um alvo, e o treinador também propõe baixar a carga depois de falhas seguidas | Mais regras para testar; toda proposta precisa de um jeito visível de recusar |
| **Offline primeiro com sincronização por registro** | Academia tem sinal ruim; uma série nunca pode se perder | "Vence o carimbo maior" por registro e lápides → uma lixeira de 3 dias e uma cópia semanal no servidor, guardada por 8 semanas |
| **Derivar a senha no aparelho** | O plano grátis do Workers dá ~10 ms de CPU por pedido; PBKDF2 com 600 mil rodadas não cabe lá | O servidor guarda um hash da chave derivada, então a senha nunca viaja |
| **Notificação web em vez de app nativo** | No Android, notificação ao vivo com o anel do descanso e botões; no iPhone, um alarme no servidor (Durable Object) que toca com a tela apagada | Cada plataforma precisa do seu caminho; uma casca nativa para Android foi feita, deixada de lado e por fim removida |

## O que saiu

- O treino da semana abre com um toque; supersets, aquecimento e cardio fazem parte do mesmo fluxo.
- O dia se adapta a energia, sono, dor e tempo, e o treino termina com um alvo em vez de toneladas.
- Recordes são reconhecidos na hora; adesão, volume por músculo e composição corporal estão sempre a uma tela de distância.
- Cada mudança passa por 791 testes e por um treino inteiro num navegador de verdade, com recarga no meio e queda de internet.
- A IA recebe um relatório estruturado e devolve o próximo bloco por um conector MCP, depois de mostrar o que muda.
- Uma ponte na casa: o peso é dividido com o app de alimentação da família (Mesa), e a agenda de treino diz à Mesa quais
  dias são de treino.

## O que eu faria a seguir

Um modo treinador em que um personal publica programas para vários alunos a partir do mesmo contrato, e licenciar o motor
de movimento 2D sozinho.

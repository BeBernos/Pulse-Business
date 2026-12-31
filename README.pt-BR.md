<p align="center"><img src="docs/images/capa.png" alt="Pulse — treino de força" width="100%"></p>

<p align="center">
  <a href="https://bebernos.github.io/Pulse-Business/"><b>▶ Demonstração ao vivo</b></a> ·
  <a href="README.md">Read in English</a> ·
  <a href="#como-funciona">Arquitetura</a> ·
  <a href="SECURITY.md">Segurança</a> ·
  <a href="docs/case-study.pt-BR.md">Estudo de caso</a>
</p>

<p align="center">
  <img alt="CI" src="https://github.com/BeBernos/Pulse-Business/actions/workflows/ci.yml/badge.svg">
  <img alt="Demonstração" src="https://github.com/BeBernos/Pulse-Business/actions/workflows/pages.yml/badge.svg">
</p>

# Pulse

**O Pulse é um app de treino de força (PWA) que transforma um programa estruturado no treino de hoje, ajusta o treino a como
você chega, dá uma meta a cada série, mostra cada exercício em vídeo e devolve os resultados a um treinador
de IA (o Claude) para montar o próximo bloco.**

Foi feito para um atleta de verdade e é usado na academia em todo dia de treino: 79 versões, duas contas na casa, blocos com
objetivo, deload e supersets, e um desenho offline primeiro que guarda cada série antes no celular, mesmo sem sinal no
subsolo da academia.

**Em números:** 79 versões · 446 exercícios, 445 com vídeo · 791 testes + um treino inteiro num navegador de verdade a cada mudança · offline primeiro · iPhone, Android e computador · PT/EN por conta

> A demonstração ao vivo usa um **atleta fictício** (Rafael) na semana 9 de um bloco de 13, gerado no seu navegador, no idioma
> dele, com datas que sempre acompanham o calendário de hoje. Sem conta, sem servidor: nada sai do seu navegador.

## O que faz

<p align="center"><img src="docs/images/features-1-pt.png" alt="Treino de hoje, pergunta antes de começar, registro de uma série e alvo no fim do treino" width="100%"></p>
<p align="center"><img src="docs/images/features-2-pt.png" alt="Fila de treinos, espiar um treino, vídeo do exercício e evolução da força" width="100%"></p>
<p align="center"><img src="docs/images/features-3-pt.png" alt="Séries por músculo, calendário, composição corporal e uma revisão escrita pela IA" width="100%"></p>

<p align="center"><img src="docs/images/demo.gif" width="300" alt="Um passeio pelo app"><br><i>Responde como chegou, registra as séries, termina com um alvo, espia o próximo treino, vê um exercício, depois progresso, corpo e a revisão da IA.</i></p>

**Em detalhe**
- **Antes** — uma pergunta rápida (energia, sono, dor, tempo disponível). O treinador junta isso às últimas cargas e propõe
  mudanças: um salto quando você bateu o topo da faixa, uma carga menor depois de dois treinos na falha, uma série a menos
  num dia ruim, uma troca quando algo dói, um treino mais curto que mantém os principais. Cada mudança pode ser desligada.
- **A semana** — os treinos são uma fila, não dias fixos: o que ficou para trás vem no próximo dia em vez de sumir, e o app
  evita os mesmos músculos dois dias seguidos. Em semana corrida, diga quantos treinos cabem e ele escolhe quais fazer.
  Cartões de deslizar mostram o que vem, e dá para abrir qualquer treino só para olhar, sem começar.
- **Durante** — uma tela por exercício, com a série da vez em número grande: meta por série (8, 8, 8 na última vez vira
  9, 8, 8), "+1 rep", RIR, conta de anilhas, deslizar entre exercícios, supersets (A1/A2), aquecimento em passos, cardio,
  "Doeu aqui" e recorde na hora (1RM estimado).
- **Depois** — carga e repetições para buscar na próxima vez, exercício por exercício; uma pergunta na manhã seguinte se algo
  doeu; semana leve quando a carga cai com sono ruim.
- **Progresso** — força estimada, recordes, séries por músculo contra a meta do bloco, platôs com uma proposta que dá para
  aplicar no plano, calendário com o motivo dos dias pulados, blocos comparados por músculo, carga e cintura.
- **Blocos** — dá para importar o próximo antes da hora e ele entra sozinho no dia dele; entre um bloco e outro, o app oferece
  uma semana leve em vez de repetir o pico.
- **Corpo** — média do peso, medidas, % de gordura (Marinha / RFM), massa magra, FFMI, fotos de progresso.
- **Biblioteca** — 446 exercícios (academia, mobilidade, cardio, Pilates e funcional) com "como fazer" em português e inglês e
  um vídeo curto cada, feito com o mesmo corpo anatômico e os músculos acesos. Um desenho 2D gerado a partir de dados de
  movimento cobre os exercícios criados pela pessoa e a falta de sinal.
- **Contas** — dados privados por pessoa, passkeys, entrada com código de 6 letras, lixeira de 3 dias e uma cópia
  semanal de tudo, das últimas 8 semanas, as duas com restauração.

## Como funciona

<p align="center"><img src="docs/images/architecture-pt.png" alt="" width="100%"></p>

O Pulse é um **app React offline primeiro**: tudo é gravado primeiro no aparelho e sincronizado depois, porque academia
raramente tem sinal. Atrás dele há dois Workers: um fino no endereço público, que repassa `/api/*`, e o original, dono das contas,
da sincronização, das fotos, dos avisos, do servidor MCP e da ponte com o app de alimentação.

**No aparelho** — React 19 + TypeScript + Vite. Cada pessoa tem o próprio IndexedDB (Dexie). Um middleware carimba cada gravação com a hora e uma marca de pendente e transforma apagar em lápide, então a sincronização só envia o que mudou. A lógica pura e testada fica em `src/lib` (calendário, prescrição, anilhas, análises, composição corporal, schema do plano). Só o Início vem na primeira carga; as outras telas chegam logo depois.

**O treinador** — Regras simples, sem modelo rodando na hora. `src/lib/coach.ts` transforma as respostas e os últimos treinos em ajustes e metas por série, e aprende pelo histórico o salto de carga real de cada aparelho e propõe baixar a carga depois de falhas seguidas; `queue.ts` decide qual treino vem agora; `fit.ts` corta o treino para caber no tempo, do menos importante para o mais; `progress.ts` acha platôs e decide quando sugerir semana leve. `liveNext.ts` é a única regra de "qual é a próxima série", a mesma na tela e na notificação.

**O visual dos exercícios** — Cada exercício tem um vídeo curto, sem som e em loop, em `public/videos`, renderizado no Blender a partir de um único corpo anatômico posicionado para cada movimento, com os músculos trabalhados acesos (três pilotos do começo vieram de uma IA de vídeo). O vídeo só baixa quando o exercício é aberto, e os do plano atual ficam guardados para uso sem internet. Por trás, `src/lib/motion` descreve famílias de movimento com parâmetros e poses-chave, resolve os membros com cinemática inversa de dois ossos e desenha em 2D qualquer exercício sem vídeo. Uma tabela liga cada exercício ao seu movimento, garantida por teste. Um corpo em three.js, mais antigo, saiu quando os vídeos cobriram a biblioteca.

**Na borda** — `/api/sync` recebe lotes de `{t, k, u, v}` (tabela, chave, carimbo, valor) — vence o carimbo maior — e antes copia o que foi apagado para uma lixeira de 3 dias. Uma vez por semana o servidor também guarda as versões que mudaram, então dá para baixar ou restaurar as últimas 8 semanas. O login emite tokens de sessão guardados como hash em cookies estritos; a senha chega já derivada no aparelho (PBKDF2, 600 mil rodadas) para caber no limite de CPU do plano grátis.

**Avisos** — Web Push escrito com WebCrypto (VAPID + `aes128gcm`), sem dependência. Os lembretes saem de um cron; o fim do descanso sai do alarme de um Durable Object, porque o iPhone congela o app com a tela apagada. Recusa da Apple ou do Google fica registrada com o motivo.

**O ciclo com a IA** — Um relatório estruturado (`log@1`) ou a ferramenta MCP `contexto_de_treino` dá ao Claude cargas, RIR, dores, dias pulados e dados do corpo; ela também soma cada bloco, então a revisão do fim compara números reais; `publicar_plano` valida o próximo bloco com o mesmo schema Zod do app e mostra o que muda antes de publicar qualquer coisa; `gravar_analise` guarda a revisão no app.

**Integrações** — Por um service binding, o Pulse mantém um peso oficial único com o app de alimentação (Mesa), responde o "treinou hoje?", manda as calorias do cardio e uma agenda de treino de 21 dias. Um atalho do iPhone pode mandar peso e sono do app Saúde (em teste).

### O fluxo

<p align="center"><img src="docs/images/flow-pt.png" alt="" width="100%"></p>

### Decisões de projeto

| Decisão | Por quê |
|---|---|
| **Offline primeiro, sincroniza depois** | Uma série nunca pode se perder por falta de sinal. |
| **Um corpo só para todos os exercícios** | Vídeos feitos com o mesmo modelo mantêm um estilo único e dispensam banco de vídeos; o desenho a partir de dados fica de reserva. |
| **Fila de treinos, não dias fixos** | Semana de verdade atrasa. O treino de perna perdido precisa ser o próximo, não sumir até a outra semana. |
| **O treinador propõe, a pessoa decide** | Nada muda uma carga ou o plano sem um botão à vista. |
| **Alarme do descanso no servidor** | O iOS suspende o app web com a tela apagada; um cronômetro no celular nunca tocaria. |
| **Criptografia pesada no aparelho** | O plano grátis dá ~10 ms de CPU; o PBKDF2 com 600 mil rodadas roda no celular. |
| **Migração por cópia conferida** | Dados nunca se perdem: o banco antigo é copiado e conferido, nunca reescrito no lugar. |

## Segurança

A senha nunca sai do aparelho: o app deriva uma chave com PBKDF2-SHA256 (600 mil rodadas) e o servidor guarda só um hash
dela. A sessão fica em cookies `HttpOnly; Secure; SameSite=Strict`, as passkeys (WebAuthn) são conferidas com
SimpleWebAuthn e toda linha do D1 leva o `user_id` do dono. Detalhes em [SECURITY.md](SECURITY.md).

## Destaques de engenharia

- **791 testes** (Vitest): calendário, prescrição, o treinador, anilhas, análises, composição corporal, schema do plano, cobertura de
  tradução, dados de movimento de todos os exercícios, o Worker contra um D1 sobre `node:sqlite`, o IndexedDB com
  `fake-indexeddb` e 60 históricos de treino inventados jogados no treinador e nas análises.
- **Um treino inteiro a cada mudança** — o GitHub Actions abre o app no Chrome e vai da pergunta inicial ao resumo, recarregando
  no meio e ficando sem internet, antes de a mudança valer.
- **Rápido com anos de dados** — as tabelas são lidas inteiras e filtradas na memória, o que deixou a abertura uns 40% mais
  rápida com cinco anos de histórico e acabou com as leituras derrubadas pelo iOS.
- **Dados nunca se perdem** — mudança de formato local é migração por cópia conferida, nunca transformação no lugar; o banco
  da versão anterior do app é migrado e conferido, nunca alterado.
- **Serverless no plano grátis** (~10 ms de CPU por pedido) — o trabalho pesado (derivar a senha, agendar lembretes) roda no
  aparelho; o Worker só confere, guarda e dispara.
- **Dois idiomas por conta** (PT/EN), e tudo o que vai para a IA fica em português, de propósito.
- **Gestos sem biblioteca** — segurar para reordenar, deslizar para apagar com desfazer, tudo com equivalente por teclado e
  leitor de tela.

## Tecnologias

React 19 · TypeScript · Vite · Dexie (IndexedDB) · Zod · Workbox · SimpleWebAuthn · Cloudflare Workers · D1 · KV ·
Durable Objects · Cron Triggers · Web Push · Model Context Protocol (MCP) · Claude · Vitest · Playwright · Blender

## Para ler mais

- [Estudo de caso](docs/case-study.pt-BR.md) — o problema, as decisões e o que saiu delas.
- [Segurança](SECURITY.md) — modelo de ameaças e como cada camada funciona.
- [Formato do plano](docs/FORMATO-PLANO.md) e [formato da análise](docs/FORMATO-ANALISE.md) — os contratos com a IA.

## Créditos

O corpo anatômico em `src/assets/body/` e os vídeos dos exercícios feitos com ele são obras derivadas do
[Z-Anatomy](https://github.com/Z-Anatomy/The-blend) (Gauthier Kervyn e Marcin Zielinski, baseado no BodyParts3D) e seguem a
licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/deed.pt-br). Os avisos estão em
[`src/assets/body`](src/assets/body/LICENSE.txt) e [`public/videos`](public/videos/LICENSE.txt).

## O conjunto

| | |
|---|---|
| [**Lastro**](https://github.com/BeBernos/Lastro-Business) | Finanças da família — caixa, cartão e investimentos, com criptografia de ponta a ponta |
| [**Mesa**](https://github.com/BeBernos/Mesa-Business) | Plano alimentar da família, montado por IA |
| **Pulse** | Treino de força (este repositório) |
| [**Cesta**](https://github.com/BeBernos/Cesta-Business) | Pesquisa de preços de mercado, rota de compra e conferência da nota |

## Sobre

Concebido e construído por **Bruno Bernos** — produto, UX e engenharia — com o Claude Code como par de programação.
Contato: [github.com/BeBernos](https://github.com/BeBernos).

## Licença

Copyright © 2026 Bruno Bernos. **Todos os direitos reservados.** O código está publicado só para avaliação; não há
permissão para usar, copiar, modificar ou distribuir. As imagens e os vídeos citados em [Créditos](#créditos) têm licença
própria. Há licenças comerciais (academias, personal trainers, plataformas de consultoria e o motor de movimento 2D sozinho) — veja a [LICENSE](LICENSE) e fale comigo.

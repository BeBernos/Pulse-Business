/**
 * Novidades de cada versão (a mais nova primeiro). Aparece uma vez por versão ao abrir o app.
 * Toda versão nova ganha uma entrada aqui, em linguagem simples (e o número em package.json).
 */
export interface Release {
  version: string;
  date: string;
  title: string;
  items: string[];
  /** Mesmo texto em inglês (quem usa o app em inglês); sem ele, aparece o português. */
  en?: { title: string; items: string[] };
}

export const CHANGELOG: Release[] = [
  {
    version: "1.56.0",
    date: "2026-12-30",
    title: "Telas mais enxutas",
    items: [
      "Início: o botão Começar treino fica sempre à vista, acima das abas. Os avisos aparecem um de cada vez e a semana, o ciclo e o peso viraram um cartão só.",
      "Evolução cabe em uma tela. Músculos, força, recordes e histórico têm cada um a sua página.",
      "Corpo: o peso em destaque, com 7 dias, 30 dias e meta. As medidas ficam só no boneco: toque nele para ver ou registrar.",
      "Letras maiores nos textos pequenos e botões mais fáceis de acertar.",
      "O fundo Atmosfera chegou a Exercícios, Progresso, Corpo e Ajustes.",
    ],
    en: {
      title: "Leaner screens",
      items: [
        "Home: the Start workout button is always in view, above the tabs. Notices show one at a time, and the week, cycle and weight are now a single card.",
        "Evolution fits on one screen. Muscles, strength, records and history each have their own page.",
        "Body: your weight up front, with 7 days, 30 days and goal. Measurements live on the figure: tap it to see or log them.",
        "Small text is larger and buttons are easier to hit.",
        "The Atmosphere background now covers Exercises, Progress, Body and Settings.",
      ],
    },
  },
  {
    version: "1.55.1",
    date: "2026-12-30",
    title: "Números impossíveis não entram",
    items: [
      "Carga ou repetição negativa ou absurda (dedo a mais no teclado) não é mais gravada: o campo volta ao que estava.",
      "No fim do treino, o alvo grande da próxima vez é sempre de um exercício com carga.",
    ],
    en: {
      title: "Impossible numbers stay out",
      items: [
        "Negative or absurd loads and reps (an extra tap on the keypad) are no longer saved: the field goes back to what it was.",
        "At the end of a workout, the big target for next time is always from a loaded exercise.",
      ],
    },
  },
  {
    version: "1.55.0",
    date: "2026-12-30",
    title: "Mais leve e mais conferido",
    items: [
      "O app abre mais rápido quando há muitos treinos guardados.",
      "Corrigido: depois da última série do treino, o app ainda abria a tela de descanso. Agora ele mostra direto o “Tudo feito”.",
      "Corrigido: o cartão “Tudo feito” e o do treino em andamento no Início apareciam desalinhados.",
      "A leitura dos dados mudou para o iPhone não derrubá-la quando você volta para o app.",
      "Por dentro: cada mudança agora passa por um treino inteiro de teste, do check-in ao resumo, antes de valer.",
    ],
    en: {
      title: "Lighter and better checked",
      items: [
        "The app opens faster when there are many workouts saved.",
        "Fixed: after the last set of the workout the app still opened the rest screen. It now goes straight to “All done”.",
        "Fixed: the “All done” card and the ongoing workout card on Home were misaligned.",
        "Data is now read in a way the iPhone doesn't drop when you come back to the app.",
        "Under the hood: every change now goes through a full test workout, from check-in to summary.",
      ],
    },
  },
  {
    version: "1.54.0",
    date: "2026-12-30",
    title: "Treinos em cartões",
    items: [
      "A tela de Treinos agora tem um cartão por treino, na ordem da fila. Deslize para os lados, ou toque na data, para ver as séries e as cargas de cada um.",
      "Espiar: toque em qualquer exercício para abrir o treino inteiro sem começar nada, com aquecimento, última vez, descanso, puxador, exercício reserva e vídeo. As setas passam para o treino seguinte.",
      "No Início, em dia de descanso ou depois de treinar, há um botão para espiar o próximo treino. A lista de próximos treinos também abre a espiada.",
      "Editar, trocar e importar programa, treino livre e “Por que este plano” foram para o botão de três pontos.",
    ],
    en: {
      title: "Workouts as cards",
      items: [
        "The Workouts screen now has one card per workout, in queue order. Swipe sideways, or tap a date, to see the sets and loads of each one.",
        "Peek: tap any exercise to open the whole workout without starting it, with warm-up, last time, rest, handle, backup exercise and video. The arrows move to the next workout.",
        "On Home, on rest days or after training, there is a button to peek at the next workout. The list of upcoming workouts opens the peek too.",
        "Edit, switch and import program, free workout and “Why this plan” moved to the three-dot button.",
      ],
    },
  },
  {
    version: "1.53.0",
    date: "2026-12-30",
    title: "Seus dados com rede de segurança",
    items: [
      "O servidor guarda uma cópia dos seus dados por semana, das últimas 8 semanas. Fica em Ajustes → Seus dados → Cópias automáticas, com baixar e restaurar.",
      "Corrigido: com a hora do celular adiantada ou atrasada, uma mudança feita em outro aparelho podia não aparecer.",
      "Corrigido: o mesmo lembrete podia chegar duas vezes, e ligar os lembretes em dois aparelhos ao mesmo tempo podia apagar um deles.",
      "Quando o iPhone derruba a leitura dos dados ao voltar para o app, ele se recarrega sozinho em vez de parar na tela de erro.",
      "Tocar em usar a digital num aparelho que já tem a digital não aparece mais como erro.",
    ],
    en: {
      title: "A safety net for your data",
      items: [
        "The server keeps one copy of your data a week, for the last 8 weeks. Find it in Settings → Your data → Automatic copies, to download or restore.",
        "Fixed: when the phone's clock was fast or slow, a change made on another device might not show up.",
        "Fixed: the same reminder could arrive twice, and turning reminders on in two devices at the same time could drop one of them.",
        "When the iPhone drops the data read as you return to the app, it reloads by itself instead of stopping at the error screen.",
        "Asking to use fingerprint on a device that already has it no longer shows as an error.",
      ],
    },
  },
  {
    version: "1.52.0",
    date: "2026-12-25",
    title: "A virada do bloco",
    items: [
      "Quando o bloco acaba, a agenda para. O app não repete mais a semana de pico: ele oferece uma semana leve até o próximo bloco começar.",
      "Dá para importar o próximo bloco antes da hora. O atual segue até o último dia e a troca acontece sozinha.",
      "Comparar blocos ganhou séries por músculo, cintura e a maior carga de cada exercício.",
      "A revisão do ciclo leva para o Claude os números do bloco e do anterior já somados, e o próximo bloco sai com semana leve a cada 4 a 6 semanas e metas a partir do que você fez de verdade.",
      "Corrigido: “Pedir a revisão do ciclo” mandava só a semana atual em vez do bloco inteiro.",
      "Corrigido: “kg em 7 dias” comparava com um peso de meses atrás quando faltavam pesagens. Agora só aparece quando há uma pesagem por perto.",
    ],
    en: {
      title: "Changing blocks",
      items: [
        "When the block ends, the schedule stops. The app no longer repeats the peak week: it offers a light week until the next block starts.",
        "You can import the next block ahead of time. The current one runs to its last day and the switch happens on its own.",
        "Compare blocks now shows weekly sets per muscle, waist and the top load of each exercise.",
        "The cycle review sends Claude the totals of this block and the previous one, and the next block comes with a light week every 4 to 6 weeks and targets based on what you actually did.",
        "Fixed: “Ask Claude for the cycle review” sent only the current week instead of the whole block.",
        "Fixed: “kg in 7 days” compared with a weight from months ago when weigh-ins were missing. It now shows only when there is one close by.",
      ],
    },
  },
  {
    version: "1.51.0",
    date: "2026-12-25",
    title: "O treinador também sabe baixar",
    items: [
      "Dois treinos seguidos na falha, com o plano pedindo repetição de reserva: o treinador propõe baixar a carga. Você decide. A proposta só vem ligada quando as repetições também saíram da faixa.",
      "Salto de carga só quando todas as séries foram com o mesmo peso. Antes, 60, 60 e 70 kg viravam proposta de 72,5.",
      "RIR 0 não passa mais sozinho para a série seguinte: depois de uma falha, o app pergunta de novo. Os outros valores continuam vindo da série anterior.",
      "O tempo médio e o ritmo não contam mais treino lançado de novo em 2 minutos nem pausa longa com o app aberto.",
    ],
    en: {
      title: "The coach can also go lighter",
      items: [
        "Two workouts in a row to failure when the plan asks for reps in reserve: the coach suggests a lighter load. You decide. It only comes turned on when the reps also fell out of the range.",
        "A load jump only comes when every set used the same weight. Before, 60, 60 and 70 kg turned into a 72.5 suggestion.",
        "RIR 0 is no longer copied to the next set: after a failure the app asks again. Other values still come from the previous set.",
        "Average time and pace no longer count a workout logged again in 2 minutes or a long pause with the app open.",
      ],
    },
  },
  {
    version: "1.50.0",
    date: "2026-12-25",
    title: "O treino cabe na semana",
    items: [
      "Perdeu um treino? Ele não some mais: vem no próximo dia de treino e os outros andam uma casa. O dia da semana virou só sugestão.",
      "O app não põe dois treinos seguidos para os mesmos músculos: se ontem foi perna, hoje vem outro na frente.",
      "Semana corrida: em \"Vou treinar menos dias esta semana\", diga quantos treinos cabem e o app propõe quais fazer. Os outros ficam para a semana seguinte e não contam como falta.",
      "Aviso no Início quando uma prioridade do plano passa 10 dias sem treino direto, com o treino que resolve.",
      "Lembretes, calendário, fim de treino e a Mesa mostram o mesmo próximo treino.",
      "Correção: abrir um treino ou uma análise que já não existe (por um aviso antigo, por exemplo) deixava a tela em branco. Agora o app diz o que houve e volta.",
    ],
    en: {
      title: "Training that fits your week",
      items: [
        "Missed a workout? It no longer disappears: it comes on your next training day and the others move down one. The weekday is now only a suggestion.",
        "The app won't put two workouts for the same muscles back to back: if yesterday was legs, another one goes first today.",
        "Busy week: in \"I have fewer days this week\", say how many workouts fit and the app suggests which ones to do. The rest move to next week and don't count as missed.",
        "A notice on Home when a priority in your plan goes 10 days without direct work, with the workout that covers it.",
        "Reminders, calendar, workout summary and Mesa all show the same next workout.",
        "Fix: opening a workout or analysis that no longer exists (from an old notification, for example) left a blank screen. Now the app says what happened and takes you back.",
      ],
    },
  },
  {
    version: "1.49.0",
    date: "2026-12-25",
    title: "Nada some, nada trava",
    items: [
      "Deslizar um item da lista agora só mostra o botão. Para apagar, é preciso tocar nele.",
      "Exercício do plano que você tira do treino fica em \"Fora de hoje\", com as séries guardadas, e pode voltar até o fim do treino.",
      "O Finalizar mostra o que ficou de fora e avisa se era prioridade. O Claude também fica sabendo.",
      "Se uma tela der erro, aparece um aviso com \"Voltar ao início\" e \"Baixar backup\", no lugar da tela em branco.",
      "Um registro com problema não segura mais a sincronização dos outros.",
      "Alguns textos que ainda apareciam em português no app em inglês foram traduzidos.",
    ],
    en: {
      title: "Nothing disappears, nothing gets stuck",
      items: [
        "Swiping an item in a list now only shows the button. You have to tap it to delete.",
        "A planned exercise you take out of the workout stays under \"Not today\", with its sets kept, and you can bring it back until you finish.",
        "Finish shows what was left out and tells you if it was a priority. Claude gets to know it too.",
        "If a screen fails, you see a message with \"Back to start\" and \"Download backup\" instead of a blank screen.",
        "One bad record no longer holds back syncing for the rest.",
        "Some texts that still showed in Portuguese in the English app are now translated.",
      ],
    },
  },
  {
    version: "1.48.0",
    date: "2026-12-25",
    title: "O 3D saiu do app",
    items: [
      "Agora que todos os exercícios têm vídeo, o boneco 3D saiu.",
      "Se o vídeo não carregar (sem internet) ou se o exercício for criado por você, aparece o desenho, como antes.",
    ],
    en: {
      title: "3D is gone",
      items: [
        "Now that every exercise has a video, the 3D figure was removed.",
        "If the video can't load (no internet) or you created the exercise yourself, you still see the drawing.",
      ],
    },
  },
  {
    version: "1.47.0",
    date: "2026-12-25",
    title: "A lista inteira em vídeo",
    items: [
      "Os 64 exercícios de Pilates com aparelhos (Reformer, Cadillac, Chair e Barrel) agora têm vídeo.",
      "Com eles, todos os 445 exercícios que o app sugere têm vídeo. Cada um só baixa quando você abre o exercício.",
    ],
    en: {
      title: "The whole list on video",
      items: [
        "The 64 Pilates exercises on equipment (Reformer, Cadillac, Chair and Barrel) now have a video.",
        "With them, all 445 exercises the app suggests have a video. Each one only downloads when you open the exercise.",
      ],
    },
  },
  {
    version: "1.46.0",
    date: "2026-12-25",
    title: "Pilates de solo em vídeo",
    items: [
      "Os 51 exercícios de Pilates feitos no chão agora têm vídeo. Ao todo são 381.",
      "Faltam só os 64 de Pilates com aparelhos (Reformer, Cadillac, Chair e Barrel), que seguem com o desenho até o vídeo ficar pronto.",
    ],
    en: {
      title: "Mat Pilates on video",
      items: [
        "All 51 mat Pilates exercises now have a video. That makes 381 in total.",
        "Only the 64 Pilates exercises on equipment (Reformer, Cadillac, Chair and Barrel) are left; they keep the drawing until their video is ready.",
      ],
    },
  },
  {
    version: "1.45.0",
    date: "2026-12-25",
    title: "Funcional e mobilidade em vídeo",
    items: [
      "Mais 70 exercícios com vídeo: kettlebell, medicine ball, corda naval, saltos, TRX, caminhadas com peso e os alongamentos que faltavam. Ao todo são 330.",
      "Agora só faltam os de Pilates, que seguem com o desenho até o vídeo ficar pronto.",
    ],
    en: {
      title: "Functional and mobility on video",
      items: [
        "70 more exercises with a video: kettlebell, medicine ball, battle ropes, jumps, TRX, loaded carries and the remaining stretches. That makes 330 in total.",
        "Only the Pilates ones are left; they keep the drawing until their video is ready.",
      ],
    },
  },
  {
    version: "1.44.0",
    date: "2026-12-24",
    title: "Toda a academia em vídeo",
    items: [
      "Mais 58 exercícios com vídeo: o resto do peito, pernas, glúteo, lombar, abdômen e cardio (esteira, bicicleta e rua). Com isso, todos os exercícios de academia da lista têm vídeo; ao todo são 260.",
      "Faltam os de mobilidade, os funcionais e os de Pilates, que seguem com o desenho até o vídeo ficar pronto.",
    ],
    en: {
      title: "The whole gym on video",
      items: [
        "58 more exercises with a video: the rest of the chest ones, legs, glutes, lower back, abs and cardio (treadmill, bike and outdoors). Every gym exercise in the list now has a video, 260 in total.",
        "Mobility, functional and Pilates exercises are next; they keep the drawing until their video is ready.",
      ],
    },
  },
  {
    version: "1.43.0",
    date: "2026-12-24",
    title: "Costas, ombro e peito em vídeo",
    items: [
      "Mais 61 exercícios de academia com vídeo: o resto das puxadas e remadas, os de ombro e boa parte dos de peito. Agora são 202 com vídeo.",
      "Quatro vídeos de rosca alternada foram refeitos: o halter borrava quando o braço subia.",
    ],
    en: {
      title: "Back, shoulders and chest on video",
      items: [
        "61 more gym exercises with a video: the rest of the pulldowns and rows, the shoulder ones and many of the chest ones. That makes 202 with a video.",
        "Four alternating curl videos were redone: the dumbbell blurred as the arm went up.",
      ],
    },
  },
  {
    version: "1.42.0",
    date: "2026-12-24",
    title: "Mais 84 exercícios em vídeo",
    items: [
      "Começou o resto da lista: mais 84 exercícios de academia agora têm vídeo com o corpo de vidro. São os de bíceps, tríceps e antebraço, boa parte das remadas, algumas puxadas e os encolhimentos de ombro (shrugs).",
      "Os aparelhos seguem o estilo dos de uma academia comum.",
      "O resto da lista chega em partes. Estes vídeos só baixam quando você abre o exercício.",
    ],
    en: {
      title: "84 more exercises on video",
      items: [
        "The rest of the list has started: 84 more gym exercises now have a glass body video. They cover biceps, triceps and forearms, many of the rows, some pulldowns, and the shrugs.",
        "The machines follow the style of a regular commercial gym.",
        "The rest of the list will arrive in parts. These videos only download when you open the exercise.",
      ],
    },
  },
  {
    version: "1.41.1",
    date: "2026-12-24",
    title: "Barra do descanso no lugar",
    items: [
      "Treino no iPhone: a barra do descanso podia parar no meio da tela ao rolar, depois de digitar a carga ou as repetições. Agora ela acompanha a tela, sempre embaixo.",
      "Concluir a série fecha o teclado.",
    ],
    en: {
      title: "Rest bar back in place",
      items: [
        "Workout on iPhone: the rest bar could get stuck in the middle of the screen when scrolling, after typing the weight or reps. It now follows the screen, always at the bottom.",
        "Completing a set closes the keyboard.",
      ],
    },
  },
  {
    version: "1.41.0",
    date: "2026-12-24",
    title: "Todo o seu treino em vídeo",
    items: [
      "Mais 50 vídeos com o corpo de vidro: agora todos os exercícios do plano têm vídeo, do aquecimento ao alongamento final.",
      "O vídeo do Standing Dumbbell Lateral Raises foi refeito: a palma da mão estava virada para o lado errado.",
      "Os vídeos do plano ficam guardados no aparelho e funcionam sem internet. São uns 10 MB, baixados uma vez só.",
    ],
    en: {
      title: "Your whole workout on video",
      items: [
        "50 more glass body videos: every exercise in the plan now has one, from the warm-up to the final stretch.",
        "The Standing Dumbbell Lateral Raises video was redone: the palm was facing the wrong way.",
        "The plan's videos are kept on the device and work offline. They take about 10 MB, downloaded only once.",
      ],
    },
  },
  {
    version: "1.40.0",
    date: "2026-12-24",
    title: "Vídeos com o corpo de vidro",
    items: [
      "Quatro exercícios ganharam vídeo com o mesmo corpo do boneco dos músculos: Smith Machine Lunges, Seated Leg Curls, Back Extension e Standing Dumbbell Lateral Raises.",
      "Eles também funcionam sem internet quando estão no seu plano.",
    ],
    en: {
      title: "Glass body videos",
      items: [
        "Four exercises now have a video with the same body as the muscle figure: Smith Machine Lunges, Seated Leg Curls, Back Extension and Standing Dumbbell Lateral Raises.",
        "They also work offline when they are in your plan.",
      ],
    },
  },
  {
    version: "1.39.0",
    date: "2026-12-24",
    title: "Boneco novo dos músculos",
    items: [
      "O boneco agora é um corpo anatômico de frente e costas, com pele de vidro e o músculo aceso como brasa, na cor do treino.",
      "Antes do treino, ele mostra o que vai ativar: músculos principais bem acesos e os de apoio mais fracos.",
      "Depois do treino, o brilho segue as séries feitas, com a lista de séries por músculo logo abaixo.",
      "O corpo novo também está em Evolução, Progresso, Corpo e na lista de exercícios, e funciona sem internet.",
    ],
    en: {
      title: "New muscle figure",
      items: [
        "The figure is now an anatomical body, front and back, with glass skin and muscles that glow like embers in the workout's color.",
        "Before the workout it shows what you will activate: main muscles fully lit and supporting ones dimmer.",
        "After the workout the glow follows the sets you did, with sets per muscle listed right below.",
        "The new body is also in Evolution, Progress, Body and the exercise list, and it works offline.",
      ],
    },
  },
  {
    version: "1.38.0",
    date: "2026-12-24",
    title: "Números de verdade no treino",
    items: [
      "Cada série já vem com a própria meta de repetições, em vez de copiar a série anterior. Se você fez menos, a próxima também baixa.",
      "O treinador só sobe a carga sozinho quando você confirmou as reps. Na dúvida, o aumento aparece desligado e você decide.",
      "Rampa automática no primeiro exercício pesado do dia (50%, 70% e 85% da carga), quando o plano não traz a dele.",
      "Aquecimento com cronômetro: mostra o exercício certo, o segundo lado e cada série, e marca o item no fim.",
      "Série sem carga e sem repetições não conta mais como feita.",
      "O RIR da primeira série e o botão Começar treino ficam sempre à vista.",
      "Cardio concluído sem digitar grava só o tempo; batimentos e calorias, só se você anotar.",
    ],
    en: {
      title: "Real numbers in your workout",
      items: [
        "Each set now comes with its own rep goal instead of copying the previous set. If you did fewer, the next one drops too.",
        "The coach only raises the load on its own when you confirmed the reps. When in doubt, the increase shows up turned off and you decide.",
        "Automatic ramp-up on the first heavy exercise of the day (50%, 70% and 85% of the load) when the plan doesn't bring its own.",
        "Timed warm-up: shows the right exercise, the second side and each set, and checks the item off at the end.",
        "A set with no load and no reps no longer counts as done.",
        "RIR on the first set and the Start workout button are always in view.",
        "Cardio finished without typing saves only the time; heart rate and calories only if you write them down.",
      ],
    },
  },
  {
    version: "1.37.1",
    date: "2026-12-23",
    title: "Avisos no iPhone",
    items: ["Corrigido o motivo de a Apple recusar os avisos: lembretes, fim do descanso e a notificação de teste."],
    en: {
      title: "Notifications on iPhone",
      items: ["Fixed what made Apple refuse the notifications: reminders, end of rest and the test notification."],
    },
  },
  {
    version: "1.37.0",
    date: "2026-12-23",
    title: "Abre mais leve",
    items: [
      "O app abre carregando cerca de 30% menos: as outras telas chegam logo depois do Início.",
      "No desenho e no 3D a descida agora leva o dobro da subida, como deve ser no treino.",
      "Por dentro: a tela de treino foi dividida e a regra da próxima série ficou uma só, na tela e na notificação.",
    ],
    en: {
      title: "Opens lighter",
      items: [
        "The app opens loading about 30% less: the other screens arrive right after Home.",
        "In the drawing and in 3D, lowering now takes twice as long as lifting, as it should in training.",
        "Under the hood: the workout screen was split, and the next-set rule is now a single one, on screen and in the notification.",
      ],
    },
  },
  {
    version: "1.36.0",
    date: "2026-12-23",
    title: "Cada treino termina com uma decisão",
    items: [
      "O fim do treino mostra o alvo da próxima vez, com carga e repetições de cada exercício, no lugar das toneladas.",
      "Botão \"+1 rep\" ao lado de Concluir série, e um sinal de = nas séries concluídas sem mexer nos números.",
      "Concluir série fica sempre à vista: a figura começa menor e encolhe depois da primeira série.",
      "\"Doeu aqui\", nos três pontos do exercício: a dor fica ligada a ele e volta na próxima vez, com carga menor se passou de 3.",
      "No dia seguinte a um treino com dor, o Início pergunta se voltou ao normal. Se não voltou, o que carrega a região vai mais leve por 7 dias.",
      "Semana leve sugerida quando a carga cai em dois treinos, com sono ruim e pouca disposição.",
      "Platô agora vem com uma proposta (descanso, repetições ou troca) e o botão Aplicar no plano.",
    ],
    en: {
      title: "Every workout ends with a decision",
      items: [
        "The end of the workout shows the target for next time, with load and reps for each exercise, instead of tonnes.",
        "A \"+1 rep\" button next to Complete set, and an = sign on sets completed without touching the numbers.",
        "Complete set is always in sight: the figure starts smaller and shrinks after the first set.",
        "\"It hurt here\", in the exercise's three dots: the pain stays linked to it and comes back next time, with a lighter load if it was above 3.",
        "The day after a workout with pain, Home asks if it is back to normal. If not, whatever loads that area goes lighter for 7 days.",
        "A light week is suggested when loads drop in two workouts, with poor sleep and low energy.",
        "Plateaus now come with a proposal (rest, reps or swap) and an Apply to plan button.",
      ],
    },
  },
  {
    version: "1.35.0",
    date: "2026-12-23",
    title: "O treinador puxa a próxima repetição",
    items: [
      "Meta por série: fez 8, 8, 8 na última vez, a meta de hoje é 9, 8, 8. Ela aparece antes de começar e em cada série.",
      "Dois treinos seguidos na falha: a meta vira repetir as mesmas reps deixando 1 na reserva, e a carga que o plano subiria fica segura.",
      "\"Quanto tempo você tem?\": escolha os minutos e o treino é cortado do menos importante para o mais. Os principais e as prioridades ficam.",
      "Treino que ficou para trás aparece no Início, com o botão Fazer hoje. Dá também para levar os principais dele ao começar outro treino.",
      "A previsão de tempo dessa tela usa o seu ritmo de verdade nos últimos treinos.",
    ],
    en: {
      title: "The coach pulls the next rep",
      items: [
        "Goals per set: did 8, 8, 8 last time, today's goal is 9, 8, 8. It shows before you start and on each set.",
        "Two workouts in a row to failure: the goal becomes repeating the same reps with 1 in reserve, and a load increase in the plan is held back.",
        "\"How much time do you have?\": pick the minutes and the workout is cut from least to most important. Main and priority lifts stay.",
        "A workout left behind shows on Home with a Do it today button. You can also take its main lifts along when starting another workout.",
        "The time estimate on that screen uses your real pace from recent workouts.",
      ],
    },
  },
  {
    version: "1.34.0",
    date: "2026-12-23",
    title: "Feito para o iPhone",
    items: [
      "Fim do descanso com a tela apagada: o iPhone recebe uma notificação. Ligue em Ajustes → Treino e academia.",
      "Notificação de teste: se o iPhone recusar, o app mostra o motivo e tenta se recadastrar sozinho.",
      "O bipe do descanso toca no iPhone por cima da música. No modo silencioso ele fica mudo.",
      "O resumo do treino diz se ele já está guardado na nuvem ou só neste celular.",
      "Se o mesmo treino aparecer duas vezes no mesmo dia, o Início pergunta qual apagar.",
      "Em teste: um atalho do iPhone pode mandar peso e sono do app Saúde (Ajustes → Seus dados).",
    ],
    en: {
      title: "Made for the iPhone",
      items: [
        "End of rest with the screen off: the iPhone gets a notification. Turn it on in Settings → Training and gym.",
        "Test notification: if the iPhone refuses it, the app shows why and tries to register again on its own.",
        "The rest beep plays on iPhone over your music. In silent mode it stays mute.",
        "The workout summary says whether it is saved to the cloud or only on this phone.",
        "If the same workout shows up twice on the same day, Home asks which one to delete.",
        "Experimental: an iPhone shortcut can send weight and sleep from the Health app (Settings → Your data).",
      ],
    },
  },
  {
    version: "1.33.0",
    date: "2026-12-23",
    title: "Números e sugestões certas",
    items: [
      "O treinador aprende o salto de carga de cada aparelho pelo seu histórico. Quando o próximo peso é um salto grande demais, ele mantém a carga e pede uma repetição a mais.",
      "Aquecimento não recebe mais sugestão de carga nem conta em volume e recordes.",
      "Exercício parado há 3 semanas ou mais volta com carga menor, mesmo quando o plano traz a carga.",
      "Séries por tempo (ex.: 45 s) não contam mais como 45 repetições.",
      "Dor: \"Outro\" agora pergunta onde é, e uma dor acima de 3/10 já aparece no Início na primeira vez.",
      "Trocar exercício não sugere mais o que está vetado ou suspenso.",
      "Lembretes no idioma do app e com a duração da semana certa.",
      "Cardio: corrida e caminhada ao ar livre e caminhada na esteira.",
    ],
    en: {
      title: "Numbers and suggestions you can trust",
      items: [
        "The coach learns each machine's real weight step from your history. When the next weight is too big a jump, it keeps the load and asks for one more rep.",
        "Warm-ups no longer get load suggestions or count towards volume and records.",
        "An exercise you haven't done for 3 weeks or more comes back lighter, even when the plan sets the load.",
        "Timed sets (e.g. 45 s) no longer count as 45 reps.",
        "Pain: \"Other\" now asks where it is, and pain above 3/10 shows on Home the first time.",
        "Swapping an exercise no longer suggests vetoed or suspended ones.",
        "Reminders follow the app language and use the right week's duration.",
        "Cardio: outdoor run and walk, and treadmill walk.",
      ],
    },
  },
  {
    version: "1.32.2",
    date: "2026-12-18",
    title: "Sem zoom no celular",
    items: ["A tela não amplia mais com pinça nem toque duplo no celular."],
    en: { title: "No zoom on the phone", items: ["The screen no longer zooms in with a pinch or double tap on the phone."] },
  },
  {
    version: "1.32.1",
    date: "2026-12-18",
    title: "Carga certa ao concluir e aviso completo no Finalizar",
    items: [
      "Ao concluir uma série sem digitar, o app grava a mesma carga que mostra: a série 1 puxa a série 1 da última vez, a 2 puxa a 2 e assim por diante. Antes podia gravar a carga da última série da vez anterior (ex.: mostrava 40 kg e gravava 30).",
      "O botão \"Série feita\" da notificação também puxa a carga e as reps da última vez.",
      "No Finalizar, o aviso de séries sem marcar agora lista também o cardio (ex.: a escada), não só os outros exercícios.",
    ],
    en: {
      title: "Right load when completing and a full check on Finish",
      items: [
        "When you complete a set without typing, the app saves the same load it shows: set 1 takes set 1 from last time, set 2 takes set 2, and so on. Before, it could save the load of last time's final set (e.g. it showed 40 kg and saved 30).",
        "The notification's \"Set done\" button also takes last time's load and reps.",
        "On Finish, the unmarked sets check now also lists cardio (e.g. the stair climber), not only the other exercises.",
      ],
    },
  },
  {
    version: "1.32.0",
    date: "2026-12-16",
    title: "Um visual só e Progresso mais enxuto",
    items: [
      "O visual Clássico saiu: o app fica só com a Atmosfera, que já era o padrão. A opção \"Visual\" sumiu dos Ajustes.",
      "Com isso, o treino ativo é sempre a tela única (a série da vez em número grande, a tabela embaixo e o desenho ou 3D). O alternador Lista | Série saiu.",
      "A aba Análises entrou na Evolução: embaixo dela, \"Histórico do período\" traz os treinos, o volume por semana, os músculos do período e a comparação entre blocos. Recordes e quem mais evoluiu ficam só em cima, sem repetir.",
    ],
    en: {
      title: "One look and a leaner Progress",
      items: [
        "The Classic look is gone: the app keeps only Atmosphere, which was already the default. The \"Look\" option left Settings.",
        "So the active workout is always the single screen (the current set in big numbers, the table below and the drawing or 3D). The List | Set switch is gone.",
        "The Analytics tab moved into Trends: below it, \"Period history\" has your workouts, weekly volume, the period's muscles and the block comparison. Records and top gains stay only at the top, without repeating.",
      ],
    },
  },
  {
    version: "1.31.0",
    date: "2026-12-16",
    title: "Ciclos com objetivo e revisão",
    items: [
      "O Início mostra o ciclo atual: em que semana você está, o objetivo do ciclo e a faixa das semanas com o deload marcado.",
      "Os ciclos agora seguem um combinado: de 4 a 6 semanas, a última de deload e um objetivo em uma frase. O Claude recebe essa regra, e o app avisa (sem bloquear) quando um plano foge dela.",
      "No fim do ciclo, \"Pedir a revisão do ciclo ao Claude\" manda o relatório do ciclo inteiro. O Claude compara com o objetivo e grava a revisão pelo conector, e o cartão do fim do ciclo passa a abrir essa revisão.",
    ],
    en: {
      title: "Cycles with a goal and a review",
      items: [
        "Home shows the current cycle: which week you're in, the cycle's goal and the strip of weeks with the deload marked.",
        "Cycles now follow one rule: 4 to 6 weeks, the last one a deload, and a one-sentence goal. Claude gets this rule, and the app warns (without blocking) when a plan breaks it.",
        "At the end of the cycle, \"Ask Claude for the cycle review\" sends the whole cycle's report. Claude compares it with the goal and saves the review through the connector, and the end-of-cycle card then opens that review.",
      ],
    },
  },
  {
    version: "1.30.0",
    date: "2026-12-16",
    title: "Evolução: sua força num painel",
    items: [
      "Progresso abre na nova aba Evolução, escura e direta: um número grande com a variação da sua força estimada (as últimas 4 semanas contra as 8 anteriores), recordes do mês, séries da semana e quantos exercícios estão parados.",
      "O mapa muscular mostra a semana atual: quantas séries cada músculo já levou contra a meta do bloco.",
      "Força por exercício: o 1RM estimado de cada exercício do plano, com o gráfico dos últimos treinos e quanto subiu.",
      "Aviso de platô: exercício sem recorde há 3 semanas ou mais (em 3+ treinos) aparece em destaque. O app só avisa; mudar fica para o próximo bloco.",
    ],
    en: {
      title: "Trends: your strength on one board",
      items: [
        "Progress now opens on the new Trends tab, dark and to the point: one big number with how your estimated strength moved (last 4 weeks vs the 8 before), this month's records, this week's sets and how many exercises are stuck.",
        "The muscle map shows the current week: how many sets each muscle got against the block target.",
        "Strength by exercise: the estimated 1RM of every exercise in the plan, with a chart of the last workouts and how much it rose.",
        "Plateau alert: an exercise with no record for 3+ weeks (over 3+ workouts) is highlighted. The app only flags it; changes are for the next block.",
      ],
    },
  },
  {
    version: "1.29.0",
    date: "2026-12-16",
    title: "Treinador que ajusta o dia",
    items: [
      "No \"Antes de começar\", o treinador agora muda o treino de hoje com o que você responde e com as cargas da última vez: sugere a carga de cada exercício (sobe um salto quando você bateu o topo da faixa com o RIR pedido), corta uma série num dia ruim e troca o exercício que carrega a região que dói.",
      "Cada ajuste aparece numa lista e você liga ou desliga com um toque. Só o que ficar ligado entra no treino. A carga escrita no plano só muda para baixo, num dia ruim.",
      "No treino, o exercício ajustado mostra o que o treinador mudou, e os ajustes vão no relatório e no conector do Claude.",
      "Ao finalizar, se ficou série sem marcar, o app mostra quais e pergunta: \"Fiz\" marca com os números da tela, \"Não fiz\" deixa de fora.",
    ],
    en: {
      title: "A coach that adjusts the day",
      items: [
        "In \"Before you start\", the coach now changes today's workout from your answers and last time's loads: it suggests each exercise's load (one step up when you hit the top of the range at the target RIR), drops a set on a rough day and swaps the exercise that loads the area that hurts.",
        "Each adjustment shows in a list and you turn it on or off with a tap. Only what stays on goes into the workout. A load written in the plan only goes down, on a rough day.",
        "During the workout, an adjusted exercise shows what the coach changed, and the adjustments go in the report and the Claude connector.",
        "When finishing, if some sets weren't checked, the app shows which ones and asks: \"Did it\" checks them with the numbers on screen, \"Skipped\" leaves them out.",
      ],
    },
  },
  {
    version: "1.28.0",
    date: "2026-12-04",
    title: "Deslizar entre exercícios",
    items: [
      "No treino, deslize o exercício para o lado para ir ao próximo ou voltar ao anterior. O cartão sai de lado e o próximo entra com uma mola leve; a barrinha do topo mostra onde você está.",
      "A lista \"A seguir\" mostra a miniatura de cada exercício.",
      "A primeira série puxa as repetições da última vez quando a meta é uma faixa (ex.: 8–10).",
      "Topo do treino cabe inteiro no celular (o Finalizar não corta mais), o descanso ficou sólido com o próximo exercício escrito inteiro, e a tabela só mostra a coluna RIR quando tem RIR.",
      "Ao trocar de exercício, a tela volta para o começo dele em vez de parar no meio.",
    ],
    en: {
      title: "Swipe between exercises",
      items: [
        "During a workout, swipe the exercise sideways to go to the next one or back. The card slides out and the next one springs in; the bar at the top shows where you are.",
        "The \"Up next\" list shows a thumbnail of each exercise.",
        "The first set pulls last time's reps when the goal is a range (e.g. 8–10).",
        "The workout header fits on the phone (Finish is no longer cut off), the rest bar is solid with the next exercise written in full, and the table only shows the RIR column when there is RIR.",
        "When the exercise changes, the screen goes back to its start instead of stopping halfway.",
      ],
    },
  },
  {
    version: "1.27.1",
    date: "2026-12-04",
    title: "Miniaturas dos vídeos",
    items: [
      "Nas listas (Exercícios, escolher exercício, Início, Treinos, Progresso), os exercícios com vídeo mostram um quadro do vídeo com os músculos acesos no lugar do desenho parado.",
      "Cada miniatura tem poucos KB e fica guardada para as listas funcionarem sem internet.",
    ],
    en: {
      title: "Video thumbnails",
      items: [
        "In the lists (Exercises, exercise picker, Home, Workouts, Progress), exercises with a video show a still from the video with the muscles lit instead of the static drawing.",
        "Each thumbnail is a few KB and is kept so the lists work offline.",
      ],
    },
  },
  {
    version: "1.27.0",
    date: "2026-12-03",
    title: "Vídeos dos exercícios",
    items: [
      "Wide Grip Lat Pulldown, Seated Leg Press e Half Kneeling Hamstring Stretch agora mostram o vídeo do movimento, com o corpo e os músculos acesos, no lugar do desenho. Toque para pausar.",
      "Cada vídeo só baixa quando você abre o exercício, e o app guarda para usar sem internet só os do seu plano atual.",
      "Os outros exercícios continuam com o desenho até ganharem o vídeo deles.",
    ],
    en: {
      title: "Exercise videos",
      items: [
        "Wide Grip Lat Pulldown, Seated Leg Press and Half Kneeling Hamstring Stretch now show a video of the movement, with the body and the working muscles lit, instead of the drawing. Tap to pause.",
        "Each video only downloads when you open the exercise, and the app keeps offline only the ones in your current plan.",
        "The other exercises keep the drawing until they get their own video.",
      ],
    },
  },
  {
    version: "1.26.1",
    date: "2026-12-03",
    title: "Conferir desenhos novos no próprio app",
    items: [
      "Ajustes → Sobre o app → Conferir movimentos: abra o arquivo do lote que a outra IA gerou (ou cole o texto) e veja cada exercício animado, o desenho de hoje ao lado do novo, com a mesma conferência que o Claude faz ao importar.",
      "Nada muda nos seus desenhos: é só para olhar antes de mandar o arquivo ao Claude.",
    ],
    en: {
      title: "Check new drawings inside the app",
      items: [
        "Settings → About the app → Check movements: open the batch file the other AI made (or paste the text) and see each exercise animated, today's drawing next to the new one, with the same check Claude runs when importing.",
        "Your drawings don't change: it's only for looking before you send the file to Claude.",
      ],
    },
  },
  {
    version: "1.26.0",
    date: "2026-12-03",
    title: "Pergunta antes do treino e aquecimento em passos",
    items: [
      "Antes de começar, o Pulse pergunta como você chega: energia, sono e se tem alguma dor (de 0 a 10). A leitura do treinador diz o que fazer com as cargas hoje.",
      "A resposta fica guardada no treino e vai junto para o Claude (no relatório e no conector).",
      "O aquecimento virou uma lista de passos, \"Preparar o corpo\": toque para marcar cada um e em \"Aquecimento feito\" para seguir. A volta à calma também. A miniatura de cada item abre o desenho do movimento.",
      "Só no visual Atmosfera; o Clássico continua igual.",
    ],
    en: {
      title: "Check-in before training and step-by-step warm-up",
      items: [
        "Before you start, Pulse asks how you feel: energy, sleep and any pain (0 to 10). The coach's read tells you what to do with today's loads.",
        "Your answer is saved with the workout and goes to Claude (in the report and in the connector).",
        "The warm-up is now a list of steps, \"Get your body ready\": tap each one to check it off, then \"Warm-up done\" to move on. The cool-down too. Each item's thumbnail opens the movement drawing.",
        "Atmosphere look only; Classic stays the same.",
      ],
    },
  },
  {
    version: "1.25.0",
    date: "2026-12-03",
    title: "Funcional: peso corporal, saltos e corda naval",
    items: [
      "21 exercícios novos no Funcional (agora são 59), todos com desenho e Como fazer.",
      "Peso corporal: Bodyweight Squat, Walking Lunges, Inchworm, Squat Thrust, Hollow Body Hold, Spider-Man Push Up, Plank Jacks, High Knees e Butt Kicks.",
      "Saltos: Tuck Jump, Broad Jump, Split Jump, Lateral Bound, Pogo Jumps, Lateral Box Jump, Plyo Push Up e Depth Jump. O Como fazer de cada um avisa para cuidar do joelho e da lombar.",
      "Corda naval: Battle Rope Slams, Battle Rope Side to Side, Battle Rope Jumping Jacks e Battle Rope Alternating Waves. O Battle Rope Waves passou a ser a onda dupla, com as duas cordas juntas.",
    ],
    en: {
      title: "Functional: bodyweight, jumps and battle rope",
      items: [
        "21 new Functional exercises (59 in total), all with a drawing and How to.",
        "Bodyweight: Bodyweight Squat, Walking Lunges, Inchworm, Squat Thrust, Hollow Body Hold, Spider-Man Push Up, Plank Jacks, High Knees and Butt Kicks.",
        "Jumps: Tuck Jump, Broad Jump, Split Jump, Lateral Bound, Pogo Jumps, Lateral Box Jump, Plyo Push Up and Depth Jump. Each How to reminds you to take care of your knees and lower back.",
        "Battle rope: Battle Rope Slams, Battle Rope Side to Side, Battle Rope Jumping Jacks and Battle Rope Alternating Waves. Battle Rope Waves is now the double wave, both ropes together.",
      ],
    },
  },
  {
    version: "1.24.0",
    date: "2026-12-03",
    title: "Mudar o plano não mexe no passado",
    items: [
      "Quando o plano muda (pelo Claude, por arquivo ou editando aqui), a mudança vale da semana atual em diante. As semanas já treinadas continuam como eram no calendário e no dia de treino.",
      "Em Treinos, ao abrir uma semana que já passou, o dia mostra os exercícios como estavam naquela semana.",
    ],
    en: {
      title: "Changing the plan leaves the past alone",
      items: [
        "When the plan changes (from Claude, a file or editing here), the change applies from this week on. Weeks you already trained stay as they were in the calendar and on the workout day.",
        "In Workouts, opening a past week shows that day's exercises as they were that week.",
      ],
    },
  },
  {
    version: "1.23.1",
    date: "2026-12-03",
    title: "Descanso na tela de bloqueio",
    items: [
      "Na notificação do treino, o descanso agora mostra a hora em que acaba (ex.: \"Descanso até 21:42:30\"). Com a tela apagada o Chrome para de atualizar a contagem, mas a hora do fim continua certa.",
    ],
    en: {
      title: "Rest on the lock screen",
      items: ["The workout notification now shows when your rest ends (e.g. \"Rest until 9:42:30 PM\"). With the screen off Chrome stops updating the countdown, but the end time stays right."],
    },
  },
  {
    version: "1.23.0",
    date: "2026-12-03",
    title: "Desenhos revistos, um por um",
    items: [
      "Shoulder Joints Warmup with Dumbbells agora mostra o Cuban press: cotovelos sobem até o ombro, o antebraço gira para cima e os halteres sobem acima da cabeça.",
      "Refeitos do jeito certo: Low Cable Crossover (de lado, as mãos sobem de baixo até o peito), Thread the Needle, World's Greatest Stretch, Dead Hang, 90/90 Hip Switch, Leg Abduction (Machine), Standing Leg Curls, Lying Glute Stretch (Figure Four), Frog Stretch, Deep Squat Hold, Standing Quad Stretch, Butterfly Stretch, Cross-Body Shoulder Stretch e Overhead Triceps Stretch.",
      "As puxadas (Wide Grip Lat Pulldown e Wide Grip Pulldown with Parallel Grip) agora aparecem de costas, mostrando a dorsal trabalhando. No Single Arm Cable Row as pernas ficam quase esticadas.",
      "Saíram da biblioteca: Running in place, Jumping Jacks e Arm Circles.",
    ],
    en: {
      title: "Drawings reviewed one by one",
      items: [
        "Shoulder Joints Warmup with Dumbbells now shows the Cuban press: elbows rise to shoulder height, the forearms rotate up and the dumbbells go overhead.",
        "Redone the right way: Low Cable Crossover (side view, hands rise from low to chest height), Thread the Needle, World's Greatest Stretch, Dead Hang, 90/90 Hip Switch, Leg Abduction (Machine), Standing Leg Curls, Lying Glute Stretch (Figure Four), Frog Stretch, Deep Squat Hold, Standing Quad Stretch, Butterfly Stretch, Cross-Body Shoulder Stretch and Overhead Triceps Stretch.",
        "The pulldowns (Wide Grip Lat Pulldown and Wide Grip Pulldown with Parallel Grip) are now seen from behind, showing the lats working. In the Single Arm Cable Row the legs are almost straight.",
        "Removed from the library: Running in place, Jumping Jacks and Arm Circles.",
      ],
    },
  },
  {
    version: "1.22.0",
    date: "2026-12-03",
    title: "Desenho novo dos exercícios",
    items: [
      "O boneco dos exercícios ganhou corpo: coxa, panturrilha, braço e pé com volume, luz de cima e um contorno que separa as partes. A cabeça de lado mostra o rosto, para ver para onde a pessoa olha.",
      "O músculo trabalhado aparece com o formato do músculo, e a posição final fica apagada ao fundo durante a animação, mostrando aonde o movimento vai.",
      "Alongamentos desenhados do jeito que você faz: Knee to Wall Ankle Mobilization sem parede, e Half Kneeling Hamstring Stretch, Frog Stretch e os três de rolinho com desenho próprio.",
      "Machine Rear Delt Seated Fly agora é visto de cima, com as alavancas da máquina. O 3D continua como opção.",
    ],
    en: {
      title: "New exercise drawings",
      items: [
        "The exercise figure now has a real body shape: thighs, calves, arms and feet with volume, light from above and an outline that separates the parts. Seen from the side, the head shows the face, so you can tell where the person is looking.",
        "The working muscle is drawn with its own shape, and the end position stays faded in the background during the animation, showing where the movement goes.",
        "Stretches drawn the way you do them: Knee to Wall Ankle Mobilization without a wall, and Half Kneeling Hamstring Stretch, Frog Stretch and the three foam roller ones with their own drawings.",
        "Machine Rear Delt Seated Fly is now seen from above, with the machine levers. 3D is still an option.",
      ],
    },
  },
  {
    version: "1.21.0",
    date: "2026-12-03",
    title: "Novos alongamentos para os dias de perna",
    items: [
      "Cinco exercícios novos em Mobilidade: Half Kneeling Hamstring Stretch (posterior ajoelhado), Frog Stretch (sapo) e três com o rolinho de espuma: Foam Roller Glute Release (glúteo), Foam Roller Lower Back Release (lombar) e Foam Roller Thoracic Extension (alto das costas com a bola).",
      "Cada um tem o texto de Como fazer.",
    ],
    en: {
      title: "New stretches for leg days",
      items: [
        "Five new Mobility exercises: Half Kneeling Hamstring Stretch, Frog Stretch and three foam roller ones: Foam Roller Glute Release, Foam Roller Lower Back Release and Foam Roller Thoracic Extension (upper back, with a ball).",
        "Each one has its How to text.",
      ],
    },
  },
  {
    version: "1.20.0",
    date: "2026-12-03",
    title: "Claude mais simples e séries já preenchidas",
    items: [
      "Analisar com o Claude: no computador o botão agora copia o relatório (antes abria o menu de e-mail). É só colar numa conversa do Claude. No celular continua abrindo o app do Claude.",
      "Com o conector ligado, o Claude guarda a análise sozinho no seu histórico. Não precisa mais colar a resposta (ficou um botão pequeno para quem não usa o conector).",
      "No treino, ao concluir uma série, a próxima já vem com o peso, as repetições e o RIR da anterior. É só ajustar se mudou.",
      "Sem internet no treino, o aviso virou um ícone pequeno no topo e não cobre mais o tempo.",
    ],
    en: {
      title: "Simpler Claude and pre-filled sets",
      items: [
        "Analyze with Claude: on the computer the button now copies the report (it used to open the email menu). Just paste it into a Claude chat. On the phone it still opens the Claude app.",
        "With the connector on, Claude saves the analysis to your history by itself. No more pasting the answer (a small button stays for when the connector is off).",
        "In the workout, when you finish a set, the next one comes with the weight, reps and RIR of the previous one. Just adjust if it changed.",
        "Offline during a workout, the notice is now a small icon at the top and no longer covers the timer.",
      ],
    },
  },
  {
    version: "1.19.0",
    date: "2026-12-03",
    title: "Fim de treino igual ao protótipo",
    items: [
      "No visual Atmosfera, o fim do treino mostra as toneladas levantadas em número grande, o tempo, as séries e a comparação com o último treino igual.",
      "Novo: o destaque do treino, com a linha do seu 1RM estimado naquele exercício ao longo dos treinos.",
      "Novo: séries por músculo em barras e quanto cada recorde subiu.",
      "No Clássico, o fim do treino continua como antes.",
    ],
    en: {
      title: "Workout summary like the prototype",
      items: [
        "In the Atmosphere look, the end of the workout shows the tonnes lifted in a big number, the time, the sets and how it compares with the last matching workout.",
        "New: the workout highlight, with the line of your estimated 1RM for that exercise over time.",
        "New: sets per muscle as bars, and how much each record went up.",
        "In Classic, the summary stays as before.",
      ],
    },
  },
  {
    version: "1.18.0",
    date: "2026-11-27",
    title: "Corpo 3D em todo o treino",
    items: [
      "O corpo humano em 3D agora aparece em todos os exercícios do seu plano, não só nos três de teste.",
      "Os movimentos foram conferidos um a um: o pé fica apoiado na plataforma do leg press, a barra do pulldown passa à frente do rosto e desce até o peito, e bancos, encostos e rolos encostam no corpo sem atravessar.",
      "Mãos e pés no chão (Cat-Cow, prancha, Child's Pose) ficam apoiados de verdade, e as mãos fecham nos pegadores das máquinas.",
      "Lever Seated Row Machine, Machine Bicep Curl, Single Arm Incline Lateral Raise e o ClimbMill ganharam máquina e movimento novos.",
      "O corpo ficou com um contorno suave que o destaca do fundo escuro.",
    ],
    en: {
      title: "3D body across your workout",
      items: [
        "The human 3D body now shows in every exercise of your plan, not just the three test ones.",
        "Movements were checked one by one: the foot stays on the leg press platform, the pulldown bar passes in front of the face down to the chest, and benches, back pads and rollers touch the body without going through it.",
        "Hands and feet on the floor (Cat-Cow, plank, Child's Pose) now rest on it, and hands close around the machine handles.",
        "Lever Seated Row Machine, Machine Bicep Curl, Single Arm Incline Lateral Raise and the ClimbMill got a new machine and movement.",
        "The body has a soft outline that sets it apart from the dark background.",
      ],
    },
  },
  {
    version: "1.17.3",
    date: "2026-11-27",
    title: "Treino igual ao protótipo",
    items: [
      "Na Atmosfera, o treino ficou como no protótipo: fundo escuro com brilho leve no topo, topo numa linha com uma barrinha por exercício e o nome do exercício grande.",
      "A série da vez aparece em números enormes, com − e + embaixo. A tabela embaixo ficou limpa, só com os números e a coluna Anterior; tocar numa linha leva aquela série para os números grandes.",
      "À vista ficam só Trocar e Como fazer. Adicionar série, nota, pular e esconder a figura estão no ⋯.",
      "O descanso ocupa a tela inteira, com o anel grande, −15 s, +15 s, Pular e o que vem depois. \"Ver o treino\" volta para a tela do treino com o descanso na barra de baixo.",
      "\"A seguir\" virou uma lista simples com o nome e as séries.",
    ],
    en: {
      title: "Workout like the prototype",
      items: [
        "In Atmosfera, the workout now matches the prototype: dark background with a soft glow at the top, a one-line header with a bar per exercise and a large exercise name.",
        "The current set shows in huge numbers with − and + below. The table below is clean, numbers only plus a Previous column; tap a row to bring that set up.",
        "Only Swap and How to are visible. Add set, note, skip and hide figure are in the ⋯ menu.",
        "Rest takes the whole screen with a big ring, −15 s, +15 s, Skip and what comes next. \"See workout\" goes back with the rest in the bottom bar.",
        "\"Up next\" is now a simple list with names and sets.",
      ],
    },
  },
  {
    version: "1.17.2",
    date: "2026-11-26",
    title: "Treino numa tela só",
    items: [
      "Na Atmosfera, o treino virou uma tela só: em cima a animação com Desenho e 3D à vista, depois a série da vez em número grande com o botão Concluir série e, embaixo, a tabela com todas as séries e a carga de antes.",
      "O alternador Lista | Série saiu da Atmosfera. No visual Clássico ele continua igual.",
    ],
    en: {
      title: "Workout on one screen",
      items: [
        "In Atmosphere, the workout is now one screen: the animation on top with Drawing and 3D in view, then the current set in big numbers with the Complete set button and, below, the table with every set and the previous load.",
        "The List | Set switch left Atmosphere. In the Classic look it stays the same.",
      ],
    },
  },
  {
    version: "1.17.1",
    date: "2026-11-26",
    title: "Atmosfera mais marcada",
    items: [
      "A Atmosfera estava discreta demais, principalmente no PC. Agora a névoa na cor do treino é forte, o nome do treino fica grande, o corpo com os músculos do dia aparece maior e com brilho, e os números do dia (exercícios, minutos e semana) ficam grandes e finos.",
      "No treino, o nome do exercício fica grande, os números do modo Série ficam maiores e o ✓ da próxima série brilha na cor do dia.",
    ],
    en: {
      title: "A stronger Atmosphere",
      items: [
        "Atmosphere was too subtle, especially on PC. Now the haze in the workout color is strong, the workout name is big, the body with the day's muscles is bigger and glows, and the day's numbers (exercises, minutes and week) are big and thin.",
        "In the workout, the exercise name is big, the Set mode numbers are larger and the next set's ✓ glows in the day color.",
      ],
    },
  },
  {
    version: "1.17.0",
    date: "2026-11-26",
    title: "3D novo com corpo humano (prévia em 3 exercícios)",
    items: [
      "Seated Leg Press, Standing Dumbbell Lateral Raises e Wide Grip Lat Pulldown ganharam um corpo humano de verdade no 3D, com mãos que seguram o peso e os músculos do exercício acesos.",
      "As máquinas ficaram com acabamento (cantos arredondados) e o Wide Grip Lat Pulldown ganhou a máquina completa. Se você aprovar, o resto do plano vem em seguida.",
    ],
    en: {
      title: "New 3D with a human body (preview on 3 exercises)",
      items: [
        "Seated Leg Press, Standing Dumbbell Lateral Raises and Wide Grip Lat Pulldown now have a real human body in 3D, with hands that grip the weight and the exercise's muscles lit up.",
        "Machines got a finish (rounded corners) and Wide Grip Lat Pulldown got the full machine. If you approve, the rest of the plan comes next.",
      ],
    },
  },
  {
    version: "1.16.0",
    date: "2026-11-26",
    title: "Funcional: kettlebell, TRX e medicine ball",
    items: [
      "24 exercícios novos no Funcional: 10 de kettlebell (Turkish Get Up, Kettlebell Clean, Kettlebell Snatch, Kettlebell Windmill…), 8 de TRX (TRX Chest Press, TRX Pike, TRX Hamstring Curl…) e 6 de medicine ball (arremessos, Woodchop, Squat to Press…).",
      "Todos com desenho, 3D e Como fazer. O Funcional passou de 14 para 38 exercícios.",
    ],
    en: {
      title: "Functional: kettlebell, TRX and medicine ball",
      items: [
        "24 new Functional exercises: 10 kettlebell (Turkish Get Up, Kettlebell Clean, Kettlebell Snatch, Kettlebell Windmill…), 8 TRX (TRX Chest Press, TRX Pike, TRX Hamstring Curl…) and 6 medicine ball (throws, Woodchop, Squat to Press…).",
        "All with drawing, 3D and How to. Functional went from 14 to 38 exercises.",
      ],
    },
  },
  {
    version: "1.15.0",
    date: "2026-11-26",
    title: "Visual novo: Atmosfera",
    items: [
      "Início e treino ganharam o visual Atmosfera: uma névoa na cor do treino do dia ao fundo, cartões de vidro escuro, números finos e o botão principal claro.",
      "A animação do exercício e o Lista | Série continuam iguais.",
      "Prefere o de antes? Ajustes → Perfil → Visual → Clássico.",
    ],
    en: {
      title: "New look: Atmosphere",
      items: [
        "Home and workout got the Atmosphere look: a haze in the color of the day's workout, dark glass cards, thin numbers and a light main button.",
        "The exercise animation and List | Set stay the same.",
        "Prefer the previous one? Settings → Profile → Look → Classic.",
      ],
    },
  },
  {
    version: "1.14.1",
    date: "2026-11-26",
    title: "3D refeito nos exercícios do seu plano",
    items: [
      "12 exercícios do plano ganharam um 3D novo, feito à mão: Seated Leg Press, Toe Press on the Leg Press, Seated Calf Raises, Hammer Strength Horizontal Calf Extensions, Seated Leg Curls, Standing Leg Curls, Back Extension, Single Arm Cable Row, Single Leg Dumbbell Deadlift, Machine Rear Delt Seated Fly, Standing Shoulder External Rotation with Cable Row e World's Greatest Stretch.",
      "As máquinas aparecem de verdade (plataforma do leg press, rolos, almofadas e pegadores andam junto com o corpo) e o movimento ficou certo.",
    ],
    en: {
      title: "Redone 3D for the exercises in your plan",
      items: [
        "12 exercises from the plan got new hand-made 3D: Seated Leg Press, Toe Press on the Leg Press, Seated Calf Raises, Hammer Strength Horizontal Calf Extensions, Seated Leg Curls, Standing Leg Curls, Back Extension, Single Arm Cable Row, Single Leg Dumbbell Deadlift, Machine Rear Delt Seated Fly, Standing Shoulder External Rotation with Cable Row and World's Greatest Stretch.",
        "Machines now show up properly (the leg press platform, rollers, pads and handles move with the body) and the movement is right.",
      ],
    },
  },
  {
    version: "1.14.0",
    date: "2026-11-26",
    title: "Pilates nos aparelhos: Cadillac, Chair e Barrel",
    items: [
      "28 exercícios novos de Pilates em aparelho: 9 de Cadillac (Tower, Monkey, Breathing…), 10 de Chair (Pike, Swan, Washer Woman…) e 9 de Barrel, o aparelho novo no app (Ladder Barrel e Spine Corrector).",
      "Todos com desenho próprio e o aparelho desenhado junto, o 3D e o Como fazer. Agora o Pilates tem 115 exercícios.",
    ],
    en: {
      title: "Pilates on the apparatus: Cadillac, Chair and Barrel",
      items: [
        "28 new Pilates apparatus exercises: 9 on the Cadillac (Tower, Monkey, Breathing…), 10 on the Chair (Pike, Swan, Washer Woman…) and 9 on the Barrel, new in the app (Ladder Barrel and Spine Corrector).",
        "All with their own drawing including the apparatus, the 3D view and How to. Pilates now has 115 exercises.",
      ],
    },
  },
  {
    version: "1.13.0",
    date: "2026-11-26",
    title: "Muito mais Pilates: solo e Reformer",
    items: [
      "59 exercícios novos de Pilates: 35 de solo (o repertório clássico completo, como Corkscrew, Rollover, Boomerang e Side Bend, mais preparatórios como Pelvic Curl, Dead Bug e Clamshell) e 24 de Reformer (Short Box, Pulling Straps, Up Stretch, Side Splits, Jumpboard e outros).",
      "Cada um tem desenho próprio com os músculos em destaque, o 3D e o Como fazer. Os que giram o tronco ou são feitos deitado de lado ganharam pose 3D feita à mão.",
      "Ao adicionar exercício, o grupo Pilates (e qualquer grupo com vários aparelhos) mostra botões para filtrar por aparelho.",
      "O Teaser agora aparece em V de verdade (tronco para trás, pernas para a frente).",
    ],
    en: {
      title: "Much more Pilates: mat and Reformer",
      items: [
        "59 new Pilates exercises: 35 on the mat (the full classical repertoire, like Corkscrew, Rollover, Boomerang and Side Bend, plus prep work like Pelvic Curl, Dead Bug and Clamshell) and 24 on the Reformer (Short Box, Pulling Straps, Up Stretch, Side Splits, Jumpboard and more).",
        "Each one has its own drawing with the muscles highlighted, the 3D view and How to. Those that twist the torso or are done lying on your side got a hand-made 3D pose.",
        "When adding an exercise, the Pilates group (and any group with several pieces of equipment) shows buttons to filter by equipment.",
        "The Teaser now shows a real V (torso back, legs forward).",
      ],
    },
  },
  {
    version: "1.12.0",
    date: "2026-11-07",
    title: "Ajustes organizados, calendário claro e medidas compactas",
    items: [
      "Ajustes viraram um menu curto: Conta, Perfil, Treino e academia, Lembretes, Família, Claude, Seus dados e Sobre o app — cada um com um resumo e a própria página.",
      "Anilhas nos Ajustes com todas as bolinhas do mesmo tamanho.",
      "Calendário do Progresso: cada dia agora é igual à legenda. Treinou = fundo na cor do treino; faltou = contorno tracejado e número riscado; pulou com motivo = contorno amarelo. O quadro “Não treinou” soma faltas e pulos.",
      "Corpo → Todas as medidas em cartões de duas colunas: metade do tamanho, com o valor grande e a variação de 30 dias só quando mudou.",
    ],
    en: {
      title: "Organized settings, clear calendar and compact measurements",
      items: [
        "Settings became a short menu: Account, Profile, Workout and gym, Reminders, Family, Claude, Your data and About — each with a summary and its own page.",
        "Plates in Settings are all the same size.",
        "Progress calendar: each day now matches the legend. Trained = filled in the workout's color; missed = dashed outline and crossed-out number; skipped with a reason = yellow outline. The “Didn't train” box adds missed and skipped days.",
        "Body → All measurements in two-column cards: half the length, with the value large and the 30-day change only when it changed.",
      ],
    },
  },
  {
    version: "1.11.1",
    date: "2026-11-07",
    title: "Sem o app Android",
    items: ["O Pulse fica só no app instalado pelo Chrome: saiu de Ajustes a opção de baixar o app Android."],
    en: { title: "No Android app", items: ["Pulse stays only as the app installed from Chrome: the option to download the Android app was removed from Settings."] },
  },
  {
    version: "1.11.0",
    date: "2026-11-07",
    title: "Treinou?",
    items: [
      "Dia de treino que passou sem nada registrado aparece no Início: “Treinou?”. “Treinei” leva para lançar o treino; “Não treinei” pede o motivo (doença, viagem, trabalho…) e deixa contar o que houve.",
      "O motivo com o seu texto vai no relatório para o Claude, junto dos dias sem treino.",
      "A notificação do treino agora fica o treino inteiro, também com o Pulse aberto (como um player de música) — antes só aparecia depois de sair do app.",
    ],
    en: {
      title: "Did you train?",
      items: [
        "A training day that passed with nothing logged shows on Home: “Did you train?”. “I trained” takes you to log it; “I didn't train” asks the reason (illness, travel, work…) and lets you say what happened.",
        "The reason and your note go in the report for Claude, with the days you didn't train.",
        "The workout notification now stays for the whole workout, also with Pulse open (like a music player) — before it only showed after leaving the app.",
      ],
    },
  },
  {
    version: "1.10.0",
    date: "2026-11-05",
    title: "App Android do Pulse",
    items: [
      "Novo: o Pulse como app Android (Ajustes → Baixar o app Android do Pulse). Ele abre o mesmo Pulse de sempre, com os mesmos dados — só a notificação do treino passa a ser feita pelo próprio Android.",
      "No app Android, o descanso é um cronômetro de verdade na notificação: anda segundo a segundo, com a tela apagada, sem o Pulse aberto.",
      "Botões “✓ Série feita”, “+15 s” e “Pular” funcionam com a tela apagada; a notificação já passa para a próxima série (superset incluído) e o Pulse grava quando abrir.",
      "Vibra aos 10 s e no fim do descanso na hora certa. No Android 16 (One UI 8), o treino pode ir para a Now Bar da Samsung.",
      "Entrar no app Android: com a senha ou com o código de 6 letras (Ajustes → Conta, no celular já conectado). A digital não funciona dentro do app.",
    ],
    en: {
      title: "Pulse Android app",
      items: [
        "New: Pulse as an Android app (Settings → Download the Pulse Android app). It opens the same Pulse with the same data — only the workout notification is now made by Android itself.",
        "In the Android app, rest is a real timer in the notification: it ticks every second, with the screen off, without Pulse open.",
        "“✓ Set done”, “+15 s” and “Skip” work with the screen off; the notification moves to the next set (supersets included) and Pulse saves it when opened.",
        "Vibrates at 10 s and at the end of rest, on time. On Android 16 (One UI 8), the workout can show in Samsung's Now Bar.",
        "Signing in to the Android app: with your password or the 6-letter code (Settings → Account, on the phone already signed in). Fingerprint doesn't work inside the app.",
      ],
    },
  },
  {
    version: "1.9.0",
    date: "2026-11-05",
    title: "Notificação do treino nova",
    items: [
      "Notificação do treino redesenhada (a opção C que você escolheu): fechada, o ícone é um anel do descanso na cor do dia com o tempo dentro; puxando para baixo, abre um cartão com o anel grande, o próximo exercício, a série com carga e reps e as séries já feitas.",
      "O tempo do descanso anda na notificação (a cada 5 s, e a cada 1 s nos últimos 10). Vibra aos 10 s e no fim.",
      "Botões “✓ Série feita” e “+15 s” direto na notificação, sem abrir o app — no superset, já passa para o próximo da rodada.",
      "Ícone pequeno da barra de status mais nítido.",
    ],
    en: {
      title: "New workout notification",
      items: [
        "Workout notification redesigned (option C you picked): collapsed, the icon is a rest ring in the day colour with the time inside; pulled down, it opens a card with the big ring, the next exercise, the set with load and reps and the sets already done.",
        "Rest time moves in the notification (every 5 s, and every 1 s in the last 10). It vibrates at 10 s and at the end.",
        "“✓ Set done” and “+15 s” buttons right in the notification, without opening the app — in a superset it moves on to the next exercise of the round.",
        "Sharper small status-bar icon.",
      ],
    },
  },
  {
    version: "1.8.0",
    date: "2026-11-05",
    title: "Feedback direto para o Claude e cardio na Mesa",
    items: [
      "Feedback do app vai sozinho para o Claude: o que você anota em Ajustes → Feedback do app chega ao servidor e o Claude que mexe no app lê no começo de cada conversa. Não precisa mais copiar e colar.",
      "O que já virou melhoria sai da lista de pendentes e fica em “Resolvidas”, com a versão em que entrou.",
      "Cardio na Mesa: ao finalizar um treino com cardio, as calorias registradas aparecem no Hoje da Mesa.",
    ],
    en: {
      title: "Feedback straight to Claude and cardio in Mesa",
      items: [
        "App feedback goes to Claude on its own: what you write in Settings → App feedback reaches the server and the Claude that builds the app reads it at the start of every conversation. No more copy and paste.",
        "What already became an improvement leaves the pending list and moves to “Resolved”, with the version it shipped in.",
        "Cardio in Mesa: when you finish a workout with cardio, the logged calories show on Mesa's Today.",
      ],
    },
  },
  {
    version: "1.7.0",
    date: "2026-11-04",
    title: "Conector do Claude",
    items: [
      "Conector do Claude (Ajustes → Claude): o Claude, no claude.ai, lê seus treinos, cargas, peso e o plano, e publica o próximo bloco direto no app — sem copiar e colar. Ele sempre mostra antes o que muda e só publica depois do seu “pode publicar”.",
      "Como ligar: gere o endereço no app, cole em claude.ai → Configurações → Conectores → Adicionar conector personalizado, e ligue o conector “Pulse” na conversa.",
    ],
    en: {
      title: "Claude connector",
      items: [
        "Claude connector (Settings → Claude): Claude on claude.ai reads your workouts, loads, weight and plan, and publishes the next block straight into the app — no copy and paste. It always shows what changes first and only publishes after your “go ahead”.",
        "How to turn it on: create the address in the app, paste it in claude.ai → Settings → Connectors → Add custom connector, and turn on the “Pulse” connector in the chat.",
      ],
    },
  },
  {
    version: "1.6.0",
    date: "2026-11-04",
    title: "Lixeira, sem internet e mais fácil de ler",
    items: [
      "Lixeira: treino, medida, análise ou plano apagado fica 3 dias guardado no servidor e volta com um toque (o treino volta com as séries). Ajustes → Seus dados → Lixeira.",
      "Sem internet: aparece um aviso no topo e no Início — tudo fica salvo no celular e sobe quando a conexão voltar.",
      "Você na Mesa: em Ajustes → Família, escolha quem você é no app de dieta (peso e “Treinou hoje?” vão para essa pessoa).",
      "Tipo de treino (Ajustes → Treino): “Pilates e funcional” põe esses grupos primeiro e tira o RIR do treino.",
      "Textos cinza mais fortes (mais fáceis de ler na academia) e botões melhores para leitores de tela.",
      "Erros que aparecem na tela agora chegam ao servidor (só da sua conta), para serem corrigidos sem precisar de print.",
    ],
    en: {
      title: "Trash, offline and easier to read",
      items: [
        "Trash: a deleted workout, measurement, analysis or plan stays 3 days on the server and comes back with one tap (the workout comes back with its sets). Settings → Your data → Trash.",
        "Offline: a notice shows at the top and on Home — everything stays on the phone and goes up when the connection is back.",
        "You in Mesa: in Settings → Family, pick who you are in the diet app (weight and “Trained today?” go to that person).",
        "Training type (Settings → Workout): “Pilates and functional” lists those groups first and removes RIR from workouts.",
        "Stronger grey text (easier to read at the gym) and better buttons for screen readers.",
        "Errors shown on screen now reach the server (your account only), so they can be fixed without a screenshot.",
      ],
    },
  },
  {
    version: "1.5.0",
    date: "2026-11-04",
    title: "Resumo da semana, metas por músculo e pesagem guiada",
    items: [
      "Resumo da semana passada no Início (de segunda a quarta): treinos feitos × planejados, séries, recordes, peso médio e as metas de volume do bloco.",
      "Metas por músculo: quando o plano traz a meta de séries (ex.: deltoide lateral 16/semana), o Progresso mostra um traço na barra de cada músculo.",
      "Comparar blocos: no Progresso → Análises, o bloco atual ao lado do anterior (adesão, séries, tonelagem, peso e força).",
      "Dor repetida: se a mesma dor aparece em 2 dos últimos 4 treinos, o Início avisa.",
      "Antes de importar um plano, o app mostra o que muda: exercícios que entram, saem e mudam em cada dia.",
      "Onde o tempo foi: no detalhe do treino, quanto tempo cada exercício levou (com o descanso).",
      "Pesagem guiada: o Corpo mostra a média de 7 dias como número principal, e dá para ligar o lembrete nos dias de pesagem (Ajustes → Lembretes).",
    ],
    en: {
      title: "Weekly recap, muscle targets and guided weigh-ins",
      items: [
        "Last week's recap on Home (Monday to Wednesday): workouts done × planned, sets, records, average weight and the block's volume targets.",
        "Muscle targets: when the plan brings a set target (e.g. lateral delts 16/week), Progress shows a mark on each muscle's bar.",
        "Compare blocks: in Progress → Analytics, the current block next to the previous one (adherence, sets, tonnage, weight and strength).",
        "Repeated pain: if the same pain shows up in 2 of the last 4 workouts, Home warns you.",
        "Before importing a plan, the app shows what changes: exercises added, removed and changed on each day.",
        "Where the time went: in the workout detail, how long each exercise took (rest included).",
        "Guided weigh-ins: Body shows the 7-day average as the main number, and you can turn on a reminder on weigh-in days (Settings → Reminders).",
      ],
    },
  },
  {
    version: "1.4.0",
    date: "2026-11-04",
    title: "Treino na notificação, superset junto e trocar exercício",
    items: [
      "Treino na barra de notificações: ao sair do app com o treino aberto, aparece o treino, as séries feitas, a hora em que começou e até que horas vai o descanso — e vibra quando o descanso acaba. Liga/desliga em Ajustes → Treino.",
      "Superset numa tela só: os exercícios da rodada (A1, A2…) ficam juntos em cima; sem ir e voltar entre telas.",
      "Trocar exercício sempre disponível: além do substituto do plano, mostra exercícios parecidos (mesmo músculo) para quando o aparelho está ocupado.",
      "Semana exata: no dia de treino (Treinos → dia), escolha a semana do bloco e veja as séries e cargas exatas, inclusive o deload. A agenda do Início abre direto na semana certa.",
      "Modo série: botões de RIR (0 a 4), “Igual à última”, meta da série em destaque e deslizar para o lado para trocar de série.",
      "Recorde na hora: quando uma série bate seu melhor (1RM estimado), o app comemora na hora.",
      "Ícone novo (o selo do Pulse) e atalhos ao segurar o ícone: Treino de hoje, Registrar peso e Progresso.",
    ],
    en: {
      title: "Workout in notifications, supersets together and swap exercise",
      items: [
        "Workout in the notification bar: when you leave the app mid-workout, it shows the workout, sets done, start time and when the rest ends — and vibrates when rest is over. Toggle in Settings → Workout.",
        "Supersets on one screen: the round's exercises (A1, A2…) stay together at the top; no going back and forth.",
        "Swap exercise always available: besides the plan's substitute, it lists similar exercises (same muscle) for when the machine is taken.",
        "Exact week: in a training day (Workouts → day), pick the block week to see the exact sets and loads, deload included. The Home agenda opens on the right week.",
        "Set mode: RIR buttons (0 to 4), “Same as last time”, the set target highlighted and swipe sideways to change sets.",
        "Records on the spot: when a set beats your best (estimated 1RM), the app celebrates right away.",
        "New icon (the Pulse mark) and shortcuts when you hold the icon: Today's workout, Log weight and Progress.",
      ],
    },
  },
  {
    version: "1.3.3",
    date: "2026-10-29",
    title: "A Mesa dentro do Pulse",
    items: ["O app de dieta da família agora se chama Mesa e abre aqui dentro: Ajustes → Família → Mesa (no computador, também no menu lateral). Na primeira vez, ele pede a senha da família."],
    en: { title: "Mesa inside Pulse", items: ["The family diet app is now called Mesa and opens right here: Settings → Family → Mesa (on the computer, also in the side menu). The first time, it asks for the family password."] },
  },
  {
    version: "1.3.2",
    date: "2026-10-29",
    title: "Peso aparecendo no app de dieta",
    items: ["Corrigido: o peso (e o “Treinou hoje?”) do Rafael chegava ao app de dieta com o nome da conta (“rafa”) e não aparecia na pessoa Rafael. Agora aparece, inclusive o histórico."],
    en: { title: "Weight showing in the diet app", items: ["Fixed: Rafael’s weight (and “Trained today?”) reached the diet app under the account name (“rafa”) and didn’t show on Rafael. It shows now, history included."] },
  },
  {
    version: "1.3.1",
    date: "2026-10-29",
    title: "Peso oficial",
    items: ["O peso do Pulse é o oficial: o app de dieta mostra exatamente o peso de cada dia registrado aqui (com dois no mesmo dia, vale o mais novo; apagar aqui apaga lá). Na próxima sincronização, o histórico inteiro é conferido e corrigido lá."],
    en: { title: "Official weight", items: ["Pulse weight is the official one: the diet app shows exactly the weight of each day logged here (with two on the same day, the newest counts; deleting here deletes there). On the next sync the whole history is checked and fixed there."] },
  },
  {
    version: "1.3.0",
    date: "2026-10-29",
    title: "Modo série, termos explicados e supersets",
    items: [
      "Treino: novo “Modo série” (botão Lista | Série no topo). Mostra só a série da vez, com carga e repetições em número grande, botões − e + (5 kg na barra, 2,5 nos outros) e um ✓ grande. As séries feitas ficam em fichinhas em cima; toque numa para corrigir.",
      "Termos explicados: toque em RIR, 1RM estimado, Volume, Adesão, Massa magra, FFMI, IMC ou na fórmula da gordura para ver o que é. Termo nunca aberto tem um pontinho. Lista completa em Ajustes → Termos do app.",
      "Supersets mais claros: exercícios marcados A1, A2…; no treino aparece a sequência da rodada; no editor do dia a ligação fica destacada (“Junto com A2, sem descanso”).",
    ],
    en: {
      title: "Set mode, explained terms and supersets",
      items: [
        "Workout: new “Set mode” (List | Set switch at the top). It shows only the current set, with load and reps in big numbers, − and + buttons (5 kg on the barbell, 2.5 otherwise) and a big ✓. Done sets sit in chips above; tap one to fix it.",
        "Terms explained: tap RIR, estimated 1RM, Volume, Adherence, Lean mass, FFMI, BMI or the body-fat formula to see what it means. Terms never opened carry a small dot. Full list in Settings → App terms.",
        "Clearer supersets: exercises labeled A1, A2…; the workout shows the round order; the day editor highlights the link (“Paired with A2, no rest”).",
      ],
    },
  },
  {
    version: "1.2.3",
    date: "2026-10-29",
    title: "Atualização mais rápida",
    items: ["O app confere se tem versão nova toda vez que você volta para ele (e a cada hora aberto): o aviso “Nova versão disponível” aparece logo depois de cada melhoria."],
    en: { title: "Faster updates", items: ["The app checks for a new version every time you come back to it (and every hour while open): the “New version available” notice shows up right after each improvement."] },
  },
  {
    version: "1.2.2",
    date: "2026-10-29",
    title: "Acabamento",
    items: [
      "Deslizar para apagar (com “Desfazer”) agora também nas medidas, anotações do feedback, análises do Claude e treinos do histórico.",
      "“Desfazer” aparece embaixo, perto do dedo, com uma barrinha mostrando os 5 segundos.",
      "Semana no Início: linha de batimento mais forte, um ponto na cor do treino em cada pico e “hoje” pulsando.",
      "Dia perdido em cinza riscado (o vermelho ficou só para o app); “prioridade” só com contorno.",
      "Gráficos de Progresso em forma de picos e sem rótulos cortados; meta do peso não encosta mais no valor.",
      "No treino: cabeçalho sem texto aparecendo por baixo e anel de descanso maior.",
    ],
    en: {
      title: "Finishing touches",
      items: [
        "Swipe to delete (with “Undo”) now also on measurements, feedback notes, Claude analyses and workouts in history.",
        "“Undo” shows at the bottom, near your thumb, with a bar counting the 5 seconds.",
        "Week on Home: stronger heartbeat line, a dot in the workout's color on each peak and “today” pulsing.",
        "Missed day in grey strikethrough (red is only for the app now); “priority” with outline only.",
        "Progress charts as peaks and with no clipped labels; the weight goal no longer touches the value.",
        "During the workout: no text showing under the header and a bigger rest ring.",
      ],
    },
  },
  {
    version: "1.2.1",
    date: "2026-10-29",
    title: "Fim de treino que comemora",
    items: [
      "Resumo do treino: a linha da semana se desenha com o pico de hoje, mostra quantas séries do plano você fez e o que avançou (ex.: “+2,5 kg no …”). A comparação de volume só aparece quando sobe e com o treino quase completo.",
      "Início: depois de treinar aparece “Feito hoje”, com os músculos trabalhados e o botão “Ver resumo”.",
      "No treino: o ✓ da próxima série fica grande e na cor do dia; “Finalizar” só ganha destaque quando tudo acabou; histórico e remover foram para o botão “⋯”.",
    ],
    en: {
      title: "A workout ending that celebrates",
      items: [
        "Workout summary: the week line draws itself with today's peak, shows how many planned sets you did and what moved forward (e.g. “+2.5 kg on …”). The volume comparison only shows when it goes up and the workout is nearly complete.",
        "Home: after training you see “Done today”, with the muscles worked and a “See summary” button.",
        "During the workout: the ✓ of the next set is big and in the day's color; “Finish” only stands out when everything is done; history and remove moved to the “⋯” button.",
      ],
    },
  },
  {
    version: "1.2.0",
    date: "2026-10-29",
    title: "Arrastar e deslizar",
    items: [
      "Segure um exercício por meio segundo (o celular vibra) e arraste para mudar a ordem: no dia do treino, na ordem dos dias do programa e no “A seguir” do treino.",
      "Deslize para a esquerda para remover: curto mostra o botão “Remover”, longo ou rápido apaga direto.",
      "Apagou sem querer? O aviso tem “Desfazer” por 5 segundos (no treino, as séries feitas voltam junto).",
      "Exercício adicionado pisca no fim da lista para você ver onde caiu. As setas ↑↓ continuam lá.",
    ],
    en: {
      title: "Drag and swipe",
      items: [
        "Hold an exercise for half a second (the phone vibrates) and drag to reorder: in the workout day, the program's day order and “Up next” during the workout.",
        "Swipe left to remove: a short swipe shows the “Remove” button, a long or fast one deletes right away.",
        "Deleted by mistake? The notice has “Undo” for 5 seconds (in the workout, done sets come back too).",
        "An added exercise flashes at the end of the list so you see where it landed. The ↑↓ arrows are still there.",
      ],
    },
  },
  {
    version: "1.1.1",
    date: "2026-10-28",
    title: "Dois exercícios de mobilidade",
    items: [
      "Novos na biblioteca (Exercícios → Mobilidade): Shoulder Joints Warmup with Dumbbells e Floor Slides (o Wall Slides deitado de barriga para cima).",
      "Os dois com desenho, 3D e “Como fazer”, e já entram na lista que vai para o Claude montar os treinos.",
    ],
    en: {
      title: "Two mobility exercises",
      items: [
        "New in the library (Exercises → Mobility): Shoulder Joints Warmup with Dumbbells and Floor Slides (Wall Slides lying on your back).",
        "Both with drawing, 3D and “How to”, and already in the list that goes to Claude to build your workouts.",
      ],
    },
  },
  {
    version: "1.1.0",
    date: "2026-10-28",
    title: "Pulse com cara própria",
    items: [
      "Início: selo do Pulse, a semana como uma linha de batimento (um pico em cada dia treinado) e a agenda dos próximos treinos.",
      "Cartão do treino com o boneco de frente e de costas mostrando os músculos do dia; no descanso, o que ainda está se recuperando.",
      "No treino: o exercício atual fica em cima, com a figura grande; embaixo, “A seguir” e “Feitos”.",
      "Ao salvar o treino: resumo com os músculos trabalhados, duração, volume, comparação com o último treino igual, recordes e sequência.",
      "Números com fonte nova (Oswald).",
    ],
    en: {
      title: "Pulse with its own look",
      items: [
        "Home: Pulse badge, the week as a heartbeat line (a peak on each day you trained) and your upcoming workouts.",
        "Workout card with the front and back figure showing the day's muscles; on rest days, what is still recovering.",
        "During the workout: the current exercise sits on top with a big figure; below, “Up next” and “Done”.",
        "When you save a workout: a summary with muscles worked, duration, volume, comparison with the last same workout, records and streak.",
        "Numbers in a new font (Oswald).",
      ],
    },
  },
  {
    version: "1.0.2",
    date: "2026-10-28",
    title: "Português ou inglês",
    items: [
      "Cada pessoa escolhe o idioma do app: Ajustes → Perfil → Idioma (PT ou EN). Vale nos outros aparelhos também.",
      "Em inglês: telas, avisos, medidas, músculos e o “Como fazer” de todos os exercícios.",
      "Datas continuam no formato dia/mês; o que vai para o Claude (relatórios e instruções) continua em português.",
    ],
    en: {
      title: "Portuguese or English",
      items: [
        "Each person picks the app language: Settings → Profile → Language (PT or EN). It applies on your other devices too.",
        "In English: screens, notices, measurements, muscles and the “How to” of every exercise.",
        "Dates stay in day/month format; what goes to Claude (reports and instructions) stays in Portuguese.",
      ],
    },
  },
  {
    version: "1.0.1",
    date: "2026-10-28",
    title: "Visual novo",
    items: [
      "Telas mais limpas: títulos e números menores, menos negrito, sem rótulos em maiúsculas.",
      "Sem brilhos vermelhos de fundo; botões sólidos; letras dos dias em tons suaves.",
      "No treino: toque no número da série para anotar ou remover — sem a linha extra embaixo de cada série.",
      "Sessões e cargas mais fáceis de ler; barra de abas mostra a aba ativa só pela cor.",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-10-28",
    title: "Pulse 1.0",
    items: [
      "Treino: digitar o peso não trava mais; o campo sobe acima do teclado.",
      "Terminou as séries de um exercício (ou pulou)? O próximo abre sozinho.",
      "Cada exercício tem a figura do movimento na lista e o passo a passo já aberto no treino.",
      "Treino feito dá para ver e corrigir: Progresso → sessão → Editar cargas e séries.",
      "Progresso → Cargas: o último e o melhor de cada exercício, guardados para sempre.",
      "Plano novo chega do Claude como arquivo .json (Treinos → Importar) e traz o porquê de cada escolha.",
      "Entrar no PC ou num aparelho novo com um código do celular, sem senha nem Bluetooth.",
      "Fotos de progresso com cópia no servidor (só você vê) — não se perdem se trocar de celular.",
      "Gordura corporal estimada pelas medidas; Ajustes → Feedback do app para anotar o que melhorar.",
    ],
  },
];

export const LATEST = CHANGELOG[0];

/**
 * Anotações do Feedback do app que já viraram melhoria. O Claude lê as anotações no servidor (tabela `feedback`)
 * no começo de cada sessão; quando uma entra numa versão, ganha uma linha aqui. No app ela sai da lista de pendentes
 * e vai para "Resolvidas" (com a versão). `inicio` = começo do texto da anotação (sem diferenciar maiúsculas/acentos).
 */
export interface FeedbackDone { inicio: string; versao: string; o_que: string }

export const FEEDBACK_DONE: FeedbackDone[] = [
  { inicio: "Seria interessante enquanto está com o treino ativado", versao: "1.4.0", o_que: "Treino na barra de notificações (séries, início e fim do descanso, vibra no fim)" },
  { inicio: "Nas séries de superset, os exercícios ficam em telas separadas", versao: "1.4.0", o_que: "Superset numa tela só" },
  { inicio: "Vc tirou essa função mas agora q eu tô treinando", versao: "1.4.0", o_que: "Trocar exercício com parecidos (aparelho ocupado)" },
  { inicio: "Outro ponto de melhoria, semana passada eu estava em deload", versao: "1.4.0", o_que: "Semana exata no dia de treino (deload incluído) e ícone novo" },
  { inicio: "Quando fica off-line, a msg de off-line", versao: "1.20.0", o_que: "Aviso de sem internet fora do tempo do treino; próxima série já vem com peso, reps e RIR da anterior" },
  { inicio: "O Claude me ajudou em umas análises e eu aprovei", versao: "1.24.0", o_que: "Mudar o plano vale só da semana atual em diante; as semanas já treinadas ficam como eram" },
  { inicio: "Na hora de finalizar o treino se eu esqueci de marcar algo", versao: "1.29.0", o_que: "Finalizar mostra as séries sem marcar por exercício: Fiz / Não fiz" },
  { inicio: "Acrescentar corrida e caminhada ao ar livre", versao: "1.33.0", o_que: "Corrida e caminhada ao ar livre e caminhada na esteira no grupo Cardio" },
];

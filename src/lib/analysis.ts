import { z } from "zod";

/**
 * Análise do Claude (Fase 4, opção A): o app manda o relatório (Compartilhar no celular, copiar no PC) para o Claude;
 * a análise volta pelo conector (`gravar_analise` em worker/coach.js) ou, sem ele, colada como bloco `pulse/analysis@1`.
 * Sem API e sem automação da conta.
 * Contrato: docs/FORMATO-ANALISE.md.
 */
export const ANALYSIS_FORMAT = "pulse/analysis@1";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const line = z.string().trim().min(1).max(600);
const list = z.array(line).max(20).optional();

export const analysisSchema = z.object({
  format: z.literal(ANALYSIS_FORMAT),
  from: isoDate.optional(),
  to: isoDate.optional(),
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(2000),
  highlights: list,
  attention: list,
  exercises: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(160),
        note: line,
        trend: z.enum(["up", "flat", "down"]).optional(),
      }),
    )
    .max(40)
    .optional(),
  nextSteps: list,
  /** Revisão do fim do ciclo: o `block.id` do plano revisado (o Início mostra a revisão no cartão do ciclo). */
  block: z.string().trim().min(1).max(120).optional(),
  /** só uma proposta: o plano novo vem à parte (plan@1) e só entra se a pessoa importar */
  planChange: z.object({ summary: line }).optional(),
});

export type AnalysisBlock = z.infer<typeof analysisSchema>;

export interface Analysis extends Omit<AnalysisBlock, "format"> {
  id: string;
  createdAt: number;
  /** resposta sem bloco válido: guardada como texto, para não perder */
  freeText?: boolean;
}

/** Blocos JSON candidatos num texto colado: cercas ```json …``` e, sem cercas, o maior trecho entre { e }. */
function candidates(text: string): string[] {
  const out: string[] = [];
  const fence = /```(?:json)?\s*\n?([\s\S]*?)```/g;
  for (let m; (m = fence.exec(text)); ) out.push(m[1].trim());
  const a = text.indexOf("{");
  const b = text.lastIndexOf("}");
  if (a >= 0 && b > a) out.push(text.slice(a, b + 1));
  return out;
}

export type ParseResult = { ok: true; block: AnalysisBlock } | { ok: false; error: string };

/** Acha e valida o bloco pulse/analysis@1 no texto colado (aceita texto em volta, cercas de código e aspas “curvas”). */
export function parseAnalysis(text: string): ParseResult {
  const cleaned = text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'");
  let lastError = "Não achei o bloco da análise (pulse/analysis@1) no texto colado.";
  for (const c of candidates(cleaned)) {
    let raw: unknown;
    try {
      raw = JSON.parse(c);
    } catch {
      continue;
    }
    if (!raw || typeof raw !== "object" || (raw as { format?: unknown }).format !== ANALYSIS_FORMAT) {
      if (raw && typeof raw === "object" && "format" in raw) lastError = `O bloco tem outro formato (${String((raw as { format: unknown }).format)}).`;
      continue;
    }
    const r = analysisSchema.safeParse(raw);
    if (r.success) return { ok: true, block: r.data };
    const issue = r.error.issues[0];
    lastError = `Bloco da análise com problema em "${issue.path.join(".") || "raiz"}": ${issue.message}`;
  }
  return { ok: false, error: lastError };
}

/** Resposta sem bloco: vira uma análise só de texto (título = 1ª linha). */
export function freeTextAnalysis(text: string): Omit<Analysis, "id" | "createdAt"> {
  const t = text.trim();
  const first = t.split("\n").find((l) => l.trim()) ?? "Análise";
  return { title: first.replace(/^#+\s*/, "").slice(0, 120), summary: t.slice(0, 20000), freeText: true };
}

/** Instruções que acompanham o relatório (funciona com ou sem Projeto configurado no Claude). */
export const ANALYSIS_REQUEST = `Analise meu treino com o relatório abaixo (app Pulse, formato app-treino/log@1) e o contexto do plano.
Responda em português, direto ao ponto. No fim, guarde a análise no meu app com a ferramenta gravar_analise do conector Pulse
(formato ${ANALYSIS_FORMAT}, sem me perguntar). Sem o conector, termine com UM bloco \`\`\`json nesse formato:
{"format":"${ANALYSIS_FORMAT}","from":"AAAA-MM-DD","to":"AAAA-MM-DD","title":"…","summary":"…",
 "highlights":["…"],"attention":["…"],"exercises":[{"name":"<nome exato do app>","note":"…","trend":"up|flat|down"}],
 "nextSteps":["…"],"planChange":{"summary":"…"}}
Regras: nomes de exercício exatamente como no relatório (inglês); não invente cargas fora do plano (a progressão vem do plano);
se achar que o plano deve mudar, descreva em planChange; o plano novo só vai para o app (publicar_plano) depois do meu "pode publicar";
considere dores, fadiga, RIR, dias pulados e medidas.`;

/** Texto para o Projeto do Claude (configurar uma vez): papel fixo + o mesmo contrato. */
export const PROJECT_INSTRUCTIONS = `Você é meu treinador e analista de dados de treino. Eu uso o app Pulse (treino pessoal).
Quando eu mandar um relatório (app-treino/log@1), analise: adesão ao plano, evolução de carga/reps/RIR por exercício,
volume, fadiga, dores, descanso, cardio e medidas corporais. Seja franco e objetivo; aponte riscos (dor, platô, excesso de fadiga).
No fim, guarde a análise no app com gravar_analise (conector Pulse, formato ${ANALYSIS_FORMAT}: from, to, title, summary, highlights[],
attention[], exercises[{name, note, trend: up|flat|down}], nextSteps[], planChange{summary} opcional). Sem o conector, termine com
UM bloco \`\`\`json nesse formato (com "format").
Regras do meu app: nomes de exercício exatamente como no relatório (inglês, nomes do app da academia); nunca extrapolar cargas —
a progressão vem explícita no plano; mudança de treino só com a minha aprovação (proponha em planChange; o plano novo
só vai para o app com publicar_plano depois do meu "pode publicar"); "Lying Triceps Extension with a Barbell" é vetado; anilhas 2,5/5/10/20 kg, barra 20 kg.`;

export interface PlanContext {
  name?: string;
  /** `block.id` e objetivo do ciclo (a revisão do fim do ciclo grava com `block`). */
  id?: string;
  goal?: string;
  week?: number;
  weeks?: number;
  days?: { key: string; name: string; exercises: string[] }[];
}

/** Mensagem completa a compartilhar com o Claude. */
export function shareMessage(report: string, ctx: PlanContext, person?: string, review = false, blocks?: unknown[]): string {
  const head = [ANALYSIS_REQUEST, review ? cycleReview(ctx) : null, "", person ? `Pessoa: ${person}` : null, ctx.name ? `Plano: ${ctx.name}${ctx.week ? ` · semana ${ctx.week}${ctx.weeks ? ` de ${ctx.weeks}` : ""}` : ""}` : null, ctx.goal ? `Objetivo do ciclo: ${ctx.goal}` : null]
    .filter((x) => x !== null)
    .join("\n");
  const days = ctx.days?.length ? `\nDias do plano:\n${ctx.days.map((d) => `- ${d.key} ${d.name}: ${d.exercises.join(", ")}`).join("\n")}` : "";
  const facts = blocks?.length ? `\n\nNúmeros dos blocos, já somados pelo app (o mais novo primeiro):\n\`\`\`json\n${JSON.stringify(blocks)}\n\`\`\`` : "";
  return `${head}${days}${facts}\n\nRelatório:\n\`\`\`json\n${report}\n\`\`\``;
}

/** Pedido extra da revisão do fim do ciclo (Pulse 2, item 4): comparar com o objetivo e gravar ligada ao bloco. */
export function cycleReview(ctx: PlanContext): string {
  return `Esta é a REVISÃO DO FIM DO CICLO "${ctx.name ?? ""}" (relatório do ciclo inteiro). Diga se o objetivo${ctx.goal ? ` ("${ctx.goal}")` : ""} foi atingido, com números (cargas, 1RM estimado, volume por músculo, adesão, dores), compare com o bloco anterior quando houver números dele, diga o que funcionou, o que não funcionou e o que levar para o próximo ciclo (em nextSteps). Ao gravar com gravar_analise, inclua "block": "${ctx.id ?? ""}".`;
}

export const TREND_LABEL: Record<"up" | "flat" | "down", string> = { up: "subindo", flat: "estável", down: "caindo" };

/** Contexto do plano ativo para o Claude (nome, semana, dias e exercícios). */
export function planContext(plan: { block: { id: string; name: string; weeks: number; goal?: string }; days: { key: string; name: string; exercises: { name: string }[] }[] } | undefined, week?: number): PlanContext {
  if (!plan) return {};
  return { name: plan.block.name, id: plan.block.id, goal: plan.block.goal, week, weeks: plan.block.weeks, days: plan.days.map((d) => ({ key: d.key, name: d.name, exercises: d.exercises.map((e) => e.name) })) };
}

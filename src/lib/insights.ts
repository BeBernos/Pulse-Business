import { adherence, doneMuscleVolume, personalRecords } from "./analytics";
import { addDays, dayStatus, weekRange } from "./calendar";
import { e1rm } from "./metrics";
import type { MuscleId, MuscleMap } from "./muscles";
import type { Plan } from "./plan";
import type { ShortWeek } from "./queue";
import type { CoachChange, SetGoal } from "./coach";
import { prescribe, summarize } from "./prescription";

interface S { id: string; date: string; startedAt: number; endedAt?: number; status?: string; pains?: { area: string; intensity: number }[]; exercises?: { name: string }[] }
interface X { sessionId: string; exercise: string; exOrder?: number; kind: string; done: boolean; mode?: string; kg: number | null; reps: number | null; rir?: number | null; completedAt?: number }
interface W { date: string; value: number }

const avg = (v: number[]) => (v.length ? v.reduce((a, b) => a + b, 0) / v.length : null);
const work = (x: X) => x.done && x.kind === "work" && !x.mode;

/* ---------------- resumo da semana ---------------- */

export interface WeekReview {
  from: string;
  to: string;
  done: number;
  planned: number;
  sets: number;
  prs: number;
  weight: number | null;
  weightPrev: number | null;
  /** Músculos com meta no plano: séries feitas × meta. */
  muscles: { id: MuscleId; done: number; target: number }[];
}

/** A semana (seg–dom) que começa em `from`: treinos feitos × planejados, séries, recordes, peso médio e metas de volume. */
export function weekReview(p: { from: string; today: string; plan?: Plan; sessions: S[]; sets: X[]; skipped: ReadonlySet<string>; weights: W[]; musclesOf: (n: string) => MuscleMap | undefined; short?: readonly ShortWeek[] }): WeekReview {
  const to = addDays(p.from, 6);
  const inWeek = (d: string) => d >= p.from && d <= to;
  const ss = p.sessions.filter((s) => inWeek(s.date));
  const ids = new Set(ss.map((s) => s.id));
  const sets = p.sets.filter((x) => ids.has(x.sessionId) && work(x));
  const trained = new Set(p.sessions.map((s) => s.date));
  const days = Array.from({ length: 7 }, (_, i) => addDays(p.from, i));
  const adh = adherence(days.map((d) => ({ status: dayStatus(p.plan, d, p.today, trained, p.skipped, p.short) })));
  const vol = doneMuscleVolume(sets as never, p.musclesOf);
  const targets = Object.entries(p.plan?.volumeTargets ?? {}) as [MuscleId, number][];
  const prevFrom = addDays(p.from, -7);
  return {
    from: p.from,
    to,
    done: adh.done,
    planned: adh.planned,
    sets: sets.length,
    prs: personalRecords(p.sessions as never, p.sets as never).filter((r) => inWeek(r.date)).length,
    weight: avg(p.weights.filter((w) => inWeek(w.date)).map((w) => w.value)),
    weightPrev: avg(p.weights.filter((w) => w.date >= prevFrom && w.date < p.from).map((w) => w.value)),
    muscles: targets.map(([id, target]) => ({ id, target, done: Math.round((vol.get(id) ?? 0) * 10) / 10 })),
  };
}

/* ---------------- dor repetida ---------------- */

export interface PainAlert { area: string; times: number; of: number; max: number }

/** Dor na mesma região em 2+ dos últimos `last` treinos, ou acima do limite uma vez só nos 2 últimos (registro do Finalizar). */
export function painAlerts(sessions: S[], last = 4): PainAlert[] {
  const recent = sessions.filter((s) => s.status === "done").sort((a, b) => b.startedAt - a.startedAt).slice(0, last);
  const by = new Map<string, number[]>();
  const strong = new Set(recent.slice(0, 2).flatMap((s) => (s.pains ?? []).filter((p) => p.intensity > PAIN_LIMIT).map((p) => p.area)));
  for (const s of recent) {
    // a mesma região em dois exercícios do mesmo treino conta uma vez
    const top = new Map<string, number>();
    for (const pn of s.pains ?? []) if (pn.intensity > 0) top.set(pn.area, Math.max(top.get(pn.area) ?? 0, pn.intensity));
    for (const [a, v] of top) by.set(a, [...(by.get(a) ?? []), v]);
  }
  return [...by]
    .filter(([area, v]) => v.length >= 2 || strong.has(area))
    .map(([area, v]) => ({ area, times: v.length, of: recent.length, max: Math.max(...v) }))
    .sort((a, b) => b.max - a.max || b.times - a.times);
}

/* ---------------- tempo por exercício ---------------- */

/**
 * Onde o treino passou o tempo: cada série "custa" o intervalo desde a série anterior (ou desde o começo),
 * somado por exercício. Inclui o descanso antes de cada série, que é o que alonga o treino.
 */
export function exerciseTimes(session: S, sets: X[]): { exercise: string; ms: number; sets: number }[] {
  const done = sets.filter((x) => x.sessionId === session.id && x.done && x.completedAt).sort((a, b) => a.completedAt! - b.completedAt!);
  const by = new Map<string, { ms: number; sets: number }>();
  let prev = session.startedAt;
  for (const x of done) {
    const cur = by.get(x.exercise) ?? { ms: 0, sets: 0 };
    by.set(x.exercise, { ms: cur.ms + Math.max(0, x.completedAt! - prev), sets: cur.sets + 1 });
    prev = x.completedAt!;
  }
  return [...by].map(([exercise, v]) => ({ exercise, ...v })).sort((a, b) => b.ms - a.ms);
}

/* ---------------- comparar blocos ---------------- */

export interface BlockSummary {
  id: string;
  name: string;
  from: string;
  to: string;
  sessions: number;
  adherence: number | null;
  setsPerWeek: number;
  tonnagePerWeek: number;
  weightStart: number | null;
  weightEnd: number | null;
  waistStart: number | null;
  waistEnd: number | null;
  /** Séries por semana de cada músculo (principal 1, secundário ½). */
  muscles: Map<MuscleId, number>;
  /** Melhor 1RM estimado de cada exercício no bloco. */
  best: Map<string, number>;
  /** Maior carga de cada exercício no bloco. */
  top: Map<string, number>;
}

export interface BlockData { today: string; sessions: S[]; sets: X[]; skipped: ReadonlySet<string>; weights: W[]; waist?: W[]; short?: readonly ShortWeek[]; musclesOf?: (n: string) => MuscleMap | undefined }

/** O bloco `id` e o que veio antes dele, com pelo menos um treino cada (o mais novo primeiro). */
export function blockPair(plans: readonly { id: string; plan: Plan }[], id: string | undefined, d: BlockData): BlockSummary[] {
  const cur = plans.find((p) => p.id === id);
  if (!cur) return [];
  const before = plans.filter((p) => p.id !== id && p.plan.block.startDate < cur.plan.block.startDate).sort((a, b) => b.plan.block.startDate.localeCompare(a.plan.block.startDate));
  return [cur, ...before.slice(0, 1)].map((p) => blockSummary({ ...d, id: p.id, plan: p.plan })).filter((s) => s.sessions > 0);
}

/** Os números dos blocos para o Claude (sempre em português): saem prontos, sem ele ter de somar série por série. */
export function blockFacts(blocks: readonly BlockSummary[]) {
  const r = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);
  return blocks.map((b) => ({
    bloco: b.name,
    de: b.from,
    ate: b.to,
    treinos: b.sessions,
    presenca_pct: b.adherence,
    series_por_semana: b.setsPerWeek,
    volume_kg_por_semana: b.tonnagePerWeek,
    peso_kg: { inicio: r(b.weightStart), fim: r(b.weightEnd) },
    cintura_cm: { inicio: r(b.waistStart), fim: r(b.waistEnd) },
    series_por_semana_por_musculo: Object.fromEntries([...b.muscles].sort((x, y) => y[1] - x[1])),
    exercicios: Object.fromEntries([...b.top].filter(([, kg]) => kg > 0).map(([n, kg]) => [n, { maior_carga_kg: kg, rm1_estimado_kg: r(b.best.get(n) ?? null) }])),
  }));
}

/** Números de um bloco (do início do bloco até o fim, ou até hoje se ainda está rolando). */
export function blockSummary(p: BlockData & { id: string; plan: Plan }): BlockSummary {
  const from = weekRange(p.plan, 1).start;
  const end = weekRange(p.plan, p.plan.block.weeks).end;
  const to = end < p.today ? end : p.today;
  const inB = (d: string) => d >= from && d <= to;
  const ss = p.sessions.filter((s) => inB(s.date));
  const ids = new Set(ss.map((s) => s.id));
  const sets = p.sets.filter((x) => ids.has(x.sessionId) && work(x));
  const trained = new Set(p.sessions.map((s) => s.date));
  const days: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) days.push(d);
  const weeks = Math.max(1, days.length / 7);
  const best = new Map<string, number>();
  const top = new Map<string, number>();
  for (const x of sets) {
    best.set(x.exercise, Math.max(best.get(x.exercise) ?? 0, e1rm(x.kg ?? 0, x.reps ?? 0, x.rir)));
    top.set(x.exercise, Math.max(top.get(x.exercise) ?? 0, x.kg ?? 0));
  }
  // média da primeira e da última semana com medida (um dia só engana)
  const ends = (list: W[]) => {
    const ws = list.filter((w) => inB(w.date)).sort((a, b) => a.date.localeCompare(b.date));
    return [ws.filter((w) => w.date <= addDays(ws[0].date, 6)), ws.filter((w) => w.date >= addDays(ws.at(-1)!.date, -6))].map((v) => avg(v.map((w) => w.value)));
  };
  const [weightStart, weightEnd] = ends(p.weights);
  const [waistStart, waistEnd] = ends(p.waist ?? []);
  return {
    id: p.id,
    name: p.plan.block.name,
    from,
    to,
    sessions: ss.length,
    adherence: adherence(days.map((d) => ({ status: dayStatus(p.plan, d, p.today, trained, p.skipped, p.short) }))).pct,
    setsPerWeek: Math.round((sets.length / weeks) * 10) / 10,
    tonnagePerWeek: Math.round(sets.reduce((a, x) => a + (x.kg ?? 0) * (x.reps ?? 0), 0) / weeks),
    weightStart,
    weightEnd,
    waistStart,
    waistEnd,
    muscles: new Map(p.musclesOf ? [...doneMuscleVolume(sets as never, p.musclesOf)].map(([m, v]) => [m, Math.round((v / weeks) * 10) / 10]) : []),
    best,
    top,
  };
}

/** Exercícios feitos nos dois blocos: 1RM estimado antes × depois (maiores ganhos primeiro). */
export function compareBest(a: BlockSummary, b: BlockSummary, n = 6): { exercise: string; before: number; after: number; pct: number }[] {
  return [...b.best]
    .filter(([ex, v]) => v > 0 && (a.best.get(ex) ?? 0) > 0)
    .map(([exercise, after]) => {
      const before = a.best.get(exercise)!;
      return { exercise, before, after, pct: ((after - before) / before) * 100 };
    })
    .sort((x, y) => y.pct - x.pct)
    .slice(0, n);
}

/* ---------------- o que muda no plano importado ---------------- */

export interface DayDiff { key: string; name: string; added: string[]; removed: string[]; changed: { name: string; from: string; to: string }[] }
export interface PlanDiff { daysAdded: string[]; daysRemoved: string[]; days: DayDiff[] }

/** Diferença entre o plano ativo e o novo, por dia (semana 1 de cada): exercícios que entram, saem e mudam. */
export function planDiff(old: Plan, next: Plan): PlanDiff {
  const label = (d: { key: string; name: string }) => `${d.key} · ${d.name}`;
  const oldDays = new Map(old.days.map((d) => [d.key, d]));
  const nextKeys = new Set(next.days.map((d) => d.key));
  const days: DayDiff[] = [];
  for (const d of next.days) {
    const o = oldDays.get(d.key);
    if (!o) continue;
    const before = new Map(o.exercises.map((e) => [e.name, summarize(prescribe(old, e, 1), e)]));
    const after = new Map(d.exercises.map((e) => [e.name, summarize(prescribe(next, e, 1), e)]));
    const diff: DayDiff = {
      key: d.key,
      name: d.name,
      added: [...after.keys()].filter((n) => !before.has(n)),
      removed: [...before.keys()].filter((n) => !after.has(n)),
      changed: [...after].filter(([n, s]) => before.has(n) && before.get(n) !== s).map(([name, to]) => ({ name, from: before.get(name)!, to })),
    };
    if (diff.added.length || diff.removed.length || diff.changed.length) days.push(diff);
  }
  return {
    daysAdded: next.days.filter((d) => !oldDays.has(d.key)).map(label),
    daysRemoved: old.days.filter((d) => !nextKeys.has(d.key)).map(label),
    days,
  };
}

/** Dias de treino dos últimos `back` dias (antes de hoje) sem treino nem motivo registrado — o Início pergunta "Treinou?". */
export function missedDays(plan: Plan | undefined, today: string, trained: ReadonlySet<string>, skipped: ReadonlySet<string>, short?: readonly ShortWeek[], back = 7): string[] {
  return Array.from({ length: back }, (_, i) => addDays(today, i - back)).filter((d) => dayStatus(plan, d, today, trained, skipped, short) === "missed");
}

/** Mesmo treino do plano registrado duas vezes no mesmo dia (ex.: lançado de novo no iPhone e depois subido pelo Android). `extra` = o de menos séries. */
export function duplicateSession<T extends { id: string; date: string; dayKey: string; freestyle?: boolean }>(sessions: readonly T[], sets: readonly { sessionId: string; done: boolean }[], ok: ReadonlySet<string> = new Set()): { keep: T; extra: T; keepSets: number; extraSets: number; key: string } | null {
  const n = (id: string) => sets.filter((x) => x.sessionId === id && x.done).length;
  const seen = new Map<string, T>();
  for (const s of sessions) {
    if (s.freestyle) continue;
    const other = seen.get(`${s.date}|${s.dayKey}`);
    seen.set(`${s.date}|${s.dayKey}`, s);
    const key = other ? [other.id, s.id].sort().join("+") : "";
    if (!other || ok.has(key)) continue;
    const [keep, extra] = n(other.id) >= n(s.id) ? [other, s] : [s, other];
    return { keep, extra, keepSets: n(keep.id), extraSets: n(extra.id), key };
  }
  return null;
}

/* ---------------- antes do treino (check-in) ---------------- */

/** Como a pessoa chega ao treino: energia e sono em 3 níveis (0 baixo, 1 normal, 2 alto) e, se houver, uma dor de 0 a 10. */
export interface CheckIn {
  energy: 0 | 1 | 2;
  sleep: 0 | 1 | 2;
  pain?: { area: string; intensity: number };
  /** Dias desde o treino anterior. */
  idle?: number;
  /** Ajustes do treinador aceitos ao começar (`lib/coach.ts`). */
  changes?: CoachChange[];
  /** Meta de reps por série (`setGoals` em `lib/coach.ts`). */
  goals?: SetGoal[];
}
export const ENERGY_LABELS = ["Baixa", "Normal", "Alta"] as const;
export const SLEEP_LABELS = ["Menos de 6 h", "6 a 7 h", "7 h ou mais"] as const;
/** Dor aceita sem mudar o treino (a mesma do plano para o joelho). */
export const PAIN_LIMIT = 3;
export const PAIN_AREAS = ["Joelho esq.", "Joelho dir.", "Lombar", "Cotovelo dir.", "Cotovelo esq.", "Ombro"] as const;
/** Aparecem ao tocar em "Outro". */
export const PAIN_MORE = ["Quadril", "Posterior de coxa", "Panturrilha", "Tornozelo", "Costas", "Peito", "Pescoço", "Punho"] as const;

/** "Leitura do treinador": frases em português com os números à parte (a tela passa cada uma por `tr`). */
export function coachNotes(ci: CheckIn): [string, ...(string | number)[]][] {
  const out: [string, ...(string | number)[]][] = [];
  if (ci.idle != null && ci.idle >= 5) out.push(["{0} dias sem treinar. Na 1ª série de trabalho de cada exercício, deixe 1 rep a mais na reserva.", ci.idle]);
  const p = ci.pain;
  if (p && p.intensity > PAIN_LIMIT && p.area === "Outro") out.push(["Dor em {0}/10, acima do limite ({1}/10). Diga onde dói para eu trocar os exercícios que carregam o lugar.", p.intensity, PAIN_LIMIT]);
  else if (p && p.intensity > PAIN_LIMIT) out.push(["{0} em {1}/10, acima do limite ({2}/10). Diminua a amplitude e troque o que doer hoje.", p.area, p.intensity, PAIN_LIMIT]);
  else if (p && p.intensity > 0) out.push(["{0} em {1}/10, dentro do limite. Siga o plano e pare se piorar.", p.area, p.intensity]);
  if (ci.energy === 0 && ci.sleep === 0) out.push(["Energia e sono baixos: repita as cargas da última vez e não suba nada hoje."]);
  else if (ci.energy === 0 || ci.sleep === 0) out.push(["Prontidão abaixo do normal: comece pelas cargas da última vez e só suba se a 1ª série sair fácil."]);
  else if (ci.energy === 2 && ci.sleep === 2) out.push(["Prontidão alta: dia bom para buscar o topo da faixa nos exercícios prioritários."]);
  return out;
}

/** O check-in em uma linha, sempre em português (vai para o Claude). */
export function checkinText(ci: CheckIn): string {
  return [`energia ${ENERGY_LABELS[ci.energy].toLowerCase()}`, `sono ${SLEEP_LABELS[ci.sleep].toLowerCase()}`, ci.pain ? `dor ${ci.pain.area} ${ci.pain.intensity}/10` : "sem dor"].join(" · ");
}

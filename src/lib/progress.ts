import { addDays, daysBetween } from "./calendar";
import { repRange, stresses } from "./coach";
import type { CheckIn } from "./insights";
import { e1rm } from "./metrics";
import type { Plan, PlanExercise } from "./plan";
import { suggestSubstitutes } from "./substitutes";

/**
 * Evolução (Pulse 2, item 2): força estimada por exercício ao longo do tempo, tendência das últimas 4 semanas
 * e platô (sem recorde há 3+ semanas em 3+ treinos). Só séries de trabalho de musculação (as de `useTrainingData`).
 */

interface S { id: string; date: string; startedAt: number }
interface X { sessionId: string; exercise: string; kg: number | null; reps: number | null; rir?: number | null }
export interface Point { date: string; e1: number }

/** Melhor 1RM estimado de cada treino, por exercício, em ordem de data. */
export function strengthSeries(sessions: readonly S[], sets: readonly X[]): Map<string, Point[]> {
  const byId = new Map(sessions.map((s) => [s.id, s]));
  const best = new Map<string, Map<string, number>>();
  for (const x of sets) {
    const v = e1rm(x.kg ?? 0, x.reps ?? 0, x.rir);
    if (!v || !byId.has(x.sessionId)) continue;
    const m = best.get(x.exercise) ?? new Map<string, number>();
    m.set(x.sessionId, Math.max(m.get(x.sessionId) ?? 0, v));
    best.set(x.exercise, m);
  }
  const out = new Map<string, Point[]>();
  for (const [ex, m] of best)
    out.set(ex, [...m].map(([id, e1]) => ({ s: byId.get(id)!, e1 })).sort((a, b) => a.s.startedAt - b.s.startedAt).map(({ s, e1 }) => ({ date: s.date, e1 })));
  return out;
}

export interface Trend { exercise: string; now: number; before: number; pct: number; points: Point[] }

/** Últimas 4 semanas × as 8 anteriores: melhor 1RM estimado de cada exercício feito nos dois períodos. */
export function strengthTrends(series: Map<string, Point[]>, today: string): Trend[] {
  const cut = addDays(today, -27);
  const start = addDays(today, -83);
  const out: Trend[] = [];
  for (const [exercise, points] of series) {
    const now = Math.max(0, ...points.filter((p) => p.date >= cut && p.date <= today).map((p) => p.e1));
    const before = Math.max(0, ...points.filter((p) => p.date >= start && p.date < cut).map((p) => p.e1));
    if (now && before) out.push({ exercise, now, before, pct: ((now - before) / before) * 100, points });
  }
  return out.sort((a, b) => b.pct - a.pct);
}

/** O número grande da tela: a mediana das variações (um exercício fora da curva não puxa tudo). */
export function medianPct(trends: readonly Trend[]): number | null {
  if (!trends.length) return null;
  const v = trends.map((t) => t.pct).sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

export interface Plateau { exercise: string; best: number; since: string; weeks: number; sessions: number }

/**
 * Platô: exercício ainda em uso (treinado nos últimos 21 dias) cujo melhor 1RM estimado tem 21+ dias e
 * 3+ treinos depois sem passar dele. O app só avisa; mudar o exercício ou a faixa fica para o próximo bloco.
 */
export function plateaus(series: Map<string, Point[]>, today: string, minDays = 21, minSessions = 3): Plateau[] {
  const out: Plateau[] = [];
  for (const [exercise, points] of series) {
    const last = points.at(-1);
    if (!last || daysBetween(last.date, today) > 21) continue;
    let bestIdx = 0;
    points.forEach((p, i) => { if (p.e1 > points[bestIdx].e1 + 0.05) bestIdx = i; });
    const best = points[bestIdx];
    const after = points.length - 1 - bestIdx;
    const days = daysBetween(best.date, today);
    if (after >= minSessions && days >= minDays) out.push({ exercise, best: best.e1, since: best.date, weeks: Math.floor(days / 7), sessions: after });
  }
  return out.sort((a, b) => b.weeks - a.weeks || b.sessions - a.sessions);
}

/* ---------------- platô com ação ---------------- */

export type PlateauAction =
  | { type: "rest"; from: number; to: number }
  | { type: "reps"; from: string; to: string }
  | { type: "swap"; to: string };

type Lib = Parameters<typeof stresses>[1] & object;

/**
 * Uma proposta por platô, da mais leve para a mais pesada: descanso curto para a faixa → mudar a faixa de repetições →
 * (8+ semanas) trocar por um parecido. Com dor recente na região, ou carga escrita no plano semana a semana, não mexe na
 * faixa nem troca: isso é decisão do próximo bloco.
 */
export function plateauAction(p: { ex: PlanExercise; weeks: number; library: readonly Lib[]; inPlan: ReadonlySet<string>; pains: readonly string[]; blocked: (n: string) => boolean }): PlateauAction | null {
  const { ex } = p;
  const range = repRange(ex.reps);
  const me = p.library.find((e) => e.name === ex.name);
  if (!range || !me) return null;
  const rest = range[0] <= 6 ? 180 : range[0] <= 9 ? 120 : 90;
  if (ex.restSec <= rest - 30 && !ex.superset) return { type: "rest", from: ex.restSec, to: rest };
  const written = ex.kg != null || Object.values(ex.byWeek ?? {}).some((w) => w.sets.some((s) => s.kg != null));
  if (written || p.pains.some((a) => stresses(a, me))) return null;
  if (p.weeks >= 8) {
    const ok = (n: string) => { const e = p.library.find((x) => x.name === n); return !!e && !e.vetoed && !p.blocked(n) && !p.inPlan.has(n) && (e.kind ?? "strength") === "strength"; };
    const to = suggestSubstitutes(ex.name, p.library, p.inPlan, 20).find(ok);
    if (to) return { type: "swap", to };
  }
  const to = range[0] >= 12 ? "8–10" : range[1] >= 9 ? "6–8" : "8–12";
  return { type: "reps", from: String(ex.reps), to };
}

/** O plano com a proposta aplicada em todos os dias que têm o exercício (as semanas passadas ficam: `keepPast`). */
export function applyPlateau(plan: Plan, name: string, a: PlateauAction): Plan {
  const edit = (e: PlanExercise): PlanExercise => {
    if (a.type === "rest") return { ...e, restSec: a.to };
    if (a.type === "reps") {
      const byWeek = e.byWeek && Object.fromEntries(Object.entries(e.byWeek).map(([w, x]) => [w, { ...x, sets: x.sets.map((s) => ({ ...s, reps: a.to })) }]));
      return { ...e, reps: a.to, ...(byWeek && { byWeek }) };
    }
    // notas, puxador e explicação falam do exercício que saiu
    const { handle: _h, notes: _n, why: _w, sub: _s, ...rest } = e;
    return { ...rest, name: a.to };
  };
  return { ...plan, days: plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => (e.name === name ? edit(e) : e)) })) };
}

/* ---------------- semana leve ---------------- */

/**
 * O gatilho de deload do plano: carga caindo em dois treinos seguidos, sono ruim e pouca disposição. "Caindo" = a mediana
 * dos exercícios do treino ficou 2%+ abaixo da vez anterior de cada um (3+ exercícios comparáveis).
 */
export function needsLightWeek(sessions: readonly (S & { deload?: boolean; checkin?: Pick<CheckIn, "energy" | "sleep"> })[], sets: readonly X[], today: string): boolean {
  const recent = sessions.filter((s) => s.date <= today && s.date >= addDays(today, -14)).sort((a, b) => b.startedAt - a.startedAt).slice(0, 3);
  if (recent.length < 2 || recent.some((s) => s.deload)) return false;
  if (!recent.some((s) => s.checkin?.sleep === 0) || !recent.some((s) => s.checkin?.energy === 0)) return false;
  const when = new Map(sessions.map((s) => [s.id, s.startedAt]));
  const best = new Map<string, Map<string, number>>();
  for (const x of sets) {
    const v = e1rm(x.kg ?? 0, x.reps ?? 0, x.rir);
    if (!v || !when.has(x.sessionId)) continue;
    const m = best.get(x.exercise) ?? new Map<string, number>();
    m.set(x.sessionId, Math.max(m.get(x.sessionId) ?? 0, v));
    best.set(x.exercise, m);
  }
  const falling = (s: S) => {
    const d = [...best.values()].flatMap((m) => {
      const now = m.get(s.id);
      const before = [...m].filter(([id]) => when.get(id)! < s.startedAt).sort((a, b) => when.get(b[0])! - when.get(a[0])!)[0]?.[1];
      return now && before ? [now / before - 1] : [];
    }).sort((a, b) => a - b);
    return d.length >= 3 && d[Math.floor(d.length / 2)] <= -0.02;
  };
  return falling(recent[0]) && falling(recent[1]);
}

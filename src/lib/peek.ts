import type { Exercise } from "../db";
import { weekOf } from "./calendar";
import { nextTargets, type workHistory } from "./coach";
import { muscleSplit, splitHeat, type MuscleSplit } from "./heat";
import type { MuscleId } from "./muscles";
import type { Plan, PlanDay, PlanExercise } from "./plan";
import { estimateMinutes, fmtKg, prescribe, RAMP, rampIndex, rampKg, timedSeconds } from "./prescription";
import { cycleOf, queueOrder, upcomingDays, type QueueInput } from "./queue";

/** Um exercício na espiada: o que o plano pede na semana e a carga que o treinador sugeriria num dia normal. */
export interface PeekRow {
  ex: PlanExercise;
  sets: number;
  reps: string;
  kg: number | null;
  /** Quanto a carga muda em relação à última vez (0 = igual, ou sem última vez). */
  diff: number;
  last: string;
  ramp: string;
  /** Vetado ou suspenso nesta data: o treino pula. */
  blocked: boolean;
}

/** O treino inteiro, sem começar nada. `date` só quando a agenda tem dia para ele. */
export interface Peek {
  date?: string;
  day: PlanDay;
  week: number;
  minutes: number;
  sets: number;
  main: PeekRow[];
  warmup: PlanExercise[];
  /** Cardio e volta à calma, na ordem do plano. */
  after: PlanExercise[];
  split: MuscleSplit;
  heat: Map<MuscleId, number>;
}

/** Cada treino do plano uma vez: primeiro na ordem e nas datas da fila, depois os que não têm dia marcado. */
export function deckDays(plan: Plan, today: string, q: QueueInput): { day: PlanDay; date?: string }[] {
  const out: { day: PlanDay; date?: string }[] = [];
  const add = (x: { day: PlanDay; date?: string }) => { if (!out.some((o) => o.day.key === x.day.key)) out.push(x); };
  upcomingDays(plan, today, q).forEach(add);
  if (cycleOf(plan).length) queueOrder(plan, today, { ...q, short: undefined }).forEach((day) => add({ day }));
  plan.days.forEach((day) => add({ day }));
  return out;
}

export function peekDay(p: {
  plan: Plan; day: PlanDay; date?: string; today: string;
  history: ReturnType<typeof workHistory>;
  library: readonly Exercise[];
  blocked: (name: string) => boolean;
  light?: boolean;
}): Peek {
  const { plan, day, blocked } = p;
  const week = Math.max(weekOf(plan, p.date ?? p.today), 1);
  const lib = new Map(p.library.map((e) => [e.name, e]));
  const targets = new Map(nextTargets({ plan, day, week, ...p.history, library: p.library, blocked, light: p.light }).map((t) => [t.name, t.kg]));
  const rampAt = rampIndex(plan, day, week);
  const main: PeekRow[] = [];
  day.exercises.forEach((ex, i) => {
    if ((ex.block ?? "main") !== "main" || ex.cardio) return;
    const { sets } = prescribe(plan, ex, week);
    const work = sets.filter((s) => s.kind === "work");
    const last = p.history.last(ex.name) ?? [];
    const topOf = (list: readonly { kg: number | null }[]) => Math.max(0, ...list.map((s) => s.kg ?? 0)) || null;
    const lastKg = topOf(last);
    const kg = targets.get(ex.name) ?? topOf(work) ?? lastKg;
    const ramp = i === rampAt
      ? rampKg(kg, lib.get(ex.name)?.equipment).map((k, j) => ({ kg: k, reps: RAMP[j].reps }))
      : sets.filter((s) => s.kind === "warmup");
    const done = last.map((s) => s.reps).filter((r) => r != null);
    main.push({
      ex, kg, blocked: blocked(ex.name), sets: work.length,
      reps: new Set(work.map((s) => s.reps)).size > 1 ? work.map((s) => s.reps).join(" · ") : String(work[0]?.reps ?? ex.reps),
      diff: kg && lastKg ? Math.round((kg - lastKg) * 100) / 100 : 0,
      last: done.length ? `${lastKg ? `${fmtKg(lastKg)} kg · ` : ""}${done.join(" · ")}${timedSeconds(ex.reps) != null ? " s" : ""}` : "",
      ramp: ramp.map((s) => `${s.kg != null ? `${fmtKg(s.kg)} × ` : ""}${s.reps}`).join("  ·  "),
    });
  });
  const live = main.filter((r) => !r.blocked);
  const split = muscleSplit(live.map((r) => ({ muscles: lib.get(r.ex.name)?.muscles, sets: r.sets })));
  return {
    date: p.date, day, week, main, split, heat: splitHeat(split),
    minutes: estimateMinutes(plan, day, week, blocked),
    sets: live.reduce((t, r) => t + r.sets, 0),
    warmup: day.exercises.filter((e) => e.block === "warmup"),
    after: day.exercises.filter((e) => e.block === "cooldown" || (e.cardio && e.block !== "warmup")),
  };
}

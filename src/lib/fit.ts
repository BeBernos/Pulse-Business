import { addDays, daysBetween, scheduledDay } from "./calendar";
import type { CoachChange } from "./coach";
import type { Plan, PlanDay, PlanExercise } from "./plan";
import { estimateMinutes, prescribe } from "./prescription";

const isMain = (e: PlanExercise) => (e.block ?? "main") === "main" && !e.cardio;
const isKey = (e: PlanExercise) => isMain(e) && (!!e.main || !!e.priority);

/** Quanto a pessoa leva de verdade em relação ao previsto (mediana dos últimos 6 treinos, entre 0,8 e 1,5). */
export function paceOf(sessions: readonly { startedAt: number; endedAt?: number; estimatedMin?: number }[]): number {
  const r = sessions.filter((s) => s.endedAt && s.estimatedMin).slice(-6).map((s) => (s.endedAt! - s.startedAt) / 60_000 / s.estimatedMin!).sort((a, b) => a - b);
  return r.length < 3 ? 1 : Math.min(1.5, Math.max(0.8, r[Math.floor(r.length / 2)]));
}

/**
 * "Tenho X minutos": corta do menos importante para o mais, um passo por vez, até caber. Ordem: 3ª série em diante dos
 * acessórios (do último para o primeiro), volta à calma, principais até 3 séries, acessórios inteiros, cardio e, por fim,
 * principais até 2. Coube: devolve o que ainda couber, do mais importante para o menos. Principais e prioridades nunca
 * saem, e o aquecimento fica.
 */
export function fitTime(p: { plan: Plan; day: PlanDay; week: number; minutes: number; pace?: number; skip?: (name: string) => boolean; changes?: readonly CoachChange[] }): { changes: CoachChange[]; minutes: number } {
  const list = p.day.exercises;
  const out = new Set<number>(p.changes?.filter((c) => c.type === "skip").map((c) => c.exOrder));
  const sets = list.map((e, i) => {
    const cut = p.changes?.find((c) => c.type === "cut" && c.exOrder === i);
    return cut?.type === "cut" ? cut.to : prescribe(p.plan, e, p.week).sets.filter((s) => s.kind === "work").length;
  });
  const start = [...sets];
  const gone = new Set<number>();
  const total = () => {
    const names = new Set([...out, ...gone].map((i) => list[i].name));
    return Math.round(estimateMinutes(p.plan, p.day, p.week, (n) => names.has(n) || !!p.skip?.(n), (i) => sets[i]) * (p.pace ?? 1));
  };
  const back = list.map((_, i) => i).reverse().filter((i) => !out.has(i) && !p.skip?.(list[i].name));
  type Step = [cut: () => void, undo: () => void];
  const trim = (i: number, from = start[i], to = 2) => Array.from({ length: Math.max(0, Math.min(start[i], from) - to) }, (): Step => [() => { sets[i]--; }, () => { sets[i]++; }]);
  const drop = (i: number): Step => [() => { gone.add(i); }, () => { gone.delete(i); }];
  const extra = back.filter((i) => isMain(list[i]) && !isKey(list[i]));
  // sem nenhum marcado como principal ou prioridade, os dois primeiros valem como principais
  const keep = list.some(isKey) ? [] : extra.slice(-2);
  const keys = [...back.filter((i) => isKey(list[i])), ...keep];
  const steps = [
    ...extra.filter((i) => !keep.includes(i)).flatMap((i) => trim(i)),
    ...back.filter((i) => list[i].block === "cooldown" && !list[i].cardio).map(drop),
    ...keys.flatMap((i) => trim(i, start[i], 3)),
    ...extra.filter((i) => !keep.includes(i)).map(drop),
    ...back.filter((i) => list[i].cardio).map(drop),
    ...keys.flatMap((i) => trim(i, 3, 2)),
  ];
  let n = 0;
  while (n < steps.length && total() > p.minutes) steps[n++][0]();
  while (n-- > 0) {
    steps[n][1]();
    if (total() > p.minutes) steps[n][0]();
  }
  const changes = list.flatMap((e, i): CoachChange[] =>
    gone.has(i) ? [{ id: `time:${i}`, type: "skip", exOrder: i, name: e.name, area: "", min: p.minutes }]
      : sets[i] < start[i] ? [{ id: `time:${i}`, type: "cut", exOrder: i, name: e.name, from: start[i], to: sets[i], min: p.minutes }]
        : []);
  return { changes, minutes: total() };
}

/** Os exercícios que não podem sumir com o dia: principais e prioridades (até 2), senão os 2 primeiros. */
export function keyExercises(day: PlanDay): PlanExercise[] {
  const key = day.exercises.filter(isKey).sort((a, b) => Number(!!b.main) - Number(!!a.main));
  return (key.length ? key : day.exercises.filter(isMain)).slice(0, 2);
}

/**
 * Treino do plano que ficou para trás: 12+ dias sem ele, embora estivesse na agenda (o maior atraso primeiro). Fazer os
 * principais dele em outro dia também conta. Antes de um dia ter sido feito, conta desde o começo do bloco.
 */
export function staleDay(plan: Plan, today: string, sessions: readonly { id: string; date: string; dayKey: string }[], sets: readonly { sessionId: string; exercise: string }[]): { day: PlanDay; days: number } | null {
  const date = new Map(sessions.map((s) => [s.id, s.date]));
  const lastOf = (name: string) => sets.reduce((m, x) => (x.exercise === name && (date.get(x.sessionId) ?? "") > m ? date.get(x.sessionId)! : m), "");
  const due = new Set(Array.from({ length: 11 }, (_, i) => scheduledDay(plan, addDays(today, i - 11))?.key));
  return plan.days
    .filter((d) => due.has(d.key))
    .map((day) => {
      const whole = sessions.reduce((m, s) => (s.dayKey === day.key && s.date > m ? s.date : m), plan.block.startDate);
      const parts = keyExercises(day).map((e) => lastOf(e.name)).sort()[0] ?? "";
      return { day, days: daysBetween(parts > whole ? parts : whole, today) };
    })
    .filter((x) => x.days >= 12)
    .sort((a, b) => b.days - a.days)[0] ?? null;
}

/** Leva exercícios de outro dia para o treino de hoje (antes da volta à calma e do cardio do fim), sem o superset de lá. */
export function withExtras(day: PlanDay, extras: readonly PlanExercise[]): PlanDay {
  const fresh = extras.filter((e) => !day.exercises.some((x) => x.name === e.name)).map((e) => ({ ...e, superset: undefined }));
  const at = day.exercises.findLastIndex(isMain) + 1;
  return fresh.length ? { ...day, exercises: [...day.exercises.slice(0, at), ...fresh, ...day.exercises.slice(at)] } : day;
}


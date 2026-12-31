import { addDays, blockStatus, dayByKey, daysBetween, mondayOf, parseDay, planOn, scheduledDay, scheduledKey, weekRange } from "./calendar";
import { muscleSets } from "./heat";
import type { MuscleId, MuscleMap } from "./muscles";
import type { Plan, PlanDay } from "./plan";

/**
 * Fila de treinos: a agenda do plano (`schedule`/`rotation`) diz em que DIAS treinar; QUAL treino é o que está há mais
 * treinos sem ser feito. Seguindo o plano à risca dá a mesma ordem da agenda; faltou um, ele vem no próximo dia de
 * treino e nada se perde. A semana (cargas de `byWeek`, deload) continua a do calendário.
 */

/** Semana curta aprovada: de `from` a `until` (domingo), só estes treinos, na ordem da fila. */
export interface ShortWeek { from: string; until: string; keys: string[] }
export interface QueueInput {
  /** Treinos finalizados, do mais antigo ao mais novo. */
  done: readonly { date: string; dayKey: string; freestyle?: boolean }[];
  skipped?: ReadonlySet<string>;
  short?: readonly ShortWeek[];
  /** Semana leve aceita: a agenda anda fora do bloco até este dia. */
  light?: string | null;
  musclesOf?: (name: string) => MuscleMap | undefined;
}

const WEEK = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const;
const isMain = (e: PlanDay["exercises"][number]) => (e.block ?? "main") === "main" && !e.cardio;

/** Os treinos de um ciclo da agenda, na ordem (A, B, C…); treino que aparece duas vezes na semana aparece duas vezes. */
export const cycleOf = (plan: Plan): string[] =>
  (plan.rotation?.pattern ?? WEEK.map((d) => plan.schedule[d])).filter((k): k is string => !!k && !!dayByKey(plan, k));

const mainSets = (day: PlanDay, musclesOf: NonNullable<QueueInput["musclesOf"]>) =>
  muscleSets(day.exercises.filter(isMain).map((e) => ({ muscles: musclesOf(e.name), sets: e.sets ?? 3 })));

/** Os dois treinos cansam os mesmos músculos? (40% ou mais das séries em comum, sem contar panturrilha) */
export function clashes(a: PlanDay, b: PlanDay, musclesOf?: QueueInput["musclesOf"]): boolean {
  if (!musclesOf) return false;
  const share = (d: PlanDay) => {
    const v = mainSets(d, musclesOf);
    v.delete("gastrocnemio");
    v.delete("soleo");
    const all = [...v.values()].reduce((x, y) => x + y, 0) || 1;
    return new Map([...v].map(([m, n]) => [m, n / all]));
  };
  const [x, y] = [share(a), share(b)];
  return [...x].reduce((t, [m, n]) => t + Math.min(n, y.get(m) ?? 0), 0) >= 0.4;
}

export const shortOn = (short: readonly ShortWeek[] | undefined, iso: string) => short?.findLast((s) => iso >= s.from && iso <= s.until);

/** Ordem da fila numa data, com o que já foi feito antes dela (`done`, em ordem). */
function order(plan: Plan, iso: string, done: readonly { date: string; dayKey: string }[], q: QueueInput): PlanDay[] {
  const cycle = cycleOf(plan);
  const short = shortOn(q.short, iso);
  const left = short?.keys.filter((k) => !done.some((d) => d.dayKey === k && d.date >= short.from));
  // há quantos treinos ele não é feito; quem aparece duas vezes na semana "envelhece" duas vezes mais rápido
  // (no começo do bloco, vale como se um ciclo inteiro tivesse acabado de passar)
  const past = [...cycle, ...done.map((d) => d.dayKey)];
  const age = (k: string) => (past.length - past.lastIndexOf(k)) * cycle.filter((c) => c === k).length;
  const list = [...new Set(cycle)]
    .filter((k) => !left || left.includes(k))
    .sort((a, b) => age(b) - age(a) || cycle.indexOf(a) - cycle.indexOf(b));
  // treinou ontem os mesmos músculos: passa na frente o primeiro da fila que não os repete
  const before = done.at(-1);
  const prev = before && daysBetween(before.date, iso) <= 1 ? dayByKey(plan, before.dayKey) : undefined;
  const days = list.map((k) => dayByKey(plan, k)!);
  const fresh = prev ? days.findIndex((d) => !clashes(prev, d, q.musclesOf)) : 0;
  return fresh > 0 ? [days[fresh], ...days.slice(0, fresh), ...days.slice(fresh + 1)] : days;
}

const doneIn = (plan: Plan, q: QueueInput) => {
  const from = weekRange(plan, 1).start;
  return q.done.filter((d) => !d.freestyle && d.date >= from && !!dayByKey(plan, d.dayKey));
};

/** Todos os treinos na ordem em que o app os oferece em `iso` (o primeiro é o próximo). */
export function queueOrder(plan: Plan, iso: string, q: QueueInput): PlanDay[] {
  const p = planOn(plan, iso);
  return order(p, iso, doneIn(p, q).filter((d) => d.date <= iso), q);
}

/** A agenda do plano vale nesta data? Fora do bloco ela para, a não ser numa semana leve aceita. */
const open = (plan: Plan, iso: string, q: QueueInput) => blockStatus(plan, iso) === "live" || iso <= (q.light ?? "");

/** Hoje (ou adiante) é dia de treino? Devolve o treino que a agenda marca nele; quem vem mesmo é o da fila. */
export function agendaDay(plan: Plan, iso: string, q: QueueInput): PlanDay | null {
  return open(plan, iso, q) ? scheduledDay(plan, iso) : null;
}

/** Treinos dos próximos `days` dias (hoje inclusive, se ainda não treinou nem pulou), um por dia de treino da agenda. */
export function upcomingDays(plan: Plan, today: string, q: QueueInput, days = 28): { date: string; day: PlanDay }[] {
  const done = [...doneIn(plan, q).filter((d) => d.date <= today)] as { date: string; dayKey: string }[];
  const busy = q.done.some((d) => d.date === today) || q.skipped?.has(today);
  const out: { date: string; day: PlanDay }[] = [];
  for (let i = busy ? 1 : 0; i < days; i++) {
    const date = addDays(today, i);
    if (!agendaDay(plan, date, q) || q.skipped?.has(date)) continue;
    const day = order(planOn(plan, date), date, done, q)[0];
    if (!day) continue;
    out.push({ date, day });
    done.push({ date, dayKey: day.key });
  }
  return out;
}

/** Treino da data, ou null se não é dia de treino: hoje e adiante pela fila; no passado, o que a fila oferecia naquele dia. */
export function dayOn(plan: Plan, iso: string, today: string, q: QueueInput): PlanDay | null {
  if (iso >= today && !(iso === today && q.done.some((d) => d.date === today))) return upcomingDays(plan, today, q, daysBetween(today, iso) + 1).find((x) => x.date === iso)?.day ?? null;
  if (blockStatus(plan, iso) !== "live" || !scheduledKey(plan, iso)) return null;
  const p = planOn(plan, iso);
  return order(p, iso, doneIn(p, q).filter((d) => d.date < iso), q)[0] ?? null;
}

/**
 * Semana curta: dos treinos que faltam, os `n` que melhor cobrem as prioridades do plano. Cada músculo vale a raiz da
 * fração das séries da semana que ele recebe (a 1ª metade conta mais que a 2ª, então espalhar ganha de repetir), e
 * músculo de exercício prioritário vale 3. Treino parado há `STALE_DAYS`+ dias entra sempre. Empate: quem está na frente
 * na fila.
 */
export function pickShortWeek(plan: Plan, today: string, n: number, q: QueueInput): PlanDay[] {
  const musclesOf = q.musclesOf ?? (() => undefined);
  const monday = mondayOf(today);
  const now = { ...q, short: undefined };
  const p = planOn(plan, today);
  const thisWeek = new Set(doneIn(p, q).filter((d) => d.date >= monday && d.date <= today).map((d) => d.dayKey));
  const list = queueOrder(plan, today, now).filter((d) => !thisWeek.has(d.key));
  const sets = new Map(p.days.map((d) => [d.key, mainSets(d, musclesOf)]));
  const full = new Map<MuscleId, number>();
  for (const k of cycleOf(p)) for (const [m, v] of sets.get(k)!) full.set(m, (full.get(m) ?? 0) + v);
  const priority = priorityMuscles(p, musclesOf);
  const score = (days: PlanDay[]) => {
    const got = new Map<MuscleId, number>();
    for (const k of [...thisWeek, ...days.map((d) => d.key)]) for (const [m, v] of sets.get(k) ?? []) got.set(m, (got.get(m) ?? 0) + v);
    return [...full].reduce((t, [m, v]) => t + Math.sqrt(Math.min(1, (got.get(m) ?? 0) / v)) * (priority.has(m) ? 3 : 1), 0);
  };
  const lastDone = (k: string) => q.done.findLast((d) => d.dayKey === k && !d.freestyle)?.date ?? "";
  const since = weekRange(p, 1).start;
  const late = (d: PlanDay) => daysBetween(lastDone(d.key) > since ? lastDone(d.key) : since, today);
  const must = n > 0 ? [...list].sort((a, b) => late(b) - late(a)).find((d) => late(d) >= STALE_DAYS) : undefined;
  let best: PlanDay[] = [];
  let top = -1;
  // as combinações saem na ordem da fila, então o empate fica com quem está na frente
  const walk = (i: number, cur: PlanDay[]) => {
    if (cur.length === Math.min(n, list.length)) {
      if (must && !cur.includes(must)) return;
      const s = score(cur);
      if (s > top + 1e-9) [best, top] = [cur, s];
      return;
    }
    for (let j = i; j < list.length; j++) walk(j + 1, [...cur, list[j]]);
  };
  walk(0, []);
  return best;
}

/** Dias sem fazer um treino do plano a partir dos quais ele ficou para trás (`staleDay`). */
export const STALE_DAYS = 12;

/** Músculos principais dos exercícios marcados como prioridade no plano. */
export function priorityMuscles(plan: Plan, musclesOf: (name: string) => MuscleMap | undefined): Set<MuscleId> {
  return new Set(plan.days.flatMap((d) => d.exercises.filter((e) => e.priority).flatMap((e) => musclesOf(e.name)?.primary ?? [])));
}

/** Dias de treino que ainda cabem na semana (hoje inclusive, se ainda não treinou nem pulou). */
export function trainingDaysLeft(plan: Plan, today: string, q: QueueInput): number {
  const left = 7 - ((parseDay(today).getDay() + 6) % 7);
  return upcomingDays(plan, today, { ...q, short: undefined }, left).length;
}

/** Dias sem treino direto a partir dos quais uma prioridade do plano é avisada no Início. */
export const STALL_DAYS = 10;

/**
 * Prioridades paradas: músculo de exercício prioritário sem nenhuma série direta há `STALL_DAYS`+ dias (desde o começo do
 * bloco, se nunca). `day` = o primeiro da fila que o treina. Quem parou de treinar tudo não recebe este aviso.
 */
export function stalledPriorities(plan: Plan, today: string, q: QueueInput, sessions: readonly { id: string; date: string }[], sets: readonly { sessionId: string; exercise: string }[]): { muscles: MuscleId[]; days: number; day: PlanDay } | null {
  const { musclesOf } = q;
  if (!musclesOf || blockStatus(plan, today) !== "live" || !sessions.some((s) => s.date <= today && daysBetween(s.date, today) < STALL_DAYS)) return null;
  const date = new Map(sessions.map((s) => [s.id, s.date]));
  const last = new Map<MuscleId, string>();
  for (const x of sets) for (const m of musclesOf(x.exercise)?.primary ?? []) if ((date.get(x.sessionId) ?? "") > (last.get(m) ?? "")) last.set(m, date.get(x.sessionId)!);
  // as duas da panturrilha contam juntas
  const calf = [last.get("gastrocnemio") ?? "", last.get("soleo") ?? ""].sort()[1];
  const from = weekRange(plan, 1).start;
  const idle = (m: MuscleId) => { const d = m === "gastrocnemio" || m === "soleo" ? calf : last.get(m) ?? ""; return daysBetween(d > from ? d : from, today); };
  const stalled = [...priorityMuscles(plan, musclesOf)].filter((m) => idle(m) >= STALL_DAYS && !(m === "soleo" && idle("gastrocnemio") >= STALL_DAYS));
  if (!stalled.length) return null;
  const hits = (d: PlanDay) => stalled.filter((m) => d.exercises.some((e) => isMain(e) && musclesOf(e.name)?.primary.includes(m)));
  const day = queueOrder(plan, today, q).sort((a, b) => hits(b).length - hits(a).length)[0];
  if (!day) return null;
  const muscles = hits(day);
  return muscles.length ? { muscles, days: Math.min(...muscles.map(idle)), day } : null;
}

/** Tudo o que a fila precisa, a partir dos dados da tela. */
export const queueInput = (data: { sessions: QueueInput["done"]; skips: readonly { date: string }[] }, short: readonly ShortWeek[] | undefined, light: string | null | undefined, library?: readonly { name: string; muscles?: MuscleMap }[]): QueueInput => {
  const lib = library && new Map(library.map((e) => [e.name, e.muscles]));
  return { done: data.sessions, skipped: new Set(data.skips.map((s) => s.date)), short, light, ...(lib && { musclesOf: (n: string) => lib.get(n) }) };
};

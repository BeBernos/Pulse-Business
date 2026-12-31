import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { personalRecords, weeklyStats } from "./analytics";
import { addDays, blockStatus, daysBetween, mondayOf, weekOf } from "./calendar";
import { changeLabel, coachChanges, nextTargets, setGoals, workHistory } from "./coach";
import { fitTime, staleDay } from "./fit";
import { blockFacts, blockPair, painAlerts, weekReview } from "./insights";
import { LIBRARY } from "./library";
import { parsePlan } from "./plan";
import { prescribe } from "./prescription";
import { needsLightWeek, plateaus, strengthSeries } from "./progress";
import { dayOn, queueOrder, stalledPriorities, upcomingDays } from "./queue";
import { buildReminderEvents } from "./reminders";

// Históricos inventados (sempre os mesmos): faltas, pulos, treino em dobro, séries vazias, cargas e dores quaisquer.
// Nada pode quebrar, dar NaN nem propor o que a pessoa não consegue fazer.
const r = parsePlan(JSON.stringify(seedJson));
if (!r.ok) throw new Error(r.errors.join("\n"));
const plan = r.plan;
const lib = new Map(LIBRARY.map((e) => [e.name, e.muscles]));
const musclesOf = (n: string) => lib.get(n);
const random = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const clean = (x: unknown, path = ""): void => {
  if (typeof x === "number" && !Number.isFinite(x)) throw new Error(`${path} = ${x}`);
  if (typeof x === "string" && /NaN|undefined|Infinity|\[object/.test(x)) throw new Error(`${path} = ${x}`);
  if (x instanceof Map) x.forEach((v, k) => clean(v, `${path}.${k}`));
  else if (x && typeof x === "object") Object.entries(x).forEach(([k, v]) => clean(v, `${path}.${k}`));
};

describe("históricos inventados", () => {
  it.each(Array.from({ length: 60 }, (_, i) => i))("história %i", (seed) => {
    const rnd = random(seed * 7919 + 1);
    const pick = <T,>(l: readonly T[]) => l[Math.floor(rnd() * l.length)];
    const miss = rnd() * 0.7;
    const sessions: { id: string; date: string; dayKey: string; startedAt: number; endedAt: number; status: string; deload: boolean; fatigue: number; exercises: { name: string; plannedName: string }[]; pains?: { area: string; intensity: number }[]; painAfter?: string }[] = [];
    const sets: { sessionId: string; exercise: string; exOrder: number; setIndex: number; kind: string; done: boolean; kg: number | null; reps: number | null; rir: number | null; completedAt: number }[] = [];
    const skipped = new Set<string>();
    const start = addDays(plan.block.startDate, -10);
    const today = addDays(start, Math.floor(rnd() * 125));
    const q = () => ({ done: sessions, skipped, musclesOf });
    for (let d = start; d <= today; d = addDays(d, 1)) {
      if (rnd() < 0.05) skipped.add(d);
      const day = rnd() < 0.1 ? pick(plan.days) : dayOn(plan, d, d, q());
      if (!day || rnd() < miss) continue;
      for (let n = rnd() < 0.05 ? 2 : 1; n > 0; n--) {
        const t = Date.parse(`${d}T09:00:00Z`) + n * 9e6;
        const id = `${d}-${n}`;
        sessions.push({ id, date: d, dayKey: day.key, startedAt: t, endedAt: t + rnd() * 9e6, status: "done", deload: false, fatigue: 3, exercises: day.exercises.map((e) => ({ name: e.name, plannedName: e.name })), ...(rnd() < 0.2 && { pains: [{ area: pick(["Joelho esq.", "Lombar", "Ombro"]), intensity: Math.ceil(rnd() * 10) }], painAfter: pick(["same", "ok", "worse"]) }) });
        day.exercises.forEach((e, exOrder) => {
          for (let i = 0; i < 1 + rnd() * 4; i++) sets.push({ sessionId: id, exercise: e.name, exOrder, setIndex: i, kind: "work", done: true, kg: rnd() < 0.1 ? null : pick([0, 7.5, 20, 42.5, 100]), reps: rnd() < 0.05 ? null : Math.floor(rnd() * 20), rir: pick([null, 0, 1, 3]), completedAt: t + exOrder * 3e5 + i * 6e4 });
        });
      }
    }
    // fila: dias em ordem, sem repetir, só do bloco; nenhum treino some
    const ahead = upcomingDays(plan, today, q(), 28);
    ahead.forEach((x, i) => {
      expect(x.date >= today && (i === 0 || x.date > ahead[i - 1].date)).toBe(true);
      expect(blockStatus(plan, x.date)).toBe("live");
    });
    if (ahead.length >= 10) expect(new Set(ahead.slice(0, 10).map((x) => x.day.key)).size).toBe(plan.days.length);
    expect(queueOrder(plan, today, q()).length).toBe(plan.days.length);
    clean(stalledPriorities(plan, today, q(), sessions, sets));
    const now = Date.parse(`${today}T12:00:00Z`);
    const ev = buildReminderEvents({ plan, today, now, queue: q(), opts: { workout: true, workoutTime: "05:00", forgot: true, forgotTime: "21:00", backup: true, weigh: true, weighDays: [1, 4], weighTime: "07:00" }, lastBackupAt: null });
    expect(new Set(ev.map((e) => e.tag)).size).toBe(ev.length);
    ev.forEach((e) => expect(e.at).toBeGreaterThan(now));
    clean(ev);

    // treinador: nunca carga negativa, série zerada nem mais que o dobro da maior carga já feita
    const history = workHistory(sessions, sets, today);
    const week = Math.max(1, weekOf(plan, today));
    const last = sessions.at(-1)?.date;
    for (const day of plan.days) {
      const input = { plan, day, week, checkin: { energy: Math.floor(rnd() * 3), sleep: Math.floor(rnd() * 3), ...(last && { idle: daysBetween(last, today) }), ...(rnd() < 0.4 && { pain: { area: "Joelho esq.", intensity: Math.ceil(rnd() * 10) } }) } as never, ...history, library: LIBRARY };
      const changes = coachChanges(input);
      clean(changes); clean(changes.map(changeLabel)); clean(setGoals({ ...input, changes })); clean(nextTargets(input));
      for (const c of changes) if (c.type === "kg") {
        const top = Math.max(...history.loads(c.name), ...prescribe(plan, day.exercises[c.exOrder], week).sets.map((s) => s.kg ?? 0));
        expect(c.kg).toBeGreaterThan(0);
        expect(c.kg).toBeLessThanOrEqual(top * 1.5 + 5);
      }
      for (const minutes of [20, 45, 75]) clean(fitTime({ plan, day, week, minutes, changes }));
    }
    clean(staleDay(plan, today, sessions, sets));
    clean(needsLightWeek(sessions as never, sets as never, today));
    clean(plateaus(strengthSeries(sessions as never, sets as never), today));
    clean(personalRecords(sessions as never, sets as never));
    clean(weeklyStats(sessions as never, sets as never, addDays(mondayOf(today), -49), today));
    clean(painAlerts(sessions));
    clean(weekReview({ from: addDays(mondayOf(today), -7), today, plan, sessions, sets, skipped, weights: [], musclesOf }));
    clean(blockFacts(blockPair([{ id: "x", plan }], "x", { today, sessions, sets, skipped, weights: [], waist: [], musclesOf } as never)));
  });
});

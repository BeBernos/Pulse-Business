import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { workHistory } from "./coach";
import { LIBRARY } from "./library";
import { deckDays, peekDay } from "./peek";
import { parsePlan, type Plan, type PlanExercise } from "./plan";

const r = parsePlan(JSON.stringify(seedJson));
if (!r.ok) throw new Error(r.errors.join("\n"));
const plan = r.plan; // A seg, B ter, C qui, D sex, E sáb; começa em 27/07, 13 semanas
const did = (...x: string[]) => x.map((s) => ({ dayKey: s[0], date: s.slice(1) }));
const library = LIBRARY as never;
const ex = (name: string, extra: Partial<PlanExercise> = {}) => ({ name, sets: 3, reps: "8–10", restSec: 90, rir: "1–2", ...extra }) as PlanExercise;

describe("cartões de treino", () => {
  it("cada treino uma vez, na ordem e nas datas da fila", () => {
    const out = deckDays(plan, "2026-08-12", { done: did("A2026-08-10", "B2026-08-11") });
    expect(out.map((x) => x.day.key + x.date)).toEqual(["C2026-08-13", "D2026-08-14", "E2026-08-15", "A2026-08-17", "B2026-08-18"]);
  });
  it("semana curta: o treino que ficou de fora aparece na data da semana seguinte", () => {
    const out = deckDays(plan, "2026-08-12", { done: did("A2026-08-10", "B2026-08-11"), short: [{ from: "2026-08-12", until: "2026-08-16", keys: ["E"] }] });
    expect(out[0]).toMatchObject({ day: { key: "E" }, date: "2026-08-13" });
    expect(out.map((x) => x.day.key).sort()).toEqual(["A", "B", "C", "D", "E"]);
  });
  it("depois do bloco e treino fora da agenda: continuam lá, sem data", () => {
    expect(deckDays(plan, "2027-03-01", { done: [] }).map((x) => x.date)).toEqual([undefined, undefined, undefined, undefined, undefined]);
    const extra: Plan = { ...plan, days: [...plan.days, { ...plan.days[0], key: "X" }] };
    expect(deckDays(extra, "2026-08-12", { done: [] }).at(-1)).toEqual({ day: extra.days.at(-1) });
  });
});

describe("espiada", () => {
  const day = { ...plan.days[0], exercises: [
    ex("Foam Roller Glute Release", { block: "warmup", sets: 1, reps: "45 s" }),
    ex("Seated Leg Press", { main: true }),
    ex("Seated Leg Curls"),
    ex("Barbell Deadlift", { byWeek: { "3": { sets: [{ kg: 105, reps: 6 }, { kg: 120, reps: 5 }], ramp: [{ kg: 60, reps: 5 }] } } }),
    ex("Elbow Plank", { reps: "45 s" }),
    ex("ClimbMill", { cardio: { min: 20 } }),
    ex("Child's Pose", { block: "cooldown", sets: 1, reps: "30 s" }),
  ] };
  const p2: Plan = { ...plan, days: [day], block: { ...plan.block, deloadWeeks: [] } };
  const sessions = [{ id: "s", date: "2026-08-10", startedAt: 1 }];
  const did3 = (exercise: string, kg: number | null, reps: number) => [0, 1, 2].map((setIndex) => ({ sessionId: "s", exercise, setIndex, kg, reps, rir: 2 }));
  const history = workHistory(sessions, [...did3("Seated Leg Press", 100, 8), ...did3("Seated Leg Curls", 60, 10), ...did3("Elbow Plank", null, 45)], "2026-08-12");
  const at = (blocked = (_: string) => false) => peekDay({ plan: p2, day, date: "2026-08-13", today: "2026-08-12", history, library, blocked });

  it("cargas: mantém a última, sobe quando bateu o topo, e a do plano vence", () => {
    const [press, curl, dead, plank] = at().main;
    expect(press).toMatchObject({ sets: 3, reps: "8–10", kg: 100, diff: 0, last: "100 kg · 8 · 8 · 8", ramp: "50 × 8  ·  70 × 5  ·  85 × 2" });
    expect(curl.kg).toBeGreaterThan(60);
    expect(curl.diff).toBe(curl.kg! - 60);
    expect(dead).toMatchObject({ sets: 2, reps: "6 · 5", kg: 120, last: "", ramp: "60 × 5" });
    expect(plank).toMatchObject({ kg: null, last: "45 · 45 · 45 s" });
  });
  it("separa aquecimento, cardio e volta à calma; suspenso não conta nas séries nem acende músculo", () => {
    const all = at();
    expect([all.warmup.length, all.main.length, all.after.map((e) => e.name)]).toEqual([1, 4, ["ClimbMill", "Child's Pose"]]);
    const off = at((n) => n === "Seated Leg Curls");
    expect(off.main[1].blocked).toBe(true);
    expect(off.sets).toBe(all.sets - 3);
    expect(off.minutes).toBeLessThan(all.minutes);
    expect(all.split.primary).toContain("abdomen");
    expect(at((n) => n === "Elbow Plank").split.primary).not.toContain("abdomen");
  });
});

import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { fitTime, keyExercises, paceOf, staleDay, withExtras } from "./fit";
import { addDays } from "./calendar";
import { parsePlan, type Plan, type PlanExercise } from "./plan";
import { estimateMinutes } from "./prescription";

const r = parsePlan(JSON.stringify(seedJson));
if (!r.ok) throw new Error(r.errors.join("\n"));
const seed = r.plan;
const ex = (name: string, extra: Partial<PlanExercise> = {}) => ({ name, sets: 3, reps: "8–10", restSec: 90, ...extra }) as PlanExercise;
const day = { ...seed.days[0], cardio: undefined, warmup: undefined, exercises: [ex("w", { block: "warmup", reps: "30 s", sets: 1 }), ex("main", { main: true, sets: 4 }), ex("prio", { priority: true }), ex("a"), ex("b"), ex("esteira", { cardio: { min: 20 } }), ex("cool", { block: "cooldown", reps: "30 s", sets: 1 })] } as Plan["days"][number];
const plan = { ...seed, days: [day], block: { ...seed.block, deloadWeeks: [] } } as Plan;

describe("Tenho X minutos", () => {
  const full = estimateMinutes(plan, day, 1);
  it("corta do menos importante para o mais e cabe no tempo", () => {
    expect(fitTime({ plan, day, week: 1, minutes: full }).changes).toEqual([]);
    const some = fitTime({ plan, day, week: 1, minutes: full - 4 });
    expect(some.changes.map((c) => [c.type, c.name])).toEqual([["cut", "a"], ["cut", "b"]]);
    expect(some.minutes).toBeLessThanOrEqual(full - 4);
    const tight = fitTime({ plan, day, week: 1, minutes: 25 });
    expect(tight.changes.filter((c) => c.type === "skip").map((c) => c.name)).toEqual(["esteira", "cool"]); // sem a esteira, os acessórios voltam a caber
    expect(fitTime({ plan, day, week: 1, minutes: 5 }).changes.some((c) => c.type === "skip" && ["main", "prio", "w"].includes(c.name))).toBe(false);
  });
  it("conta o ritmo de verdade da pessoa e o que o treinador já cortou", () => {
    const s = (real: number) => ({ startedAt: 0, endedAt: real * 60_000, estimatedMin: 60 });
    expect(paceOf([s(90), s(90)])).toBe(1);
    expect(paceOf([s(72), s(72), s(300)])).toBe(1.2);
    const cut = fitTime({ plan, day, week: 1, minutes: 40, changes: [{ id: "skip:3", type: "skip", exOrder: 3, name: "a", area: "Ombro" }] });
    expect(cut.changes.some((c) => c.name === "a")).toBe(false);
  });
});

describe("treino que ficou para trás", () => {
  const today = addDays(seed.block.startDate, 42);
  const last = seed.days.at(-1)!;
  const done = (key: string, ago: number) => ({ id: `${key}${ago}`, date: addDays(today, -ago), dayKey: key });
  const others = seed.days.slice(0, -1).flatMap((d) => [done(d.key, 3), done(d.key, 10)]);
  it("mostra o atrasado; fazer os principais dele em outro dia também conta", () => {
    expect(staleDay(seed, today, [...others, done(last.key, 5)], [])).toBeNull();
    expect(staleDay(seed, today, [...others, done(last.key, 30)], [])).toMatchObject({ day: { key: last.key }, days: 30 });
    const keys = keyExercises(last);
    expect(keys.length).toBeGreaterThan(0);
    expect(staleDay(seed, today, [...others, done(last.key, 30)], keys.map((e) => ({ sessionId: others[0].id, exercise: e.name })))).toBeNull();
  });
  it("os levados entram depois dos principais do dia, sem repetir", () => {
    expect(withExtras(day, [ex("terra", { superset: "z" }), ex("a")]).exercises.map((e) => e.name)).toEqual(["w", "main", "prio", "a", "b", "terra", "esteira", "cool"]);
  });
});

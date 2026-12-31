import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import { db, ensureSeeded, openDb } from "../db";
import { startSession, swapExercise } from "../sessions";
import { cardioDone } from "../screens/workout/sheets";
import { parsePlan } from "./plan";
import { rampIndex, rampKg } from "./prescription";

const plan = (() => {
  const r = parsePlan(JSON.stringify({
    format: "app-treino/plan@1",
    block: { id: "p", name: "P", startDate: "2026-12-21", weeks: 4 },
    schedule: { mon: "A", tue: null, wed: null, thu: null, fri: null, sat: null, sun: null },
    days: [{ key: "A", name: "A", exercises: [
      { name: "Cat-Cow", block: "warmup", sets: 1, reps: 8, restSec: 0 },
      { name: "Seated Leg Press", sets: 3, reps: "8–10", restSec: 90, main: true },
      { name: "Seated Leg Curls", sets: 3, reps: "10–12", restSec: 90 },
    ] }],
  }));
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.plan;
})();

describe("rampa do 1º exercício", () => {
  it("50/70/85% no passo do aparelho; sem carga conhecida ou leve demais, nada", () => {
    expect(rampKg(170)).toEqual([85, 120, 145]);
    expect(rampKg(60, "Barra")).toEqual([30, 40, 50]);
    expect(rampKg(30, "Barra")).toEqual([20, 20, 25]);
    expect(rampKg(15)).toEqual([]);
    expect(rampKg(null)).toEqual([]);
    expect(rampIndex(plan, plan.days[0], 1)).toBe(1);
    const own = structuredClone(plan);
    own.days[0].exercises[1].byWeek = { "1": { sets: [{ kg: 100, reps: 5 }], ramp: [{ kg: 60, reps: 5 }] } };
    expect(rampIndex(own, own.days[0], 1)).toBe(-1); // o plano já traz a dele
  });

  it("entra antes das séries de trabalho, pela última carga, e muda com a troca de exercício", async () => {
    openDb("pulso-rampa");
    await ensureSeeded();
    const start = (date: string) => startSession({ id: "p", plan, importedAt: 1 }, plan.days[0], 1, date, []);
    const legs = async (id: string) => (await db.sets.where({ sessionId: id }).filter((s) => s.exOrder === 1).sortBy("setIndex"));
    const first = await start("2026-12-21");
    expect((await legs(first)).map((s) => s.kind)).toEqual(["work", "work", "work"]); // sem histórico
    for (const s of await legs(first)) await db.sets.update(s.id, { kg: 170, reps: 9, done: true });
    await db.sessions.update(first, { status: "done" });
    const id = await start("2026-12-28");
    const list = await legs(id);
    expect(list.map((s) => [s.setIndex, s.kind, s.targetKg, s.targetReps])).toEqual([
      [0, "warmup", 85, 8], [1, "warmup", 120, 5], [2, "warmup", 145, 2],
      [3, "work", null, "8–10"], [4, "work", null, "8–10"], [5, "work", null, "8–10"],
    ]);
    const session = (await db.sessions.get(id))!;
    await swapExercise(session, 1, "Narrow Stance Leg Press");
    expect((await legs(id)).slice(0, 3).map((s) => s.targetKg)).toEqual([null, null, null]);
    await swapExercise((await db.sessions.get(id))!, 1, "Seated Leg Press");
    expect((await legs(id)).slice(0, 3).map((s) => s.targetKg)).toEqual([85, 120, 145]);
  });
});

describe("cardio concluído sem digitar", () => {
  it("grava o tempo da meta, nunca batimento nem calorias", () => {
    const s = { cardio: undefined } as never;
    expect(cardioDone(s, { min: 20, bpm: 120, kcal: 200 }).cardio).toEqual({ min: 20 });
    expect(cardioDone({ cardio: { bpm: 131 } } as never, { min: 20, bpm: 120 }).cardio).toEqual({ min: 20, bpm: 131 });
  });
});

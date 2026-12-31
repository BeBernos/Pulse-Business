import { describe, expect, it } from "vitest";
import atlas from "../assets/body/atlas.json";
import lines from "../assets/body/lines.json";
import { doneSetsByExercise, muscleHeat, muscleSplit, splitHeat, topMuscles } from "./heat";
import { MUSCLES } from "./muscles";
import { bestGain } from "./analytics";
import { fmtDuration } from "./metrics";

describe("mapa de calor dos músculos", () => {
  it("principal conta 1, secundário ½, normalizado pelo maior", () => {
    const h = muscleHeat([
      { muscles: { primary: ["peito"], secondary: ["triceps"] }, sets: 4 },
      { muscles: { primary: ["triceps"], secondary: [] }, sets: 2 },
    ]);
    expect(h.get("peito")).toBe(1);
    expect(h.get("triceps")).toBe(1); // 2 + 4×½
    expect(topMuscles(h, 1)).toHaveLength(1);
  });

  it("vai ativar: principal em algum exercício vence apoio, do mais ao menos trabalhado", () => {
    const s = muscleSplit([
      { muscles: { primary: ["peito_sup"], secondary: ["triceps", "delt_ant"] }, sets: 3 },
      { muscles: { primary: ["triceps"], secondary: [] }, sets: 3 },
      { muscles: { primary: ["biceps"], secondary: [] }, sets: 0 },
      { sets: 3 },
    ]);
    expect(s).toEqual({ primary: ["triceps", "peito_sup"], support: ["delt_ant"] });
    expect(splitHeat(s).get("triceps")).toBe(1);
    expect(splitHeat(s).get("delt_ant")).toBeLessThan(0.5);
  });

  it("todo músculo do app aparece no boneco e na miniatura", () => {
    for (const m of Object.keys(MUSCLES)) {
      expect(m in atlas.front || m in atlas.back, m).toBe(true);
      expect(m in lines.front.m || m in lines.back.m, m).toBe(true);
    }
  });

  it("sem mapa ou sem séries não acende nada", () => {
    expect(muscleHeat([{ sets: 3 }, { muscles: { primary: ["peito"], secondary: [] }, sets: 0 }]).size).toBe(0);
  });

  it("conta só séries de trabalho feitas (sem mobilidade/cardio)", () => {
    const m = doneSetsByExercise([
      { exercise: "A", done: true, kind: "work" },
      { exercise: "A", done: false, kind: "work" },
      { exercise: "A", done: true, kind: "warmup" },
      { exercise: "B", done: true, kind: "work", mode: "mobility" },
    ]);
    expect([...m]).toEqual([["A", 1]]);
  });
});

describe("maior avanço de carga", () => {
  it("compara a carga máxima de cada exercício feito nos dois treinos", () => {
    const now = [{ exercise: "A", kg: 42.5 }, { exercise: "A", kg: 40 }, { exercise: "B", kg: 30 }, { exercise: "C", kg: 50 }];
    const before = [{ exercise: "A", kg: 40 }, { exercise: "B", kg: 25 }];
    expect(bestGain(now, before)).toEqual({ exercise: "B", kg: 5 });
    expect(bestGain([{ exercise: "A", kg: 40 }], before)).toBeNull();
    expect(bestGain(now, [])).toBeNull();
  });
});

describe("duração", () => {
  it("menos de 1 minuto não vira '0 min'", () => {
    expect(fmtDuration(20_000)).toBe("<1 min");
    expect(fmtDuration(65 * 60_000)).toBe("1h05");
    expect(fmtDuration(5 * 60_000)).toBe("5 min");
  });
});


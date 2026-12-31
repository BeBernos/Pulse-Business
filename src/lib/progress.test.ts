import { describe, expect, it } from "vitest";
import { LIBRARY } from "./library";
import type { Plan, PlanExercise } from "./plan";
import { applyPlateau, medianPct, needsLightWeek, plateauAction, plateaus, strengthSeries, strengthTrends } from "./progress";

const S = (id: string, date: string) => ({ id, date, startedAt: Date.parse(date) });
const X = (sessionId: string, kg: number, reps = 10, exercise = "A") => ({ sessionId, exercise, kg, reps, rir: 0 });

describe("evolução", () => {
  it("série de força: o melhor 1RM estimado de cada treino, em ordem", () => {
    const s = strengthSeries([S("b", "2026-12-08"), S("a", "2026-12-01")], [X("a", 50), X("a", 55), X("b", 60), X("b", 0)]);
    expect(s.get("A")!.map((p) => [p.date, Math.round(p.e1)])).toEqual([["2026-12-01", 73], ["2026-12-08", 80]]);
  });

  it("tendência: últimas 4 semanas × as 8 anteriores, com a mediana", () => {
    const sessions = [S("1", "2026-10-20"), S("2", "2026-12-10"), S("3", "2026-11-01")];
    const sets = [X("1", 100), X("2", 110), X("1", 50, 10, "B"), X("2", 50, 10, "B"), X("3", 20, 10, "C")];
    const t = strengthTrends(strengthSeries(sessions, sets), "2026-12-16");
    expect(t.map((x) => [x.exercise, Math.round(x.pct)])).toEqual([["A", 10], ["B", 0]]);
    expect(medianPct(t)).toBeCloseTo(5);
    expect(medianPct([])).toBeNull();
  });

  it("platô: melhor marca com 21+ dias e 3+ treinos sem passar dela; exercício parado não conta", () => {
    const d = ["2026-11-10", "2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08"];
    const sessions = d.map((x, i) => S(String(i), x));
    const flat = [X("0", 90), X("1", 100), X("2", 100), X("3", 95), X("4", 100)];
    expect(plateaus(strengthSeries(sessions, flat), "2026-12-16")).toEqual([{ exercise: "A", best: expect.any(Number), since: "2026-11-17", weeks: 4, sessions: 3 }]);
    const rising = [X("0", 90), X("1", 92.5), X("2", 95), X("3", 97.5), X("4", 100)];
    expect(plateaus(strengthSeries(sessions, rising), "2026-12-16")).toEqual([]);
    expect(plateaus(strengthSeries(sessions, flat), "2027-02-01")).toEqual([]);
  });
});

describe("platô com ação", () => {
  const ex = (e: Partial<PlanExercise>) => ({ name: "Seated Leg Press", sets: 3, reps: "8–10", restSec: 120, ...e }) as PlanExercise;
  const act = (e: Partial<PlanExercise>, weeks = 4, pains: string[] = []) => plateauAction({ ex: ex(e), weeks, library: LIBRARY, inPlan: new Set(["Seated Leg Press"]), pains, blocked: () => false });

  it("descanso curto primeiro, depois a faixa, depois a troca", () => {
    expect(act({ restSec: 75 })).toEqual({ type: "rest", from: 75, to: 120 });
    expect(act({})).toEqual({ type: "reps", from: "8–10", to: "6–8" });
    expect(act({ reps: "12–15", restSec: 90 })).toEqual({ type: "reps", from: "12–15", to: "8–10" });
    expect(act({}, 9)?.type).toBe("swap");
  });

  it("dor na região ou carga escrita no plano: não mexe", () => {
    expect(act({}, 4, ["Joelho esq."])).toBeNull();
    expect(act({ kg: 100 })).toBeNull();
  });

  it("aplica em todos os dias com o exercício", () => {
    const plan = { days: [{ key: "A", exercises: [ex({ handle: "x" })] }, { key: "B", exercises: [ex({ name: "Outro" }), ex({})] }] } as unknown as Plan;
    const out = applyPlateau(plan, "Seated Leg Press", { type: "swap", to: "Novo" });
    expect(out.days.map((d) => d.exercises.map((e) => e.name))).toEqual([["Novo"], ["Outro", "Novo"]]);
    expect(out.days[0].exercises[0].handle).toBeUndefined();
  });
});

describe("semana leve", () => {
  const names = ["A", "B", "C"];
  const s = (id: string, date: string, energy: 0 | 1, sleep: 0 | 1) => ({ ...S(id, date), checkin: { energy, sleep } as never });
  const sessions = [s("1", "2026-12-08", 1, 1), s("2", "2026-12-15", 0, 1), s("3", "2026-12-20", 1, 0)];
  const sets = (kg: number[]) => kg.flatMap((k, i) => names.map((n) => X(String(i + 1), k, 8, n)));
  it("só com carga caindo em dois treinos, sono ruim e pouca disposição juntos", () => {
    expect(needsLightWeek(sessions, sets([100, 95, 90]), "2026-12-21")).toBe(true);
    expect(needsLightWeek(sessions, sets([100, 95, 97]), "2026-12-21")).toBe(false);
    expect(needsLightWeek(sessions.map((x) => ({ ...x, checkin: { energy: 1, sleep: 0 } as never })), sets([100, 95, 90]), "2026-12-21")).toBe(false);
  });
});

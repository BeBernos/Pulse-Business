import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { blockFacts, blockPair, blockSummary, checkinText, coachNotes, compareBest, duplicateSession, exerciseTimes, missedDays, painAlerts, planDiff, weekReview } from "./insights";
import { scheduledDay } from "./calendar";
import { parsePlan, type Plan } from "./plan";

const seed = (() => {
  const r = parsePlan(JSON.stringify(seedJson));
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.plan;
})();
const set = (sessionId: string, exercise: string, kg: number, reps: number, completedAt = 0) => ({ sessionId, exercise, kind: "work", done: true, kg, reps, rir: 0, completedAt });

describe("insights", () => {
  it("resumo da semana: treinos, séries, peso médio e metas de volume", () => {
    const plan: Plan = { ...seed, volumeTargets: { delt_lat: 16 } };
    const from = seed.block.startDate.slice(0, 10);
    const sessions = [{ id: "s1", date: from, startedAt: 1, status: "done" }];
    const sets = [set("s1", "Seated Dumbbell Lateral Raise", 10, 12), set("s1", "Seated Dumbbell Lateral Raise", 10, 12)];
    const r = weekReview({ from, today: "2099-01-01", plan, sessions, sets, skipped: new Set(), weights: [{ date: from, value: 84 }, { date: from, value: 85 }], musclesOf: () => ({ primary: ["delt_lat"], secondary: [] }) });
    expect(r.sets).toBe(2);
    expect(r.weight).toBe(84.5);
    expect(r.muscles).toEqual([{ id: "delt_lat", target: 16, done: 2 }]);
  });

  it("dor repetida: 2+ dos últimos 4 treinos", () => {
    const s = (i: number, pains: { area: string; intensity: number }[]) => ({ id: `s${i}`, date: "2026-11-0" + i, startedAt: i, status: "done", pains });
    const out = painAlerts([s(1, [{ area: "Joelho", intensity: 3 }]), s(2, []), s(3, [{ area: "Joelho", intensity: 5 }, { area: "Ombro", intensity: 2 }]), s(4, [])]);
    expect(out).toEqual([{ area: "Joelho", times: 2, of: 4, max: 5 }]);
    // acima do limite avisa na primeira vez, mas só nos 2 últimos treinos
    expect(painAlerts([s(1, []), s(2, [{ area: "Quadril", intensity: 8 }])])).toEqual([{ area: "Quadril", times: 1, of: 2, max: 8 }]);
    expect(painAlerts([s(1, [{ area: "Quadril", intensity: 8 }]), s(2, []), s(3, [])])).toEqual([]);
  });

  it("tempo por exercício: intervalo desde a série anterior", () => {
    const t = exerciseTimes({ id: "s", date: "", startedAt: 0 }, [set("s", "A", 1, 1, 60_000), set("s", "A", 1, 1, 180_000), set("s", "B", 1, 1, 200_000)]);
    expect(t).toEqual([{ exercise: "A", ms: 180_000, sets: 2 }, { exercise: "B", ms: 20_000, sets: 1 }]);
  });

  it("comparar blocos: 1RM estimado antes × depois", () => {
    const a = blockSummary({ id: "a", plan: seed, today: "2099-01-01", sessions: [{ id: "1", date: seed.block.startDate, startedAt: 1 }], sets: [set("1", "X", 100, 1)], skipped: new Set(), weights: [] });
    const b = { ...a, best: new Map([["X", 110]]) };
    expect(compareBest(a, b)).toEqual([{ exercise: "X", before: 100, after: 110, pct: 10 }]);
  });

  it("blocos lado a lado: carga, séries por músculo e cintura, só com os que têm treino", () => {
    const next: Plan = { ...seed, block: { ...seed.block, id: "b2", startDate: "2026-10-26" } };
    const plans = [{ id: "b1", plan: seed }, { id: "b2", plan: next }];
    const sessions = [{ id: "1", date: "2026-08-03", startedAt: 1 }, { id: "2", date: "2026-10-26", startedAt: 2 }];
    const sets = [set("1", "Seated Leg Press", 100, 8), set("2", "Seated Leg Press", 110, 8), set("2", "Seated Leg Press", 105, 8)];
    const d = { today: "2026-11-01", sessions, sets, skipped: new Set<string>(), weights: [], waist: [{ date: "2026-10-27", value: 90 }, { date: "2026-08-04", value: 92 }], musclesOf: () => ({ primary: ["quadriceps" as const], secondary: ["gluteo" as const] }) };
    const [b, a] = blockPair(plans, "b2", d);
    expect([a.top.get("Seated Leg Press"), b.top.get("Seated Leg Press"), a.waistStart, b.waistEnd]).toEqual([100, 110, 92, 90]);
    expect([...b.muscles]).toEqual([["quadriceps", 2], ["gluteo", 1]]);
    expect(blockFacts([b])[0]).toMatchObject({ treinos: 1, series_por_semana_por_musculo: { quadriceps: 2, gluteo: 1 }, exercicios: { "Seated Leg Press": { maior_carga_kg: 110 } } });
    expect(blockPair(plans, "b2", { ...d, sessions: sessions.slice(1), sets: sets.slice(1) })).toHaveLength(1);
    expect(blockPair(plans, undefined, d)).toEqual([]);
  });

  it("o que muda no plano: exercício que entra, sai e muda", () => {
    const next = structuredClone(seed);
    const d = next.days[0];
    const out = d.exercises[0].name;
    d.exercises = d.exercises.slice(1);
    d.exercises[0] = { ...d.exercises[0], sets: d.exercises[0].sets + 1, byWeek: undefined };
    d.exercises.push({ ...d.exercises[1], name: "Floor Slides" });
    const r = planDiff(seed, next);
    expect(r.days[0].removed).toContain(out);
    expect(r.days[0].added).toContain("Floor Slides");
    expect(r.days[0].changed[0].name).toBe(d.exercises[0].name);
    expect(planDiff(seed, seed).days).toEqual([]);
  });
});

describe("dias sem registro (Treinou?)", () => {
  it("só dias de treino passados, sem sessão nem motivo, mais antigo primeiro", () => {
    const start = seed.block.startDate;
    const days = Array.from({ length: 14 }, (_, i) => { const d = new Date(start + "T12:00"); d.setDate(d.getDate() + i); return d.toISOString().slice(0, 10); });
    const today = days[13];
    const training = days.slice(6, 13).filter((d) => scheduledDay(seed, d));
    expect(training.length).toBeGreaterThan(1);
    const [a, b, ...rest] = training;
    const got = missedDays(seed, today, new Set([a]), new Set([b]));
    expect(got).toEqual(rest);
    expect(missedDays(undefined, today, new Set(), new Set())).toEqual([]);
  });
});

describe("check-in antes do treino", () => {
  it("lê energia, sono, dor e dias parado", () => {
    expect(coachNotes({ energy: 1, sleep: 1, idle: 2 })).toEqual([]);
    expect(coachNotes({ energy: 0, sleep: 0 }).map((n) => n[0])).toEqual(["Energia e sono baixos: repita as cargas da última vez e não suba nada hoje."]);
    expect(coachNotes({ energy: 2, sleep: 0 })[0][0]).toMatch(/^Prontidão abaixo/);
    expect(coachNotes({ energy: 2, sleep: 2 })[0][0]).toMatch(/^Prontidão alta/);
    const n = coachNotes({ energy: 1, sleep: 1, pain: { area: "Joelho esq.", intensity: 5 }, idle: 6 });
    expect(n.map((x) => x.slice(1))).toEqual([[6], ["Joelho esq.", 5, 3]]);
    expect(coachNotes({ energy: 1, sleep: 1, pain: { area: "Lombar", intensity: 2 } })[0][0]).toMatch(/dentro do limite/);
  });
  it("vira uma linha para o Claude", () => {
    expect(checkinText({ energy: 0, sleep: 2 })).toBe("energia baixa · sono 7 h ou mais · sem dor");
    expect(checkinText({ energy: 1, sleep: 1, pain: { area: "Lombar", intensity: 4 } })).toBe("energia normal · sono 6 a 7 h · dor Lombar 4/10");
  });
});

describe("duplicateSession", () => {
  const s = (id: string, date = "2026-12-18", dayKey = "D", freestyle = false) => ({ id, date, dayKey, freestyle });
  const sets = [...Array(5)].map((_, i) => ({ sessionId: i < 3 ? "a" : "b", done: true }));
  it("mesmo dia e mesmo treino: aponta o de menos séries; livre, outro treino ou já confirmado não", () => {
    expect(duplicateSession([s("b"), s("a")], sets)).toMatchObject({ keep: { id: "a" }, extra: { id: "b" }, keepSets: 3, extraSets: 2 });
    expect(duplicateSession([s("b"), s("a", "2026-12-18", "E"), s("c", "2026-12-19")], sets)).toBeNull();
    expect(duplicateSession([s("b", undefined, undefined, true), s("a", undefined, undefined, true)], sets)).toBeNull();
    expect(duplicateSession([s("b"), s("a")], sets, new Set(["a+b"]))).toBeNull();
  });
});

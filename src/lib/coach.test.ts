import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { LIBRARY } from "./library";
import { changeText, coachChanges, lastWorkOf, loadStep, oneMore, nextTargets, readiness, repRange, setGoals, stresses, workHistory } from "./coach";
import { parsePlan, type Plan, type PlanExercise } from "./plan";

const seed = (() => {
  const r = parsePlan(JSON.stringify(seedJson));
  if (!r.ok) throw new Error(r.errors.join("\n"));
  return r.plan;
})();
const ex = (name: string, extra: Partial<PlanExercise> = {}): PlanExercise => ({ name, sets: 3, reps: "8–10", restSec: 90, rir: "1–2", ...extra }) as PlanExercise;
const dayWith = (exercises: PlanExercise[]): { plan: Plan; day: Plan["days"][number] } => {
  const day = { ...seed.days[0], exercises };
  return { plan: { ...seed, days: [day], block: { ...seed.block, deloadWeeks: [] } }, day };
};
const lib = (name: string) => LIBRARY.find((e) => e.name === name)!;
const top = (kg: number, n = 3) => Array.from({ length: n }, () => ({ kg, reps: 10, rir: 2 }));

describe("treinador do dia", () => {
  it("prontidão e faixa de reps", () => {
    expect(readiness({ energy: 0, sleep: 0 })).toBe(0);
    expect(readiness({ energy: 0, sleep: 2 })).toBe(1);
    expect(readiness({ energy: 2, sleep: 2 })).toBe(3);
    expect(repRange("8–10")).toEqual([8, 10]);
    expect(repRange(12)).toEqual([12, 12]);
    expect(repRange("45 s")).toBeNull();
  });

  it("bateu o topo da faixa com o RIR pedido → sobe um salto (sem histórico de saltos: 5 na barra e na máquina pesada)", () => {
    const { plan, day } = dayWith([ex("Seated Leg Press"), ex("Horizontal Barbell Bench Press")]);
    const out = coachChanges({ plan, day, week: 1, checkin: { energy: 1, sleep: 1 }, last: (n) => top(n === "Seated Leg Press" ? 100 : 60), library: LIBRARY });
    expect(out.filter((c) => c.type === "kg").map((c) => c.type === "kg" && [c.name, c.kg])).toEqual([["Seated Leg Press", 105], ["Horizontal Barbell Bench Press", 65]]);
  });

  it("topo da faixa só com séries concluídas sem mexer nos números: propõe desligado e o alvo do Resumo não sobe", () => {
    const { plan, day } = dayWith([ex("Seated Leg Press")]);
    const base = { plan, day, week: 1, library: LIBRARY };
    const auto = (n: number) => top(100).map((s, i) => ({ ...s, auto: i < n }));
    expect(coachChanges({ ...base, checkin: { energy: 1, sleep: 1 }, last: () => auto(3) })).toMatchObject([{ type: "kg", kg: 105, unsure: true }]);
    expect(coachChanges({ ...base, checkin: { energy: 1, sleep: 1 }, last: () => auto(2) })[0]).not.toHaveProperty("unsure");
    expect(nextTargets({ ...base, last: () => auto(3) })).toMatchObject([{ kg: 100 }]);
    expect(nextTargets({ ...base, last: () => auto(2) })).toMatchObject([{ kg: 105 }]);
  });

  it("não sobe em dia abaixo, sem bater a faixa, depois de 5 dias parado ou com carga no plano", () => {
    const { plan, day } = dayWith([ex("Seated Leg Press")]);
    const base = { plan, day, week: 1, library: LIBRARY };
    expect(coachChanges({ ...base, checkin: { energy: 0, sleep: 2 }, last: () => top(100) })).toEqual([]);
    expect(coachChanges({ ...base, checkin: { energy: 1, sleep: 1 }, last: () => [...top(100, 2), { kg: 100, reps: 8, rir: 1 }] })).toEqual([]);
    expect(coachChanges({ ...base, checkin: { energy: 1, sleep: 1, idle: 6 }, last: () => top(100) })).toEqual([]);
    const fixed = dayWith([ex("Seated Leg Press", { kg: 90 })]);
    expect(coachChanges({ ...base, ...fixed, checkin: { energy: 2, sleep: 2 }, last: () => top(100) })).toEqual([]);
  });

  it("dia ruim: ~10% mais leve, carga do plano volta para a última vez e 3+ séries perdem uma", () => {
    const { plan, day } = dayWith([ex("Seated Leg Press"), ex("Horizontal Barbell Bench Press", { kg: 70, sets: 2 })]);
    const out = coachChanges({ plan, day, week: 1, checkin: { energy: 0, sleep: 0 }, last: (n) => top(n === "Seated Leg Press" ? 100 : 60), library: LIBRARY });
    expect(out.map(changeText)).toEqual([
      "Seated Leg Press: 3 → 2 séries (dia ruim)",
      "Seated Leg Press: 100 → 90 kg (dia ruim)",
      "Horizontal Barbell Bench Press: 70 → 60 kg (dia ruim)",
    ]);
  });

  it("dor acima do limite troca o que carrega a região por um parecido que não carrega, ou pula", () => {
    expect(stresses("Joelho dir.", lib("Seated Leg Press"))).toBe(true);
    expect(stresses("Joelho dir.", lib("Horizontal Barbell Bench Press"))).toBe(false);
    const { plan, day } = dayWith([ex("Seated Leg Press"), ex("Horizontal Barbell Bench Press")]);
    const out = coachChanges({ plan, day, week: 1, checkin: { energy: 1, sleep: 1, pain: { area: "Joelho dir.", intensity: 6 } }, last: () => undefined, library: LIBRARY });
    expect(out).toHaveLength(1);
    const c = out[0];
    expect(c.name).toBe("Seated Leg Press");
    if (c.type === "swap") expect(stresses("Joelho dir.", lib(c.to))).toBe(false);
    else expect(c.type).toBe("skip");
    // dor dentro do limite não muda nada
    expect(coachChanges({ plan, day, week: 1, checkin: { energy: 1, sleep: 1, pain: { area: "Joelho dir.", intensity: 3 } }, last: () => undefined, library: LIBRARY })).toEqual([]);
  });

  it("última vez = a sessão mais recente com o exercício", () => {
    const last = lastWorkOf([{ id: "a", startedAt: 1 }, { id: "b", startedAt: 2 }], [
      { sessionId: "a", exercise: "X", setIndex: 0, kg: 50, reps: 10 },
      { sessionId: "b", exercise: "X", setIndex: 1, kg: 55, reps: 8 },
      { sessionId: "b", exercise: "X", setIndex: 0, kg: 55, reps: 9 },
    ]);
    expect(last("X")?.map((s) => s.reps)).toEqual([9, 8]);
    expect(last("Y")).toBeUndefined();
  });

  it("salto real do aparelho vem do histórico (casos do Rafael)", () => {
    expect(loadStep(89, [82, 89], "Máquina")).toEqual({ step: 7, up: 96 }); // pilha de 7 em 7
    expect(loadStep(6.3, [6.25, 6.3, 8.75], "Cabo").up).toBe(8.75); // 6,25 e 6,3 são a mesma carga; 8,75 já foi usada
    expect(loadStep(80, [80, 100], "Máquina")).toEqual({ step: 5, up: 85 }); // 20 kg é troca de anilha, não o salto
    expect(loadStep(120, [100, 105, 115, 120], "Barra").step).toBe(5);
    expect(loadStep(16, [16, 18], "Halter")).toEqual({ step: 2, up: 18 });
  });

  it("salto grande demais para a faixa → mantém a carga e pede uma repetição a mais", () => {
    const { plan, day } = dayWith([ex("One Arm Cable Lateral Raise", { reps: "12–15", rir: "0–2" })]);
    const out = coachChanges({ plan, day, week: 1, checkin: { energy: 1, sleep: 1 }, last: () => Array.from({ length: 3 }, () => ({ kg: 2.5, reps: 15, rir: 0 })), loads: () => [2.5], library: LIBRARY });
    expect(out).toMatchObject([{ type: "rep", kg: 2.5, next: 5, reps: [16, 15, 15] }]);
    expect(oneMore([{ kg: 1, reps: 9 }, { kg: 1, reps: 8 }, { kg: 1, reps: 8 }], 3)).toEqual([9, 9, 8]);
  });

  it("aquecimento não ganha proposta de carga", () => {
    const { plan, day } = dayWith([ex("Seated Leg Press", { block: "warmup" })]);
    expect(coachChanges({ plan, day, week: 1, checkin: { energy: 2, sleep: 2 }, last: () => top(100), library: LIBRARY })).toEqual([]);
  });

  it("semanas sem o exercício → volta abaixo da última carga, também com carga no plano", () => {
    const base = { week: 1, checkin: { energy: 1, sleep: 1 } as const, library: LIBRARY, days: () => 42, loads: () => [100, 105, 115, 120] };
    const dl = (kg: number) => dayWith([ex("Barbell Deadlift", { reps: 5, kg })]);
    const last = () => [{ kg: 120, reps: 5, rir: 0 }];
    expect(coachChanges({ ...base, ...dl(125), last }).map(changeText)).toEqual(["Barbell Deadlift: 125 → 100 kg (42 dias sem fazer)"]);
    expect(coachChanges({ ...base, ...dl(100), last })).toEqual([]); // o plano já pede menos
    expect(coachChanges({ ...base, ...dl(125), last, days: () => 7 })).toEqual([]);
    // 14 dias sem fazer: não desce, mas também não sobe
    expect(coachChanges({ ...base, ...dayWith([ex("Seated Leg Press")]), last: () => top(100), days: () => 14 })).toEqual([]);
  });

  it("a troca por dor nunca oferece exercício vetado e prefere o substituto do plano", () => {
    const pain = { energy: 1, sleep: 1, pain: { area: "Cotovelo dir.", intensity: 6 } } as const;
    const { plan, day } = dayWith([]);
    const knee = coachChanges({ plan, day: { ...day, exercises: [ex("Seated Leg Press")] }, week: 1, checkin: { ...pain, pain: { area: "Joelho dir.", intensity: 8 } }, last: () => undefined, library: LIBRARY });
    const picked = knee[0].type === "swap" ? knee[0].to : null;
    if (picked) {
      const again = coachChanges({ plan, day: { ...day, exercises: [ex("Seated Leg Press")] }, week: 1, checkin: { ...pain, pain: { area: "Joelho dir.", intensity: 8 } }, last: () => undefined, library: LIBRARY, blocked: (n) => n === picked });
      expect(again[0].type === "swap" && again[0].to).not.toBe(picked);
    }
    const sub = coachChanges({ plan, day: { ...day, exercises: [ex("Seated Hammer Curls", { sub: "Leg Abduction (Machine)" })] }, week: 1, checkin: pain, last: () => undefined, library: LIBRARY });
    expect(sub).toMatchObject([{ type: "swap", to: "Leg Abduction (Machine)" }]);
  });

  it("histórico: dias e cargas de cada exercício", () => {
    const h = workHistory([{ id: "a", date: "2026-11-01", startedAt: 1 }, { id: "b", date: "2026-11-14", startedAt: 2 }], [
      { sessionId: "a", exercise: "X", setIndex: 0, kg: 50, reps: 10 },
      { sessionId: "b", exercise: "X", setIndex: 0, kg: 55, reps: 8 },
    ], "2026-12-26");
    expect([h.days("X"), h.loads("X"), h.last("X")?.length, h.days("Y")]).toEqual([42, [50, 55], 1, undefined]);
  });
});

describe("meta por série", () => {
  const { plan, day } = dayWith([ex("Seated Leg Press"), ex("Horizontal Barbell Bench Press", { kg: 70 }), ex("Elbow Plank", { reps: "45 s" }), ex("Triceps Pushdown", { block: "warmup" })]);
  const reps = (...r: number[]) => () => r.map((x) => ({ kg: 100, reps: x, rir: 1 }));
  const base = { plan, day, week: 1, checkin: { energy: 1, sleep: 1 } as const, library: LIBRARY, changes: [] };
  it("uma rep a mais que a última vez, só onde a carga fica igual e a meta é uma faixa de reps", () => {
    expect(setGoals({ ...base, last: reps(8, 8, 8) })).toEqual([{ name: "Seated Leg Press", reps: [9, 8, 8], last: [8, 8, 8] }]);
    expect(setGoals({ ...base, last: reps(10, 10) })).toEqual([]); // topo da faixa: aí é a carga que sobe
    expect(setGoals({ ...base, last: reps(8, 8), changes: [{ id: "cut:0", type: "cut", exOrder: 0, name: "", from: 3, to: 2 }] })[0].reps).toEqual([9, 8]);
    expect(setGoals({ ...base, last: reps(8, 8), changes: [{ id: "kg:0", type: "kg", exOrder: 0, name: "", from: 100, to: 0, kg: 90, why: "back" } as never] })).toEqual([]);
  });
  it("dia abaixo, parado ou muito tempo sem o exercício: sem meta", () => {
    expect(setGoals({ ...base, checkin: { energy: 0, sleep: 1 }, last: reps(8) })).toEqual([]);
    expect(setGoals({ ...base, checkin: { energy: 1, sleep: 1, idle: 5 }, last: reps(8) })).toEqual([]);
    expect(setGoals({ ...base, last: reps(8), days: () => 15 })).toEqual([]);
  });
  it("2 treinos seguidos na falha: repete as reps com reserva e segura a carga que o plano subiria", () => {
    const sessions = [1, 2, 3].map((n) => ({ id: `s${n}`, date: `2026-12-0${n}`, startedAt: n }));
    const set = (sid: string, rir: number, i = 0) => ({ sessionId: sid, exercise: "Seated Leg Press", setIndex: i, kg: 100, reps: 8, rir });
    const h = workHistory(sessions, [set("s1", 2), set("s2", 0), set("s3", 0), set("s3", 1, 1)], "2026-12-05");
    expect(h.fails("Seated Leg Press")).toBe(2);
    expect(workHistory(sessions, [set("s2", 0), set("s3", 1)], "2026-12-05").fails("Seated Leg Press")).toBe(0);
    expect(setGoals({ ...base, ...h })[0]).toMatchObject({ reps: [8, 8, 8], hold: true });
    const heavy = dayWith([ex("Seated Leg Press", { kg: 110 })]);
    expect(coachChanges({ ...base, ...heavy, ...h })).toMatchObject([{ type: "kg", why: "hold", from: 110, kg: 100 }]);
  });
  it("2 treinos na falha sem subida no plano: propõe baixar; ligada só se as reps saíram da faixa", () => {
    const sessions = [1, 2].map((n) => ({ id: `s${n}`, date: `2026-12-0${n}`, startedAt: n }));
    const h = (reps: number, kg = 100, rir: number | null = 0) => workHistory(sessions, sessions.flatMap((s) => [0, 1, 2].map((i) => ({ sessionId: s.id, exercise: "Seated Leg Press", setIndex: i, kg, reps, rir }))), "2026-12-04");
    const kg = (x: ReturnType<typeof h>, d = {}) => coachChanges({ ...base, ...d, ...x }).map((c) => (c.type === "kg" ? [c.from, c.kg, c.why, !!c.unsure] : [c.type]));
    expect(kg(h(6))).toEqual([[100, 90, "fail", false]]); // abaixo de 8–10
    expect(kg(h(8))).toEqual([[100, 90, "fail", true]]);
    expect(kg(h(10))).toEqual([[100, 90, "fail", true]]); // no topo, mas na falha: não sobe
    expect(kg(h(8, 100, null))).toEqual([]); // sem RIR anotado não acusa falha
    expect(kg(h(6), dayWith([ex("Seated Leg Press", { kg: 100 })]))).toEqual([[100, 90, "fail", false]]); // carga escrita no plano
    // ligou: sem meta; deixou desligada: repete as reps com reserva
    const c = coachChanges({ ...base, ...h(8) });
    expect(setGoals({ ...base, ...h(8), changes: c })).toEqual([]);
    expect(setGoals({ ...base, ...h(8) })[0]).toMatchObject({ hold: true });
    // só a 1ª série teve o RIR anotado: 1 de 3 não é treino na falha
    expect(workHistory(sessions, [0, 1, 2].map((i) => ({ sessionId: "s1", exercise: "Seated Leg Press", setIndex: i, kg: 100, reps: 8, rir: i ? null : 0 })), "2026-12-04").fails("Seated Leg Press")).toBe(0);
  });
  it("carga mista não sobe: o salto só vale com todas as séries na mesma carga", () => {
    const sets = (...kgs: number[]) => () => kgs.map((kg) => ({ kg, reps: 10, rir: 2 }));
    expect(coachChanges({ ...base, last: sets(60, 60, 70) })).toEqual([]);
    expect(coachChanges({ ...base, last: sets(70, 70, 70) })).toMatchObject([{ type: "kg", why: "up", from: 70 }]);
  });
});

describe("dor, semana leve e alvo da próxima vez", () => {
  const { plan, day } = dayWith([ex("Seated Leg Press"), ex("Horizontal Barbell Bench Press")]);
  const base = { plan, day, week: 1, library: LIBRARY, last: () => top(100) };
  const ci = { energy: 1, sleep: 1 } as const;
  const kg = (o: ReturnType<typeof coachChanges>) => o.flatMap((c) => (c.type === "kg" ? [[c.name, c.kg, c.why]] : []));

  it("doeu acima do limite ou a região não voltou ao normal: vai mais leve, sem meta", () => {
    const hurt = (n: string) => (n === "Horizontal Barbell Bench Press" ? { area: "Ombro esq.", intensity: 5, date: "2026-12-20" } : undefined);
    expect(kg(coachChanges({ ...base, checkin: ci, hurt }))).toEqual([["Seated Leg Press", 105, "up"], ["Horizontal Barbell Bench Press", 90, "hurt"]]);
    expect(kg(coachChanges({ ...base, checkin: ci, sore: [{ area: "Joelho esq.", days: 2 }], days: () => 3 }))[0]).toEqual(["Seated Leg Press", 90, "hurt"]);
    // já fez mais leve depois daquele dia: segura a carga, sem descer de novo
    expect(kg(coachChanges({ ...base, checkin: ci, sore: [{ area: "Joelho esq.", days: 5 }], days: () => 2 })).map((c) => c[0])).toEqual(["Horizontal Barbell Bench Press"]);
    expect(setGoals({ ...base, last: () => [{ kg: 100, reps: 8 }], checkin: ci, changes: [], sore: [{ area: "Joelho esq.", days: 2 }] }).map((g) => g.name)).toEqual(["Horizontal Barbell Bench Press"]);
  });

  it("semana leve: menos séries e carga menor, também com a carga escrita no plano", () => {
    const out = coachChanges({ ...base, checkin: ci, light: true });
    expect(kg(out)).toEqual([["Seated Leg Press", 90, "light"], ["Horizontal Barbell Bench Press", 90, "light"]]);
    expect(out.filter((c) => c.type === "cut")).toHaveLength(2);
    const w = dayWith([ex("Seated Leg Press", { kg: 110 })]);
    expect(kg(coachChanges({ ...base, ...w, checkin: ci, light: true }))).toEqual([["Seated Leg Press", 90, "light"]]);
  });

  it("histórico: a dor volta pelo exercício, e a manhã seguinte vale 7 dias", () => {
    const s = [{ id: "a", date: "2026-12-18", startedAt: 1, pains: [{ area: "Ombro esq.", intensity: 4, exercise: "X" }], painAfter: "same" }, { id: "b", date: "2026-12-20", startedAt: 2 }];
    const x = { exercise: "X", setIndex: 0, kg: 10, reps: 8 };
    const h = workHistory(s, [{ ...x, sessionId: "a" }], "2026-12-23");
    expect(h.hurt("X")).toEqual({ area: "Ombro esq.", intensity: 4, date: "2026-12-18" });
    expect(h.sore).toEqual([{ area: "Ombro esq.", days: 5 }]);
    expect(workHistory(s, [{ ...x, sessionId: "a" }, { ...x, sessionId: "b" }], "2026-12-23").hurt("X")).toBeUndefined();
    expect(workHistory(s, [], "2026-12-28").sore).toEqual([]);
  });

  it("alvo da próxima vez: carga nova quando bateu a faixa, uma rep a mais quando não", () => {
    const last = (n: string) => (n === "Seated Leg Press" ? top(100) : [{ kg: 70, reps: 8 }, { kg: 70, reps: 8 }, { kg: 70, reps: 8 }]);
    expect(nextTargets({ ...base, last }).map((t) => [t.kg, t.reps])).toEqual([[105, ["8–10", "8–10", "8–10"]], [70, [9, 8, 8]]]);
  });
});

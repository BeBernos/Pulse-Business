import { describe, expect, it } from "vitest";
import seedJson from "../data/seed-plan.json";
import { addDays, currentPlan, dayStatus, mondayOf, scheduledDay, scheduledKey } from "./calendar";
import { LIBRARY } from "./library";
import { parsePlan, type Plan } from "./plan";
import { prescribe } from "./prescription";
import { agendaDay, clashes, dayOn, pickShortWeek, queueOrder, stalledPriorities, trainingDaysLeft, upcomingDays, type QueueInput } from "./queue";

const r = parsePlan(JSON.stringify(seedJson));
if (!r.ok) throw new Error(r.errors.join("\n"));
const plan = r.plan; // A seg, B ter, C qui, D sex, E sáb; começa em 27/07, 13 semanas
const lib = new Map(LIBRARY.map((e) => [e.name, e.muscles]));
const musclesOf = (n: string) => lib.get(n);
const mon = "2026-08-10";
const did = (...x: string[]) => x.map((s) => ({ dayKey: s[0], date: s.slice(1) }));
const keys = (l: { day: { key: string } }[]) => l.map((x) => x.day.key).join("");
const week1 = did("A2026-08-03", "B2026-08-04", "C2026-08-06", "D2026-08-07", "E2026-08-08");

describe("fila de treinos", () => {
  it("seguindo o plano à risca, é igual à agenda (com e sem treino feito hoje)", () => {
    const done: { date: string; dayKey: string }[] = [];
    for (let d = plan.block.startDate; d < "2026-10-20"; d = addDays(d, 1)) {
      const q = { done, musclesOf };
      const want = scheduledDay(plan, d)?.key;
      expect(dayOn(plan, d, d, q)?.key).toBe(want);
      if (want) done.push({ date: d, dayKey: want });
      expect(upcomingDays(plan, d, { done, musclesOf }, 14).map((x) => x.day.key)).toEqual(Array.from({ length: 13 }, (_, i) => (addDays(d, i + 1) <= "2026-10-25" ? scheduledDay(plan, addDays(d, i + 1))?.key : undefined)).filter(Boolean));
    }
  });
  it("o sábado caiu: o E vem na segunda e os outros andam uma casa", () => {
    const q = { done: week1.slice(0, 4), musclesOf };
    expect(upcomingDays(plan, mon, q, 7).map((x) => [x.date, x.day.key])).toEqual([["2026-08-10", "E"], ["2026-08-11", "A"], ["2026-08-13", "B"], ["2026-08-14", "C"], ["2026-08-15", "D"]]);
    // o dia perdido mostra o que ficou por fazer nele
    expect(dayOn(plan, "2026-08-08", mon, q)?.key).toBe("E");
  });
  it("pular hoje não gasta o treino: ele vai para o próximo dia de treino", () => {
    expect(upcomingDays(plan, mon, { done: week1, skipped: new Set([mon]), musclesOf }, 3)).toMatchObject([{ date: "2026-08-11", day: { key: "A" } }]);
  });
  it("treinou fora de ordem ou em dia de descanso: segue o que falta", () => {
    expect(keys(upcomingDays(plan, "2026-08-11", { done: [...week1, ...did("B2026-08-10")], musclesOf }, 5))).toBe("ACDE");
    expect(keys(upcomingDays(plan, "2026-08-13", { done: [...week1, ...did("A2026-08-10", "B2026-08-11", "C2026-08-12")], musclesOf }, 3))).toBe("DEA");
  });
  it("não repete no dia seguinte os músculos de ontem", () => {
    const [c, e] = ["C", "E"].map((k) => plan.days.find((d) => d.key === k)!);
    expect(clashes(c, e, musclesOf)).toBe(true);
    expect(clashes(plan.days[0], plan.days[1], musclesOf)).toBe(false);
    // E é o mais atrasado, mas C foi ontem: D passa na frente e o E vem depois
    const done = did("A2026-08-03", "B2026-08-04", "D2026-08-07", "A2026-08-10", "B2026-08-11", "C2026-08-13");
    expect(keys(upcomingDays(plan, "2026-08-14", { done, musclesOf }, 2))).toBe("DE");
    // sem saber os músculos, vale só a ordem
    expect(keys(upcomingDays(plan, "2026-08-14", { done }, 2))).toBe("ED");
  });
  it("treino livre, de outro bloco ou de letra que saiu do plano não mexe na fila", () => {
    const done = [{ date: "2026-05-04", dayKey: "E" }, ...week1.slice(0, 1), { date: "2026-08-04", dayKey: "B", freestyle: true }, { date: "2026-08-05", dayKey: "Z" }];
    expect(queueOrder(plan, "2026-08-06", { done, musclesOf }).map((d) => d.key).join("")).toBe("BCDEA");
  });
  it("treino que aparece duas vezes na semana volta duas vezes", () => {
    const p = { ...plan, schedule: { ...plan.schedule, mon: "A", tue: "B", thu: "A", fri: "C", sat: null } } as Plan;
    expect(keys(upcomingDays(p, mon, { done: [] }, 21))).toBe("ABAC".repeat(3).slice(0, 12));
  });
  it("rodízio (letras por ciclo) também usa a fila", () => {
    const p = { ...plan, rotation: { pattern: ["A", "B", "C", null], start: mon } } as Plan;
    expect(upcomingDays(p, mon, { done: [] }, 8).map((x) => x.day.key + x.date.slice(8)).join(" ")).toBe("A10 B11 C12 A14 B15 C16");
    expect(upcomingDays(p, addDays(mon, 1), { done: [] }, 3).map((x) => x.day.key).join("")).toBe("AB"); // perdeu a segunda
  });
  it("com faltas ao acaso, ninguém some da fila nem repete o mesmo treino antes dos outros", () => {
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let run = 0; run < 40; run++) {
      const done: { date: string; dayKey: string }[] = [];
      for (let d = plan.block.startDate; d < "2026-10-20"; d = addDays(d, 1)) {
        const day = dayOn(plan, d, d, { done, musclesOf });
        expect(!!day).toBe(!!scheduledKey(plan, d));
        if (day && rnd() < 0.6) done.push({ date: d, dayKey: day.key });
      }
      for (let i = 0; i + 7 <= done.length; i++) expect(new Set(done.slice(i, i + 7).map((x) => x.dayKey)).size).toBe(5);
    }
  });
});

describe("semana curta", () => {
  const q: QueueInput = { done: week1, musclesOf };
  it("escolhe n treinos, sem repetir a semana já feita, na ordem da fila", () => {
    expect(trainingDaysLeft(plan, mon, q)).toBe(5);
    expect(trainingDaysLeft(plan, "2026-08-14", { ...q, done: [...week1, ...did("D2026-08-14")] })).toBe(1);
    for (const n of [1, 2, 3, 4]) expect(pickShortWeek(plan, mon, n, q)).toHaveLength(n);
    const two = pickShortWeek(plan, mon, 2, q);
    expect(two.some((d) => ["C", "E"].includes(d.key)) && two.some((d) => !["C", "E"].includes(d.key))).toBe(true); // pernas e tronco
    expect(pickShortWeek(plan, "2026-08-13", 1, { ...q, done: [...week1, ...did("A2026-08-10")] }).map((d) => d.key)).not.toContain("A");
  });
  it("o treino parado há 12+ dias entra sempre", () => {
    const done = [...week1.slice(0, 4), ...did("A2026-08-10", "B2026-08-11", "C2026-08-13", "D2026-08-14")]; // sem E desde o começo
    expect(pickShortWeek(plan, "2026-08-17", 1, { done, musclesOf }).map((d) => d.key)).toEqual(["E"]);
  });
  it("aprovada: só esses treinos até domingo, depois a fila abre com o que ficou de fora, e nada vira falta", () => {
    // (E antes do D: A e D repetem peito e ombro em dias seguidos)
    const short = [{ from: mon, until: addDays(mondayOf(mon), 6), keys: ["B", "C"] }];
    expect(upcomingDays(plan, mon, { ...q, short }, 14).map((x) => x.day.key + x.date.slice(8)).join(" ")).toBe("B10 C11 A17 E18 D20 B21 C22");
    const done = [...week1, ...did("B2026-08-11", "C2026-08-14")];
    expect(upcomingDays(plan, "2026-08-15", { done, short, musclesOf }, 2)).toEqual([]);
    const trained = new Set(done.map((d) => d.date));
    expect(dayStatus(plan, "2026-08-13", "2026-08-15", trained, new Set(), short)).toBe("rest");
    expect(dayStatus(plan, "2026-08-13", "2026-08-15", trained, new Set())).toBe("missed");
  });
});

describe("prioridade parada", () => {
  const sessions = week1.map((d, i) => ({ ...d, id: String(i) }));
  const sets = sessions.flatMap((s) => plan.days.find((d) => d.key === s.dayKey)!.exercises.map((e) => ({ sessionId: s.id, exercise: e.name })));
  const later = "2026-08-20";
  const upper = [...sessions, { id: "z", dayKey: "A", date: "2026-08-18" }];
  const p = { ...plan, days: plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, priority: d.key === "E" && e.main })) })) } as Plan;
  it("avisa quando passa de 10 dias e diz qual treino resolve; quem parou tudo não recebe", () => {
    expect(stalledPriorities(p, "2026-08-14", { done: sessions, musclesOf }, sessions, sets)).toBeNull();
    const s = stalledPriorities(p, later, { done: upper, musclesOf }, upper, sets)!;
    expect(s.days).toBeGreaterThanOrEqual(10);
    expect(s.muscles.every((m) => s.day.exercises.some((e) => musclesOf(e.name)?.primary.includes(m)))).toBe(true);
    expect(stalledPriorities(p, later, { done: sessions, musclesOf }, sessions, sets)).toBeNull();
    expect(stalledPriorities({ ...p, days: plan.days.map((d) => ({ ...d, exercises: d.exercises.map((e) => ({ ...e, priority: false })) })) } as Plan, later, { done: upper, musclesOf }, upper, sets)).toBeNull();
  });
});

describe("virada do bloco", () => {
  const next: Plan = { ...plan, block: { ...plan.block, id: "novo", startDate: "2026-11-02" } };
  const both = [{ id: "velho", plan }, { id: "novo", plan: next }];
  it("depois da última semana a agenda para; uma semana leve aceita a faz andar até o dia combinado", () => {
    const q = { done: [], musclesOf };
    expect(upcomingDays(plan, "2026-10-24", q).map((x) => x.date)).toEqual(["2026-10-24"]); // bloco acaba em 25/10
    expect(upcomingDays(plan, "2026-10-26", q)).toEqual([]);
    expect(agendaDay(plan, "2026-10-26", q)).toBeNull();
    const light = { ...q, light: "2026-10-30" };
    expect(upcomingDays(plan, "2026-10-26", light).map((x) => x.date)).toEqual(["2026-10-26", "2026-10-27", "2026-10-29", "2026-10-30"]);
    expect(dayOn(plan, "2026-10-26", "2026-10-28", light)).toBeNull(); // fora do bloco, dia passado não vira falta
  });
  it("plano que ainda não começou não entra na agenda antes do dia", () => {
    expect(upcomingDays(next, "2026-10-28", { done: [] })[0].date).toBe("2026-11-02");
  });
  it("depois do bloco, nunca as cargas do pico: as da última semana leve, com metade das séries", () => {
    const dl = plan.days.flatMap((d) => d.exercises).find((e) => e.byWeek)!;
    expect(prescribe(plan, dl, 14).sets).toEqual(prescribe(plan, dl, 7).sets);
    const ex = plan.days[0].exercises.find((e) => !e.byWeek && !e.cardio && e.sets >= 3)!;
    expect(prescribe(plan, ex, 14)).toMatchObject({ deload: true });
    expect(prescribe(plan, ex, 14).sets).toHaveLength(Math.ceil(ex.sets * plan.deload.setsFactor));
    // sem semana leve no bloco: as cargas da semana 1
    expect(prescribe({ ...plan, block: { ...plan.block, deloadWeeks: [] } }, dl, 14).sets.map((s) => s.kg)).toEqual(prescribe(plan, dl, 1).sets.map((s) => s.kg));
  });
  it("o próximo bloco, importado antes da hora, espera o dia dele", () => {
    expect(currentPlan(both, "novo", "2026-10-20")?.id).toBe("velho");
    expect(currentPlan(both, "novo", "2026-10-28")?.id).toBe("novo"); // o velho acabou, o novo ainda não começou
    expect(currentPlan(both, "novo", "2026-11-02")?.id).toBe("novo");
    expect(currentPlan(both, "velho", "2026-11-02")?.id).toBe("velho"); // escolha dela
    expect(currentPlan(both, null, "2026-11-02")).toBeUndefined();
  });
});

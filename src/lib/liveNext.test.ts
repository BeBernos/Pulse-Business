import { describe, expect, it } from "vitest";
import { doneSet, fillSet, fillWithLast, focusOf, nextAfter, nextSetOf, type LEx, type LSet } from "./liveNext";

const set = (id: string, exOrder: number, setIndex: number, done = false, extra: Partial<LSet> = {}): LSet => ({ id, exOrder, setIndex, kind: "work", done, kg: null, reps: null, targetKg: null, targetReps: 10, ...extra });
const ex = (name: string, restSec = 90, superset?: string): LEx => ({ name, restSec, superset });

describe("o que vem depois da série (notificação)", () => {
  const exercises = [ex("Lat Pulldown", 150), ex("A1 Lateral", 0, "S1"), ex("A2 Rear Delt", 75, "S1"), ex("Curl", 75)];
  const sets = [set("a1", 0, 0, true), set("a2", 0, 1), set("b1", 1, 0), set("b2", 1, 1), set("c1", 2, 0), set("c2", 2, 1), set("d1", 3, 0)];

  it("série no meio do exercício: descansa e fica nele", () => {
    expect(nextAfter(exercises, sets, 0, "a2")).toEqual({ next: 1, rest: 150 }); // última do exercício → próximo
    expect(nextAfter(exercises, [...sets, set("a3", 0, 2)], 0, "a2")).toEqual({ next: 0, rest: 150 });
  });
  it("superset: A1 → A2 sem descanso; A2 → volta ao A1 com descanso", () => {
    expect(nextAfter(exercises, sets, 1, "b1")).toEqual({ next: 2, rest: 0 });
    expect(nextAfter(exercises, sets, 2, "c1")).toEqual({ next: 1, rest: 75 });
  });
  it("exercício da vez e próxima série", () => {
    expect(focusOf(exercises, sets)).toBe(0);
    expect(focusOf(exercises, sets, 2)).toBe(2);
    expect(nextSetOf(sets, 0)).toMatchObject({ n: 2, total: 2, done: 1, set: { id: "a2" } });
  });
  it("carga: digitada, meta ou a da série anterior; reps e RIR repetem a série anterior", () => {
    const s = [set("x1", 0, 0, true, { kg: 80, reps: 8, rir: 2 }), set("x2", 0, 1)];
    expect(fillSet(s, s[1])).toEqual({ kg: 80, reps: 8, rir: 2 });
    expect(fillSet([{ ...s[0], rir: 0 }, s[1]], s[1]).rir).toBeNull(); // foi até a falha: pergunta de novo
    expect(fillSet(s, { ...s[1], targetKg: 85, reps: 6, rir: 1 })).toEqual({ kg: 85, reps: 6, rir: 1 });
    expect(fillSet(s, { ...s[0], done: false, kg: null, reps: null, rir: null }, 77.5)).toEqual({ kg: 77.5, reps: 10, rir: null }); // 1ª série: treino anterior e meta
    const r = [set("z1", 0, 0, false, { targetReps: "8–10" })];
    expect(fillSet(r, r[0], 89, 10)).toEqual({ kg: 89, reps: 10, rir: null }); // faixa: reps do treino anterior
    expect(fillSet(r, { ...r[0], targetReps: 8 }, 89, 10).reps).toBe(8); // meta exata vale mais
    const t = [set("y1", 0, 0, false, { targetReps: "45 s" })];
    expect(fillSet(t, t[0])).toEqual({ kg: null, reps: 45, rir: null });
    expect(fillSet(s, { ...s[1], kind: "warmup" })).toEqual({ kg: null, reps: 10, rir: null }); // aquecimento não herda do trabalho
  });
  it("sequência de toques: superset alterna e o fim para", () => {
    let cur = sets;
    let at: number | null = null;
    const taps: [string, number][] = [];
    for (;;) {
      const i = focusOf(exercises, cur, at);
      const ns = i >= 0 ? nextSetOf(cur, i) : null;
      if (!ns) break;
      const r = nextAfter(exercises, cur, i, ns.set.id);
      taps.push([ns.set.id, r.rest]);
      cur = cur.map((x) => (x.id === ns.set.id ? { ...x, done: true } : x));
      at = r.next >= 0 ? r.next : null;
    }
    expect(taps).toEqual([["a2", 150], ["b1", 0], ["c1", 75], ["b2", 0], ["c2", 75], ["d1", 0]]); // acabou: sem descanso à toa
  });
});

describe("carga da última vez (bug de 18/12)", () => {
  const last = [{ kg: 40, reps: 12 }, { kg: 40, reps: 12 }, { kg: 40, reps: 12 }, { kg: 30, reps: 12 }];
  const today = [set("s1", 0, 0, false, { targetReps: "10–12" }), set("s2", 0, 1, false, { targetReps: "10–12" }), set("s3", 0, 2, false, { targetReps: "10–12" }), set("s4", 0, 3, false, { targetReps: "10–12" })];
  it("a série N herda a série N, mesmo com a cópia relida do banco (outro objeto)", () => {
    expect(fillWithLast(today, { ...today[0] }, last)).toMatchObject({ kg: 40, reps: 12 });
    expect(fillWithLast(today, { ...today[3] }, last).kg).toBe(30); // nada feito hoje: a 4ª de lá
  });
  it("feita a 1ª hoje, a carga dela segue (pedido de 03/12); mais séries que da última vez: a última de lá", () => {
    const done = [{ ...today[0], done: true, kg: 40, reps: 11 }, ...today.slice(1)];
    expect(fillWithLast(done, { ...done[3] }, last)).toMatchObject({ kg: 40, reps: 11 });
    expect(fillWithLast([...today, set("s5", 0, 4)], set("s5", 0, 4), last.slice(0, 2)).kg).toBe(40);
  });
});

describe("meta por série (v1.38.0)", () => {
  const today = [0, 1, 2].map((i) => set(`t${i}`, 0, i, false, { targetReps: "12–15" }));
  const last = [15, 14, 13].map((reps) => ({ kg: 140, reps }));
  it("cada série vem com a própria meta, não com as reps da anterior", () => {
    let s = today;
    for (const i of [0, 1, 2]) s = s.map((x) => (x.id === `t${i}` ? { ...x, ...doneSet(s, x, last, [15, 14, 14]) } : x));
    expect(s.map((x) => x.reps)).toEqual([15, 14, 14]);
  });
  it("sem meta, vale a mesma série da última vez; e nunca mais que a série que acabou de sair", () => {
    const after = (reps: number) => [{ ...today[0], done: true, kg: 140, reps }, ...today.slice(1)];
    expect(fillWithLast(after(15), today[2], last).reps).toBe(13);
    expect(fillWithLast(after(11), today[1], last, [15, 14, 14]).reps).toBe(11);
  });
});

describe("concluir a série", () => {
  it("marca `auto` só quando nada foi digitado nem tocado", () => {
    const s: LSet = { id: "a", exOrder: 0, setIndex: 0, kind: "work", done: false, kg: null, reps: null, rir: null };
    const prev = [{ kg: 50, reps: 8 }];
    expect(doneSet([s], s, prev)).toMatchObject({ done: true, kg: 50, reps: 8, auto: true });
    expect(doneSet([s], { ...s, reps: 9, auto: false }, prev).auto).toBeUndefined();
  });
});

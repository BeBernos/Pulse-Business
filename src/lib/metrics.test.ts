import { expect, it } from "vitest";
import { trainedMs } from "./metrics";

const min = 60_000;
const at = (...m: number[]) => m.map((x) => ({ done: true, completedAt: x * min }));
const s = (end: number) => ({ startedAt: 0, endedAt: end * min, estimatedMin: 90 });

it("tempo de treino: ignora pausa longa e treino lançado de uma vez", () => {
  const normal = Array.from({ length: 20 }, (_, i) => (i + 1) * 4);
  expect(trainedMs(s(80), at(...normal))).toBe(80 * min);
  // 59 min parado no meio (21/12): a pausa conta 20
  expect(trainedMs(s(139), at(...normal.slice(0, 10), ...normal.slice(10).map((x) => x + 59)))).toBe((139 - 63 + 20) * min);
  // esqueceu aberto por 3 h depois da última série
  expect(trainedMs(s(260), at(...normal))).toBe(100 * min);
  // relançado em 2 min (18/12)
  expect(trainedMs(s(2), at(...normal.map((x) => x / 40)))).toBeNull();
  // cardio de 30 min não é pausa
  expect(trainedMs(s(112), [...at(...normal), { done: true, completedAt: 112 * min, cardio: { min: 30 } }])).toBe(112 * min);
  // registro de outro dia: as horas das séries são de quando a pessoa lançou, vale a duração dada
  expect(trainedMs(s(75), at(5000, 5001, 5002, 5003, 5004, 5005))).toBe(75 * min);
  expect(trainedMs({ startedAt: 0 }, [])).toBeNull();
});

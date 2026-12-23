import { supersetGroups, timedSeconds } from "./prescription";

/** O mínimo de uma série e de um exercício da sessão para decidir "o que vem agora" (igual ao `toggleSet` do treino). */
export interface LSet { id: string; exOrder: number; setIndex: number; kind: string; done: boolean; mode?: string; kg: number | null; reps: number | null; rir?: number | null; targetKg?: number | null; targetReps?: number | string | null; auto?: boolean }
export interface LEx { name: string; skipped?: boolean; restSec: number; superset?: string }

const pendingWork = (sets: readonly LSet[], i: number, except?: string) => sets.some((x) => x.exOrder === i && x.id !== except && !x.done && (x.kind === "work" || !!x.mode));

/** Exercício da vez: o que a tela do treino mostrava (se ainda tem série) ou o primeiro com série por fazer. */
export function focusOf(exercises: readonly LEx[], sets: readonly LSet[], preferred?: number | null): number {
  if (preferred != null && exercises[preferred] && !exercises[preferred].skipped && pendingWork(sets, preferred)) return preferred;
  return exercises.findIndex((e, i) => !e.skipped && pendingWork(sets, i));
}

/** Próxima série por fazer de um exercício, com a posição entre as séries de trabalho ("2 de 3"). */
export function nextSetOf(sets: readonly LSet[], exOrder: number): { set: LSet; n: number; total: number; done: number } | null {
  const list = sets.filter((x) => x.exOrder === exOrder).sort((a, b) => a.setIndex - b.setIndex);
  const work = list.filter((x) => x.kind === "work");
  const set = list.find((x) => !x.done);
  if (!set) return null;
  return { set, n: set.kind === "work" ? work.indexOf(set) + 1 : 0, total: work.length, done: work.filter((x) => x.done).length };
}

/**
 * Carga, reps e RIR de uma série ainda não feita (o que a tela mostra e o "Concluir" grava): o digitado; senão
 * kg = meta do plano, a série anterior ou `carryKg` (treino anterior); reps e RIR = os da série anterior deste treino
 * (pedido do Rafael, 03/12), senão a meta de reps, senão `carryReps` (a mesma série no treino anterior).
 */
export function fillSet(sets: readonly LSet[], s: LSet, carryKg?: number | null, carryReps?: number | null): { kg: number | null; reps: number | null; rir: number | null } {
  const before = sets.filter((x) => x.exOrder === s.exOrder && x.kind === s.kind && x.done && x.setIndex < s.setIndex).sort((a, b) => b.setIndex - a.setIndex)[0];
  const kg = s.kg ?? s.targetKg ?? before?.kg ?? carryKg ?? null;
  // meta em faixa ("8–10") não vira número: aí valem as reps da mesma série no treino anterior (`carryReps`)
  const reps = s.reps ?? before?.reps ?? (typeof s.targetReps === "number" ? s.targetReps : timedSeconds(s.targetReps ?? "") ?? carryReps ?? null);
  const rir = s.rir ?? (s.kind === "work" && !s.mode ? before?.rir ?? null : null);
  return { kg, reps, rir };
}

/**
 * `fillSet` com o último treino deste exercício (`prev`, séries de trabalho em ordem): a série N de hoje herda a série N
 * de lá (passou do número de lá, a última). Acha a série pelo id: a cópia lida de novo do banco não é o mesmo objeto
 * (era o bug de 18/12: 40, 40, 30 da última vez mostrava 40 e gravava 30).
 */
export function fillWithLast(sets: readonly LSet[], s: LSet, prev: readonly { kg: number | null; reps: number | null }[]): { kg: number | null; reps: number | null; rir: number | null } {
  const mine = sets.filter((x) => x.exOrder === s.exOrder).sort((a, b) => a.setIndex - b.setIndex);
  const idx = s.kind === "work" ? mine.filter((x) => x.kind === "work").findIndex((x) => x.id === s.id) : -1;
  const last = idx >= 0 ? prev[idx] ?? prev.at(-1) : undefined;
  const typed = mine.filter((x) => x.kind === s.kind && x.setIndex < s.setIndex && x.kg != null).at(-1);
  return fillSet(mine, s, typed ? typed.kg : last?.kg ?? null, last?.reps);
}

/** O que gravar ao concluir uma série. `auto` = nada foi digitado nem tocado nela (tocar grava `auto: false`): os números vieram prontos. */
export const doneSet = (sets: readonly LSet[], s: LSet, prev: Parameters<typeof fillWithLast>[2]) =>
  ({ done: true, completedAt: Date.now(), ...fillWithLast(sets, s, prev), auto: (!s.mode && s.kind === "work" && s.auto !== false) || undefined });

/** Próximo exercício com série por fazer depois de `from` (dá a volta); -1 = acabou. `except` = a série que está sendo concluída. */
export function pendingAfter(exercises: readonly LEx[], sets: readonly LSet[], from: number, except?: string): number {
  const idx = exercises.map((_, i) => i);
  return [...idx.slice(from + 1), ...idx.slice(0, from)].find((i) => !exercises[i].skipped && pendingWork(sets, i, except)) ?? -1;
}

/**
 * Depois de concluir a série `setId` do exercício `exOrder`: qual exercício vem e quanto descansar.
 * Superset: vai para o próximo da rodada sem descanso; fechou a rodada, descansa e volta ao primeiro.
 */
export function nextAfter(exercises: readonly LEx[], sets: readonly LSet[], exOrder: number, setId: string): { next: number; rest: number } {
  const ex = exercises[exOrder];
  const s = sets.find((x) => x.id === setId);
  const g = supersetGroups(exercises)[exOrder];
  if (g && s?.kind === "work") {
    const pos = g.members.indexOf(exOrder);
    const next = [...g.members.slice(pos + 1), ...g.members.slice(0, pos + 1)].find((i) => !exercises[i].skipped && sets.some((x) => x.exOrder === i && x.kind === "work" && !x.done && x.id !== setId));
    if (next !== undefined) return { next, rest: next > exOrder ? 0 : ex.restSec };
  }
  const remaining = sets.filter((x) => x.exOrder === exOrder && !x.done && x.id !== setId && (x.kind === "work" || s?.kind !== "work"));
  if (remaining.length) return { next: exOrder, rest: s?.kind === "warmup" ? 60 : ex.restSec };
  return { next: pendingAfter(exercises, sets, exOrder, setId), rest: ex.restSec };
}

/**
 * As próximas séries em sequência, como se cada "Série feita" fosse tocada (app Android: a notificação avança sozinha
 * com a tela apagada). Cada passo traz o descanso, o exercício seguinte e as séries depois do toque.
 */
export function liveSteps<S extends LSet>(exercises: readonly LEx[], sets: readonly S[], preferred?: number | null, max = 40): { exOrder: number; setId: string; rest: number; next: number; sets: S[] }[] {
  const out: { exOrder: number; setId: string; rest: number; next: number; sets: S[] }[] = [];
  let cur = [...sets];
  let p = preferred ?? null;
  while (out.length < max) {
    const i = focusOf(exercises, cur, p);
    const ns = i >= 0 ? nextSetOf(cur, i) : null;
    if (!ns) break;
    const r = nextAfter(exercises, cur, i, ns.set.id);
    cur = cur.map((x) => (x.id === ns.set.id ? { ...x, done: true } : x));
    p = r.next >= 0 ? r.next : null;
    out.push({ exOrder: i, setId: ns.set.id, rest: r.rest, next: r.next, sets: cur });
  }
  return out;
}

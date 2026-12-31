import { MUSCLES, SECONDARY_WEIGHT, type MuscleId, type MuscleMap } from "./muscles";

type Entry = { muscles?: MuscleMap; sets: number };

/** Séries por músculo (principal = 1, secundário = ½). */
export function muscleSets(entries: readonly Entry[]): Map<MuscleId, number> {
  const v = new Map<MuscleId, number>();
  for (const e of entries) {
    if (!e.muscles || e.sets <= 0) continue;
    for (const m of e.muscles.primary) v.set(m, (v.get(m) ?? 0) + e.sets);
    for (const m of e.muscles.secondary) v.set(m, (v.get(m) ?? 0) + e.sets * SECONDARY_WEIGHT);
  }
  return v;
}

/** Mapa de calor 0–1 por músculo, normalizado pelo mais trabalhado. */
export function muscleHeat(entries: readonly Entry[]): Map<MuscleId, number> {
  const v = muscleSets(entries);
  const max = Math.max(0, ...v.values());
  return max ? new Map([...v].map(([k, x]) => [k, x / max])) : v;
}

export interface MuscleSplit { primary: MuscleId[]; support: MuscleId[] }

/** O que o treino vai ativar: principal em algum exercício × só de apoio, do mais ao menos trabalhado. */
export function muscleSplit(entries: readonly Entry[]): MuscleSplit {
  const main = new Set(entries.flatMap((e) => (e.sets > 0 ? e.muscles?.primary ?? [] : [])));
  const all = [...muscleSets(entries)].sort((a, b) => b[1] - a[1]).map(([m]) => m);
  return { primary: all.filter((m) => main.has(m)), support: all.filter((m) => !main.has(m)) };
}

/** Principal aceso por inteiro, apoio fraco (para o boneco). */
export function splitHeat({ primary, support }: MuscleSplit): Map<MuscleId, number> {
  return new Map([...support.map((m) => [m, 0.16] as const), ...primary.map((m) => [m, 1] as const)]);
}

/** Intensidade 0–1 → brilho no boneco: o músculo menos trabalhado ainda se vê. */
export const litLevel = (h: number) => 0.24 + 0.76 * h;

/** Os `n` músculos mais trabalhados (rótulos em português; traduzir ao mostrar). */
export function topMuscles(heat: ReadonlyMap<MuscleId, number>, n = 4): string[] {
  return [...heat].sort((a, b) => b[1] - a[1]).slice(0, n).map(([m]) => MUSCLES[m].label);
}

/** Séries de trabalho feitas por exercício → entradas para `muscleHeat`. */
export function doneSetsByExercise(sets: readonly { exercise: string; done: boolean; kind: string; mode?: string }[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const s of sets) if (s.done && s.kind === "work" && !s.mode) out.set(s.exercise, (out.get(s.exercise) ?? 0) + 1);
  return out;
}

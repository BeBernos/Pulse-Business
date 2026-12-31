/** Relatório do treino para colar no Claude (sempre em português). */
import { isoDay } from "./lib/calendar";
import { compositionSeries } from "./lib/body";
import { fmtReps } from "./lib/analytics";
import { checkinText } from "./lib/insights";
import { changeText, goalText } from "./lib/coach";
import { avgRestSec, trainedMs } from "./lib/metrics";
import { timedSeconds } from "./lib/prescription";
import { type Session, type SetEntry, type MeasureType, db, getSettings } from "./db";

export const LOG_FORMAT = "app-treino/log@1";

const minutesFor = (s: Session, sets: SetEntry[]) => { const ms = trainedMs(s, sets); return ms ? Math.round(ms / 60_000) : undefined; };

/** Resumo compacto das sessões no período, para colar no chat do Claude. */
export async function exportLog(from: string, to: string = isoDay()): Promise<string> {
  const sessions = (await db.sessions.where("date").between(from, to, true, true).toArray())
    .filter((s) => s.status === "done")
    .sort((a, b) => a.startedAt - b.startedAt);
  const out = [];
  for (const s of sessions) {
    const sets = await db.sets.where({ sessionId: s.id }).toArray();
    out.push({
      date: s.date,
      week: s.week,
      day: `${s.dayKey} — ${s.dayName}`,
      deload: s.deload || undefined,
      durationMin: minutesFor(s, sets),
      estimatedMin: s.estimatedMin,
      avgRestSec: avgRestSec(sets.filter((x) => !x.mode)) ?? undefined,
      checkin: s.checkin ? checkinText(s.checkin) : undefined,
      coach: s.checkin?.changes?.length ? s.checkin.changes.map(changeText) : undefined,
      goals: s.checkin?.goals?.map(goalText),
      fatigue: s.fatigue,
      pains: s.pains?.length ? s.pains : undefined,
      painNextMorning: s.painAfter,
      notes: s.notes || undefined,
      exercises: s.exercises.map((e, i) => {
        const done = sets.filter((x) => x.exOrder === i && x.done).sort((a, b) => a.setIndex - b.setIndex);
        const base = {
          name: e.name,
          block: e.block && e.block !== "main" ? e.block : undefined,
          planned: e.plannedName !== e.name ? e.plannedName : undefined,
          skipped: e.skipped || !done.length || undefined,
          priority: ((e.skipped || !done.length) && e.priority) || undefined,
        };
        if (e.kind === "cardio") return { ...base, cardio: done[0]?.cardio };
        const timed = e.kind === "mobility" && done.some((x) => timedSeconds(x.targetReps) != null);
        return {
          ...base,
          confirmedOnly: done.filter((x) => x.auto).length || undefined,
          sets: done
            .filter((x) => x.kind === "work")
            .map((x) => (timed ? `${x.reps ?? "?"} s` : `${x.kg ?? "PC"}×${fmtReps(x)}${x.rir != null ? ` @${x.rir}RIR` : ""}`)),
        };
      }),
    });
  }
  const measures = (await db.measures.where("date").between(from, to, true, true).sortBy("date")).map((m) => ({
    date: m.date,
    [m.type]: m.value,
    ...(m.note ? { note: m.note } : {}),
  }));
  const skips = await db.skips.where("date").between(from, to, true, true).toArray();
  // composição (massa magra/gordura/FFMI) nas datas com medida; usa também as medidas até 30 dias antes do período
  const settings = await getSettings();
  const upTo = (await db.measures.where("date").belowOrEqual(to).sortBy("date"));
  const ofType = (t: MeasureType) => upTo.filter((m) => m.type === t);
  const composition = compositionSeries(ofType("peso"), settings.heightCm, { bodyFat: ofType("gordura"), waist: ofType("cintura"), neck: ofType("pescoco"), hip: ofType("quadril") }, settings.sex ?? "m")
    .filter((c) => c.date >= from)
    .map((c) => ({ date: c.date, weight: c.weight, bodyFat: c.bodyFat, method: c.source, leanKg: c.lean, fatKg: c.fat, ffmi: c.ffmi }));
  return JSON.stringify(
    { format: LOG_FORMAT, from, to, sessions: out, measures: measures.length ? measures : undefined, composition: composition.length ? composition : undefined, notTrained: skips.length ? skips.map((s) => ({ date: s.date, day: s.dayKey, reason: s.reason })) : undefined },
    null,
    1,
  );
}

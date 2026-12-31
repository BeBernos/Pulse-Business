/** Treinos: começar, mudar na hora, finalizar, apagar e ler o que já foi feito. */
import { isDeload, isoDay, parseDay } from "./lib/calendar";
import { loadHistory, strengthSets, type LoadHistory } from "./lib/analytics";
import { guessMachine } from "./lib/cardio";
import { type PlanDay, type PlanExercise, type Restriction } from "./lib/plan";
import { type CheckIn } from "./lib/insights";
import { type CoachChange } from "./lib/coach";
import { estimateMinutes, prescribe, RAMP, rampIndex, rampKg } from "./lib/prescription";
import { type ExerciseKind, type StoredPlan, type SessionExercise, type Session, type SetEntry, newId, db, dayColor, resync } from "./db";

export async function activeSession(): Promise<Session | undefined> {
  return db.sessions.where("status").equals("active").first();
}

export async function startSession(
  stored: StoredPlan,
  day: PlanDay,
  week: number,
  date: string,
  restrictions: Restriction[],
  checkin?: CheckIn,
): Promise<string> {
  const { plan } = stored;
  // ajustes do treinador que a pessoa deixou ligados (`lib/coach.ts`)
  const change = (type: CoachChange["type"], i: number) => checkin?.changes?.find((c) => c.type === type && c.exOrder === i);
  const restrictedOf = (name: string) => {
    const r = restrictions.find((x) => x.exercise === name);
    if (!r) return undefined;
    if (r.type === "vetoed") return "vetoed" as const;
    return !r.until || date <= r.until ? ("suspended" as const) : undefined;
  };
  return db.transaction("rw", db.sessions, db.sets, db.exercises, async () => {
    // tipo de cada exercício (musculação, mobilidade, cardio) vem da biblioteca; cardio sem metas no plano vira 1 sessão
    const info = await db.exercises.bulkGet(day.exercises.map((e) => e.name));
    const kindOf = (ex: PlanExercise, i: number): ExerciseKind => (ex.cardio ? "cardio" : info[i]?.kind ?? "strength");
    const planned = day.exercises.map((ex, i) => (kindOf(ex, i) === "cardio" && !ex.cardio ? { ...ex, cardio: {} } : ex));
    const exercises: SessionExercise[] = planned.map((ex, i) => {
      const p = prescribe(plan, ex, week);
      const restricted = restrictedOf(ex.name);
      const kind = kindOf(ex, i);
      const swap = change("swap", i);
      return {
        name: swap?.type === "swap" ? swap.to : ex.name,
        plannedName: ex.name,
        sub: ex.sub,
        restSec: p.restSec,
        rir: p.rir,
        perSide: ex.perSide,
        priority: ex.priority,
        main: ex.main,
        handle: ex.handle,
        notes: ex.notes,
        why: ex.why,
        prescriptionNote: p.note,
        restricted,
        skipped: !!restricted || !!change("skip", i),
        superset: ex.superset,
        block: ex.block,
        kind: kind === "strength" ? undefined : kind,
        machine: kind === "cardio" ? ex.cardio?.machine ?? info[i]?.machine ?? guessMachine(ex.name) : undefined,
        cardio: ex.cardio,
      };
    });
    const id = newId();
    await db.sessions.add({
      id,
      planId: plan.block.id,
      week,
      dayKey: day.key,
      dayName: day.name,
      color: dayColor(plan, day),
      date,
      startedAt: startTimeFor(date),
      status: "active",
      deload: isDeload(plan, week),
      estimatedMin: estimateMinutes(plan, day, week, (n) => exercises.some((e) => e.plannedName === n && e.skipped), (i) => { const c = change("cut", i); return c?.type === "cut" ? c.to : Infinity; }),
      exercises,
      ...(checkin && { checkin }),
    });

    const rows: SetEntry[] = [];
    const rampAt = rampIndex(plan, day, week);
    const rampEx = exercises[rampAt];
    // última carga conhecida (com o ajuste do treinador): é dela que sai a rampa
    const rampLast = rampEx && !rampEx.skipped && !rampEx.kind ? await lastTop(rampEx.name) : null;
    const rampEquipment = rampEx && (await db.exercises.get(rampEx.name))?.equipment;
    planned.forEach((ex, exOrder) => {
      const k = exercises[exOrder].kind;
      const mode = k === "mobility" || k === "cardio" ? k : undefined;
      const cut = change("cut", exOrder);
      const load = change("kg", exOrder);
      const goal = change("rep", exOrder);
      let work = 0;
      const sets = prescribe(plan, ex, week).sets;
      if (exOrder === rampAt && !rampEx.skipped && !rampEx.kind) {
        const own = sets.map((s) => s.kg).filter((k): k is number => k != null);
        const top = own.length ? Math.min(Math.max(...own), load?.type === "kg" ? load.kg : Infinity) : load?.type === "kg" ? load.kg : rampLast;
        rampKg(top, rampEquipment).forEach((kg, j) => rows.push({ id: newId(), sessionId: id, exOrder, exercise: rampEx.name, setIndex: j, kind: "warmup", targetKg: kg, targetReps: RAMP[j].reps, kg: null, reps: null, rir: null, done: false, ramp: true }));
      }
      const first = rows.filter((r) => r.exOrder === exOrder).length;
      sets.forEach((s0, n) => {
        const setIndex = first + n;
        if (s0.kind === "work" && ++work > (cut?.type === "cut" ? cut.to : Infinity)) return;
        let s = s0;
        // carga do plano só desce (rampa junto); sem carga no plano, vale a proposta
        if (load?.type === "kg") s = { ...s0, kg: s0.kg != null ? Math.min(s0.kg, load.kg) : s0.kind === "work" ? load.kg : null };
        if (goal?.type === "rep" && s0.kind === "work") s = { ...s0, reps: goal.reps[work - 1] ?? goal.reps.at(-1)! };
        rows.push({
          id: newId(),
          sessionId: id,
          exOrder,
          exercise: exercises[exOrder].name,
          setIndex,
          kind: s.kind,
          targetKg: s.kg,
          targetReps: s.reps,
          kg: s.kg,
          // a meta de "uma rep a mais" aparece, mas não entra como feita antes da hora
          reps: typeof s.reps === "number" && !goal ? s.reps : null,
          rir: null,
          done: false,
          mode,
        });
      });
    });
    await db.sets.bulkAdd(rows);
    return id;
  });
}

/** Troca o exercício de uma posição da sessão (ex.: pelo substituto) e renomeia as séries. */
export async function swapExercise(session: Session, exOrder: number, newName: string): Promise<void> {
  const info = await db.exercises.get(newName);
  const machine = info?.machine;
  const exercises = session.exercises.map((e, i) => (i === exOrder ? { ...e, name: newName, ...(e.kind === "cardio" && { machine: machine ?? guessMachine(newName) }) } : e));
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sessions.update(session.id, { exercises });
    await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder).modify({ exercise: newName });
    // rampa automática: as cargas do outro exercício não valem aqui (sem histórico, fica em branco)
    const ramp = await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder && !!s.ramp).sortBy("setIndex");
    if (!ramp.length) return;
    // a meta de carga gravada na série é do exercício do plano: só vale ao voltar para ele
    const own = newName !== session.exercises[exOrder].plannedName ? [] : (await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder && s.kind === "work" && s.targetKg != null).toArray()).map((s) => s.targetKg!);
    const kgs = rampKg(own.length ? Math.max(...own) : await lastTop(newName, session.id), info?.equipment);
    for (const [j, s] of ramp.entries()) if (!s.done) await db.sets.update(s.id, { targetKg: kgs[j] ?? null, kg: null, auto: undefined });
  });
}

export async function setSkipped(session: Session, exOrder: number, skipped: boolean): Promise<void> {
  // relê a sessão: a da tela pode estar atrás (o "Desfazer" vem segundos depois)
  await db.transaction("rw", db.sessions, async () => {
    const fresh = (await db.sessions.get(session.id))!;
    await db.sessions.update(session.id, { exercises: fresh.exercises.map((e, i) => (i === exOrder ? { ...e, skipped } : e)) });
  });
}

export async function addSet(session: Session, exOrder: number): Promise<void> {
  const existing = await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder).sortBy("setIndex");
  const last = existing.filter((s) => s.kind === "work").at(-1) ?? existing.at(-1);
  await db.sets.add({
    id: newId(),
    sessionId: session.id,
    exOrder,
    exercise: session.exercises[exOrder].name,
    setIndex: (existing.at(-1)?.setIndex ?? -1) + 1,
    kind: "work",
    targetKg: null,
    targetReps: last?.targetReps ?? "",
    kg: last?.kg ?? null,
    reps: last?.reps ?? null,
    rir: null,
    done: false,
  });
}

/**
 * Finaliza a sessão. `durationMin` serve para treino registrado depois (retroativo):
 * nesse caso o fim é início + duração, em vez de "agora".
 */
export async function finishSession(id: string, data: Pick<Session, "fatigue" | "notes" | "pains">, durationMin?: number): Promise<void> {
  const s = await db.sessions.get(id);
  const endedAt = durationMin && s ? s.startedAt + durationMin * 60000 : Date.now();
  await db.sessions.update(id, { ...data, status: "done", endedAt });
  resync();
}

/** Início da sessão: agora, se for hoje; 08:00 do dia, se for registro retroativo. */
export function startTimeFor(date: string): number {
  return date === isoDay() ? Date.now() : parseDay(date).getTime() + 8 * 3600_000;
}

export async function deleteSession(id: string): Promise<void> {
  await db.transaction("rw", db.sessions, db.sets, async () => {
    await db.sets.where({ sessionId: id }).delete();
    await db.sessions.delete(id);
  });
}

/**
 * Todas as séries feitas. Lê de uma vez e filtra aqui: o `.filter` do Dexie anda registro a registro (cursor), o que
 * demora com anos de histórico e é o que o iPhone derruba ao voltar do segundo plano (erro de 25/12).
 */
export async function doneSets(): Promise<SetEntry[]> {
  return (await db.sets.toArray()).filter((s) => s.done);
}

/** Séries de trabalho concluídas da última sessão finalizada que teve o exercício. */
export async function lastPerformance(exercise: string, beforeSessionId?: string): Promise<SetEntry[]> {
  const sets = (await db.sets.where("exercise").equals(exercise).toArray()).filter((s) => s.done && s.kind === "work" && s.sessionId !== beforeSessionId);
  if (!sets.length) return [];
  const sessionIds = [...new Set(sets.map((s) => s.sessionId))];
  const sessions = (await db.sessions.bulkGet(sessionIds)).filter((s): s is Session => !!s && s.status === "done");
  if (!sessions.length) return [];
  const latest = sessions.sort((a, b) => b.startedAt - a.startedAt)[0];
  return sets.filter((s) => s.sessionId === latest.id).sort((a, b) => a.setIndex - b.setIndex);
}

/** Maior carga da última vez que o exercício foi feito. */
async function lastTop(exercise: string, beforeSessionId?: string): Promise<number | null> {
  return Math.max(0, ...(await lastPerformance(exercise, beforeSessionId)).map((s) => s.kg ?? 0)) || null;
}

/** Cargas de todos os exercícios já feitos (último treino + melhor marca), para o Claude e a aba Cargas. */
export async function currentLoads(): Promise<LoadHistory[]> {
  const sessions = await db.sessions.where("status").equals("done").toArray();
  return loadHistory(sessions, strengthSets(await db.sets.toArray(), sessions));
}

export async function startFreestyle(date: string): Promise<string> {
  const id = newId();
  await db.sessions.add({
    id,
    planId: "livre",
    week: 0,
    dayKey: "L",
    dayName: "Treino livre",
    color: "#FF8A3D",
    date,
    startedAt: startTimeFor(date),
    status: "active",
    freestyle: true,
    deload: false,
    exercises: [],
  });
  return id;
}

/** Acrescenta um exercício ao fim da sessão, com séries vazias prontas para preencher. */
export async function addExerciseToSession(session: Session, name: string, opts: { sets: number; reps: number | string; restSec: number; rir?: string; perSide?: boolean }): Promise<void> {
  await db.transaction("rw", db.sessions, db.sets, db.exercises, async () => {
    const fresh = (await db.sessions.get(session.id))!;
    const exOrder = fresh.exercises.length;
    const info = await db.exercises.get(name);
    const kind = info?.kind && info.kind !== "strength" ? info.kind : undefined;
    await db.sessions.update(session.id, {
      exercises: [
        ...fresh.exercises,
        { name, plannedName: name, added: true, restSec: opts.restSec, rir: opts.rir, perSide: opts.perSide, kind, machine: kind === "cardio" ? info?.machine ?? guessMachine(name) : undefined },
      ],
    });
    // cardio é uma sessão só (as métricas vão nela)
    await db.sets.bulkAdd(
      Array.from({ length: kind === "cardio" ? 1 : opts.sets }, (_, setIndex) => ({
        id: newId(),
        sessionId: session.id,
        exOrder,
        exercise: name,
        setIndex,
        kind: "work" as const,
        targetKg: null,
        targetReps: opts.reps,
        kg: null,
        reps: typeof opts.reps === "number" ? opts.reps : null,
        rir: null,
        done: false,
        mode: kind,
      })),
    );
  });
}

/** Remove um exercício da sessão (e suas séries), renumerando os seguintes. */
export async function removeExerciseFromSession(session: Session, exOrder: number): Promise<void> {
  await db.transaction("rw", db.sessions, db.sets, async () => {
    const fresh = (await db.sessions.get(session.id))!;
    await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder).delete();
    await db.sets
      .where({ sessionId: session.id })
      .filter((s) => s.exOrder > exOrder)
      .modify((s) => {
        s.exOrder -= 1;
      });
    await db.sessions.update(session.id, { exercises: fresh.exercises.filter((_, i) => i !== exOrder) });
  });
}

/** Nova ordem dos exercícios do treino (`order[k]` = índice antigo do k-ésimo); as séries acompanham. */
export async function reorderSessionExercises(session: Session, order: readonly number[]): Promise<void> {
  await db.transaction("rw", db.sessions, db.sets, async () => {
    const fresh = (await db.sessions.get(session.id))!;
    if (order.length !== fresh.exercises.length || new Set(order).size !== order.length) throw new Error("Ordem inválida.");
    const pos = new Map(order.map((old, k) => [old, k]));
    await db.sets.where({ sessionId: session.id }).modify((s) => {
      s.exOrder = pos.get(s.exOrder) ?? s.exOrder;
    });
    await db.sessions.update(session.id, { exercises: order.map((old) => fresh.exercises[old]) });
  });
}

/** Desfaz `removeExerciseFromSession`: põe o exercício e as séries dele de volta no lugar. */
export async function restoreSessionExercise(sessionId: string, exOrder: number, exercise: Session["exercises"][number], sets: SetEntry[]): Promise<void> {
  await db.transaction("rw", db.sessions, db.sets, async () => {
    const fresh = (await db.sessions.get(sessionId))!;
    await db.sets.where({ sessionId }).filter((s) => s.exOrder >= exOrder).modify((s) => {
      s.exOrder += 1;
    });
    await db.sets.bulkPut(sets.map((s) => ({ ...s, exOrder })));
    const list = [...fresh.exercises];
    list.splice(exOrder, 0, exercise);
    await db.sessions.update(sessionId, { exercises: list });
  });
}

export async function removeSet(id: string): Promise<void> {
  await db.sets.delete(id);
}

/** Série a mais num treino já feito (edição depois): copia a carga/reps da última e já entra como feita. */
export async function addDoneSet(session: Session, exOrder: number): Promise<void> {
  const existing = await db.sets.where({ sessionId: session.id }).filter((s) => s.exOrder === exOrder).sortBy("setIndex");
  const last = existing.filter((s) => s.kind === "work").at(-1) ?? existing.at(-1);
  await db.sets.add({
    id: newId(),
    sessionId: session.id,
    exOrder,
    exercise: session.exercises[exOrder].name,
    setIndex: (existing.at(-1)?.setIndex ?? -1) + 1,
    kind: "work",
    targetKg: null,
    targetReps: last?.targetReps ?? "",
    kg: last?.kg ?? null,
    reps: last?.reps ?? null,
    rir: last?.rir ?? null,
    done: true,
    completedAt: session.endedAt ?? Date.now(),
    mode: last?.mode,
  });
}

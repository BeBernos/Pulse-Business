import { useLiveQuery } from "dexie-react-hooks";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ExercisePicker } from "../components/ExercisePicker";
import { ExThumb } from "../components/ExThumb";
import { Icon } from "../components/Icon";
import { MotionView } from "../components/MotionView";
import { AsyncButton, Empty, PlateChips, Sheet, toast, toastError, toastUndo } from "../components/ui";
import { GestureList } from "../components/GestureList";
import { activeSession, addExerciseToSession, addSet, db, deleteSession, lastPerformance, removeExerciseFromSession, reorderSessionExercises, restoreSessionExercise, setSetting, setSkipped, type Exercise, type SetEntry } from "../db";
import { useAccent, useActivePlan, useNow, useRestrictions, useSettings, useToday, useWakeLock } from "../hooks";
import { defaultsFor, moveItem } from "../lib/builder";
import { fmtShort } from "../lib/calendar";
import { e1rm, fmtClock } from "../lib/metrics";
import { fmtCardio } from "../lib/cardio";
import { fmtKg, fmtRest, restrictionFor, supersetGroups, timedSeconds } from "../lib/prescription";
import { doneSet, fillWithLast, nextAfter, pendingAfter } from "../lib/liveNext";
import { changeLabel, workHistory, type Hurt } from "../lib/coach";
import { coachNotes } from "../lib/insights";
import { OfflineMark } from "../components/OfflinePill";
import { go, href } from "../router";
import { tr } from "../i18n";
import { Term } from "../components/Term";
import { useRestTimer, RestTimer } from "./workout/restTimer";
import { type SwipeNav, useSwipeDeck } from "./workout/swipeDeck";
import { ProgressDot, CardioPanel, setInFocus, SetFocus, SetTable } from "./workout/sets";
import { SwapSheet, NoteSheet, cardioDone, FinishSheet, PainHere } from "./workout/sheets";

// os textos de todos os exercícios só carregam ao abrir "Como fazer"
const HowTo = lazy(() => import("../components/HowTo").then((m) => ({ default: m.HowTo })));

const timedTarget = timedSeconds;

const BLOCK_LABEL = { warmup: "Aquecimento", main: "Treino", cooldown: "Volta à calma" } as const;

export function Workout() {
  const today = useToday();
  const session = useLiveQuery(activeSession, []);
  const sets = useLiveQuery(async () => (session ? db.sets.where({ sessionId: session.id }).toArray() : []), [session?.id]);
  const settings = useSettings();
  const restrictions = useRestrictions(useActivePlan());
  const library = useLiveQuery(() => db.exercises.toArray(), []);
  const lib = useMemo(() => new Map(library?.map((e) => [e.name, e])), [library]);
  const [rest, setRest] = useRestTimer();
  const [openIdx, setOpenIdx] = useState<number | null>(null);
  // deslizar entre exercícios (Atmosfera): o que fazer em cada lado é preenchido a cada render, mais abaixo
  const nav = useRef<SwipeNav>({ has: () => false, go: () => {} });
  const deckRef = useSwipeDeck(nav);
  useEffect(() => {
    if (!session || !settings) return;
    try {
      if (localStorage.getItem("pulso.swipeTip")) return;
      localStorage.setItem("pulso.swipeTip", "1");
    } catch { return; }
    const t = window.setTimeout(() => toast(tr("Dica: deslize o exercício para o lado para ir ao próximo ou voltar")), 1200);
    return () => window.clearTimeout(t);
  }, [session?.id, settings]);
  const [finishing, setFinishing] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [swapFor, setSwapFor] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [timerSheet, setTimerSheet] = useState(false);
  const [noteFor, setNoteFor] = useState<SetEntry | null>(null);
  const [removeEx, setRemoveEx] = useState<number | null>(null);
  const [moreFor, setMoreFor] = useState<number | null>(null);
  const [painFor, setPainFor] = useState<number | null>(null);
  const [howFor, setHowFor] = useState<number | null>(null);
  // série escolhida para os números grandes (tocar numa linha da tabela ou nas fichas); sem escolha, a primeira por fazer
  const [pick, setPick] = useState<string | null>(null);

  useAccent(session?.color);
  useWakeLock(!!session && (settings?.keepAwake ?? true));

  const byEx = useMemo(() => {
    const m = new Map<number, SetEntry[]>();
    for (const s of sets ?? []) m.set(s.exOrder, [...(m.get(s.exOrder) ?? []), s]);
    for (const v of m.values()) v.sort((a, b) => a.setIndex - b.setIndex);
    return m;
  }, [sets]);

  // último treino de cada exercício: busca uma vez por sessão/lista de exercícios. Ao vivo, cada número digitado
  // refazia a busca dos 13–14 exercícios e redesenhava tudo (no celular, travava a digitação).
  const names = session?.exercises.map((e) => e.name).join("|");
  const [previous, setPrevious] = useState<Map<string, SetEntry[]>>();
  const [hurts, setHurts] = useState<(name: string) => Hurt | undefined>();
  useEffect(() => {
    if (!session) return;
    let alive = true;
    Promise.all(session.exercises.map(async (e) => [e.name, await lastPerformance(e.name, session.id)] as const))
      .then((entries) => alive && setPrevious(new Map(entries)))
      .catch(toastError);
    Promise.all([db.sessions.where("status").equals("done").toArray(), db.sets.where("exercise").anyOf(session.exercises.map((e) => e.name)).filter((s) => s.done).toArray()])
      .then(([ss, xs]) => alive && setHurts(() => workHistory(ss, xs, today).hurt))
      .catch(toastError);
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [names, session?.id]);
  const [showMove, setShowMove] = useState(() => { try { return localStorage.getItem("pulso.wkMotion") !== "0"; } catch { return true; } });
  const toggleMove = () => setShowMove((v) => { try { localStorage.setItem("pulso.wkMotion", v ? "0" : "1"); } catch { /* sem armazenamento */ } return !v; });

  const firstPending = session?.exercises.findIndex((e, i) => !e.skipped && (byEx.get(i) ?? []).some((s) => !s.done && (s.kind === "work" || s.mode))) ?? -1;
  const current = openIdx ?? (firstPending >= 0 ? firstPending : null);
  // a notificação do treino mostra o mesmo exercício da tela; o botão "Série feita" de lá avança e a tela segue
  useEffect(() => {
    if (session && current != null) try { localStorage.setItem("pulso.wkCurrent", JSON.stringify({ s: session.id, i: current })); } catch { /* sem armazenamento */ }
  }, [session?.id, current]);
  useEffect(() => {
    const on = () => { try { const c = JSON.parse(localStorage.getItem("pulso.wkCurrent") ?? "null"); if (c && c.s === session?.id) setOpenIdx(c.i); } catch { /* sem armazenamento */ } };
    window.addEventListener("pulso-live", on);
    return () => window.removeEventListener("pulso-live", on);
  }, [session?.id]);

  const startRest = useCallback((sec: number, label: string, setId?: string) => {
    if (sec <= 0) return;
    setRest({ endsAt: Date.now() + sec * 1000, total: sec, label, setId });
  }, [setRest]);

  if (session === undefined || sets === undefined) return <div className="screen" />;
  if (!session) {
    return (
      <div className="screen">
        <Empty icon="dumbbell" title={tr("Nenhum treino em andamento")}>
          <a className="btn primary" style={{ marginTop: 14 }} href={href("inicio")}>{tr("Voltar ao início")}</a>
        </Empty>
      </div>
    );
  }

  const retro = session.date !== today;
  const work = sets.filter((s) => s.kind === "work" && !session.exercises[s.exOrder]?.skipped);
  const doneWork = work.filter((s) => s.done);
  // Pilates/funcional (ajuste "Tipo de treino"): sem RIR na tela
  const noRir = settings?.focus === "pilates";
  const groups = supersetGroups(session.exercises);

  /** O que a série mostra e o "Concluir" grava quando não foi digitada (kg, reps e RIR: `fillWithLast`). */
  const fill = (s: SetEntry) => fillWithLast(byEx.get(s.exOrder) ?? [], s, previous?.get(session!.exercises[s.exOrder].name) ?? []);
  const done = (s: SetEntry) => doneSet(byEx.get(s.exOrder) ?? [], s, previous?.get(session!.exercises[s.exOrder].name) ?? []);

  const isDone = (i: number) => {
    const l = (byEx.get(i) ?? []).filter((s) => s.kind === "work" || s.mode);
    return session!.exercises[i].skipped || (l.length > 0 && l.every((s) => s.done));
  };

  async function toggleSkip(i: number) {
    try {
      const ex = session!.exercises[i];
      await setSkipped(session!, i, !ex.skipped);
      if (!ex.skipped) { const n = pendingAfter(session!.exercises, sets!, i); if (n >= 0) goTo(n); }
    } catch (e) {
      toastError(e);
    }
  }

  const goTo = (i: number) => {
    setOpenIdx(i);
    setTimeout(() => document.querySelector(`[data-ex="${i}"]`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 300);
  };

  /** `extra` = o botão "+1 rep": conclui com uma repetição a mais que a mostrada. */
  async function toggleSet(stale: SetEntry, extra = 0) {
    try {
      // lê a série do banco: o número digitado por último pode ter sido gravado agora (ao sair do campo)
      const s = (await db.sets.get(stale.id)) ?? stale;
      const ex = session!.exercises[s.exOrder];
      if (s.done) {
        await db.sets.update(s.id, { done: false, completedAt: undefined });
        return;
      }
      if (s.mode === "cardio") {
        // sessão de cardio: o que não foi digitado fica com a meta do plano (tempo etc.)
        await db.sets.update(s.id, cardioDone(s, ex.cardio));
        if (navigator.vibrate && settings?.vibrate) navigator.vibrate(30);
        setOpenIdx(null);
        const { next } = nextAfter(session!.exercises, sets!, s.exOrder, s.id);
        if (next >= 0) goTo(next);
        return;
      }
      const did = done(s);
      if (extra && did.reps != null) Object.assign(did, { reps: did.reps + extra, auto: undefined });
      const { kg, reps, rir } = did;
      await db.sets.update(s.id, did);
      if (navigator.vibrate && settings?.vibrate) navigator.vibrate(30);
      if (s.kind === "work" && !s.mode && kg && reps && !stepOf(s.exOrder) && timedSeconds(s.targetReps) == null) celebrate(ex.name, s.id, e1rm(kg, reps, rir)).catch(() => {});
      // a regra é uma só, aqui e no botão da notificação: `nextAfter`
      const { next, rest: pause } = nextAfter(session!.exercises, sets!, s.exOrder, s.id);
      const g = groups[s.exOrder];
      if (g && s.kind === "work" && next >= 0 && g.members.includes(next)) {
        if (pause) startRest(pause, tr("Rodada feita · volta para {0}", session!.exercises[next].name));
        else {
          setRest(null);
          toast(tr("Superset → {0}", session!.exercises[next].name));
        }
        return goTo(next);
      }
      if (next === s.exOrder) return startRest(pause, ex.name);
      setOpenIdx(null);
      startRest(pause, next >= 0 ? tr("Próximo: {0}", session!.exercises[next].name) : tr("Último exercício feito"));
      if (next >= 0) goTo(next);
    } catch (e) {
      toastError(e);
    }
  }

  /** Recorde na hora: a série bateu o melhor 1RM estimado do exercício (de sempre; a 1ª vez não conta). */
  async function celebrate(name: string, setId: string, now1: number) {
    const others = await db.sets.where("exercise").equals(name).filter((x) => x.id !== setId && x.done && x.kind === "work" && !x.mode && timedSeconds(x.targetReps) == null).toArray();
    const best = Math.max(0, ...others.map((x) => e1rm(x.kg ?? 0, x.reps ?? 0, x.rir)));
    if (best <= 0 || now1 <= best + 0.05) return;
    if (navigator.vibrate && settings?.vibrate) navigator.vibrate([60, 60, 60, 60, 180]);
    toast(tr("🏆 Recorde em {0}: 1RM estimado {1} kg (antes {2})", name, fmtKg(Math.round(now1 * 10) / 10), fmtKg(Math.round(best * 10) / 10)));
  }

  /** Deslizar para remover: sai na hora e o aviso oferece "Desfazer" (séries feitas voltam junto). */
  async function removeWithUndo(i: number) {
    try {
      const ex = session!.exercises[i];
      const snap = await db.sets.where({ sessionId: session!.id }).filter((x) => x.exOrder === i).toArray();
      await removeExerciseFromSession(session!, i);
      if (openIdx != null && openIdx > i) setOpenIdx(openIdx - 1);
      toastUndo(tr("{0} removido", ex.name), () => restoreSessionExercise(session!.id, i, ex, snap).then(() => setOpenIdx(null)));
    } catch (e) {
      toastError(e);
    }
  }

  async function addExercises(picked: Exercise[]) {
    try {
      for (const e of picked) {
        const d = defaultsFor(e.kind === "cardio" ? tr("Cardio") : e.pattern, e.unilateral);
        await addExerciseToSession(session!, e.name, { sets: d.sets, reps: d.reps, restSec: settings?.defaultRest ?? d.restSec, rir: d.rir, perSide: d.perSide });
      }
      goTo(session!.exercises.length);
      toast(`${picked[0]?.name ?? tr("Exercício")} adicionado`);
    } catch (e) {
      toastError(e);
    }
  }

  // descanso em tela cheia: o que vem depois (a série da vez do exercício atual)
  const afterRest = (() => {
    if (current == null || !session.exercises[current]) return undefined;
    const ex = session.exercises[current];
    const list = byEx.get(current) ?? [];
    const f = setInFocus(list, null);
    if (!f || f.done) return { name: ex.name, set: "" };
    const { kg, reps } = fill(f);
    const n = list.filter((x) => x.kind === f.kind).indexOf(f) + 1;
    const what = f.kind === "warmup" ? tr("aquecimento") : tr("série {0}", n);
    return { name: ex.name, set: [what, [kg != null && !f.mode ? `${fmtKg(kg)} kg` : null, reps ?? f.targetReps].filter((x) => x != null && x !== "").join(" × ")].filter(Boolean).join(" · ") };
  })();

  // Atmosfera: aquecimento e volta à calma viram uma etapa só, uma lista de passos (igual ao protótipo)
  type Step = "warmup" | "cooldown";
  const stepOf = (i: number): Step | null => {
    const e = session.exercises[i];
    return e && (e.block === "warmup" || e.block === "cooldown") && e.kind !== "cardio" ? e.block : null;
  };
  const stepMembers = (b: Step) => session.exercises.map((_, i) => i).filter((i) => stepOf(i) === b);
  const unitDone = (i: number) => { const b = stepOf(i); return b ? stepMembers(b).every(isDone) : isDone(i); };
  const notes = session.checkin ? coachNotes(session.checkin) : [];
  // pelo nome do plano: a ordem dos exercícios pode mudar no meio do treino
  const coachLine = (i: number) => {
    const ex = session.exercises[i];
    const list = (session.checkin?.changes ?? []).filter((c) => c.name === ex.plannedName && (c.type === "kg" || c.type === "rep" || c.type === "cut"));
    return list.length ? `${tr("Treinador")}: ${list.map((c) => tr(...changeLabel(c))).join(" · ")}` : null;
  };
  /** Dor marcada neste exercício: hoje, ou na última vez que ele foi feito. */
  const hurtOf = (i: number) => {
    const name = session.exercises[i].name;
    const now = session.pains?.find((p) => p.exercise === name);
    return now ? { ...now, date: session.date } : hurts?.(name);
  };
  const goalOf = (i: number) => { const ex = session.exercises[i]; return session.checkin?.goals?.find((g) => g.name === ex.name); };
  // numeração dos exercícios sem o aquecimento/volta à calma (que viram uma etapa só)
  const mains = session.exercises.map((_, i) => i).filter((i) => !stepOf(i));
  const firstMain = session.exercises.findIndex((e, i) => !stepOf(i) && e.block !== "warmup");

  async function toggleStepItem(i: number) {
    try {
      if (session!.exercises[i].skipped) return await setSkipped(session!, i, false);
      const list = byEx.get(i) ?? [];
      const all = list.length > 0 && list.every((s) => s.done);
      await db.transaction("rw", db.sets, () => Promise.all(list.map((s) =>
        all ? db.sets.update(s.id, { done: false, completedAt: undefined }) : s.done ? 0 : db.sets.update(s.id, { done: true, completedAt: Date.now(), ...fill(s) }))));
      if (!all && navigator.vibrate && settings?.vibrate) navigator.vibrate(30);
    } catch (e) {
      toastError(e);
    }
  }

  /** "Aquecimento feito": marca o que faltou e segue para o próximo. */
  async function finishStep(members: number[]) {
    try {
      const todo = members.filter((i) => !session!.exercises[i].skipped).flatMap((i) => (byEx.get(i) ?? []).filter((s) => !s.done));
      await db.transaction("rw", db.sets, () => Promise.all(todo.map((s) => db.sets.update(s.id, { done: true, completedAt: Date.now(), ...fill(s) }))));
      setOpenIdx(null);
      setPick(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      toastError(e);
    }
  }

  // deslizar: um passo = um exercício da barrinha do topo (o aquecimento e um superset contam como um só)
  const unitOf = (i: number) => { const b = stepOf(i); return b ? stepMembers(b)[0] : groups[i] ? groups[i]!.members[0] : i; };
  const membersOf = (u: number) => { const b = stepOf(u); return (b ? stepMembers(b) : groups[u] ? groups[u]!.members : [u]).filter((i) => !session.exercises[i].skipped); };
  const units = [...new Set(session.exercises.flatMap((e, i) => (e.skipped ? [] : [unitOf(i)])))];
  const at = current != null ? units.indexOf(unitOf(current)) : -1;
  nav.current = {
    has: (d) => at >= 0 && units[at + d] !== undefined,
    go: (d) => { const m = membersOf(units[at + d]); setOpenIdx(m.find((i) => !isDone(i)) ?? m[0]); setPick(null); },
  };

  return (
    <div className="screen full wk-one" style={{ ["--day" as string]: session.color }}>
      <div className="wk-head">
        <>
            {/* Atmosfera: uma linha (voltar, treino, tempo, séries, Finalizar) e uma barrinha por exercício; cabe em 360 px */}
            <div className="row">
              <button className="icon-btn sm" onClick={() => go("inicio")} aria-label={tr("Minimizar")}><Icon name="down" /></button>
              <span className="badge sm" style={{ ["--c" as string]: session.color }}>{session.dayKey}</span>
              {retro ? <span className="tiny muted">{tr("Registro de")} {fmtShort(session.date)}</span> : <Elapsed startedAt={session.startedAt} />}
              <span className="num muted">{doneWork.length}/{work.length}</span>
              <OfflineMark />
              <span className="grow" />
              <button className="icon-btn sm ghost" onClick={() => setTimerSheet(true)} aria-label={tr("Timer")}><Icon name="stopwatch" size={17} /></button>
              <button className="icon-btn sm ghost" onClick={() => setAdding(true)} aria-label={tr("Adicionar exercício")}><Icon name="plus" size={17} /></button>
              <button className={`btn sm ${work.length > 0 && doneWork.length === work.length ? "primary" : ""}`} onClick={() => setFinishing(true)}>{tr("Finalizar")}</button>
            </div>
            <div className="wk-segs" aria-hidden>
              {session.exercises.map((e, i) => {
                const b = stepOf(i);
                if (e.skipped || (b && stepMembers(b)[0] !== i)) return null;
                const ids = b ? stepMembers(b) : [i];
                return <i key={i} className={ids.every(isDone) ? "on" : current != null && ids.includes(current) ? "now" : ""} />;
              })}
            </div>
        </>
      </div>

      {session.exercises.length === 0 && (
        <button className="card tap center" style={{ padding: 32 }} onClick={() => setAdding(true)}>
          <span className="ico" style={{ margin: "0 auto 12px", width: 52, height: 52 }}><Icon name="plus" size={24} /></span>
          <div className="title-md">{tr("Adicionar o primeiro exercício")}</div>
          <div className="small muted">{tr("Escolha por grupo muscular")}</div>
        </button>
      )}

      {(() => {
        const renderEx = (i: number, isCurrent: boolean, active = isCurrent) => {
          const ex = session.exercises[i];
          const list = byEx.get(i) ?? [];
          const doneCount = list.filter((s) => s.done && s.kind === "work").length;
          const workCount = list.filter((s) => s.kind === "work").length;
          const allDone = workCount > 0 && doneCount === workCount;
          const prev = previous?.get(ex.name) ?? [];
          const info = lib.get(ex.name);
          const isBar = info?.equipment === "Barra";
          const goal = goalOf(i);
          const g = groups[i];
          const block = ex.block ?? "main";
          const showBlock = session.exercises.some((e) => e.block && e.block !== "main");
          const open = isCurrent;
          const inGroupBlock = isCurrent && !!g && g.members.length > 1;
          return (
            <div key={`${i}-${ex.name}`} data-ex={i} className={`ex-card ${allDone ? "done" : ""} ${ex.skipped ? "skipped" : ""} ${g ? "in-superset" : ""}${open ? " ex-now" : ""}`}>
              {open ? (
                <div className="ex-title">
                  <div className="kick">
                    <span>{[tr("Exercício {0} de {1}", mains.indexOf(i) + 1, mains.length), info?.equipment && tr(info.equipment), ex.rir && !noRir && `RIR ${ex.rir}`, ex.kind !== "cardio" && ex.restSec > 0 && fmtRest(ex.restSec)].filter(Boolean).join(" · ")}</span>
                    {g && <span className="tag violet">{g.letter}{g.members.indexOf(i) + 1}</span>}
                    {ex.plannedName !== ex.name && <span className="tag">{tr("substituto")}</span>}
                    {ex.priority && <span className="tag outline">{tr("prioridade")}</span>}
                    {ex.restricted && <span className={`tag ${ex.restricted === "vetoed" ? "danger" : "warn"}`}>{ex.restricted === "vetoed" ? tr("vetado") : tr("suspenso")}</span>}
                    {ex.skipped && !ex.restricted && <span className="tag">{tr("pulado")}</span>}
                  </div>
                  <h2>{ex.name}</h2>
                  {coachLine(i) && <div className="ex-coach">{coachLine(i)}</div>}
                  {hurtOf(i) && <div className="ex-coach warn">{tr("Doeu aqui em {0}: {1} {2}/10", fmtShort(hurtOf(i)!.date), tr(hurtOf(i)!.area), hurtOf(i)!.intensity)}</div>}
                  {goal && <div className="ex-coach">{goal.hold ? tr("Meta: {0} reps deixando 1+ na reserva", goal.reps.join(", ")) : tr("Meta: {0} reps (última vez {1})", goal.reps.join(", "), goal.last.join(", "))}</div>}
                </div>
              ) : (
              <button className="ex-head" onClick={() => { if (!active) { setOpenIdx(i); if (!open) window.scrollTo({ top: 0, behavior: "smooth" }); } }} aria-expanded={open}>
                <ProgressDot done={doneCount} total={workCount} />
                <ExThumb name={ex.name} size={48} group={info?.group} muscles={info?.muscles} />
                <div className="grow" style={{ minWidth: 0 }}>
                  <div className="name">{ex.name}</div>
                  <div className="row wrap small muted" style={{ gap: 6, marginTop: 4 }}>
                    <span className="num">{ex.kind === "cardio" ? fmtCardio(list[0]?.done ? list[0].cardio : ex.cardio, ex.machine, ex.cardio?.zone) || "cardio" : summaryOf(list, ex.perSide)}</span>
                    {showBlock && block !== "main" && <span className="tag">{tr(BLOCK_LABEL[block])}</span>}
                    {g && <span className="tag violet">{g.letter}{g.members.indexOf(i) + 1}</span>}
                    {ex.plannedName !== ex.name && <span className="tag">{tr("substituto")}</span>}
                    {ex.priority && <span className="tag outline">{tr("prioridade")}</span>}
                    {ex.restricted && <span className={`tag ${ex.restricted === "vetoed" ? "danger" : "warn"}`}>{ex.restricted === "vetoed" ? tr("vetado") : tr("suspenso")}</span>}
                    {ex.skipped && !ex.restricted && <span className="tag">{tr("pulado")}</span>}
                  </div>
                </div>
                {!open && <span className="chev"><Icon name="chevron" size={18} /></span>}
              </button>
              )}

              {open && (
                <div className="ex-body">
                  {showMove && active && (
                    <div className={`wk-focus${doneCount ? " mini" : ""}`}>
                      <div className="fig fig-view"><MotionView name={ex.name} group={info?.group} muscles={info?.muscles} aspect={1.6} height3d={doneCount ? 130 : 200} /></div>
                    </div>
                  )}
                  {g && !inGroupBlock && (
                    <div className="ss-seq small">
                      <Term id="superset">{tr("Superset {0}", g.letter)}</Term>
                      {g.members.map((m, j) => <span key={m} className={m === i ? "on" : ""}>{j > 0 && "→ "}{g.letter}{j + 1} {session.exercises[m].name}</span>)}
                      <span className="muted">{tr("· descanso só no fim da rodada")}</span>
                    </div>
                  )}
                  {ex.handle && <div className="alert info small" style={{ marginBottom: 10 }}><Icon name="grip" size={16} /> {ex.handle}</div>}
                  {ex.notes && <div className="small muted" style={{ marginBottom: 10 }}>{ex.notes}</div>}
                  {ex.why && <div className="coach"><div className="tiny muted">{tr("Por que este exercício")}</div><div className="small">{ex.why}</div></div>}
                  {ex.prescriptionNote && <div className="small" style={{ marginBottom: 10, color: "var(--amber)" }}>{ex.prescriptionNote}</div>}
                  {ex.restricted && (
                    <div className="alert small" style={{ marginBottom: 10 }}>
                      <Icon name="alert" size={16} />
                      <div>{ex.restricted === "vetoed" ? tr("Exercício vetado.") : tr("Exercício suspenso.")} {tr("Ele começa pulado.")}{ex.sub ? tr(" Substituto: {0}.", ex.sub) : ""}</div>
                    </div>
                  )}

                  {!ex.skipped && ex.kind === "cardio" && list[0] && (
                    <CardioPanel s={list[0]} machine={ex.machine ?? "treadmill"} target={ex.cardio} onToggle={() => toggleSet(list[0])} />
                  )}
                  {!ex.skipped && ex.kind !== "cardio" && active && (
                    <SetFocus
                      list={list}
                      fill={fill}
                      kgStep={isBar ? 5 : 2.5}
                      plates={(kg) => (isBar && kg > 0 ? <PlateChips kg={kg} bar={settings?.barKg ?? 20} plates={settings?.plates} /> : null)}
                      onToggle={toggleSet}
                      onTimer={(secs, label, id) => startRest(secs, tr("{0} · série {1}", ex.name, label), id)}
                      noRir={noRir}
                      goal={goal?.reps}
                      pick={pick}
                      onPick={setPick}
                    />
                  )}
                  {!ex.skipped && ex.kind !== "cardio" && (
                    <SetTable list={list} prev={prev} fill={fill} focus={setInFocus(list, pick)?.id} onPick={setPick} noRir={noRir} />
                  )}
                    <div className="wk-tools">
                      <button className="btn" onClick={() => setSwapFor(i)}>{ex.name === ex.plannedName ? tr("Aparelho ocupado? Trocar") : tr("Voltar ao original")}</button>
                      <button className="btn" onClick={() => setHowFor(i)}>{tr("Como fazer")}</button>
                      <button className="btn" onClick={() => setMoreFor(i)} aria-label={tr("Mais opções")}><Icon name="more" size={18} /></button>
                    </div>
                </div>
              )}
            </div>
          );
        };
        // Atmosfera: "A seguir" e "Feitos" como lista simples (nome e séries); tocar abre o exercício
        // miniatura (quadro do vídeo ou o desenho parado): reconhecer o exercício sem abrir
        const thumb = (i: number) => { const n = session.exercises[i].name; const inf = lib.get(n); return <ExThumb name={n} size={42} group={inf?.group} muscles={inf?.muscles} />; };
        const renderRow = (i: number) => {
          const ex = session.exercises[i];
          const st = stepOf(i);
          if (st) {
            const m = stepMembers(st);
            const d = m.filter(isDone).length;
            return (
              <button className="nx-row" onClick={() => { setOpenIdx(m.find((x) => !isDone(x)) ?? i); setPick(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                {thumb(m.find((x) => !isDone(x)) ?? i)}
                <span className="grow ellipsis">{tr(BLOCK_LABEL[st])}</span>
                <span className="small muted num">{d > 0 && d < m.length ? tr("{0} de {1}", d, m.length) : tr("{0} itens", m.length)}</span>
              </button>
            );
          }
          const l = (byEx.get(i) ?? []).filter((x) => x.kind === "work");
          const d = l.filter((x) => x.done).length;
          return (
            <button className="nx-row" onClick={() => { setOpenIdx(i); setPick(null); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
              {thumb(i)}
              <span className="grow nx-name">{ex.name}</span>
              <span className="small muted num">{ex.skipped ? tr("pulado") : ex.kind === "cardio" ? tr("Cardio") : d > 0 ? tr("{0}/{1} séries", d, l.length) : `${l.length} ${tr("séries")}`}</span>
            </button>
          );
        };
        const renderStep = (b: Step, members: number[]) => (
          <div key={`step-${b}`} className="ex-card ex-now mob-card">
            <div className="ex-title">
              <div className="kick"><span>{tr(BLOCK_LABEL[b])} · {tr("{0} de {1}", members.filter(isDone).length, members.length)}</span></div>
              <h2>{b === "warmup" ? tr("Preparar o corpo") : tr("Soltar e respirar")}</h2>
            </div>
            <div className="group mob-steps">
              {members.map((i, j) => {
                const ex = session.exercises[i];
                const l = (byEx.get(i) ?? []).filter((s) => s.kind === "work");
                const on = isDone(i);
                const reps = l[0]?.targetReps;
                const secs = timedTarget(reps ?? "");
                const info = lib.get(ex.name);
                return (
                  <div key={`${i}-${ex.name}`} className={`mob-step${on ? " on" : ""}${ex.skipped ? " skipped" : ""}`}>
                    <button className="mob-tick" onClick={() => toggleStepItem(i)} aria-pressed={on}>
                      <b className="num">{on && !ex.skipped ? "✓" : j + 1}</b>
                      <span>{ex.name}<small>{ex.skipped ? tr("pulado") : [l.length > 1 && `${l.length} ×`, reps, ex.perSide && tr("cada lado")].filter(Boolean).join(" ")}</small></span>
                    </button>
                    {secs && !on ? <button className="tag accent" onClick={() => startRest(secs, ex.name, l.find((s) => !s.done)?.id)}><Icon name="stopwatch" size={12} /> {secs} {tr("s")}</button> : null}
                    <button className="mob-fig" onClick={() => setHowFor(i)} aria-label={tr("Ver o movimento de {0}", ex.name)}>
                      <ExThumb name={ex.name} size={44} group={info?.group} muscles={info?.muscles} />
                    </button>
                  </div>
                );
              })}
            </div>
            <button className="btn primary lg block" style={{ marginTop: 12 }} onClick={() => finishStep(members)}>{b === "warmup" ? tr("Aquecimento feito") : tr("Concluir")}</button>
          </div>
        );
        const item = renderRow;
        const order = session.exercises.map((_, i) => i);
        const cur = current != null && current >= 0 && current < session.exercises.length ? current : null;
        // superset: os exercícios da rodada ficam juntos em cima (sem ir e voltar entre telas)
        const curStep = cur != null ? stepOf(cur) : null;
        const block = curStep ? stepMembers(curStep) : cur != null && groups[cur] ? groups[cur]!.members.filter((i) => i === cur || !session.exercises[i].skipped) : cur != null ? [cur] : [];
        // aquecimento/volta à calma fora da tela: uma linha só (a do primeiro item), que leva a etapa inteira
        const head = (i: number) => { const b = stepOf(i); return !b || stepMembers(b)[0] === i; };
        const expand = (i: number) => { const b = stepOf(i); return b ? stepMembers(b) : [i]; };
        const rest = (cur == null ? order : [...order.slice(cur + 1), ...order.slice(0, cur)]).filter((i) => !block.includes(i) && head(i));
        const upNext = rest.filter((i) => !unitDone(i));
        const finished = rest.filter(unitDone);
        const g0 = cur != null ? groups[cur] : null;
        return (
          <div className="stack">
            {(notes.length > 0 || (session.checkin?.changes?.length ?? 0) > 0) && cur != null && (curStep === "warmup" || cur === firstMain) && (
              <div className="coach">
                <div className="tiny muted">{tr("Leitura do treinador")}</div>
                {notes.map((n) => <div key={n[0]} className="small">{tr(...n)}</div>)}
                {(session.checkin?.changes?.length ?? 0) > 0 && <div className="small">{tr("{0} ajustes do treinador neste treino.", session.checkin!.changes!.length)}</div>}
              </div>
            )}
            <div ref={deckRef} className="wk-deck">
            {curStep ? renderStep(curStep, block) : block.length > 1 && g0 ? (
              <div className="ss-block">
                <div className="ss-block-head small"><Term id="superset">{tr("Superset {0}", g0.letter)}</Term> <span className="muted">{tr("· uma série de cada, descanso no fim da rodada")}</span></div>
                {block.map((i) => renderEx(i, true, i === cur))}
              </div>
            ) : cur != null && renderEx(cur, true)}
            </div>
            {cur == null && session.exercises.length > 0 && upNext.length === 0 && (
              <button className="card tap row" onClick={() => setFinishing(true)}>
                <span className="ico"><Icon name="check" size={20} /></span>
                <div className="grow" style={{ textAlign: "left" }}><div className="bold">{tr("Tudo feito")}</div><div className="small muted">{tr("Toque para finalizar o treino")}</div></div>
                <Icon name="chevron" />
              </button>
            )}
            {upNext.length > 0 && <div className="row between" style={{ margin: "8px 2px 0", gap: 8 }}><span className="nx-h">{tr("A seguir")}</span><span className="tiny dim">{tr("segure para mudar a ordem · deslize para remover")}</span></div>}
            <div className="group gl-group nx-list"><GestureList
              items={upNext}
              keyOf={(i) => `${session.exercises[i].name}#${i}`}
              render={item}
              onDelete={(k) => (stepOf(upNext[k]) ? toast(tr("Abra o aquecimento para tirar um item")) : removeWithUndo(upNext[k]))}
              onMove={(from, to) => {
                // ordem nova: feitos, o atual e "a seguir" na ordem escolhida (as séries vão junto; a etapa de mobilidade inteira)
                const order = [...finished.flatMap(expand).sort((a, b) => a - b), ...block, ...moveItem(upNext, from, to).flatMap(expand)];
                reorderSessionExercises(session, order).then(() => { if (cur != null) setOpenIdx(order.indexOf(cur)); }).catch(toastError);
              }}
            /></div>
            {finished.length > 0 && <div className="nx-h" style={{ margin: "8px 2px 0" }}>{tr("Feitos")}</div>}
            <div className="group gl-group nx-list"><GestureList items={finished} keyOf={(i) => `${session.exercises[i].name}#${i}`} render={item} onDelete={(k) => (stepOf(finished[k]) ? toast(tr("Abra o aquecimento para tirar um item")) : removeWithUndo(finished[k]))} /></div>
          </div>
        );
      })()}

      {session.exercises.length > 0 && (
        <button className="btn block" style={{ marginTop: 14 }} onClick={() => setAdding(true)}><Icon name="plus" size={16} /> {tr("Adicionar exercício")}</button>
      )}

      {session.exercises.length > 0 && settings?.liveNotify !== false && typeof Notification !== "undefined" && Notification.permission === "default" && (
        <div className="card row" style={{ marginTop: 12, gap: 10 }}>
          <Icon name="bolt" size={18} />
          <div className="grow small">{tr("Ver o treino e o descanso na barra de notificações quando sair do app?")}</div>
          <button className="btn sm primary" onClick={() => Notification.requestPermission().then(() => setSetting("liveNotify", Notification.permission === "granted")).catch(toastError)}>{tr("Ativar")}</button>
          <button className="btn sm ghost" onClick={() => setSetting("liveNotify", false).catch(toastError)}>{tr("Agora não")}</button>
        </div>
      )}

      <RestTimer
        rest={rest}
        onChange={setRest}
        vibrate={settings?.vibrate ?? true}
        sound={settings?.sound ?? true}
        onTimedDone={(setId, secs) => db.sets.update(setId, { reps: secs, auto: false }).catch(toastError)}
        full
        after={afterRest}
      />

      <ExercisePicker open={adding} multi onClose={() => setAdding(false)} onPick={addExercises} />

      <Sheet open={timerSheet} onClose={() => setTimerSheet(false)}>
        <div className="stack">
          <div className="title-md">{tr("Timer")}</div>
          <div className="small muted">{tr("Inicia um descanso avulso (vibra e toca no fim).")}</div>
          <div className="grid-3">
            {[30, 60, 90, 120, 180, 300].map((s) => (
              <button key={s} className="btn" onClick={() => { startRest(s, tr("Timer")); setTimerSheet(false); }}>{fmtRest(s)}</button>
            ))}
          </div>
          {rest && <button className="btn danger block" onClick={() => { setRest(null); setTimerSheet(false); }}>{tr("Parar timer atual")}</button>}
        </div>
      </Sheet>

      <Sheet open={swapFor !== null} onClose={() => setSwapFor(null)}>
        {swapFor !== null && <SwapSheet session={session} exOrder={swapFor} library={library ?? []} blocked={(n) => !!restrictionFor(restrictions, n, session.date)} onDone={() => setSwapFor(null)} />}
      </Sheet>

      <Sheet open={noteFor !== null} onClose={() => setNoteFor(null)}>
        {noteFor && <NoteSheet set={noteFor} canRemove={!noteFor.done && (byEx.get(noteFor.exOrder)?.length ?? 0) > 1} onDone={() => setNoteFor(null)} />}
      </Sheet>

      <Sheet open={howFor !== null} onClose={() => setHowFor(null)}>
        {howFor !== null && session.exercises[howFor] && (
          <div className="stack">
            <div className="title-md">{session.exercises[howFor].name}</div>
            {stepOf(howFor) && <div className="motion-card inline"><MotionView name={session.exercises[howFor].name} group={lib.get(session.exercises[howFor].name)?.group} muscles={lib.get(session.exercises[howFor].name)?.muscles} aspect={1.6} height3d={240} /></div>}
            <Suspense fallback={null}><HowTo name={session.exercises[howFor].name} /></Suspense>
          </div>
        )}
      </Sheet>

      <Sheet open={moreFor !== null} onClose={() => setMoreFor(null)}>
        {moreFor !== null && session.exercises[moreFor] && (
          <div className="stack">
            <div className="title-md">{session.exercises[moreFor].name}</div>
            <div className="group">
              {(() => {
                // Atmosfera: o que saiu da fileira de botões fica aqui
                const i = moreFor;
                const ex = session.exercises[i];
                const f = setInFocus(byEx.get(i) ?? [], pick);
                return <>
                  {!ex.skipped && ex.kind !== "cardio" && <button className="item" onClick={() => { setMoreFor(null); addSet(session, i).catch(toastError); }}><Icon name="plus" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{tr("Adicionar série")}</div></button>}
                  {f && ex.kind !== "cardio" && <button className="item" onClick={() => { setMoreFor(null); setNoteFor(f); }}><Icon name="edit" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{tr("Nota ou remover série")}</div></button>}
                  <button className="item" onClick={() => { setMoreFor(null); toggleSkip(i); }}><Icon name="skip" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{ex.skipped ? tr("Fazer") : tr("Pular")}</div></button>
                  {!ex.skipped && ex.kind !== "cardio" && <button className="item" onClick={() => { setMoreFor(null); setPainFor(i); }}><Icon name="alert" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{tr("Doeu aqui")}</div></button>}
                  <button className="item" onClick={() => { setMoreFor(null); toggleMove(); }}><Icon name="play" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{showMove ? tr("Esconder figura") : tr("Mostrar figura")}</div></button>
                </>;
              })()}
              <a className="item" href={href("exercicio", session.exercises[moreFor].name)}><Icon name="history" size={18} /><div className="grow t">{tr("Histórico do exercício")}</div><Icon name="chevron" size={16} /></a>
              <button className="item" style={{ color: "var(--danger)" }} onClick={() => { const i = moreFor; setMoreFor(null); setRemoveEx(i); }}><Icon name="trash" size={18} /><div className="grow t" style={{ textAlign: "left" }}>{tr("Remover exercício")}</div></button>
            </div>
          </div>
        )}
      </Sheet>

      <Sheet open={painFor !== null} onClose={() => setPainFor(null)}>
        {painFor !== null && session.exercises[painFor] && <PainHere session={session} name={session.exercises[painFor].name} onDone={() => setPainFor(null)} />}
      </Sheet>

      <Sheet open={removeEx !== null} onClose={() => setRemoveEx(null)} footer={
        <>
          <AsyncButton className="btn danger block" busyLabel={tr("Removendo…")} onClick={async () => { await removeExerciseFromSession(session, removeEx!); setRemoveEx(null); setOpenIdx(null); toast(tr("Exercício removido do treino")); }}>{tr("Remover do treino")}</AsyncButton>
          <button className="btn ghost block" onClick={() => setRemoveEx(null)}>{tr("Cancelar")}</button>
        </>
      }>
        {removeEx !== null && session.exercises[removeEx] && (
          <>
            <div className="title-md">{tr("Remover")} {session.exercises[removeEx].name}?</div>
            <p className="small muted">{tr("As séries dele neste treino serão apagadas. O plano não muda.")}</p>
          </>
        )}
      </Sheet>

      {finishing && <FinishSheet session={session} sets={sets} retro={retro} doneValues={done} onClose={() => setFinishing(false)} onDiscard={() => { setFinishing(false); setDiscarding(true); }} />}

      <Sheet open={discarding} onClose={() => setDiscarding(false)} footer={
        <>
          <AsyncButton className="btn danger block" busyLabel={tr("Descartando…")} onClick={async () => { await deleteSession(session.id); setRest(null); toast(tr("Treino descartado")); go("inicio"); }}>
            <Icon name="trash" size={16} /> {tr("Descartar treino")}
          </AsyncButton>
          <button className="btn ghost block" onClick={() => setDiscarding(false)}>{tr("Voltar ao treino")}</button>
        </>
      }>
        <div className="title-md">{tr("Descartar este treino?")}</div>
        <p className="small muted">{tr("Nada deste treino fica no histórico (")}{doneWork.length} {tr("séries marcadas serão apagadas).")}</p>
      </Sheet>
    </div>
  );
}

function summaryOf(list: SetEntry[], perSide?: boolean): string {
  const work = list.filter((s) => s.kind === "work");
  if (!work.length) return tr("sem séries");
  const reps = work.every((s) => s.targetReps === work[0].targetReps) ? `${work.length}×${work[0].targetReps || "?"}` : work.map((s) => s.targetReps).join("·");
  const kgs = work.map((s) => s.targetKg).filter((k): k is number => k != null);
  const top = kgs.length ? tr(" · {0} kg", fmtKg(Math.max(...kgs))) : "";
  return `${reps}${perSide ? "/lado" : ""}${top}`;
}

function Elapsed({ startedAt }: { startedAt: number }) {
  const now = useNow(1000);
  return <div className="clock" style={{ fontSize: 15 }}>{fmtClock(now - startedAt)}</div>;
}

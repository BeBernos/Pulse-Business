import { useState } from "react";
import { currentAccount } from "../../account";
import { ExThumb } from "../../components/ExThumb";
import { Icon } from "../../components/Icon";
import { AsyncButton, Sheet, Stepper, toast, toastError } from "../../components/ui";
import { db, type Exercise, type Pain, type Session, type SetEntry } from "../../db";
import { finishSession, removeSet, setSkipped, swapExercise } from "../../sessions";
import { restPush } from "../../push";
import { syncNow } from "../../sync";
import { useTrainingData } from "../../hooks";
import { personalRecords, strengthSets } from "../../lib/analytics";
import { fmtShort } from "../../lib/calendar";
import { avgRestSec, fmtDuration, fmtVolume, volume } from "../../lib/metrics";
import { suggestSubstitutes } from "../../lib/substitutes";
import { MEASURED, METRICS, type CardioMetric, type CardioValues } from "../../lib/cardio";
import { fmtKg, fmtMinutes, fmtRest } from "../../lib/prescription";
import { PAIN_LIMIT } from "../../lib/insights";
import { PainAreas } from "../../components/PainAreas";
import { go } from "../../router";
import { tr } from "../../i18n";
import { Term } from "../../components/Term";
import { REST_KEY } from "./restTimer";

/** Folhas do treino: trocar exercício, nota da série, "Doeu aqui" e Finalizar. */

const info0 = (library: Exercise[], name: string) => library.some((e) => e.name === name);

export function SwapSheet({ session, exOrder, library, blocked, onDone }: { session: Session; exOrder: number; library: Exercise[]; blocked: (name: string) => boolean; onDone: () => void }) {
  const ex = session.exercises[exOrder];
  const options = [...new Set([ex.plannedName, ex.sub].filter((n): n is string => !!n && (n === ex.plannedName || !blocked(n))))];
  const inSession = new Set(session.exercises.map((e) => e.name));
  const similar = suggestSubstitutes(info0(library, ex.plannedName) ? ex.plannedName : ex.name, library, new Set([...inSession, ...options, ...library.map((e) => e.name).filter(blocked)]));
  const info = new Map(library.map((e) => [e.name, e]));
  const pick = async (name: string) => { try { if (name !== ex.name) await swapExercise(session, exOrder, name); onDone(); } catch (e) { toastError(e); } };
  const row = (name: string, sub: string) => (
    <button key={name} className="item" onClick={() => pick(name)}>
      <ExThumb name={name} size={40} group={info.get(name)?.group} muscles={info.get(name)?.muscles} />
      <div className="grow" style={{ textAlign: "left", minWidth: 0 }}><div className="t">{name}</div><div className="s">{sub}</div></div>
      {name === ex.name && <Icon name="check" />}
    </button>
  );
  return (
    <div className="stack">
      <div className="title-md">{tr("Trocar exercício")}</div>
      <p className="small muted" style={{ margin: 0 }}>{tr("Aparelho ocupado? Escolha outro. As séries já preenchidas passam a contar para o escolhido; o plano não muda.")}</p>
      <div className="group">{options.map((name) => row(name, name === ex.plannedName ? tr("Do plano") : tr("Substituto do plano")))}</div>
      {similar.length > 0 && <>
        <div className="eyebrow" style={{ margin: "4px 2px 0" }}>{tr("Parecidos (mesmo músculo)")}</div>
        <div className="group">{similar.map((name) => row(name, [tr(info.get(name)?.equipment ?? ""), tr(info.get(name)?.pattern ?? "")].filter(Boolean).join(" · ")))}</div>
      </>}
    </div>
  );
}

export function NoteSheet({ set, canRemove, onDone }: { set: SetEntry; canRemove: boolean; onDone: () => void }) {
  const [note, setNote] = useState(set.note ?? "");
  const quick = [tr("Pegada fechada"), tr("Pegada aberta"), tr("Falhei"), tr("Fácil demais"), tr("Dor"), tr("Com ajuda"), tr("Cadência lenta")];
  return (
    <div className="stack">
      <div className="title-md">{tr("Série")} {set.kind === "warmup" ? tr("de aquecimento") : set.setIndex + 1}</div>
      <div className="row wrap" style={{ gap: 6 }}>{quick.map((q) => <button key={q} className="chip" onClick={() => setNote((n) => (n ? `${n}; ${q}` : q))}>{q}</button>)}</div>
      <input className="input" autoFocus value={note} onChange={(e) => setNote(e.target.value)} placeholder={tr("Ex.: fisgou no joelho na 3ª rep")} />
      <AsyncButton className="btn primary block" onClick={async () => { await db.sets.update(set.id, { note: note.trim() || undefined }); onDone(); }}>{tr("Salvar nota")}</AsyncButton>
      {canRemove && <AsyncButton className="btn danger block" onClick={async () => { await removeSet(set.id); onDone(); toast(tr("Série removida")); }}><Icon name="minus" size={16} /> {tr("Remover esta série")}</AsyncButton>}
    </div>
  );
}

/** Cardio marcado como feito: o que não foi digitado fica com a meta do plano (tempo etc.), menos o que só se mede (`MEASURED`). */
export function cardioDone(s: SetEntry, target: Session["exercises"][number]["cardio"] = {}): Partial<SetEntry> {
  const filled: CardioValues = { ...Object.fromEntries((Object.keys(METRICS) as CardioMetric[]).filter((k) => target[k] != null && !MEASURED.includes(k)).map((k) => [k, target[k]])), ...s.cardio };
  return { done: true, completedAt: Date.now(), cardio: filled, reps: filled.min != null ? Math.round(filled.min) : null };
}

const FATIGUE = ["😌", "🙂", "😐", "😮‍💨", "🥵"];

export function FinishSheet({ session, sets, retro, doneValues, onClose, onDiscard }: { session: Session; sets: SetEntry[]; retro: boolean; doneValues: (s: SetEntry) => Partial<SetEntry>; onClose: () => void; onDiscard: () => void }) {
  const [fatigue, setFatigue] = useState<number | undefined>(session.fatigue);
  const [notes, setNotes] = useState(session.notes ?? "");
  const [pains, setPains] = useState<Pain[]>(() => {
    const marked = session.pains ?? [];
    const before = session.checkin?.pain;
    return before && !marked.some((p) => p.area === before.area) ? [...marked, before] : marked;
  });
  const [duration, setDuration] = useState(session.estimatedMin ?? 60);
  const data = useTrainingData();
  const done = strengthSets(sets, [session]);
  const pending = sets.filter((s) => !s.done && s.kind === "work" && !session.exercises[s.exOrder]?.skipped).length;
  // conferir o que ficou sem marcar (pedido do Rafael, 14/12): por exercício, "Fiz" marca com os números da tela, "Não fiz" deixa de fora
  const [left, setLeft] = useState<ReadonlySet<number>>(new Set());
  const unmarked = session.exercises
    .map((e, i) => ({ i, name: e.name, todo: sets.filter((s) => s.exOrder === i && !s.done && s.kind === "work") }))
    .filter((x) => x.todo.length && !session.exercises[x.i].skipped && !left.has(x.i));
  // o que era do plano e saiu hoje: nada some sem aparecer aqui (24/12). Vetado/suspenso já estava fora de propósito.
  const out = session.exercises.map((e, i) => ({ e, i })).filter(({ e }) => e.skipped && !e.restricted && e.block !== "warmup" && e.block !== "cooldown");
  // recordes deste treino, comparando com o histórico (a sessão atual entra como se já estivesse finalizada)
  const prs = data
    ? personalRecords([...data.sessions, { ...session, id: session.id }] as never, [...data.sets, ...done] as never).filter((p) => p.sessionId === session.id)
    : [];
  const togglePain = (area: string) => setPains((p) => (p.some((x) => x.area === area) ? p.filter((x) => x.area !== area) : [...p, { area, intensity: 3 }]));

  return (
    <Sheet open onClose={onClose} footer={
      <>
        <AsyncButton className="btn primary lg block" busyLabel={tr("Salvando…")} disabled={!sets.some((x) => x.done) && !notes.trim()} onClick={async () => {
          await finishSession(session.id, { fatigue, notes: notes.trim() || undefined, pains }, retro ? duration : undefined);
          try { localStorage.removeItem(REST_KEY); } catch { /* sem armazenamento */ }
          restPush(null);
          if (currentAccount()) syncNow().catch(() => undefined); // o resumo mostra se já chegou à nuvem
          toast(prs.length ? tr("Treino salvo · {0} recorde{1} 🏆", prs.length, prs.length > 1 ? "s" : "") : tr("Treino salvo 💪"));
          go("resumo", session.id);
        }}>
          <Icon name="check" /> {tr("Salvar treino")}
        </AsyncButton>
        <div className="row">
          <button className="btn ghost grow" onClick={onClose}>{tr("Continuar treinando")}</button>
          <button className="btn danger grow" onClick={onDiscard}><Icon name="trash" size={16} /> {tr("Descartar")}</button>
        </div>
      </>
    }>
      <div className="stack" style={{ gap: 16 }}>
        <div>
          <div className="eyebrow">{session.dayKey} · {session.dayName} · {fmtShort(session.date)}</div>
          <div className="title-lg">{tr("Finalizar treino")}</div>
        </div>
        <div className="grid-3">
          <div className="stat"><div className="v" style={{ fontSize: 20 }}>{retro ? fmtMinutes(duration) : fmtDuration(Date.now() - session.startedAt)}</div><div className="l">{tr("Duração")}</div></div>
          <div className="stat"><div className="v" style={{ fontSize: 20 }}>{done.length}</div><div className="l">{tr("Séries")}</div></div>
          <div className="stat"><div className="v" style={{ fontSize: 20 }}>{fmtVolume(volume(done))}</div><div className="l"><Term id="volume">{tr("Volume")}</Term></div></div>
        </div>
        {!retro && <TimeVsPlan estimatedMin={session.estimatedMin} realMs={Date.now() - session.startedAt} restSec={avgRestSec(sets.filter((s) => !s.mode))} />}
        {retro && <div className="field"><span>{tr("Quanto tempo durou? (min)")}</span><Stepper label={tr("Quanto tempo durou? (min)")} value={duration} step={5} min={5} max={300} onChange={setDuration} /></div>}
        {prs.length > 0 && (
          <div className="card" style={{ borderColor: "rgba(245,185,66,.4)" }}>
            <div className="row bold" style={{ gap: 6, color: "var(--amber)" }}><Icon name="trophy" size={18} /> {prs.length} {tr("recorde")}{prs.length > 1 ? "s" : ""} {tr("neste treino")}</div>
            {prs.map((p) => <div key={p.exercise} className="small" style={{ marginTop: 6 }}>{p.exercise}: <b>{p.kg != null ? fmtKg(p.kg) : tr("PC")} {tr("×")} {p.reps}</b></div>)}
          </div>
        )}
        {unmarked.length > 0 && (
          <div className="card stack fin-check" style={{ gap: 10 }}>
            <div className="row bold small" style={{ gap: 6, color: "var(--amber)" }}><Icon name="alert" size={16} /> {tr("Ficou série sem marcar. Confere?")}</div>
            {unmarked.map((x) => (
              <div key={x.i} className="row" style={{ gap: 10, alignItems: "flex-start" }}>
                <ExThumb name={x.name} size={36} />
                <div className="grow stack" style={{ minWidth: 0, gap: 6 }}>
                  <div className="small">{x.name}</div>
                  <div className="row" style={{ gap: 6 }}>
                    <span className="tiny muted grow">{tr("{0} sem marcar", x.todo.length === 1 ? tr("1 série") : tr("{0} séries", x.todo.length))}</span>
                    <button className="btn sm" onClick={() => {
                      const did = x.todo.map((s) => ({ s, v: s.mode === "cardio" ? cardioDone(s, session.exercises[x.i].cardio) : doneValues(s) }));
                      // série sem número nenhum não vira feita: volta ao treino para preencher
                      if (did.some(({ s, v }) => !s.mode && v.reps == null)) return toast(tr("Preencha as repetições (e a carga) antes de concluir"));
                      db.transaction("rw", db.sets, () => Promise.all(did.map(({ s, v }) => db.sets.update(s.id, v)))).catch(toastError);
                    }}>{tr("Fiz")}</button>
                    <button className="btn sm ghost" onClick={() => setLeft((l) => new Set(l).add(x.i))}>{tr("Não fiz")}</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
        {out.length > 0 && (
          <div className="card stack fin-check" style={{ gap: 10 }}>
            <div className="bold small">{tr("Fora do treino de hoje")}</div>
            {out.map(({ e, i }) => (
              <div key={i} className="row" style={{ gap: 10 }}>
                <ExThumb name={e.name} size={36} />
                <div className="grow stack" style={{ minWidth: 0, gap: 4 }}>
                  <div className="small">{e.name}</div>
                  {e.priority && <div className="tiny" style={{ color: "var(--amber)" }}>{tr("Era prioridade")}</div>}
                </div>
                <button className="btn sm" onClick={() => { setSkipped(session, i, false).then(onClose).catch(toastError); }}>{tr("Pôr de volta")}</button>
              </div>
            ))}
          </div>
        )}
        {pending > 0 && !unmarked.length && <div className="alert small"><Icon name="info" size={16} /> {pending} {tr("séries não marcadas ficam de fora do registro.")}</div>}
        {!done.length && <div className="alert danger small"><Icon name="alert" size={16} /> {tr("Nenhuma série marcada. Marque as séries feitas (✓) ou descarte o treino.")}</div>}

        <div className="field">
          <span>{tr("Como foi? (fadiga geral)")}</span>
          <div className="faces">{FATIGUE.map((f, i) => <button key={i} aria-pressed={fatigue === i + 1} onClick={() => setFatigue(i + 1)} aria-label={tr("Fadiga {0} de 5", i + 1)}>{f}</button>)}</div>
        </div>
        <div className="field">
          <span>{tr("Dor ou desconforto?")}</span>
          <div className="row wrap" style={{ gap: 8 }}><PainAreas on={(a) => pains.some((p) => p.area === a)} onToggle={togglePain} /></div>
          {pains.map((p, i) => (
            <div key={`${p.area}|${p.exercise}`} className="card tight stack" style={{ gap: 8 }}>
              <div className="row between small"><span><b>{tr(p.area)}</b>{p.exercise && <span className="muted"> · {p.exercise}</span>}</span><span className="num">{p.intensity}/10</span></div>
              <input type="range" min={0} max={10} value={p.intensity} onChange={(e) => setPains((ps) => ps.map((x, j) => (j === i ? { ...x, intensity: +e.target.value } : x)))} style={{ accentColor: "var(--accent)" }} />
              <input className="input" placeholder={tr("Onde/como? (ex.: parte central, fisgou aos 85 kg)")} value={p.note ?? ""} onChange={(e) => setPains((ps) => ps.map((x, j) => (j === i ? { ...x, note: e.target.value } : x)))} />
            </div>
          ))}
        </div>
        <label className="field">
          <span>{tr("Notas")}</span>
          <textarea className="input" style={{ minHeight: 80 }} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder={tr("Algo para o Claude saber?")} />
        </label>
      </div>
    </Sheet>
  );
}

/** "Doeu aqui": região e intensidade, presas ao exercício. Volta na próxima vez que ele aparecer. */
export function PainHere({ session, name, onDone }: { session: Session; name: string; onDone: () => void }) {
  const old = session.pains?.find((p) => p.exercise === name);
  const [area, setArea] = useState(old?.area);
  const [n, setN] = useState(old?.intensity ?? 3);
  const save = async (pain?: Pain) => {
    await db.sessions.update(session.id, { pains: [...(session.pains ?? []).filter((p) => p.exercise !== name), ...(pain ? [pain] : [])] });
    onDone();
  };
  return (
    <div className="stack ci">
      <div><div className="title-md">{tr("Doeu aqui")}</div><div className="small muted">{name}</div></div>
      <div className="row wrap" style={{ gap: 6 }}><PainAreas on={(a) => a === area} onToggle={setArea} /></div>
      <div className="ci-scale">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => <button key={v} className={v > PAIN_LIMIT ? "hi" : ""} aria-pressed={n === v} aria-label={tr("Dor {0} de 10", v)} onClick={() => setN(v)}>{v}</button>)}
      </div>
      <div className="small muted">{n > PAIN_LIMIT ? tr("Acima de {0}: pare ou troque o exercício hoje. Na próxima vez, o treinador propõe carga menor.", PAIN_LIMIT) : tr("Até {0} dá para seguir. O aviso volta na próxima vez.", PAIN_LIMIT)}</div>
      <AsyncButton className="btn primary block" disabled={!area} onClick={() => save({ ...(old?.note && { note: old.note }), area: area!, intensity: n, exercise: name })}>{tr("Salvar")}</AsyncButton>
      {old && <button className="btn ghost block" onClick={() => save().catch(toastError)}>{tr("Tirar a marca")}</button>}
    </div>
  );
}

/** Real × estimado + descanso médio real: mostra para onde o tempo do treino está indo. */
export function TimeVsPlan({ estimatedMin, realMs, restSec }: { estimatedMin?: number; realMs: number; restSec: number | null }) {
  if (!estimatedMin && restSec == null) return null;
  const realMin = Math.round(realMs / 60000);
  const over = estimatedMin ? realMin - estimatedMin : 0;
  return (
    <div className="card tight row small" style={{ gap: 14, flexWrap: "wrap" }}>
      {estimatedMin ? (
        <span>{tr("Estimado")} <b className="num">~{fmtMinutes(estimatedMin)}</b>{over > 10 && <span className="tag warn" style={{ marginLeft: 6 }}>+{fmtMinutes(over)}</span>}</span>
      ) : null}
      {restSec != null && <span>{tr("Descanso médio real")} <b className="num">{fmtRest(restSec)}</b></span>}
    </div>
  );
}

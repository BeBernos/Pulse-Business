import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/Icon";
import { toastError } from "../../components/ui";
import { db, type SetEntry } from "../../db";
import { fmtReps } from "../../lib/analytics";
import { MACHINE_METRICS, METRICS, type CardioMachine, type CardioMetric } from "../../lib/cardio";
import { fmtKg, timedSeconds } from "../../lib/prescription";
import { tr } from "../../i18n";
import { Term } from "../../components/Term";

/** Peças da série da vez: números grandes, tabela, cardio e o campo numérico. */

export function ProgressDot({ done, total }: { done: number; total: number }) {
  const r = 16;
  const c = 2 * Math.PI * r;
  const pct = total ? done / total : 0;
  const full = total > 0 && done === total;
  return (
    <div style={{ position: "relative", width: 40, height: 40, flex: "none" }}>
      <svg width="40" height="40" viewBox="0 0 40 40" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="20" cy="20" r={r} fill={full ? "var(--accent)" : "none"} stroke="rgba(255,255,255,.08)" strokeWidth="3.5" />
        {!full && <circle cx="20" cy="20" r={r} fill="none" stroke="var(--accent)" strokeWidth="3.5" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} strokeLinecap="round" />}
      </svg>
      <span className="num" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", fontSize: 11.5, fontWeight: 800, color: full ? "#fff" : "var(--text-2)" }}>
        {full ? <Icon name="check" size={18} stroke={3} /> : `${done}/${total}`}
      </span>
    </div>
  );
}

/** Cardio: uma sessão com as métricas do aparelho (meta do plano como dica). */
export function CardioPanel({ s, machine, target, onToggle }: { s: SetEntry; machine: CardioMachine; target?: Partial<Record<CardioMetric, number>> & { zone?: string }; onToggle: () => void }) {
  const metrics = MACHINE_METRICS[machine];
  const save = (k: CardioMetric, v: number | null) => {
    const next = { ...s.cardio };
    if (v == null) delete next[k];
    else next[k] = v;
    db.sets.update(s.id, { cardio: next }).catch(toastError);
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      {target?.zone && <div className="small" style={{ color: "var(--amber)" }}>{tr("Meta:")} {target.zone}</div>}
      <div className="cardio-grid">
        {metrics.map((k) => (
          <label key={k} className={`cardio-field ${s.done ? "row-done" : ""}`}>
            <span className="tiny muted">{tr(METRICS[k].label)}{METRICS[k].unit ? ` (${METRICS[k].unit})` : ""}</span>
            <NumInput value={s.cardio?.[k] ?? null} placeholder={target?.[k] != null ? String(target[k]).replace(".", ",") : "—"} decimal={METRICS[k].decimal} onCommit={(v) => save(k, v)} />
          </label>
        ))}
      </div>
      <button className={`btn ${s.done ? "" : "primary"} block`} onClick={onToggle}>
        <Icon name="check" size={18} stroke={3} /> {s.done ? tr("Feito — desmarcar") : tr("Concluir cardio")}
      </button>
    </div>
  );
}

const fmtSet = (x: SetEntry) => `${x.kg != null ? fmtKg(x.kg) : tr("PC")}×${fmtReps(x)}`;

/** A série dos números grandes: a escolhida, senão a primeira por fazer, senão a última. */
export function setInFocus(list: SetEntry[], pick: string | null): SetEntry | undefined {
  return list.find((x) => x.id === pick) ?? list.find((x) => !x.done) ?? list.at(-1);
}

/** A série da vez em números enormes no meio, ± embaixo (para usar entre as séries, sem mirar em campo pequeno). */
export function SetFocus({ list, fill, kgStep, plates, onToggle, onTimer, noRir, goal, pick, onPick }: {
  noRir?: boolean;
  /** Meta de reps de cada série de trabalho (treinador). */
  goal?: number[];
  pick: string | null;
  onPick: (id: string | null) => void;
  list: SetEntry[];
  /** barra: 5 kg (a menor anilha é 2,5 de cada lado) */
  kgStep: number;
  fill: (s: SetEntry) => { kg: number | null; reps: number | null; rir: number | null };
  plates: (kg: number) => React.ReactNode;
  onToggle: (s: SetEntry, extra?: number) => void;
  onTimer: (secs: number, label: string, setId: string) => void;
}) {
  const setPick = onPick;
  let w = 0;
  let k = 0;
  const items = list.map((s) => {
    const label = s.kind === "warmup" ? `A${++w}` : String(++k);
    return { s, label };
  });
  const focus = setInFocus(list, pick);
  const cur = items.find((x) => x.s === focus);
  if (!cur) return null;
  const { s, label } = cur;
  const { kg, reps, rir } = fill(s);
  const secs = timedSeconds(s.targetReps);
  const save = (patch: Partial<SetEntry>) => db.sets.update(s.id, { ...patch, auto: s.done ? undefined : false }).catch(toastError);
  const aim = s.kind === "work" ? goal?.[Number(label) - 1] : undefined;
  const target = aim ? tr("{0} reps", aim) : [s.targetKg != null ? `${fmtKg(s.targetKg)} kg` : null, s.targetReps ? `${s.targetReps}${secs ? " s" : ""}` : null].filter(Boolean).join(" × ");
  return (
    <div className="sf sf-lg">
      <div className="sf-big">
        {!s.mode && <BigNum key={`kg-${s.id}`} label={tr("kg")} value={kg} step={kgStep} decimal onChange={(v) => save({ kg: v })} stack />}
        {!s.mode && <i>×</i>}
        <BigNum key={`r-${s.id}`} label={secs ? tr("segundos") : tr("reps")} value={reps} step={1} onChange={(v) => save({ reps: v })} stack />
      </div>
      <div className="sf-sub small muted">
        {s.kind === "warmup" ? tr("Aquecimento {0}", label) : tr("Série {0} de {1}", label, k)}
        {target && <> · <span className="num">{tr("Meta")} {target}</span></>}
        {s.kind === "warmup" && <> · {tr("não conta no volume")}</>}
      </div>
      {kg != null && !s.mode && plates(kg)}
      {s.kind === "work" && !s.mode && !noRir && (
        <div className="sf-rir" role="group" aria-label={tr("RIR")}>
          <span className="tiny muted"><Term id="rir">{tr("RIR")}</Term></span>
          {[0, 1, 2, 3, 4].map((r) => <button key={r} aria-pressed={rir === r} onClick={() => save({ rir: s.rir === r ? null : r })}>{r}</button>)}
        </div>
      )}
      {s.kind === "work" && !s.mode && !noRir && !s.done && rir == null && list.findLast((x) => x.kind === "work" && x.done && x.setIndex < s.setIndex)?.rir === 0 && <div className="tiny muted center">{tr("A anterior foi até a falha. Quantas sobraram nesta?")}</div>}
      {secs != null && secs > 0 && !s.done && <button className="btn block" onClick={() => onTimer(secs, label, s.id)}><Icon name="stopwatch" size={16} /> {secs} {tr("s")}</button>}
      <div className="sf-go">
        <button className={`btn lg grow sf-check ${s.done ? "" : "primary"}`} onClick={() => { setPick(null); onToggle(s); }}>
          <Icon name="check" size={22} stroke={3} /> {s.done ? tr("Feita — desmarcar") : tr("Concluir série")}
        </button>
        {!s.done && s.kind === "work" && !s.mode && !secs && s.auto !== false && reps != null && (
          <button className="btn lg sf-plus" onClick={() => { setPick(null); onToggle(s, 1); }} aria-label={tr("Concluir com {0} reps", reps + 1)}>{tr("+1 rep")}</button>
        )}
      </div>
    </div>
  );
}

/** Atmosfera: tabela limpa das séries (só números); tocar numa linha leva a série para os números grandes. */
export function SetTable({ list, prev, fill, focus, onPick, noRir }: { list: SetEntry[]; prev: SetEntry[]; fill: (s: SetEntry) => { kg: number | null; reps: number | null; rir: number | null }; focus?: string; onPick: (id: string) => void; noRir?: boolean }) {
  let w = 0;
  let k = 0;
  const rows = list.map((s) => ({ s, f: fill(s) }));
  // RIR só aparece quando alguma série tem (feito ou herdado): coluna de "·" não diz nada
  const rirCol = !noRir && rows.some(({ s, f }) => s.kind === "work" && !s.mode && f.rir != null);
  return (
    <div className={`set-tab${rirCol ? "" : " no-rir"}`} role="table" aria-label={tr("Séries")}>
      <div className="tr th" role="row"><span>{tr("Série")}</span><span>{tr("kg")}</span><span>{tr("Reps")}</span>{rirCol && <span>{tr("RIR")}</span>}<span>{tr("Anterior")}</span></div>
      {rows.map(({ s, f: { kg, reps, rir } }) => {
        const label = s.kind === "warmup" ? `A${++w}` : String(++k);
        const p = s.kind === "work" ? prev[k - 1] : undefined;
        return (
          <button key={s.id} role="row" className={`tr${s.kind === "warmup" ? " w" : ""}${s.done ? " ok" : ""}${s.id === focus ? " now" : ""}`} onClick={() => onPick(s.id)} aria-label={tr("Série {0}", label)}>
            <span>{label}{s.done && <i> {s.auto ? "=" : "✓"}</i>}{s.note && <i> ✎</i>}</span>
            <span>{s.mode ? "—" : kg != null ? fmtKg(kg) : "—"}</span>
            <span>{reps ?? s.targetReps ?? "—"}</span>
            {rirCol && <span>{s.kind === "warmup" || s.mode ? "" : rir ?? ""}</span>}
            <span>{p ? fmtSet(p) : ""}</span>
          </button>
        );
      })}
      {list.some((s) => s.done && s.auto) && <div className="tiny muted set-auto">{tr("= concluída sem mexer nos números")}</div>}
    </div>
  );
}

function BigNum({ label, value, step, decimal, onChange, stack }: { label: string; value: number | null; step: number; decimal?: boolean; onChange: (v: number | null) => void; stack?: boolean }) {
  const by = (d: number) => onChange(Math.max(0, Math.round(((value ?? 0) + d) * 100) / 100));
  if (stack) return (
    <div className="sf-field stack">
      <NumInput value={value} placeholder="—" decimal={decimal} onCommit={onChange} />
      <span className="tiny muted">{label}</span>
      <div className="pm">
        <button aria-label={tr("Diminuir")} onClick={() => by(-step)}>−</button>
        <button aria-label={tr("Aumentar")} onClick={() => by(step)}>+</button>
      </div>
    </div>
  );
  return (
    <div className="sf-field">
      <span className="tiny muted">{label}</span>
      <div className="sf-row">
        <button aria-label={tr("Diminuir")} onClick={() => by(-step)}>−</button>
        <NumInput value={value} placeholder="—" decimal={decimal} onCommit={onChange} />
        <button aria-label={tr("Aumentar")} onClick={() => by(step)}>+</button>
      </div>
    </div>
  );
}

/**
 * Campo numérico das séries. Grava 0,6 s depois de parar de digitar e ao sair do campo (não a cada tecla:
 * cada gravação redesenha o treino). Ao focar, rola o campo para o meio da tela, acima do teclado.
 */
export function NumInput({ value, placeholder, decimal, disabled, onCommit }: { value: number | null; placeholder: string; decimal?: boolean; disabled?: boolean; onCommit: (v: number | null) => void }) {
  const shown = value == null ? "" : decimal ? fmtKg(value) : String(value);
  const [text, setText] = useState(shown);
  const focused = useRef(false);
  const timer = useRef<number | null>(null);
  const pending = useRef<string | null>(null);
  const commitRef = useRef(onCommit);
  commitRef.current = onCommit;
  useEffect(() => {
    if (!focused.current && pending.current === null) setText(shown);
  }, [shown]);
  const flush = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
    const t = pending.current;
    pending.current = null;
    if (t === null) return;
    const n = t.trim() === "" ? null : Number(t.replace(",", "."));
    if (n === null || (n >= 0 && n < 10_000)) commitRef.current(n === null || decimal ? n : Math.round(n));
    else setText(shown); // letra, negativo ou número absurdo: volta o que estava
  };
  const flushRef = useRef(flush);
  flushRef.current = flush;
  useEffect(() => () => flushRef.current(), []);
  return (
    <input
      inputMode={decimal ? "decimal" : "numeric"}
      enterKeyHint="next"
      value={text}
      placeholder={placeholder}
      disabled={disabled}
      onFocus={(e) => {
        focused.current = true;
        const el = e.target;
        el.select();
        // o teclado leva ~0,3 s para abrir; depois disso o campo vai para o meio da área visível
        window.setTimeout(() => document.activeElement === el && el.scrollIntoView({ block: "center", behavior: "smooth" }), 350);
      }}
      onBlur={() => { focused.current = false; flush(); }}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      onChange={(e) => {
        setText(e.target.value);
        pending.current = e.target.value;
        if (timer.current) window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => flushRef.current(), 600);
      }}
    />
  );
}

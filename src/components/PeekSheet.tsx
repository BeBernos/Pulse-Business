import { useEffect, useRef, useState, type CSSProperties } from "react";
import { dayColor } from "../db";
import { tr } from "../i18n";
import { addDays, fmtLong, weekLabel } from "../lib/calendar";
import type { Peek, PeekRow } from "../lib/peek";
import type { Plan } from "../lib/plan";
import { fmtKg, fmtRest } from "../lib/prescription";
import { videoUrl } from "../lib/videos";
import { href } from "../router";
import { BodyFigure } from "./BodyFigure";
import { ExThumb } from "./ExThumb";
import { ExVideo } from "./ExVideo";
import { Icon } from "./Icon";
import { MotionFigure } from "./MotionFigure";
import { SplitLegend } from "./MuscleLegend";

export const dayTint = (plan: Plan, p: Peek) => ({ ["--accent" as string]: dayColor(plan, p.day), ["--day" as string]: dayColor(plan, p.day) }) as CSSProperties;

/** "Hoje", "Amanhã" ou a data; treino sem dia na agenda diz isso. */
export const whenLabel = (date: string | undefined, today: string) =>
  !date ? tr("sem dia fixo") : date === today ? tr("Hoje") : date === addDays(today, 1) ? tr("Amanhã") : fmtLong(date);

/** Linha do exercício: miniatura, séries × reps e a carga (com a diferença da última vez). */
export function PeekLine({ r, onClick, open }: { r: PeekRow; onClick: () => void; open?: boolean }) {
  return (
    <button className={`pk-ex${r.blocked ? " off" : ""}`} onClick={onClick} aria-expanded={open}>
      <ExThumb name={r.ex.name} size={48} />
      <span>
        <span className="n">{r.ex.name}</span>
        <span className="d"><span className="num">{r.sets} × {r.reps}</span>{r.ex.perSide ? ` ${tr("/lado")}` : ""}{r.ex.superset ? ` · ${tr("superset")}` : ""}{r.blocked ? ` · ${tr("suspenso")}` : ""}</span>
      </span>
      <span className="pk-load">
        {r.kg ? <b>{fmtKg(r.kg)}<i>kg</i></b> : <b className="bw">{tr("PC")}</b>}
        {r.diff !== 0 && <em className={r.diff > 0 ? "up" : "down"}>{r.diff > 0 ? "+" : "−"}{fmtKg(Math.abs(r.diff))}</em>}
      </span>
    </button>
  );
}

/** Espiada: o treino inteiro, sem começar nada. As setas andam pela fila. */
export function PeekSheet({ plan, planId, list, at, today, onGo, onClose, onStart, startLabel }: {
  plan: Plan; planId: string; list: Peek[]; at: number; today: string;
  onGo: (at: number) => void; onClose: () => void; onStart: (key: string) => void; startLabel: string;
}) {
  const p = list[at];
  const [ex, setEx] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setEx(null);
    body.current?.scrollTo(0, 0);
  }, [at]);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden"; // a lista de trás não rola junto
    return () => {
      document.body.style.overflow = overflow;
      before?.focus?.({ preventScroll: true });
    };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="pk" ref={box} tabIndex={-1} style={dayTint(plan, p)} role="dialog" aria-modal="true" aria-label={tr("Espiar {0}", p.day.name)}>
        <div className="pk-bar">
          <button className="icon-btn" onClick={onClose} aria-label={tr("Fechar")}><Icon name="close" /></button>
          <div className="small">{tr("Só espiando")} <span className="muted">· {tr("nada começa")}</span></div>
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn" disabled={at === 0} onClick={() => onGo(at - 1)} aria-label={tr("Treino anterior")}><Icon name="back" /></button>
            <button className="icon-btn" disabled={at === list.length - 1} onClick={() => onGo(at + 1)} aria-label={tr("Próximo treino")}><Icon name="chevron" /></button>
          </div>
        </div>
        <div className="pk-body" ref={body}>
          <div className="pk-when">{whenLabel(p.date, today)}{p.date && p.date <= addDays(today, 1) ? `, ${fmtLong(p.date)}` : ""} · {weekLabel(plan, p.week)}</div>
          <h2>{p.day.name}</h2>
          {p.day.focus && <div className="small muted" style={{ marginTop: 6 }}>{p.day.focus}</div>}
          <div className="atmos-stats">
            <div><b className="num">{p.minutes}<i>min</i></b><span>{tr("previsto")}</span></div>
            <div><b className="num">{p.sets}</b><span>{tr("séries")}</span></div>
            <div><b className="num">{p.main.length}</b><span>{tr("exercícios")}</span></div>
          </div>
          {p.heat.size > 0 && (
            <>
              <div className="pk-figs"><BodyFigure side="front" heat={p.heat} width={104} decorative /><BodyFigure side="back" heat={p.heat} width={104} decorative /></div>
              <SplitLegend split={p.split} />
            </>
          )}
          {p.warmup.length > 0 && (
            <details className="pk-fold">
              <summary><span>{tr("Aquecimento")}</span><span className="small muted"><span className="num">{p.warmup.length}</span> {tr("exercícios")}</span></summary>
              {p.warmup.map((e, i) => <div key={i} className="pk-mini"><ExThumb name={e.name} size={36} /><span className="grow">{e.name}</span><span className="num muted">{e.sets} × {e.reps}{e.perSide ? tr("/lado") : ""}</span></div>)}
            </details>
          )}
          <div className="pk-list">
            {p.main.map((r, i) => {
              const id = `${i}-${r.ex.name}`;
              const src = videoUrl(r.ex.name);
              const figure = <MotionFigure name={r.ex.name} />;
              return (
                <div key={id}>
                  <PeekLine r={r} open={ex === id} onClick={() => setEx(ex === id ? null : id)} />
                  {ex === id && (
                    <div className="pk-more">
                      {src ? <ExVideo name={r.ex.name} src={src} fallback={figure} /> : figure}
                      <dl>
                        {r.last && <div><dt>{tr("Última vez")}</dt><dd className="num">{r.last}</dd></div>}
                        {r.ramp && <div><dt>{tr("Rampa")}</dt><dd className="num">{r.ramp}</dd></div>}
                        {r.ex.rir && <div><dt>{tr("Reps na reserva")}</dt><dd className="num">{r.ex.rir}</dd></div>}
                        {r.ex.restSec > 0 && <div><dt>{tr("Descanso")}</dt><dd className="num">{fmtRest(r.ex.restSec)}</dd></div>}
                        {r.ex.handle && <div><dt>{tr("Puxador")}</dt><dd>{r.ex.handle}</dd></div>}
                        {r.ex.sub && <div><dt>{tr("Se estiver ocupado")}</dt><dd>{r.ex.sub}</dd></div>}
                      </dl>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {p.after.map((e, i) => <div key={i} className="pk-mini solo"><ExThumb name={e.name} size={36} /><span className="grow">{e.name}</span><span className="num muted">{e.cardio ? (e.cardio.min ? `${e.cardio.min} min` : e.reps) : `${e.reps}${e.perSide ? ` ${tr("/lado")}` : ""}`}</span></div>)}
          <p className="small muted">{tr("Cargas que o treinador sugere hoje. O check-in na hora ainda pode mudar.")}</p>
          <a className="btn ghost sm block" href={href("treinos", "dia", planId, p.day.key, p.week)}><Icon name="edit" size={16} /> {tr("Editar este treino")}</a>
        </div>
        <div className="pk-foot"><button className="btn block" onClick={() => onStart(p.day.key)}>{startLabel}</button></div>
      </div>
    </>
  );
}

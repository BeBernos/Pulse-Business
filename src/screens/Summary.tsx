import { useLiveQuery } from "dexie-react-hooks";
import { BodyFigure } from "../components/BodyFigure";
import { Icon } from "../components/Icon";
import { currentAccount } from "../account";
import { db, type Session, type SetEntry } from "../db";
import { useActivePlan, useLibrary, useRestrictions, useTrainingData } from "../hooks";
import { tr } from "../i18n";
import { doneMuscleVolume, personalRecords, strengthSets } from "../lib/analytics";
import { addDays, fmtLong, fmtShort, scheduledDay, weekOf } from "../lib/calendar";
import { nextTargets, workHistory } from "../lib/coach";
import { doneSetsByExercise, muscleHeat } from "../lib/heat";
import { e1rm, volume } from "../lib/metrics";
import { MUSCLES } from "../lib/muscles";
import { fmtKg, restrictionFor } from "../lib/prescription";
import { go, href } from "../router";
import { syncNow } from "../sync";
import { useSync } from "./Pulso";

/** Fim de treino: músculos trabalhados, números do dia, comparação com o último treino igual, recordes e sequência. */
export function Summary({ id }: { id: string }) {
  const session = useLiveQuery(() => db.sessions.get(id), [id]);
  const data = useTrainingData();
  const library = useLibrary();
  const all = useLiveQuery(() => db.sets.where({ sessionId: id }).toArray(), [id]);
  const stored = useActivePlan();
  const restrictions = useRestrictions(stored);
  if (session === undefined || !data || !library || !all || stored === undefined) return <div className="screen full" />;
  if (!session) return <div className="screen full"><button className="btn block" style={{ marginTop: 24 }} onClick={() => go("inicio")}>{tr("Voltar ao início")}</button></div>;
  const lib = new Map(library.map((e) => [e.name, e.muscles]));
  const sets = data.sets.filter((s) => s.sessionId === session.id);
  const work = sets.filter((s) => s.done && s.kind === "work" && !s.mode);
  const heat = muscleHeat([...doneSetsByExercise(sets)].map(([n, k]) => ({ muscles: lib.get(n), sets: k })));
  const tonnage = volume(work);
  // último treino do mesmo dia do plano (A com A, B com B…)
  const prev = data.sessions.filter((s) => s.id !== session.id && s.dayKey === session.dayKey && !s.freestyle && s.startedAt < session.startedAt).sort((a, b) => b.startedAt - a.startedAt)[0];
  const prevT = prev ? volume(data.sets.filter((s) => s.sessionId === prev.id && s.done && s.kind === "work" && !s.mode)) : 0;
  // séries planejadas (sem as puladas): a comparação de volume só vale com o treino quase completo
  const planned = strengthSets(all.map((s) => ({ ...s, done: true })), [session]).filter((s) => !session.exercises[s.exOrder]?.skipped).length;
  const complete = planned ? work.length / planned : 1;
  const pct = prevT > 0 && complete >= 0.8 ? Math.round(((tonnage - prevT) / prevT) * 100) : null;
  const prs = personalRecords(data.sessions as never, data.sets as never).filter((p) => p.sessionId === session.id);
  const ms = (session.endedAt ?? Date.now()) - session.startedAt;

  // igual ao protótipo da Atmosfera (rodada 3): toneladas grandes, destaque com a linha do 1RM, recordes e séries por músculo
  const best = work.reduce<{ name: string; kg: number; reps: number; v: number } | null>((b, x) => {
    const v = x.kg && x.reps ? e1rm(x.kg, x.reps, x.rir) : 0;
    return v > (b?.v ?? 0) ? { name: x.exercise, kg: x.kg!, reps: x.reps!, v } : b;
  }, null);
  const trend = best ? e1rmTrend(best.name, data.sessions, data.sets, session.startedAt) : [];
  const mus = [...doneMuscleVolume(work as never, (name) => lib.get(name))].map(([m, n]) => [MUSCLES[m].label, n] as const).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const max = Math.max(1, ...mus.map((m) => m[1]));
  // alvo da próxima vez: só no treino mais recente deste dia do plano (num antigo, o alvo já passou)
  const next = (() => {
    const plan = stored?.plan;
    if (!plan || session.freestyle || data.sessions.some((s) => s.dayKey === session.dayKey && s.startedAt > session.startedAt)) return null;
    const date = Array.from({ length: 14 }, (_, i) => addDays(session.date, i + 1)).find((d) => scheduledDay(plan, d)?.key === session.dayKey);
    if (!date || weekOf(plan, date) > plan.block.weeks) return null;
    const names = new Set(work.map((x) => x.exercise));
    const list = nextTargets({ plan, day: scheduledDay(plan, date)!, week: weekOf(plan, date), ...workHistory(data.sessions, data.sets, date), library, blocked: (n) => !!restrictionFor(restrictions, n, date) }).filter((t) => names.has(t.name));
    return list.length ? { date, list, hero: list.find((t) => t.main) ?? list[0] } : null;
  })();
  const same = (reps: (number | string)[]) => new Set(reps).size === 1;
  const one = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  return (
    <div className="screen full summary sum-one" style={{ ["--day" as string]: session.color }}>
      <div className="sum-aura" aria-hidden="true" />
      <div className="sum-bar">{tr("Fim de treino")} · {fmtLong(session.date)}</div>
      <CloudState session={session} sets={all} />
      <div className="sum-hero">
        <p className="kick">{tr("Treino {0}", session.dayKey)} · {session.dayName}</p>
        {next ? (
          <div className="sum-vol next">
            <span>{tr("Na próxima ({0}), busque", fmtShort(next.date))}</span>
            <b>{next.hero.kg != null ? fmtKg(next.hero.kg) : tr("PC")}<i>×</i>{next.hero.reps[0]}</b>
            <strong>{next.hero.name}</strong>
          </div>
        ) : <div className="sum-vol"><b>{one(tonnage / 1000)}</b><span>{tr("toneladas levantadas")}</span></div>}
        {heat.size > 0 && (
          <div className="sum-figs" style={{ ["--accent" as string]: session.color }}>
            <BodyFigure side="front" heat={heat} width={132} decorative />
            <BodyFigure side="back" heat={heat} width={132} decorative />
          </div>
        )}
        <div className="atmos-stats sum-stats">
          <div><b>{Math.max(1, Math.round(ms / 60000))}<i>min</i></b><span>{tr("tempo")}</span></div>
          <div><b>{work.length}</b><span>{tr("séries")}</span></div>
          {pct != null ? <div><b>{pct >= 0 ? "+" : ""}{pct}<i>%</i></b><span>{tr("vs último {0}", session.dayKey)}</span></div> : <div><b>{Math.round(Math.min(1, complete) * 100)}<i>%</i></b><span>{tr("do planejado")}</span></div>}
        </div>
      </div>
      {next && (
        <div className="card sum-list">
          <p className="sum-h">{tr("Alvos da próxima vez")}</p>
          {next.list.map((t) => (
            <div key={t.name} className="sum-li two">
              <span>{t.name}</span>
              <em>{t.kg != null && <>{fmtKg(t.kg)}<i>kg</i> × </>}{same(t.reps) && t.reps.length > 1 ? `${t.reps[0]}` : t.reps.join(", ")}</em>
            </div>
          ))}
          <p className="tiny muted" style={{ margin: "8px 0 0" }}>{tr("Para um dia normal. O treinador refaz a conta com o seu sono, energia e dor na hora.")}</p>
        </div>
      )}
      {best && (
        <div className="card sum-best">
          <p className="kick">{tr("Destaque do treino")}</p>
          <b>{best.name}</b>
          <span className="num">{fmtKg(best.kg)} kg × {best.reps} · {tr("1RM estimado {0} kg", Math.round(best.v))}</span>
          {trend.length >= 2 && <TrendLine points={trend.map((t) => t.v)} />}
          {trend.length >= 2 && <p className="small muted">{tr("1RM estimado nos seus treinos desde {0}. O ponto é hoje.", fmtShort(trend[0].date))}</p>}
        </div>
      )}
      {prs.length > 0 && (
        <div className="card sum-list">
          <p className="sum-h">{tr("Recordes")}</p>
          {prs.map((p) => (
            <div key={p.exercise} className="sum-li">
              <b>★</b>
              <span>{p.exercise}<small>{p.kg != null ? `${fmtKg(p.kg)} kg` : tr("PC")} × {p.reps}</small></span>
              <em>+{one(p.value - (p.previous ?? p.value))}<i>{p.kind === "e1rm" ? tr("kg 1RM") : "kg"}</i></em>
            </div>
          ))}
        </div>
      )}
      {mus.length > 0 && (
        <div className="card">
          <p className="sum-h">{tr("Séries por músculo")}</p>
          <div className="sum-bars">
            {mus.map(([m, n], i) => (
              <div key={m}><span>{tr(m)}</span><i style={{ ["--w" as string]: `${(n / max) * 100}%`, ["--i" as string]: i }} /><b className="num">{one(n)}</b></div>
            ))}
          </div>
        </div>
      )}
      <button className="btn primary lg block" style={{ marginTop: 18 }} onClick={() => go("inicio")}>{tr("Concluir")}</button>
      <button className="btn ghost block" style={{ marginTop: 6 }} onClick={() => go("historico", session.id)}>{tr("Ver detalhes e editar")}</button>
    </div>
  );
}

/** O treino já está no servidor ou só neste celular? (17/12 levou quase 7 h para subir, sem nenhum aviso) */
function CloudState({ session, sets }: { session: Session; sets: SetEntry[] }) {
  const info = useSync();
  if (!currentAccount()) return <p className="sum-cloud"><Icon name="info" size={14} /> {tr("Guardado só neste celular (sem conta)")}</p>;
  const pending = [session, ...sets].some((r) => (r as { _d?: number })._d === 1);
  if (!pending) return <p className="sum-cloud"><Icon name="check" size={14} /> {tr("Guardado na nuvem")}</p>;
  if (info.status === "syncing") return <p className="sum-cloud"><Icon name="upload" size={14} /> {tr("Enviando para a nuvem…")}</p>;
  if (info.status === "auth") return <a className="sum-cloud warn" href={href("ajustes", "conta")}><Icon name="info" size={14} /> {tr("Só neste celular: entre de novo na conta para enviar")}</a>;
  return <button className="sum-cloud warn" onClick={() => syncNow().catch(() => undefined)}><Icon name="info" size={14} /> {tr("Só neste celular por enquanto. Toque para enviar")}</button>;
}

/** 1RM estimado da melhor série de cada treino com o exercício, até este treino (a linha do destaque). */
function e1rmTrend(name: string, sessions: readonly { id: string; date: string; startedAt: number }[], sets: readonly { sessionId: string; exercise: string; done: boolean; kind: string; mode?: string; kg: number | null; reps: number | null; rir?: number | null }[], until: number): { date: string; v: number }[] {
  const top = new Map<string, number>();
  for (const x of sets) {
    if (x.exercise !== name || !x.done || x.kind !== "work" || x.mode || !x.kg || !x.reps) continue;
    top.set(x.sessionId, Math.max(top.get(x.sessionId) ?? 0, e1rm(x.kg, x.reps, x.rir)));
  }
  return sessions.filter((s) => top.has(s.id) && s.startedAt <= until).sort((a, b) => a.startedAt - b.startedAt).map((s) => ({ date: s.date, v: top.get(s.id)! }));
}

function TrendLine({ points }: { points: number[] }) {
  const W = 300, H = 70;
  const lo = Math.min(...points) * 0.97, hi = Math.max(...points) * 1.02;
  const xy = points.map((v, i) => [(i / (points.length - 1)) * W, H - ((v - lo) / (hi - lo || 1)) * H]);
  const line = xy.map((p) => p.join(" ")).join(" L");
  const [lx, ly] = xy[xy.length - 1];
  return (
    <svg className="sum-trend" viewBox={`0 0 ${W} ${H + 6}`} preserveAspectRatio="none" aria-hidden="true">
      <path className="a" d={`M0 ${H + 6} L${line} L${W} ${H + 6} Z`} />
      <path className="l" d={`M${line}`} />
      <circle cx={lx} cy={ly} r="4" />
    </svg>
  );
}

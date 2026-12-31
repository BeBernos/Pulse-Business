import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { AsyncButton, toastError } from "../components/ui";
import { dayColor } from "../db";
import { activeSession, startSession } from "../sessions";
import { useActivePlan, useLibrary, useRestrictions, useSettings, useToday, useTrainingData } from "../hooks";
import { changeLabel, coachChanges, setGoals, workHistory, type CoachChange } from "../lib/coach";
import { fitTime, keyExercises, paceOf, staleDay, withExtras } from "../lib/fit";
import { estimateMinutes, prescribe, restrictionFor, summarize } from "../lib/prescription";
import { ExThumb } from "../components/ExThumb";
import { PainAreas } from "../components/PainAreas";
import { daysBetween, fmtShort, weekOf } from "../lib/calendar";
import { coachNotes, ENERGY_LABELS, PAIN_LIMIT, SLEEP_LABELS, type CheckIn } from "../lib/insights";
import { go } from "../router";
import { tr } from "../i18n";

const toggled = (set: ReadonlySet<string>, k: string) => { const n = new Set(set); if (!n.delete(k)) n.add(k); return n; };

/** Antes de começar (Atmosfera, igual ao protótipo): energia, sono e dor → leitura do treinador → entrar no treino. */
export function CheckInScreen({ dayKey }: { dayKey?: string }) {
  const stored = useActivePlan();
  const today = useToday();
  const restrictions = useRestrictions(stored);
  const data = useTrainingData();
  const active = useLiveQuery(async () => (await activeSession()) ?? null, []);
  const library = useLibrary();
  const settings = useSettings();
  const [picked, setCi] = useState<Partial<CheckIn>>({});
  // exercícios cujos ajustes do treinador a pessoa virou (ligado ↔ desligado)
  const [flipped, setFlipped] = useState<ReadonlySet<string>>(new Set());
  const [minutes, setMinutes] = useState<number | null>(null);
  const [carry, setCarry] = useState<ReadonlySet<string>>(new Set());

  if (stored === undefined || !data || active === undefined || !library || !settings) return <div className="screen full" />;
  const plan = stored?.plan;
  const planDay = plan?.days.find((d) => d.key === dayKey);
  if (active || !stored || !plan || !planDay) {
    go(active ? "treino" : "inicio");
    return <div className="screen full" />;
  }
  const week = Math.max(weekOf(plan, today), 1);
  const over = week > plan.block.weeks;
  const last = data.sessions.map((s) => s.date).filter((d) => d <= today).sort().at(-1);
  // sono de hoje vindo do atalho do iPhone já chega marcado
  const slept = settings.lastSleep?.date === today ? settings.lastSleep.h : null;
  const ci: CheckIn = { energy: 1, sleep: slept == null ? 1 : slept < 6 ? 0 : slept < 7 ? 1 : 2, ...picked };
  const full: CheckIn = { ...ci, ...(last && { idle: daysBetween(last, today) }) };
  const notes = coachNotes(full);
  const blocked = (n: string) => !!restrictionFor(restrictions, n, today);
  // treino que ficou para trás: os principais dele podem entrar no de hoje
  const stale = staleDay(plan, today, data.sessions, data.sets);
  const late = stale && stale.day.key !== planDay.key ? keyExercises(stale.day).filter((e) => !blocked(e.name) && !planDay.exercises.some((x) => x.name === e.name)) : [];
  const day = withExtras(planDay, late.filter((e) => carry.has(e.name)));
  // depois do bloco as séries já vêm pela metade (deload): o modo leve do treinador não corta de novo
  const light = !over && !!settings.lightUntil && today <= settings.lightUntil;
  const history = workHistory(data.sessions, data.sets, today);
  const ached = day.exercises.flatMap((e) => { const h = history.hurt(e.name); return h ? [{ name: e.name, ...h }] : []; });
  const input = { light, plan, day, week, checkin: full, ...history, library, blocked };
  const coach = coachChanges(input);
  // tudo começa ligado, menos o salto de carga sem certeza (`unsure`); o toque vira só ele (um corte de séries junto fica)
  const isUnsure = (c: CoachChange) => c.type === "kg" && !!c.unsure;
  const unsure = new Set(coach.filter(isUnsure).map((c) => c.name));
  const on = (c: CoachChange) => (isUnsure(c) ? flipped.has(c.name) : unsure.has(c.name) || !flipped.has(c.name));
  const pace = paceOf(data.sessions);
  const fullMin = Math.round(estimateMinutes(plan, day, week, blocked) * pace);
  const fit = minutes ? fitTime({ plan, day, week, minutes, pace, skip: blocked, changes: coach.filter(on) }) : null;
  // o corte por tempo manda no exercício que ele mexe (já conta com o corte do dia ruim)
  const timed = (c: CoachChange) => fit?.changes.find((t) => t.exOrder === c.exOrder);
  const changes = [...coach.filter((c) => { const t = timed(c); return !t || (t.type === "cut" && c.type !== "cut"); }), ...(fit?.changes ?? [])].sort((x, y) => x.exOrder - y.exOrder);
  const accepted: CoachChange[] = changes.filter(on);
  const goals = setGoals({ ...input, changes: accepted });
  const flip = (n: string) => setFlipped(toggled(flipped, n));
  // uma linha por exercício (carga e séries do mesmo exercício juntas)
  const rows = [...new Set(changes.map((c) => c.exOrder))].map((i) => changes.filter((c) => c.exOrder === i));
  // a região da dor é rótulo em português gravado; traduz só ao mostrar
  const label = (c: CoachChange) => { const [t, ...a] = changeLabel(c); return tr(t, ...a.map((x) => ("area" in c && x === c.area ? tr(x) : x))); };
  const color = dayColor(plan, day);
  const seg = <K extends "energy" | "sleep">(k: K, labels: readonly string[]) => (
    <div className="ci-seg" role="group">
      {labels.map((l, v) => <button key={l} aria-pressed={ci[k] === v} onClick={() => setCi({ ...ci, [k]: v })}>{tr(l)}</button>)}
    </div>
  );
  const pain = ci.pain;

  return (
    <div className="screen full sum-one ci" style={{ ["--day" as string]: color }}>
      <div className="sum-aura" aria-hidden="true" />
      <div className="ci-bar">
        <button className="icon-btn sm" onClick={() => go("inicio")} aria-label={tr("Voltar")}>‹</button>
        <span>{tr("Antes de começar")}</span>
        <span />
      </div>
      <div className="ci-hero">
        <p className="kick">{tr("Treino {0}", day.key)} · {day.name}</p>
        <h2>{tr("Como você chega hoje?")}</h2>
      </div>
      <p className="ci-q">{tr("Energia")}</p>
      {seg("energy", ENERGY_LABELS)}
      <p className="ci-q">{tr("Sono")} {slept != null && <span className="num small muted">{tr("{0} h no app Saúde", String(slept).replace(".", ","))}</span>}</p>
      {seg("sleep", SLEEP_LABELS)}
      <p className="ci-q">{tr("Dor")} {pain && <span className="num" style={{ color: pain.intensity > PAIN_LIMIT ? "var(--danger)" : undefined }}>{pain.intensity}/10</span>}</p>
      <div className="row wrap" style={{ gap: 6 }}>
        <button className="chip" aria-pressed={!pain} onClick={() => setCi({ ...ci, pain: undefined })}>{tr("Nenhuma")}</button>
        <PainAreas on={(a) => pain?.area === a} onToggle={(a) => setCi({ ...ci, pain: { area: a, intensity: pain?.intensity ?? 2 } })} />
      </div>
      {pain && (
        <>
          <div className="ci-scale">
            {Array.from({ length: 11 }, (_, i) => (
              <button key={i} className={i > PAIN_LIMIT ? "hi" : ""} aria-pressed={pain.intensity === i} aria-label={tr("Dor {0} de 10", i)} onClick={() => setCi({ ...ci, pain: { ...pain, intensity: i } })}>{i}</button>
            ))}
          </div>
          <p className="tiny muted">{tr("Até {0} segue o plano. Acima disso, siga a leitura do treinador.", PAIN_LIMIT)}</p>
        </>
      )}
      <p className="ci-q">{tr("Quanto tempo você tem?")}</p>
      <div className="row wrap" style={{ gap: 6 }}>
        <button className="chip" aria-pressed={!minutes} onClick={() => setMinutes(null)}>{tr("Completo · ~{0} min", fullMin)}</button>
        {[30, 45, 60, 75, 90].filter((m) => m <= fullMin - 5).map((m) => <button key={m} className="chip" aria-pressed={minutes === m} onClick={() => setMinutes(m)}>{m} min</button>)}
      </div>
      {fit && minutes && fit.minutes > minutes && <p className="tiny muted">{tr("Só com os principais ainda dá ~{0} min.", fit.minutes)}</p>}
      {late.length > 0 && (
        <div className="ci-changes">
          <p className="ci-q">{tr("Do treino {0}, há {1} dias sem fazer", stale!.day.key, stale!.days)} <span className="tiny muted">{tr("toque para incluir hoje")}</span></p>
          {late.map((e) => (
            <button key={e.name} className="ci-change add" aria-pressed={carry.has(e.name)} onClick={() => setCarry(toggled(carry, e.name))}>
              <ExThumb name={e.name} size={36} />
              <span className="grow"><span className="t ellipsis">{e.name}</span><span className="s">{summarize(prescribe(plan, e, week), e)}</span></span>
              <span className="ci-tick" aria-hidden="true">{carry.has(e.name) ? "✓" : "+"}</span>
            </button>
          ))}
        </div>
      )}
      <div className="coach">
        <div className="tiny muted">{tr("Leitura do treinador")}</div>
        {light && <div className="small">{tr("Semana leve até {0}: menos séries e carga menor.", fmtShort(settings.lightUntil!))}</div>}
        {over && <div className="small">{tr("O bloco acabou: treino leve, com metade das séries e sem repetir a semana de pico.")}</div>}
        {ached.map((h) => <div key={h.name} className="small">{tr("{0} doeu em {1}: {2} {3}/10.", h.name, fmtShort(h.date), tr(h.area), h.intensity)}</div>)}
        {history.sore.length > 0 && <div className="small">{tr("Ainda sem voltar ao normal: {0}. O que carrega essa região vai mais leve.", history.sore.map((a) => tr(a.area)).join(", "))}</div>}
        {notes.length || light || over || ached.length || history.sore.length ? notes.map((n) => <div key={n[0]} className="small">{tr(...n)}</div>) : <div className="small">{changes.length ? tr("Tudo normal. Os ajustes abaixo vêm do seu histórico.") : tr("Tudo normal. Siga o plano.")}</div>}
      </div>
      {changes.length > 0 && (
        <div className="ci-changes">
          <p className="ci-q">{tr("Ajustes de hoje")} <span className="tiny muted">{tr("toque para ligar ou desligar")}</span></p>
          {rows.map((cs) => {
            const i = cs[0].name;
            return (
              <button key={i} className={`ci-change${cs.some(isUnsure) ? " ask" : ""}`} aria-pressed={cs.every(on)} onClick={() => flip(i)}>
                <ExThumb name={cs[0].name} size={36} />
                <span className="grow">
                  <span className="t ellipsis">{cs[0].name}</span>
                  {cs.map((c) => <span key={c.id} className="s">{label(c)}</span>)}
                </span>
                <span className="ci-tick" aria-hidden="true">{cs.every(on) ? "✓" : ""}</span>
              </button>
            );
          })}
        </div>
      )}
      {goals.length > 0 && (
        <div className="coach">
          <div className="tiny muted">{tr("Metas por série")}</div>
          {goals.map((g) => <div key={g.name} className="row between small ci-goal"><span className="ellipsis">{g.name}</span><span className="num">{g.hold ? tr("{0} com 1+ na reserva", g.reps.join(", ")) : g.reps.join(", ")}</span></div>)}
          {goals.some((g) => g.hold) && <div className="tiny muted">{tr("Na reserva: os 2 últimos treinos terminaram na falha. Repita as reps parando antes.")}</div>}
        </div>
      )}
      <AsyncButton className="btn primary lg block" busyLabel={tr("Abrindo…")} onClick={async () => {
        try {
          await startSession(stored, day, week, today, restrictions, { ...full, ...(accepted.length && { changes: accepted }), ...(goals.length && { goals }) });
          go("treino");
        } catch (e) {
          toastError(e);
        }
      }}>{tr("Entrar no treino {0}", day.key)}</AsyncButton>
    </div>
  );
}

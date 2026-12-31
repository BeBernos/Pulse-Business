import { useLiveQuery } from "dexie-react-hooks";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon } from "../components/Icon";
import { AsyncButton, PageHead, Section, Sheet, Sparkline, fmtDelta, toastError } from "../components/ui";
import { ExThumb } from "../components/ExThumb";
import { BodyFigure } from "../components/BodyFigure";
import { SetsLegend, SplitLegend } from "../components/MuscleLegend";
import { PulseLine, PulseMark } from "../components/Pulse";
import { doneSetsByExercise, muscleHeat, muscleSets, muscleSplit, splitHeat, topMuscles } from "../lib/heat";
import { dayColor, setSetting } from "../db";
import { activeSession, startFreestyle } from "../sessions";
import { useActivePlan, useLibrary, useMeasures, useQueue, useRestrictions, useSettings, useToday, useTrainingData } from "../hooks";
import { weekStreak, weeklyStats } from "../lib/analytics";
import { change } from "../lib/body";
import { addDays, blockStatus, dayStatus, daysBetween, fmtLong, fmtShort, isDeload, mondayOf, parseDay, plannedPerWeek, weekOf, weekRange, weekdayPt } from "../lib/calendar";
import { fmtDuration, fmtVolume, volume } from "../lib/metrics";
import { estimateMinutes, fmtKg, prescribe, restrictionFor, summarize } from "../lib/prescription";
import { go, href } from "../router";
import { SyncBanner } from "./Pulso";
import { missedDays, painAlerts, weekReview } from "../lib/insights";
import { agendaDay, queueOrder, shortOn, trainingDaysLeft, upcomingDays } from "../lib/queue";
import { needsLightWeek } from "../lib/progress";
import { tr } from "../i18n";
import { ActiveClock, BlockEnd, REVIEW_KEY, StalledCard, ShortWeekSheet, MorningCard, LightCard, DuplicateCard, MissedCard, WeekReviewCard } from "./home/cards";

const STATUS_STYLE: Record<string, { bg: string; fg: string }> = {
  done: { bg: "color-mix(in srgb, var(--c) 24%, transparent)", fg: "color-mix(in srgb, var(--c) 85%, white)" },
  extra: { bg: "color-mix(in srgb, var(--violet) 22%, transparent)", fg: "var(--violet)" },
  missed: { bg: "transparent", fg: "var(--text-3)" },
  skipped: { bg: "rgba(245,185,66,.16)", fg: "var(--amber)" },
};

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? tr("Bom dia") : h < 18 ? tr("Boa tarde") : tr("Boa noite");
}

export function Home() {
  const stored = useActivePlan();
  const today = useToday();
  const settings = useSettings();
  const restrictions = useRestrictions(stored);
  const active = useLiveQuery(activeSession, []);
  const data = useTrainingData();
  const weights = useMeasures("peso");
  const [reviewSeen, setReviewSeen] = useState(() => { try { return localStorage.getItem(REVIEW_KEY); } catch { return null; } });
  const library = useLibrary();
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [shortening, setShortening] = useState(false);
  const queue = useQueue(data);

  if (stored === undefined || !data || !settings || !queue) return <div className="screen" />;
  const plan = stored?.plan;

  const trained = new Set(data.sessions.map((s) => s.date));
  const skipped = new Set(data.skips.map((s) => s.date));
  const status = plan ? blockStatus(plan, today) : "after";
  const week = plan ? Math.max(weekOf(plan, today), 1) : 0;
  // a agenda diz SE hoje é dia de treino; a fila diz QUAL treino (`lib/queue.ts`)
  const agenda = plan ? agendaDay(plan, today, queue) : null;
  const order = plan ? queueOrder(plan, today, queue) : [];
  const scheduled = (agenda && order[0]) || null;
  const ahead = plan ? upcomingDays(plan, today, queue) : [];
  const next = ahead[0];
  const day = plan ? (pickedKey ? plan.days.find((d) => d.key === pickedKey) : undefined) ?? scheduled ?? next?.day ?? plan.days[0] : undefined;
  const isRest = !scheduled && !pickedKey;
  // fora do bloco a agenda para, até o próximo começar ou a pessoa aceitar uma semana leve
  const light = !!settings.lightUntil && today <= settings.lightUntil;
  const held = !!plan && status !== "live" && !light;
  const beforeStart = plan ? addDays(weekRange(plan, 1).start, -1) : today;
  const lightEnd = status === "before" && beforeStart < addDays(today, 6) ? beforeStart : addDays(today, 6);
  const doneToday = data.sessions.some((s) => s.date === today && (!day || s.dayKey === day.key));

  // segunda a quarta: resumo da semana passada (some ao fechar)
  const lastMonday = addDays(mondayOf(today), -7);
  const dow = parseDay(today).getDay();
  const libMuscles = new Map((library ?? []).map((e) => [e.name, e.muscles]));
  const review = plan && (dow >= 1 && dow <= 3) && reviewSeen !== lastMonday
    ? weekReview({ from: lastMonday, today, plan, sessions: data.sessions as never, sets: data.sets as never, skipped, short: queue.short, weights: weights ?? [], musclesOf: (n) => libMuscles.get(n) })
    : null;
  const pains = painAlerts(data.sessions as never);

  // estatísticas
  const target = plan ? Math.max(1, Math.round(plannedPerWeek(plan))) : 3;
  const streak = weekStreak(data.sessions.map((s) => s.date), today, target);
  const weeks = weeklyStats(data.sessions as never, data.sets as never, addDays(mondayOf(today), -7 * 7), today);
  const thisWeek = weeks.at(-1)!;
  const lastWeight = weights?.at(-1);
  const wChange = weights ? change(weights, 7) : null;

  async function freestyle() {
    try {
      if (active) return go("treino");
      await startFreestyle(today);
      go("treino");
    } catch (e) {
      toastError(e);
    }
  }

  async function begin() {
    try {
      if (active) return go("treino");
      if (!stored || !day) return;
      // Atmosfera: antes, a pergunta de como chega ao treino (ela inicia a sessão)
      go("antes", day.key);
    } catch (e) {
      toastError(e);
    }
  }

  const main = day ? day.exercises.find((e) => e.main) ?? day.exercises[0] : undefined;
  const mainP = plan && main ? prescribe(plan, main, week || 1) : null;
  const mainTop = mainP ? Math.max(0, ...mainP.sets.filter((s) => s.kind === "work").map((s) => s.kg ?? 0)) : 0;
  const color = plan && day ? dayColor(plan, day) : "var(--accent)";
  const susp = restrictions.filter((r) => r.type === "suspended" && (!r.until || today <= r.until) && plan?.days.some((d) => d.exercises.some((e) => e.name === r.exercise)));

  const lib = new Map((library ?? []).map((e) => [e.name, e.muscles]));
  const split = muscleSplit((day?.exercises ?? []).filter((e) => (e.block ?? "main") === "main").map((e) => ({ muscles: lib.get(e.name), sets: e.sets ?? 3 })));
  const heat = splitHeat(split);
  // descanso: o que foi treinado nos últimos 2 dias ainda está se recuperando
  const recentIds = new Set(data.sessions.filter((x) => x.date >= addDays(today, -2) && x.date <= today).map((x) => x.id));
  const recovering = muscleHeat([...doneSetsByExercise(data.sets.filter((x) => recentIds.has(x.sessionId)))].map(([n, k]) => ({ muscles: lib.get(n), sets: k })));
  const then = ahead.find((x) => x.date > today);
  const short = shortOn(queue.short, today);
  // o da agenda ficou para depois: dizer por quê e quando ele vem
  const moved = agenda && scheduled && agenda.key !== scheduled.key ? { key: agenda.key, date: ahead.find((x) => x.date > today && x.day.key === agenda.key)?.date } : null;
  const lastOf = scheduled && data.sessions.findLast((s) => s.dayKey === scheduled.key && !s.freestyle)?.date;
  const daysOff = lastOf ? daysBetween(lastOf, today) : null;
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(mondayOf(today), i));
  // já treinou hoje: o Início mostra o treino feito (com link para o resumo) em vez de oferecer outro
  const doneSession = data.sessions.filter((x) => x.date === today).at(-1);
  const doneSets = doneSession ? data.sets.filter((x) => x.sessionId === doneSession.id) : [];
  const doneEntries = [...doneSetsByExercise(doneSets)].map(([n, k]) => ({ muscles: lib.get(n), sets: k }));
  const doneHeat = muscleHeat(doneEntries);

  return (
    <div className="screen" style={{ ["--day" as string]: doneSession?.color ?? color }}>
      <PageHead
        eyebrow={<span style={{ textTransform: "capitalize" }}>{fmtLong(today)}</span>}
        title={settings.name ? `${greeting()}, ${settings.name}` : greeting()}
        right={<><PulseMark size={38} /><a className="icon-btn" href={href("ajustes")} aria-label={tr("Ajustes")}><Icon name="gear" /></a></>}
      />

      <SyncBanner />

      {active && (
        <button className="card tap row" style={{ marginBottom: 12, borderColor: active.color }} onClick={() => go("treino")}>
          <span className="badge sm" style={{ ["--c" as string]: active.color }}>{active.dayKey}</span>
          <div className="grow">
            <div className="bold">{tr("Treino em andamento")}</div>
            <ActiveClock startedAt={active.startedAt} name={active.dayName} />
          </div>
          <Icon name="chevron" />
        </button>
      )}

      {/* treino do dia: um cartão, um botão. Trocar de treino fica numa folha (sem a fileira de chips). */}
      {doneSession && !active && !pickedKey ? (
        <div className="hero today-card" style={{ ["--accent" as string]: doneSession.color, ["--accent-2" as string]: `color-mix(in srgb, ${doneSession.color} 70%, white)` }}>
          <div className="row" style={{ minWidth: 0 }}>
            <span className="badge" style={{ ["--c" as string]: doneSession.color }}>{doneSession.dayKey}</span>
            <div style={{ minWidth: 0 }}>
              <div className="eyebrow row" style={{ gap: 4, color: "color-mix(in srgb, var(--accent) 75%, white)" }}><Icon name="check" size={12} stroke={3} /> {tr("Feito hoje")}</div>
              <div className="title-lg ellipsis">{doneSession.dayName}</div>
            </div>
          </div>
          {doneHeat.size > 0 && (
            <div className="fig-pair">
              <BodyFigure side="front" heat={doneHeat} width={100} decorative />
              <BodyFigure side="back" heat={doneHeat} width={100} decorative />
              <SetsLegend sets={muscleSets(doneEntries)} />
            </div>
          )}
          <div className="row small muted" style={{ gap: 14, marginTop: 12 }}>
            <span className="row" style={{ gap: 4 }}><Icon name="timer" size={15} /> <span className="num">{fmtDuration((doneSession.endedAt ?? doneSession.startedAt) - doneSession.startedAt)}</span></span>
            <span className="num">{fmtVolume(volume(doneSets))}</span>
            <span><span className="num">{doneSets.length}</span> {tr("séries")}</span>
          </div>
        </div>
      ) : plan && day ? (
        isRest && !pickedKey ? (
          <div className="card rest-card">
            <div className="fig-side">
              <div style={{ minWidth: 0 }}>
                <div className="row" style={{ gap: 10 }}>
                  <span className="ico" style={{ ["--c" as string]: "var(--violet)" }}><Icon name="moon" size={20} /></span>
                  <div className="bold">{!held ? tr("Hoje é descanso") : status === "after" ? tr("Entre um bloco e outro") : tr("{0} começa em {1}", plan.block.name, fmtShort(weekRange(plan, 1).start))}</div>
                </div>
                {held && <div className="small muted" style={{ marginTop: 10 }}>{status === "after" ? tr("O bloco acabou, então a agenda parou: o app não repete a semana de pico. Dá para fazer uma semana leve até o próximo começar.") : tr("Até lá a agenda fica parada. Dá para fazer uma semana leve.")}</div>}
                {recovering.size > 0 && <>
                  <div className="small muted" style={{ marginTop: 10 }}>{tr("Recuperando")}</div>
                  <div className="small" style={{ marginTop: 2 }}>{topMuscles(recovering, 3).map((m) => tr(m)).join(" · ")}</div>
                </>}
                {next && <div className="small muted" style={{ marginTop: 10 }}>{tr("Próximo:")} <b style={{ color: "var(--text)" }}>{weekdayPt(next.date)} · {next.day.key} · {next.day.name}</b></div>}
              </div>
              {recovering.size > 0 && <div className="fig-box" style={{ ["--accent" as string]: "var(--violet)" }}><BodyFigure side="front" heat={recovering} width={76} decorative /></div>}
            </div>
            {held && <div style={{ marginTop: 14 }}><AsyncButton className="btn primary block" busyLabel="…" onClick={() => setSetting("lightUntil", lightEnd)}>{tr("Fazer semana leve até {0}", fmtShort(lightEnd))}</AsyncButton></div>}
          </div>
        ) : (
          <div className="hero today-card" style={{ ["--accent" as string]: color, ["--accent-2" as string]: `color-mix(in srgb, ${color} 70%, white)` }}>
            <div className="row between" style={{ alignItems: "flex-start" }}>
              <div className="row" style={{ minWidth: 0 }}>
                <span className="badge" style={{ ["--c" as string]: color }}>{day.key}</span>
                <div style={{ minWidth: 0 }}>
                  <div className="eyebrow" style={{ color: "color-mix(in srgb, var(--accent) 75%, white)" }}>
                    {pickedKey ? tr("Escolhido por você") : tr("Treino de hoje")}{status === "live" ? tr(" · semana {0}", week) : tr(" · leve")}
                  </div>
                  <div className="title-lg ellipsis">{day.name}</div>
                </div>
              </div>
              {doneToday && <span className="tag ok"><Icon name="check" size={12} stroke={3} /> {tr("feito")}</span>}
            </div>
            {moved && !pickedKey && (
              <div className="small muted" style={{ marginTop: 8 }}>
                {daysOff && daysOff > 7 ? tr("Vem antes do {0} porque está há {1} dias sem fazer.", moved.key, daysOff) : tr("Na fila, vem antes do {0}.", moved.key)}{moved.date ? ` ${tr("{0} fica para {1}.", moved.key, fmtLong(moved.date))}` : ""}
              </div>
            )}
            {day.focus && <div className="small" style={{ marginTop: 8, color: "var(--text-2)" }}>{day.focus}</div>}
            {day.exercises.length > 0 ? (
              heat.size > 0 ? (
                <div className="fig-pair">
                  <BodyFigure side="front" heat={heat} width={100} decorative />
                  <BodyFigure side="back" heat={heat} width={100} decorative />
                  <SplitLegend split={{ primary: split.primary.slice(0, 5), support: [] }} />
                </div>
              ) : (
                <div className="today-thumbs">
                  {day.exercises.filter((e) => (e.block ?? "main") === "main").slice(0, 5).map((e, i) => <ExThumb key={`${e.name}-${i}`} name={e.name} size={54} />)}
                </div>
              )
            ) : (
              <div className="small muted" style={{ marginTop: 14 }}>{tr("Dia sem exercícios — monte em Treinos ou adicione durante o treino.")}</div>
            )}
            <div className="atmos-stats">
              <div><b className="num">{day.exercises.filter((e) => (e.block ?? "main") === "main").length}</b><span>{tr("exercícios")}</span></div>
              <div><b className="num">{estimateMinutes(plan, day, week || 1, (n) => !!restrictionFor(restrictions, n, today))}<i>min</i></b><span>{tr("previsto")}</span></div>
              {status === "live" && <div><b className="num">{week}<i>/{plan.block.weeks}</i></b><span>{tr("semana")}</span></div>}
            </div>
            {main && mainP && (
              <div className="small" style={{ marginTop: 8 }}>
                <span className="muted">{tr("Abre com")} </span>
                <b style={restrictionFor(restrictions, main.name, today) ? { color: "var(--text-3)", textDecoration: "line-through" } : undefined}>{main.name}</b>
                <span className="muted num"> · {mainTop ? `${fmtKg(mainTop)} kg` : summarize(mainP, main)}</span>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="hero">
          <div className="title-lg">{tr("Sem programa ativo")}</div>
          <p className="muted small">{tr("Monte seu treino ou importe um plano do Claude.")}</p>
          <a className="btn primary block" href={href("treinos")}>{tr("Ir para Treinos")}</a>
          <button className="btn block" style={{ marginTop: 8 }} onClick={freestyle}><Icon name="plus" size={16} /> {tr("Treino livre")}</button>
        </div>
      )}

      {/* um aviso por vez, o mais urgente primeiro; o resto abre no toque */}
      <Notices>
      {plan && <MissedCard plan={plan} days={missedDays(plan, today, trained, skipped, queue.short)} queue={queue} today={today} />}

      {pains.map((pn) => (
        <div key={pn.area} className="alert" style={{ marginTop: 10 }}>
          <Icon name="alert" />
          <div><b>{pn.area === "Outro" ? tr("Dor") : tr("Dor em {0}", tr(pn.area))}</b> {pn.times > 1 ? tr("em {0} dos últimos {1} treinos (até {2}/10).", pn.times, pn.of, pn.max) : tr("{0}/10 num dos últimos treinos.", pn.max)} <span className="small muted">{tr("Vale ajustar a carga, trocar o exercício ou avaliar com um profissional.")}</span></div>
        </div>
      ))}

      {plan && status !== "before" && week >= plan.block.weeks && <BlockEnd plan={plan} today={today} ended={status === "after"} nextId={settings.activePlanId !== stored!.id ? settings.activePlanId : null} />}

      <DuplicateCard sessions={data.sessions.filter((x) => x.date >= addDays(today, -21))} sets={data.sets} />

      {!active && <MorningCard sessions={data.sessions} today={today} />}

      {plan && !active && !light && !isDeload(plan, week) && !isDeload(plan, week + 1) && needsLightWeek(data.sessions, data.sets, today) && <LightCard today={today} />}

      {plan && !active && <StalledCard plan={plan} today={today} queue={queue} data={data} trainedToday={!!doneSession} />}

      {review && <WeekReviewCard r={review} onClose={() => { try { localStorage.setItem(REVIEW_KEY, review.from); } catch { /* sem armazenamento */ } setReviewSeen(review.from); }} />}

      {plan && isDeload(plan, week) && status === "live" && (
        <div className="alert" style={{ marginTop: 12 }}><Icon name="bolt" /><div><b>{tr("Semana de deload.")}</b> {tr("Metade das séries, mesma carga, 3–4 reps antes da falha.")}</div></div>
      )}
      {susp.map((r) => (
        <div className="alert" key={r.exercise} style={{ marginTop: 10 }}>
          <Icon name="alert" />
          <div><b>{r.exercise}</b> {tr("suspenso")}{r.until ? tr(" até {0}", fmtShort(r.until)) : ""}.{r.reason && <div className="small muted">{r.reason}</div>}</div>
        </div>
      ))}
      </Notices>

      <Sheet open={picking} onClose={() => setPicking(false)}>
        <div className="stack">
          <div className="title-md">{tr("Qual treino?")}</div>
          <div className="group">
            {plan?.days.map((d) => (
              <button key={d.key} className="item" onClick={() => { setPickedKey(d.key === (scheduled ?? undefined)?.key ? null : d.key); setPicking(false); }}>
                <span className="badge sm" style={{ ["--c" as string]: dayColor(plan, d) }}>{d.key}</span>
                <div className="grow" style={{ textAlign: "left", minWidth: 0 }}>
                  <div className="t">{d.name}{d.key === order[0]?.key ? tr(" · próximo da fila") : ""}</div>
                  <div className="s">{d.exercises.length} {tr("exercícios")}{d.focus ? ` · ${d.focus}` : ""}</div>
                </div>
                <Icon name="chevron" size={16} />
              </button>
            ))}
            <button className="item" onClick={() => { setPicking(false); freestyle(); }}>
              <span className="badge sm" style={{ ["--c" as string]: "var(--surface-3)" }}>+</span>
              <div className="grow" style={{ textAlign: "left" }}><div className="t">{tr("Treino livre")}</div><div className="s">{tr("Monte na hora, exercício por exercício")}</div></div>
              <Icon name="chevron" size={16} />
            </button>
          </div>
        </div>
      </Sheet>

      {/* semana como batimento: um pico em cada dia treinado */}
      <Section title={<>{tr("Esta semana")} <span className="muted num" style={{ fontWeight: 400 }}>{thisWeek.sessions}/{target}{streak > 1 ? ` · ${tr("sequência {0} sem.", streak)}` : ""}</span></>} action={<a href={href("progresso", "calendario")}>{tr("Calendário")}</a>} />
      <div className="card week-pulse">
        <div className="wp-line">
          <PulseLine height={48} strokeWidth={2.4} beats={weekDays.map((d, i) => (trained.has(d) ? (i + 0.5) / 7 : -1)).filter((x) => x >= 0)} />
          {/* ponto no alto de cada pico, na cor do treino daquele dia; hoje pulsa (na linha, se ainda não treinou) */}
          {weekDays.map((d, i) => {
            const sess = data.sessions.find((x) => x.date === d);
            if (!sess && d !== today) return null;
            return <i key={d} className={`wp-dot${d === today ? " now" : ""}${sess ? " peak" : ""}`} style={{ left: `${((i + 0.5) / 7) * 100}%`, ["--c" as string]: sess?.color ?? "var(--accent)" }} />;
          })}
        </div>
        <div className="wp-days">
          {weekDays.map((date) => {
            const st = dayStatus(plan, date, today, trained, skipped, queue.short);
            const d = ahead.find((x) => x.date === date)?.day;
            const sess = data.sessions.find((x) => x.date === date);
            const c = sess?.color ?? (plan && d ? dayColor(plan, d) : "var(--text-3)");
            const style = STATUS_STYLE[st];
            return (
              <a key={date} className={date === today ? "today" : ""} href={href("progresso", "dia", date)}>
                <span>{weekdayPt(date)}</span>
                <b style={{ color: style ? style.fg.replace("var(--c)", c) : c }}>
                  {st === "done" || st === "extra" ? <Icon name="check" size={14} stroke={3} /> : st === "missed" ? "✕" : st === "skipped" ? "–" : sess?.dayKey ?? d?.key ?? "·"}
                </b>
              </a>
            );
          })}
        </div>
        <div className="wk-rows">
          {then && (
            <a href={href("treinos", "espiar", then.day.key)}>
              <span className="k">{tr("Depois")}</span>
              <span className="v ellipsis">{weekdayPt(then.date)} · <b style={{ color: dayColor(plan!, then.day) }}>{then.day.key}</b> · {then.day.name}</span>
              <Icon name="chevron" size={16} />
            </a>
          )}
          {plan && status === "live" && (
            <a href={href("treinos")}>
              <span className="k">{tr("Ciclo")}</span>
              <span className="cycle-weeks" role="img" aria-label={tr("Ciclo · semana {0} de {1}", week, plan.block.weeks)}>
                {Array.from({ length: plan.block.weeks }, (_, i) => i + 1).map((w) => <i key={w} className={`${w < week ? "past" : w === week ? "now" : ""}${plan.block.deloadWeeks.includes(w) ? " dl" : ""}`} />)}
              </span>
              <span className="num">{week}<small className="muted">/{plan.block.weeks}</small></span>
              <Icon name="chevron" size={16} />
            </a>
          )}
          <a href={href("corpo")}>
            <span className="k">{tr("Peso")}</span>
            <span className="v ellipsis">{lastWeight ? <><span className="num">{fmtKg(lastWeight.value)}</span> kg <small className="muted">{wChange != null ? tr("{0} kg em 7 dias", fmtDelta(wChange)) : tr("em {0}", fmtShort(lastWeight.date))}</small></> : tr("Registre seu peso")}</span>
            <Sparkline values={(weights ?? []).slice(-12).map((w) => w.value)} width={44} height={20} />
            <Icon name="chevron" size={16} />
          </a>
          {plan && status === "live" && (short ? (
            <div>
              <span className="v">{tr("Semana curta: {0}", short.keys.join(", "))}</span>
              <AsyncButton className="btn sm ghost" busyLabel="…" onClick={() => setSetting("shortWeeks", settings.shortWeeks.filter((x) => x !== shortOn(settings.shortWeeks, today)))}>{tr("Desfazer")}</AsyncButton>
            </div>
          ) : trainingDaysLeft(plan, today, queue) > 1 && (
            <button onClick={() => setShortening(true)}><span className="v">{tr("Vou treinar menos dias esta semana")}</span><Icon name="chevron" size={16} /></button>
          ))}
        </div>
      </div>
      {plan && <ShortWeekSheet open={shortening} onClose={() => setShortening(false)} plan={plan} today={today} queue={queue} saved={settings.shortWeeks} />}


      {/* sempre à vista, em cima da barra de abas */}
      {plan && day && (
        <div className="go-bar">
          {doneSession && !active && !pickedKey ? <>
            <a className="btn primary lg" href={href("resumo", doneSession.id)}>{tr("Ver resumo")}</a>
            <button className="btn lg" onClick={() => setPicking(true)}>{tr("Treinar mais")}</button>
          </> : isRest && !active ? <>
            {next && !held && <a className="btn primary lg" href={href("treinos", "espiar", next.day.key)}>{tr("Espiar o próximo")}</a>}
            <button className="btn lg" onClick={() => setPicking(true)}>{held ? tr("Só um treino hoje") : tr("Treinar hoje")}</button>
          </> : <>
            <button className="btn primary lg" onClick={begin}><Icon name="play" size={18} /> {active ? tr("Continuar treino") : tr("Começar treino")}</button>
            {!active && (pickedKey
              ? <button className="btn lg" onClick={() => setPickedKey(null)}>{tr("Voltar")}</button>
              : <button className="btn lg" aria-label={tr("Trocar de treino")} onClick={() => setPicking(true)}><Icon name="swap" size={18} /> {tr("Trocar")}</button>)}
          </>}
        </div>
      )}
    </div>
  );
}

/** Mostra só o primeiro aviso; os outros ficam atrás de "Mais N avisos". Cada cartão decide sozinho se aparece, então conta no DOM. */
function Notices({ children }: { children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [n, setN] = useState(0);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const el = box.current!;
    const count = () => setN(el.childElementCount);
    count();
    const mo = new MutationObserver(count);
    mo.observe(el, { childList: true });
    return () => mo.disconnect();
  }, []);
  return (
    <>
      <div ref={box} className={`notices${open ? " open" : ""}`}>{children}</div>
      {n > 1 && <button className="btn ghost sm block" onClick={() => setOpen(!open)}>{open ? tr("Mostrar menos") : n === 2 ? tr("Mais 1 aviso") : tr("Mais {0} avisos", n - 1)}</button>}
    </>
  );
}

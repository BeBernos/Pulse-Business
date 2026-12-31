import { BodyFigure } from "../components/BodyFigure";
import { Icon } from "../components/Icon";
import { useState } from "react";
import { AsyncButton, BackHeader, Segmented, Sparkline, toastError, toastUndo } from "../components/ui";
import { savePlan, setSetting } from "../db";
import { Term } from "../components/Term";
import { useActivePlan, useLibrary, useRestrictions, useSettings, useToday, useTrainingData } from "../hooks";
import { doneMuscleVolume, personalRecords } from "../lib/analytics";
import { addDays, daysBetween, fmtShort, mondayOf } from "../lib/calendar";
import { MUSCLES, VOLUME_ZONE, type MuscleId } from "../lib/muscles";
import { painAlerts } from "../lib/insights";
import { fmtKg, restrictionFor } from "../lib/prescription";
import { applyPlateau, medianPct, plateauAction, plateaus, strengthSeries, strengthTrends, type PlateauAction } from "../lib/progress";
import { back, href } from "../router";
import { tr } from "../i18n";

const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1).replace(".", ",")}%`;

export const EVO_PAGES = ["musculos", "forca", "recordes"] as const;
export type EvoPage = (typeof EVO_PAGES)[number];

/**
 * Evolução: a tela responde em um olhar (força das últimas 4 semanas, o que falta de músculo na semana, o que subiu
 * mais e menos). As listas completas ficam cada uma na sua página (`page`), um toque adiante.
 */
export function Evolution({ page }: { page?: EvoPage } = {}) {
  const today = useToday();
  const data = useTrainingData();
  const library = useLibrary();
  const stored = useActivePlan();
  const settings = useSettings();
  const restrictions = useRestrictions(stored);
  const [period, setPeriod] = useState("0");
  if (!data || !library || !settings || stored === undefined) return null;
  if (!data.sessions.length) return <div className="card small muted">{tr("As análises aparecem depois do primeiro treino registrado.")}</div>;

  const series = strengthSeries(data.sessions, data.sets);
  const trends = strengthTrends(series, today);
  const hero = medianPct(trends);
  const plats = plateaus(series, today);
  const prs = personalRecords(data.sessions as never, data.sets as never).filter((p) => p.date >= addDays(today, -27));

  // séries por músculo × meta do plano (ou o mínimo de 10): a semana atual, ou a média por semana do período
  const monday = mondayOf(today);
  const lib = new Map(library.map((e) => [e.name, e]));
  const targets = (stored?.plan.volumeTargets ?? {}) as Partial<Record<MuscleId, number>>;
  const goal = (m: MuscleId) => targets[m] ?? VOLUME_ZONE.min;
  const first = data.sessions[0].date;
  const from = !page || period === "0" ? monday : period === "all" ? first : addDays(today, -Number(period) + 1);
  const nWeeks = from === monday ? 1 : Math.max(1, (daysBetween(from < first ? first : from, today) + 1) / 7);
  const ids = new Set(data.sessions.filter((s) => s.date >= from && s.date <= today).map((s) => s.id));
  const periodSets = data.sets.filter((x) => ids.has(x.sessionId));
  const vol = doneMuscleVolume(periodSets as never, (n) => lib.get(n)?.muscles);
  const muscles = [...new Set([...(Object.keys(targets) as MuscleId[]), ...vol.keys()])]
    .map((m) => ({ m, v: (vol.get(m) ?? 0) / nWeeks, g: goal(m) }))
    .sort((a, b) => b.v / b.g - a.v / a.g);
  const heat = new Map(muscles.map(({ m, v, g }) => [m, Math.min(1, v / g)]));
  const hit = muscles.filter((x) => x.v >= x.g).length;
  // o que mais falta, em séries (só o que o plano pede; sem metas, o que já foi treinado)
  const lacking = muscles.filter((x) => x.v < x.g).sort((a, b) => b.g - b.v - (a.g - a.v)).slice(0, 4);

  // força de cada exercício do plano ativo (os que já têm 2+ treinos), na ordem do plano
  const planNames = [...new Set(stored?.plan.days.flatMap((d) => d.exercises.map((e) => e.name)) ?? [])];
  const names = (planNames.length ? planNames : [...series.keys()]).filter((n) => (series.get(n)?.length ?? 0) >= 2);
  const trendOf = new Map(trends.map((t) => [t.exercise, t]));
  const plateauOf = new Set(plats.map((p) => p.exercise));

  // platô com ação: uma proposta por exercício do plano; aplicou, espera 3 semanas para propor de novo
  const pains = painAlerts(data.sessions as never).map((p) => p.area);
  const inPlan = new Set(planNames);
  const proposal = (name: string, weeks: number): PlateauAction | null => {
    const ex = stored?.plan.days.flatMap((d) => d.exercises).find((e) => e.name === name);
    return ex ? plateauAction({ ex, weeks, library, inPlan, pains, blocked: (n) => !!restrictionFor(restrictions, n, today) }) : null;
  };
  const say = (a: PlateauAction) => a.type === "rest" ? tr("Descansar {0} s em vez de {1} s", a.to, a.from) : a.type === "reps" ? tr("Mudar de {0} para {1} reps", a.from, a.to) : tr("Trocar por {0}", a.to);
  async function apply(name: string, a: PlateauAction) {
    try {
      const before = stored!.plan;
      const done = settings!.plateauDone;
      await savePlan(applyPlateau(before, name, a));
      await setSetting("plateauDone", { ...done, [name]: today });
      toastUndo(tr("Plano atualizado: {0}", name), () => savePlan(before).then(() => setSetting("plateauDone", done)).catch(toastError));
    } catch (e) {
      toastError(e);
    }
  }

  const sub = (title: string, right?: string) => <BackHeader eyebrow={tr("Evolução")} title={title} onBack={() => back("progresso")} right={right ? <span className="small muted">{right}</span> : undefined} />;

  if (page === "musculos")
    return (
      <div className="evo">
        {sub(tr("Séries por músculo"))}
        <Segmented value={period} options={[{ value: "0", label: "Semana" }, { value: "28", label: "4 sem" }, { value: "84", label: "12 sem" }, { value: "all", label: "Tudo" }]} onChange={setPeriod} />
        <div className="evo-card">
          <div className="row" style={{ justifyContent: "center", gap: 18 }}>
            <BodyFigure side="front" heat={heat} width={120} />
            <BodyFigure side="back" heat={heat} width={120} />
          </div>
          <div className="evo-muscles">{muscles.map(muscleRow)}</div>
          {!muscles.length && <div className="small muted center">{tr("Nenhuma série nesta semana ainda.")}</div>}
        </div>
        <div className="tiny muted">{Object.keys(targets).length ? tr("Séries feitas / meta do bloco · principal 1, secundário ½") : tr("Séries feitas / mínimo de 10 por semana · principal 1, secundário ½")}{period !== "0" && ` · ${tr("média por semana")}`}</div>
      </div>
    );

  if (page === "forca")
    return (
      <div className="evo">
        {sub(tr("Força por exercício"), tr("4 semanas"))}
        {plats.length > 0 && (
          <>
            <h3 className="evo-h">{tr("Em platô")}</h3>
            <div className="evo-card evo-plat">
              {plats.map((p) => {
                const did = settings.plateauDone[p.exercise];
                const recent = did && did > addDays(today, -21);
                const a = recent ? null : proposal(p.exercise, p.weeks);
                return <div key={p.exercise}>
                <a className="row" href={href("exercicio", p.exercise)}>
                  <Icon name="alert" size={16} />
                  <span className="grow small"><b>{p.exercise}</b><br /><span className="muted">{tr("Sem recorde há {0} semanas ({1} treinos). Melhor: {2} kg em {3}.", p.weeks, p.sessions, fmtKg(Math.round(p.best)), fmtShort(p.since))}</span></span>
                </a>
                {recent && <div className="tiny muted evo-act">{tr("Mudado em {0}. Dê 3 semanas para ver o efeito.", fmtShort(did))}</div>}
                {a && <div className="row evo-act"><span className="grow small">{say(a)}</span><AsyncButton className="btn sm" busyLabel="…" onClick={() => apply(p.exercise, a)}>{tr("Aplicar no plano")}</AsyncButton></div>}
                </div>;
              })}
              <div className="tiny muted">{tr("Aplicar muda o plano desta semana em diante, em todos os dias com o exercício. Sem proposta: há dor na região, ou a carga já está escrita no plano.")}</div>
            </div>
          </>
        )}
        {names.length > 0 && (
          <>
            {plats.length > 0 && <h3 className="evo-h">{tr("Todos os exercícios")}</h3>}
            <div className="evo-card evo-list">
              {names.map((n) => {
                const pts = series.get(n)!;
                const t = trendOf.get(n);
                return (
                  <a key={n} className="evo-ex" href={href("exercicio", n)}>
                    <span className="grow" style={{ minWidth: 0 }}>
                      <span className="t">{n}</span>
                      <span className="s">{tr("1RM estimado")} <b className="num">{fmtKg(Math.round(pts.at(-1)!.e1))} kg</b>{plateauOf.has(n) && <span className="tag warn" style={{ marginLeft: 6 }}>{tr("platô")}</span>}</span>
                    </span>
                    <Sparkline values={pts.slice(-10).map((p) => p.e1)} width={72} height={28} />
                    <span className={`evo-d num ${t && t.pct < 0 ? "down" : ""}`}>{t ? pct(t.pct) : "—"}</span>
                  </a>
                );
              })}
            </div>
          </>
        )}
      </div>
    );

  if (page === "recordes")
    return (
      <div className="evo">
        {sub(tr("Recordes"), tr("4 semanas"))}
        {prs.length ? <div className="evo-card evo-list">
            {[...new Map(prs.map((p) => [p.exercise, p] as const).sort((a, b) => a[1].date.localeCompare(b[1].date))).values()].sort((a, b) => b.date.localeCompare(a.date)).map((p) => (
              <a key={`${p.exercise}-${p.sessionId}`} className="evo-ex" href={href("exercicio", p.exercise)}>
                <Icon name="trophy" size={18} />
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="t">{p.exercise}</span>
                  <span className="s num">{p.kg != null ? fmtKg(p.kg) : tr("PC")} {tr("kg ×")} {p.reps} · {fmtShort(p.date)}</span>
                </span>
                <span className="evo-d num">{p.kind === "e1rm" ? `1RM ${fmtKg(Math.round(p.value))}` : `${fmtKg(p.value)} kg`}</span>
              </a>
            ))}
        </div> : <div className="card small muted">{tr("Nenhum recorde nas últimas 4 semanas.")}</div>}
      </div>
    );

  // resumo: o melhor e o pior exercício do plano (com 2+ treinos)
  const ranked = trends.filter((t) => names.includes(t.exercise));
  const ends = ranked.length > 1 ? [ranked[0], ranked.at(-1)!] : ranked;
  const months = data.sessions.filter((s) => s.date > addDays(today, -84)).length;
  return (
    <div className="evo">
      <div className="evo-hero">
        <div className="kick"><Term id="e1rm">{tr("Força estimada")}</Term> · {tr("4 semanas")}</div>
        <div className={`big ${hero != null && hero < 0 ? "down" : ""}`}>{hero == null ? "—" : pct(hero)}</div>
        <div className="small muted">
          {hero == null ? tr("Aparece quando você repetir exercícios por mais de 4 semanas.") : tr("{0} exercícios, contra as 8 semanas anteriores", trends.length)}
        </div>
      </div>

      <div className="evo-tiles">
        <a href={href("progresso", "evolucao", "recordes")}><b className="num">{prs.length}</b><span>{tr("Recordes")}</span></a>
        <a className={plats.length ? "warn" : ""} href={href("progresso", "evolucao", "forca")}><b className="num">{plats.length}</b><span>{tr("Em platô")}</span></a>
        <a href={href("progresso", "evolucao", "historico")}><b className="num">{months}</b><span>{tr("Treinos/12 sem")}</span></a>
      </div>

      <a className="evo-card evo-week" href={href("progresso", "evolucao", "musculos")}>
        <span className="evo-top"><b>{tr("Músculos nesta semana")}</b><span className="num">{hit}<small className="muted">/{muscles.length} {tr("na meta")}</small></span><Icon name="chevron" size={16} /></span>
        <span className="evo-duo">
          <BodyFigure side="front" heat={heat} width={48} decorative />
          <BodyFigure side="back" heat={heat} width={48} decorative />
          <span className="evo-lack">
            <span className="tiny muted">{!muscles.length ? tr("Nenhuma série nesta semana ainda.") : lacking.length ? tr("Falta mais") : tr("Todas as metas batidas")}</span>
            {lacking.map(({ m, v, g }) => <span key={m}><span className="ellipsis">{tr(MUSCLES[m].label)}</span><b className="num">{fmtKg(Math.round(v * 10) / 10)}<small className="muted">/{fmtKg(g)}</small></b></span>)}
          </span>
        </span>
      </a>

      {ends.length > 0 && (
        <div className="evo-card evo-list">
          {ends.map((t, i) => (
            <a key={t.exercise} className="evo-ex" href={href("exercicio", t.exercise)}>
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="s">{!i ? tr("Subiu mais") : t.pct < 0 ? tr("Caiu mais") : tr("Subiu menos")}</span>
                <span className="t ellipsis">{t.exercise}</span>
              </span>
              <Sparkline values={t.points.slice(-10).map((p) => p.e1)} width={60} height={26} />
              <span className={`evo-d num ${t.pct < 0 ? "down" : ""}`}>{pct(t.pct)}</span>
            </a>
          ))}
          <a className="evo-more" href={href("progresso", "evolucao", "forca")}>{tr("Ver os {0} exercícios", names.length)}<Icon name="chevron" size={16} /></a>
        </div>
      )}
    </div>
  );
}

const muscleRow = ({ m, v, g }: { m: MuscleId; v: number; g: number }) => (
  <div key={m} className="evo-m">
    <span className="ellipsis">{tr(MUSCLES[m].label)}</span>
    <span className="track"><i style={{ width: `${Math.min(100, (v / g) * 100)}%` }} className={v >= g ? "full" : ""} /></span>
    <b className="num">{fmtKg(Math.round(v * 10) / 10)}<span className="muted">/{fmtKg(g)}</span></b>
  </div>
);

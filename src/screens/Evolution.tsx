import { BodyFigure } from "../components/BodyFigure";
import { Icon } from "../components/Icon";
import { AsyncButton, Sparkline, toastError, toastUndo } from "../components/ui";
import { savePlan, setSetting } from "../db";
import { Term } from "../components/Term";
import { useActivePlan, useLibrary, useRestrictions, useSettings, useToday, useTrainingData } from "../hooks";
import { doneMuscleVolume, personalRecords } from "../lib/analytics";
import { addDays, fmtShort, mondayOf } from "../lib/calendar";
import { MUSCLES, VOLUME_ZONE, type MuscleId } from "../lib/muscles";
import { painAlerts } from "../lib/insights";
import { fmtKg, restrictionFor } from "../lib/prescription";
import { applyPlateau, medianPct, plateauAction, plateaus, strengthSeries, strengthTrends, type PlateauAction } from "../lib/progress";
import { href } from "../router";
import { tr } from "../i18n";

const pct = (v: number) => `${v >= 0 ? "+" : "−"}${Math.abs(v).toFixed(1).replace(".", ",")}%`;

/**
 * Evolução (Pulse 2, item 2): tela escura de painel, estilo WHOOP. Um número grande (a força estimada nas
 * últimas 4 semanas), o volume da semana no mapa muscular, a força de cada exercício do plano, platôs e recordes.
 */
export function Evolution() {
  const today = useToday();
  const data = useTrainingData();
  const library = useLibrary();
  const stored = useActivePlan();
  const settings = useSettings();
  const restrictions = useRestrictions(stored);
  if (!data || !library || !settings || stored === undefined) return null;
  if (!data.sessions.length) return <div className="card small muted">{tr("As análises aparecem depois do primeiro treino registrado.")}</div>;

  const series = strengthSeries(data.sessions, data.sets);
  const trends = strengthTrends(series, today);
  const hero = medianPct(trends);
  const plats = plateaus(series, today);
  const prs = personalRecords(data.sessions as never, data.sets as never).filter((p) => p.date >= addDays(today, -27));

  // semana atual (seg → hoje): séries por músculo × meta do plano (ou a faixa de 10–20)
  const monday = mondayOf(today);
  const ids = new Set(data.sessions.filter((s) => s.date >= monday && s.date <= today).map((s) => s.id));
  const weekSets = data.sets.filter((x) => ids.has(x.sessionId));
  const lib = new Map(library.map((e) => [e.name, e]));
  const vol = doneMuscleVolume(weekSets as never, (n) => lib.get(n)?.muscles);
  const targets = (stored?.plan.volumeTargets ?? {}) as Partial<Record<MuscleId, number>>;
  const goal = (m: MuscleId) => targets[m] ?? VOLUME_ZONE.min;
  const heat = new Map([...vol].map(([m, v]) => [m, Math.min(1, v / goal(m))]));
  const muscles = [...new Set([...(Object.keys(targets) as MuscleId[]), ...vol.keys()])]
    .map((m) => ({ m, v: vol.get(m) ?? 0, g: goal(m) }))
    .sort((a, b) => b.v / b.g - a.v / a.g);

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

  return (
    <div className="evo">
      <div className="evo-hero">
        <div className="kick"><Term id="e1rm">{tr("Força estimada")}</Term> · {tr("4 semanas")}</div>
        <div className={`big ${hero != null && hero < 0 ? "down" : ""}`}>{hero == null ? "—" : pct(hero)}</div>
        <div className="small muted">
          {hero == null ? tr("Aparece quando você repetir exercícios por mais de 4 semanas.") : tr("Mediana de {0} exercícios: últimas 4 semanas × as 8 anteriores.", trends.length)}
        </div>
      </div>

      <div className="evo-tiles">
        <div><b className="num">{prs.length}</b><span>{tr("recordes em 4 semanas")}</span></div>
        <div><b className="num">{weekSets.length}</b><span>{tr("séries nesta semana")}</span></div>
        <div className={plats.length ? "warn" : ""}><b className="num">{plats.length}</b><span>{tr("em platô")}</span></div>
      </div>

      <h3 className="evo-h">{tr("Esta semana por músculo")}</h3>
      <div className="evo-card">
        <div className="row" style={{ justifyContent: "center", gap: 18 }}>
          <BodyFigure side="front" heat={heat} width={112} />
          <BodyFigure side="back" heat={heat} width={112} />
        </div>
        {muscles.length ? (
          <div className="evo-muscles">
            {muscles.map(({ m, v, g }) => (
              <div key={m} className="evo-m">
                <span className="ellipsis">{tr(MUSCLES[m].label)}</span>
                <span className="track"><i style={{ width: `${Math.min(100, (v / g) * 100)}%` }} className={v >= g ? "full" : ""} /></span>
                <b className="num">{fmtKg(Math.round(v * 10) / 10)}<span className="muted">/{fmtKg(g)}</span></b>
              </div>
            ))}
          </div>
        ) : <div className="small muted center" style={{ marginTop: 10 }}>{tr("Nenhuma série nesta semana ainda.")}</div>}
        <div className="tiny dim center" style={{ marginTop: 10 }}>{Object.keys(targets).length ? tr("Séries feitas / meta do bloco · principal 1, secundário ½") : tr("Séries feitas / mínimo de 10 por semana · principal 1, secundário ½")}</div>
      </div>

      {plats.length > 0 && (
        <>
          <h3 className="evo-h">{tr("Platô")}</h3>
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
          <h3 className="evo-h">{tr("Força por exercício")}</h3>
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

      {prs.length > 0 && (
        <>
          <h3 className="evo-h">{tr("Recordes recentes")}</h3>
          <div className="evo-card evo-list">
            {prs.slice(0, 6).map((p) => (
              <a key={`${p.exercise}-${p.sessionId}`} className="evo-ex" href={href("exercicio", p.exercise)}>
                <Icon name="trophy" size={18} />
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="t">{p.exercise}</span>
                  <span className="s num">{p.kg != null ? fmtKg(p.kg) : tr("PC")} {tr("kg ×")} {p.reps} · {fmtShort(p.date)}</span>
                </span>
                <span className="evo-d num">{p.kind === "e1rm" ? `1RM ${fmtKg(Math.round(p.value))}` : `${fmtKg(p.value)} kg`}</span>
              </a>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

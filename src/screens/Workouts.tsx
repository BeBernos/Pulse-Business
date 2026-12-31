import { useLiveQuery } from "dexie-react-hooks";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { BodyFigure } from "../components/BodyFigure";
import { Icon } from "../components/Icon";
import { dayTint, PeekLine, PeekSheet, whenLabel } from "../components/PeekSheet";
import { PageHead, Sheet, toast, toastError } from "../components/ui";
import { activatePlan, dayColor, savePlan } from "../db";
import { activeSession, startFreestyle } from "../sessions";
import { useActivePlan, useLibrary, usePlans, useQueue, useRestrictions, useSettings, useToday, useTrainingData } from "../hooks";
import { newPlan } from "../lib/builder";
import { blockStatus, fmtShort, weekdayPt, weekOf, weekRange } from "../lib/calendar";
import { workHistory } from "../lib/coach";
import { MUSCLES, type MuscleId } from "../lib/muscles";
import { deckDays, peekDay, type Peek } from "../lib/peek";
import { restrictionFor } from "../lib/prescription";
import { back, go, href } from "../router";
import { tr } from "../i18n";

/** Músculos que só aparecem de costas: o boneco do cartão vira de lado. */
const BACK = new Set<MuscleId>(["dorsal", "costas_media", "trapezio_sup", "delt_post", "triceps", "lombar", "gluteo", "gluteo_medio", "posterior", "gastrocnemio", "soleo"]);

/** Último cartão visto: voltar do treino, do editor ou da espiada não perde o lugar. */
let lastKey: string | undefined;

/** Treinos: um cartão por treino, na ordem da fila (deslizar para os lados). `spy` = treino que já abre espiado (links do Início). */
export function Workouts({ spy }: { spy?: string }) {
  const stored = useActivePlan();
  const plans = usePlans();
  const settings = useSettings();
  const today = useToday();
  const restrictions = useRestrictions(stored);
  const library = useLibrary();
  const active = useLiveQuery(activeSession, []);
  const [switching, setSwitching] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const [peeking, setPeeking] = useState(spy);
  const [current, setCurrent] = useState(spy ?? lastKey);
  const rail = useRef<HTMLDivElement>(null);
  const data = useTrainingData();
  const queue = useQueue(data);
  const plan = stored?.plan;

  const cards = useMemo<Peek[]>(() => {
    if (!plan || !data || !queue || !library) return [];
    const history = workHistory(data.sessions, data.sets, today);
    return deckDays(plan, today, queue).map(({ day, date }) => peekDay({
      plan, day, date, today, history, library,
      blocked: (n) => !!restrictionFor(restrictions, n, date ?? today),
      light: !!settings?.lightUntil && (date ?? today) <= settings.lightUntil,
    }));
  }, [plan, data, queue, library, restrictions, today, settings?.lightUntil]);
  const at = Math.max(0, cards.findIndex((c) => c.day.key === current));
  const ready = cards.length > 0;

  // abre no cartão certo (o espiado ou o último visto), sem animação
  useLayoutEffect(() => {
    const el = rail.current;
    if (ready && el && at > 0) el.scrollLeft = at * el.clientWidth;
  }, [ready]);

  if (stored === undefined || !plans || (plan && !ready && plan.days.length > 0)) return <div className="screen" />;
  const week = plan ? Math.max(weekOf(plan, today), 1) : 1;
  const card = cards[at] as Peek | undefined;
  const peekAt = cards.findIndex((c) => c.day.key === peeking);

  function show(i: number, smooth = true) {
    const el = rail.current;
    el?.scrollTo({ left: i * el.clientWidth, behavior: smooth && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "smooth" : "instant" });
  }
  function see(key: string) {
    lastKey = key;
    setCurrent(key);
  }

  async function createPlan() {
    try {
      const p = newPlan(tr("Meu programa"), today, 8);
      await savePlan(p, !plan);
      go("treinos", "programa", p.block.id);
    } catch (e) {
      toastError(e);
    }
  }

  async function freestyle() {
    try {
      if (!active) await startFreestyle(today);
      go("treino");
    } catch (e) {
      toastError(e);
    }
  }

  const startDay = (key: string) => (active ? go("treino") : go("antes", key));
  const startText = (c: Peek, i: number) =>
    active ? tr("Continuar treino") : c.date === today ? tr("Começar treino") : i === 0 && c.date ? tr("Começar o próximo agora") : tr("Fazer {0} agora", c.day.name);

  const items: { icon: string; label: string; act: () => void }[] = [
    ...(plan ? [{ icon: "edit", label: tr("Editar programa"), act: () => go("treinos", "programa", plan.block.id) }] : []),
    ...(plan && (plan.rationale || plan.block.goal || plan.notes.length > 0) ? [{ icon: "info", label: tr("Por que este plano"), act: () => setWhyOpen(true) }] : []),
    ...(plans.length > 0 ? [{ icon: "layers", label: `${tr("Trocar de programa")} (${plans.length})`, act: () => setSwitching(true) }] : []),
    { icon: "upload", label: tr("Importar do Claude"), act: () => go("treinos", "importar") },
    { icon: "bolt", label: tr("Treino livre"), act: freestyle },
    { icon: "plus", label: tr("Novo programa"), act: createPlan },
  ];

  return (
    <>
    <div className="screen deck" style={plan && card ? dayTint(plan, card) : undefined}>
      <PageHead
        title={tr("Treinos")}
        right={<button className="icon-btn" onClick={() => setMenu(true)} aria-label={tr("Programa e mais opções")}><Icon name="more" /></button>}
      />

      {!plan && (
        <div className="hero">
          <div className="title-lg">{tr("Monte seu primeiro programa")}</div>
          <p className="muted small">{tr("Escolha os dias, os exercícios por grupo muscular, séries, repetições e cargas.")}</p>
          <button className="btn primary block" onClick={createPlan}><Icon name="plus" /> {tr("Criar programa")}</button>
          <a className="btn block" style={{ marginTop: 8 }} href={href("treinos", "importar")}><Icon name="upload" size={16} /> {tr("Importar do Claude")}</a>
        </div>
      )}

      {plan && card && (
        <>
          <div className="deck-tabs" role="tablist" aria-label={tr("Treinos na ordem da fila")}>
            {cards.map((c, i) => (
              <button key={c.day.key} role="tab" aria-selected={i === at} aria-label={`${c.day.name}, ${whenLabel(c.date, today)}`} style={dayTint(plan, c)} onClick={() => show(i)}>
                <span>{c.date ? weekdayPt(c.date) : tr("Treino")}</span><b className="num">{c.date ? Number(c.date.slice(8)) : c.day.key}</b>
              </button>
            ))}
          </div>
          <div className="deck-rail" ref={rail} tabIndex={0} aria-label={tr("Treinos na ordem da fila")} onScroll={(e) => {
            const el = e.currentTarget;
            const c = cards[Math.round(el.scrollLeft / el.clientWidth)];
            if (c && c.day.key !== current) see(c.day.key);
          }}>
            {cards.map((c, i) => (
              <section key={c.day.key} style={dayTint(plan, c)} aria-label={c.day.name}>
                <div className="deck-top">
                  <div>
                    <div className="pk-when">{i === 0 && c.date ? `${tr("Próximo")} · ` : ""}{whenLabel(c.date, today)}</div>
                    <h2>{c.day.name}</h2>
                    <div className="small muted"><span className="num">{c.minutes}</span> min · <span className="num">{c.sets}</span> {tr("séries")}</div>
                    <div className="deck-mus">{c.split.primary.slice(0, 4).map((m) => tr(MUSCLES[m].label)).join(", ")}</div>
                  </div>
                  {c.heat.size > 0 && <BodyFigure side={BACK.has(c.split.primary[0]) ? "back" : "front"} heat={c.heat} width={86} decorative />}
                </div>
                {c.main.length > 0 ? (
                  <div className="pk-list">{c.main.map((r, k) => <PeekLine key={`${k}-${r.ex.name}`} r={r} onClick={() => setPeeking(c.day.key)} />)}</div>
                ) : <div className="small muted" style={{ padding: "14px 0" }}>{tr("Sem exercícios ainda")}</div>}
                <button className="deck-extra" onClick={() => setPeeking(c.day.key)}>{tr("Aquecimento, última vez e vídeos")} <Icon name="chevron" size={16} /></button>
              </section>
            ))}
          </div>
        </>
      )}

      {plan && (
        <button className="deck-prog" onClick={() => setMenu(true)}>
          <span className="row between"><b className="ellipsis">{plan.block.name}</b><span className="small muted" style={{ flex: "none" }}>{
            blockStatus(plan, today) === "live" ? tr("Semana {0} de {1}", week, plan.block.weeks)
              : `${fmtShort(weekRange(plan, 1).start)} → ${fmtShort(weekRange(plan, plan.block.weeks).end)}`}</span></span>
          <span className="deck-ticks" style={{ gridTemplateColumns: `repeat(${plan.block.weeks}, minmax(0, 1fr))` }}>
            {Array.from({ length: plan.block.weeks }, (_, i) => i + 1).map((w) => <i key={w} className={blockStatus(plan, today) === "before" ? "" : w < week ? "past" : w === week ? "now" : ""} />)}
          </span>
        </button>
      )}

      {plan && card && <div className="deck-go"><button className="btn primary lg block" onClick={() => startDay(card.day.key)}>{startText(card, at)}</button></div>}

      <Sheet open={menu} onClose={() => setMenu(false)}>
        <div className="stack">
          <div className="title-md">{plan?.block.name ?? tr("Treinos")}</div>
          <div className="group">
            {items.map((x) => (
              <button key={x.icon} className="item" onClick={() => { setMenu(false); x.act(); }}>
                <Icon name={x.icon} size={19} /><span className="grow t" style={{ textAlign: "left" }}>{x.label}</span><Icon name="chevron" size={16} />
              </button>
            ))}
          </div>
        </div>
      </Sheet>

      {plan && (
        <Sheet open={whyOpen} onClose={() => setWhyOpen(false)}>
          <div className="stack">
            <div><div className="eyebrow">{tr("Por que este plano")}</div><div className="title-md">{plan.block.name}</div></div>
            {plan.block.goal && <div className="small"><b>{tr("Objetivo:")}</b> {plan.block.goal}</div>}
            {plan.rationale?.summary && <p className="small" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{plan.rationale.summary}</p>}
            {plan.rationale?.priorities?.length ? (
              <div className="group">
                {plan.rationale.priorities.map((x) => <div key={x.area} className="item"><div className="grow"><div className="t">{x.area}</div><div className="s" style={{ whiteSpace: "normal" }}>{x.why}</div></div></div>)}
              </div>
            ) : null}
            {plan.rationale?.method && <div className="small"><b>{tr("Método:")}</b> <span style={{ whiteSpace: "pre-wrap" }}>{plan.rationale.method}</span></div>}
            {plan.days.some((d) => d.focus) && (
              <div className="group">
                {plan.days.filter((d) => d.focus).map((d) => <div key={d.key} className="item"><span className="badge sm" style={{ ["--c" as string]: dayColor(plan, d) }}>{d.key}</span><div className="grow"><div className="t">{d.name}</div><div className="s" style={{ whiteSpace: "normal" }}>{d.focus}</div></div></div>)}
              </div>
            )}
            {plan.notes.length > 0 && <ul className="small" style={{ margin: 0, paddingLeft: 18 }}>{plan.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
            <div className="tiny dim">{tr("Explicações que vieram do Claude junto com o plano. O \"por quê\" de cada exercício aparece no treino e no editor do dia.")}</div>
          </div>
        </Sheet>
      )}

      <Sheet open={switching} onClose={() => setSwitching(false)}>
        <div className="stack">
          <div className="title-md">{tr("Programas")}</div>
          <div className="group">
            {plans.map((p) => (
              <div key={p.id} className="item">
                <button className="grow" style={{ textAlign: "left" }} onClick={async () => { const start = await activatePlan(p.id); setSwitching(false); toast(start ? tr("{0} começa sozinho em {1}", p.plan.block.name, fmtShort(start)) : tr("Ativo: {0}", p.plan.block.name)); }}>
                  <div className="t">{p.plan.block.name}</div>
                  <div className="s">{fmtShort(weekRange(p.plan, 1).start)} → {fmtShort(weekRange(p.plan, p.plan.block.weeks).end)} · {p.plan.days.length} {tr("dias")}</div>
                </button>
                {stored?.id === p.id ? <span className="tag accent">{tr("ativo")}</span> : settings?.activePlanId === p.id ? <span className="tag">{tr("começa em {0}", fmtShort(weekRange(p.plan, 1).start))}</span> : null}
                <a className="icon-btn" href={href("treinos", "programa", p.id)} onClick={() => setSwitching(false)} aria-label={tr("Editar")}><Icon name="edit" size={16} /></a>
              </div>
            ))}
          </div>
          <button className="btn block" onClick={() => { setSwitching(false); createPlan(); }}><Icon name="plus" /> {tr("Novo programa")}</button>
        </div>
      </Sheet>
    </div>
    {plan && stored && peekAt >= 0 && (
      <PeekSheet
        plan={plan} planId={stored.id} list={cards} at={peekAt} today={today}
        onGo={(i) => { setPeeking(cards[i].day.key); show(i, false); }}
        onClose={() => (spy ? back("treinos") : setPeeking(undefined))}
        onStart={startDay} startLabel={active ? tr("Continuar treino") : tr("Começar este agora")}
      />
    )}
    </>
  );
}

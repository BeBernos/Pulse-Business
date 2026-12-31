import { useLiveQuery } from "dexie-react-hooks";
import { useState } from "react";
import { Icon } from "../../components/Icon";
import { AsyncButton, Sheet, fmtDelta, toast, toastError } from "../../components/ui";
import { dayColor, db, setSetting, type Session, type SetEntry } from "../../db";
import { deleteSession } from "../../sessions";
import { useNow } from "../../hooks";
import { addDays, fmtLong, fmtShort, mondayOf, weekRange } from "../../lib/calendar";
import { fmtClock } from "../../lib/metrics";
import { fmtKg } from "../../lib/prescription";
import { href } from "../../router";
import { copyPlanInstructions } from "../../planText";
import { duplicateSession, type WeekReview } from "../../lib/insights";
import { SkipPicker } from "../../components/SkipPicker";
import { MUSCLES } from "../../lib/muscles";
import { dayOn, pickShortWeek, queueOrder, stalledPriorities, trainingDaysLeft, type QueueInput, type ShortWeek } from "../../lib/queue";
import type { Plan } from "../../lib/plan";
import { tr } from "../../i18n";

export function ActiveClock({ startedAt, name }: { startedAt: number; name: string }) {
  const now = useNow(1000);
  return <div className="small muted"><span className="num">{fmtClock(now - startedAt)}</span> · {name}</div>;
}

/** Fim de bloco: analisar o bloco com o Claude → pedir o próximo (com as cargas) → importar o arquivo. */
export function BlockEnd({ plan, today, ended, nextId }: { plan: Plan; today: string; ended: boolean; nextId: string | null }) {
  // revisão do fim do ciclo já gravada pelo Claude (gravar_analise com "block")
  const review = useLiveQuery(() => db.analyses.toArray().then((all) => all.findLast((a) => a.block === plan.block.id)), [plan.block.id]);
  // próximo bloco já importado: entra sozinho no dia dele
  const ready = useLiveQuery(async () => (nextId ? await db.plans.get(nextId) : undefined), [nextId]);
  const end = weekRange(plan, plan.block.weeks).end;
  const nextMonday = addDays(mondayOf(end), 7);
  const start = nextMonday > today ? nextMonday : addDays(mondayOf(today), 7);
  const ask = `Pedido: o bloco "${plan.block.name}" ${ended ? "terminou" : "termina"} em ${end}. Com base na análise do bloco (relatório que mandei) e nas minhas cargas acima, monte o PRÓXIMO bloco começando em ${start}, com semana leve a cada 4 a 6 semanas e metas de volume a partir das séries por semana que eu fiz de verdade. Explique as escolhas no "rationale", "focus" e "why". Mudança de treino só com a minha aprovação: me mostre o resumo antes de gerar o arquivo.`;
  return (
    <div className="card stack" style={{ marginTop: 12, borderColor: "color-mix(in srgb, var(--violet) 45%, transparent)" }}>
      <div><div className="eyebrow" style={{ color: "var(--violet)" }}>{ended ? tr("Bloco encerrado") : tr("Última semana do bloco")}</div><div className="title-md">{ended ? tr("{0} acabou em {1}", plan.block.name, fmtShort(end)) : tr("{0} termina em {1}", plan.block.name, fmtShort(end))}</div></div>
      {ready && <div className="small">{tr("{0} já está no app e começa sozinho em {1}.", ready.plan.block.name, fmtShort(weekRange(ready.plan, 1).start))}</div>}
      {!ready && <div className="small muted">{tr("Três passos para o próximo bloco começar em")} {fmtShort(start)}:</div>}
      <div className="group">
        {review ? (
          <a className="item" href={href("claude", review.id)}>
            <span className="step-n"><Icon name="check" size={14} stroke={3} /></span>
            <div className="grow"><div className="t">{tr("Revisão do ciclo pronta")}</div><div className="s">{review.title}</div></div>
            <Icon name="chevron" size={16} />
          </a>
        ) : (
          <a className="item" href={href("claude", "bloco")}>
            <span className="step-n">1</span>
            <div className="grow"><div className="t">{tr("Pedir a revisão do ciclo ao Claude")}</div><div className="s">{tr("Manda o relatório do ciclo inteiro; o Claude compara com o objetivo e grava a revisão aqui")}</div></div>
            <Icon name="chevron" size={16} />
          </a>
        )}
        {!ready && <button className="item" onClick={async () => toast((await copyPlanInstructions(ask)) ? tr("Copiado — cole na mesma conversa do Claude") : tr("Não consegui copiar"))}>
          <span className="step-n">2</span>
          <div className="grow" style={{ textAlign: "left" }}><div className="t">{tr("Pedir o próximo bloco")}</div><div className="s">{tr("Copia formato + biblioteca + suas cargas + o pedido")}</div></div>
          <Icon name="copy" size={16} />
        </button>}
        {!ready && <a className="item" href={href("treinos", "importar")}>
          <span className="step-n">3</span>
          <div className="grow"><div className="t">{tr("Importar o arquivo .json")}</div><div className="s">{tr("Nada muda até você tocar em “Importar e ativar”")}</div></div>
          <Icon name="chevron" size={16} />
        </a>}
      </div>
    </div>
  );
}

export const REVIEW_KEY = "pulso.weekReview";

/** Resumo da semana passada (aparece de segunda a quarta até fechar). */
/** Dia de treino que passou sem registro: "Treinou?" — sim leva a lançar o treino; não pede o motivo. Um dia por vez. */
/** Prioridade do plano parada há 10+ dias: diz o que parou e qual treino resolve. */
const STALLED_KEY = "pulso.stalledHide";
export function StalledCard({ plan, today, queue, data, trainedToday }: { plan: Plan; today: string; queue: QueueInput; data: { sessions: Session[]; sets: SetEntry[] }; trainedToday: boolean }) {
  const [hide, setHide] = useState(() => { try { return localStorage.getItem(STALLED_KEY) ?? ""; } catch { return ""; } });
  const s = today > hide ? stalledPriorities(plan, today, queue, data.sessions, data.sets) : null;
  if (!s) return null;
  const later = () => { const until = addDays(today, 6); setHide(until); try { localStorage.setItem(STALLED_KEY, until); } catch { /* sem armazenamento */ } };
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">{tr("Prioridade parada")}</div>
      <div className="bold">{tr("{0}: há {1} dias sem treino direto", s.muscles.map((m) => tr(MUSCLES[m].label)).join(", "), s.days)}</div>
      <div className="small muted">{tr("É prioridade do seu plano. O treino {0} resolve.", `${s.day.key} · ${s.day.name}`)}</div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        {!trainedToday && <a className="btn sm primary" href={href("antes", s.day.key)}>{tr("Fazer hoje")}</a>}
        <button className="btn sm" onClick={later}>{tr("Agora não")}</button>
      </div>
    </div>
  );
}

/** Semana curta: quantos treinos cabem até domingo → quais fazer (a pessoa aprova). O que ficar de fora abre a fila da próxima. */
export function ShortWeekSheet({ open, onClose, plan, today, queue, saved }: { open: boolean; onClose: () => void; plan: Plan; today: string; queue: QueueInput; saved: ShortWeek[] }) {
  const left = trainingDaysLeft(plan, today, queue);
  const [picked, setN] = useState<number | null>(null);
  const n = Math.min(picked ?? left - 1, left - 1);
  const days = open ? pickShortWeek(plan, today, n, queue) : [];
  const done = (key: string) => queue.done.some((x) => x.dayKey === key && x.date >= mondayOf(today));
  const out = queueOrder(plan, today, queue).filter((d) => !days.includes(d) && !done(d.key));
  return (
    <Sheet open={open} onClose={onClose}>
      <div className="stack">
        <div className="title-md">{tr("Quantos treinos cabem até domingo?")}</div>
        <div className="row wrap" style={{ gap: 6 }}>
          {Array.from({ length: Math.max(0, left - 1) }, (_, i) => i + 1).map((k) => <button key={k} className="chip" aria-pressed={k === n} onClick={() => setN(k)}>{k}</button>)}
        </div>
        <div className="small muted">{tr("Estes cobrem melhor as prioridades do plano e o que está parado há mais tempo:")}</div>
        <div className="group">
          {days.map((d) => (
            <div key={d.key} className="item">
              <span className="badge sm" style={{ ["--c" as string]: dayColor(plan, d) }}>{d.key}</span>
              <div className="grow" style={{ minWidth: 0 }}><div className="t ellipsis">{d.name}</div>{d.focus && <div className="s ellipsis">{d.focus}</div>}</div>
            </div>
          ))}
        </div>
        {out.length > 0 && <div className="small muted">{tr("Fica para a semana que vem: {0}. O plano não muda.", out.map((d) => d.key).join(", "))}</div>}
        <AsyncButton className="btn primary block" busyLabel="…" onClick={async () => {
          await setSetting("shortWeeks", [...saved, { from: today, until: addDays(mondayOf(today), 6), keys: days.map((d) => d.key) }].slice(-30));
          onClose();
        }}>{tr("Fazer só estes")}</AsyncButton>
      </div>
    </Sheet>
  );
}

/** Manhã seguinte a um treino com dor: voltou ao normal? (regra do plano; um toque) */
export function MorningCard({ sessions, today }: { sessions: Session[]; today: string }) {
  const s = sessions.at(-1);
  const pains = (s?.pains ?? []).filter((p) => p.intensity > 0);
  if (!s || s.painAfter || !pains.length || s.date >= today || s.date < addDays(today, -3)) return null;
  const say = (painAfter: NonNullable<Session["painAfter"]>) => db.sessions.update(s.id, { painAfter })
    .then(() => toast(painAfter === "ok" ? tr("Anotado: voltou ao normal") : tr("Anotado: por 7 dias, o que carrega essa região vai mais leve")), toastError);
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">{tr("Dor do treino {0}, {1}", s.dayKey, fmtShort(s.date))}</div>
      <div className="bold">{tr("Voltou ao normal?")}</div>
      <div className="small muted">{[...new Set(pains.map((p) => p.area))].map((a) => `${tr(a)} ${Math.max(...pains.filter((p) => p.area === a).map((p) => p.intensity))}/10`).join(" · ")}</div>
      <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn sm primary" onClick={() => say("ok")}>{tr("Voltou")}</button>
        <button className="btn sm" onClick={() => say("same")}>{tr("Ainda dói")}</button>
        <button className="btn sm" onClick={() => say("worse")}>{tr("Piorou")}</button>
      </div>
    </div>
  );
}

const LIGHT_KEY = "pulso.lightHide";
/** Gatilho de deload do plano: o app propõe, a pessoa decide. Aceitou → 7 dias com o treinador no modo leve. */
export function LightCard({ today }: { today: string }) {
  const [hide, setHide] = useState(() => { try { return localStorage.getItem(LIGHT_KEY) ?? ""; } catch { return ""; } });
  if (today <= hide) return null;
  const until = addDays(today, 6);
  const later = () => { setHide(until); try { localStorage.setItem(LIGHT_KEY, until); } catch { /* sem armazenamento */ } };
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">{tr("Sinais de cansaço")}</div>
      <div className="bold">{tr("Que tal uma semana leve?")}</div>
      <div className="small muted">{tr("A carga caiu nos 2 últimos treinos, com sono ruim e pouca disposição. É o gatilho de deload. O plano não muda: por 7 dias o treinador propõe menos séries e carga menor.")}</div>
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <AsyncButton className="btn sm primary" busyLabel="…" onClick={() => setSetting("lightUntil", until)}>{tr("Fazer semana leve")}</AsyncButton>
        <button className="btn sm" onClick={later}>{tr("Agora não")}</button>
      </div>
    </div>
  );
}

const DUP_KEY = "pulso.dupOk";
export function DuplicateCard({ sessions, sets }: { sessions: Session[]; sets: SetEntry[] }) {
  const [ok, setOk] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(DUP_KEY) ?? "[]"); } catch { return []; } });
  const dup = duplicateSession(sessions, sets, new Set(ok));
  if (!dup) return null;
  const keepBoth = () => { const next = [...ok, dup.key].slice(-20); setOk(next); try { localStorage.setItem(DUP_KEY, JSON.stringify(next)); } catch { /* sem armazenamento */ } };
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">{tr("Treino repetido?")}</div>
      <div className="bold">{dup.keep.dayKey} {dup.keep.dayName} · {fmtLong(dup.keep.date)}</div>
      <div className="small muted">{tr("Há dois registros neste dia: um com {0} séries e outro com {1}. Isso acontece quando dois celulares enviam o mesmo treino.", dup.keepSets, dup.extraSets)}</div>
      <div className="row wrap" style={{ gap: 8, marginTop: 10 }}>
        <button className="btn sm primary" onClick={() => deleteSession(dup.extra.id).then(() => toast(tr("Apagado. Fica 3 dias na lixeira, em Ajustes → Seus dados")), toastError)}>{tr("Apagar o de {0} séries", dup.extraSets)}</button>
        <button className="btn sm" onClick={keepBoth}>{tr("São dois treinos")}</button>
      </div>
    </div>
  );
}

export function MissedCard({ plan, days, queue, today }: { plan: Plan; days: string[]; queue: QueueInput; today: string }) {
  const [no, setNo] = useState<string | null>(null);
  const date = days[0];
  if (!date) return null;
  const d = dayOn(plan, date, today, queue);
  return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">{tr("Treinou?")}{days.length > 1 ? ` · ${tr("{0} dias sem registro", days.length)}` : ""}</div>
      <div className="bold" style={{ textTransform: "capitalize" }}>{fmtLong(date)}{d ? ` · ${d.key} ${d.name}` : ""}</div>
      <div className="small muted">{tr("Ficou sem registro. Treinou e esqueceu de lançar, ou não deu?")}</div>
      {no === date ? (
        <SkipPicker key={date} date={date} dayKey={d?.key} onDone={() => setNo(null)} />
      ) : (
        <div className="row" style={{ gap: 8, marginTop: 10 }}>
          <a className="btn sm" href={href("progresso", "dia", date)}>{tr("Treinei")}</a>
          <button className="btn sm primary" onClick={() => setNo(date)}>{tr("Não treinei")}</button>
        </div>
      )}
    </div>
  );
}

export function WeekReviewCard({ r, onClose }: { r: WeekReview; onClose: () => void }) {
  if (!r.planned && !r.done) return null;
  const dw = r.weight != null && r.weightPrev != null ? r.weight - r.weightPrev : null;
  return (
    <div className="card stack" style={{ marginTop: 12, gap: 12 }}>
      <div className="row between">
        <div><div className="eyebrow">{tr("Semana passada")}</div><div className="small muted num">{fmtShort(r.from)} → {fmtShort(r.to)}</div></div>
        <button className="icon-btn sm" onClick={onClose} aria-label={tr("Fechar")}><Icon name="close" size={16} /></button>
      </div>
      <div className="grid-3">
        <div><b className="num" style={{ fontSize: 22 }}>{r.done}<small className="muted">/{r.planned}</small></b><div className="tiny muted">{tr("treinos")}</div></div>
        <div><b className="num" style={{ fontSize: 22 }}>{r.sets}</b><div className="tiny muted">{tr("séries")}</div></div>
        <div><b className="num" style={{ fontSize: 22 }}>{r.prs}</b><div className="tiny muted">{tr("recordes")}</div></div>
      </div>
      {r.weight != null && <div className="small">{tr("Peso médio:")} <b className="num">{fmtKg(Math.round(r.weight * 10) / 10)} kg</b>{dw != null && <span className="muted"> ({fmtDelta(dw)} {tr("vs semana anterior")})</span>}</div>}
      {r.muscles.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <div className="tiny muted">{tr("Metas de volume do bloco (séries)")}</div>
          {r.muscles.map((m) => (
            <div key={m.id} className="row between small">
              <span>{tr(MUSCLES[m.id].label)}</span>
              <b className="num" style={{ color: m.done >= m.target ? "var(--blue)" : "var(--amber)" }}>{fmtKg(m.done)} / {fmtKg(m.target)}</b>
            </div>
          ))}
        </div>
      )}
      <a className="btn sm block" href={href("progresso", "evolucao")}>{tr("Ver no Progresso")}</a>
    </div>
  );
}

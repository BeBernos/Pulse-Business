import type { CheckIn } from "./insights";
import { PAIN_LIMIT } from "./insights";
import { daysBetween } from "./calendar";
import { e1rm } from "./metrics";
import type { MuscleId } from "./muscles";
import type { Plan, PlanDay } from "./plan";
import { prescribe, timedSeconds } from "./prescription";
import { suggestSubstitutes } from "./substitutes";

/**
 * Treinador do dia (Pulse 2, item 1): com o check-in e as cargas da última vez, propõe mudanças no treino de hoje —
 * carga de cada exercício, trocar o que dói, cortar volume num dia ruim. Nada entra sozinho: a tela mostra a lista
 * (cada item com liga/desliga) e só o que a pessoa deixar ligado vai para a sessão. O plano continua mandando:
 * carga explícita no plano (byWeek/kg) só muda para baixo: num dia ruim ou depois de semanas sem o exercício.
 */

interface Lib { name: string; group: string; pattern: string; equipment: string; kind?: string; unilateral?: boolean; vetoed?: boolean; muscles?: { primary: MuscleId[]; secondary: MuscleId[] } }
/** Séries de trabalho feitas na última vez (em ordem). */
export type LastWork = { kg: number | null; reps: number | null; rir?: number | null; auto?: boolean }[];

// `unsure` = começa desligada: no "up", o topo da faixa veio só de séries concluídas sem mexer nos números; no "fail", as
// reps ainda couberam na faixa (a falha pode ter sido só anotação)
export type CoachChange =
  | { id: string; type: "kg"; exOrder: number; name: string; kg: number; from: number; why: "up" | "down" | "back" | "hold" | "fail" | "light" | "hurt"; days?: number; unsure?: boolean }
  | { id: string; type: "rep"; exOrder: number; name: string; kg: number; next: number; reps: number[] }
  | { id: string; type: "cut"; exOrder: number; name: string; from: number; to: number; min?: number; light?: boolean }
  | { id: string; type: "swap"; exOrder: number; name: string; to: string; area: string }
  | { id: string; type: "skip"; exOrder: number; name: string; area: string; min?: number };
// `min` em cut/skip = saiu por falta de tempo ("Tenho X minutos", `lib/fit.ts`), não por dor ou dia ruim

/** Dia: 0 ruim (energia e sono baixos), 1 abaixo (um dos dois baixo), 2 normal, 3 ótimo (os dois altos). */
export function readiness(ci: CheckIn): 0 | 1 | 2 | 3 {
  if (ci.energy === 0 && ci.sleep === 0) return 0;
  if (ci.energy === 0 || ci.sleep === 0) return 1;
  return ci.energy === 2 && ci.sleep === 2 ? 3 : 2;
}

/** "8–10" → [8, 10]; 10 → [10, 10]; tempo ou texto → null. */
export function repRange(reps: number | string): [number, number] | null {
  if (typeof reps === "number") return [reps, reps];
  if (timedSeconds(reps) != null) return null;
  const m = reps.match(/(\d+)\s*(?:[–-]\s*(\d+))?/);
  return m ? [Number(m[1]), Number(m[2] ?? m[1])] : null;
}

/** Menor salto quando o histórico não ensina: barra/Smith 5 (2,5 de cada lado), halter 1 ou 2, máquina pesada 5, resto 2,5. */
export function stepFor(equipment: string | undefined, kg: number): number {
  if (equipment === "Barra" || equipment === "Smith") return 5;
  if (equipment === "Halter") return kg < 10 ? 1 : 2;
  return equipment === "Máquina" && kg >= 80 ? 5 : 2.5;
}

/**
 * Salto real do aparelho: a menor distância entre as cargas já usadas neste exercício (pilha de 7 em 7, cabo de 1,25…).
 * Diferença menor que 1 kg é a mesma carga anotada de dois jeitos (6,25 e 6,3); acima de 7,5 é troca de anilhas, não o
 * salto mínimo. `up` = próxima carga: uma já usada que esteja perto, senão a atual mais o salto.
 */
export function loadStep(top: number, loads: readonly number[], equipment?: string): { step: number; up: number } {
  const known = [...new Set([...loads, top])].sort((a, b) => b - a).filter((k, i, l) => !l.slice(0, i).some((x) => x - k < 1));
  const gaps = known.slice(1).map((k, i) => Math.round((known[i] - k) * 4) / 4).filter((g) => g <= 7.5);
  const step = gaps.length ? Math.min(...gaps) : stepFor(equipment, top);
  const near = known.filter((k) => k >= top + 1 && k < top + step * 1.9).at(-1);
  return { step, up: near ?? top + step };
}

/** Volta gradual: 3+ semanas sem o exercício começa ~10% abaixo; 6+ semanas, ~15%. */
export const GAP_DAYS = 21;
const backOff = (days: number) => (days >= 42 ? 0.15 : 0.1);
const lower = (top: number, step: number, pct: number) => top - Math.max(1, Math.round((top * pct) / step)) * step;

/** Uma repetição a mais no total: soma na primeira das séries mais fracas (8, 8, 8 → 9, 8, 8). */
export function oneMore(last: LastWork, n: number): number[] {
  const reps = Array.from({ length: n }, (_, i) => (last[i] ?? last.at(-1)!).reps!);
  const weak = reps.indexOf(Math.min(...reps));
  return reps.map((r, i) => (i === weak ? r + 1 : r));
}

/** O exercício carrega a região dolorida? ("Outro" sem dizer onde não troca nada.) */
export function stresses(area: string, e: Lib | undefined): boolean {
  if (!e?.muscles) return false;
  const p = new Set(e.muscles.primary);
  const a = area.toLowerCase();
  if (a.startsWith("joelho")) return p.has("quadriceps") || e.pattern === "Agachamento" || e.pattern === "Unilateral Perna";
  if (a.startsWith("lombar")) return p.has("lombar") || e.pattern === "Hinge" || (e.pattern === "Agachamento" && e.equipment === "Barra");
  if (a.startsWith("cotovelo")) return ["triceps", "biceps", "braquial", "antebraco"].some((m) => p.has(m as MuscleId));
  if (a.startsWith("quadril")) return p.has("gluteo") || p.has("gluteo_medio") || p.has("adutores") || ["Hinge", "Agachamento", "Unilateral Perna"].includes(e.pattern);
  if (a.startsWith("posterior")) return p.has("posterior") || e.pattern === "Hinge";
  if (a.startsWith("panturrilha") || a.startsWith("tornozelo")) return p.has("gastrocnemio") || p.has("soleo") || e.pattern === "Agachamento" || e.pattern === "Unilateral Perna";
  if (a.startsWith("costas")) return p.has("dorsal") || p.has("costas_media") || p.has("trapezio_sup") || p.has("lombar");
  if (a.startsWith("peito")) return p.has("peito") || p.has("peito_sup");
  if (a.startsWith("pescoço")) return p.has("trapezio_sup") || e.pattern === "Press Vertical";
  if (a.startsWith("punho")) return p.has("antebraco") || p.has("braquial") || (e.equipment === "Barra" && e.pattern.startsWith("Press"));
  if (a.startsWith("ombro")) return ["delt_ant", "delt_lat", "manguito"].some((m) => p.has(m as MuscleId)) || e.pattern === "Press Vertical" || e.pattern === "Press Inclinado";
  return false;
}

/** "1–2" → 1; sem número → NaN. */
const rirMin = (rir?: string) => Number((rir ?? "").match(/\d+/)?.[0] ?? NaN);
/** 2+ treinos seguidos terminando na falha num exercício em que o plano pede repetição de reserva. */
const failing = (p: CoachInput, name: string, rir?: string) => (p.fails?.(name) ?? 0) >= 2 && rirMin(rir) >= 1;

interface CoachInput {
  plan: Plan; day: PlanDay; week: number; checkin: CheckIn;
  last: (name: string) => LastWork | undefined;
  days?: (name: string) => number | undefined;
  loads?: (name: string) => number[];
  fails?: (name: string) => number;
  /** Dor marcada neste exercício na última vez que ele apareceu ("Doeu aqui"). */
  hurt?: (name: string) => Hurt | undefined;
  /** Regiões que não tinham voltado ao normal na manhã seguinte, nos últimos 7 dias (`days` = dias desde aquele treino). */
  sore?: { area: string; days: number }[];
  library: readonly Lib[];
  blocked?: (name: string) => boolean;
  /** Semana leve escolhida no Início: menos séries e carga em tudo, como num dia ruim. */
  light?: boolean;
}
export interface Hurt { area: string; intensity: number; date: string }

/** Doeu acima do limite neste exercício, ou a região dele amanheceu dolorida: hoje vai mais leve. */
const aching = (p: CoachInput, name: string, e?: Lib) => (p.hurt?.(name)?.intensity ?? 0) > PAIN_LIMIT || (p.sore ?? []).some((a) => stresses(a.area, e));
/** O exercício já foi feito mais leve depois daquele treino: segura, sem descer de novo. */
const eased = (p: CoachInput, name: string, e?: Lib) => (p.hurt?.(name)?.intensity ?? 0) <= PAIN_LIMIT && (p.sore ?? []).filter((a) => stresses(a.area, e)).every((a) => (p.days?.(name) ?? Infinity) < a.days);

/**
 * Mudanças propostas para o dia. Regras:
 * - Carga (só musculação, meta em reps e com histórico): sem carga no plano, parte da maior carga da última vez;
 *   bateu o topo da faixa em todas as séries com o RIR pedido → sobe o salto real do aparelho (`loadStep`), se ele for
 *   de até 10% ou se a força estimada couber na faixa com a carga nova; senão, mantém a carga e pede uma repetição a
 *   mais. Não sobe em dia abaixo/ruim, deload, 5+ dias parado ou 14+ dias sem este exercício.
 * - 3+ semanas sem o exercício → recomeça abaixo da última carga (`GAP_DAYS`), também quando o plano traz a carga.
 * - Dia ruim → ~10% abaixo (no mínimo um salto). Carga do plano só desce.
 * - Dois treinos seguidos na falha (RIR 0) quando o plano pede reserva: se o plano sobe a carga, segura a da última vez.
 *   Sem subida no plano → propõe ~10% abaixo (v1.51.0): ligada se alguma série ficou abaixo da faixa; senão, desligada.
 * - Carga mista (60, 60, 70): não sobe; o salto só vale com todas as séries na mesma carga.
 * - Doeu acima do limite neste exercício na última vez, ou a região não voltou ao normal na manhã seguinte → ~10% abaixo.
 * - Aquecimento e volta à calma: nenhuma proposta de carga ou corte.
 * - Dor acima do limite: o que carrega a região troca pelo substituto do plano ou por um parecido, nunca vetado nem
 *   que carregue a região; sem parecido, pula hoje.
 * - Dia ruim: exercícios com 3+ séries de trabalho perdem a última.
 */
export function coachChanges(p: CoachInput): CoachChange[] {
  const out: CoachChange[] = [];
  const lib = new Map(p.library.map((e) => [e.name, e]));
  const r = p.light ? 0 : readiness(p.checkin);
  const pain = p.checkin.pain && p.checkin.pain.intensity > PAIN_LIMIT ? p.checkin.pain.area : undefined;
  const inDay = new Set(p.day.exercises.map((e) => e.name));
  p.day.exercises.forEach((ex, i) => {
    const e = lib.get(ex.name);
    if (ex.cardio || (e?.kind && e.kind !== "strength") || p.blocked?.(ex.name)) return;
    const rx = prescribe(p.plan, ex, p.week);
    const work = rx.sets.filter((s) => s.kind === "work");
    if (!work.length) return;

    if (pain && stresses(pain, e)) {
      // troca mais leve: nada de barra livre nem levantamento terra no lugar de outro movimento
      const ok = (n: string) => { const c = lib.get(n); return !!c && !p.blocked?.(n) && !inDay.has(n) && !stresses(pain, c) && c.kind !== "mobility" && c.equipment !== "Barra" && (c.pattern !== "Hinge" || e?.pattern === "Hinge"); };
      const to = [...(ex.sub ? [ex.sub] : []), ...suggestSubstitutes(ex.name, p.library, inDay, 30)].find(ok);
      if (to) out.push({ id: `swap:${i}`, type: "swap", exOrder: i, name: ex.name, to, area: pain });
      else out.push({ id: `skip:${i}`, type: "skip", exOrder: i, name: ex.name, area: pain });
      return;
    }

    if (ex.block === "warmup" || ex.block === "cooldown") return;

    if (r === 0 && work.length >= 3) out.push({ id: `cut:${i}`, type: "cut", exOrder: i, name: ex.name, from: work.length, to: work.length - 1, ...(p.light && { light: true }) });

    const range = repRange(work[0].reps);
    const last = (p.last(ex.name) ?? []).filter((s) => (s.kg ?? 0) > 0 && (s.reps ?? 0) > 0);
    if (!range || !last.length || e?.equipment === "Peso Corporal") return;
    const top = Math.max(...last.map((s) => s.kg!));
    const { step, up } = loadStep(top, p.loads?.(ex.name) ?? [], e?.equipment);
    const days = p.days?.(ex.name) ?? 0;
    const kgChange = (kg: number, from: number, why: Extract<CoachChange, { type: "kg" }>["why"]) => out.push({ id: `kg:${i}`, type: "kg", exOrder: i, name: ex.name, kg, from, why, ...(why === "back" && { days }), ...((why === "up" ? last.every((s) => s.auto) : why === "fail" && last.every((s) => s.reps! >= range[0])) && { unsure: true }) });
    const planned = work.map((s) => s.kg).filter((k): k is number => k != null);
    const plan = planned.length ? Math.max(...planned) : null;
    if (days >= GAP_DAYS) {
      const kg = lower(top, step, backOff(days));
      if (kg > 0 && kg < (plan ?? top)) kgChange(kg, plan ?? top, "back");
      return;
    }
    if (p.light || aching(p, ex.name, e)) {
      if (!p.light && eased(p, ex.name, e)) return;
      const base = Math.min(top, plan ?? top);
      const kg = lower(base, step, 0.1);
      if (kg >= base * 0.75) kgChange(kg, plan ?? top, p.light ? "light" : "hurt");
      return;
    }
    // na falha há 2+ treinos com o plano pedindo reserva: a carga está pesada demais (num salto grande demais, só segura)
    const ease = (from: number) => { const kg = lower(Math.min(top, from), step, 0.1); if (kg >= from * 0.75) kgChange(kg, from, "fail"); };
    if (plan != null) {
      // o plano manda; num dia ruim, volta para a carga da última vez se o plano pedir mais
      if (r === 0 && top < plan) kgChange(top, plan, "down");
      else if (top < plan && failing(p, ex.name, rx.rir)) kgChange(top, plan, "hold");
      else if (failing(p, ex.name, rx.rir)) ease(plan);
      return;
    }
    if (r === 0) {
      // carga leve em que um salto já é mais de um quarto do peso: fica como está (as séries já diminuem)
      const kg = lower(top, step, 0.1);
      if (kg >= top * 0.75) kgChange(kg, top, "down");
      return;
    }
    if (failing(p, ex.name, rx.rir)) return ease(top);
    const rirLo = rirMin(rx.rir);
    const hit = last.length >= work.length && last.every((s) => top - s.kg! < 1 && s.reps! >= range[1] && (s.rir == null || Number.isNaN(rirLo) || s.rir >= rirLo));
    if (!hit || r < 2 || rx.deload || (p.checkin.idle ?? 0) >= 5 || days >= 14) return;
    // com a carga nova, a série mais fraca ainda chega perto do mínimo da faixa?
    const weakest = Math.min(...last.map((s) => e1rm(s.kg!, s.reps!, s.rir)));
    const fits = 30 * (weakest / up - 1) - (Number.isNaN(rirLo) ? 0 : rirLo) >= range[0] - 1;
    if (up <= top * 1.1 || fits) kgChange(up, top, "up");
    else out.push({ id: `rep:${i}`, type: "rep", exOrder: i, name: ex.name, kg: top, next: up, reps: oneMore(last, work.length) });
  });
  return out;
}

/** Meta de reps por série de trabalho. `hold` = repetir as reps deixando reserva (vinha na falha). */
export interface SetGoal { name: string; reps: number[]; last: number[]; hold?: boolean }

/**
 * Meta por série (8, 8, 8 → 9, 8, 8), sem esperar bater o topo da faixa em todas: uma repetição a mais que a última vez,
 * até o topo da faixa. Vale onde a carga de hoje é a da última vez: fica de fora o que tem carga no plano, mudou de carga
 * ou foi trocado/pulado pelo treinador, deload, dia abaixo do normal e volta depois de parado.
 */
export function setGoals(p: CoachInput & { changes: readonly CoachChange[] }): SetGoal[] {
  if (p.light || readiness(p.checkin) < 2 || (p.checkin.idle ?? 0) >= 5) return [];
  const lib = new Map(p.library.map((e) => [e.name, e]));
  const out: SetGoal[] = [];
  for (const [i, ex] of p.day.exercises.entries()) {
    const kind = lib.get(ex.name)?.kind;
    if (ex.cardio || (kind && kind !== "strength") || ex.block === "warmup" || ex.block === "cooldown" || p.blocked?.(ex.name) || aching(p, ex.name, lib.get(ex.name))) continue;
    if (p.changes.some((c) => c.exOrder === i && c.type !== "cut")) continue;
    const rx = prescribe(p.plan, ex, p.week);
    const work = rx.sets.filter((s) => s.kind === "work");
    const cut = p.changes.find((c) => c.exOrder === i && c.type === "cut");
    const n = cut?.type === "cut" ? cut.to : work.length;
    const range = work.length ? repRange(work[0].reps) : null;
    const last = (p.last(ex.name) ?? []).filter((s) => (s.reps ?? 0) > 0);
    if (rx.deload || !range || !last.length || work.some((s) => s.kg != null) || (p.days?.(ex.name) ?? 0) >= 14) continue;
    const was = Array.from({ length: n }, (_, j) => (last[j] ?? last.at(-1)!).reps!);
    if (failing(p, ex.name, rx.rir)) out.push({ name: ex.name, reps: was, last: was, hold: true });
    else if (Math.min(...was) < range[1]) out.push({ name: ex.name, reps: oneMore(last, n), last: was });
  }
  return out;
}

/** Alvo da próxima vez de um exercício: carga e reps por série. */
export interface NextTarget { name: string; kg: number | null; reps: (number | string)[]; main: boolean }

/** O que buscar na próxima vez deste treino, num dia normal: a mesma conta do treinador, com o treino que acabou de ser feito. */
export function nextTargets(p: Omit<CoachInput, "checkin">): NextTarget[] {
  const input = { ...p, checkin: { energy: 1, sleep: 1 } as CheckIn };
  const changes = coachChanges(input).filter((c) => (c.type === "kg" && !c.unsure) || c.type === "rep") as Extract<CoachChange, { type: "kg" | "rep" }>[];
  const goals = setGoals({ ...input, changes });
  return p.day.exercises.flatMap((ex, i) => {
    const last = (p.last(ex.name) ?? []).filter((s) => (s.reps ?? 0) > 0);
    const work = prescribe(p.plan, ex, p.week).sets.filter((s) => s.kind === "work");
    if (ex.cardio || ex.block === "warmup" || ex.block === "cooldown" || p.blocked?.(ex.name) || !last.length || !work.length || !repRange(work[0].reps)) return [];
    const c = changes.find((x) => x.exOrder === i);
    const planned = work.map((s) => s.kg).filter((k): k is number => k != null);
    const top = planned.length ? Math.max(...planned) : Math.max(0, ...last.map((s) => s.kg ?? 0)) || null;
    const goal = goals.find((g) => g.name === ex.name)?.reps;
    const kg = c ? c.kg : top;
    const reps = c?.type === "rep" ? c.reps : goal ?? (planned.length ? work.filter((s) => s.kg === top).map((s) => s.reps) : work.map((s) => s.reps));
    return [{ name: ex.name, kg, reps, main: !!ex.main }];
  });
}

/** Cada mudança em uma frase, sempre em português (vai para o relatório do Claude; a tela usa `changeLabel`). */
export function changeText(c: CoachChange): string {
  if (c.type === "kg") return `${c.name}: ${fmt(c.from)} → ${fmt(c.kg)} kg (${c.why === "up" ? "bateu o topo da faixa" : c.why === "back" ? `${c.days} dias sem fazer` : c.why === "hold" ? "2 treinos seguidos na falha, segura a carga" : c.why === "fail" ? "2 treinos seguidos na falha com o plano pedindo reserva" : c.why === "light" ? "semana leve" : c.why === "hurt" ? "doeu na última vez" : "dia ruim"})`;
  if (c.type === "rep") return `${c.name}: ${fmt(c.kg)} kg, meta ${c.reps.join(", ")} (o próximo peso, ${fmt(c.next)} kg, é um salto grande)`;
  if (c.type === "cut") return `${c.name}: ${c.from} → ${c.to} séries (${c.min ? `para caber em ${c.min} min` : c.light ? "semana leve" : "dia ruim"})`;
  if (c.type === "swap") return `${c.name} → ${c.to} (dor: ${c.area})`;
  return `${c.name}: pulado (${c.min ? `para caber em ${c.min} min` : `dor: ${c.area}`})`;
}

/** Meta por série em uma frase (português, para o Claude). */
export const goalText = (g: SetGoal) => `${g.name}: meta ${g.reps.join(", ")}${g.hold ? " com reserva (vinha na falha)" : ""}, última vez ${g.last.join(", ")}`;

/** A mesma frase em partes, para a tela passar por `tr`: [texto, ...números]. */
export function changeLabel(c: CoachChange): [string, ...(string | number)[]] {
  if (c.type === "kg" && c.why === "back") return ["{0} → {1} kg: {2} dias sem fazer, volta mais leve", fmt(c.from), fmt(c.kg), c.days ?? 0];
  if (c.type === "kg" && c.why === "hold") return ["{0} → {1} kg: 2 treinos seguidos na falha, segure a carga", fmt(c.from), fmt(c.kg)];
  if (c.type === "kg" && c.why === "fail") return [c.unsure ? "{0} → {1} kg: 2 treinos seguidos na falha. Ligue se está pesado demais" : "{0} → {1} kg: 2 treinos seguidos na falha e abaixo da faixa de reps", fmt(c.from), fmt(c.kg)];
  if (c.type === "kg" && c.why === "light") return ["{0} → {1} kg: semana leve", fmt(c.from), fmt(c.kg)];
  if (c.type === "kg" && c.why === "hurt") return ["{0} → {1} kg: doeu na última vez, vai mais leve", fmt(c.from), fmt(c.kg)];
  if (c.type === "cut" && c.light) return ["{0} → {1} séries: semana leve", c.from, c.to];
  if (c.type === "rep") return ["Mantém {0} kg e busca {1} reps: o próximo peso ({2} kg) é um salto grande", fmt(c.kg), c.reps.join(", "), fmt(c.next)];
  if (c.type === "kg" && c.unsure) return ["{0} → {1} kg: ligue se você fez mesmo todas as reps da última vez", fmt(c.from), fmt(c.kg)];
  if (c.type === "kg") return c.why === "up" ? ["{0} → {1} kg: na última vez bateu o topo da faixa", fmt(c.from), fmt(c.kg)] : ["{0} → {1} kg: dia ruim, carga mais leve", fmt(c.from), fmt(c.kg)];
  if (c.type === "cut" && c.min) return ["{0} → {1} séries: para caber em {2} min", c.from, c.to, c.min];
  if (c.type === "skip" && c.min) return ["Fica de fora hoje: para caber em {0} min", c.min];
  if (c.type === "cut") return ["{0} → {1} séries: dia ruim, menos volume", c.from, c.to];
  if (c.type === "swap") return ["Trocar por {0}: não carrega {1}", c.to, c.area];
  return ["Pular hoje: carrega {0} e não há troca que poupe", c.area];
}

const fmt = (kg: number) => (Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(".", ","));

interface HistSession { id: string; date: string; startedAt: number; pains?: { area: string; intensity: number; exercise?: string }[]; painAfter?: string }

/** Histórico de cada exercício para o treinador: última vez, dias desde ela e todas as cargas já usadas. */
export function workHistory(sessions: readonly HistSession[], sets: Parameters<typeof lastWorkOf>[1], today: string) {
  const dates = new Map(sessions.map((s) => [s.id, s.date]));
  const lastDate = new Map<string, string>();
  const loads = new Map<string, Set<number>>();
  for (const x of sets) {
    const d = dates.get(x.sessionId);
    if (!d) continue;
    if (d > (lastDate.get(x.exercise) ?? "")) lastDate.set(x.exercise, d);
    if (x.kg) loads.set(x.exercise, (loads.get(x.exercise) ?? new Set()).add(x.kg));
  }
  const newest = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const areas = new Map<string, HistSession>();
  for (const s of newest) for (const a of s.pains ?? []) if (a.intensity > 0 && !areas.has(a.area)) areas.set(a.area, s);
  return {
    last: lastWorkOf(sessions, sets),
    hurt: (name: string): Hurt | undefined => {
      const s = newest.find((x) => x.pains?.some((a) => a.exercise === name) || sets.some((y) => y.sessionId === x.id && y.exercise === name));
      const a = s?.pains?.find((x) => x.exercise === name && x.intensity > 0);
      return a && { area: a.area, intensity: a.intensity, date: s!.date };
    },
    sore: [...areas].filter(([, s]) => (s.painAfter === "same" || s.painAfter === "worse") && daysBetween(s.date, today) <= 7).map(([area, s]) => ({ area, days: daysBetween(s.date, today) })),
    fails: (name: string) => {
      const bySession = new Map<string, (number | null)[]>();
      for (const x of sets) if (x.exercise === name && dates.has(x.sessionId)) bySession.set(x.sessionId, [...(bySession.get(x.sessionId) ?? []), x.rir ?? null]);
      // série sem RIR não conta como falha; treino sem nenhum RIR não diz nada
      const recent = sessions.filter((s) => bySession.get(s.id)?.some((x) => x != null)).sort((a, b) => b.startedAt - a.startedAt).map((s) => bySession.get(s.id)!);
      const ok = recent.findIndex((r) => r.filter((x) => x === 0).length < r.length / 2);
      return ok < 0 ? recent.length : ok;
    },
    days: (name: string) => (lastDate.has(name) ? daysBetween(lastDate.get(name)!, today) : undefined),
    loads: (name: string) => [...(loads.get(name) ?? [])],
  };
}

/** "Última vez" de cada exercício a partir dos treinos finalizados (séries de trabalho feitas, em ordem). */
export function lastWorkOf(sessions: readonly { id: string; startedAt: number }[], sets: readonly { sessionId: string; exercise: string; setIndex: number; kg: number | null; reps: number | null; rir?: number | null; auto?: boolean }[]): (name: string) => LastWork | undefined {
  const when = new Map(sessions.map((s) => [s.id, s.startedAt]));
  const best = new Map<string, { at: number; sid: string }>();
  for (const x of sets) {
    const at = when.get(x.sessionId);
    if (at == null) continue;
    const cur = best.get(x.exercise);
    if (!cur || at > cur.at) best.set(x.exercise, { at, sid: x.sessionId });
  }
  return (name) => {
    const b = best.get(name);
    return b && sets.filter((x) => x.sessionId === b.sid && x.exercise === name).sort((a, c) => a.setIndex - c.setIndex);
  };
}

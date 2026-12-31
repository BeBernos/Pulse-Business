// Demonstração pública (build com VITE_DEMO=1, publicada no GitHub Pages): sem conta e sem servidor, o app abre com
// um atleta fictício (Rafael): um bloco de treino que começou há 8 semanas, as sessões feitas com cargas subindo,
// pesagens e medidas, no idioma do navegador. Tudo é gerado no aparelho; um dia novo recomeça a demonstração.
import { db, importPlan, newId, setSetting, type SetEntry } from "./db";
import { parsePlan } from "./lib/plan";
import { prescribe } from "./lib/prescription";
import seedPlan from "./data/seed-plan.json";

const iso = (d: Date) => d.toISOString().slice(0, 10);
const EN = !navigator.language.startsWith("pt");
const DIAS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;

export async function seedDemo(): Promise<void> {
  const hoje = new Date(Date.now() - 3 * 3600e3); // dia em São Paulo
  const hojeIso = iso(hoje);
  if ((await db.sessions.count()) > 0 && localStorage.getItem("pulse.demoDay") === hojeIso) return;
  await Promise.all([db.sessions.clear(), db.sets.clear(), db.measures.clear(), db.skips.clear(), db.plans.clear(), db.analyses.clear()]);
  localStorage.setItem("pulse.demoDay", hojeIso);

  const inicio = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), hoje.getUTCDate() - ((hoje.getUTCDay() + 6) % 7) - 56));
  const raw = structuredClone(seedPlan) as typeof seedPlan & { block: { startDate: string; name: string } };
  raw.block.startDate = iso(inicio);
  raw.block.name = EN ? "Powerbuilding · 13 weeks" : "Powerbuilding · 13 semanas";
  if (EN) for (const [w, l] of Object.entries(raw.block.weekLabels)) (raw.block.weekLabels as Record<string, string>)[w] = l.replace("Tipo", "Type");
  if (EN) for (const d of raw.days) d.name = d.name.replace("agachamento", "squat").replace("terra", "deadlift");
  const r = parsePlan(JSON.stringify(raw, (k, v) => (k === "note" || k === "notes" ? undefined : v)));
  if (!r.ok) return;
  const plan = r.plan;
  await importPlan(plan, true);
  await setSetting("lang", EN ? "en" : "pt");
  await setSetting("name", "Rafael");
  await setSetting("heightCm", 180);
  await setSetting("sex", "m");
  await setSetting("goalWeight", 80);

  const base = (nome: string) => 20 + ([...nome].reduce((a, c) => a + c.charCodeAt(0), 0) % 11) * 5;
  for (let n = 0; ; n++) {
    const d = new Date(inicio.getTime() + n * 864e5);
    const data = iso(d);
    if (data >= hojeIso) break;
    const key = (plan.schedule as Record<string, string | null>)[DIAS[d.getUTCDay()]];
    if (!key) continue;
    if (n === 45) { await db.skips.put({ date: data, reason: EN ? "Travel" : "Viagem" }); continue; }
    const day = plan.days.find((x) => x.key === key)!;
    const semana = Math.floor(n / 7) + 1;
    const t0 = Date.parse(data) + 9.5 * 3600e3; // 06:30 em São Paulo
    const sid = newId();
    await db.sessions.put({ id: sid, planId: plan.block.id, week: semana, dayKey: day.key, dayName: day.name, color: day.color ?? "#FF3B5C", date: data,
      startedAt: t0, endedAt: t0 + 62 * 60e3, status: "done", deload: semana === 7, fatigue: 3,
      exercises: day.exercises.map((e) => ({ name: e.name, plannedName: e.name, restSec: e.restSec ?? 90 })) });
    const sets: SetEntry[] = [];
    day.exercises.forEach((e, exOrder) => {
      // carga escrita no plano; sem ela, uma inventada que sobe 2,5 kg a cada duas semanas
      const extra = Math.round((base(e.name) + Math.floor((semana - 1) / 2) * 2.5) * (semana === 7 ? 0.6 : 1) / 2.5) * 2.5;
      const work = prescribe(plan, e, semana).sets.filter((x) => x.kind === "work");
      work.forEach((x, j) => {
        const kg = x.kg ?? extra;
        const reps = (parseInt(String(x.reps), 10) || 10) - (j === work.length - 1 && x.kg == null ? 1 : 0);
        sets.push({ id: newId(), sessionId: sid, exOrder, exercise: e.name, setIndex: j, kind: "work", targetKg: x.kg ?? null, targetReps: x.reps, kg,
          reps, rir: 2, done: true, completedAt: t0 + (exOrder * 4 + j) * 150e3 });
      });
    });
    await db.sets.bulkPut(sets);
  }
  const pesos = [85.1, 84.8, 84.9, 84.4, 84.3, 84.0, 83.6, 83.5, 83.1, 82.8, 82.7];
  await db.measures.bulkPut(pesos.map((value, i) => ({ id: newId(), date: iso(new Date(inicio.getTime() + i * 5.5 * 864e5)), type: "peso" as const, value })));
  await db.measures.bulkPut([
    { id: newId(), date: iso(inicio), type: "cintura", value: 90 },
    { id: newId(), date: hojeIso, type: "cintura", value: 88 },
    { id: newId(), date: hojeIso, type: "pescoco", value: 39 },
    { id: newId(), date: hojeIso, type: "braco", value: 37.5 },
  ]);
  // a revisão da semana passada, como o conector do Claude grava
  const seg = new Date(inicio.getTime() + 49 * 864e5);
  await db.analyses.put({ id: newId(), createdAt: inicio.getTime() + 55.9 * 864e5, from: iso(seg), to: iso(new Date(seg.getTime() + 6 * 864e5)),
    ...(EN ? {
      title: "Week 8: five out of five, pulldown stuck",
      summary: "First week after the deload and every workout got done. Squat and deadlift followed the plan and body weight keeps going down slowly, with strength going up. The only lift standing still is the pulldown.",
      highlights: ["5 of 5 workouts", "Squat and deadlift loads as planned", "About 0.3 kg less per week, no strength lost"],
      attention: ["Wide Grip Lat Pulldown: same load and reps for weeks"],
      exercises: [{ name: "Chest Dips", note: "Up since the start of the block.", trend: "up" as const }, { name: "Wide Grip Lat Pulldown", note: "Aim for one more rep before adding load.", trend: "flat" as const }],
      nextSteps: ["Add one rep to the first pulldown set", "Keep the weigh-ins going twice a week"],
    } : {
      title: "Semana 8: cinco de cinco, puxada parada",
      summary: "Primeira semana depois do deload e todos os treinos feitos. Agachamento e terra seguiram o plano, e o peso continua caindo devagar com a força subindo. Só a puxada está parada.",
      highlights: ["5 de 5 treinos", "Cargas de agachamento e terra como no plano", "Uns 0,3 kg a menos por semana, sem perder força"],
      attention: ["Wide Grip Lat Pulldown: mesma carga e repetições há semanas"],
      exercises: [{ name: "Chest Dips", note: "Subiu desde o começo do bloco.", trend: "up" as const }, { name: "Wide Grip Lat Pulldown", note: "Buscar uma repetição a mais antes de subir a carga.", trend: "flat" as const }],
      nextSteps: ["Uma repetição a mais na primeira série da puxada", "Manter as duas pesagens por semana"],
    }) });
}

/** Selo fixo no topo: tudo é fictício. */
export function seloDemo(): void {
  const s = document.createElement("div");
  s.textContent = EN ? "Demo · fictional data" : "Demonstração · dados fictícios";
  s.style.cssText = "position:fixed;top:env(safe-area-inset-top,0px);left:50%;transform:translateX(-50%);z-index:9999;padding:0 10px;border-radius:0 0 8px 8px;background:#E8590C;color:#fff;font:600 10px/1.6 Inter,system-ui,sans-serif;pointer-events:none;box-shadow:0 4px 14px rgba(0,0,0,.25)";
  document.body.append(s);
}

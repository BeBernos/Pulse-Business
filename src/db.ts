import Dexie, { type DBCore, type EntityTable, type Middleware } from "dexie";
import type { Analysis } from "./lib/analysis";
import { LIBRARY } from "./lib/library";
import { currentPlan, isoDay, keepPast, weekRange } from "./lib/calendar";
import { type Sex } from "./lib/body";
import type { CardioMachine, CardioValues } from "./lib/cardio";
import { isGreenish } from "./lib/color";
import { type CardioTarget, type DayBlock, type Plan, type PlanDay, type Restriction } from "./lib/plan";
import { type CheckIn } from "./lib/insights";
import type { MuscleMap } from "./lib/muscles";
import type { ShortWeek } from "./lib/queue";

export type ExerciseKind = "strength" | "mobility" | "cardio";
export type { CardioMachine };

export interface Exercise {
  name: string;
  /** Musculação (padrão), mobilidade/alongamento (por tempo ou reps, não conta volume) ou cardio (métricas). */
  kind?: ExerciseKind;
  /** Cardio: qual aparelho — define as métricas registradas (lib/cardio.ts). */
  machine?: CardioMachine;
  group: string;
  equipment: string;
  pattern: string;
  unilateral: boolean;
  blocks: string[];
  notes: string;
  vetoed: boolean;
  custom?: boolean;
  muscles?: MuscleMap;
  /** Link de vídeo escolhido pelo usuário (sem ele, o app abre a busca no YouTube pelo nome). */
  video?: string;
}

/** Vídeo do movimento: o link salvo, ou a busca no YouTube pelo nome exato (nomes do app da academia). */

export interface StoredPlan {
  id: string;
  plan: Plan;
  importedAt: number;
}

export interface Pain {
  area: string;
  intensity: number; // 0–10
  note?: string;
  /** Exercício em que doeu ("Doeu aqui", no treino). */
  exercise?: string;
}

export interface SessionExercise {
  /** Exercício efetivamente feito (pode ser o substituto). */
  name: string;
  /** Exercício que estava no plano. */
  plannedName: string;
  sub?: string | null;
  restSec: number;
  rir?: string;
  perSide?: boolean;
  priority?: boolean;
  main?: boolean;
  handle?: string | null;
  notes?: string;
  /** Por que este exercício (explicação do Claude no plano). */
  why?: string;
  prescriptionNote?: string;
  restricted?: "vetoed" | "suspended";
  skipped?: boolean;
  /** Acrescentado pela pessoa na hora (não veio do plano): remover apaga de vez; os do plano só ficam "fora de hoje". */
  added?: boolean;
  superset?: string;
  /** Aquecimento / principal / volta à calma (do plano). */
  block?: DayBlock;
  /** Mobilidade ou cardio (sem campo = musculação). */
  kind?: ExerciseKind;
  /** Cardio: aparelho e metas. */
  machine?: CardioMachine;
  cardio?: CardioTarget;
}

export interface Session {
  id: string;
  planId: string;
  week: number;
  dayKey: string;
  dayName: string;
  color: string;
  date: string;
  startedAt: number;
  endedAt?: number;
  status: "active" | "done";
  /** Treino livre: montado na hora, fora do plano. */
  freestyle?: boolean;
  deload: boolean;
  /** Duração estimada pelo plano no início da sessão (min). */
  estimatedMin?: number;
  exercises: SessionExercise[];
  fatigue?: number; // 1–5
  notes?: string;
  pains?: Pain[];
  /** Manhã seguinte: a dor voltou ao normal? */
  painAfter?: "ok" | "same" | "worse";
  /** Como chegou ao treino (pergunta antes de começar, na Atmosfera). */
  checkin?: CheckIn;
}

export interface SetEntry {
  id: string;
  sessionId: string;
  exOrder: number;
  exercise: string;
  setIndex: number;
  kind: "warmup" | "work";
  targetKg: number | null;
  targetReps: number | string;
  kg: number | null;
  reps: number | null;
  rir: number | null;
  done: boolean;
  completedAt?: number;
  /** true: concluída sem mexer nos números (vieram prontos); false: ainda por fazer, mas a pessoa já mexeu. */
  auto?: boolean;
  /** Rampa automática do 1º exercício: ao trocar de exercício, as cargas são refeitas. */
  ramp?: boolean;
  /** Anotação da série (ex.: "pegada fechada", "fisgou no joelho"). */
  note?: string;
  /** Série de mobilidade ou sessão de cardio: fica fora de volume, recordes e contagem de séries. */
  mode?: "mobility" | "cardio";
  /** Cardio: o que foi feito (tempo, distância, FC…). */
  cardio?: CardioValues;
}

/** Dia em que o treino agendado não foi feito, com motivo (calendário). */
export interface Skip {
  date: string;
  dayKey?: string;
  reason: string;
}

/** Foto de progresso (fica só no aparelho). */
export interface Photo {
  id: string;
  date: string;
  pose: PhotoPose;
  blob: Blob;
  thumb: Blob;
  note?: string;
  /** Quando foi copiada para o servidor (sem campo = só neste aparelho). Não é índice: não muda o schema. */
  serverAt?: number;
}

export type PhotoPose = "frente" | "lado" | "costas";
export const POSES: { id: PhotoPose; label: string }[] = [
  { id: "frente", label: "Frente" },
  { id: "lado", label: "Lado" },
  { id: "costas", label: "Costas" },
];

export const SKIP_REASONS = ["Descanso extra", "Dor/lesão", "Doença", "Viagem", "Trabalho", "Sem tempo", "Outro"];

export interface Flag {
  exercise: string;
  type: "vetoed" | "suspended";
  until?: string;
  reason?: string;
}

export interface Setting {
  key: string;
  value: unknown;
}

export interface Measure {
  id: string;
  date: string;
  type: MeasureType;
  value: number;
  note?: string;
}

export type MeasureType =
  | "peso"
  | "gordura"
  | "pescoco"
  | "ombros"
  | "peito"
  | "braco"
  | "antebraco"
  | "cintura"
  | "abdomen"
  | "quadril"
  | "coxa"
  | "panturrilha";

/** `how` = como medir (aparece ao tocar no ponto do corpo). */
export const MEASURE_TYPES: Record<MeasureType, { label: string; unit: string; how: string }> = {
  peso: { label: "Peso", unit: "kg", how: "Ao acordar, depois do banheiro, sempre na mesma balança." },
  gordura: { label: "Gordura corporal", unit: "%", how: "Bioimpedância ou dobras — use sempre o mesmo método." },
  pescoco: { label: "Pescoço", unit: "cm", how: "Logo abaixo do pomo de Adão, fita na horizontal." },
  ombros: { label: "Ombros", unit: "cm", how: "Volta completa na parte mais larga dos deltoides, braços relaxados." },
  peito: { label: "Peito", unit: "cm", how: "Na linha dos mamilos, após expirar normalmente." },
  braco: { label: "Braço", unit: "cm", how: "Bíceps contraído, na parte mais volumosa." },
  antebraco: { label: "Antebraço", unit: "cm", how: "Parte mais grossa, braço estendido e mão fechada." },
  cintura: { label: "Cintura", unit: "cm", how: "Na altura do umbigo, abdômen relaxado, ao expirar." },
  abdomen: { label: "Abdômen", unit: "cm", how: "Ponto mais largo da barriga, entre umbigo e quadril." },
  quadril: { label: "Quadril", unit: "cm", how: "Parte mais larga dos glúteos, pés juntos." },
  coxa: { label: "Coxa", unit: "cm", how: "Logo abaixo do glúteo, parte mais grossa, perna relaxada." },
  panturrilha: { label: "Panturrilha", unit: "cm", how: "Parte mais grossa, em pé, peso distribuído." },
};

/* ---------------- banco local (um por pessoa) ---------------- */

/** Tabelas que sincronizam com o servidor (fotos e `meta` ficam só no aparelho). */
export const SYNCED_TABLES = ["exercises", "plans", "sessions", "sets", "flags", "settings", "measures", "skips", "analyses"] as const;
export type SyncedTable = (typeof SYNCED_TABLES)[number];
const isSynced = (name: string): name is SyncedTable => (SYNCED_TABLES as readonly string[]).includes(name);

/** Ajustes do aparelho (não acompanham a pessoa em outro aparelho). */
export const LOCAL_SETTINGS = new Set<string>(["deviceId", "remindOn", "vibrate", "sound", "keepAwake", "liveNotify", "lastBackupAt"]);

/** Lápide: registro apagado aqui que o servidor ainda precisa saber. */
export interface Tomb {
  key: string; // `${t}|${k}`
  t: SyncedTable;
  k: string;
  u: number;
  _d: number;
}

/** Estado local (cursor da sincronização, relatório da migração…). Nunca sincroniza. */
export interface Meta {
  key: string;
  value: unknown;
}

export type PulsoDB = Dexie & {
  exercises: EntityTable<Exercise, "name">;
  plans: EntityTable<StoredPlan, "id">;
  sessions: EntityTable<Session, "id">;
  sets: EntityTable<SetEntry, "id">;
  flags: EntityTable<Flag, "exercise">;
  settings: EntityTable<Setting, "key">;
  measures: EntityTable<Measure, "id">;
  skips: EntityTable<Skip, "date">;
  /** análises do Claude coladas no app (Fase 4) */
  analyses: EntityTable<Analysis, "id">;
  photos: EntityTable<Photo, "id">;
  tombs: EntityTable<Tomb, "key">;
  meta: EntityTable<Meta, "key">;
};

/**
 * Carimbo `u` (ms) sempre crescente neste aparelho: duas mudanças no mesmo milissegundo
 * não empatam. Em cada registro vence o maior `u` (worker/sync.js).
 */
let lastU = 0;
export function stamp(): number {
  const now = Date.now();
  lastU = now > lastU ? now : lastU + 1;
  return lastU;
}

/** Id de texto, ordenável pelo tempo, único entre aparelhos (substitui os números automáticos). */
export function newId(): string {
  const r = crypto.getRandomValues(new Uint8Array(8));
  return Date.now().toString(36).padStart(9, "0") + Array.from(r, (b) => (b % 36).toString(36)).join("");
}

/** Avisa a sincronização que houve mudança local (ela espera uns segundos e envia). */
let localChangeListener: (() => void) | null = null;
export function onLocalChange(fn: (() => void) | null): void {
  localChangeListener = fn;
}

/** Transações que aplicam o que veio do servidor: não viram "falta enviar". */
const remoteTx = new WeakSet<object>();

/** Roda `fn` numa transação marcada como "vinda do servidor/semente" (sem carimbo, sem lápide). */
export async function remoteWrite<T>(database: PulsoDB, tables: string[], fn: () => Promise<T>): Promise<T> {
  return database.transaction("rw", tables, async (tx) => {
    remoteTx.add(tx.idbtrans);
    return fn();
  });
}

/**
 * Por baixo de todas as telas: toda gravação numa tabela sincronizada ganha `u` (quando mudou) e
 * `_d = 1` (falta enviar); todo apagar deixa uma lápide em `tombs`, na mesma transação.
 * Assim nenhum "salvar" do app precisa saber que a sincronização existe.
 */
const syncMiddleware: Middleware<DBCore> = {
  stack: "dbcore",
  name: "pulso-sync",
  create(down) {
    return {
      ...down,
      transaction(stores, mode, options) {
        const scope = mode === "readwrite" && stores.some(isSynced) && !stores.includes("tombs") ? [...stores, "tombs"] : stores;
        return down.transaction(scope, mode, options);
      },
      table(name) {
        const table = down.table(name);
        if (!isSynced(name)) return table;
        return {
          ...table,
          async mutate(req) {
            if (remoteTx.has(req.trans)) return table.mutate(req);
            localChangeListener?.();
            if (req.type === "add" || req.type === "put") {
              // edição feita em cima de uma versão tem de vencê-la, mesmo com o relógio deste aparelho atrasado
              const old = req.type === "put" ? await table.getMany({ trans: req.trans, keys: req.values.map((v) => table.schema.primaryKey.extractKey!(v)) }) : [];
              return table.mutate({ ...req, values: req.values.map((v, i) => ({ ...v, u: Math.max(stamp(), (old[i]?.u ?? 0) + 1), _d: 1 })) });
            }
            const keys: unknown[] =
              req.type === "delete"
                ? req.keys
                : ((await table.query({ trans: req.trans, values: false, query: { index: table.schema.primaryKey, range: req.range } })).result as unknown[]);
            const old = keys.length ? await table.getMany({ trans: req.trans, keys: keys as never }) : [];
            const res = await table.mutate(req);
            if (keys.length)
              await down.table("tombs").mutate({
                type: "put",
                trans: req.trans,
                values: keys.map((k, i) => ({ key: `${name}|${k}`, t: name, k: String(k), u: Math.max(stamp(), (old[i]?.u ?? 0) + 1), _d: 1 })),
              });
            return res;
          },
        };
      },
    };
  },
};

export const SCHEMA = {
  exercises: "&name, group, _d",
  plans: "&id, importedAt, _d",
  sessions: "&id, date, status, planId, [planId+week], _d",
  sets: "&id, sessionId, exercise, [exercise+completedAt], _d",
  flags: "&exercise, _d",
  settings: "&key, _d",
  measures: "&id, date, type, [type+date], _d",
  skips: "&date, _d",
  photos: "&id, date, pose",
  tombs: "&key, _d",
  meta: "&key",
};

/** Versão 2: tabela `analyses` (só acrescenta; nada do que existe muda). */
export const SCHEMA_V2 = { ...SCHEMA, analyses: "&id, createdAt, _d" };

export function createDb(name: string): PulsoDB {
  const d = new Dexie(name) as PulsoDB;
  d.version(1).stores(SCHEMA);
  d.version(2).stores(SCHEMA_V2);
  d.use(syncMiddleware);
  /*
   * Atualização de versão do banco com o app aberto em outra aba/instância (ex.: PWA antigo + aba nova):
   * sem isto, a versão nova fica esperando a antiga soltar o banco e todo "salvar" trava em silêncio.
   * A instância antiga fecha a conexão e recarrega já na versão nova.
   */
  d.on("versionchange", () => {
    d.close();
    if (typeof window !== "undefined") window.location.reload();
    return false;
  });
  d.on("blocked", () => {
    if (typeof window !== "undefined") window.dispatchEvent(new CustomEvent("app-error", { detail: "O app está aberto em outra aba/janela. Feche as outras para concluir a atualização." }));
  });
  return d;
}

/** Banco da pessoa atual (aberto no início, antes de desenhar a tela — `openDb` em main.tsx). */
export let db: PulsoDB;

export function openDb(name: string): PulsoDB {
  db = createDb(name);
  return db;
}

/** Troca o banco atual por um já aberto (testes com dois "aparelhos"). */
export function selectDb(d: PulsoDB): void {
  db = d;
}

export const DEFAULT_COLORS = ["#FF3B5C", "#3B9BFF", "#F5B942", "#C7CBD6", "#8B7BFF", "#FF8A3D"];

export function dayColor(plan: Plan, day: PlanDay): string {
  const fallback = DEFAULT_COLORS[plan.days.indexOf(day) % DEFAULT_COLORS.length];
  return day.color && !isGreenish(day.color) ? day.color : fallback;
}

/* ---------------- settings ---------------- */

export interface AppSettings {
  activePlanId: string | null;
  barKg: number;
  plates: number[];
  vibrate: boolean;
  sound: boolean;
  keepAwake: boolean;
  /** Treino ativo na barra de notificações ao sair do app (e aviso do fim do descanso). */
  liveNotify: boolean;
  name: string;
  heightCm: number | null;
  /** Para as fórmulas de gordura (Marinha/RFM) e as faixas; sem informar = masculino. */
  sex: Sex | null;
  /** Idioma da interface (por pessoa, sincronizado); instruções para o Claude ficam em português. */
  lang: "pt" | "en";
  goalWeight: number | null;
  /** Descanso padrão (s) para exercícios adicionados na hora. */
  defaultRest: number;
  /** Lembretes por notificação. */
  remindOn: boolean;
  remindWorkout: boolean;
  remindTime: string;
  remindForgot: boolean;
  remindForgotTime: string;
  remindBackup: boolean;
  /** Tipo de treino da pessoa: Pilates/funcional põe esses grupos primeiro e tira o RIR do treino. */
  focus: "strength" | "pilates";
  /** Quem você é na Mesa (app de dieta): "rafael", "marina", "theo"; null = o login da conta. */
  familyPerson: string | null;
  /** Pesagem guiada: lembrete nos dias escolhidos (0 = domingo … 6 = sábado), se ainda não pesou no dia. */
  remindWeigh: boolean;
  weighDays: number[];
  weighTime: string;
  /** Sono da última noite vindo do atalho do iPhone (worker/atalho.js). */
  lastSleep: { date: string; h: number } | null;
  /** Semana leve aceita no Início: vale até este dia. */
  lightUntil: string | null;
  /** Semanas curtas aprovadas no Início (`lib/queue.ts`); as antigas ficam para o calendário não contar falta. */
  shortWeeks: ShortWeek[];
  /** Platôs com mudança aplicada pelo app: exercício → dia. */
  plateauDone: Record<string, string>;
  deviceId: string | null;
  lastBackupAt: number | null;
}

export const DEFAULT_SETTINGS: AppSettings = {
  activePlanId: null,
  barKg: 20,
  plates: [20, 10, 5, 2.5],
  vibrate: true,
  sound: true,
  keepAwake: true,
  liveNotify: true,
  name: "",
  heightCm: null,
  sex: null,
  lang: "pt",
  goalWeight: null,
  defaultRest: 90,
  remindOn: false,
  remindWorkout: true,
  remindTime: "05:30",
  remindForgot: true,
  remindForgotTime: "21:00",
  remindBackup: true,
  focus: "strength",
  familyPerson: null,
  remindWeigh: false,
  weighDays: [1, 4],
  weighTime: "07:00",
  lastSleep: null,
  lightUntil: null,
  shortWeeks: [],
  plateauDone: {},
  deviceId: null,
  lastBackupAt: null,
};

export async function getSettings(): Promise<AppSettings> {
  const rows = await db.settings.toArray();
  const out = { ...DEFAULT_SETTINGS } as Record<string, unknown>;
  for (const r of rows) out[r.key] = r.value;
  return out as unknown as AppSettings;
}

export async function setSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void> {
  await db.settings.put({ key, value });
  if (key === "activePlanId") resync();
}

/* ---------------- seed ---------------- */

/** Exercícios que saíram da biblioteca do app. */
const RETIRED = ["Running in place", "Jumping Jacks", "Arm Circles"];

export async function ensureSeeded(): Promise<void> {
  // a biblioteca vem com o app (não sincroniza): só sobe o exercício que a pessoa criar ou editar
  await remoteWrite(db, ["exercises"], async () => {
    const lib = LIBRARY;
    const have = new Set((await db.exercises.toCollection().primaryKeys()) as string[]);
    // exercício novo na biblioteca do app (ou banco recém-criado): entra sem marcar "falta enviar"
    const missing = lib.filter((e) => !have.has(e.name));
    if (missing.length) await db.exercises.bulkAdd(missing.map((e) => ({ ...e, _d: 0 }) as Exercise));
    // tirados da biblioteca (pedido do Rafael, 03/12): somem do aparelho se ninguém editou; o histórico guarda o nome
    await db.exercises.where("name").anyOf(RETIRED).filter((e) => !e.custom && (e as Exercise & { _d?: number })._d !== 1).delete();
    // instalações antigas: completa o mapa de músculos sem mexer no resto
    const seed = new Map(lib.map((e) => [e.name, e.muscles]));
    await db.exercises
      .filter((e) => !e.muscles && seed.has(e.name))
      .modify((e) => {
        e.muscles = seed.get(e.name);
      });
  });
}

/* ---------------- planos ---------------- */

/** Escolhe o plano ativo. Devolve a data em que ele começa, se o bloco em andamento continua até lá; senão, null. */
export async function activatePlan(id: string): Promise<string | null> {
  await setSetting("activePlanId", id);
  const now = await planToday();
  const plan = (await db.plans.get(id))?.plan;
  return plan && now?.id !== id ? weekRange(plan, 1).start : null;
}

/** O plano que vale em `iso` (`currentPlan`); sem escolha gravada, o último importado. */
export async function planToday(iso = isoDay()): Promise<StoredPlan | null> {
  const plans = await db.plans.orderBy("importedAt").toArray();
  return currentPlan(plans, (await getSettings()).activePlanId, iso) ?? plans.at(-1) ?? null;
}

export async function importPlan(plan: Plan, activate = true): Promise<void> {
  await db.transaction("rw", db.plans, db.settings, db.exercises, async () => {
    // semanas já passadas não mudam: ficam com a versão de antes
    plan = keepPast((await db.plans.get(plan.block.id))?.plan, plan, isoDay());
    await db.plans.put({ id: plan.block.id, plan, importedAt: Date.now() });
    if (activate) await db.settings.put({ key: "activePlanId", value: plan.block.id });
    const known = new Set(await db.exercises.toCollection().primaryKeys());
    const fresh = plan.days
      .flatMap((d) => d.exercises.flatMap((e) => [e.name, e.sub ?? null]))
      .filter((n): n is string => !!n && !known.has(n));
    for (const name of new Set(fresh))
      await db.exercises.add({ name, group: "Outros", equipment: "", pattern: "", unilateral: false, blocks: [], notes: "Criado na importação de plano", vetoed: false, custom: true });
  });
  resync();
}

/** Restrições do plano + flags do usuário (as do usuário vencem) + vetos da biblioteca. */
export async function effectiveRestrictions(plan: Plan | undefined): Promise<Restriction[]> {
  const flags = await db.flags.toArray();
  const vetoedLib = (await db.exercises.toArray()).filter((e) => e.vetoed);
  const byName = new Map<string, Restriction>();
  for (const e of vetoedLib) byName.set(e.name, { exercise: e.name, type: "vetoed", reason: e.notes });
  for (const r of plan?.restrictions ?? []) byName.set(r.exercise, r);
  for (const f of flags) byName.set(f.exercise, { exercise: f.exercise, type: f.type, until: f.until, reason: f.reason });
  return [...byName.values()];
}

/** Tira os campos internos da sincronização (`u`, `_d`). */
export function plain<T extends object>(row: T): T {
  const { u: _u, _d: _dd, ...rest } = row as T & { u?: number; _d?: number };
  return rest as T;
}

/** Forma comparável de um exercício (ordem das chaves fixa, sem campos internos/vazios). */
const fingerprint = (e: Exercise) =>
  JSON.stringify(
    Object.entries(plain(e))
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b)),
  );
const LIB_PRINTS = new Map(LIBRARY.map((e) => [e.name, fingerprint(e)]));

/** Exercício criado pela pessoa ou editado (vídeo, notas, músculos…) — o resto é a biblioteca do app. */
export function differsFromLibrary(e: Exercise): boolean {
  return LIB_PRINTS.get(e.name) !== fingerprint(e);
}

/** Salva (cria ou substitui) um programa montado/editado no app. Mesma rota da importação. */
export async function savePlan(plan: Plan, activate = false): Promise<void> {
  await importPlan(plan, activate);
}

export async function deletePlan(id: string): Promise<void> {
  await db.transaction("rw", db.plans, db.settings, async () => {
    await db.plans.delete(id);
    const s = await getSettings();
    if (s.activePlanId === id) {
      const next = await db.plans.orderBy("importedAt").last();
      await db.settings.put({ key: "activePlanId", value: next?.id ?? null });
    }
  });
}

export async function addCustomExercise(e: Pick<Exercise, "name" | "group" | "equipment" | "pattern" | "unilateral" | "notes"> & { muscles?: MuscleMap }): Promise<void> {
  const name = e.name.trim();
  if (!name) throw new Error("Dê um nome ao exercício.");
  if (await db.exercises.get(name)) throw new Error("Já existe um exercício com esse nome.");
  await db.exercises.add({ ...e, name, blocks: [], vetoed: false, custom: true });
}

export async function addMeasure(m: Omit<Measure, "id">): Promise<void> {
  await db.measures.add({ ...m, id: newId() });
}

/** Reagenda os lembretes em segundo plano (treino feito/pulado muda os avisos). */
export function resync(): void {
  import("./push").then((m) => m.syncReminders()).catch(() => undefined);
}

/* ---------------- dias não treinados ---------------- */

export async function skipDay(date: string, reason: string, dayKey?: string): Promise<void> {
  await db.skips.put({ date, reason, dayKey });
  resync();
}

export async function unskipDay(date: string): Promise<void> {
  await db.skips.delete(date);
  resync();
}

/* ---------------- fotos ---------------- */

export function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(b);
  });
}

/** Redimensiona e comprime (JPEG) para não pesar no aparelho. */
async function resize(file: Blob, max: number, quality: number): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não consegui processar a foto."))), "image/jpeg", quality));
}

export async function addPhoto(file: File, date: string, pose: PhotoPose): Promise<void> {
  const [blob, thumb] = await Promise.all([resize(file, 1400, 0.85), resize(file, 320, 0.75)]);
  await db.photos.add({ id: newId(), date, pose, blob, thumb });
}

/** Miniatura da lista (a foto baixada do servidor chega sem ela). */
export const makeThumb = (b: Blob) => resize(b, 320, 0.75);

/* ---------------- análises do Claude (Fase 4) ---------------- */

/** Guarda a análise colada (bloco validado ou texto livre). Sincroniza como qualquer outra tabela. */
export async function saveAnalysis(a: Omit<Analysis, "id" | "createdAt">): Promise<string> {
  const id = newId();
  await db.analyses.add({ ...a, id, createdAt: Date.now() });
  return id;
}

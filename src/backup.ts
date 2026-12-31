/** Backup: baixar, restaurar (arquivo ou cópia semanal do servidor) e converter o formato do app antigo. */
import { type EntityTable } from "dexie";
import type { Analysis } from "./lib/analysis";
import { planSchema } from "./lib/plan";
import { type Exercise, type StoredPlan, type Session, type SetEntry, type Skip, type Photo, type Flag, type Setting, type Measure, SYNCED_TABLES, type SyncedTable, LOCAL_SETTINGS, db, plain, differsFromLibrary, blobToDataUrl } from "./db";

export const BACKUP_FORMAT = "pulso/backup@2";
/** Backup do app antes do Pulse (ids numéricos): continua restaurável, convertido na hora. */
export const LEGACY_BACKUP_FORMAT = "app-treino/backup@1";

export async function exportBackup(withPhotos = false): Promise<string> {
  const [exercises, plans, sessions, sets, flags, settings, measures, skips, analyses] = await Promise.all([
    db.exercises.toArray(),
    db.plans.toArray(),
    db.sessions.toArray(),
    db.sets.toArray(),
    db.flags.toArray(),
    db.settings.toArray(),
    db.measures.toArray(),
    db.skips.toArray(),
    db.analyses.toArray(),
  ]);
  const photos = withPhotos
    ? await Promise.all((await db.photos.toArray()).map(async (p) => ({ ...p, blob: await blobToDataUrl(p.blob), thumb: await blobToDataUrl(p.thumb) })))
    : undefined;
  return JSON.stringify({
    format: BACKUP_FORMAT,
    exportedAt: new Date().toISOString(),
    exercises: exercises.map(plain),
    plans: plans.map(plain),
    sessions: sessions.map(plain),
    sets: sets.map(plain),
    flags: flags.map(plain),
    settings: settings.map(plain),
    measures: measures.map(plain),
    skips: skips.map(plain),
    analyses: analyses.map(plain),
    photos,
  });
}

/** Registros de uma cópia do servidor (`worker/copy.js`) no formato do arquivo de backup: restaurar é o caminho de sempre. */
export function backupFrom(records: { t: SyncedTable; v: Record<string, unknown> }[], at: number): string {
  return JSON.stringify({ format: BACKUP_FORMAT, exportedAt: new Date(at).toISOString(), ...Object.fromEntries(SYNCED_TABLES.map((t) => [t, records.filter((r) => r.t === t).map((r) => r.v)])) });
}

/** Conteúdo de um backup, já no formato atual (ids de texto). */
export interface BackupData {
  exercises: Exercise[];
  plans: StoredPlan[];
  sessions: Session[];
  sets: SetEntry[];
  flags: Flag[];
  settings: Setting[];
  measures: Measure[];
  skips: Skip[];
  /** backups antigos não têm (restaurar não mexe nas análises existentes) */
  analyses?: Analysis[];
  photos?: Photo[];
}

type LegacyRow = Record<string, unknown> & { id?: number | string };

/**
 * Converte dados do app antigo (ids numéricos automáticos) para ids de texto fixos: sessão 57 → "m00000057".
 * Fixos de propósito: rodar de novo (migração interrompida, backup restaurado duas vezes) não duplica nada.
 */
export function fromLegacy(data: Record<string, unknown>): BackupData {
  const list = <T>(v: unknown) => (Array.isArray(v) ? (v as T[]) : []);
  const mid = (id: unknown) => (typeof id === "number" ? `m${String(id).padStart(8, "0")}` : String(id));
  return {
    exercises: list<Exercise>(data.exercises),
    plans: list<StoredPlan>(data.plans),
    sessions: list<LegacyRow>(data.sessions).map((r) => ({ ...r, id: mid(r.id) }) as unknown as Session),
    sets: list<LegacyRow>(data.sets).map((r) => ({ ...r, id: mid(r.id), sessionId: mid(r.sessionId) }) as unknown as SetEntry),
    flags: list<Flag>(data.flags),
    settings: list<Setting>(data.settings),
    measures: list<LegacyRow>(data.measures).map((r) => ({ ...r, id: mid(r.id) }) as unknown as Measure),
    skips: list<Skip>(data.skips),
    analyses: Array.isArray(data.analyses) ? list<Analysis>(data.analyses) : undefined,
    photos: data.photos ? list<LegacyRow>(data.photos).map((r) => ({ ...r, id: mid(r.id) }) as unknown as Photo) : undefined,
  };
}

/**
 * Grava `data` substituindo o que existe: o que não está no backup é apagado (vira lápide e
 * some também nos outros aparelhos). Fotos só são trocadas se o backup tiver fotos.
 */
export async function replaceAll(data: BackupData, opts: { keepDeviceSettings?: boolean } = {}): Promise<void> {
  const tables = [db.exercises, db.plans, db.sessions, db.sets, db.flags, db.settings, db.measures, db.skips, db.analyses, db.photos];
  await db.transaction("rw", tables, async () => {
    const put = async <T, K extends keyof T>(table: EntityTable<T, K>, rows: T[], key: (r: T) => string, protect = (_k: string) => false) => {
      const keep = new Set(rows.map(key));
      const existing = ((await table.toCollection().primaryKeys()) as unknown as string[]).map(String);
      await table.bulkDelete(existing.filter((k) => !keep.has(k) && !protect(k)) as never);
      if (rows.length) await table.bulkPut(rows.map((r) => plain(r as object) as T));
    };
    // biblioteca: só os exercícios criados ou editados (os iguais à biblioteca do app não sobem)
    const changed = data.exercises.filter(differsFromLibrary);
    if (changed.length) await db.exercises.bulkPut(changed.map(plain));
    // plano que o esquema atual não reconhece fica como veio (melhor guardar do que perder)
    await put(db.plans, data.plans.map((p) => { const r = planSchema.safeParse(p.plan); return { ...p, plan: r.success ? r.data : p.plan }; }), (r) => r.id);
    await put(db.sessions, data.sessions, (r) => r.id);
    await put(db.sets, data.sets, (r) => r.id);
    await put(db.flags, data.flags, (r) => r.exercise);
    // ajustes do aparelho (id dos lembretes, vibração…) ficam como estão — a não ser na migração,
    // que é o mesmo aparelho (keepDeviceSettings)
    const fromBackup = opts.keepDeviceSettings ? data.settings : data.settings.filter((r) => !LOCAL_SETTINGS.has(r.key));
    await put(db.settings, fromBackup, (r) => r.key, (k) => !opts.keepDeviceSettings && LOCAL_SETTINGS.has(k));
    await put(db.measures, data.measures, (r) => r.id);
    await put(db.skips, data.skips, (r) => r.date);
    if (data.analyses) await put(db.analyses, data.analyses, (r) => r.id);
    if (data.photos) await put(db.photos, data.photos, (r) => r.id);
  });
}

export async function importBackup(text: string): Promise<void> {
  const raw = JSON.parse(text);
  if (raw?.format !== BACKUP_FORMAT && raw?.format !== LEGACY_BACKUP_FORMAT) throw new Error(`Arquivo não é um backup do app (${BACKUP_FORMAT}).`);
  // fotos convertidas antes da transação (fetch de data URL não pode rodar dentro dela)
  if (raw.photos)
    raw.photos = await Promise.all(raw.photos.map(async (p: Photo & { blob: string; thumb: string }) => ({ ...p, blob: await (await fetch(p.blob)).blob(), thumb: await (await fetch(p.thumb)).blob() })));
  await replaceAll(fromLegacy(raw));
}

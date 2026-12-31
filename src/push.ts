import { currentAccount } from "./account";
import { db, getSettings, planToday, setSetting } from "./db";
import { tr } from "./i18n";
import { recordError } from "./lib/feedback";
import { isoDay } from "./lib/calendar";
import { queueInput } from "./lib/queue";
import { buildReminderEvents } from "./lib/reminders";

/** Lembretes por Web Push: inscreve o aparelho e envia ao Worker a lista de avisos calculada aqui. */

function urlB64ToUint8(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((b64.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

export function pushSupported(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

/** iPhone/iPad: sem vibração e com o app congelado quando a tela apaga — quem avisa é o servidor. */
export const isIOS = (): boolean => typeof navigator !== "undefined" && /iPhone|iPad/i.test(navigator.userAgent);

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`./api/push/${path}`, { ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || `Servidor respondeu ${res.status}.`);
  return body as T;
}

async function subscription(create: boolean): Promise<PushSubscription | null> {
  const reg = await navigator.serviceWorker.ready;
  const current = await reg.pushManager.getSubscription();
  if (current || !create) return current;
  // a chave é pública; cadastrar e testar exigem o login
  const { publicKey } = await api<{ publicKey: string }>("key");
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToUint8(publicKey) });
}

async function deviceId(): Promise<string> {
  const { deviceId: id } = await getSettings();
  if (id) return id;
  const fresh = `dev-${crypto.randomUUID()}`;
  await setSetting("deviceId", fresh);
  return fresh;
}

/** Pede a permissão de notificação (tem que sair de um toque); recusada → erro com o caminho para liberar. */
export async function askPermission(): Promise<void> {
  if (!pushSupported()) throw new Error(isIOS() ? tr("No iPhone os avisos só funcionam com o Pulse na Tela de Início: no Safari, Compartilhar → Adicionar à Tela de Início.") : tr("Este navegador não suporta notificações. Use o Chrome com o app instalado."));
  if (!currentAccount()) throw new Error(tr("Entre na sua conta para receber avisos."));
  if ((await Notification.requestPermission()) !== "granted")
    throw new Error(isIOS() ? tr("Permissão negada. Libere em Ajustes do iPhone → Notificações → Pulse.") : tr("Permissão negada. Libere nas configurações do Android → Apps → Chrome/Pulse → Notificações."));
}

/** Liga os lembretes: pede permissão, inscreve e sincroniza. */
export async function enableReminders(): Promise<number> {
  await askPermission();
  await deviceId();
  await setSetting("remindOn", true);
  return syncReminders(true);
}

export async function disableReminders(): Promise<void> {
  const s = await getSettings();
  await setSetting("remindOn", false);
  const sub = pushSupported() ? await subscription(false) : null;
  await sub?.unsubscribe().catch(() => undefined);
  if (s.deviceId) await api(s.deviceId, { method: "DELETE" }).catch(() => undefined);
}

/** Recalcula os avisos dos próximos 14 dias e envia ao servidor. Silencioso quando desligado. */
export async function syncReminders(create = false): Promise<number> {
  const s = await getSettings();
  if (!s.remindOn || !s.deviceId || !currentAccount() || !pushSupported() || Notification.permission !== "granted") return 0;
  const sub = await subscription(create);
  if (!sub) return 0;
  const plan = (await planToday())?.plan;
  const sessions = await db.sessions.where("status").equals("done").toArray();
  const skips = await db.skips.toArray();
  const weighed = new Set((await db.measures.where("type").equals("peso").toArray()).map((m) => m.date));
  const events = buildReminderEvents({
    plan,
    today: isoDay(),
    now: Date.now(),
    queue: queueInput({ sessions: sessions.sort((a, b) => a.startedAt - b.startedAt), skips }, s.shortWeeks, s.lightUntil, await db.exercises.toArray()),
    opts: { workout: s.remindWorkout, workoutTime: s.remindTime, forgot: s.remindForgot, forgotTime: s.remindForgotTime, backup: s.remindBackup, weigh: s.remindWeigh, weighDays: s.weighDays, weighTime: s.weighTime },
    weighed,
    lastBackupAt: s.lastBackupAt,
  });
  const r = await api<{ scheduled: number }>("register", { method: "POST", body: JSON.stringify({ id: s.deviceId, sub: sub.toJSON(), events }) });
  return r.scheduled;
}

export async function testReminder(): Promise<void> {
  const send = async () => api("test", { method: "POST", body: JSON.stringify({ sub: (await subscription(true))?.toJSON(), text: tr("É assim que os avisos do Pulse vão aparecer.") }) });
  try {
    await send();
  } catch {
    // inscrição velha ou feita com outra chave: refaz do zero e tenta uma vez
    await (await subscription(false))?.unsubscribe();
    await send();
    await syncReminders();
  }
}

/* ---------------- fim do descanso com a tela apagada (iPhone) ---------------- */

let queue: Promise<unknown> = Promise.resolve();
let scheduled = true; // pode haver um agendado antes de o app reabrir

/** Agenda no servidor o aviso do fim do descanso (`null` cancela). No Android a notificação do treino já faz isso. */
export function restPush(endsAt: number | null, body = ""): void {
  if (!isIOS() || !pushSupported() || Notification.permission !== "granted" || !currentAccount()) return;
  if (!endsAt && !scheduled) return;
  scheduled = !!endsAt;
  // em fila: começar, +15 s e pular chegam ao servidor na ordem dos toques
  queue = queue.then(async () => {
    if (endsAt && !(await getSettings()).liveNotify) return;
    const sub = endsAt ? await subscription(true) : null;
    const inMs = endsAt ? endsAt - Date.now() : 0;
    if (endsAt && inMs <= 0) return;
    await api("rest", { method: "POST", body: JSON.stringify({ id: await deviceId(), sub: sub?.toJSON(), inMs, title: tr("Descanso acabou. Bora!"), body }) });
  }).catch((e) => { if (navigator.onLine) recordError(e); });
}

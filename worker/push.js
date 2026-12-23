// Avisos por notificação (Web Push): cadastro dos aparelhos, lembretes do cron e o fim do descanso com a tela apagada.
// A chave VAPID é gerada no 1º uso e fica no KV. Tudo exige o login do app, menos a chave pública.
import { json, requireUser } from "./auth.js";
import { capDevices, cleanRegistration, cleanSub, splitDue } from "./logic.js";
import { database } from "./schema.js";
import { generateVapid, sendPush } from "./webpush.js";

const MAX_REST_MS = 60 * 60_000;

async function getJSON(env, key, fallback) {
  return (await env.KV.get(key, "json")) ?? fallback;
}

async function vapidOf(env) {
  let v = await getJSON(env, "vapid", null);
  if (!v) {
    v = await generateVapid();
    await env.KV.put("vapid", JSON.stringify(v));
  }
  return v;
}

/** Envia e, se for recusado, guarda o motivo na tabela `errors` da pessoa (o 502 de 22/12 no iPhone escondia a razão). */
async function push(env, { sub, user }, payload, ttl = 3600) {
  let r;
  try {
    // a Apple confere quem envia: endereço de verdade, não um e-mail de exemplo
    const subject = env.VAPID_SUBJECT || "https://pulse.example.workers.dev";
    r = await sendPush(sub, { ...payload, ts: Date.now() }, { vapid: await vapidOf(env), subject, ttl, urgency: "high" });
  } catch (e) {
    r = { ok: false, reason: String(e) };
  }
  if (!r.ok && user && env.DB) {
    const message = `Aviso recusado por ${new URL(sub.endpoint).hostname}: ${r.status ?? "sem resposta"} ${r.reason ?? ""}`.trim().slice(0, 500);
    console.error(message);
    await database(env)
      .then((DB) => DB.prepare(`INSERT INTO errors (user_id, at, message, route, device) VALUES (?, ?, ?, ?, 'servidor')`).bind(user, Date.now(), message, payload.tag ?? null).run())
      .catch((e) => console.error(e));
  }
  return r;
}

export async function handlePush(req, env, url) {
  const path = url.pathname.replace(/^\/api\/push\/?/, "");
  if (req.method === "GET" && path === "key") return json({ publicKey: (await vapidOf(env)).publicKey });

  const { user, setCookie } = await requireUser(req, env);
  const headers = setCookie ? { "set-cookie": setCookie } : {};
  const body = req.method === "POST" ? await req.json().catch(() => null) : null;
  // aparelhos cadastrados antes do login ser exigido não têm dono: ganham na próxima vez que o app abrir
  const mine = (d) => !!d && (!d.user || d.user === user.id);

  if (req.method === "POST" && path === "register") {
    const reg = cleanRegistration(body);
    if (!reg) return json({ error: "Cadastro inválido." }, 400, headers);
    const devices = await getJSON(env, "devices", {});
    if (devices[reg.id] && !mine(devices[reg.id])) return json({ error: "Este aparelho está cadastrado em outra conta." }, 409, headers);
    devices[reg.id] = { ...reg, user: user.id };
    await env.KV.put("devices", JSON.stringify(capDevices(devices)));
    return json({ ok: true, scheduled: reg.events.length }, 200, headers);
  }

  if (req.method === "POST" && path === "test") {
    const sub = cleanSub(body?.sub);
    if (!sub) return json({ error: "Aparelho não cadastrado." }, 404, headers);
    const r = await push(env, { sub, user: user.id }, { title: "Pulse", body: body.text ? String(body.text).slice(0, 160) : "É assim que os avisos do Pulse vão aparecer.", tag: "teste", url: "#/inicio" });
    return json(r.ok ? { ok: true } : { error: `O serviço de avisos do celular recusou (${r.status ?? "sem resposta"}${r.reason ? `: ${r.reason}` : ""}).`, status: r.status }, r.ok ? 200 : 502, headers);
  }

  // fim do descanso: { id, sub, inMs, title, body } agenda; inMs = 0 cancela
  if (req.method === "POST" && path === "rest") {
    const id = typeof body?.id === "string" && /^[\w-]{8,64}$/.test(body.id) ? body.id : null;
    const inMs = Number(body?.inMs);
    const sub = cleanSub(body?.sub);
    if (!id || !Number.isFinite(inMs) || inMs > MAX_REST_MS || (inMs > 0 && !sub)) return json({ error: "Pedido inválido." }, 400, headers);
    const stub = env.DESCANSO.get(env.DESCANSO.idFromName(`${user.id}:${id}`));
    await stub.fetch("https://descanso/", {
      method: "POST",
      body: JSON.stringify(inMs > 0 ? { at: Date.now() + inMs, sub, user: user.id, title: String(body.title ?? "Pulse").slice(0, 80), body: String(body.body ?? "").slice(0, 160) } : { at: 0 }),
    });
    return json({ ok: true }, 200, headers);
  }

  if (req.method === "DELETE" && /^[\w-]{8,64}$/.test(path)) {
    const devices = await getJSON(env, "devices", {});
    if (mine(devices[path])) {
      delete devices[path];
      await env.KV.put("devices", JSON.stringify(devices));
    }
    return json({ ok: true }, 200, headers);
  }
  return json({ error: "Rota não encontrada." }, 404, headers);
}

/**
 * Despertador do descanso (Durable Object, um por aparelho): o iPhone congela o app com a tela apagada, então quem conta
 * o tempo é o servidor. O cron não serve: só roda de minuto em minuto.
 */
export class Descanso {
  constructor(ctx, env) {
    this.storage = ctx.storage;
    this.env = env;
  }
  async fetch(req) {
    const b = await req.json();
    if (b.at) {
      await this.storage.put("aviso", b);
      await this.storage.setAlarm(b.at);
    } else {
      await this.storage.deleteAlarm();
      await this.storage.delete("aviso");
    }
    return new Response("ok");
  }
  async alarm() {
    const a = await this.storage.get("aviso");
    if (!a) return;
    await this.storage.delete("aviso"); // antes de enviar: o Cloudflare repete o alarme que falha, e o aviso sairia duas vezes
    await push(this.env, a, { title: a.title, body: a.body, tag: "descanso", url: "#/treino" }, 60);
  }
}

export async function tick(env, scheduledTime) {
  const devices = await getJSON(env, "devices", {});
  const list = Object.values(devices);
  if (!list.length) return;
  // janela de 15 min: cobre atraso do cron sem duplicar (aviso enviado sai da lista)
  const from = scheduledTime - 15 * 60_000;
  let changed = false;
  for (const d of list) {
    const { due, rest } = splitDue(d.events ?? [], from, scheduledTime);
    if (!due.length) continue;
    changed = true;
    d.events = rest;
    for (const e of due) {
      const r = await push(env, d, e);
      if (r.gone) {
        delete devices[d.id];
        break;
      }
    }
  }
  if (changed) await env.KV.put("devices", JSON.stringify(devices));
}

// Avisos por notificação (Web Push): cadastro dos aparelhos, lembretes do cron e o fim do descanso com a tela apagada.
// A chave VAPID é gerada no 1º uso e fica no KV. Tudo exige o login do app, menos a chave pública.
import { json, requireUser } from "./auth.js";
import { MAX_DEVICES, cleanRegistration, cleanSub, splitDue } from "./logic.js";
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
    const DB = await database(env);
    const cur = await DB.prepare(`SELECT user_id AS user FROM push_devices WHERE id = ?`).bind(reg.id).first();
    if (cur && !mine(cur)) return json({ error: "Este aparelho está cadastrado em outra conta." }, 409, headers);
    await DB.batch([
      DB.prepare(`INSERT OR REPLACE INTO push_devices (id, user_id, sub, events, next_at, updated) VALUES (?, ?, ?, ?, ?, ?)`).bind(reg.id, user.id, JSON.stringify(reg.sub), JSON.stringify(reg.events), reg.events[0]?.at ?? null, reg.updated),
      DB.prepare(`DELETE FROM push_devices WHERE user_id = ?1 AND id NOT IN (SELECT id FROM push_devices WHERE user_id = ?1 ORDER BY updated DESC LIMIT ?2)`).bind(user.id, MAX_DEVICES),
    ]);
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
    await (await database(env)).prepare(`DELETE FROM push_devices WHERE id = ? AND (user_id IS NULL OR user_id = ?)`).bind(path, user.id).run();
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

/** Aparelhos cadastrados antes da v1.53.0 (no KV) passam para o banco, uma vez. */
async function fromKV(env, DB) {
  const old = await getJSON(env, "devices", null);
  if (!old) return;
  const rows = Object.values(old).map((d) => DB.prepare(`INSERT OR IGNORE INTO push_devices (id, user_id, sub, events, next_at, updated) VALUES (?, ?, ?, ?, ?, ?)`).bind(d.id, d.user ?? null, JSON.stringify(d.sub), JSON.stringify(d.events ?? []), d.events?.[0]?.at ?? null, d.updated ?? 0));
  if (rows.length) await DB.batch(rows);
  await env.KV.delete("devices");
}

export async function tick(env, scheduledTime) {
  const DB = await database(env);
  await fromKV(env, DB);
  // janela de 15 min: cobre atraso do cron
  const from = scheduledTime - 15 * 60_000;
  const { results } = await DB.prepare(`SELECT id, user_id AS user, sub, events FROM push_devices WHERE next_at <= ?`).bind(scheduledTime).all();
  for (const d of results) {
    const { due, rest } = splitDue(JSON.parse(d.events), from, scheduledTime);
    // tira da fila ANTES de enviar, e só se o aparelho não mandou uma lista nova nesse meio-tempo: nada sai duas vezes
    const claim = await DB.prepare(`UPDATE push_devices SET events = ?, next_at = ? WHERE id = ? AND events = ?`).bind(JSON.stringify(rest), rest[0]?.at ?? null, d.id, d.events).run();
    if (!claim.meta.changes) continue;
    const sub = JSON.parse(d.sub);
    for (const e of due) {
      const r = await push(env, { sub, user: d.user }, e);
      if (r.gone) {
        await DB.prepare(`DELETE FROM push_devices WHERE id = ? AND sub = ?`).bind(d.id, d.sub).run();
        break;
      }
    }
  }
}

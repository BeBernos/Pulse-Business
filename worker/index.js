// Worker "app-treino" (Pulse): serve o app (dist/) e atende /api/auth/* (contas), /api/sync (dados), /api/photos (fotos) e
// /api/push/* (lembretes por notificação). O cron (a cada minuto) dispara os avisos vencidos.
// Contas e dados ficam no D1 (worker/schema.js); avisos em worker/push.js.
import { handleAuth, HttpError } from "./auth.js";
import { database } from "./schema.js";
import { handlePhotos } from "./photos.js";
import { weeklyCopy } from "./copy.js";
import { handleSync, TRASH_DAYS } from "./sync.js";
import { handleMcp } from "./coach.js";
import { handleAtalho } from "./atalho.js";
import { handlePush, tick } from "./push.js";
export { Descanso } from "./push.js"; // Durable Object: o wrangler procura a classe aqui

const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

async function cleanup(env) {
  const DB = await database(env);
  const now = Date.now();
  await DB.batch([
    DB.prepare(`DELETE FROM logins WHERE expires_at < ?`).bind(now),
    DB.prepare(`DELETE FROM challenges WHERE expires_at < ?`).bind(now),
    DB.prepare(`DELETE FROM invites WHERE expires_at < ?`).bind(now - 30 * 86_400_000),
    DB.prepare(`DELETE FROM attempts WHERE window_start < ?`).bind(now - 86_400_000),
    DB.prepare(`DELETE FROM errors WHERE at < ?`).bind(now - 90 * 86_400_000),
    DB.prepare(`DELETE FROM trash WHERE deleted_at < ?`).bind(now - TRASH_DAYS * 86_400_000),
  ]);
  await weeklyCopy(DB, now);
}

/** Fase 6: o endereço novo (Worker "pulse") já atendeu alguém → avisa os aparelhos no endereço antigo. */
let movedSeen = false;
function noteNewAddress(env, url, ctx) {
  if (movedSeen || !env.KV || !url.hostname.startsWith("pulse.")) return;
  movedSeen = true;
  ctx?.waitUntil?.(
    env.KV.get("moved")
      .then((v) => (v === url.origin ? null : env.KV.put("moved", url.origin)))
      .catch((e) => console.error("moved", e)),
  );
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    noteNewAddress(env, url, ctx);
    try {
      // conector do Claude e atalho do iPhone: o token da URL autentica as chamadas do claude.ai; gerar o token exige o login do app
      if (url.pathname.startsWith("/api/mcp/") || url.pathname.startsWith("/api/atalho/")) {
        const origin = req.headers.get("origin");
        if (url.pathname.endsWith("/token") && req.method !== "GET" && origin && origin !== url.origin) return json({ error: "Origem não permitida." }, 403);
        return await (url.pathname.startsWith("/api/mcp/") ? handleMcp : handleAtalho)(req, env, url, await database(env));
      }
      if (url.pathname.startsWith("/api/auth/") || url.pathname.startsWith("/api/sync") || url.pathname.startsWith("/api/photos") || url.pathname.startsWith("/api/push/")) {
        // escrita só a partir do próprio app (além do cookie SameSite=Strict)
        const origin = req.headers.get("origin");
        if (req.method !== "GET" && origin && origin !== url.origin) return json({ error: "Origem não permitida." }, 403);
        if (url.pathname.startsWith("/api/push/")) return await handlePush(req, env, url);
        if (url.pathname.startsWith("/api/photos")) return await handlePhotos(req, env, url);
        return url.pathname.startsWith("/api/auth/") ? await handleAuth(req, env, url) : await handleSync(req, env, url, ctx);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: "Erro interno: " + e.message }, 500);
    }
  },
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(tick(env, controller.scheduledTime));
    // de hora em hora: limpa o que venceu e, uma vez por semana, faz a cópia de segurança
    if (env.DB && new Date(controller.scheduledTime).getUTCMinutes() === 0) ctx.waitUntil(cleanup(env).catch((e) => console.error(e)));
  },
};

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pesoDe, sonoDe } from "./atalho.js";
import worker, { Descanso } from "./index.js";
import { tick } from "./push.js";
import { fakeD1 } from "./testing/d1.js";
import { b64u } from "./webpush.js";

const ORIGIN = "https://pulse.example.workers.dev";
let env, sub, sent, reply, stores;

/** Durable Object de mentira: um armazenamento por nome, alarme disparado à mão. */
function fakeDO() {
  stores = new Map();
  return {
    idFromName: (n) => n,
    get: (n) => {
      if (!stores.has(n)) {
        const m = new Map();
        const storage = { alarm: null, get: async (k) => m.get(k), put: async (k, v) => void m.set(k, v), delete: async (k) => m.delete(k), setAlarm: async (t) => { storage.alarm = t; }, deleteAlarm: async () => { storage.alarm = null; } };
        stores.set(n, { storage, obj: new Descanso({ storage }, env) });
      }
      return { fetch: (u, i) => stores.get(n).obj.fetch(new Request(u, i)) };
    },
  };
}

beforeEach(async () => {
  const kv = new Map();
  env = { DB: fakeD1(), PULSO_SETUP: "codigo", ASSETS: { fetch: () => new Response("") }, KV: { get: async (k) => (kv.has(k) ? JSON.parse(kv.get(k)) : null), put: async (k, v) => void kv.set(k, v), delete: async (k) => void kv.delete(k) } };
  env.DESCANSO = fakeDO();
  const kp = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  sub = { endpoint: "https://web.push.apple.com/abc", keys: { p256dh: b64u(await crypto.subtle.exportKey("raw", kp.publicKey)), auth: b64u(crypto.getRandomValues(new Uint8Array(16))) } };
  sent = [];
  reply = () => new Response("", { status: 201 });
  vi.stubGlobal("fetch", async (url, init) => { sent.push({ url, init }); return reply(); });
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function device() {
  let cookie = "";
  return async (path, body, method = body === undefined ? "GET" : "POST", origin = ORIGIN) => {
    const r = await worker.fetch(new Request(ORIGIN + path, { method, headers: { origin, cookie, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) }), env);
    const set = r.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return { status: r.status, body: await r.json() };
  };
}
async function logged() {
  const call = device();
  expect((await call("/api/auth/setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" })).status).toBe(200);
  return call;
}

describe("avisos (/api/push)", () => {
  it("sem login ou de outra origem: nada além da chave pública", async () => {
    const anon = device();
    expect((await anon("/api/push/key")).body.publicKey).toBeTruthy();
    for (const p of ["register", "test", "rest"]) expect((await anon(`/api/push/${p}`, { id: "dev-12345678", sub })).status).toBe(401);
    expect((await anon("/api/push/dev-12345678", undefined, "DELETE")).status).toBe(401);
    const call = await logged();
    expect((await call("/api/push/test", { sub }, "POST", "https://outro.example")).status).toBe(403);
    expect(sent).toHaveLength(0);
  });

  it("recusa da Apple: o motivo volta para a tela e fica na tabela de erros; o remetente é um endereço de verdade", async () => {
    const call = await logged();
    reply = () => new Response('{"reason":"BadJwtToken"}', { status: 403 });
    const r = await call("/api/push/test", { sub });
    expect(r.status).toBe(502);
    expect(r.body.error).toContain("403");
    expect(r.body.error).toContain("BadJwtToken");
    expect(env.DB.raw.prepare("SELECT message FROM errors").all()[0].message).toContain("web.push.apple.com: 403");
    const jwt = sent[0].init.headers.Authorization.match(/t=([^,]+)/)[1];
    expect(JSON.parse(atob(jwt.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub).toBe(ORIGIN);
  });

  it("descanso: agenda, dispara uma vez e pode ser cancelado", async () => {
    const call = await logged();
    const id = "dev-12345678";
    expect((await call("/api/push/rest", { id, sub, inMs: 90_000, title: "Bora!", body: "Próximo" })).status).toBe(200);
    const [d] = stores.values();
    expect(d.storage.alarm).toBeGreaterThan(Date.now() + 80_000);
    await d.obj.alarm();
    await d.obj.alarm();
    expect(sent).toHaveLength(1);
    expect(sent[0].init.headers.TTL).toBe("60");
    expect(sent[0].init.headers.Topic).toBeUndefined();
    await call("/api/push/rest", { id, sub, inMs: 90_000 });
    await call("/api/push/rest", { id, inMs: 0 });
    expect(d.storage.alarm).toBeNull();
    await d.obj.alarm();
    expect(sent).toHaveLength(1);
    expect((await call("/api/push/rest", { id, sub, inMs: 9e9 })).status).toBe(400);
  });
});

describe("lembretes do cron", () => {
  const id = "dev-12345678";
  const ev = (at, title) => ({ at, title, body: "", tag: "treino" });
  const rows = () => env.DB.raw.prepare("SELECT id, events, next_at FROM push_devices").all();
  it("cada aviso sai uma vez, mesmo com duas rodadas do cron ao mesmo tempo", async () => {
    const call = await logged();
    const t = Date.now() + 60_000;
    expect((await call("/api/push/register", { id, sub, events: [ev(t, "Hoje: A"), ev(t + 3600_000, "Depois")] })).body.scheduled).toBe(2);
    await tick(env, t - 1000);
    expect(sent).toHaveLength(0);
    await Promise.all([tick(env, t), tick(env, t)]);
    await tick(env, t + 60_000);
    expect(sent).toHaveLength(1);
    expect(rows()[0].next_at).toBe(t + 3600_000);
  });
  it("lista nova mandada pelo aparelho durante o envio não é sobrescrita", async () => {
    const call = await logged();
    const t = Date.now() + 60_000;
    await call("/api/push/register", { id, sub, events: [ev(t, "Hoje: A")] });
    let again;
    reply = () => { again ??= call("/api/push/register", { id, sub, events: [ev(t + 7200_000, "Novo")] }); return new Response("", { status: 201 }); };
    await tick(env, t);
    await again;
    expect(JSON.parse(rows()[0].events).map((e) => e.title)).toEqual(["Novo"]);
  });
  it("aparelho do KV antigo passa para o banco; inscrição vencida sai; no máximo 8 por pessoa", async () => {
    const t = Date.now();
    await env.KV.put("devices", JSON.stringify({ [id]: { id, sub, user: "u1", updated: 1, events: [ev(t - 1000, "Do KV")] } }));
    reply = () => new Response("", { status: 410 });
    await tick(env, t);
    expect(sent).toHaveLength(1);
    expect(rows()).toHaveLength(0);
    expect(await env.KV.get("devices")).toBeNull();
    const call = await logged();
    for (let i = 0; i < 10; i++) await call("/api/push/register", { id: `aparelho-${i}`, sub, events: [] });
    expect(rows()).toHaveLength(8);
    await call("/api/push/aparelho-9", undefined, "DELETE");
    expect(rows()).toHaveLength(7);
  });
});

describe("atalho do iPhone (/api/atalho)", () => {
  it("lê os formatos que o app Saúde manda", () => {
    expect([pesoDe("82,4 kg"), pesoDe(82.44), pesoDe("8"), pesoDe(undefined)]).toEqual([82.4, 82.4, null, null]);
    expect([sonoDe("7:30"), sonoDe("7,2"), sonoDe(430), sonoDe(25200), sonoDe(""), sonoDe(0)]).toEqual([7.5, 7.2, 7.2, 7, null, null]);
  });

  it("grava peso e sono do dia com o endereço secreto, sem passar por cima do peso anotado à mão", async () => {
    const call = await logged();
    const { url } = (await call("/api/atalho/token", {})).body;
    const path = new URL(url).pathname;
    const phone = device(); // sem login: só o endereço
    expect((await phone("/api/atalho/aaaaaaaaaaaaaaaaaaaaaaaa", { peso: 80 })).status).toBe(404);
    expect((await phone(path, { peso: "abc" })).status).toBe(400);
    expect((await phone(path, { peso: "82,4", sono: "7:12" })).body.texto).toBe("Pulse: peso 82,4 kg · sono 7,2 h");
    const rows = (await call("/api/sync", { since: 0, changes: [] })).body.changes;
    const w = rows.find((r) => r.t === "measures");
    expect(w.v).toMatchObject({ type: "peso", value: 82.4 });
    expect(rows.find((r) => r.k === "lastSleep").v.value.h).toBe(7.2);
    await call("/api/sync", { since: 0, changes: [{ t: "measures", k: "m1", u: Date.now(), v: { id: "m1", date: w.v.date, type: "peso", value: 83 } }] });
    expect((await phone(path, { peso: 90 })).body.texto).toContain("já estava anotado");
  });
});

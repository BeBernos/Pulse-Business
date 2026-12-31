import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
// @ts-expect-error Worker em JS puro (sem tipos)
import worker from "../worker/index.js";
// @ts-expect-error idem
import { fakeD1 } from "../worker/testing/d1.js";
import { addMeasure, db, saveAnalysis, ensureSeeded, openDb, selectDb, setSetting, type PulsoDB } from "./db";
import { deleteSession, startFreestyle, addExerciseToSession } from "./sessions";
import { applyRemote, collect, configureSync, localCounts, pendingCount, remoteWins, serverCounts, syncInfo, syncNow } from "./sync";

const ORIGIN = "https://app-treino.example.workers.dev";
let env: Record<string, unknown>;
let n = 0;

/** Um aparelho = um banco local + um "navegador" com cookie próprio, falando com o Worker de verdade. */
async function device(name: string) {
  const d = openDb(`sync-${name}-${++n}`);
  await ensureSeeded();
  let cookie = "";
  const fetcher = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), ORIGIN + "/");
    const res = await worker.fetch(new Request(url, { ...init, headers: { ...(init?.headers as Record<string, string>), origin: ORIGIN, cookie, "cf-connecting-ip": name } }), env as never);
    const set = res.headers.get("set-cookie");
    if (set) cookie = set.split(";")[0];
    return res;
  };
  const use = () => {
    selectDb(d);
    configureSync({ base: `${ORIGIN}/api/sync`, fetch: fetcher as typeof fetch, device: name });
  };
  const auth = (path: string, body: unknown) => fetcher(`${ORIGIN}/api/auth/${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return { db: d as PulsoDB, use, auth };
}

beforeEach(() => {
  env = { DB: fakeD1(), PULSO_SETUP: "codigo", ASSETS: { fetch: () => new Response("") } };
});

describe("sincronização entre aparelhos", () => {
  it("regra do desempate igual à do servidor", () => {
    expect(remoteWins({ u: 2, v: { a: 1 } }, { u: 1, v: { a: 2 } })).toBe(true);
    expect(remoteWins({ u: 1, v: null }, { u: 1, v: { a: 1 } })).toBe(false);
    expect(remoteWins({ u: 1, v: { a: 1 } }, null)).toBe(true);
  });

  it("um registro estragado fica no aparelho e não segura os outros", async () => {
    const cel = await device("S25");
    await cel.auth("setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" });
    cel.use();
    await addMeasure({ date: "2026-12-25", type: "peso", value: 85 });
    const id = await startFreestyle("2026-12-25");
    await db.sessions.update(id, { notes: "x".repeat(200_000) }); // passa do limite do servidor
    await addMeasure({ date: "2026-12-25", type: "cintura", value: 91 });
    await syncNow();
    expect(await serverCounts()).toEqual({ measures: 2 });
    expect(syncInfo()).toMatchObject({ status: "idle", refused: 1 });
    expect(await pendingCount()).toBe(1); // continua marcado: nada foi dado como enviado
    expect(await collect()).toEqual([]); // e não volta a ir a cada rodada
    await db.sessions.update(id, { notes: "ok" });
    await syncNow();
    expect(await serverCounts()).toEqual({ measures: 2, sessions: 1 });
    expect(syncInfo().refused).toBeUndefined();
  });

  it("registro do servidor sem a própria chave não derruba o lote", async () => {
    await device("PC");
    expect(await applyRemote([{ t: "measures", k: "a", u: 1, v: { value: 1 } }, { t: "measures", k: "b", u: 1, v: { id: "b", date: "2026-12-25", type: "peso", value: 85 } }])).toBe(1);
    expect(await db.measures.count()).toBe(1);
  });

  it("celular registra treino offline; PC recebe; edição e exclusão convergem", async () => {
    const s25 = await device("S25");
    await s25.auth("setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" });
    const pc = await device("PC");
    await pc.auth("login", { name: "Rafael", password: "senha-forte-1" });

    s25.use();
    const id = await startFreestyle("2026-10-21");
    await addExerciseToSession((await db.sessions.get(id))!, "Barbell Curl", { sets: 2, reps: 10, restSec: 60 });
    await addMeasure({ date: "2026-10-21", type: "peso", value: 81.5 });
    await setSetting("heightCm", 180);
    await setSetting("deviceId", "dev-s25"); // ajuste do aparelho: não vai
    expect(await pendingCount()).toBe(5);
    expect((await collect()).some((c) => c.k === "deviceId")).toBe(false);
    await syncNow();
    expect(await pendingCount()).toBe(0);

    pc.use();
    await syncNow();
    expect(await db.sessions.get(id)).toMatchObject({ dayName: "Treino livre", _d: 0 });
    expect(await db.sets.where({ sessionId: id }).count()).toBe(2);
    expect((await db.settings.get("heightCm"))?.value).toBe(180);
    expect(await db.settings.get("deviceId")).toBeUndefined();
    expect(await pendingCount()).toBe(0); // o que chegou não volta

    // PC edita a nota; celular apaga o treino depois → apagar vence (mais novo)
    await db.sessions.update(id, { notes: "feito no PC" });
    await syncNow();
    s25.use();
    await syncNow();
    expect((await db.sessions.get(id))?.notes).toBe("feito no PC");
    await deleteSession(id);
    await syncNow();
    pc.use();
    await syncNow();
    expect(await db.sessions.get(id)).toBeUndefined();
    expect(await db.sets.where({ sessionId: id }).count()).toBe(0);
    expect(await db.tombs.count()).toBe(0); // apagado vindo de fora não gera lápide aqui

    // conferência: o que o aparelho tem = o que o servidor tem
    expect(await serverCounts()).toEqual(await localCounts());
  });

  it("análise do Claude colada no celular aparece no PC; apagar some nos dois", async () => {
    const s25 = await device("S25");
    await s25.auth("setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" });
    const pc = await device("PC");
    await pc.auth("login", { name: "Rafael", password: "senha-forte-1" });
    s25.use();
    const id = await saveAnalysis({ title: "Semana 12", summary: "Boa adesão.", from: "2026-10-13", to: "2026-10-19", nextSteps: ["Manter"] });
    await syncNow();
    pc.use();
    await syncNow();
    expect(await db.analyses.get(id)).toMatchObject({ title: "Semana 12", nextSteps: ["Manter"] });
    await db.analyses.delete(id);
    await syncNow();
    s25.use();
    await syncNow();
    expect(await db.analyses.get(id)).toBeUndefined();
  });

  it("mudança local mais nova não é atropelada pelo que chega", async () => {
    const a = await device("A");
    a.use();
    await setSetting("goalWeight", 78);
    const local = (await db.settings.get("goalWeight")) as unknown as { u: number };
    const n = await applyRemote([{ t: "settings", k: "goalWeight", u: local.u - 10, v: { key: "goalWeight", value: 70 } }]);
    expect(n).toBe(0);
    expect((await db.settings.get("goalWeight"))?.value).toBe(78);
  });

  it("relógio adiantado: depois de sincronizar, a edição de outro aparelho entra", async () => {
    const cel = await device("S25");
    await cel.auth("setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" });
    cel.use();
    const now = Date.now();
    const clock = vi.spyOn(Date, "now").mockReturnValue(now + 3_600_000);
    await setSetting("goalWeight", 78);
    clock.mockRestore();
    await syncNow();
    await syncNow();
    const mine = (await db.settings.get("goalWeight")) as unknown as { u: number; _d: number };
    expect(mine.u).toBeLessThan(now + 3_600_000); // ficou com o carimbo do servidor
    expect(await pendingCount()).toBe(0);
    await applyRemote([{ t: "settings", k: "goalWeight", u: now + 30 * 60_000, v: { key: "goalWeight", value: 70 } }]);
    expect((await db.settings.get("goalWeight"))?.value).toBe(70);
  });

  it("relógio atrasado: editar ou apagar vence a versão que estava na tela", async () => {
    await device("A");
    const u = Date.now() + 7_200_000;
    await applyRemote([
      { t: "settings", k: "goalWeight", u, v: { key: "goalWeight", value: 78 } },
      { t: "measures", k: "m1", u, v: { id: "m1", date: "2026-12-25", type: "peso", value: 85 } },
    ]);
    await setSetting("goalWeight", 77);
    await db.measures.delete("m1");
    expect(await collect()).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ k: "goalWeight", v: expect.objectContaining({ value: 77 }) }),
        expect.objectContaining({ k: "m1", v: null }),
      ]),
    );
    for (const c of await collect()) expect(c.u).toBeGreaterThan(u);
  });

  it("muitos registros: vai e volta em lotes", { timeout: 30_000 }, async () => {
    const s25 = await device("S25");
    await s25.auth("setup", { code: "codigo", name: "Rafael", password: "senha-forte-1" });
    s25.use();
    await db.measures.bulkAdd(Array.from({ length: 1234 }, (_, i) => ({ id: `x${i}`, date: "2026-01-01", type: "peso" as const, value: 80 })));
    const r = await syncNow();
    expect(r.pushed).toBe(1234);
    const pc = await device("PC");
    await pc.auth("login", { name: "Rafael", password: "senha-forte-1" });
    pc.use();
    await syncNow();
    expect(await db.measures.count()).toBe(1234);
  });

  it("sem login: status 'auth' e nada se perde", async () => {
    const a = await device("A");
    a.use();
    await setSetting("goalWeight", 78);
    await expect(syncNow()).rejects.toThrow();
    expect(await pendingCount()).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import { copies, weeklyCopy } from "./copy.js";
import { database } from "./schema.js";
import { fakeD1 } from "./testing/d1.js";

const DAY = 86_400_000;
const T0 = 1_798_000_000_000;

describe("cópia de segurança semanal", () => {
  it("uma por semana, só com o que mudou; volta ao estado de cada data; some depois de 8 semanas", async () => {
    const DB = await database({ DB: fakeD1() });
    const put = (user, k, u, v) => DB.raw.prepare(`INSERT INTO records (user_id, t, k, u, v, seq, received_at) VALUES (?, 'sessions', ?, ?, ?, 1, 1) ON CONFLICT(user_id, t, k) DO UPDATE SET u = excluded.u, v = excluded.v`).run(user, k, u, v && JSON.stringify(v));
    const at = async (user, t, extra = "") => (await copies(DB, user, new URL(`https://x/api/sync/copies?at=${t}${extra}`))).records.map((r) => [r.k, r.v.n]);
    const rows = () => DB.raw.prepare("SELECT COUNT(*) n FROM copies").get().n;
    put("rafael", "a", 1, { n: 1 });
    put("rafael", "b", 1, { n: 1 });
    put("marina", "c", 1, { n: 9 });
    expect(await weeklyCopy(DB, T0)).toBe(true);
    expect(await weeklyCopy(DB, T0 + 3 * DAY)).toBe(false);
    put("rafael", "a", 2, { n: 2 }); // editado
    put("rafael", "b", 2, null); // apagado
    expect(await weeklyCopy(DB, T0 + 7 * DAY)).toBe(true);
    expect(rows()).toBe(5); // só as duas mudanças entraram
    expect(await at("rafael", T0)).toEqual([["a", 1], ["b", 1]]);
    expect(await at("rafael", T0 + 7 * DAY)).toEqual([["a", 2]]);
    expect(await at("rafael", T0, "&t=sessions&k=a")).toEqual([["b", 1]]); // página seguinte
    expect(await at("marina", T0 + 7 * DAY)).toEqual([["c", 9]]); // cada um só vê o seu
    expect((await copies(DB, "rafael", new URL("https://x/api/sync/copies"))).copies).toEqual([T0 + 7 * DAY, T0]);
    await weeklyCopy(DB, T0 + 70 * DAY);
    expect(await at("rafael", T0 + 70 * DAY)).toEqual([["a", 2]]);
    expect(await at("marina", T0 + 70 * DAY)).toEqual([["c", 9]]); // sem mudar nada, a versão antiga continua valendo
    expect((await copies(DB, "rafael", new URL("https://x/api/sync/copies"))).copies).toEqual([T0 + 70 * DAY]);
    expect(rows()).toBe(3); // saiu o que nenhuma cópia guardada usa
  });
});

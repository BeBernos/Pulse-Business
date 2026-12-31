// Cópia de segurança semanal, no próprio banco e de graça. O D1 já volta no tempo 7 dias (Time Travel, plano grátis); esta
// cobre as 8 semanas anteriores, contra um apagão que só se nota depois. Guarda apenas o que mudou desde a cópia anterior,
// tudo em SQL (o Worker tem ~10 ms de CPU por pedido).
export const COPY_EVERY = 7 * 86_400_000;
export const COPY_KEEP = 56 * 86_400_000;
const PAGE = 1000;

export async function weeklyCopy(DB, now) {
  const last = (await DB.prepare(`SELECT MAX(at) AS at FROM copy_runs`).first())?.at ?? 0;
  if (now - last < COPY_EVERY - 3600_000) return false;
  const old = now - COPY_KEEP;
  await DB.batch([
    DB.prepare(`INSERT OR IGNORE INTO copies (user_id, t, k, u, v, at) SELECT user_id, t, k, u, v, ? FROM records WHERE true`).bind(now),
    DB.prepare(`INSERT INTO copy_runs (at) VALUES (?)`).bind(now),
    // versão que a primeira cópia ainda guardada já não usa (existe outra mais nova desde antes do prazo)
    DB.prepare(`DELETE FROM copies WHERE EXISTS (SELECT 1 FROM copies n WHERE n.user_id = copies.user_id AND n.t = copies.t AND n.k = copies.k AND n.u > copies.u AND n.at <= ?)`).bind(old),
    DB.prepare(`DELETE FROM copy_runs WHERE at < ?`).bind(old),
  ]);
  return true;
}

/** GET /api/sync/copies: datas das cópias. Com `at`: os registros da pessoa como estavam nela, em páginas (`t` e `k` = o último lido). */
export async function copies(DB, userId, url) {
  const at = Number(url.searchParams.get("at"));
  if (!at) return { copies: (await DB.prepare(`SELECT at FROM copy_runs WHERE at >= (SELECT MIN(at) FROM copies WHERE user_id = ?) ORDER BY at DESC`).bind(userId).all()).results.map((r) => r.at) };
  const { results } = await DB.prepare(
    `SELECT t, k, v FROM copies c WHERE user_id = ?1 AND at <= ?2 AND v IS NOT NULL AND (t, k) > (?3, ?4)
       AND NOT EXISTS (SELECT 1 FROM copies n WHERE n.user_id = c.user_id AND n.t = c.t AND n.k = c.k AND n.u > c.u AND n.at <= ?2)
     ORDER BY t, k LIMIT ${PAGE}`,
  ).bind(userId, at, url.searchParams.get("t") ?? "", url.searchParams.get("k") ?? "").all();
  return { records: results.map((r) => ({ t: r.t, k: r.k, v: JSON.parse(r.v) })), more: results.length === PAGE };
}

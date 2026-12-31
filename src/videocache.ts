import { db, getSettings, planToday } from "./db";
import { VIDEO_CACHE, videoUrl } from "./lib/videos";

/**
 * Off-line só com os vídeos do plano ativo: baixa os que faltam e tira do cache os outros
 * (os abertos fora do plano ficam até a próxima abertura do app). Sem internet ou sem cache: não faz nada.
 */
export async function keepPlanVideos(): Promise<void> {
  if (typeof caches === "undefined") return;
  // o de hoje e, se já importado, o próximo bloco
  const plans = [await planToday(), await db.plans.get((await getSettings()).activePlanId ?? "")];
  const want = new Set<string>();
  for (const d of plans.flatMap((p) => p?.plan.days ?? [])) for (const ex of d.exercises) {
    const u = videoUrl(ex.name);
    if (u) want.add(new URL(u, location.href).href);
  }
  const cache = await caches.open(VIDEO_CACHE);
  for (const req of await cache.keys()) if (!want.has(req.url)) await cache.delete(req);
  for (const url of want) {
    if (await cache.match(url)) continue;
    const res = await fetch(url).catch(() => undefined);
    if (res?.status === 200) await cache.put(url, res);
  }
}

/// <reference lib="webworker" />
// Service worker do app: cache offline (precache do Workbox) + notificações dos lembretes.
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";
import { createPartialResponse } from "workbox-range-requests";
import { THUMB_CACHE, VIDEO_CACHE } from "./lib/videos";

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: (string | { url: string; revision: string | null })[] };

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(new NavigationRoute(createHandlerBoundToURL("index.html"), { denylist: [/^\/api\//] }));

// miniaturas dos vídeos: guardadas na primeira vez que aparecem (listas sem internet)
registerRoute(
  ({ url }) => url.origin === self.location.origin && /\/videos\/[^/]+\.jpg$/.test(url.pathname),
  async ({ request }) => {
    const cache = await caches.open(THUMB_CACHE);
    const hit = await cache.match(request);
    if (hit) return hit;
    const res = await fetch(request);
    if (res.status === 200) await cache.put(request, res.clone());
    return res;
  },
);

// vídeos dos exercícios: fora do precache (só baixam quando o exercício abre); guarda o arquivo inteiro e
// responde os pedidos por partes (Range) do <video> a partir dele — assim tocam sem internet
registerRoute(
  ({ url }) => url.origin === self.location.origin && /\/videos\/[^/]+\.mp4$/.test(url.pathname),
  async ({ request, url }) => {
    const cache = await caches.open(VIDEO_CACHE);
    const key = url.origin + url.pathname;
    let full = await cache.match(key);
    if (!full) {
      const res = await fetch(key);
      if (res.status !== 200) return res;
      await cache.put(key, res.clone());
      full = res;
    }
    return request.headers.has("range") ? createPartialResponse(request, full) : full;
  },
);

// "Atualizar" do aviso de nova versão
self.addEventListener("message", (e) => {
  if (e.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("push", (e) => {
  let d: { title?: string; body?: string; tag?: string; url?: string } = {};
  try {
    d = e.data?.json() ?? {};
  } catch {
    d = { title: e.data?.text() };
  }
  e.waitUntil(
    self.registration.showNotification(d.title || "Pulse", {
      body: d.body,
      tag: d.tag,
      icon: "icon-192.png",
      badge: "icon-192.png",
      data: { url: d.url || "#/inicio" },
    }),
  );
});

self.addEventListener("notificationclick", (e) => {
  // botões da notificação do treino ("Série feita", "+15 s", "Pular"): o app (aberto em segundo plano) faz o trabalho
  // e redesenha a notificação; sem o app vivo, abre o treino
  if (e.action) {
    e.waitUntil(
      (async () => {
        const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
        if (wins.length) for (const w of wins) w.postMessage({ type: "pulse-action", action: e.action });
        else await self.clients.openWindow(self.registration.scope + "#/treino");
      })(),
    );
    return;
  }
  e.notification.close();
  const hash = (e.notification.data?.url as string) || "#/inicio";
  e.waitUntil(
    (async () => {
      const scope = self.registration.scope;
      const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const w of wins) {
        if (w.url.startsWith(scope)) {
          await (w as WindowClient).navigate(scope + hash).catch(() => undefined);
          return (w as WindowClient).focus();
        }
      }
      return self.clients.openWindow(scope + hash);
    })(),
  );
});

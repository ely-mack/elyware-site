// Only cache the public, self-contained game page. Never intercept the rest
// of Elyware, game saves, other assets, or requests with query parameters.
const gameUrl = self.registration.scope;
const gameCache = "elyware-automotown-page-v1";

async function remember(response) {
  if (response.status !== 200 || response.redirected ||
      !response.headers.get("content-type")?.startsWith("text/html")) return;
  const html = await response.clone().text();
  if (!html.includes("<!-- automotown-standalone-v1 -->") ||
      !html.trimEnd().endsWith("</html>")) return;
  const storage = await caches.open(gameCache);
  await storage.put(gameUrl, response);
}

// Warm the fallback on the first visit. Storage failures must never keep
// a later network request from working.
self.addEventListener("install", event => {
  event.waitUntil(fetch(gameUrl).then(remember).catch(() => {}));
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.mode !== "navigate" || req.method !== "GET" || req.url !== gameUrl) return;
  const online = fetch(req);
  event.waitUntil(online.then(response => remember(response.clone())).catch(() => {}));
  event.respondWith((async () => {
    const response = await online.catch(() => null);
    if (response && response.status < 500) return response;
    const saved = await caches.match(gameUrl, {cacheName: gameCache}).catch(() => null);
    return saved || response || Response.error();
  })());
});

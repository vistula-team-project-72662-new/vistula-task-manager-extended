import { handleTaskApi } from "./task-api.js";

const apiBase = new URL("./api/", self.location.href);

self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", event => {
  const url = new URL(event.request.url);
  if (url.origin !== apiBase.origin || !url.pathname.startsWith(apiBase.pathname)) return;
  event.respondWith((async () => {
    try {
      const response = await fetch(new URL("./config.json", self.location.href), { cache: "no-store" });
      if (!response.ok) throw new Error("Configuration unavailable");
      const config = await response.json();
      return await handleTaskApi(event.request, config, apiBase);
    } catch {
      return new Response(JSON.stringify({ error: "API configuration is unavailable." }), {
        status: 503,
        headers: { "Content-Type": "application/json", "Cache-Control": "no-store" }
      });
    }
  })());
});

const CACHE_NAME = "ef-memories-shell-v7";
const SHELL_FILES = ["/", "/manifest.webmanifest", "/ef-icon.svg", "/sql-wasm.wasm", "/maplibre-gl-worker.mjs"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.pathname.startsWith("/api/")) return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname === "/maplibre-gl-worker.mjs") {
    event.respondWith(fetch(request).then(async (response) => {
      if (response.ok) {
        (await caches.open(CACHE_NAME)).put(request, response.clone());
      }
      return response;
    }).catch(async () => (await caches.match(request)) || Response.error()));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(fetch(request).then(async (response) => {
      if (response.ok) (await caches.open(CACHE_NAME)).put("/", response.clone());
      return response;
    }).catch(async () => (await caches.match("/")) || Response.error()));
  }
});

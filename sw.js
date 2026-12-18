const CACHE = "levelup-cal-1";
const FILES = [
  "./",
  "index.html",
  "style.css",
  "data.js",
  "tasks.js",
  "plan.js",
  "storage.js",
  "logic.js",
  "questGen.js",
  "ics.js",
  "app.js",
  "manifest.json",
  "Icons/icon-192.png",
  "Icons/icon-512.png",
  "Icons/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  event.respondWith(
    fetch(event.request)
      .then((response) => {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        return response;
      })
      .catch(() => caches.match(event.request))
  );
});
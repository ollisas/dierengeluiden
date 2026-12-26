const CACHE_NAME = "dierengeluiden-v3";

const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./data.js",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  // Photos (21)
  "./assets/images/koe.jpg",
  "./assets/images/hond.jpg",
  "./assets/images/kat.jpg",
  "./assets/images/schaap.jpg",
  "./assets/images/paard.jpg",
  "./assets/images/varken.jpg",
  "./assets/images/eend.jpg",
  "./assets/images/haan.jpg",
  "./assets/images/leeuw.jpg",
  "./assets/images/olifant.jpg",
  "./assets/images/aap.jpg",
  "./assets/images/kikker.jpg",
  "./assets/images/uil.jpg",
  "./assets/images/wolf.jpg",
  "./assets/images/papegaai.jpg",
  "./assets/images/walvis.jpg",
  "./assets/images/orka.jpg",
  "./assets/images/pinguin.jpg",
  "./assets/images/krokodil.jpg",
  "./assets/images/adelaar.jpg",
  "./assets/images/pauw.jpg",
  // Sounds (21)
  "./assets/sounds/koe.mp3",
  "./assets/sounds/hond.mp3",
  "./assets/sounds/kat.mp3",
  "./assets/sounds/schaap.mp3",
  "./assets/sounds/paard.mp3",
  "./assets/sounds/varken.mp3",
  "./assets/sounds/eend.mp3",
  "./assets/sounds/haan.mp3",
  "./assets/sounds/leeuw.mp3",
  "./assets/sounds/olifant.mp3",
  "./assets/sounds/aap.mp3",
  "./assets/sounds/kikker.mp3",
  "./assets/sounds/uil.mp3",
  "./assets/sounds/wolf.mp3",
  "./assets/sounds/papegaai.mp3",
  "./assets/sounds/walvis.mp3",
  "./assets/sounds/orka.mp3",
  "./assets/sounds/pinguin.mp3",
  "./assets/sounds/krokodil.mp3",
  "./assets/sounds/adelaar.mp3",
  "./assets/sounds/pauw.mp3",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  const isCode =
    event.request.mode === "navigate" ||
    /\.(html|css|js|webmanifest)$/.test(url.pathname) ||
    url.pathname.endsWith("/");

  if (isCode) {
    event.respondWith(
      fetch(event.request)
        .then((resp) => {
          if (resp && resp.status === 200 && resp.type === "basic") {
            const clone = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          }
          return resp;
        })
        .catch(() => caches.match(event.request))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((resp) => {
        if (!resp || resp.status !== 200 || resp.type !== "basic") return resp;
        const clone = resp.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        return resp;
      });
    })
  );
});

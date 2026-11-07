/* ALDAK Field Test -- Service Worker (PWA offline)
 * Estrategia:
 *  - Navegacao: network-first com fallback para cache
 *  - Estaticos: stale-while-revalidate
 *  - Ignora HMR/hot-update do dev server
 */
// v7: fundo institucional em tom GRAFITE (aldak-fundo-escuro.jpg) e CSP com
// 'unsafe-eval' apenas em desenvolvimento. O bump é obrigatório: sem ele o
// cliente continua recebendo a versão antiga do fundo em cache.
const CACHE = "aldak-fieldtest-v7";
const CORE = [
  "/",
  "/manifest.json",
  "/brand/aldak-fundo.jpg",
  "/brand/aldak-fundo-escuro.jpg",
  "/brand/aldak-logo.png",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/apple-touch-icon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // allSettled: se UM item falhar, a instalação inteira não pode falhar —
      // o app perderia o modo offline. Os que falharem são simply ignorados.
      .then((c) => Promise.allSettled(CORE.map((u) => c.add(u))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Ignora HMR / hot-update (dev server)
  if (
    url.pathname.includes("hot-update") ||
    url.pathname.includes("webpack-hmr") ||
    url.pathname.includes("__nextjs")
  ) {
    return;
  }

  // Navegacao: network-first com fallback de cache
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          // Só guarda respostas válidas: um 404/500 no cache seria servido
          // offline depois, substituindo o app por uma página de erro.
          if (res && res.status === 200 && res.type === "basic") {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((cached) => cached || caches.match("/")))
    );
    return;
  }

  // Estaticos: stale-while-revalidate
  const isStatic =
    url.pathname.startsWith("/_next/static") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.json" ||
    url.pathname === "/apple-touch-icon.png" ||
    /\.(png|jpe?g|svg|webp|ico|woff2?|css|js)$/i.test(url.pathname);

  if (isStatic) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const network = fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const copy = res.clone();
              caches.open(CACHE).then((c) => c.put(req, copy));
            }
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  // Demais GET: network-first com fallback de cache
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
        }
        return res;
      })
      .catch(() => caches.match(req))
  );
});
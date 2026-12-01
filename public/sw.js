const CACHE_NAME = "subguard-pwa-v1";

const PRECACHE_URLS = [
  "/manifest.webmanifest",
  "/icons/icon-192x192.png",
  "/icons/icon-512x512.png",
  "/icons/apple-touch-icon.png",
  "/icons/icon.svg",
];

const OFFLINE_FALLBACK_HTML = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
    <meta name="theme-color" content="#064e3b" />
    <title>SubGuard — Offline</title>
    <style>
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:#f8fafc;color:#0f172a;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;}
      .card{max-width:420px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:16px;padding:24px;box-shadow:0 4px 16px rgba(15,23,42,.06);text-align:center;}
      .badge{display:inline-flex;align-items:center;justify-content:center;width:48px;height:48px;border-radius:12px;background:#064e3b;color:#34d399;font-weight:700;font-size:20px;margin-bottom:12px;}
      h1{margin:0 0 8px;font-size:18px;}
      p{margin:0 0 12px;font-size:14px;line-height:1.6;color:#475569;}
      button{border:0;border-radius:10px;background:#059669;color:#fff;padding:10px 18px;font-weight:600;font-size:14px;cursor:pointer;}
    </style>
  </head>
  <body>
    <main class="card">
      <div class="badge">S</div>
      <h1>You are offline / لا يوجد اتصال بالإنترنت</h1>
      <p>SubGuard could not reach the network. Local guest data remains safe on this device.</p>
      <p dir="rtl">تعذر الاتصال بالشبكة حالياً. بياناتك المحلية محفوظة بأمان على هذا الجهاز.</p>
      <button type="button" onclick="window.location.reload()">Retry · إعادة المحاولة</button>
    </main>
  </body>
</html>`;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) =>
      Promise.allSettled(
        PRECACHE_URLS.map((url) =>
          cache.add(new Request(url, { cache: "reload" })),
        ),
      ),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("subguard-pwa-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key)),
      ),
    ),
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Never intercept API endpoints or Supabase auth callbacks
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cachedRoute = await caches.match(request);
          if (cachedRoute) return cachedRoute;
          const cachedRoot = await caches.match("/");
          if (cachedRoot) return cachedRoot;
          return new Response(OFFLINE_FALLBACK_HTML, {
            status: 503,
            headers: { "Content-Type": "text/html; charset=utf-8" },
          });
        }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok && response.type === "basic") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        return cached || new Response("", { status: 503, statusText: "Offline" });
      }),
  );
});

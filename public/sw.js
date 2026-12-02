const CACHE_VERSION = "efe-sigorta-v3";
const OFFLINE_URL = "/offline.html";
const APP_SHELL = [OFFLINE_URL, "/logo-mark.png", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll([...new Set(APP_SHELL)])).catch(() => undefined),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_VERSION).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// Sayfa geçişleri: önce ağ (her zaman güncel veri), bağlantı yoksa çevrimdışı sayfası.
// API, Firebase ve diğer istekler service worker'a hiç takılmadan doğrudan ağa gider.
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(fetch(req).catch(() => caches.match(OFFLINE_URL)));
    return;
  }
  // Değişmeyen statik dosyalar (ikon, logo, Next.js build çıktıları): önce önbellek
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname === "/logo-mark.png") {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(CACHE_VERSION).then((c) => c.put(req, copy)).catch(() => undefined);
            }
            return res;
          }),
      ),
    );
  }
});

self.addEventListener("push", (event) => {
  let raw = {};
  try {
    raw = event.data ? event.data.json() : {};
  } catch {
    raw = { notification: { body: event.data ? event.data.text() : "Yeni bildiriminiz var." } };
  }

  const payload = raw.data && raw.data.FCM_MSG ? raw.data.FCM_MSG : raw;
  const notification = payload.notification || payload.data || {};
  const title = notification.title || "Efe Sigorta";
  const options = {
    body: notification.body || "Yeni bildiriminiz var.",
    icon: "/icons/icon-192.png",
    badge: "/icons/icon-192.png",
    tag: notification.tag || payload.collapse_key || "efe-notification",
    renotify: Boolean(notification.renotify),
    data: {
      url: notification.url || notification.link || "/panel/notifications",
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "/panel/notifications", self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const existing = clients.find((client) => client.url.startsWith(self.location.origin));
      if (existing) {
        existing.navigate(targetUrl);
        return existing.focus();
      }
      return self.clients.openWindow(targetUrl);
    }),
  );
});

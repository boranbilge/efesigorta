const CACHE_VERSION = "efe-sigorta-v1";
const APP_SHELL = ["/login", "/manifest.webmanifest", "/api/pwa-icon/192"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_VERSION).then((cache) => cache.addAll(APP_SHELL)).catch(() => undefined),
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
    icon: "/api/pwa-icon/192",
    badge: "/api/pwa-icon/192",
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

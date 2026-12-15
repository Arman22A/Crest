const cacheName = "crest-v2.0-dev.31";
const vapidPublicKey = "BA1j44cNJV6QoirknYZOiFPQaLiygwxyVmRbaFCcIm3V5lFmTeM-S1SgctoZXNNR5makhB7ip44OcXjDXNMeRQc";
const assets = [
  "./",
  "./index.html",
  "./messages.js?v=4",
  "./account-protection.js?v=1",
  "./i18n.js?v=1",
  "./appearance-init.js?v=2",
  "./styles.css?v=2.0-dev.29",
  "./vendor/supabase-2.110.3.js?v=30",
  "./supabase/functions/_shared/organizer.js?v=2.0-dev.22",
  "./supabase/functions/_shared/progress-validation.browser.js?v=2",
  "./backup-storage.js?v=1",
  "./settings.js?v=2.0-dev.29",
  "./progress-sync.js?v=7",
  "./script.js?v=2.0-dev.31",
  "./assets/figma/challenge-switch.svg",
  "./assets/figma/analytics-rest.svg",
  "./assets/figma/close.svg",
  "./assets/figma/date-compare.svg",
  "./assets/figma/date-range.svg",
  "./assets/figma/date-rest.svg",
  "./assets/figma/habit-info.svg",
  "./assets/figma/task-edit.svg",
  "./assets/figma/task-move.svg",
  "./assets/figma/task-delete.svg",
  "./assets/figma/add.svg",
  "./assets/figma/nav-calendar.svg",
  "./assets/figma/nav-habits.svg",
  "./assets/figma/nav-analytics.svg",
  "./assets/figma/nav-settings.svg",
  "./assets/figma/next.svg",
  "./assets/figma/previous.svg",
  "./assets/figma/search.svg",
  "./assets/figma/task-bolt.svg",
  "./manifest.webmanifest?v=2",
  "./crest-star.svg",
  "./icon-192.png?v=2",
  "./icon-512.png?v=2",
  "./apple-touch-icon.png?v=2"
];
const fonts = [
  "./assets/fonts/inter-cyrillic-ext-wght-normal.woff2",
  "./assets/fonts/inter-cyrillic-wght-normal.woff2",
  "./assets/fonts/inter-latin-wght-normal.woff2"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(cacheName).then(async (cache) => {
      await cache.addAll(assets);
      await Promise.allSettled(fonts.map((font) => cache.add(font)));
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((key) => key.startsWith("crest-v") && key !== cacheName).map((key) => caches.delete(key))
    ))
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // API writes and cross-origin requests must retain their native network errors.
  if (event.request.method !== "GET" || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request).catch(async () => (await (await caches.open(cacheName)).match("./index.html")) || Response.error())
    );
    return;
  }

  if (fonts.some((font) => new URL(font, self.location.href).href === event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async (cache) => {
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const response = await fetch(event.request);
      if (response.ok) await cache.put(event.request, response.clone()).catch(() => {});
      return response;
    }));
    return;
  }

  event.respondWith(
    fetch(event.request).catch(async () => (await (await caches.open(cacheName)).match(event.request)) || Response.error())
  );
});

self.addEventListener("push", (event) => {
  const payload = event.data ? event.data.json() : {};
  const title = payload.title || "Crest";
  const incompleteCount = Number(payload.incompleteCount) || 0;
  const options = {
    lang: payload.locale === "en" ? "en" : "ru",
    body: payload.body || (payload.locale === "en" ? "Open Crest to check today's tasks." : "Открой Crest и проверь задачи на сегодня."),
    icon: "./icon-192.png?v=2",
    badge: "./icon-192.png?v=2",
    tag: payload.tag || "crest-reminder",
    renotify: true,
    data: {
      url: payload.url || "./index.html"
    }
  };

  event.waitUntil((async () => {
    await self.registration.showNotification(title, options);
    if (incompleteCount > 0 && self.navigator && "setAppBadge" in self.navigator) {
      await self.navigator.setAppBadge(incompleteCount).catch(() => {});
    }
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl = new URL(event.notification.data?.url || "./index.html", self.location.href).href;
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const current = windows.find((client) => new URL(client.url).origin === new URL(targetUrl).origin);
    if (current) {
      const navigated = "navigate" in current ? await current.navigate(targetUrl) : current;
      return navigated.focus();
    }
    return self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener("pushsubscriptionchange", (event) => {
  event.waitUntil((async () => {
    try {
      await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      });
    } catch {
      // The authenticated page retries when it next becomes visible.
    }
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    windows.forEach((client) => client.postMessage({ type: "CREST_PUSH_SUBSCRIPTION_CHANGED" }));
  })());
});

function urlBase64ToUint8Array(value) {
  const padding = "=".repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  return Uint8Array.from([...raw].map((character) => character.charCodeAt(0)));
}

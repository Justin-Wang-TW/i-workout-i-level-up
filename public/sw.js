// 簡易 Service Worker：讓加入主畫面的網頁可以離線開啟。
// 每次發佈新版時把 VERSION 加 1，舊快取就會被清除。
const VERSION = 'v25';
const CACHE = `iwlu-${VERSION}`;
// 配樂檔案大又很少變動，另外存放，改版時不用重新下載；換曲子時名稱加 1，舊檔才會清掉
const BGM = 'iwlu-bgm-2';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(['./', './index.html', './manifest.webmanifest'])),
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== 'iwlu-figures' && k !== BGM).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;

  // 網頁本身：先連網拿最新版，失敗再用快取
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // JS、CSS、圖示、配樂：先用快取，沒有再連網並存起來
  const store = new URL(req.url).pathname.includes('/bgm/') ? BGM : CACHE;
  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(store).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});

// ───── v1.0 推播提醒 ─────
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: '我運動，我升級', body: event.data ? event.data.text() : '' };
  }
  const title = data.title || '我運動，我升級';
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || '',
      icon: './icons/icon-192.png',
      badge: './icons/icon-192.png',
      tag: data.tag || undefined,
      data: { tab: data.tab || 'status' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const tab = (event.notification.data && event.notification.data.tab) || 'status';
  const url = new URL(`./?tab=${tab}`, self.registration.scope).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ('focus' in c) {
          c.postMessage({ type: 'open-tab', tab });
          return c.focus();
        }
      }
      return self.clients.openWindow(url);
    }),
  );
});

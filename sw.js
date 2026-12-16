const CACHE = 'my-music-playback-v10';

// Оболочка приложения — то, что должно работать офлайн
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './cover.jpg',
  './cover-02.jpg',
  './cover-03.jpg',
  './storage-check.html',
  './icon-192.png',
  './icon-512.png',
  './icon-512-maskable.png'
];

// Устанавливаем: кэшируем оболочку, активируемся сразу
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // addAll падает, если хотя бы один файл недоступен — поэтому по одному
    await Promise.all(SHELL.map(async url => {
      try {
        const response = await fetch(url, { cache: 'no-store' });
        if (response && response.ok) {
          await cache.put(url, response);
        }
      } catch (error) {
        console.warn('[SW] Не удалось закэшировать:', url, error);
      }
    }));
    await self.skipWaiting();
  })());
});

// Активируемся: удаляем старые кэши, берём контроль над страницами
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter(key => key !== CACHE).map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

// Стратегия: network-first для навигации, cache-first для статики
self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (error) {
    return;
  }

  // Только свой origin
  if (url.origin !== self.location.origin) return;

  // Навигация (открытие страницы) — network-first с fallback на кэш
  if (request.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        const response = await fetch(request, { cache: 'no-store' });
        if (response && response.ok) {
          const cache = await caches.open(CACHE);
          await cache.put('./index.html', response.clone());
          return response;
        }
        // Сервер вернул ошибку — отдаём кэш
        const cached = await caches.match('./index.html', { ignoreSearch: true });
        if (cached) return cached;
        const root = await caches.match('./', { ignoreSearch: true });
        if (root) return root;
        return response;
      } catch (error) {
        const cached = await caches.match('./index.html', { ignoreSearch: true });
        if (cached) return cached;
        const root = await caches.match('./', { ignoreSearch: true });
        if (root) return root;
        return new Response(
          '<h1>Офлайн</h1><p>Нет соединения и нет кэша. Подключись к интернету и обнови страницу.</p>',
          { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
        );
      }
    })());
    return;
  }

  // Всё остальное — cache-first с дозагрузкой в фоне
  event.respondWith((async () => {
    const cached = await caches.match(request, { ignoreSearch: true });
    if (cached) return cached;

    try {
      const response = await fetch(request);
      if (response && response.ok) {
        const cache = await caches.open(CACHE);
        await cache.put(request, response.clone());
      }
      return response;
    } catch (error) {
      return new Response(
        'Офлайн: ресурс недоступен',
        { status: 503, headers: { 'Content-Type': 'text/plain; charset=utf-8' } }
      );
    }
  })());
});
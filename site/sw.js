/*
 * Старый service worker приложения заменяется этим: он стирает кэш, снимает себя и перезагружает открытые окна —
 * они получают страницу переезда на elamou.com (docs/platform.md в ryabv/elamou, этап 2).
 */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys()) await caches.delete(key);
      await self.registration.unregister();
      for (const client of await self.clients.matchAll({ type: 'window' })) client.navigate(client.url);
    })(),
  );
});

// Ce fichier remplace uniquement l’ancien service worker installé à la racine.
// Les nouvelles installations s’enregistrent dans /app/ et n’interceptent jamais la vitrine.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))

// Les anciennes icônes ouvrent encore la racine. Hors ligne, rejoindre la PWA déjà mise en cache.
self.addEventListener('fetch', event => {
  const root = self.registration.scope
  if (event.request.mode !== 'navigate' || event.request.url !== root) return
  event.respondWith(fetch(event.request).catch(async () => {
    const app = new URL('app/', root)
    if (await caches.match(new URL('index.html', app), { ignoreSearch: true })) {
      return Response.redirect(app.href)
    }
    return await caches.match(new URL('index.html', root), { ignoreSearch: true }) || Response.error()
  }))
})

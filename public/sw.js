// Service Worker PWA + réception des notifications Push (Android & iOS)

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(self.clients.claim());
});

/**
 * Se déclenche dès qu'une notification Push arrive sur le téléphone,
 * même lorsque l'application Volley Coach est fermée.
 */
self.addEventListener('push', event => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { data: { body: event.data.text() } };
    }
  }

  const title =
    payload.notification?.title ||
    payload.data?.title ||
    '🏐 Volley Coach';

  const body =
    payload.notification?.body ||
    payload.data?.body ||
    'Votre coach a ajouté un nouvel événement, viens indiquer ta présence !';

  const url = payload.data?.url || payload.fcmOptions?.link || '/';

  const options = {
    body,
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    data: { url }
  };

  if (payload.data?.tag) {
    options.tag = payload.data.tag;
  }

  // Obligatoire sur iOS Safari : chaque événement "push" doit afficher une notification
  event.waitUntil(self.registration.showNotification(title, options));
});

/**
 * Ouvre Volley Coach (ou ramène l'application au premier plan) quand le joueur touche la notification.
 */
self.addEventListener('notificationclick', event => {
  event.notification.close();
  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(clientList => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  if (!event.request.url.startsWith(self.location.origin)) return;

  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response('Hors ligne : reconnecte-toi pour utiliser Volley Coach.', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        })
    )
  );
});
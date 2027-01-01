// पेट Protocols Restaurant Admin Portal — Web Push Service Worker
// Version: 1.0.0

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && (event.data.type === 'SKIP_WAITING' || event.data === 'skipWaiting')) {
    self.skipWaiting();
  }
});

// Push Event: Deliver real-time kitchen & order push alerts from VAPID
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Kitchen Alert 🔔', body: event.data.text() };
    }
  }

  const title = data.title || 'Restaurant Alert 🔔';
  const iconUrl = data.icon
    ? new URL(data.icon, self.location.origin).href
    : new URL('/icons/icon-192x192.png', self.location.origin).href;
  const badgeUrl = data.badge
    ? new URL(data.badge, self.location.origin).href
    : new URL('/icons/badge-96x96.png', self.location.origin).href;

  const orderId = (data.data && data.data.orderId) || data.orderId || data.orderNumber;
  const tag = data.tag || (orderId ? `pet-admin-order-${orderId}` : `pet-admin-order-alert-${Date.now()}`);
  const rawUrl = (data.data && data.data.url) || data.url || '/orders';

  const options = {
    body: data.body || 'You have a new restaurant order or status update.',
    icon: iconUrl,
    badge: badgeUrl,
    data: { ...(data.data || {}), url: rawUrl },
    tag,
    renotify: true,
    requireInteraction: true, // Keep notification visible on desktop until actioned
    vibrate: [200, 100, 200, 100, 200],
    actions: [
      { action: 'open_orders', title: 'View Orders' }
    ]
  };

  event.waitUntil(self.registration.showNotification(title, options));
});

// Notification Click Event: Focus or open the Kitchen Orders page
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  const rawTargetUrl =
    event.action === 'open_orders'
      ? '/orders'
      : (event.notification.data && event.notification.data.url) || '/orders';

  let targetUrl = new URL('/orders', self.location.origin).href;
  try {
    const parsed = new URL(rawTargetUrl, self.location.origin);
    if (parsed.origin === self.location.origin) {
      targetUrl = parsed.href;
    }
  } catch (e) {
    // Fallback to /orders on invalid URL
  }

  event.waitUntil(
    (async () => {
      const windowClients = await clients.matchAll({ type: 'window', includeUncontrolled: true });
      // 1. If an existing admin portal tab on the exact same origin is already open, navigate and focus it
      for (const client of windowClients) {
        let sameOrigin = false;
        try {
          sameOrigin = new URL(client.url).origin === self.location.origin;
        } catch (e) {
          sameOrigin = false;
        }
        if (sameOrigin && 'focus' in client) {
          if ('navigate' in client) {
            await client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      // 2. Otherwise open a new window to the validated same-origin URL
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })()
  );
});

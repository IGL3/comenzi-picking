/* Notificări EcomFlow (decembrie 2026): doar primește și deschide notificările; nu ține pagini în memorie (fără „fetch”), deci aplicația se încarcă la fel ca înainte. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let d = {};
  try { const j = e.data.json(); d = j.data || {}; if (!d.t && j.notification) d = { t: j.notification.title, b: j.notification.body }; } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.t || 'EcomFlow', {
    body: d.b || '', tag: d.g || 'ecomflow', renotify: true, icon: 'icons/icon-192.png', badge: 'icons/icon-96.png',
    vibrate: [250, 120, 250], lang: 'ro', data: { s: d.s || '', g: d.g || '' }
  }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const D = e.notification.data || {}, s = D.s || '', g = /^\w+$/.test(D.g || '') ? D.g : '';
  e.waitUntil((async () => {
    const L = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of L) if (c.url.startsWith(self.registration.scope)) { try { await c.focus(); c.postMessage({ nt: s, g }); return; } catch (x) {} }
    await self.clients.openWindow(self.registration.scope + (s ? '#n=' + s + (g ? '&g=' + g : '') : ''));
  })());
});

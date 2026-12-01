/* La web antigua (IONOS) instalaba un service worker con este nombre que guardaba
   la web vieja en caché. Este archivo lo sustituye: borra esa caché, se da de baja
   y recarga las pestañas abiertas para que se vea la web nueva. */
self.addEventListener("install", function () { self.skipWaiting(); });
self.addEventListener("activate", function (event) {
  event.waitUntil((async function () {
    var keys = await caches.keys();
    await Promise.all(keys.map(function (k) { return caches.delete(k); }));
    await self.registration.unregister();
    var clients = await self.clients.matchAll({ type: "window" });
    clients.forEach(function (c) { c.navigate(c.url); });
  })());
});

// Retires the service worker registered by the old Gatsby site.
// New pages never register a worker. Do not clear caches or force a reload.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));
self.addEventListener('activate', event => event.waitUntil(self.registration.unregister()));

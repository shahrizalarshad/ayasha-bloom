// Service worker ringkas supaya app boleh dipasang (PWA).
// Tiada cache: semua permintaan terus ke rangkaian supaya data order sentiasa terkini.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});

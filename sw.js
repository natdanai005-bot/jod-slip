const V = 'jod-slip-1';
const SHELL = ['./', 'index.html', 'parse.js', 'tax.js', 'cycle.js', 'manifest.webmanifest', 'icon-180.png', 'icon-512.png', 'ocr/tesseract.min.js', 'ocr/jsQR.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('jod-slip-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const save = r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(V).then(x => x.put(e.request, c))); } return r; };
  // ตัวอ่านภาพไฟล์ใหญ่: ใช้จากเครื่องก่อน / ตัวแอป: เอาของใหม่ก่อน ถ้าไม่มีเน็ตใช้ของเดิม
  if (u.pathname.includes('/ocr/')) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(save)));
  else e.respondWith(fetch(e.request).then(save).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});

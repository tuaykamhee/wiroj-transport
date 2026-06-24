// วิโรจ ขนส่ง — Service Worker
// network-first (ออนไลน์ได้ของใหม่เสมอ, ออฟไลน์ fallback cache)
// อัพเดท: ลงทะเบียนด้วย /sw.js?v=<buildId> → build ใหม่ = ไฟล์ SW เปลี่ยน → browser ตรวจเจอ → เด้งให้กดอัพเดท

const VERSION = new URL(self.location).searchParams.get('v') || 'dev'
const CACHE = 'wiroj-' + VERSION

self.addEventListener('install', () => {
  // ไม่ skipWaiting อัตโนมัติ — รอ user กด "อัพเดท" ก่อน
})

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

// แอปส่งสัญญาณมาให้ข้ามคิว (ตอน user กดอัพเดท)
self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('fetch', (e) => {
  const req = e.request
  if (req.method !== 'GET' || !req.url.startsWith('http')) return
  e.respondWith((async () => {
    try {
      const res = await fetch(req)
      if (res && res.status === 200 && res.type === 'basic') {
        const cache = await caches.open(CACHE)
        cache.put(req, res.clone())
      }
      return res
    } catch {
      const cached = await caches.match(req)
      return cached || new Response('offline', { status: 503 })
    }
  })())
})

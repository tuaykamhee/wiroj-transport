'use client'
import { useEffect, useState } from 'react'

const BUILD = process.env.NEXT_PUBLIC_BUILD_ID || 'dev'
const BP = process.env.NEXT_PUBLIC_BASE_PATH || ''

export default function UpdateManager() {
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null)

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return
    // SW ทำงานเฉพาะ https หรือ localhost เท่านั้น
    let reg: ServiceWorkerRegistration | undefined
    let reloaded = false

    const onWaiting = (w: ServiceWorker | null) => { if (w) setWaiting(w) }

    navigator.serviceWorker.register(`${BP}/sw.js?v=${BUILD}`, { scope: `${BP}/` }).then((r) => {
      reg = r
      // มีตัวรออยู่แล้ว (เปิดแอพมาเจอเวอร์ชันใหม่ค้าง)
      if (r.waiting && navigator.serviceWorker.controller) onWaiting(r.waiting)
      // เจอ SW ใหม่กำลังติดตั้ง
      r.addEventListener('updatefound', () => {
        const nw = r.installing
        if (!nw) return
        nw.addEventListener('statechange', () => {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) onWaiting(nw)
        })
      })
    }).catch(() => {})

    // ตรวจอัพเดทเป็นระยะ + ตอนสลับกลับมาที่แอพ
    const check = () => reg?.update().catch(() => {})
    const iv = setInterval(check, 60000)
    const onVis = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVis)

    // พอ SW ใหม่เข้าควบคุม → รีโหลดทีเดียวเอาของใหม่
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    })

    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis) }
  }, [])

  if (!waiting) return null

  return (
    <div className="fixed top-0 inset-x-0 z-50 max-w-md mx-auto px-4 pt-[env(safe-area-inset-top)]">
      <div className="mt-2 card border-brand/50 bg-panel p-3 flex items-center gap-3 shadow-lg">
        <span className="text-xl">✨</span>
        <div className="flex-1">
          <div className="text-sm font-bold text-white">มีเวอร์ชันใหม่</div>
          <div className="text-[11px] text-slate-400">กดอัพเดทเพื่อใช้ของล่าสุด</div>
        </div>
        <button
          onClick={() => waiting.postMessage({ type: 'SKIP_WAITING' })}
          className="bg-brand text-[#04130a] font-bold text-sm px-4 py-2 rounded-xl active:scale-95"
        >
          อัพเดท
        </button>
      </div>
    </div>
  )
}

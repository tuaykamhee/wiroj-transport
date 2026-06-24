'use client'
import { useEffect, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import BottomNav from './BottomNav'
import { loadFromSheets } from '@/lib/api'
import { flushSyncQueue } from '@/lib/store'

export default function AuthWrapper({ children }: { children: React.ReactNode }) {
  const router = useRouter()
  const pathname = usePathname()
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<{ id: string; name: string } | null>(null)

  const isLogin = !pathname || pathname.startsWith('/login')

  useEffect(() => {
    if (isLogin) { setReady(true); return }
    const raw = sessionStorage.getItem('wj_user')
    if (!raw) { router.replace('/login'); return }
    try { setUser(JSON.parse(raw)); setReady(true) }
    catch { router.replace('/login') }
  }, [pathname, router, isLogin])

  // โหลดข้อมูลจากชีต + ส่ง queue ค้างทุกครั้งที่เข้าแอพ
  useEffect(() => {
    if (isLogin || !ready) return
    loadFromSheets().catch(() => {})
    flushSyncQueue().catch(() => {})
  }, [ready, isLogin])

  if (isLogin) return <>{children}</>

  if (!ready || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen pb-20 max-w-md mx-auto">
      <main className="px-4 pt-4">{children}</main>
      <BottomNav />
    </div>
  )
}

'use client'
import { useRouter, usePathname } from 'next/navigation'

const TABS = [
  { href: '/',         label: 'หน้าหลัก', icon: '🏠' },
  { href: '/run',      label: 'กรอกเที่ยว', icon: '🚚' },
  { href: '/riders',   label: 'ลูกน้อง',  icon: '👷' },
  { href: '/invoice',  label: 'ใบกำกับ',  icon: '🧾' },
]

export default function BottomNav() {
  const router = useRouter()
  const pathname = usePathname()
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 bg-panel border-t border-edge
                    grid grid-cols-4 pb-[env(safe-area-inset-bottom)]">
      {TABS.map(t => {
        const active = pathname === t.href
        return (
          <button
            key={t.href}
            onClick={() => router.push(t.href)}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors
              ${active ? 'text-brand' : 'text-slate-500'}`}
          >
            <span className="text-xl leading-none">{t.icon}</span>
            {t.label}
          </button>
        )
      })}
    </nav>
  )
}

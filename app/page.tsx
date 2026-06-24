'use client'
import { useEffect, useState } from 'react'
import { getSummary } from '@/lib/api'
import type { DashboardSummary } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')

export default function Dashboard() {
  const [s, setS] = useState<DashboardSummary | null>(null)
  const [name, setName] = useState('')

  useEffect(() => {
    try { setName(JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '') } catch {}
    const load = () => getSummary().then(setS).catch(() => {})
    load()
    const t = setInterval(load, 8000)   // refresh สดเบาๆ
    return () => clearInterval(t)
  }, [])

  const month = new Date().toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })
  const diff = s ? s.monthProfit - s.prevMonthProfit : 0

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-500">สวัสดี {name}</div>
          <h1 className="text-xl font-black">วิโรจ ขนส่ง</h1>
        </div>
        <div className="text-xs text-slate-500">{month}</div>
      </header>

      {/* การ์ดใหญ่: กำไรเดือนนี้ */}
      <div className="card p-5">
        <div className="text-xs text-slate-400 mb-1">กำไรเดือนนี้</div>
        <div className={`text-4xl font-black ${(s?.monthProfit ?? 0) >= 0 ? 'text-brand' : 'text-red-400'}`}>
          {s ? baht(s.monthProfit) : '—'}
        </div>
        {s && (
          <div className="text-xs text-slate-500 mt-2 flex gap-3">
            <span>รายได้ {baht(s.monthRevenue)}</span>
            <span>ต้นทุน {baht(s.monthCost)}</span>
          </div>
        )}
        {s && (
          <div className={`text-xs mt-1 ${diff >= 0 ? 'text-brand' : 'text-red-400'}`}>
            {diff >= 0 ? '▲' : '▼'} {baht(Math.abs(diff))} เทียบเดือนก่อน
          </div>
        )}
      </div>

      {/* การ์ดเล็ก 3 ใบ */}
      <div className="grid grid-cols-2 gap-3">
        <MiniCard label="ค่าจ้างวันนี้" value={s ? baht(s.wageToday) : '—'}
                  sub={s ? `สัปดาห์นี้ ${baht(s.wageWeek)}` : ''} />
        <MiniCard label="เบิกล่วงหน้าค้าง" value={s ? baht(s.advanceOutstanding) : '—'}
                  accent={(s?.advanceOutstanding ?? 0) > 0} />
        <MiniCard label="เที่ยววันนี้" value={s ? String(s.runsToday) : '—'}
                  sub={s ? `${s.stopsToday} จุดส่ง` : ''} />
        <MiniCard label="จุดส่งวันนี้" value={s ? String(s.stopsToday) : '—'} />
      </div>
    </div>
  )
}

function MiniCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-slate-400 mb-1">{label}</div>
      <div className={`text-2xl font-black ${accent ? 'text-amber-400' : 'text-white'}`}>{value}</div>
      {sub && <div className="text-[11px] text-slate-500 mt-1">{sub}</div>}
    </div>
  )
}

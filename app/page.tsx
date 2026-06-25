'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { getSummary, runs as runsApi } from '@/lib/api'
import type { DashboardSummary, Run } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')
const ddmm = (d: string) => { const p = (d || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : d }

export default function Dashboard() {
  const router = useRouter()
  const [s, setS] = useState<DashboardSummary | null>(null)
  const [list, setList] = useState<Run[]>([])
  const [name, setName] = useState('')

  const load = async () => {
    setS(await getSummary())
    const all = await runsApi.getAll()
    all.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1)))
    setList(all)
  }
  useEffect(() => {
    try { setName(JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '') } catch {}
    load()
    const t = setInterval(load, 8000)
    return () => clearInterval(t)
  }, [])

  const del = async (e: React.MouseEvent, r: Run) => {
    e.stopPropagation()
    if (!confirm(`ลบเที่ยว ${ddmm(r.date)} ${r.vehicle || ''} ?`)) return
    await runsApi.remove(r.id)
    load()
  }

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

      {/* กำไรเดือนนี้ */}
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
      <div className="grid grid-cols-3 gap-3">
        <Mini label="ค่าจ้างวันนี้" value={s ? baht(s.wageToday) : '—'} />
        <Mini label="เที่ยววันนี้" value={s ? String(s.runsToday) : '—'} />
        <Mini label="จุดส่งวันนี้" value={s ? String(s.stopsToday) : '—'} />
      </div>

      {/* ตารางเที่ยวล่าสุด */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-edge">
          <span className="font-bold text-sm">เที่ยวล่าสุด</span>
          <button onClick={() => router.push('/run')} className="text-brand text-xs font-bold">+ เพิ่มเที่ยว</button>
        </div>

        {/* หัวตาราง */}
        <div className="grid grid-cols-[42px_1fr_auto_28px] gap-2 px-4 py-2 text-[11px] text-slate-500 border-b border-edge">
          <span>วันที่</span><span>งาน</span><span className="text-right">กำไร</span><span></span>
        </div>

        {list.length === 0 && (
          <div className="px-4 py-6 text-center text-sm text-slate-600">ยังไม่มีเที่ยววิ่ง</div>
        )}

        {list.slice(0, 15).map(r => (
          <div
            key={r.id}
            onClick={() => router.push(`/run?id=${r.id}`)}
            className="grid grid-cols-[42px_1fr_auto_28px] gap-2 px-4 py-3 border-b border-edge/60 last:border-0 active:bg-edge/40 cursor-pointer"
          >
            <div className="text-xs text-slate-400 pt-0.5">{ddmm(r.date)}</div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {r.vehicle || '—'} <span className="text-slate-500 font-normal">· {r.stopCount} จุด</span>
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {(r.riders || []).map(x => x.riderName).join(', ') || r.principalName}
              </div>
              <div className="text-[11px] text-slate-600 truncate">
                {(r.stops || []).map(st => st.location).join(' · ')}
              </div>
            </div>
            <div className="text-right">
              <div className={`text-sm font-black tabular-nums ${r.profit >= 0 ? 'text-brand' : 'text-red-400'}`}>
                {r.profit >= 0 ? '+' : ''}{baht(r.profit)}
              </div>
              <div className="text-[11px] text-slate-500 tabular-nums">รับ {baht(r.revenue)}</div>
            </div>
            <button onClick={e => del(e, r)} className="text-slate-600 hover:text-red-400 text-lg leading-none self-center">×</button>
          </div>
        ))}
      </div>
    </div>
  )
}

function Mini({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-3">
      <div className="text-[11px] text-slate-400 mb-1 leading-tight">{label}</div>
      <div className="text-xl font-black tabular-nums">{value}</div>
    </div>
  )
}

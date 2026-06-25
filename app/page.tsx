'use client'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { runs as runsApi } from '@/lib/api'
import type { Run } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')
const ddmm = (d: string) => { const p = (d || '').split('-'); return p.length === 3 ? `${p[2]}/${p[1]}` : d }
const iso = (d: Date) => d.toISOString().slice(0, 10)
const todayStr = () => iso(new Date())
const monthStart = () => todayStr().slice(0, 8) + '01'

export default function Dashboard() {
  const router = useRouter()
  const [all, setAll] = useState<Run[]>([])
  const [name, setName] = useState('')
  const [from, setFrom] = useState(monthStart())
  const [to, setTo] = useState(todayStr())

  const load = async () => {
    const list = await runsApi.getAll()
    list.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.id < b.id ? 1 : -1)))
    setAll(list)
  }
  useEffect(() => {
    try { setName(JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '') } catch {}
    load()
    const t = setInterval(load, 8000)
    return () => clearInterval(t)
  }, [])

  // ช่วงที่เลือก
  const rows = useMemo(
    () => all.filter(r => (!from || r.date >= from) && (!to || r.date <= to)),
    [all, from, to]
  )
  const sum = useMemo(() => ({
    revenue: rows.reduce((a, r) => a + (r.revenue || 0), 0),
    cost:    rows.reduce((a, r) => a + (r.cost || 0), 0),
    profit:  rows.reduce((a, r) => a + (r.profit || 0), 0),
    runs:    rows.length,
    stops:   rows.reduce((a, r) => a + (r.stopCount || 0), 0),
    wage:    rows.reduce((a, r) => a + (r.wageTotal || 0), 0),
  }), [rows])

  // ปุ่มลัด
  const presetThisMonth = () => { setFrom(monthStart()); setTo(todayStr()) }
  const presetPrevMonth = () => {
    const n = new Date()
    const s = new Date(n.getFullYear(), n.getMonth() - 1, 1)
    const e = new Date(n.getFullYear(), n.getMonth(), 0)
    setFrom(iso(s)); setTo(iso(e))
  }
  const presetAll = () => {
    if (!all.length) { presetThisMonth(); return }
    const dates = all.map(r => r.date).sort()
    setFrom(dates[0]); setTo(todayStr() > dates[dates.length - 1] ? todayStr() : dates[dates.length - 1])
  }

  const del = async (e: React.MouseEvent, r: Run) => {
    e.stopPropagation()
    if (!confirm(`ลบเที่ยว ${ddmm(r.date)} ?`)) return
    await runsApi.remove(r.id); load()
  }

  const isThisMonth = from === monthStart() && to === todayStr()

  return (
    <div className="space-y-4">
      <header className="flex items-center justify-between">
        <div>
          <div className="text-sm text-slate-500">สวัสดี {name}</div>
          <h1 className="text-xl font-black">วิโรจ ขนส่ง</h1>
        </div>
      </header>

      {/* ตัวเลือกช่วงวันที่ */}
      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">จากวันที่</label>
            <input type="date" value={from} max={to} onChange={e => setFrom(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">ถึงวันที่</label>
            <input type="date" value={to} min={from} onChange={e => setTo(e.target.value)} className="input" />
          </div>
        </div>
        <div className="flex gap-2">
          <Chip active={isThisMonth} onClick={presetThisMonth}>เดือนนี้</Chip>
          <Chip onClick={presetPrevMonth}>เดือนก่อน</Chip>
          <Chip onClick={presetAll}>ทั้งหมด</Chip>
        </div>
      </div>

      {/* กำไรช่วงที่เลือก */}
      <div className="card p-5">
        <div className="text-xs text-slate-400 mb-1">กำไร ({ddmm(from)} – {ddmm(to)})</div>
        <div className={`text-4xl font-black ${sum.profit >= 0 ? 'text-brand' : 'text-red-400'}`}>{baht(sum.profit)}</div>
        <div className="text-xs text-slate-500 mt-2 flex gap-3">
          <span>รายได้ {baht(sum.revenue)}</span>
          <span>ต้นทุน {baht(sum.cost)}</span>
        </div>
      </div>

      {/* การ์ดเล็ก 3 ใบ (ตามช่วง) */}
      <div className="grid grid-cols-3 gap-3">
        <Mini label="เที่ยววิ่ง" value={String(sum.runs)} />
        <Mini label="จุดส่งรวม" value={String(sum.stops)} />
        <Mini label="ค่าจ้างรวม" value={baht(sum.wage)} />
      </div>

      {/* ตารางเที่ยวในช่วง */}
      <div className="card overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b border-edge">
          <span className="font-bold text-sm">เที่ยววิ่ง ({rows.length})</span>
          <button onClick={() => router.push('/run')} className="text-brand text-xs font-bold">+ เพิ่มเที่ยว</button>
        </div>
        <div className="grid grid-cols-[42px_1fr_auto_28px] gap-2 px-4 py-2 text-[11px] text-slate-500 border-b border-edge">
          <span>วันที่</span><span>งาน</span><span className="text-right">กำไร</span><span></span>
        </div>
        {rows.length === 0 && <div className="px-4 py-6 text-center text-sm text-slate-600">ไม่มีเที่ยวในช่วงนี้</div>}
        {rows.slice(0, 50).map(r => (
          <div
            key={r.id}
            onClick={() => router.push(`/run?id=${r.id}`)}
            className="grid grid-cols-[42px_1fr_auto_28px] gap-2 px-4 py-3 border-b border-edge/60 last:border-0 active:bg-edge/40 cursor-pointer"
          >
            <div className="text-xs text-slate-400 pt-0.5">{ddmm(r.date)}</div>
            <div className="min-w-0">
              <div className="text-sm font-semibold truncate">
                {(r.stops || []).map(st => st.location).join(' · ') || r.vehicle || '—'}
              </div>
              <div className="text-[11px] text-slate-500 truncate">
                {(r.riders || []).map(x => x.riderName).join(', ') || r.principalName}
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
      <div className="text-lg font-black tabular-nums">{value}</div>
    </div>
  )
}

function Chip({ children, onClick, active }: { children: React.ReactNode; onClick: () => void; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-colors
        ${active ? 'bg-brand/15 border-brand text-brand' : 'bg-ink border-edge text-slate-400'}`}
    >
      {children}
    </button>
  )
}

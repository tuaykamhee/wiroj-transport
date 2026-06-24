'use client'
import { useEffect, useState } from 'react'
import { riders as ridersApi, advances, riderStats } from '@/lib/api'
import type { Rider } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')

export default function RidersPage() {
  const [list, setList] = useState<Rider[]>([])
  const [out, setOut] = useState<Record<string, number>>({})
  const [stats, setStats] = useState<Record<string, { name: string; runs: number; wage: number }>>({})
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [rate, setRate] = useState('')
  const [phone, setPhone] = useState('')

  const reload = async () => {
    setList(await ridersApi.getAll())
    setOut(await advances.outstandingByRider())
    setStats(await riderStats(new Date().toISOString().slice(0, 7) + '-01'))
  }
  useEffect(() => { reload() }, [])

  const addRider = async () => {
    if (!name.trim()) return
    await ridersApi.add({ name: name.trim(), dailyRate: Number(rate) || 0, phone })
    setName(''); setRate(''); setPhone(''); setAdding(false)
    reload()
  }

  const borrow = async (r: Rider) => {
    const v = prompt(`เบิกล่วงหน้า — ${r.name} (บาท)`)
    if (!v) return
    await advances.add({ riderId: r.id, riderName: r.name, kind: 'borrow', amount: Number(v) || 0,
      recordedBy: JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '' })
    reload()
  }
  const deduct = async (r: Rider) => {
    const v = prompt(`หักคืนเงินเบิก — ${r.name} (บาท)`)
    if (!v) return
    await advances.add({ riderId: r.id, riderName: r.name, kind: 'deduct', amount: Number(v) || 0,
      recordedBy: JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '' })
    reload()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black">ลูกน้อง</h1>
        <button onClick={() => setAdding(a => !a)} className="text-brand font-bold text-sm">+ เพิ่มคน</button>
      </div>

      {adding && (
        <div className="card p-4 space-y-3">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="ชื่อลูกน้อง" className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" inputMode="numeric" value={rate} onChange={e => setRate(e.target.value)} placeholder="ค่าจ้าง/วัน" className="input" />
            <input value={phone} onChange={e => setPhone(e.target.value)} placeholder="เบอร์โทร" className="input" />
          </div>
          <button onClick={addRider} className="btn-primary">บันทึก</button>
        </div>
      )}

      {list.length === 0 && <div className="card p-5 text-sm text-slate-500">ยังไม่มีลูกน้อง กด “+ เพิ่มคน”</div>}

      {list.map(r => {
        const debt = out[r.id] || 0
        const st = stats[r.id]
        return (
          <div key={r.id} className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold">{r.name}</div>
                <div className="text-xs text-slate-500">ค่าจ้าง {baht(r.dailyRate)}/วัน</div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">เบิกค้าง</div>
                <div className={`font-black ${debt > 0 ? 'text-amber-400' : 'text-slate-500'}`}>{baht(debt)}</div>
              </div>
            </div>
            {st && (
              <div className="text-[11px] text-slate-500 mt-2">เดือนนี้: {st.runs} เที่ยว · ได้ {baht(st.wage)}</div>
            )}
            <div className="flex gap-2 mt-3">
              <button onClick={() => borrow(r)} className="btn-ghost flex-1 text-sm">เบิก</button>
              <button onClick={() => deduct(r)} className="btn-ghost flex-1 text-sm">หักคืน</button>
            </div>
          </div>
        )
      })}
    </div>
  )
}

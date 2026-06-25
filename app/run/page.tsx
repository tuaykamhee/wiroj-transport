'use client'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { runs, riders as ridersApi, principals as prinApi } from '@/lib/api'
import type { Rider, Principal, Stop, Run } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')
const today = () => new Date().toISOString().slice(0, 10)

export default function RunPage() {
  const router = useRouter()
  const [riderList, setRiderList] = useState<Rider[]>([])
  const [prinList, setPrinList]   = useState<Principal[]>([])

  const [editId, setEditId]       = useState<string | null>(null)
  const [date, setDate]           = useState(today())
  const [principalId, setPrincipalId] = useState('')
  const [vehicle, setVehicle]     = useState('')
  const [fuel, setFuel]           = useState('')
  const [stops, setStops]         = useState<Stop[]>([{ location: '', pieces: 0, weight: 0 }])
  // riderId -> wage (เลือกแล้วถึงจะอยู่ในแมพ, จำกัด 2 คน)
  const [picked, setPicked]       = useState<Record<string, number>>({})
  const [saving, setSaving]       = useState(false)
  const [done, setDone]           = useState(false)

  useEffect(() => {
    ridersApi.getAll().then(rs => setRiderList(rs.filter(r => r.active !== false)))
    prinApi.getAll().then(setPrinList)
    // โหมดแก้ไข: ?id=<runId> → ดึงข้อมูลเที่ยวมาเติมฟอร์ม
    const id = new URLSearchParams(window.location.search).get('id')
    if (id) runs.getAll().then(all => {
      const r = all.find(x => x.id === id)
      if (!r) return
      setEditId(r.id); setDate(r.date); setPrincipalId(r.principalId)
      setVehicle(r.vehicle || ''); setFuel(String(r.fuel || ''))
      setStops(r.stops?.length ? r.stops : [{ location: '', pieces: 0, weight: 0 }])
      const pk: Record<string, number> = {}
      ;(r.riders || []).forEach(rr => { pk[rr.riderId] = rr.wage })
      setPicked(pk)
    })
  }, [])

  const prin = prinList.find(p => p.id === principalId)
  const vehicleFee  = prin?.vehicleFee || 0
  const perStopRate = prin?.perStopRate || 0
  const stopCount   = stops.filter(s => s.location.trim()).length
  const revenue     = vehicleFee + stopCount * perStopRate
  const wageTotal   = Object.values(picked).reduce((a, w) => a + (Number(w) || 0), 0)
  const cost        = wageTotal + (Number(fuel) || 0)
  const profit      = revenue - cost

  const setStop = (i: number, patch: Partial<Stop>) =>
    setStops(s => s.map((x, j) => j === i ? { ...x, ...patch } : x))
  const addStop = () => setStops(s => [...s, { location: '', pieces: 0, weight: 0 }])
  const delStop = (i: number) => setStops(s => s.filter((_, j) => j !== i))

  const toggleRider = (r: Rider) => {
    setPicked(p => {
      const next = { ...p }
      if (r.id in next) { delete next[r.id]; return next }
      if (Object.keys(next).length >= 2) return next   // จำกัด 2 คน/Run
      next[r.id] = r.dailyRate || 0
      return next
    })
  }

  const save = async () => {
    if (!principalId) return alert('เลือกบริษัทแม่ก่อน')
    if (Object.keys(picked).length === 0) return alert('เลือกคนวิ่งอย่างน้อย 1 คน')
    setSaving(true)
    try {
      const me = JSON.parse(sessionStorage.getItem('wj_user') || '{}')
      const payload = {
        date, principalId, principalName: prin!.name,
        vehicle, vehicleFee, perStopRate, fuel: Number(fuel) || 0,
        stops: stops.filter(s => s.location.trim()),
        riders: Object.entries(picked).map(([id, wage]) => ({
          riderId: id,
          riderName: riderList.find(r => r.id === id)?.name || '',
          wage: Number(wage) || 0,
        })),
        recordedBy: me.name || '',
      }
      if (editId) {
        await runs.update(editId, payload)
        router.push('/')          // แก้เสร็จกลับหน้าหลัก
        return
      }
      await runs.add(payload)
      setDone(true)
      setTimeout(() => {
        setStops([{ location: '', pieces: 0, weight: 0 }]); setPicked({})
        setFuel(''); setVehicle(''); setDone(false)
      }, 1200)
    } finally { setSaving(false) }
  }

  // empty state — ยังไม่มี master data
  if (prinList.length === 0 || riderList.length === 0) {
    return (
      <div className="space-y-4">
        <h1 className="text-xl font-black">{editId ? 'แก้ไขเที่ยววิ่ง' : 'กรอกเที่ยววิ่ง'}</h1>
        <div className="card p-5 text-sm text-slate-400 space-y-2">
          <p>ต้องมีข้อมูลตั้งต้นก่อนกรอกเที่ยว:</p>
          {prinList.length === 0 && <p>• ยังไม่มี <b className="text-white">บริษัทแม่</b> (ไปเพิ่มที่หน้า ใบกำกับ → ตั้งค่า)</p>}
          {riderList.length === 0 && <p>• ยังไม่มี <b className="text-white">ลูกน้อง</b> (ไปเพิ่มที่หน้า ลูกน้อง)</p>}
          <p className="text-xs text-slate-600 pt-2">หรือบอก Claude ให้เพิ่มให้ก็ได้</p>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 pb-4">
      <h1 className="text-xl font-black">{editId ? 'แก้ไขเที่ยววิ่ง' : 'กรอกเที่ยววิ่ง'}</h1>

      <div className="card p-4 space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">วันที่</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} className="input" />
          </div>
          <div>
            <label className="label">รถ / โซน</label>
            <input value={vehicle} onChange={e => setVehicle(e.target.value)} placeholder="เช่น รถ 1" className="input" />
          </div>
        </div>
        <div>
          <label className="label">บริษัทแม่</label>
          <select value={principalId} onChange={e => setPrincipalId(e.target.value)} className="input">
            <option value="">— เลือก —</option>
            {prinList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          {prin && (
            <div className="text-[11px] text-slate-500 mt-1">
              ค่ารถ {baht(vehicleFee)}/วัน · จุดละ {baht(perStopRate)}
            </div>
          )}
        </div>
      </div>

      {/* จุดส่ง */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center justify-between">
          <span className="font-bold text-sm">จุดส่ง ({stopCount})</span>
          <button onClick={addStop} className="text-brand text-sm font-bold">+ เพิ่มจุด</button>
        </div>
        {stops.map((s, i) => (
          <div key={i} className="flex gap-2 items-start">
            <input value={s.location} onChange={e => setStop(i, { location: e.target.value })}
                   placeholder={`จุดที่ ${i + 1}`} className="input flex-1" />
            <input type="number" inputMode="numeric" value={s.pieces || ''} onChange={e => setStop(i, { pieces: Number(e.target.value) })}
                   placeholder="ชิ้น" className="input w-16 px-2 text-center" />
            <input type="number" inputMode="decimal" value={s.weight || ''} onChange={e => setStop(i, { weight: Number(e.target.value) })}
                   placeholder="กก." className="input w-16 px-2 text-center" />
            {stops.length > 1 && (
              <button onClick={() => delStop(i)} className="text-slate-600 text-xl px-1 leading-none pt-2">×</button>
            )}
          </div>
        ))}
      </div>

      {/* คนวิ่ง */}
      <div className="card p-4 space-y-2">
        <div className="font-bold text-sm">คนวิ่ง (เลือกได้สูงสุด 2)</div>
        {riderList.map(r => {
          const sel = r.id in picked
          return (
            <div key={r.id} className="flex items-center gap-2">
              <button onClick={() => toggleRider(r)}
                className={`flex-1 text-left px-3 py-2.5 rounded-xl border text-sm transition-colors
                  ${sel ? 'bg-brand/15 border-brand text-white' : 'bg-ink border-edge text-slate-400'}`}>
                {sel ? '✓ ' : ''}{r.name}
              </button>
              {sel && (
                <input type="number" inputMode="numeric" value={picked[r.id]}
                  onChange={e => setPicked(p => ({ ...p, [r.id]: Number(e.target.value) }))}
                  className="input w-24 text-center" placeholder="ค่าจ้าง" />
              )}
            </div>
          )
        })}
      </div>

      <div className="card p-4">
        <label className="label">ค่าน้ำมันเที่ยวนี้</label>
        <input type="number" inputMode="numeric" value={fuel} onChange={e => setFuel(e.target.value)}
               placeholder="0" className="input" />
      </div>

      {/* สรุปสด */}
      <div className="card p-4 space-y-1.5 text-sm">
        <Row label="รายได้" value={baht(revenue)} />
        <Row label="ค่าจ้างรวม" value={'- ' + baht(wageTotal)} />
        <Row label="ค่าน้ำมัน" value={'- ' + baht(Number(fuel) || 0)} />
        <div className="border-t border-edge my-1" />
        <div className="flex justify-between font-black text-base">
          <span>กำไรเที่ยวนี้</span>
          <span className={profit >= 0 ? 'text-brand' : 'text-red-400'}>{baht(profit)}</span>
        </div>
      </div>

      <button onClick={save} disabled={saving || done} className="btn-primary">
        {done ? '✓ บันทึกแล้ว' : saving ? 'กำลังบันทึก...' : editId ? 'บันทึกการแก้ไข' : 'บันทึกเที่ยววิ่ง'}
      </button>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-slate-300">
      <span className="text-slate-500">{label}</span>
      <span>{value}</span>
    </div>
  )
}

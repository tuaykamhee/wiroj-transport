'use client'
import { useEffect, useState } from 'react'
import { riders as ridersApi, riderStats } from '@/lib/api'
import type { Rider } from '@/types'

const baht = (n: number) => '฿' + Math.round(n).toLocaleString('th-TH')
const blank = { name: '', dailyRate: '', phone: '' }

export default function RidersPage() {
  const [list, setList] = useState<Rider[]>([])
  const [stats, setStats] = useState<Record<string, { name: string; runs: number; wage: number }>>({})
  const [editId, setEditId] = useState<string | null>(null)   // id ที่กำลังแก้ ('new' = เพิ่มใหม่)
  const [f, setF] = useState(blank)

  const reload = async () => {
    setList(await ridersApi.getAll())
    setStats(await riderStats(new Date().toISOString().slice(0, 7) + '-01'))
  }
  useEffect(() => { reload() }, [])

  const openNew = () => { setF(blank); setEditId('new') }
  const openEdit = (r: Rider) => { setF({ name: r.name, dailyRate: String(r.dailyRate || ''), phone: r.phone || '' }); setEditId(r.id) }
  const close = () => { setEditId(null); setF(blank) }

  const save = async () => {
    if (!f.name.trim()) return
    const patch = { name: f.name.trim(), dailyRate: Number(f.dailyRate) || 0, phone: f.phone }
    if (editId === 'new') await ridersApi.add(patch)
    else if (editId) await ridersApi.update(editId, patch)
    close(); reload()
  }

  const del = async (r: Rider) => {
    if (!confirm(`ลบลูกน้อง "${r.name}" ?`)) return
    await ridersApi.remove(r.id)
    reload()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black">ลูกน้อง</h1>
        <button onClick={openNew} className="text-brand font-bold text-sm">+ เพิ่มคน</button>
      </div>

      {editId && (
        <div className="card p-4 space-y-3">
          <div className="text-sm font-bold">{editId === 'new' ? 'เพิ่มลูกน้อง' : 'แก้ไขลูกน้อง'}</div>
          <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="ชื่อลูกน้อง" className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" inputMode="numeric" value={f.dailyRate} onChange={e => setF({ ...f, dailyRate: e.target.value })} placeholder="ค่าจ้าง/วัน" className="input" />
            <input inputMode="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} placeholder="เบอร์โทร" className="input" />
          </div>
          <div className="flex gap-2">
            <button onClick={save} className="btn-primary flex-1">บันทึก</button>
            <button onClick={close} className="btn-ghost">ยกเลิก</button>
          </div>
        </div>
      )}

      {list.length === 0 && <div className="card p-5 text-sm text-slate-500">ยังไม่มีลูกน้อง กด “+ เพิ่มคน”</div>}

      {list.map(r => {
        const st = stats[r.id]
        return (
          <div key={r.id} className="card p-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-bold">{r.name}</div>
                <div className="text-xs text-slate-500">ค่าจ้าง {baht(r.dailyRate)}/วัน{r.phone ? ` · ${r.phone}` : ''}</div>
              </div>
              <div className="flex gap-2">
                <button onClick={() => openEdit(r)} className="btn-ghost text-sm px-3">แก้</button>
                <button onClick={() => del(r)} className="text-red-400 text-sm px-2">ลบ</button>
              </div>
            </div>
            {st && (
              <div className="text-[11px] text-slate-500 mt-2">เดือนนี้: {st.runs} เที่ยว · ได้ {baht(st.wage)}</div>
            )}
          </div>
        )
      })}
    </div>
  )
}

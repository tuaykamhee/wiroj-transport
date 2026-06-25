'use client'
import { useEffect, useState } from 'react'
import { principals as prinApi, invoices as invApi, runs as runsApi } from '@/lib/api'
import type { Principal, Invoice, Run } from '@/types'

const baht = (n: number) => '฿' + n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ymNow = () => new Date().toISOString().slice(0, 7)
const blankP = { name: '', taxId: '', address: '', vehicleFee: '', perStopRate: '' }

export default function InvoicePage() {
  const [prinList, setPrinList] = useState<Principal[]>([])
  const [invList, setInvList]   = useState<Invoice[]>([])
  const [allRuns, setAllRuns]   = useState<Run[]>([])

  const [principalId, setPrincipalId] = useState('')
  const [period, setPeriod] = useState(ymNow())
  const [issuing, setIssuing] = useState(false)

  const [editP, setEditP] = useState<string | null>(null)  // 'new' | id
  const [f, setF] = useState(blankP)

  const reload = async () => {
    setPrinList(await prinApi.getAll())
    setInvList(await invApi.getAll())
    setAllRuns(await runsApi.getAll())
  }
  useEffect(() => { reload() }, [])

  const monthRuns = allRuns.filter(r => r.principalId === principalId && (r.date || '').slice(0, 7) === period)
  const service = monthRuns.reduce((a, r) => a + (r.revenue || 0), 0)
  const vat = service * 0.07, wht = service * 0.01, net = service + vat - wht

  const openNewP = () => { setF(blankP); setEditP('new') }
  const openEditP = (p: Principal) => { setF({ name: p.name, taxId: p.taxId, address: p.address, vehicleFee: String(p.vehicleFee || ''), perStopRate: String(p.perStopRate || '') }); setEditP(p.id) }
  const closeP = () => { setEditP(null); setF(blankP) }

  const saveP = async () => {
    if (!f.name.trim()) return
    const patch = { name: f.name.trim(), taxId: f.taxId, address: f.address, vehicleFee: Number(f.vehicleFee) || 0, perStopRate: Number(f.perStopRate) || 0 }
    if (editP === 'new') await prinApi.add(patch)
    else if (editP) await prinApi.update(editP, patch)
    closeP(); reload()
  }
  const delP = async (p: Principal) => {
    if (!confirm(`ลบบริษัทแม่ "${p.name}" ?`)) return
    await prinApi.remove(p.id); reload()
  }

  const issue = async () => {
    if (!principalId) return alert('เลือกบริษัทแม่')
    if (monthRuns.length === 0) return alert('เดือนนี้ยังไม่มีเที่ยววิ่งของบริษัทแม่นี้')
    setIssuing(true)
    try {
      await invApi.issue(principalId, period, JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '')
      reload(); alert('ออกใบกำกับภาษีแล้ว')
    } catch (e) { alert('ผิดพลาด: ' + e) }
    finally { setIssuing(false) }
  }
  const delInv = async (iv: Invoice) => {
    if (!confirm(`ลบใบกำกับ ${iv.number} ?`)) return
    await invApi.remove(iv.number); reload()
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black">ใบกำกับภาษี</h1>
        <button onClick={openNewP} className="text-brand font-bold text-sm">+ บริษัทแม่</button>
      </div>

      {editP && (
        <div className="card p-4 space-y-3">
          <div className="text-sm font-bold">{editP === 'new' ? 'เพิ่มบริษัทแม่' : 'แก้ไขบริษัทแม่'}</div>
          <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="ชื่อบริษัท" className="input" />
          <input value={f.taxId} onChange={e => setF({ ...f, taxId: e.target.value })} placeholder="เลขผู้เสียภาษี 13 หลัก" className="input" />
          <input value={f.address} onChange={e => setF({ ...f, address: e.target.value })} placeholder="ที่อยู่ (ขึ้นใบกำกับ)" className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={f.vehicleFee} onChange={e => setF({ ...f, vehicleFee: e.target.value })} placeholder="ค่ารถ/วัน" className="input" />
            <input type="number" value={f.perStopRate} onChange={e => setF({ ...f, perStopRate: e.target.value })} placeholder="เรต/จุด" className="input" />
          </div>
          <div className="flex gap-2">
            <button onClick={saveP} className="btn-primary flex-1">บันทึก</button>
            <button onClick={closeP} className="btn-ghost">ยกเลิก</button>
          </div>
        </div>
      )}

      {/* รายชื่อบริษัทแม่ */}
      {prinList.length > 0 && (
        <div className="space-y-2">
          {prinList.map(p => (
            <div key={p.id} className="card p-3 flex items-center justify-between">
              <div className="min-w-0">
                <div className="font-bold truncate">{p.name}</div>
                <div className="text-[11px] text-slate-500">เลขภาษี {p.taxId || '—'} · ค่ารถ {p.vehicleFee}/จุด {p.perStopRate}</div>
              </div>
              <div className="flex gap-1 shrink-0">
                <button onClick={() => openEditP(p)} className="btn-ghost text-xs px-2">แก้</button>
                <button onClick={() => delP(p)} className="text-red-400 text-xs px-2">ลบ</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ออกใบใหม่ */}
      <div className="card p-4 space-y-3">
        <div className="font-bold text-sm">ออกใบกำกับรายเดือน</div>
        <select value={principalId} onChange={e => setPrincipalId(e.target.value)} className="input">
          <option value="">— เลือกบริษัทแม่ —</option>
          {prinList.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <input type="month" value={period} onChange={e => setPeriod(e.target.value)} className="input" />
        {principalId && (
          <div className="space-y-1 text-sm pt-1">
            <Row l={`ค่าบริการ (${monthRuns.length} เที่ยว)`} v={baht(service)} />
            <Row l="VAT 7%" v={'+ ' + baht(vat)} />
            <Row l="หัก ณ ที่จ่าย 1%" v={'- ' + baht(wht)} />
            <div className="border-t border-edge my-1" />
            <div className="flex justify-between font-black text-base">
              <span>รับสุทธิ</span><span className="text-brand">{baht(net)}</span>
            </div>
          </div>
        )}
        <button onClick={issue} disabled={issuing} className="btn-primary">
          {issuing ? 'กำลังออก...' : 'ออกใบกำกับภาษี'}
        </button>
      </div>

      {invList.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-bold text-slate-400">ใบที่ออกแล้ว</div>
          {invList.map(iv => (
            <div key={iv.number} className="card p-4 flex items-center justify-between">
              <div>
                <div className="font-bold">{iv.number || '(รอเลข)'}</div>
                <div className="text-xs text-slate-500">{iv.principalName} · {iv.period}</div>
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="font-black text-brand">{baht(iv.net)}</div>
                  <div className="text-[11px] text-slate-500">{iv.runCount} เที่ยว</div>
                </div>
                <button onClick={() => delInv(iv)} className="text-red-400 text-xs">ลบ</button>
              </div>
            </div>
          ))}
        </div>
      )}
      <p className="text-[11px] text-slate-600">* การออกไฟล์ PDF จริง (เลขผู้เสียภาษี/ที่อยู่/ปริ้นต์) อยู่ใน Phase 3</p>
    </div>
  )
}

function Row({ l, v }: { l: string; v: string }) {
  return <div className="flex justify-between text-slate-300"><span className="text-slate-500">{l}</span><span>{v}</span></div>
}

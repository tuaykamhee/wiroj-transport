'use client'
import { useEffect, useState } from 'react'
import { principals as prinApi, invoices as invApi, runs as runsApi } from '@/lib/api'
import type { Principal, Invoice, Run } from '@/types'

const baht = (n: number) => '฿' + n.toLocaleString('th-TH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const ymNow = () => new Date().toISOString().slice(0, 7)

export default function InvoicePage() {
  const [prinList, setPrinList] = useState<Principal[]>([])
  const [invList, setInvList]   = useState<Invoice[]>([])
  const [allRuns, setAllRuns]   = useState<Run[]>([])

  const [principalId, setPrincipalId] = useState('')
  const [period, setPeriod] = useState(ymNow())
  const [issuing, setIssuing] = useState(false)

  // quick add principal
  const [adding, setAdding] = useState(false)
  const [f, setF] = useState({ name: '', taxId: '', address: '', vehicleFee: '', perStopRate: '' })

  const reload = async () => {
    setPrinList(await prinApi.getAll())
    setInvList(await invApi.getAll())
    setAllRuns(await runsApi.getAll())
  }
  useEffect(() => { reload() }, [])

  const monthRuns = allRuns.filter(r => r.principalId === principalId && (r.date || '').slice(0, 7) === period)
  const service = monthRuns.reduce((a, r) => a + (r.revenue || 0), 0)
  const vat = service * 0.07, wht = service * 0.01, net = service + vat - wht

  const addPrincipal = async () => {
    if (!f.name.trim()) return
    await prinApi.add({ name: f.name.trim(), taxId: f.taxId, address: f.address,
      vehicleFee: Number(f.vehicleFee) || 0, perStopRate: Number(f.perStopRate) || 0 })
    setF({ name: '', taxId: '', address: '', vehicleFee: '', perStopRate: '' })
    setAdding(false); reload()
  }

  const issue = async () => {
    if (!principalId) return alert('เลือกบริษัทแม่')
    if (monthRuns.length === 0) return alert('เดือนนี้ยังไม่มีเที่ยววิ่งของบริษัทแม่นี้')
    setIssuing(true)
    try {
      await invApi.issue(principalId, period,
        JSON.parse(sessionStorage.getItem('wj_user') || '{}').name || '')
      reload()
      alert('ออกใบกำกับภาษีแล้ว')
    } catch (e) { alert('ผิดพลาด: ' + e) }
    finally { setIssuing(false) }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-black">ใบกำกับภาษี</h1>
        <button onClick={() => setAdding(a => !a)} className="text-brand font-bold text-sm">+ บริษัทแม่</button>
      </div>

      {adding && (
        <div className="card p-4 space-y-3">
          <div className="text-sm font-bold">เพิ่มบริษัทแม่</div>
          <input value={f.name} onChange={e => setF({ ...f, name: e.target.value })} placeholder="ชื่อบริษัท" className="input" />
          <input value={f.taxId} onChange={e => setF({ ...f, taxId: e.target.value })} placeholder="เลขผู้เสียภาษี 13 หลัก" className="input" />
          <input value={f.address} onChange={e => setF({ ...f, address: e.target.value })} placeholder="ที่อยู่ (ขึ้นใบกำกับ)" className="input" />
          <div className="grid grid-cols-2 gap-3">
            <input type="number" value={f.vehicleFee} onChange={e => setF({ ...f, vehicleFee: e.target.value })} placeholder="ค่ารถ/วัน" className="input" />
            <input type="number" value={f.perStopRate} onChange={e => setF({ ...f, perStopRate: e.target.value })} placeholder="เรต/จุด" className="input" />
          </div>
          <button onClick={addPrincipal} className="btn-primary">บันทึกบริษัทแม่</button>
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

      {/* รายการที่ออกแล้ว */}
      {invList.length > 0 && (
        <div className="space-y-2">
          <div className="text-sm font-bold text-slate-400">ใบที่ออกแล้ว</div>
          {invList.map(iv => (
            <div key={iv.rowIndex} className="card p-4 flex items-center justify-between">
              <div>
                <div className="font-bold">{iv.number || '(รอเลข)'}</div>
                <div className="text-xs text-slate-500">{iv.principalName} · {iv.period}</div>
              </div>
              <div className="text-right">
                <div className="font-black text-brand">{baht(iv.net)}</div>
                <div className="text-[11px] text-slate-500">{iv.runCount} เที่ยว</div>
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

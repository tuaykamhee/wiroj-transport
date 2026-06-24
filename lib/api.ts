// วิโรจ ขนส่ง — Unified API
// ทุก write: เซฟ local (localStorage) + sync ขึ้น Google Sheets (queue ถ้า offline)
import { store, syncOrQueue } from './store'
import type {
  Rider, Principal, Run, RunRider, Stop, Advance, AdvanceKind,
  Invoice, DashboardSummary,
} from '@/types'

// ── DEFAULT USERS (ล็อกอิน PIN=1234) ──────────────────────────
// pinHash = sha256('1234')
const PIN_1234 = '03ac674216f3e15c761ee1a5e255f067953623c8b388b4459e13f978d7c846f4'
const DEFAULT_USERS = [
  { id: 'ball', name: 'BALL', pinHash: PIN_1234 },
  { id: '1000', name: '1000', pinHash: PIN_1234 },
  { id: 'bbtk', name: 'BBTK', pinHash: PIN_1234 },
]

function sync(body: object) {
  syncOrQueue(body).catch(e => console.warn('[Sheets sync failed]', e))
}
const today = () => new Date().toISOString().slice(0, 10)
const ym    = (d: string) => (d || '').slice(0, 7)

// ── RIDERS ────────────────────────────────────────────────────
export const riders = {
  getAll: () => store.get<Rider>('riders'),

  add: async (r: Partial<Rider>) => {
    const all = await store.get<Rider>('riders')
    const item: Rider = {
      rowIndex: Date.now(), id: `R${Date.now()}`,
      name: '', dailyRate: 0, phone: '', active: true, createdAt: today(),
      ...r,
    }
    all.push(item)
    await store.set('riders', all)
    sync({ action: 'addRider', ...item })
    return item
  },

  update: async (rowIndex: number, patch: Partial<Rider>) => {
    const all = await store.get<Rider>('riders')
    const i = all.findIndex(x => x.rowIndex === rowIndex)
    if (i >= 0) {
      all[i] = { ...all[i], ...patch }
      await store.set('riders', all)
      sync({ action: 'updateRider', rowIndex, ...patch })
    }
  },
}

// ── PRINCIPALS (บริษัทแม่) ─────────────────────────────────────
export const principals = {
  getAll: () => store.get<Principal>('principals'),

  add: async (p: Partial<Principal>) => {
    const all = await store.get<Principal>('principals')
    const item: Principal = {
      rowIndex: Date.now(), id: `P${Date.now()}`,
      name: '', taxId: '', address: '', vehicleFee: 0, perStopRate: 0, active: true,
      ...p,
    }
    all.push(item)
    await store.set('principals', all)
    sync({ action: 'addPrincipal', ...item })
    return item
  },

  update: async (rowIndex: number, patch: Partial<Principal>) => {
    const all = await store.get<Principal>('principals')
    const i = all.findIndex(x => x.rowIndex === rowIndex)
    if (i >= 0) {
      all[i] = { ...all[i], ...patch }
      await store.set('principals', all)
      sync({ action: 'updatePrincipal', rowIndex, ...patch })
    }
  },
}

// ── RUNS (เที่ยววิ่ง) ──────────────────────────────────────────
function computeRun(r: Run): Run {
  r.stopCount = r.stops.length
  r.revenue   = (r.vehicleFee || 0) + r.stopCount * (r.perStopRate || 0)
  r.wageTotal = r.riders.reduce((a, x) => a + (Number(x.wage) || 0), 0)
  r.cost      = r.wageTotal + (Number(r.fuel) || 0)
  r.profit    = r.revenue - r.cost
  return r
}

export const runs = {
  getAll: () => store.get<Run>('runs'),

  add: async (input: Partial<Run> & { stops: Stop[]; riders: RunRider[] }) => {
    const all = await store.get<Run>('runs')
    let item: Run = {
      rowIndex: Date.now(), id: `RUN${Date.now()}`, date: today(),
      principalId: '', principalName: '', vehicle: '',
      vehicleFee: 0, perStopRate: 0, fuel: 0,
      stopCount: 0, revenue: 0, wageTotal: 0, cost: 0, profit: 0, recordedBy: '',
      ...input,
    }
    item = computeRun(item)
    all.unshift(item)
    await store.set('runs', all)
    // ส่งขึ้นชีต: stops/riders เป็น JSON string (เก็บใน cell เดียว ฝั่ง Code.gs แตกเอง)
    sync({ action: 'addRun', ...item, stops: JSON.stringify(item.stops), riders: JSON.stringify(item.riders) })
    return item
  },

  remove: async (rowIndex: number, id?: string) => {
    const all = await store.get<Run>('runs')
    await store.set('runs', all.filter(x => x.rowIndex !== rowIndex))
    sync({ action: 'deleteRun', rowIndex, id: id || '' })
  },
}

// ── ADVANCES (เบิกล่วงหน้า) ────────────────────────────────────
export const advances = {
  getAll: () => store.get<Advance>('advances'),

  add: async (a: Partial<Advance> & { riderId: string; kind: AdvanceKind; amount: number }) => {
    const all = await store.get<Advance>('advances')
    const item: Advance = {
      rowIndex: Date.now(), id: `A${Date.now()}`, date: today(),
      riderName: '', note: '', recordedBy: '',
      ...a,
    }
    all.unshift(item)
    await store.set('advances', all)
    sync({ action: 'addAdvance', ...item })
    return item
  },

  // ยอดค้างต่อ rider = Σ(เบิก) − Σ(หัก)
  outstandingByRider: async (): Promise<Record<string, number>> => {
    const all = await store.get<Advance>('advances')
    const m: Record<string, number> = {}
    all.forEach(a => {
      const d = a.kind === 'borrow' ? a.amount : -a.amount
      m[a.riderId] = (m[a.riderId] || 0) + d
    })
    return m
  },
}

// ── INVOICES (ใบกำกับภาษี) ─────────────────────────────────────
const VAT_RATE = 0.07
const WHT_RATE = 0.01

export const invoices = {
  getAll: () => store.get<Invoice>('invoices'),

  // รวบ Run ทั้งเดือนของบริษัทแม่ → คำนวณ VAT/WHT/สุทธิ → ออกเลขฝั่งชีต
  issue: async (principalId: string, period: string, recordedBy: string) => {
    const [allRuns, allPrin] = await Promise.all([
      store.get<Run>('runs'), store.get<Principal>('principals'),
    ])
    const p = allPrin.find(x => x.id === principalId)
    if (!p) throw new Error('ไม่พบบริษัทแม่')
    const monthRuns = allRuns.filter(r => r.principalId === principalId && ym(r.date) === period)
    const service = monthRuns.reduce((a, r) => a + (r.revenue || 0), 0)
    const vat = Math.round(service * VAT_RATE * 100) / 100
    const wht = Math.round(service * WHT_RATE * 100) / 100
    const net = service + vat - wht

    const draft: Invoice = {
      rowIndex: Date.now(), number: '', date: today(), period,
      principalId: p.id, principalName: p.name,
      principalTaxId: p.taxId, principalAddress: p.address,
      runCount: monthRuns.length, service, vat, wht, net, recordedBy,
    }
    // เลขรันนิ่งต้องออกฝั่ง Code.gs (กันชนกันหลายเครื่อง) — รอ response เอาเลขกลับมา
    const res = await store.syncToSheets({ action: 'issueInvoice', ...draft })
    if (res.ok && res.data?.number) draft.number = res.data.number
    const all = await store.get<Invoice>('invoices')
    all.unshift(draft)
    await store.set('invoices', all)
    return draft
  },
}

// ── USERS ─────────────────────────────────────────────────────
export const users = {
  getAll: async () => {
    let all = await store.get<typeof DEFAULT_USERS[0]>('users')
    if (all.length === 0) { await store.set('users', DEFAULT_USERS); return DEFAULT_USERS }
    return all
  },
  verify: async (id: string, pinHash: string) => {
    const all = await users.getAll()
    const q = id.toLowerCase()
    return all.find(u =>
      (u.id.toLowerCase() === q || u.name.toLowerCase() === q) && u.pinHash === pinHash
    ) || null
  },
}

// ── DASHBOARD SUMMARY (คำนวณในเครื่อง) ─────────────────────────
export const getSummary = async (): Promise<DashboardSummary> => {
  const [allRuns, allAdv] = await Promise.all([
    store.get<Run>('runs'), store.get<Advance>('advances'),
  ])
  const now   = new Date()
  const thisM = now.toISOString().slice(0, 7)
  const prevM = new Date(now.getFullYear(), now.getMonth() - 1, 1).toISOString().slice(0, 7)
  const td    = today()
  const weekAgo = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10)

  const monthRuns = allRuns.filter(r => ym(r.date) === thisM)
  const prevRuns  = allRuns.filter(r => ym(r.date) === prevM)
  const todayRuns = allRuns.filter(r => r.date === td)

  const monthRevenue = monthRuns.reduce((a, r) => a + (r.revenue || 0), 0)
  const monthCost    = monthRuns.reduce((a, r) => a + (r.cost || 0), 0)

  const advanceOutstanding = allAdv.reduce((a, x) =>
    a + (x.kind === 'borrow' ? x.amount : -x.amount), 0)

  return {
    monthRevenue, monthCost,
    monthProfit:     monthRevenue - monthCost,
    prevMonthProfit: prevRuns.reduce((a, r) => a + (r.profit || 0), 0),
    wageToday: todayRuns.reduce((a, r) => a + (r.wageTotal || 0), 0),
    wageWeek:  allRuns.filter(r => r.date >= weekAgo).reduce((a, r) => a + (r.wageTotal || 0), 0),
    advanceOutstanding,
    runsToday:  todayRuns.length,
    stopsToday: todayRuns.reduce((a, r) => a + (r.stopCount || 0), 0),
  }
}

// รายงานรายคน: rider แต่ละคนวิ่งกี่ Run / ได้ค่าจ้างรวมเท่าไหร่ (ช่วงเวลาที่กำหนด)
export const riderStats = async (fromDate?: string) => {
  const [allRuns, allRiders] = await Promise.all([
    store.get<Run>('runs'), store.get<Rider>('riders'),
  ])
  const m: Record<string, { name: string; runs: number; wage: number }> = {}
  allRiders.forEach(r => { m[r.id] = { name: r.name, runs: 0, wage: 0 } })
  allRuns
    .filter(r => !fromDate || r.date >= fromDate)
    .forEach(run => run.riders.forEach(rr => {
      if (!m[rr.riderId]) m[rr.riderId] = { name: rr.riderName, runs: 0, wage: 0 }
      m[rr.riderId].runs += 1
      m[rr.riderId].wage += Number(rr.wage) || 0
    }))
  return m
}

export const loadFromSheets = () => store.loadFromSheets()

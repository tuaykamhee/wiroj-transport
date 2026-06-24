// วิโรจ ขนส่ง — Data Store (web PWA)
// localStorage cache + Google Sheets sync ผ่าน Apps Script
// ลอกสถาปัตยกรรม sync queue มาจาก KEEMAOUTO

// ⬇️⬇️⬇️ แก้ URL ตรงนี้หลัง deploy Code.gs (clasp + create-deployment คง URL เดิม) ⬇️⬇️⬇️
export const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwjD04Tjn1wcz1cxicFQwwWt0ldO1Ej2mOTZ3S6S3ZrQX8YPaNdimSnkudk4ZsmyQX0gA/exec'

let lastLocalWrite = 0
export const recentLocalWrite = () => Date.now() - lastLocalWrite < 6000

// ── LOCAL READ/WRITE (localStorage) ───────────────────────────
export const store = {
  async get<T>(key: string): Promise<T[]> {
    try { return JSON.parse(localStorage.getItem(`wj_${key}`) || '[]') }
    catch { return [] }
  },

  async set<T>(key: string, data: T[]): Promise<void> {
    lastLocalWrite = Date.now()
    localStorage.setItem(`wj_${key}`, JSON.stringify(data))
  },

  // ── SHEETS: โหลดข้อมูลทั้งหมดตอนเปิดแอพ ──────────────────────
  async loadFromSheets(): Promise<{ ok: boolean; message: string }> {
    try {
      const res  = await fetch(`${SCRIPT_URL}?action=getAll`)
      const data = await res.json()
      if (!data || data.error) return { ok: false, message: data?.error || 'Failed' }

      if (data.runs)       await store.set('runs',       data.runs)
      if (data.riders)     await store.set('riders',     data.riders)
      if (data.principals) await store.set('principals', data.principals)
      if (data.advances)   await store.set('advances',   data.advances)
      if (data.invoices)   await store.set('invoices',   data.invoices)

      return { ok: true, message: `โหลดสำเร็จ: ${data.runs?.length || 0} Run` }
    } catch (e) {
      return { ok: false, message: String(e) }
    }
  },

  // ── SHEETS: เขียน 1 operation ────────────────────────────────
  async syncToSheets(body: object): Promise<{ ok: boolean; data?: any }> {
    try {
      const res = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },   // กัน CORS preflight
        body: JSON.stringify(body),
      })
      const data = await res.json()
      return { ok: data.ok !== false, data }
    } catch { return { ok: false } }
  },
}

// ── Offline retry queue (เหมือน KEEMAOUTO) ────────────────────
const QUEUE_KEY = 'syncQueue'
const MAX_QUEUE = 500
const MAX_TRIES = 50
type QueuedOp = { body: object; ts: number; tries: number }

export async function syncOrQueue(body: object): Promise<boolean> {
  const res = await store.syncToSheets(body)
  if (!res.ok) {
    const q = await store.get<QueuedOp>(QUEUE_KEY)
    q.push({ body, ts: Date.now(), tries: 0 })
    await store.set(QUEUE_KEY, q.slice(-MAX_QUEUE))
  }
  return res.ok
}

export async function flushSyncQueue(): Promise<number> {
  const q = await store.get<QueuedOp>(QUEUE_KEY)
  if (!q.length) return 0
  const remaining: QueuedOp[] = []
  for (const item of q) {
    const res = await store.syncToSheets(item.body)
    if (!res.ok) {
      item.tries = (item.tries || 0) + 1
      if (item.tries < MAX_TRIES) remaining.push(item)
    }
  }
  await store.set(QUEUE_KEY, remaining)
  return q.length - remaining.length
}

export async function pendingSyncCount(): Promise<number> {
  return (await store.get(QUEUE_KEY)).length
}

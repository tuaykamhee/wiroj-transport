// วิโรจ ขนส่ง — Domain types
// ดู CONTEXT.md สำหรับนิยามศัพท์

export interface Rider {
  rowIndex: number
  id: string
  name: string
  dailyRate: number      // เรตรายวันประจำตัว (ดึงมาเป็นค่าตั้งต้นตอนกรอก Run)
  phone: string
  active: boolean
  createdAt: string
}

export interface Principal {
  rowIndex: number
  id: string
  name: string           // ชื่อบริษัทแม่
  taxId: string          // เลขผู้เสียภาษี
  address: string        // ที่อยู่ (ขึ้นใบกำกับ)
  vehicleFee: number     // ค่ารถประจำ/วัน
  perStopRate: number    // เรตต่อจุดส่ง
  active: boolean
}

// จุดส่งของ 1 Run
export interface Stop {
  location: string       // ปลายทาง
  pieces: number         // จำนวนชิ้น (ข้อมูล ไม่เป็นเงิน)
  weight: number         // น้ำหนัก kg (ข้อมูล ไม่เป็นเงิน)
}

// คนวิ่ง 1 คนใน 1 Run + ค่าจ้างวันนั้น
export interface RunRider {
  riderId: string
  riderName: string
  wage: number           // ค่าจ้างวันนั้น (default = rider.dailyRate, แก้ได้)
}

// เที่ยววิ่ง — หน่วยอะตอม
export interface Run {
  rowIndex: number
  id: string
  date: string
  principalId: string
  principalName: string
  vehicle: string        // รถ/โซน
  vehicleFee: number     // ค่ารถประจำวันนั้น (snapshot จาก principal)
  perStopRate: number    // เรตต่อจุดวันนั้น (snapshot)
  fuel: number           // ค่าน้ำมันเที่ยวนี้
  stops: Stop[]
  riders: RunRider[]
  // ── คำนวณ ──
  stopCount: number
  revenue: number        // vehicleFee + stopCount*perStopRate
  wageTotal: number      // Σ riders.wage
  cost: number           // wageTotal + fuel
  profit: number         // revenue - cost
  recordedBy: string
}

// เบิกล่วงหน้า — บัญชีเดินสะพัดต่อ rider
export type AdvanceKind = 'borrow' | 'deduct'   // เบิก(+หนี้) / หัก(−หนี้)
export interface Advance {
  rowIndex: number
  id: string
  date: string
  riderId: string
  riderName: string
  kind: AdvanceKind
  amount: number
  note: string
  recordedBy: string
}

// ใบกำกับภาษี — รายเดือนต่อบริษัทแม่
export interface Invoice {
  rowIndex: number
  number: string         // เลขรันนิ่ง (ออกฝั่ง Code.gs)
  date: string           // วันที่ออก
  period: string         // เดือนที่เรียกเก็บ YYYY-MM
  principalId: string
  principalName: string
  principalTaxId: string
  principalAddress: string
  runCount: number
  service: number        // ค่าบริการ (Σ revenue ของเดือน)
  vat: number            // VAT 7%
  wht: number            // หัก ณ ที่จ่าย 1%
  net: number            // รับสุทธิ = service + vat - wht
  recordedBy: string
}

export interface DashboardSummary {
  monthProfit: number
  monthRevenue: number
  monthCost: number
  prevMonthProfit: number
  wageToday: number
  wageWeek: number
  advanceOutstanding: number   // เบิกค้างรวมทั้งทีม
  runsToday: number
  stopsToday: number
}

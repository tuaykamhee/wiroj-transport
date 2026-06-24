# วิโรจ ขนส่ง — CLAUDE.md

## Stack
PWA = Next.js 14 (static export, mobile-first) + Google Sheets + Apps Script (standalone Code.gs)
ดู [ADR-0001](../docs/adr/0001-pwa-over-native.md) · ศัพท์ธุรกิจดู [CONTEXT.md](../CONTEXT.md)
Theme: **เขียว-ดำ** (brand `#22c55e` บนพื้น `#070d0a`)

## วิธีเปิด dev
`npm run dev` → http://localhost:3000 (ทำงานกับ localStorage ได้แม้ backend ยังไม่พร้อม)

## Data
- Sheet ID: `13_uZwhNvLxKiBSU13kiAJ_evurBfRX40JdYS4WSINWM` (7 แท็บ: Runs/Stops*/RunRiders*/Riders/Principals/Advances/Invoices/Users)
  *Stops/RunRiders เก็บเป็น JSON string ใน Runs ไม่ได้เป็นแท็บแยกในเฟสนี้
- SCRIPT_URL อยู่ใน `lib/store.ts` · local cache = localStorage key `wj_*`
- Backend redeploy + scriptId/deploymentId: memory `wiroj-redeploy-flow`

## Users (PIN ทุกคน = 1234)
ball, 1000, bbtk — login พิมพ์ชื่อเองได้ (case insensitive) · rider ไม่ใช่ user (เป็นข้อมูล)

## โมเดลธุรกิจ (ย่อ)
- รายได้/Run = `vehicleFee(รายวัน) + stopCount × perStopRate` (ของบริษัทแม่นั้น)
- ต้นทุน/Run = `Σ rider.wage + fuel` · กำไร = รายได้ − ต้นทุน
- ไม่มี COD · ไม่มีค่าใช้จ่ายจิปาถะ · ชิ้น/น้ำหนัก = ข้อมูล ไม่เป็นเงิน
- ใบกำกับรายเดือน: ค่าบริการ +VAT7% −WHT1% = รับสุทธิ · เลขรันนิ่งออกฝั่ง Code.gs

## กฎสำคัญ — ห้ามละเมิด (ลอกจาก KEEMAOUTO)
**ห้าม define component ใน function body** (input เสีย focus ทุก keystroke) — define ที่ module level
**input ฟอนต์ ≥16px** กัน iOS zoom (ตั้งใน .input แล้ว)

## Features ที่ทำแล้ว
- ✅ ล็อกอิน PIN · Dashboard 4 การ์ด · กรอก Run (จุด+คนวิ่ง+น้ำมัน+สรุปกำไรสด)
- ✅ ลูกน้อง (เพิ่ม/เบิก/หักคืน/รายงานรายคน) · sync queue ออฟไลน์
- 🟡 ใบกำกับ (คำนวณ+ออกเลขแล้ว — ยังไม่ออกไฟล์ PDF จริง = Phase 3)

## PWA Auto-update (เด้งให้กดอัพเดทในมือถือ ไม่ต้องลงใหม่)
- `public/sw.js` (network-first) + `components/UpdateManager.tsx` (mount ใน layout)
- กลไก: `next.config.js` ฝัง `NEXT_PUBLIC_BUILD_ID=Date.now()` ตอน build → ลงทะเบียน `/sw.js?v=<id>`
  → **`npm run build` ใหม่ทุกครั้ง = build id เปลี่ยน = SW ใหม่** → มือถือเด้งแถบ "มีเวอร์ชันใหม่ · อัพเดท"
  → กด → postMessage SKIP_WAITING → controllerchange → reload เอาของใหม่
- **deploy = แค่ `npm run build` แล้วโฮสต์ `out/` ทับ** (ไม่ต้องแตะ Code.gs ถ้าไม่ได้แก้ backend)
- ⚠️ SW ทำงานเฉพาะ **https หรือ localhost** — เทสต์บนมือถือจริงผ่าน http://ip:3000 จะไม่ลงทะเบียน (ต้องโฮสต์ https)

## Pending
- Phase 3: ออก PDF ใบกำกับภาษีจริง (ฟอนต์ไทย, เลขผู้เสียภาษี/ที่อยู่, ปริ้นต์)
- icons PWA (manifest icons ว่างอยู่) → ติดตั้งเป็นไอคอนหน้าจอ Android
- โฮสต์ out/ บน https (เช่น Vercel/Netlify/GitHub Pages) เพื่อให้ PWA+auto-update ทำงานบนมือถือจริง
- (เฟส 2) ให้ rider กรอกยอดเอง

## ⚠️ Skills ต้อง sync กับโค้ด
แก้ `lib/store.ts`(SCRIPT_URL) / `gas/Code.gs`(action,SCHEMA) / `lib/api.ts`(computeRun) / `types`
→ เปิด `.claude/skills/wiroj-add-data/SKILL.md` (§9) อัปเดตให้ตรงทุกครั้ง

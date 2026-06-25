# วิโรจ ขนส่ง — CLAUDE.md

## Stack
PWA = Next.js 14 (static export, mobile-first) + Google Sheets + Apps Script (standalone Code.gs)
ดู [ADR-0001](../docs/adr/0001-pwa-over-native.md) · ศัพท์ธุรกิจดู [CONTEXT.md](../CONTEXT.md)
Theme: **เขียว-ดำ** (brand `#22c55e` บนพื้น `#070d0a`)

## วิธีเปิด dev
`npm run dev` → http://localhost:3000 (ทำงานกับ localStorage ได้แม้ backend ยังไม่พร้อม)

## Live (production)
- **URL: https://tuaykamhee.github.io/wiroj-transport/** (https, ติดตั้งบน Android ได้)
- โฮสต์: GitHub Pages repo `tuaykamhee/wiroj-transport`, source = GitHub Actions
- **Deploy = `git push origin main`** → workflow `.github/workflows/deploy.yml` build (GHPAGES=1) + deploy อัตโนมัติ
  → build id ใหม่ทุก push → มือถือเด้ง "มีเวอร์ชันใหม่ · อัพเดท"
- basePath `/wiroj-transport` ตั้งใน next.config.js เมื่อ env `GHPAGES=1` เท่านั้น (dev อยู่ root)

## Data
- Sheet ID: `13_uZwhNvLxKiBSU13kiAJ_evurBfRX40JdYS4WSINWM` (แท็บ: Runs/Riders/Principals/Invoices/Users)
  Stops/Riders ของ Run เก็บเป็น JSON string ใน Runs · **ไม่มี Advances แล้ว (เลิกเบิกล่วงหน้า 2026-06-25)**
- ⚠️ คอลัมน์ phone/taxId/date/period บังคับ text ใน Code.gs (TEXT_COLS) กัน Sheets ตัดเลข 0 นำ — เขียนด้วย setValues ไม่ใช่ appendRow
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
- ✅ ล็อกอิน PIN (จำชื่อผู้ใช้) · Dashboard (กำไรเดือน + 3 การ์ด + ตารางเที่ยวล่าสุด)
- ✅ Run: เพิ่ม/แก้ไข(?id=)/ลบ — แตะแถวในตารางหน้าหลักเพื่อแก้, กด × เพื่อลบ
- ✅ ลูกน้อง + บริษัทแม่ + ใบกำกับ: เพิ่ม/แก้ไข/ลบ (ลบในแอพ = ลบใน Sheet)
- ✅ sync queue ออฟไลน์ · PWA auto-update
- 🟡 ใบกำกับ (คำนวณ+ออกเลขแล้ว — ยังไม่ออกไฟล์ PDF จริง = Phase 3)
- ❌ ไม่มีเบิกล่วงหน้า (เอาออกแล้ว)

## PWA Auto-update (เด้งให้กดอัพเดทในมือถือ ไม่ต้องลงใหม่)
- `public/sw.js` (network-first) + `components/UpdateManager.tsx` (mount ใน layout)
- กลไก: `next.config.js` ฝัง `NEXT_PUBLIC_BUILD_ID=Date.now()` ตอน build → ลงทะเบียน `/sw.js?v=<id>`
  → **`npm run build` ใหม่ทุกครั้ง = build id เปลี่ยน = SW ใหม่** → มือถือเด้งแถบ "มีเวอร์ชันใหม่ · อัพเดท"
  → กด → postMessage SKIP_WAITING → controllerchange → reload เอาของใหม่
- **deploy = `git push origin main`** (Actions build+deploy ให้เอง, ไม่ต้องแตะ Code.gs ถ้าไม่ได้แก้ backend)
- ⚠️ SW ทำงานเฉพาะ **https หรือ localhost** — ตอนนี้ใช้ได้จริงผ่าน URL GitHub Pages (https) แล้ว

## Pending
- Phase 3: ออก PDF ใบกำกับภาษีจริง (ฟอนต์ไทย, เลขผู้เสียภาษี/ที่อยู่, ปริ้นต์)
- (เฟส 2) ให้ rider กรอกยอดเอง
- ไอคอน PWA ตอนนี้เป็นรูปรถ generate เอง (scripts/gen-icons.js) — เปลี่ยนเป็นโลโก้จริงได้ภายหลัง

## ⚠️ Skills ต้อง sync กับโค้ด
แก้ `lib/store.ts`(SCRIPT_URL) / `gas/Code.gs`(action,SCHEMA) / `lib/api.ts`(computeRun) / `types`
→ เปิด `.claude/skills/wiroj-add-data/SKILL.md` (§9) อัปเดตให้ตรงทุกครั้ง

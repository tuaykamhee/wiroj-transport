# วิโรจ ขนส่ง — Setup

PWA (Next.js) + Google Sheets + Apps Script — ลอกสแต็ก KEEMAOUTO
ดู [CONTEXT.md](CONTEXT.md) สำหรับนิยามธุรกิจ และ [docs/adr/](docs/adr/) สำหรับการตัดสินใจ

## 1. ติดตั้ง + รัน dev
```bash
cd c:/cluade/outputs/wiroj-transport
npm install
npm run dev          # เปิด http://localhost:3000
```

## 2. Backend (Google Apps Script)
ผูกกับ Google Sheet: `13_uZwhNvLxKiBSU13kiAJ_evurBfRX40JdYS4WSINWM`

1. เปิด Sheet → Extensions → Apps Script (หรือ clasp clone)
2. วางโค้ดจาก `gas/Code.gs`
3. รันฟังก์ชัน `setup()` 1 ครั้ง → สร้าง 7 แท็บ + seed users (ball/1000/bbtk, PIN 1234)
4. Deploy → New deployment → Web app → Execute as **me**, access **Anyone** → คัดลอก `/exec` URL
5. วาง URL ลงใน `lib/store.ts` ที่ `SCRIPT_URL`
6. แก้ Code.gs ภายหลัง: `clasp push` + `clasp create-deployment -i <id>` คง URL เดิม
   (ดู memory `keemaouto-redeploy-flow`, ส่งไทยผ่านไฟล์ UTF-8 ดู `thai-via-file-not-shell`)

## 3. ลำดับใช้งานครั้งแรก
1. ล็อกอิน (ball / 1000 / bbtk · PIN 1234)
2. หน้า **ใบกำกับ → + บริษัทแม่** : เพิ่มบริษัทแม่ + เรตค่ารถ/เรตต่อจุด
3. หน้า **ลูกน้อง → + เพิ่มคน** : เพิ่ม rider + ค่าจ้าง/วัน
4. หน้า **กรอกเที่ยว** : เลือกบริษัทแม่ + จุดส่ง + คนวิ่ง + น้ำมัน → บันทึก
5. **หน้าหลัก** : เห็นกำไรเดือน / ค่าจ้างวันนี้ / เบิกค้าง / เที่ยววันนี้

## สถานะ
- ✅ Phase 1: ล็อกอิน + กรอก Run + Dashboard
- ✅ Phase 2: ลูกน้อง + เบิกล่วงหน้า
- 🟡 Phase 3: ใบกำกับ (คำนวณ+ออกเลขแล้ว — ยังไม่ออกไฟล์ PDF จริง)
- ⬜ Phase 4: skill `wiroj-add-data` ให้ Claude กรอกข้อมูลให้

---
name: wiroj-add-data
description: Runbook สำหรับ "เขียนข้อมูลเข้าแอปวิโรจ ขนส่ง ให้" เวลา user บอกรายการแล้วให้ Claude ใส่เข้าระบบเอง (เที่ยววิ่ง/ลูกน้อง/บริษัทแม่/เบิกล่วงหน้า/ออกใบกำกับ) — ส่งตรงขึ้น Google Sheet ผ่าน Apps Script. READ ทุกครั้งก่อนจะ POST ขึ้นชีต. Trigger เมื่อ user บอก "เพิ่มเที่ยววันนี้ให้", "ลงข้อมูลคนวิ่งให้", "บันทึกเบิกเงินให้", "ออกใบกำกับให้", หรือให้ลงรายการชุดใหญ่.
---

# วิโรจ ขนส่ง — เขียนข้อมูลเข้าแอปให้ user

ทุกข้อมาจากบั๊กจริงของสแต็กนี้ (ลอกจาก KEEMAOUTO) — ทำตามเป๊ะ ไม่งั้นไทยเพี้ยน/เขียนไม่ขึ้น/ซ้ำ

## 0. หลักการ
- เขียนตรงขึ้น **Google Sheet ผ่าน Apps Script** (action เดียวกับที่แอปใช้) → แอปดึงมาแสดงเองตอน sync (~8 วิ)
- URL: ดึงจาก `SCRIPT_URL` ใน [lib/store.ts] **เสมอ** (เปลี่ยนเมื่อ redeploy) — ปัจจุบัน:
  `https://script.google.com/macros/s/AKfycbwjD04Tjn1wcz1cxicFQwwWt0ldO1Ej2mOTZ3S6S3ZrQX8YPaNdimSnkudk4ZsmyQX0gA/exec`
- action (ดู `doPost` ใน [gas/Code.gs]): `addRun`, `deleteRun`, `addRider`, `updateRider`, `addPrincipal`, `updatePrincipal`, `addAdvance`, `issueInvoice`
- อ่านข้อมูลปัจจุบัน: `GET ?action=getAll` (ใช้ `curl -L`) → คืน {runs, riders, principals, advances, invoices}

## 1. หา id ของ rider / principal ก่อนผูกข้อมูล — ทำก่อนเสมอ
Run ผูกด้วย `principalId` + `riders[].riderId` และ Advance ผูก `riderId`
1. `GET ?action=getAll` ดึง riders/principals มาก่อน → หา id ที่ตรงชื่อ
2. ถ้ายังไม่มี rider/principal นั้น → `addRider`/`addPrincipal` ให้ก่อน แล้วค่อยอ้าง id
3. **อย่าเดา id** — ใช้ id จริงจากชีตเท่านั้น (ไม่งั้น dashboard/รายงานรายคนเพี้ยน)
4. สรุปตารางให้ user เห็นชอบก่อนส่ง (วันที่/บริษัทแม่/จุด/คนวิ่ง+ค่าจ้าง/น้ำมัน)

## 2. ⚠️ ไทยเพี้ยน — กฎเหล็ก: ไทยห้ามผ่าน shell
Bash บน Windows แปลงไทยใน command เป็น `?` → ชีตเก็บ `????`. (ASCII รอด)
1. เขียน payload ลงไฟล์ UTF-8 ด้วย **Write tool** — NDJSON 1 บรรทัด = 1 request เก็บใน `$TEMP`
2. POST อ่านจากไฟล์: `curl --data-binary @file` (ไทยไม่แตะ shell)
3. หลายบรรทัด: `awk -v n=$n 'NR==n' file.ndjson > one.json` แล้ว curl ทีละไฟล์
- เครื่องนี้ **ไม่มี python** — อย่าใช้ python สร้าง JSON

## 3. ⚠️ เช็คสำเร็จให้ถูก — 302 ไม่ใช่ success
POST ไป `/exec` ตอบ **302 เสมอ**. ต้องตาม redirect แล้วเช็ค `"ok":true` (Code.gs วิโรจคืน `{ok:true}` ไม่ใช่ success):
```bash
URL="...ดึงจาก lib/store.ts สดๆ..."
loc=$(curl -s -m30 -D - -o /dev/null -X POST -H "Content-Type: text/plain" \
  --data-binary @"$TEMP/body.json" "$URL" | grep -i '^location:' | tr -d '\r' | sed 's/^[Ll]ocation: //')
res=$(curl -s -m30 "$loc"); echo "$res"   # ต้องเห็น {"ok":true}
```
- อย่าใช้ `curl -L` กับ **POST** (re-POST → 411). GET ใช้ `-L` ได้

## 4. โมเดลข้อมูล (สำคัญ — ดู CONTEXT.md)
- **addRun**: `date`, `principalId`, `principalName`, `vehicle`, `vehicleFee`, `perStopRate`, `fuel`,
  `stops` (JSON string ของ array `[{location,pieces,weight}]`),
  `riders` (JSON string ของ array `[{riderId,riderName,wage}]`),
  + ฟิลด์คำนวณ `stopCount,revenue,wageTotal,cost,profit`. **คำนวณให้ครบก่อนส่ง** (แอปคำนวณ client-side; ส่งขึ้นชีตต้องใส่เอง):
  `revenue = vehicleFee + stopCount*perStopRate` · `cost = wageTotal + fuel` · `profit = revenue - cost`
- **addRider**: `id`(R+ts), `name`, `dailyRate`, `phone`, `active`, `createdAt`
- **addPrincipal**: `id`(P+ts), `name`, `taxId`, `address`, `vehicleFee`, `perStopRate`, `active`
- **addAdvance**: `id`(A+ts), `date`, `riderId`, `riderName`, `kind`(`borrow`=เบิก/`deduct`=หักคืน), `amount`, `note`
- **issueInvoice**: เลขรันนิ่งออกฝั่ง server (LockService) — ส่ง draft ไป response คืน `{ok:true,number}`. ปกติให้ user กดในแอปเองดีกว่า (จะได้กระทบยอดเดือนถูก)
- id ตั้งเองรูปแบบ `<prefix><Date.now()>` ให้ไม่ชน

## 5. แก้/ลบข้อมูลที่ใส่ผิด
- rider/principal: `updateRider`/`updatePrincipal` (+ `id`) — แก้ทับแถวเดิม ส่งแค่ field ที่จะแก้
- Run: ไม่มี updateRun — ลบด้วย `deleteRun` (+`id`) แล้ว addRun ใหม่
- Advance: ไม่มี delete — ลงรายการตรงข้าม (เบิกผิด → ลง deduct กลับ)

## 6. ยืนยันผลตอนจบ — เสมอ
`GET ?action=getAll` ลงไฟล์แล้วอ่านด้วย **Read tool** (อย่า echo ไทยในเทอร์มินัล). เช็ค: จำนวนแถว, ไทยอ่านออก, id/ตัวเลขตรง

## 7. ถ้าเขียนไม่ขึ้น
- เช็ค authorize: ยิง `?action=ping` ถ้าได้หน้า "ต้องมีสิทธิ์เข้าถึง" = web app ยังไม่ถูก authorize → ให้ user เปิด editor รัน `setup()` กด Allow (ดู memory [[wiroj-redeploy-flow]])
- queue ค้างในแอปอยู่ที่ localStorage key `wj_syncQueue`

## 8. ปิดงาน
- บอก user: ขึ้น Sheet จริงแล้ว (ยืนยันจาก getAll) → เปิดแอป/รอ sync ~8 วิ
- ลบไฟล์ temp (`$TEMP/*.ndjson`, `*.json`)
- ไม่ต้อง build/redeploy — งานนี้แค่เขียน data (จะแก้ Code.gs → ดู memory [[wiroj-redeploy-flow]])

## 9. 🔧 Maintenance — sync skill นี้กับโค้ดเสมอ
| แก้อะไรในแอป | อัปเดตส่วน | source of truth |
|---|---|---|
| redeploy Code.gs → URL เปลี่ยน | §0 URL | `SCRIPT_URL` ใน [lib/store.ts] |
| เพิ่ม/เปลี่ยน action | §0,§4,§5 | `doPost` map ใน [gas/Code.gs] |
| เปลี่ยน field/คอลัมน์ | §4 | `SCHEMA` ใน [gas/Code.gs] + [types/index.ts] |
| เปลี่ยนสูตรเงิน | §4 | `computeRun` ใน [lib/api.ts] |
- ก่อนยิงจริงทุกครั้ง: อ่าน `SCRIPT_URL` จาก [lib/store.ts] สดๆ แทนเลขในไฟล์นี้

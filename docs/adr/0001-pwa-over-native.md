# 1. ใช้ PWA (Next.js mobile-first) แทน native app

วันที่: 2026-06-25
สถานะ: Accepted

## Context
"วิโรจ ขนส่ง" เป็นแอพมือถือสำหรับผู้บริหาร + วิโรจ ใช้บน **Android** เป็นหลัก
งานหลัก: กรอก Run รายวัน, ดูแดชบอร์ดกำไร/ต้นทุน, ออกใบกำกับภาษี PDF
ทีมมีสแต็กเดิม (KEEMAOUTO): Electron + Next.js static export + Google Sheets + Apps Script (Code.gs)
ต้องการให้ Claude แก้/deploy ได้เอง และเชื่อม Google Sheets เป็น database

## Decision
สร้างเป็น **PWA = Next.js เว็บแอพ mobile-first** ติดตั้งเป็นไอคอนบนหน้าจอ Android ได้
นำสแต็ก KEEMAOUTO มาใช้ซ้ำ: `lib/store.ts`, offline sync queue, Code.gs router (action map)
ออก PDF ใบกำกับภาษีฝั่ง client (jsPDF/pdfmake + ฟอนต์ไทย)
ถ้าต้องการไฟล์ APK จริงภายหลัง → ห่อด้วย Capacitor โดยไม่ต้องเขียนใหม่

## Consequences
**ดี:** ใช้สแต็กเดิมทั้งดุ้น ต่อยอดเร็ว, Claude deploy/แก้ได้ไม่ต้องผ่าน store review, ลงได้ทุกเครื่องผ่านลิงก์
**เสีย:** ไม่ใช่ native แท้, ฟีเจอร์ push/offline บาง platform อ่อนกว่า (ยอมรับได้เพราะใช้ Android + งานไม่ต้องการ native หนัก)
**กลับตัว:** ห่อ Capacitor เป็น APK ได้ภายหลัง — ไม่ใช่ทางตัน

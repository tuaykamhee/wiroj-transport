// สร้างไอคอน PWA แบบไม่ต้องพึ่ง lib ภายนอก — พื้นเขียวแบรนด์ + รูปรถสีขาวอย่างง่าย
// เขียน PNG เองด้วย zlib (RGBA) → public/icon-192.png, icon-512.png
const zlib = require('zlib')
const fs = require('fs')
const path = require('path')

const BRAND = [0x22, 0xc5, 0x5e] // #22c55e
const DARK  = [0x04, 0x13, 0x0a]
const WHITE = [0xff, 0xff, 0xff]

function makePng(size) {
  const px = (x, y) => {
    // กรอบมน → มุมเป็นสีเข้ม (ให้ดูเป็น squircle หลวมๆ)
    const r = size * 0.18
    const inCorner =
      (x < r && y < r && (x - r) ** 2 + (y - r) ** 2 > r * r) ||
      (x > size - r && y < r && (x - (size - r)) ** 2 + (y - r) ** 2 > r * r) ||
      (x < r && y > size - r && (x - r) ** 2 + (y - (size - r)) ** 2 > r * r) ||
      (x > size - r && y > size - r && (x - (size - r)) ** 2 + (y - (size - r)) ** 2 > r * r)
    if (inCorner) return [...DARK, 255]

    // รูปรถบรรทุกอย่างง่าย (กล่อง + หัวลาก + ล้อ) สีขาว กลางไอคอน
    const u = x / size, v = y / size
    const body = u > 0.16 && u < 0.62 && v > 0.40 && v < 0.62
    const cab  = u >= 0.62 && u < 0.80 && v > 0.46 && v < 0.62
    const w1   = (u - 0.30) ** 2 + (v - 0.66) ** 2 < 0.0055
    const w2   = (u - 0.70) ** 2 + (v - 0.66) ** 2 < 0.0055
    if (body || cab || w1 || w2) return [...WHITE, 255]
    return [...BRAND, 255]
  }

  const raw = Buffer.alloc((size * 4 + 1) * size)
  let o = 0
  for (let y = 0; y < size; y++) {
    raw[o++] = 0 // filter none
    for (let x = 0; x < size; x++) {
      const p = px(x, y)
      raw[o++] = p[0]; raw[o++] = p[1]; raw[o++] = p[2]; raw[o++] = p[3]
    }
  }
  const idat = zlib.deflateSync(raw)

  const chunk = (type, data) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0)
    const t = Buffer.from(type, 'ascii')
    const body = Buffer.concat([t, data])
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body) >>> 0, 0)
    return Buffer.concat([len, body, crc])
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', idat), chunk('IEND', Buffer.alloc(0))])
}

// CRC32 (PNG)
const CRC = (() => {
  const t = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    t[n] = c >>> 0
  }
  return t
})()
function crc32(buf) {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const dir = path.join(__dirname, '..', 'public')
fs.writeFileSync(path.join(dir, 'icon-192.png'), makePng(192))
fs.writeFileSync(path.join(dir, 'icon-512.png'), makePng(512))
console.log('icons written: icon-192.png, icon-512.png')

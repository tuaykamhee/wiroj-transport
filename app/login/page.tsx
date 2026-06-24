'use client'
import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { users } from '@/lib/api'

async function sha256(str: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str))
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('')
}

export default function LoginPage() {
  const router = useRouter()
  const [userId, setUserId] = useState('')
  const [remembered, setRemembered] = useState<string | null>(null)
  const [pin, setPin] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  // จำชื่อผู้ใช้ล่าสุด → ครั้งต่อไปกรอกแค่ PIN
  useEffect(() => {
    const last = localStorage.getItem('wj_lastUser')
    if (last) { setUserId(last); setRemembered(last) }
  }, [])

  const switchUser = () => {
    localStorage.removeItem('wj_lastUser')
    setRemembered(null); setUserId(''); setPin(''); setError('')
  }

  const handleNum = (n: string) => {
    if (pin.length >= 4) return
    const next = pin + n
    setPin(next); setError('')
    if (next.length === 4) doLogin(next)
  }

  const doLogin = async (p: string) => {
    if (!userId.trim()) { setError('พิมพ์ชื่อก่อน'); setPin(''); return }
    setLoading(true)
    try {
      const user = await users.verify(userId, await sha256(p))
      if (user) {
        localStorage.setItem('wj_lastUser', userId)   // จำไว้ครั้งหน้า
        sessionStorage.setItem('wj_user', JSON.stringify({ id: user.id, name: user.name }))
        router.replace('/')
      } else { setError('PIN ไม่ถูกต้อง'); setPin('') }
    } catch { setError('เกิดข้อผิดพลาด'); setPin('') }
    finally { setLoading(false) }
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-xs">
        <div className="flex flex-col items-center mb-8 gap-2">
          <div className="w-16 h-16 rounded-2xl bg-brand flex items-center justify-center text-3xl">🚚</div>
          <div className="text-2xl font-black tracking-wide text-white">วิโรจ ขนส่ง</div>
          <div className="text-xs text-slate-500 tracking-widest">ระบบจัดการขนส่ง</div>
        </div>

        {remembered ? (
          <div className="mb-5 text-center">
            <div className="text-slate-400 text-sm">เข้าสู่ระบบเป็น</div>
            <div className="text-2xl font-black text-white uppercase">{remembered}</div>
            <button onClick={switchUser} className="text-brand text-xs mt-1">เปลี่ยนผู้ใช้</button>
          </div>
        ) : (
          <input
            type="text"
            value={userId}
            onChange={e => { setUserId(e.target.value); setPin(''); setError('') }}
            placeholder="พิมพ์ชื่อผู้ใช้..."
            className="input mb-5 text-center"
          />
        )}

        <div className="flex justify-center gap-4 mb-2">
          {[0, 1, 2, 3].map(i => (
            <div key={i} className={`w-4 h-4 rounded-full border-2 transition-all
              ${i < pin.length ? 'bg-brand border-brand scale-110' : 'border-slate-600'}`} />
          ))}
        </div>
        <div className="min-h-[20px] text-center text-red-400 text-sm mb-3">{error}</div>

        <div className="grid grid-cols-3 gap-3">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) => {
            if (k === '') return <div key={i} />
            return (
              <button
                key={k}
                onClick={() => k === '⌫' ? (setPin(p => p.slice(0, -1)), setError('')) : handleNum(k)}
                disabled={loading}
                className={`h-16 rounded-2xl text-xl font-semibold transition-all active:scale-95
                  ${k === '⌫'
                    ? 'bg-transparent text-slate-500 text-2xl'
                    : 'bg-panel border border-edge text-white active:bg-edge'}`}
              >
                {loading && k !== '⌫' ? '' : k}
              </button>
            )
          })}
        </div>
        <p className="text-center text-xs text-slate-700 mt-6">PIN เริ่มต้น: 1234</p>
      </div>
    </div>
  )
}

import type { Metadata, Viewport } from 'next'
import './globals.css'
import AuthWrapper from '@/components/AuthWrapper'
import UpdateManager from '@/components/UpdateManager'

const BP = process.env.NEXT_PUBLIC_BASE_PATH || ''

export const metadata: Metadata = {
  title: 'วิโรจ ขนส่ง',
  description: 'ระบบจัดการธุรกิจขนส่ง วิโรจ',
  manifest: `${BP}/manifest.json`,
  appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'วิโรจ ขนส่ง' },
  icons: {
    icon: `${BP}/icon-192.png`,
    apple: `${BP}/icon-192.png`,
  },
}

export const viewport: Viewport = {
  themeColor: '#070d0a',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="th">
      <body className="bg-ink text-white min-h-screen">
        <UpdateManager />
        <AuthWrapper>{children}</AuthWrapper>
      </body>
    </html>
  )
}

/** @type {import('next').NextConfig} */
// GitHub Pages เสิร์ฟใต้ subpath /<repo> → ตั้ง basePath ตอน deploy (GHPAGES=1)
// local dev (npm run dev) ไม่ตั้ง → อยู่ root ปกติ
const REPO = 'wiroj-transport'
const isGhPages = process.env.GHPAGES === '1'
const basePath = isGhPages ? '/' + REPO : ''

const nextConfig = {
  output: 'export',
  trailingSlash: true,
  images: { unoptimized: true },
  basePath: basePath || undefined,
  assetPrefix: basePath ? basePath + '/' : undefined,
  env: {
    NEXT_PUBLIC_BUILD_ID: String(Date.now()),
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
}
module.exports = nextConfig

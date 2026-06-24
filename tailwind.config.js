/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,ts,jsx,tsx}',
    './components/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        // เขียว-ดำ theme
        ink:    '#070d0a',   // พื้นหลังดำอมเขียว
        panel:  '#0e1813',   // การ์ด/แผง
        edge:   '#1c2e24',   // เส้นขอบ
        brand:  '#22c55e',   // เขียว accent หลัก
        'brand-dark': '#16a34a',
      },
    },
  },
  plugins: [],
}

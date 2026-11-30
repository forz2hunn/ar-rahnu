import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Header keselamatan dikongsi oleh dev server dan preview. Versi produksi
 * menggunakan fail `public/_headers` (Netlify/Cloudflare Pages) dan
 * `vercel.json` (Vercel) dengan nilai yang sama.
 *
 * CSP sengaja membenarkan 'self' + CDN tesseract.js + Supabase + HMR ws/local.
 * Ini menghalang sumber luar selain senarai itu, framing, object/plugin dan
 * base-tag injection tanpa memecahkan OCR, PDF atau hot reload.
 */
const securityHeaders: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Security-Policy': [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://cdn.jsdelivr.net blob:",
    "worker-src 'self' https://cdn.jsdelivr.net blob:",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://cdn.jsdelivr.net blob: data: ws://localhost:* wss://localhost:*"
  ].join('; ')
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react({
      babel: {
        // @babel/generator menggunakan `compact: "auto"` secara lalai: apabila
        // kod terjana melebihi 500 KB ia bertukar ke output padat dan mencetak
        // nota "deoptimised the styling". Modul ar_rahnu_dashboard.tsx (888 KB)
        // sentiasa melepasi had itu, jadi tetapkan compact secara eksplisit.
        // Output kekal sama seperti sebelum ini; hanya nota berulang itu hilang.
        generatorOpts: { compact: true }
      }
    })
  ],
  server: {
    port: 3000,
    open: false,
    host: true,
    allowedHosts: ['irritate-awhile-catnap.ngrok-free.dev'],
    headers: securityHeaders,
    watch: {
      // Ignore transient atomic-save temp files created by other tools, which
      // otherwise trigger EBUSY errors in Vite's file watcher on Windows.
      ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/.*.tmpdir/**']
    }
  },
  preview: {
    headers: securityHeaders
  }
})

import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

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
    watch: {
      // Ignore transient atomic-save temp files created by other tools, which
      // otherwise trigger EBUSY errors in Vite's file watcher on Windows.
      ignored: ['**/*.tmp', '**/*.tmpdir/**', '**/.*.tmpdir/**']
    }
  }
})

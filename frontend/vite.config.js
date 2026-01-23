import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0', 
    port: 5173,      // Vite's internal port
    strictPort: true,
    hmr: {
      clientPort: 80, // Crucial: tells the browser to refresh via port 80
    },
    watch: {
      usePolling: true, // Forces Docker to "notice" when you save a file
    },
  },
})
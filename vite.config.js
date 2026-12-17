import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  define: process.env.PLAYWRIGHT_API_FIXTURE === "1" ? { "import.meta.env.VITE_API_BASE_URL": "window.__E2E_API__" } : {},
  server: {
    historyApiFallback: true,
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return null
          if (id.includes('@mui') || id.includes('@emotion')) return 'mui-vendor'
          if (id.includes('react')) return 'react-vendor'
          return 'vendor'
        },
      },
    },
  },
})

import react from '@vitejs/plugin-react'
import { cwd } from 'node:process'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { BACKEND_URL } = loadEnv(mode, cwd(), 'BACKEND_')

  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': {
          target: BACKEND_URL || 'http://localhost:8080',
          changeOrigin: true,
        },
      },
    },
  }
})

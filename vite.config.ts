import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
// @ts-expect-error node 타입 없이 사용
import process from 'node:process'

const host = process.env.TAURI_DEV_HOST

export default defineConfig(() => ({
  plugins: [react(), tailwindcss()],
  clearScreen: false,
  // 데스크톱 앱이라 한 번에 읽어도 괜찮다
  build: { chunkSizeWarningLimit: 2000 },
  server: {
    port: 1420,
    strictPort: true,
    host: host || false,
    hmr: host ? { protocol: 'ws', host, port: 1421 } : undefined,
    watch: { ignored: ['**/src-tauri/**'] },
  },
  test: { environment: 'node', include: ['src/**/*.test.ts'] },
}))

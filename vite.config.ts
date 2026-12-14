import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => ({
  cacheDir: mode === 'desktop' ? 'node_modules/.vite-desktop' : 'node_modules/.vite',
  plugins: [react(), tailwind()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    watch: { ignored: ['**/src-tauri/**', '**/.tools/**'] },
  },
  test: { environment: 'jsdom', include: ['src/**/*.test.{ts,tsx}'] },
}))

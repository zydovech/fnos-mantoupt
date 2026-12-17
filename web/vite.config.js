import { defineConfig } from 'vite'
import uni from '@dcloudio/vite-plugin-uni'
import path from 'node:path'

export default defineConfig({
  base: '/app/mantoupt/',
  plugins: [uni()],
  resolve: { alias: { '@': path.resolve(__dirname, '.') } },
  esbuild: { drop: ['console', 'debugger'] }
})

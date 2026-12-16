/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

// https://vite.dev/config/
/** @interview Q2 | JSX 经 @vitejs/plugin-react 转成 jsx()/createElement · react-interview-prep.md */
/** @interview Q35 | Vite 工程化：别名 @、Vitest、构建 outDir · react-interview-prep.md */
export default defineConfig({
  // 本地开发用 `/`；生产构建（含 GitHub Pages）用 `/react-chat/`
  base: process.env.VITE_BASE_PATH || (process.env.NODE_ENV === 'production' ? '/react-chat/' : '/'),
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  build: {
    outDir: 'jat-case-dist',
    sourcemap: false,
  },
  server: {
    proxy: {
      // 现有 AI 对话（Express / react-node）
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
      // RAG 案例（Python FastAPI / rag-backend），与 /api 隔离
      '/rag-api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
        rewrite: (urlPath) => urlPath.replace(/^\/rag-api/, '/api'),
      },
      '/jat-case': {
        target: 'http://192.168.1.38:9012/jat-cms/',
        changeOrigin: true,
        ws: true,
        rewrite: (urlPath) => urlPath.replace(/^\/jat-case/, ''),
      },
    },
  },
})

import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// 백엔드(FastAPI) 개발 서버는 8000 포트 가정. /api 요청을 그쪽으로 넘긴다.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true,
    proxy: { '/api': 'http://localhost:8000' },
  },
})

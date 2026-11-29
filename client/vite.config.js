import process from 'node:process'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  server: { proxy: { "/api": process.env.API_PROXY_TARGET || "http://127.0.0.1:5000" } },
  plugins: [
    react(),
    tailwindcss(),
  ],
})

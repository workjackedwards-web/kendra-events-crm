import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  // Served from https://<user>.github.io/kendra-events-crm/
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
})

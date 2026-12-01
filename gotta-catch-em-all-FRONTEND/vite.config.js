import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// Backend used by `npm run dev` (the API calls are relative, so in production the
// Express server that serves the build also answers them).
const apiTarget = process.env.API_URL || 'http://localhost:8081'
const apiRoutes = ['/initial_info', '/enter_grass', '/leave_grass', '/capture', '/save', '/my_status_code_is_unknown']

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    vue(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    proxy: Object.fromEntries(apiRoutes.map(route => [route, apiTarget])),
  },
  build: {
    // The Express backend serves the built game from its public/ folder.
    outDir: fileURLToPath(new URL('../gotta-catch-em-all-BACKEND/public', import.meta.url)),
    emptyOutDir: true,
  },
})

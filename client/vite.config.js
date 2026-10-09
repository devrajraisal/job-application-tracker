import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  // In development the React app calls /api and Vite forwards it to the Express server.
  server: { proxy: { '/api': 'http://localhost:3001' } },
  test: { environment: 'node' },
})

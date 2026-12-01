import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Served from https://<user>.github.io/gitarin/ on GitHub Pages
export default defineConfig({
  base: '/gitarin/',
  plugins: [react()],
  test: {
    environment: 'node',
  },
})

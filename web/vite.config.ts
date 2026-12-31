import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '^/(api/|webauthn/|login/webauthn)': process.env.API_TARGET ?? 'http://localhost:8080' },
  },
  test: { testTimeout: 30_000, environment: 'jsdom', setupFiles: './src/setupTests.ts' },
})

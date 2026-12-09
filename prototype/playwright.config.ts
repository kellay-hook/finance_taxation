import { defineConfig } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  timeout: 30000,
  use: { baseURL: 'http://127.0.0.1:4173', headless: true },
  webServer: [
    {
      command: 'python e2e_server.py',
      cwd: '../backend',
      url: 'http://127.0.0.1:8001/api/v1/health',
      timeout: 120000,
      reuseExistingServer: false,
    },
    {
      command: 'corepack yarn build && corepack yarn preview --port 4173',
      url: 'http://127.0.0.1:4173',
      timeout: 180000,
      reuseExistingServer: false,
      env: { ...process.env, VITE_API_BASE_URL: 'http://127.0.0.1:8001/api/v1' },
    },
  ],
})

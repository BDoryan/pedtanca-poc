import { defineConfig } from '@playwright/test'

/** La vitrine et /app/ partagent la même origine, avec un préfixe facultatif. */
const WEB_PORT = 4173
const WEB_BASE = new URL(process.env.SITE_URL || 'http://localhost/').pathname.replace(/\/?$/, '/')

export default defineConfig({
  timeout: 120_000,
  workers: 1,
  reporter: [['list']],
  use: { trace: 'retain-on-failure' },
  projects: [
    // Application de bureau : `npm run build` d'abord.
    { name: 'electron', testDir: 'tests/e2e' },
    // Version web : `npm run build:web` d'abord.
    {
      name: 'web',
      testDir: 'tests/web',
      use: { browserName: 'chromium', baseURL: `http://127.0.0.1:${WEB_PORT}${WEB_BASE}` }
    }
  ],
  webServer: {
    command: `npm run preview:web -- --host 127.0.0.1 --port ${WEB_PORT}`,
    url: `http://127.0.0.1:${WEB_PORT}${WEB_BASE}`,
    reuseExistingServer: false
  }
})

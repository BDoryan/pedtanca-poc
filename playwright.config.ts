import { defineConfig } from '@playwright/test'

/** Version web servie dans un sous-dossier, comme sur GitHub Pages. */
const WEB_PORT = 4173
const WEB_BASE = '/pedtanca-poc/'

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
      use: { browserName: 'chromium', baseURL: `http://localhost:${WEB_PORT}${WEB_BASE}` }
    }
  ],
  webServer: {
    command: `npx vite preview --config vite.web.config.ts --port ${WEB_PORT} --strictPort --base ${WEB_BASE}`,
    url: `http://localhost:${WEB_PORT}${WEB_BASE}`,
    reuseExistingServer: false
  }
})

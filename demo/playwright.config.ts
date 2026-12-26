import { defineConfig, devices } from '@playwright/test'

const PUERTO = 3210

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  use: { baseURL: `http://localhost:${PUERTO}`, locale: 'es-CO', trace: 'retain-on-failure',
    // Para usar un Chromium ya instalado (contenedores, CI) en vez del que descarga Playwright.
    launchOptions: { executablePath: process.env.CHROMIUM_PATH || undefined } },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 800 } } }],
  webServer: {
    command: `npx next dev -p ${PUERTO}`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: true,
    timeout: 120_000,
    env: { FACTUS_MODO: 'simulado' },
  },
})

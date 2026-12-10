// Tests e2e : Chromium filme une fausse caméra (.y4m de tests/fixtures/,
// générés par scripts/make-fixtures.mjs dans le global setup).
import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests',
  globalSetup: './tests/global-setup.mjs',
  // Libs depuis le CDN + compilation des shaders tfjs au premier démarrage.
  timeout: 90_000,
  expect: { timeout: 30_000 },
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:8080',
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npx serve site -l 8080',
    url: 'http://localhost:8080',
    reuseExistingServer: true,
  },
});

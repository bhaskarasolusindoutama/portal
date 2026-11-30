// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * Konfigurasi Playwright E2E untuk Sistem Manajemen CV Bhaskara
 * Mendukung eksekusi lokal dan GitHub Actions CI.
 */
module.exports = defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list']
  ],
  use: {
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 15000,
  },

  projects: [
    {
      name: 'chromium-desktop',
      use: { 
        ...devices['Desktop Chrome'],
        viewport: { width: 1280, height: 720 }
      },
    },
    {
      name: 'mobile-android',
      use: { 
        ...devices['Pixel 7'],
        isMobile: true,
        hasTouch: true
      },
    },
    {
      name: 'mobile-ios',
      use: { 
        ...devices['iPhone 14'],
        isMobile: true,
        hasTouch: true
      },
    },
  ],

  /* Jalankan local dev server harness sebelum menjalankan test */
  webServer: {
    command: 'npm run serve:harness',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 30000,
  },
});


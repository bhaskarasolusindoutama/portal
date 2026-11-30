const { test: base, expect } = require('@playwright/test');

/**
 * Fixture Playwright dengan Auth State, Seeding, dan Isolasi Database
 */
exports.test = base.extend({
  // Reset Mock Database sebelum tiap test
  autoResetDb: [async ({ request }, use) => {
    await request.post('/api/test/reset');
    await use();
  }, { auto: true }],

  // Halaman yang sudah terautentikasi sebagai Admin Utama
  adminPage: async ({ page, baseURL }, use) => {
    const adminToken = 'MOCK_TOKEN_' + Buffer.from(JSON.stringify({
      id: 'USR-ADMIN',
      role: 'Admin Utama',
      nama: 'Administrator Utama',
      username: 'admin'
    })).toString('base64');

    await page.addInitScript(({ token }) => {
      localStorage.setItem('cv_token', token);
      localStorage.setItem('cv_role', 'Admin Utama');
      localStorage.setItem('cv_nama', 'Administrator Utama');
      localStorage.setItem('cv_bhaskara_token', token);
    }, { token: adminToken });

    await page.goto(baseURL || 'http://localhost:3000');
    // Pastikan dashboard siap
    await expect(page.locator('#halaman-app')).not.toHaveClass(/sembunyi/, { timeout: 10000 });
    await use(page);
  },

  // Halaman yang sudah terautentikasi sebagai User Biasa / Mitra Pasif
  mitraPage: async ({ page, baseURL }, use) => {
    const mitraToken = 'MOCK_TOKEN_' + Buffer.from(JSON.stringify({
      id: 'USR-MITRA1',
      role: 'User Biasa',
      nama: 'Budi Santoso',
      username: 'mitrapasif'
    })).toString('base64');

    await page.addInitScript(({ token }) => {
      localStorage.setItem('cv_token', token);
      localStorage.setItem('cv_role', 'User Biasa');
      localStorage.setItem('cv_nama', 'Budi Santoso');
      localStorage.setItem('cv_bhaskara_token', token);
    }, { token: mitraToken });

    await page.goto(baseURL || 'http://localhost:3000');
    await expect(page.locator('#halaman-app')).not.toHaveClass(/sembunyi/, { timeout: 10000 });
    await use(page);
  }
});

exports.expect = expect;


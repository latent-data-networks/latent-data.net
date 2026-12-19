import { defineConfig, devices } from '@playwright/test';

const base = process.env.SITE_BASE ?? '/';
// The tests serve the built site on a port of their own, so that a development server left running on Astro's usual
// port is never taken for it (Playwright reuses any server already on the url: playwright.dev/docs/test-webserver).
const port = 4399;
const url = `http://localhost:${port}${base}`;

export default defineConfig({
  testDir: 'tests/e2e',
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: url },
  webServer: { command: `npm run preview -- --port ${port}`, url, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'phone', use: { ...devices['Pixel 7'] } },
  ],
});
import { test, expect } from '@playwright/test';

test('home page shows the company name', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByText('Latent Data Networks')).toBeVisible();
});
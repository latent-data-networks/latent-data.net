import { test, expect } from '@playwright/test';
import { menu } from '../../src/site/menu';

test('home page shows the hero line as its heading', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
});

test('the hero line is set in the hero typeface', async ({ page }) => {
  await page.goto('./');
  const family = await page.getByRole('heading', { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
  expect(family).toContain('Cormorant Variable');
  expect(await page.evaluate(() => document.fonts.check('400 48px "Cormorant Variable"'))).toBe(true);
});

test('the main menu lists every item, in order', async ({ page }) => {
  await page.goto('./');
  const links = page.getByRole('navigation', { name: 'Main' }).getByRole('link');
  await expect(links).toHaveText(menu.map((item) => item.label));
});

for (const item of menu) {
  test(`the menu opens the ${item.label} page and marks it as current`, async ({ page }) => {
    await page.goto('./');
    await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: item.label, exact: true }).click();
    await expect(page.getByRole('heading', { level: 1, name: item.label })).toBeVisible();
    await expect(page.getByRole('link', { name: item.label, exact: true })).toHaveAttribute('aria-current', 'page');
  });
}

test('the company name returns to the home page', async ({ page }) => {
  await page.goto('./about/');
  await page.getByRole('link', { name: 'Latent Data Networks' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
});

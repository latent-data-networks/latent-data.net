import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pages } from './helpers';

// The Taylor & Byrne demo: its own page, hidden, sharing nothing visual with LDN's site.
const TB = './preview/tb-rkipi4/';

test('the T&B page is not indexed, and no LDN page links to it', async ({ page }) => {
  await page.goto(TB);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  for (const p of pages) {
    await page.goto(p.path);
    await expect(page.locator('a[href*="preview"]')).toHaveCount(0);
  }
});

test('the T&B page loads nothing from other sites, and nothing of LDN\'s styles or fonts', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await page.goto(TB);
  await page.waitForLoadState('networkidle');
  expect(requests.filter((u) => !u.startsWith(origin) && !u.startsWith('data:'))).toEqual([]);
  expect(requests.filter((u) => /work-sans|cormorant|outfit/.test(u))).toEqual([]);
  const look = await page.evaluate(() => { const b = getComputedStyle(document.body); return { font: b.fontFamily, ink: b.color, ground: getComputedStyle(document.documentElement).backgroundColor }; });
  expect(look.font).not.toMatch(/Work Sans|Cormorant|Outfit/);
  expect(look.ground).not.toBe('rgb(245, 239, 230)');
  expect(look.ink).not.toBe('rgb(22, 20, 18)');
});

test('the T&B page fits the window, and has no WCAG 2.2 AA failures', async ({ page }) => {
  await page.goto(TB);
  expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('the type trial switches the page between the five faces, each served from the site', async ({ page }) => {
  await page.goto(TB);
  const family = () => page.locator('.tb-trial-hero').evaluate((e) => getComputedStyle(e).fontFamily);
  for (const [label, face] of [['Onest', 'Onest Variable'], ['Host Grotesk', 'Host Grotesk Variable'], ['Sora', 'Sora Variable'], ['Lexend', 'Lexend Variable'], ['Inter', 'Inter Variable']]) {
    await page.getByRole('button', { name: label }).click();
    await expect(page.getByRole('button', { name: label })).toHaveAttribute('aria-pressed', 'true');
    expect(await family()).toContain(face);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate((f) => document.fonts.check(`400 40px "${f}"`), face)).toBe(true);
  }
});

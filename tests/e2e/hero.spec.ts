import { test, expect } from '@playwright/test';

// The most common opaque colour on the far rooftop plane: the skyline, drawn in the page's ink hazed into its stock.
async function farColour(page: import('@playwright/test').Page) {
  return page.locator('[data-plane="far"]').evaluate((cv: HTMLCanvasElement) => {
    const d = cv.getContext('2d')!.getImageData(0, 0, cv.width, cv.height).data, count = new Map<string, number>();
    for (let i = 0; i < d.length; i += 4 * 97) if (d[i + 3] === 255) { const k = `${d[i]},${d[i + 1]},${d[i + 2]}`; count.set(k, (count.get(k) ?? 0) + 1); }
    return [...count.entries()].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number);
  });
}
// The skyline colour hero.js draws: the ink mixed 62% of the way to the stock.
const hazed = (ink: number[], stock: number[]) => ink.map((v, i) => Math.round(v + (stock[i] - v) * 0.62));
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

test('the hero component works on a page without the paper style, in that page\'s colours', async ({ page }) => {
  await page.goto('./hero-test/');
  await expect(page.locator('link[href*="paper"], style:has-text("--press-depth")')).toHaveCount(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Hero test' })).toBeVisible();
  const hero = page.locator('#hero');
  await expect(hero).toHaveAttribute('data-hero', 'playing', { timeout: 5000 });
  await expect(page.locator('.hero-birds.on')).toHaveCount(2, { timeout: 5000 });
  await expect(hero).toHaveAttribute('data-hero', 'done', { timeout: 8000 });
  await expect(page.locator('#hero-line')).toHaveCSS('color', 'rgb(39, 53, 107)');
  const got = await farColour(page), want = hazed(hex('#27356b'), hex('#f0efec'));
  got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(2));
});

test('the home page hero keeps the paper style\'s colours', async ({ page }) => {
  await page.goto('./');
  await expect(page.locator('#hero')).toHaveAttribute('data-hero', /playing|done/, { timeout: 5000 });
  const got = await farColour(page), want = hazed(hex('#161412'), hex('#f5efe6'));
  got.forEach((v, i) => expect(Math.abs(v - want[i])).toBeLessThanOrEqual(2));
});

test('the hero test page is not indexed, and no page links to it', async ({ page }) => {
  await page.goto('./hero-test/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.goto('./');
  await expect(page.locator('a[href*="hero-test"]')).toHaveCount(0);
});

test('a resize that changes only the height leaves the flight running', async ({ page }) => {
  await page.goto('./');
  const hero = page.locator('#hero');
  await expect(hero).toHaveAttribute('data-hero', 'playing', { timeout: 5000 });
  const size = page.viewportSize()!;
  await page.setViewportSize({ width: size.width, height: size.height - 60 });
  await page.waitForTimeout(300);
  await expect(hero).toHaveAttribute('data-hero', 'playing');
  await expect(hero).toHaveAttribute('data-hero', 'done', { timeout: 8000 });
});

test('on larger screens the hero line holds its place as the window changes, and the scene reaches the bottom', async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width <= 600, 'larger screens only');
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const middle = () => page.evaluate(() => { const l = document.getElementById('hero-line')!.getBoundingClientRect(); return (l.top + l.bottom) / 2 / innerHeight; });
  for (const [w, h] of [[1440, 900], [1200, 900], [1000, 900], [1440, 1100], [1280, 720]]) {
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(150);
    expect(Math.abs((await middle()) - 0.47)).toBeLessThan(0.03);
    // the redraw follows the browser's resize event, which can trail the new size under load
    await expect.poll(() => page.locator('[data-plane="fore"]').evaluate((c) => c.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(h);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
  }
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the still scene is redrawn to the window\'s new size', async ({ page, viewport }) => {
    test.skip(!viewport || viewport.width <= 600, 'larger screens only');
    await page.goto('./');
    await expect(page.locator('#hero')).toHaveAttribute('data-hero', 'still');
    await page.setViewportSize({ width: 1440, height: 1100 });
    await expect.poll(() => page.locator('[data-plane="fore"]').evaluate((c) => c.getBoundingClientRect().bottom)).toBeGreaterThanOrEqual(1100);
  });
});

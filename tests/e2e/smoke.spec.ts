import { test, expect } from '@playwright/test';
import { menu } from '../../src/site/menu';
import { content } from '../../src/site/content';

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
    await expect(page.getByRole('heading', { level: 1, name: content[item.slug]?.heading ?? item.label })).toBeVisible();
    await expect(page.getByRole('link', { name: item.label, exact: true })).toHaveAttribute('aria-current', 'page');
  });
}

test('Services moves between sections, and every section, the last included, aligns left', async ({ page }) => {
  await page.goto('./services/');
  const prev = page.getByRole('button', { name: 'Previous' });
  const next = page.getByRole('button', { name: 'Next' });
  const headings = page.locator('.slide h2');
  const count = await headings.count();
  await expect(prev).toBeDisabled();
  const left = (await headings.nth(0).boundingBox())!.x;
  for (let i = 1; i < count; i++) {
    await next.click();
    await expect.poll(async () => Math.abs((await headings.nth(i).boundingBox())!.x - left)).toBeLessThan(2);
  }
  await expect(next).toBeDisabled();
  await prev.click();
  await expect.poll(async () => Math.abs((await headings.nth(count - 2).boundingBox())!.x - left)).toBeLessThan(2);
});

test('the company name returns to the home page', async ({ page }) => {
  await page.goto('./about/');
  await page.getByRole('link', { name: 'Latent Data Networks' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
});

test('the hero animation plays and hands back to the typeset line', async ({ page }) => {
  await page.goto('./');
  const hero = page.locator('#hero');
  await expect(hero).toHaveAttribute('data-hero', 'playing', { timeout: 5000 });
  await expect(page.locator('.hero-birds.on')).toHaveCount(2, { timeout: 3000 });
  await expect(hero).toHaveAttribute('data-hero', 'done', { timeout: 8000 });
  await expect(page.locator('.hero-birds.on')).toHaveCount(0);
  await expect(page.locator('#hero-line')).not.toHaveClass(/hero-line-away/);
});

test.describe('with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('the hero stays as the typeset line, with no animation', async ({ page }) => {
    await page.goto('./');
    await expect(page.locator('#hero')).toHaveAttribute('data-hero', 'still');
    await page.waitForTimeout(1500);
    await expect(page.locator('.hero-birds.on')).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
  });
});

for (const [slug, page] of Object.entries(content)) {
  test(`the ${page.heading} page carries every section and paragraph of its wording`, async ({ page: p }) => {
    await p.goto(`./${slug}/`);
    for (const section of page.sections) {
      if (section.heading) await expect(p.getByRole('heading', { level: 2, name: section.heading })).toBeVisible();
      for (const para of section.paragraphs) await expect(p.getByText(para, { exact: true })).toBeVisible();
      for (const item of section.items ?? []) await expect(p.getByRole('listitem').filter({ hasText: item })).toBeVisible();
      if (section.email) await expect(p.getByRole('link', { name: section.email })).toHaveAttribute('href', `mailto:${section.email}`);
    }
  });
}

for (const p of [{ label: 'home', path: './' }, ...menu.map((item) => ({ label: item.label, path: `./${item.slug}/` }))]) {
  test(`${p.label} page links the favicon, and it loads`, async ({ page, request }) => {
    await page.goto(p.path);
    const href = await page.locator('link[rel="icon"]').getAttribute('href');
    expect(href).toBeTruthy();
    const response = await request.get(new URL(href!, page.url()).href);
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('image/svg+xml');
  });
}

for (const item of menu) {
  test(`the ${item.label} page keeps its title for screen readers but does not show it`, async ({ page }) => {
    await page.goto(`./${item.slug}/`);
    const title = page.getByRole('heading', { level: 1, name: content[item.slug]?.heading ?? item.label });
    await expect(title).toHaveCount(1);
    const box = (await title.boundingBox())!;
    expect(box.width * box.height).toBeLessThanOrEqual(1);
  });
}

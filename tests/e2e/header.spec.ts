import { test, expect } from '@playwright/test';
import { menu } from '../../src/site/menu';
import { pinned, toBottom } from './helpers';

// A3: the masthead becomes one compact row pinned to the top once the company name has scrolled out of view.

test.describe('on a phone', () => {
  test.skip(({ viewport }) => !viewport || viewport.width >= 640, 'phones only');

  test('from the bottom of Estate Models every menu item can be reached without scrolling up', async ({ page }) => {
    await page.goto('./estate-models/');
    await toBottom(page);
    const head = await pinned(page);
    const box = (await head.boundingBox())!;
    expect(box.height).toBeLessThanOrEqual(48);
    const y = await page.evaluate(() => scrollY);
    const vw = page.viewportSize()!.width;
    for (const item of menu) {
      const link = head.getByRole('link', { name: item.label, exact: true });
      await link.evaluate((a) => a.scrollIntoView({ block: 'nearest', inline: 'nearest' }));
      const b = (await link.boundingBox())!;
      expect(b.x).toBeGreaterThanOrEqual(-1);
      expect(b.x + b.width).toBeLessThanOrEqual(vw + 1);
      expect(b.y + b.height).toBeLessThanOrEqual(48);
      expect(await page.evaluate(() => scrollY)).toBe(y);
    }
    await head.getByRole('link', { name: 'About', exact: true }).click();
    await expect(page).toHaveURL(/\/about\/$/);
  });

  test('the compact row shows the current page\'s link', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('./estate-models/');
    await toBottom(page);
    const current = page.locator('.masthead [aria-current="page"]');
    await pinned(page);
    const b = (await current.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(0);
    expect(b.x + b.width).toBeLessThanOrEqual(321);
  });


  test('links to headings and keyboard focus stop below the compact row', async ({ page }) => {
    await page.goto('./estate-models/');
    await expect(page.locator('html')).toHaveCSS('scroll-padding-top', '56px');
  });

  test.describe('with reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });
    test('the switch to the compact row is not animated', async ({ page }) => {
      await page.goto('./estate-models/');
      await toBottom(page);
      await expect(page.locator('.masthead')).toHaveCSS('animation-name', 'none');
    });
  });

});

test('on a desktop the menu is pinned in a compact row, keeping its place at the right', async ({ page, viewport }) => {
  test.skip(!viewport || viewport.width < 640, 'desktop only');
  await page.goto('./estate-models/');
  const lastLink = page.locator('.masthead .menu li:last-child a');
  const right = (await lastLink.boundingBox())!;
  await toBottom(page);
  const head = await pinned(page);
  expect((await head.boundingBox())!.height).toBeLessThanOrEqual(48);
  const inRow = (await lastLink.boundingBox())!;
  expect(Math.abs(inRow.x + inRow.width - (right.x + right.width))).toBeLessThanOrEqual(2);
  await page.evaluate(() => scrollTo(0, 0));
  await expect(head).not.toHaveAttribute('data-compact');
});

test('the company name leads home, from the full masthead and from the pinned row', async ({ page }) => {
  await page.goto('./about/');
  await page.locator('.masthead').getByRole('link', { name: 'Latent Data Networks' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
  await page.goto('./estate-models/');
  await toBottom(page);
  const head = await pinned(page);
  const name = head.getByRole('link', { name: 'Latent Data Networks' });
  const box = (await name.boundingBox())!;
  expect(box.width).toBeGreaterThan(20);
  expect(box.y + box.height).toBeLessThanOrEqual(48);
  await name.click();
  await expect(page.getByRole('heading', { level: 1, name: 'Navigating complexity' })).toBeVisible();
});

test('the menu pins as soon as the company name has scrolled out of view, and the full masthead returns at the top', async ({ page }) => {
  await page.goto('./estate-models/');
  const nameEnd = await page.locator('.masthead-name').evaluate((e) => e.getBoundingClientRect().bottom + scrollY);
  await page.evaluate((y) => scrollTo(0, y - 2), nameEnd);
  await expect(page.locator('.masthead')).not.toHaveAttribute('data-compact');
  await page.evaluate((y) => scrollTo(0, y + 2), nameEnd);
  await expect(page.locator('.masthead')).toHaveAttribute('data-compact', '');
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page.locator('.masthead')).not.toHaveAttribute('data-compact');
  await expect(page.locator('.masthead-name')).toBeVisible();
});

for (const path of ['./', './contact/']) {
  test(`${path} fits the window, with nothing to scroll`, async ({ page }) => {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight)).toBeLessThanOrEqual(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  });
}

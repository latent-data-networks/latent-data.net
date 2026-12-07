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

test('the T&B page scrolls only as far as its content, and has no WCAG 2.2 AA failures', async ({ page }) => {
  await page.goto(TB);
  const overflow = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  const content = await page.evaluate(() => { const m = document.querySelector('.tb-trial')!; return m.scrollHeight - m.clientHeight; });
  expect(overflow).toBeLessThanOrEqual(Math.max(0, content));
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

test('the blue and theme switches recolour the page, and every blue passes WCAG 2.2 AA in both themes', async ({ page }) => {
  await page.goto(TB);
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const blues = ['Firm blue', 'Brief navy', 'Deep navy', 'Oxford', 'Prussian', 'Ink blue', 'Steel navy', 'Royal', 'Cobalt'];
  const seen = new Set<string>();
  for (const theme of ['Light', 'Dark']) {
    await page.getByRole('button', { name: theme, exact: true }).click();
    for (const blue of blues) {
      await page.getByRole('button', { name: blue, exact: true }).click();
      await expect(page.getByRole('button', { name: blue, exact: true })).toHaveAttribute('aria-pressed', 'true');
      if (theme === 'Dark') seen.add(await ground());
      const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(results.violations, `${theme}, ${blue}`).toEqual([]);
    }
  }
  expect(seen.size).toBe(blues.length);
  // in the light theme the headline, partner name and role take the blue; the small print does not
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  await page.getByRole('button', { name: 'Oxford', exact: true }).click();
  const colour = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).color);
  for (const sel of ['.tb-trial-firm', '.tb-trial-hero', '.tb-trial-name', '.tb-trial-role']) expect(await colour(sel)).toBe('rgb(0, 33, 71)');
  expect(await colour('.tb-trial-footer')).not.toBe('rgb(0, 33, 71)');
  await page.getByRole('button', { name: 'Light', exact: true }).click();
  expect(await ground()).toBe('rgb(240, 239, 236)');
});

test('each preset sets its family of blues in their roles, passing WCAG 2.2 AA in both themes', async ({ page }) => {
  await page.goto(TB);
  const presets: [string, string, string, string][] = [
    // name, dark ground, light headings, light accent
    ['Oxford pair', 'rgb(0, 33, 71)', 'rgb(0, 33, 71)', 'rgb(0, 49, 83)'],
    ['Slate pair', 'rgb(30, 45, 68)', 'rgb(30, 45, 68)', 'rgb(43, 65, 98)'],
    ['Royal trio', 'rgb(9, 21, 46)', 'rgb(29, 60, 120)', 'rgb(35, 67, 154)'],
    ['Firm pair', 'rgb(27, 42, 74)', 'rgb(27, 42, 74)', 'rgb(39, 53, 107)'],
  ];
  const colour = (sel: string) => page.locator(sel).evaluate((e) => getComputedStyle(e).color);
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  for (const [name, dark, head, accent] of presets) {
    await page.getByRole('button', { name, exact: true }).click();
    await page.getByRole('button', { name: 'Light', exact: true }).click();
    expect(await colour('.tb-trial-hero')).toBe(head);
    expect(await colour('.tb-trial-firm')).toBe(accent);
    expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations, `${name}, light`).toEqual([]);
    await page.getByRole('button', { name: 'Dark', exact: true }).click();
    expect(await ground()).toBe(dark);
    expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations, `${name}, dark`).toEqual([]);
  }
  // picking a single blue puts the preset back to one blue in every role
  await page.getByRole('button', { name: 'Cobalt', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Single blue', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await ground()).toBe('rgb(35, 67, 154)');
});

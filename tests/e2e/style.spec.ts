import { test, expect } from '@playwright/test';

test('pages load nothing from other sites', async ({ page, baseURL }) => {
  const origin = new URL(baseURL!).origin;
  const elsewhere: string[] = [];
  page.on('request', (r) => {
    const url = r.url();
    if (!url.startsWith(origin) && !url.startsWith('data:')) elsewhere.push(url);
  });
  for (const path of ['./', './workbench/']) {
    await page.goto(path);
    await page.waitForLoadState('networkidle');
  }
  expect(elsewhere).toEqual([]);
});

test('the company name is set in Work Sans, served from the site', async ({ page }) => {
  await page.goto('./');
  await page.evaluate(() => document.fonts.ready);
  const loaded = await page.evaluate(() =>
    [...document.fonts].some((f) => f.family.includes('Work Sans Variable') && f.status === 'loaded'),
  );
  expect(loaded).toBe(true);
  await expect(page.locator('.masthead-name')).toHaveCSS('font-family', /Work Sans Variable/);
});

test('the workbench is not indexed, and no page links to it', async ({ page }) => {
  await page.goto('./workbench/');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  await page.goto('./');
  await expect(page.locator('a[href*="workbench"]')).toHaveCount(0);
});

test('every colour on the workbench is chosen from presets, never a colour picker', async ({ page }) => {
  await page.goto('./workbench/');
  for (const group of await page.locator('[data-group]').all()) {
    await group.click();
    await expect(page.locator('input[type="color"]')).toHaveCount(0);
  }
});

test('each group in the workbench menu shows its own controls, after values are changed', async ({ page }) => {
  await page.goto('./workbench/');
  await page.selectOption('select[data-key="stock"]', 'ivory');
  const groups = page.locator('[data-group]');
  const seen = new Set<string>();
  for (let i = 0; i < (await groups.count()); i++) {
    await groups.nth(i).click();
    await expect(groups.nth(i)).toHaveAttribute('aria-selected', 'true');
    seen.add((await page.locator('.ctl label span').first().textContent()) ?? '');
  }
  expect(seen.size).toBe(await groups.count());
});

test('the workbench can show the paper alone, with no text', async ({ page }) => {
  await page.goto('./workbench/');
  await page.getByRole('button', { name: 'Paper only' }).click();
  await expect(page.locator('[data-set="a"] .name')).toBeHidden();
  await page.getByRole('button', { name: 'Paper only' }).click();
  await expect(page.locator('[data-set="a"] .name')).toBeVisible();
});

test('the two faces are preloaded, and each font file is fetched once', async ({ page }) => {
  const fetched: string[] = [];
  page.on('request', (r) => { if (r.url().endsWith('.woff2')) fetched.push(new URL(r.url()).pathname); });
  await page.goto('./about/');
  await page.evaluate(() => document.fonts.ready);
  const preloads = await page.locator('link[rel="preload"][as="font"]').evaluateAll((ls) => ls.map((l) => new URL((l as HTMLLinkElement).href).pathname));
  expect(preloads).toHaveLength(2);
  expect(preloads.some((p) => p.includes('work-sans'))).toBe(true);
  expect(preloads.some((p) => p.includes('cormorant'))).toBe(true);
  for (const p of preloads) expect(fetched.filter((f) => f === p)).toHaveLength(1);
  expect(new Set(fetched).size).toBe(fetched.length);
});

test('moving between pages fades, carrying the name and menu across wherever they keep their shape', async ({ page }) => {
  await page.goto('./estate-models/');
  const rules = await page.evaluate(() => [...document.styleSheets].flatMap((s) => [...s.cssRules].map((r) => r.cssText)).join('\n'));
  expect(rules).toMatch(/@view-transition\s*\{\s*navigation: auto/);
  const name = page.locator('.masthead-name'), menu = page.locator('.masthead .menu');
  await expect(name).toHaveCSS('view-transition-name', 'masthead-name');
  await expect(menu).toHaveCSS('view-transition-name', 'masthead-menu');
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await expect(page.locator('.masthead')).toHaveAttribute('data-compact', '');
  // On phones the pinned row shares no shape with the full masthead, so it fades with the page instead.
  const carried = page.viewportSize()!.width >= 640 ? ['masthead-name', 'masthead-menu'] : ['none', 'none'];
  await expect(name).toHaveCSS('view-transition-name', carried[0]);
  await expect(menu).toHaveCSS('view-transition-name', carried[1]);
});

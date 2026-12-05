import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { menu } from '../../src/site/menu';

const pages = [{ label: 'home', path: './' }, ...menu.map((item) => ({ label: item.label, path: `./${item.slug}/` }))];

for (const p of pages) {
  test(`${p.label} page has no WCAG 2.2 AA failures`, async ({ page }) => {
    await page.goto(p.path);
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}

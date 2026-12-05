import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { menu } from '../../src/site/menu';

const pages = [{ label: 'home', path: './' }, ...menu.map((item) => ({ label: item.label, path: `./${item.slug}/` }))];

for (const p of pages) {
  test(`${p.label} page has no WCAG 2.2 AA failures`, async ({ page }) => {
    await page.goto(p.path);
    const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
    const results = await new AxeBuilder({ page }).withTags(tags).disableRules(['color-contrast']).analyze();
    expect(results.violations).toEqual([]);
    // The company name is a logotype, blind debossed; WCAG 1.4.3 sets no contrast minimum for logotypes.
    const contrast = await new AxeBuilder({ page }).withRules(['color-contrast']).exclude('.masthead-name').analyze();
    expect(contrast.violations).toEqual([]);
  });
}

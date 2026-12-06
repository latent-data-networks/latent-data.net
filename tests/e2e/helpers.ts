// Shared by the browser tests: the site's pages, and the steps several tests take.
import { expect, type Page } from '@playwright/test';
import { menu } from '../../src/site/menu';

// Every page in the main menu, with the home page first.
export const pages = [{ label: 'home', path: './' }, ...menu.map((item) => ({ label: item.label, path: `./${item.slug}/` }))];

export const toBottom = (page: Page) => page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));

// Waits until the masthead is the pinned row and has finished sliding in.
export async function pinned(page: Page) {
  const head = page.locator('.masthead');
  await expect(head).toHaveAttribute('data-compact', '');
  await expect.poll(async () => (await head.boundingBox())!.y).toBe(0);
  return head;
}

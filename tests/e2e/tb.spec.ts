import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { pages } from './helpers';

// The Taylor & Byrne demo: its own page, hidden, sharing nothing visual with LDN's site.
const TB = './preview/tb-rkipi4/';

// The theme, by the header's switch
async function setTheme(page: Page, theme: string) {
  const toggle = page.locator('header .tb-theme');
  const dark = (await toggle.getAttribute('aria-pressed')) === 'true';
  if (dark !== (theme === 'Dark')) await toggle.click();
}

// The page with its switches open, as on a wider screen, and the hero's network paused, so the tests of the switches
// do not share the processor with it
// The page opens on the LDN owner's starting values; the tests below start from each switch's base (its first option)
// unless they set their own, and one test checks the starting values themselves.
const BASES = { type: 'inter', hero: 'sans', blue: 'firm', preset: 'single', name: 'flat', namesize: 'standard', glow: 'subtle', points: 'standard', lines: 'faint', motion: 'moving', pin: 'on', short: 'closed', menu: 'plain', press: 'flat' };
test.beforeEach(async ({ page }) => {
  await page.addInitScript((b) => { for (const [k, v] of Object.entries(b)) if (!sessionStorage.getItem(`tb-${k}`)) sessionStorage.setItem(`tb-${k}`, v); }, BASES);
});

async function openPage(page: Page) {
  await page.goto(TB);
  await page.evaluate(() => { document.querySelector<HTMLDetailsElement>('.tb-review')!.open = true; });
  // pressed in place, so the page does not scroll to it under the open switches
  await page.locator('.tb-net-pause').evaluate((b: HTMLButtonElement) => b.click());
  await expect(page.locator('.tb-net-pause')).toHaveAttribute('aria-pressed', 'true');
}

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
  // where the page scrolls, the main column holds no slack: its last element ends at its bottom padding
  const { overflow, slack } = await page.evaluate(() => {
    const m = document.querySelector<HTMLElement>('.tb-trial')!, last = m.lastElementChild!;
    const pad = parseFloat(getComputedStyle(m).paddingBottom), lastMargin = parseFloat(getComputedStyle(last).marginBottom);
    return { overflow: document.documentElement.scrollHeight - innerHeight, slack: m.getBoundingClientRect().bottom - last.getBoundingClientRect().bottom - lastMargin - pad };
  });
  if (overflow > 0) expect(slack).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('the type trial switches the page between the five faces, each served from the site', async ({ page }) => {
  await openPage(page);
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
  test.setTimeout(90_000);
  await openPage(page);
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  const blues = ['Firm blue', 'Brief navy', 'Deep navy', 'Oxford', 'Prussian', 'Ink blue', 'Steel navy', 'Royal', 'Cobalt'];
  const seen = new Set<string>();
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    for (const blue of blues) {
      await page.getByRole('button', { name: blue, exact: true }).click();
      await expect(page.getByRole('button', { name: blue, exact: true })).toHaveAttribute('aria-pressed', 'true');
      if (theme === 'Dark') seen.add(await ground());
      const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
      expect(results.violations, `${theme}, ${blue}`).toEqual([]);
    }
  }
  expect(seen.size).toBe(blues.length);
  // in the light theme the name, partner name and role take the blue; the hero line is in ink; the small print is neither
  await setTheme(page, 'Light');
  await page.getByRole('button', { name: 'Oxford', exact: true }).click();
  const colour = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).color);
  for (const sel of ['.tb-firm', '.tb-trial-name', '.tb-trial-role']) expect(await colour(sel)).toBe('rgb(0, 33, 71)');
  expect(await colour('.tb-trial-hero')).toBe('rgb(27, 34, 48)');
  expect(await colour('.tb-footer')).not.toBe('rgb(0, 33, 71)');
  await setTheme(page, 'Light');
  expect(await ground()).toBe('rgb(240, 239, 236)');
});

test('each preset sets its family of blues in their roles, passing WCAG 2.2 AA in both themes', async ({ page }) => {
  test.setTimeout(90_000);
  await openPage(page);
  const presets: [string, string, string, string][] = [
    // name, dark ground, light headings, light accent
    ['Oxford pair', 'rgb(0, 33, 71)', 'rgb(0, 33, 71)', 'rgb(0, 49, 83)'],
    ['Slate pair', 'rgb(30, 45, 68)', 'rgb(30, 45, 68)', 'rgb(43, 65, 98)'],
    ['Royal trio', 'rgb(9, 21, 46)', 'rgb(29, 60, 120)', 'rgb(35, 67, 154)'],
    ['Firm pair', 'rgb(27, 42, 74)', 'rgb(27, 42, 74)', 'rgb(39, 53, 107)'],
  ];
  const colour = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).color);
  const ground = () => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor);
  for (const [name, dark, head, accent] of presets) {
    await page.getByRole('button', { name, exact: true }).click();
    await setTheme(page, 'Light');
    expect(await colour('.tb-trial-section h2')).toBe(head);
    expect(await colour('.tb-firm')).toBe(accent);
    expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations, `${name}, light`).toEqual([]);
    await setTheme(page, 'Dark');
    expect(await ground()).toBe(dark);
    expect((await new AxeBuilder({ page }).withRules(['color-contrast']).analyze()).violations, `${name}, dark`).toEqual([]);
  }
  // picking a single blue puts the preset back to one blue in every role
  await page.getByRole('button', { name: 'Cobalt', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Single blue', exact: true })).toHaveAttribute('aria-pressed', 'true');
  expect(await ground()).toBe('rgb(35, 67, 154)');
});

test('every role in the type table has its size and weight, in whole pixels, at 390 px and 1440 px, the same in every face', async ({ page }) => {
  await openPage(page);
  // role: element, [size at 390, size at 1440], weight (WP-05 W-13)
  const roles: [string, string, [number, number], number][] = [
    ['hero', '.tb-trial-hero', [44, 88], 400],
    ['section heading', '.tb-services h2', [24, 30], 700],
    ['firm name', 'header .tb-firm', [20, 24], 500],
    ['subheading', '.tb-trial-name', [19, 21], 700],
    ['body', '.tb-trial-body', [17, 19], 400],
    ['secondary text', '.tb-services-option[data-layout="vertical"] .tb-service p', [15, 16], 400],
    ['label', '.tb-trial-role', [14, 15], 600],
    ['small print', '.tb-footer', [13, 14], 400],
  ];
  for (const [w, width] of [[0, 390], [1, 1440]] as const) {
    await page.setViewportSize({ width, height: 900 });
    for (const face of ['Inter', 'Onest', 'Host Grotesk', 'Sora', 'Lexend']) {
      await page.getByRole('button', { name: face, exact: true }).click();
      const looks = await page.evaluate((sels) => sels.map((s) => {
        const c = getComputedStyle(document.querySelector(s)!);
        return { size: parseFloat(c.fontSize), weight: Number(c.fontWeight), adjust: c.fontSizeAdjust };
      }), roles.map((r) => r[1]));
      looks.forEach((l, i) => {
        const [name, , sizes, weight] = roles[i];
        expect(l.size, `${face} ${width}: ${name} size`).toBe(sizes[w]);
        expect(l.weight, `${face} ${width}: ${name} weight`).toBe(weight);
        expect(l.adjust, `${face} ${width}: ${name}`).toContain('0.55');
      });
    }
  }
});

test('the header carries the firm name and the menu; the switches start closed on phones and open on wider screens', async ({ page, isMobile }) => {
  await page.goto(TB);
  await expect(page.locator('header .tb-firm')).toHaveText('Taylor & Byrne');
  await expect(page.locator('header .tb-menu li')).toHaveText(['Home', 'The Firm', 'Services', 'Contact Us', 'Find Us']);
  expect(await page.locator('.tb-review').evaluate((d: HTMLDetailsElement) => d.open)).toBe(!isMobile);
  // on a phone the header fits the width, with nothing running off the side
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
});

test('the name and menu treatments switch; the menu keeps its contrast in gold and debossed, in both themes', async ({ page }) => {
  test.setTimeout(90_000);
  await openPage(page);
  const shadow = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).textShadow);
  for (const [button, sel] of [['Debossed name', '.tb-firm'], ['Blind name', '.tb-firm'], ['Debossed menu', 'header .tb-menu'], ['Blind menu', 'header .tb-menu']]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    expect(await shadow(sel), button).toContain('-1px');
  }
  await page.getByRole('button', { name: 'Flat name', exact: true }).click();
  expect(await shadow('.tb-firm')).toBe('none');
  // gold and inked deboss are text that passes; the name is a logotype, with no contrast minimum
  await page.getByRole('button', { name: 'Gold', exact: true }).click();
  await page.getByRole('button', { name: 'Debossed menu', exact: true }).click();
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    for (const blue of ['Firm blue', 'Cobalt', 'Deep navy']) {
      await page.getByRole('button', { name: blue, exact: true }).click();
      const results = await new AxeBuilder({ page }).withRules(['color-contrast']).exclude('.tb-firm').analyze();
      expect(results.violations, `${theme}, ${blue}`).toEqual([]);
    }
  }
});

test('the firm name grows at each size, stays clear of the partner name, and never wraps, in the widest face', async ({ page }) => {
  await openPage(page);
  await page.getByRole('button', { name: 'Lexend', exact: true }).click();
  const size = (sel: string) => page.locator(sel).first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize));
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    let last = 0;
    for (const s of ['Standard', 'Large', 'Largest']) {
      await page.getByRole('button', { name: s, exact: true }).click();
      await page.evaluate(() => document.fonts.ready);
      const firm = await size('.tb-firm');
      expect(firm, `${s} at ${width}`).toBeGreaterThanOrEqual(last);
      last = firm;
      // one line: the name's box is no taller than one line of it
      const h = await page.locator('.tb-firm').evaluate((e) => e.getBoundingClientRect().height / parseFloat(getComputedStyle(e).fontSize));
      expect(h, `${s} at ${width}`).toBeLessThan(2);
      if (s !== 'Standard' && width !== 320) expect(firm / (await size('.tb-trial-name')), `${s} at ${width}`).toBeGreaterThanOrEqual(1.15);
    }
  }
});

test('the header pins once the firm name leaves view, without moving the page, and fits the width', async ({ page }) => {
  await openPage(page);
  const pinned = () => page.evaluate(() => getComputedStyle(document.querySelector('.tb-pin')!).visibility === 'visible');
  expect(await pinned()).toBe(false);
  const top = await page.locator('.tb-trial-hero').evaluate((e) => e.getBoundingClientRect().top + scrollY);
  await page.evaluate(() => scrollTo(0, 400));
  await expect.poll(pinned).toBe(true);
  // nothing below moved when the row appeared
  expect(await page.locator('.tb-trial-hero').evaluate((e) => e.getBoundingClientRect().top + scrollY)).toBe(top);
  // the row is opaque, with links and focus stopping below it
  expect(await page.locator('.tb-pin').evaluate((e) => getComputedStyle(e).backgroundColor)).not.toContain('0)');
  expect(await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))).toBeGreaterThanOrEqual(await page.locator('.tb-pin').evaluate((e) => e.getBoundingClientRect().height));
  // back at the top, the row goes
  await page.evaluate(() => scrollTo(0, 0));
  await expect.poll(pinned).toBe(false);
  // switched off, it never shows
  await page.getByRole('button', { name: 'No pin', exact: true }).click();
  await page.evaluate(() => scrollTo(0, 400));
  await page.waitForTimeout(400);
  expect(await pinned()).toBe(false);
});

test('the pinned row shows the full name on wider screens, and on phones T&B, T & B or the full name, never running off the side', async ({ page }) => {
  await openPage(page);
  await page.evaluate(() => scrollTo(0, 400));
  const shown = () => page.locator('.tb-pin-name').evaluate((e) => (e as HTMLElement).innerText.trim());
  for (const [button, text] of [['T&B', 'T&B'], ['T & B', 'T & B'], ['Full name', 'TAYLOR & BYRNE']]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      expect(await shown(), `${button} at ${width}`).toBe(width < 640 ? text : 'TAYLOR & BYRNE');
      // the name in the row stands clearly above the menu: at least 1.25 times its size, in the same face
      const sizes = await page.locator('.tb-pin').evaluate((e) => {
        const name = e.querySelector('.tb-pin-name')!, item = e.querySelector('.tb-menu li')!;
        const vis = [...name.querySelectorAll(':scope > span')].find((x) => getComputedStyle(x).display !== 'none')!;
        return { name: parseFloat(getComputedStyle(name).fontSize), menu: parseFloat(getComputedStyle(item).fontSize), nameH: vis.getBoundingClientRect().height, menuH: item.getBoundingClientRect().height };
      });
      // the full name on the smallest phones is held to the row's width, so its margin over the menu is smaller there
      expect(sizes.name / sizes.menu, `${button} at ${width}`).toBeGreaterThanOrEqual(button === 'Full name' && width < 360 ? 1.15 : 1.25);
      // let the resize settle: layout, then the observer that marks the menu's faded ends
      await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
      const r = await page.locator('.tb-pin').evaluate((e) => ({ right: e.getBoundingClientRect().right, name: e.querySelector('.tb-pin-name')!.getBoundingClientRect().right, menu: e.querySelector('.tb-pin-menu')!.getBoundingClientRect() }));
      expect(r.right, `${button} at ${width}`).toBeLessThanOrEqual(width);
      expect(r.menu.left, `${button} at ${width}`).toBeGreaterThanOrEqual(r.name);
      expect(r.menu.right, `${button} at ${width}`).toBeLessThanOrEqual(width);
      // at rest the menu's start is unfaded; where it runs on, its far end fades
      await expect.poll(() => page.locator('.tb-pin-menu').evaluate((e) => e.classList.contains('more-before')), `${button} at ${width}`).toBe(false);
      await expect.poll(() => page.locator('.tb-pin-menu').evaluate((e) => e.classList.contains('more-after') === e.scrollWidth > e.clientWidth + 1), `${button} at ${width}`).toBe(true);
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  }
});

test('the theme follows the device until chosen, is set before the page paints, and the choice is kept', async ({ page }) => {
  // the device's dark setting, with no saved choice
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto(TB);
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await expect(page.locator('header .tb-theme')).toHaveAttribute('aria-pressed', 'true');
  // the theme is set by a script in the head, ahead of the stylesheet's first use in the body
  expect(await page.evaluate(() => [...document.head.querySelectorAll('script')].some((s) => s.textContent!.includes('tb-theme')))).toBe(true);
  // a choice, by keyboard, overrides the device and survives a reload
  await page.locator('header .tb-theme').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('header .tb-theme')).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  expect(await page.evaluate(() => document.documentElement.dataset.theme ?? 'light')).toBe('light');
  await expect(page.getByRole('button', { name: 'Dark theme' }).first()).toHaveAttribute('aria-pressed', 'false');
});

test('the switch also works from the pinned row, at its end on phones too, and is out of the tab order while the row is hidden', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(TB);
  await page.evaluate(() => scrollTo(0, 600));
  await expect.poll(() => page.locator('.tb-pin').evaluate((e) => getComputedStyle(e).visibility)).toBe('visible');
  const ends = await page.locator('.tb-pin').evaluate((e) => {
    const t = e.querySelector('.tb-theme')!.getBoundingClientRect(), m = e.querySelector('.tb-pin-menu')!.getBoundingClientRect();
    return { visible: t.width > 0, after: t.left >= m.right - 1, inside: t.right <= innerWidth };
  });
  expect(ends).toEqual({ visible: true, after: true, inside: true });
  await page.goto(TB);
  const pinToggle = page.locator('.tb-pin .tb-theme');
  expect(await pinToggle.evaluate((e) => getComputedStyle(e).visibility)).toBe('hidden');
  await page.evaluate(() => scrollTo(0, 600));
  await expect.poll(() => pinToggle.evaluate((e) => getComputedStyle(e).visibility)).toBe('visible');
  await pinToggle.click();
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  await expect(page.locator('header .tb-theme')).toHaveAttribute('aria-pressed', 'true');
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('the switch sits at the end of the menu, level with it, wrapping with it under the name, and the header no taller', async ({ page }) => {
  for (const width of [320, 390, 700, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.goto(TB);
    const r = await page.evaluate(() => {
      const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
      return { header: box('.tb-header'), firm: box('header .tb-firm'), menu: box('header .tb-menu-clip'), toggle: box('header .tb-theme') };
    });
    const wraps = r.menu.top > r.firm.bottom - 1;
    if (wraps) expect(Math.round(r.menu.left), `${width}`).toBe(Math.round(r.header.left));
    // the switch: after the menu, at the header's right edge, centred on the menu's lines, and small
    expect(r.toggle.left, `${width}`).toBeGreaterThanOrEqual(r.menu.right);
    expect(r.toggle.left - r.menu.right, `${width}`).toBeLessThanOrEqual(14);
    expect(r.toggle.right, `${width}`).toBeLessThanOrEqual(r.header.right + 1);
    expect(Math.abs((r.toggle.top + r.toggle.bottom) / 2 - (r.menu.top + r.menu.bottom) / 2), `${width}`).toBeLessThanOrEqual(2);
    expect(r.toggle.width, `${width}`).toBeLessThanOrEqual(32);
    // the header ends with its name and menu: the switch adds no height
    expect(r.header.bottom - Math.max(r.firm.bottom, r.menu.bottom), `${width}`).toBeLessThanOrEqual(1);
  }
});

// The network hero (C2.1)
const snapshot = (page: Page) => page.locator('.tb-net').evaluate((c: HTMLCanvasElement) => c.toDataURL());

test('the network hero draws and moves behind the hero line, and the pause control stops it', async ({ page }) => {
  await page.goto(TB);
  await expect(page.locator('.tb-hero .tb-trial-hero')).toHaveText('Navigating complexity');
  const blank = await page.evaluate(() => { const c = document.createElement('canvas'); const n = document.querySelector<HTMLCanvasElement>('.tb-net')!; c.width = n.width; c.height = n.height; return c.toDataURL(); });
  const a = await snapshot(page);
  expect(a).not.toBe(blank);
  await page.waitForTimeout(500);
  expect(await snapshot(page)).not.toBe(a);
  const pause = page.locator('.tb-net-pause');
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'true');
  await expect(pause).toHaveAccessibleName('Play the background motion');
  const held = await snapshot(page);
  await page.waitForTimeout(500);
  expect(await snapshot(page)).toBe(held);
  await pause.click();
  await expect(pause).toHaveAttribute('aria-pressed', 'false');
});

test('with reduced motion the network is drawn once, still, with no pause control', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(TB);
  await page.waitForTimeout(200);
  const a = await snapshot(page);
  await page.waitForTimeout(500);
  expect(await snapshot(page)).toBe(a);
  await expect(page.locator('.tb-net-pause')).toBeHidden();
});

test('the network takes its colours from the theme and the blue, lets vertical swipes scroll, and the page declares each theme to the browser', async ({ page }) => {
  await page.goto(TB);
  const vars = () => page.locator('.tb-hero').evaluate((e) => { const s = getComputedStyle(e); return [s.getPropertyValue('--tb-net-point').trim(), s.getPropertyValue('--tb-net-glow').trim()]; });
  const light = await vars();
  await setTheme(page, 'Dark');
  const dark = await vars();
  expect(dark).not.toEqual(light);
  expect(await page.locator('.tb-hero').evaluate((e) => getComputedStyle(e).touchAction)).toBe('pan-y');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('dark');
  await setTheme(page, 'Light');
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toMatch(/only/);
});

test('the network stops drawing while the hero is out of view', async ({ page }) => {
  await page.goto(TB);
  // the page settles (fonts in, starting values applied) before it is scrolled
  await page.evaluate(async () => { await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); });
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  // the observer reports the hero out of view a frame or more after the scroll, later on a loaded machine: wait until
  // two snapshots match, then check it stays still
  await expect.poll(async () => {
    const before = await snapshot(page);
    await page.waitForTimeout(150);
    return (await snapshot(page)) === before;
  }, { timeout: 10_000 }).toBe(true);
  const a = await snapshot(page);
  await page.waitForTimeout(500);
  expect(await snapshot(page)).toBe(a);
});

test('the network spans the full width of the window, with the text column unchanged', async ({ page }) => {
  for (const width of [390, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(TB);
    const r = await page.evaluate(() => {
      const net = document.querySelector('.tb-net')!.getBoundingClientRect(), copy = document.querySelector('.tb-hero-copy')!.getBoundingClientRect();
      const header = document.querySelector('.tb-header')!.getBoundingClientRect();
      return { left: net.left, right: net.right, page: document.documentElement.clientWidth, copyLeft: copy.left, headerLeft: header.left, over: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    expect(Math.round(r.left), `${width}`).toBe(0);
    expect(Math.round(r.right), `${width}`).toBe(r.page);
    expect(Math.round(r.copyLeft), `${width}`).toBe(Math.round(r.headerLeft));
    expect(r.over, `${width}`).toBeLessThanOrEqual(0);
  }
});

test('the glow, points and lines switches change the network', async ({ page }) => {
  await openPage(page);
  const shot = () => snapshot(page);
  let last = await shot();
  for (const [button, check] of [['Fewer', 'points'], ['No lines', 'lines'], ['Strong', 'glow']]) {
    await page.getByRole('button', { name: button, exact: true }).click();
    await expect(page.getByRole('button', { name: button, exact: true })).toHaveAttribute('aria-pressed', 'true');
    const now = await shot();
    expect(now, `${button} (${check})`).not.toBe(last);
    last = now;
  }
});

test('open on a phone, the switches take no more than half the window, and the header stays in reach', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openPage(page);
  const h = await page.locator('.tb-review').evaluate((e) => e.getBoundingClientRect().height);
  expect(h).toBeLessThanOrEqual(844 * 0.5);
  await setTheme(page, 'Dark');
  expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
});

test('on every screen the hero runs up behind the header, its line held steady as the header wraps', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(TB);
  // the hero's network is paused, as in the photograph test, so that on a slow machine its frames do not hold up the
  // header's measurement; and each check waits until that measurement matches the header, after every resize too
  await page.locator('.tb-net-pause').evaluate((b: HTMLButtonElement) => b.click());
  await expect(page.locator('.tb-net-pause')).toHaveAttribute('aria-pressed', 'true');
  // waits until the page has measured the header as it now is, the value the hero's place is set from
  const settled = () => page.waitForFunction(() => {
    const h = document.querySelector<HTMLElement>('.tb-header')!;
    return document.documentElement.style.getPropertyValue('--tb-header-end') === `${h.offsetTop + h.offsetHeight}px`;
  });
  const at = () => page.evaluate(() => ({
    hero: document.querySelector('.tb-hero')!.getBoundingClientRect().top + scrollY,
    line: document.querySelector('.tb-trial-hero')!.getBoundingClientRect().top + scrollY,
    headerEnd: document.querySelector('.tb-header')!.getBoundingClientRect().bottom + scrollY,
  }));
  const wide = await at();
  expect(wide.hero).toBeLessThanOrEqual(1);
  expect(wide.line).toBeGreaterThan(wide.headerEnd);
  // the largest name makes the header taller at 760 px; the line keeps its place
  for (const width of [1440, 1200, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await settled();
    const a = await at();
    await page.evaluate(() => { document.documentElement.dataset.namesize = 'largest'; });
    await settled();
    const b = await at();
    expect(Math.abs(b.line - a.line), `${width}`).toBeLessThanOrEqual(1);
    expect(b.line, `${width}`).toBeGreaterThan(b.headerEnd);
    await page.evaluate(() => { delete document.documentElement.dataset.namesize; });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(100);
  for (const [width, height] of [[390, 844], [320, 568], [600, 900]]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(100);
    const phone = await at();
    expect(phone.hero, `${width}`).toBeLessThanOrEqual(1);
    expect(phone.line, `${width}`).toBeGreaterThan(phone.headerEnd);
  }
});

test('the footer carries the regulatory details, each marked as a placeholder, and keeps its contrast in both themes', async ({ page }) => {
  await openPage(page);
  const footer = page.locator('.tb-footer');
  for (const text of ['SRA number', 'registration number', 'registered office', 'Complaints procedure', 'Prices and services', 'SRA digital badge']) {
    await expect(footer.getByText(`[${text}]`)).toBeVisible();
  }
  expect(await footer.locator('a').count()).toBe(0);
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    const results = await new AxeBuilder({ page }).include('.tb-footer').withRules(['color-contrast']).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});

test('the partners are a grid of cards: one column on phones, several across on wider screens, every frame the same shape', async ({ page }) => {
  await openPage(page);
  const cards = page.locator('.tb-partner');
  await expect(cards).toHaveCount(3);
  await expect(cards.nth(0).getByText('Serena Byrne', { exact: true })).toBeVisible();
  await expect(cards.nth(1).getByText('Nicholas Taylor', { exact: true })).toBeVisible();
  await expect(cards.nth(2).getByText('Michael Stefanou', { exact: true })).toBeVisible();
  for (const n of [0, 1]) await expect(cards.nth(n).getByText('Founding Partner', { exact: true })).toBeVisible();
  await expect(cards.nth(2).getByText('Senior Associate', { exact: true })).toBeVisible();
  for (const n of [0, 1, 2]) await expect(cards.nth(n).locator('.tb-partner-bio')).toBeVisible();
  // each card shows its photograph, with the partner's name as its text, or a marked empty frame
  for (let n = 0; n < 3; n++) {
    const card = cards.nth(n), img = card.locator('.tb-partner-photo img');
    if (await img.count()) await expect(img).toHaveAttribute('alt', (await card.locator('.tb-trial-name').textContent())!);
    else await expect(card.getByText('[Photograph]')).toBeVisible();
  }
  const layout = () => page.evaluate(() => {
    const boxes = [...document.querySelectorAll('.tb-partner-photo')].map((f) => f.getBoundingClientRect());
    return {
      columns: new Set(boxes.map((b) => Math.round(b.left))).size,
      ratios: boxes.map((b) => b.width / b.height),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  for (const [width, columns] of [[390, 1], [320, 1], [768, 3], [1440, 3]] as const) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    const l = await layout();
    expect(l.columns, `${width}`).toBe(columns);
    for (const r of l.ratios) expect(r, `${width}`).toBeCloseTo(0.8, 1);
    expect(l.overflow, `${width}`).toBe(false);
  }
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    const results = await new AxeBuilder({ page }).include('.tb-partners').withRules(['color-contrast']).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});

test('resizing the window keeps the network\'s shape, stretched to the new size, rather than making a new one', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(TB);
  const shape = () => page.locator('.tb-net').getAttribute('data-shape');
  await expect.poll(shape).toBe('1');
  for (let width = 1400; width >= 700; width -= 50) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(30);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(200);
  expect(await shape()).toBe('1');
});

test('the hero line switches between the type and three serifs, each served from the site, fitting the width, the name and menu unchanged', async ({ page }) => {
  await openPage(page);
  const face = () => page.locator('.tb-trial-hero').evaluate((e) => getComputedStyle(e).fontFamily);
  const menu = () => page.locator('.tb-firm').evaluate((e) => getComputedStyle(e).fontFamily);
  expect(await face()).toBe(await menu());
  for (const [label, family] of [['EB Garamond', 'EB Garamond Variable'], ['Newsreader', 'Newsreader Variable'], ['Fraunces', 'Fraunces Variable']]) {
    await page.locator('[data-switch="hero"]', { hasText: label }).click();
    expect(await face()).toContain(family);
    expect(await menu()).toContain('Inter');
    await expect.poll(() => page.evaluate((f) => document.fonts.check(`40px "${f}"`), family)).toBe(true);
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(50);
      const fits = await page.locator('.tb-trial-hero').evaluate((e) => e.scrollWidth <= e.clientWidth && document.documentElement.scrollWidth <= innerWidth);
      expect(fits, `${label} at ${width}`).toBe(true);
    }
  }
});

test('a new visit opens on the starting values, the name and menu flat on the light theme, the name blind and the menu debossed on the dark, following the theme until chosen', async ({ page }) => {
  await page.addInitScript(() => { if (!sessionStorage.getItem('tb-keep')) for (const k of Object.keys(sessionStorage)) if (k.startsWith('tb-') && k !== 'tb-switches') sessionStorage.removeItem(k); });
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto(TB);
  const attrs = () => page.evaluate(() => ({ ...document.documentElement.dataset }));
  const light = await attrs();
  expect(light).toMatchObject({ type: 'lexend', hero: 'newsreader', namesize: 'largest', glow: 'medium', menu: 'gold' });
  expect(light.name).toBeUndefined();
  expect(light.press).toBeUndefined();
  expect(light.blue).toBeUndefined();
  await page.locator('.tb-header .tb-theme').click();
  await expect.poll(async () => (await attrs()).name).toBe('blind');
  expect((await attrs()).press).toBe('deboss');
  await page.locator('.tb-header .tb-theme').click();
  await expect.poll(async () => (await attrs()).name).toBeUndefined();
  // once picked by hand, a switch keeps its value through a change of theme
  await page.evaluate(() => { document.querySelector<HTMLDetailsElement>('.tb-review')!.open = true; });
  await page.locator('[data-switch="name"][data-value="deboss"]').evaluate((b: HTMLButtonElement) => b.click());
  await page.locator('.tb-header .tb-theme').click();
  await expect.poll(async () => (await attrs()).theme).toBe('dark');
  expect((await attrs()).name).toBe('deboss');
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});

test('on the light theme the hero line is in ink, set apart from the blue name; on the dark it stays in the heading colour', async ({ page }) => {
  await openPage(page);
  const colour = (sel: string) => page.locator(sel).first().evaluate((e) => getComputedStyle(e).color);
  await setTheme(page, 'Light');
  expect(await colour('.tb-trial-hero')).toBe('rgb(27, 34, 48)');
  expect(await colour('.tb-trial-hero')).not.toBe(await colour('.tb-firm'));
  await setTheme(page, 'Dark');
  expect(await colour('.tb-trial-hero')).toBe(await colour('.tb-trial-section h2'));
});

test('on wider screens each name, role and biography starts level with its neighbours in the same row', async ({ page }) => {
  await openPage(page);
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(100);
    const rows = await page.locator('.tb-partner').evaluateAll((cards) => {
      const top = (c: Element, s: string) => { const e = c.querySelector(s); return e ? Math.round(e.getBoundingClientRect().top) : null; };
      const byRow = new Map<number, { name: number | null; role: number | null; bio: number | null }[]>();
      for (const c of cards) { const r = Math.round(c.getBoundingClientRect().top); byRow.set(r, [...(byRow.get(r) ?? []), { name: top(c, '.tb-trial-name'), role: top(c, '.tb-trial-role'), bio: top(c, '.tb-partner-bio') }]); }
      return [...byRow.values()];
    });
    for (const row of rows) for (const key of ['name', 'role', 'bio'] as const) {
      const tops = row.map((c) => c[key]).filter((t): t is number => t !== null);
      expect(new Set(tops).size, `${width}: ${key}`).toBeLessThanOrEqual(1);
    }
  }
});

test('each photograph is served at least as wide as its frame needs at the screen\'s density', async ({ browser }) => {
  for (const [width, dpr] of [[1440, 1], [1440, 2], [1024, 1], [768, 2], [390, 3]]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: dpr });
    const page = await ctx.newPage();
    await page.goto(TB);
    // the hero's network paused, as in the other tests, so that drawing it does not slow every scroll
    await page.locator('.tb-net-pause').evaluate((b: HTMLButtonElement) => b.click());
    await expect(page.locator('.tb-net-pause')).toHaveAttribute('aria-pressed', 'true');
    const imgs = page.locator('.tb-partner-photo img');
    const n = await imgs.count();
    for (let i = 0; i < n; i++) {
      const img = imgs.nth(i);
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((e: HTMLImageElement) => e.complete && e.naturalWidth > 0)).toBe(true);
      // the file chosen, by its width in the srcset (naturalWidth reports the width the srcset scales it to)
      const [need, got] = await img.evaluate((e: HTMLImageElement) => {
        const file = new URL(e.currentSrc).pathname;
        const entry = e.srcset.split(',').map((x) => x.trim().split(/\s+/)).find(([u]) => new URL(u, location.href).pathname === file);
        return [e.getBoundingClientRect().width * devicePixelRatio, entry ? parseInt(entry[1], 10) : 0];
      });
      expect(got, `${width} at ${dpr}x`).toBeGreaterThanOrEqual(Math.min(need, 960) * 0.98);
    }
    await ctx.close();
  }
});

test('the hero fills the first screen, with the people below the fold, at every size', async ({ page }) => {
  for (const [width, height] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [2560, 1440]]) {
    await page.setViewportSize({ width, height });
    await page.goto(TB);
    const r = await page.evaluate(() => ({ heroBottom: document.querySelector('.tb-hero')!.getBoundingClientRect().bottom, people: document.querySelector('.tb-partners')!.getBoundingClientRect().top, h: innerHeight }));
    expect(Math.abs(r.heroBottom - r.h), `${width}x${height}`).toBeLessThanOrEqual(1);
    expect(r.people, `${width}x${height}`).toBeGreaterThanOrEqual(r.h);
  }
});

// The services (WP-05): each layout is its own labelled copy of the ten services, one under the other, each copy a set
// of details elements sharing one name of its own.
const SERVICES = ['Corporate and commercial', 'Disputes and litigation', 'Private wealth and trusts', 'International trade', 'Intellectual property', 'Charities and not-for-profits', 'Real estate', 'Employment', 'Business immigration', 'Wills and estates'];
const LAYOUTS = ['Option 1: vertical accordion', 'Option 2: horizontal accordion', 'Option 3: expanding grid'];
const GROUPED = 'Option 4: grouped horizontal accordion';
const INDEX = 'Option 5: index tabs';
const INDEX_TOP = 'Option 6: index tabs along the top';
const option = (page: Page, name: string) => page.getByRole('region', { name });

test('the services show every layout one under the other, labelled, with every name visible and its text closed', async ({ page }) => {
  await openPage(page);
  await expect(page.locator('.tb-services-option h3')).toHaveText([...LAYOUTS, GROUPED, INDEX, INDEX_TOP]);
  for (const name of LAYOUTS) {
    const o = option(page, name);
    await expect(o.locator('summary')).toHaveText(SERVICES);
    for (const s of await o.locator('summary').all()) await expect(s).toBeVisible();
    if (name === LAYOUTS[2]) await expect(o.locator('details[open]')).toHaveCount(1);
    else await expect(o.locator('details p').first()).toBeHidden();
  }
});

for (const name of LAYOUTS) {
  test(`${name}: an open service passes WCAG 2.2 AA in both themes, with nothing wider than the page`, async ({ page }) => {
    await openPage(page);
    const o = option(page, name);
    await o.locator('summary').nth(2).click();
    await expect(o.locator('details p').nth(2)).toBeVisible();
    for (const theme of ['Light', 'Dark']) {
      await setTheme(page, theme);
      // measured once any fade has finished, not halfway through it
      await page.evaluate(() => Promise.all([...document.querySelectorAll('.tb-services p')].flatMap((el) => el.getAnimations().map((a) => a.finished))));
      const results = await new AxeBuilder({ page }).include('.tb-services').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      expect(results.violations, theme).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), theme).toBe(true);
    }
  });

  if (name !== LAYOUTS[2]) test(`${name}: opening a service closes the one that was open, by pointer and by keyboard`, async ({ page }) => {
    await openPage(page);
    const items = option(page, name).locator('.tb-service');
    await items.nth(0).locator('summary').click();
    await items.nth(3).locator('summary').click();
    await expect(items.nth(3)).toHaveAttribute('open', '');
    await expect(items.nth(0)).not.toHaveAttribute('open', '');
    await items.nth(7).locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(items.nth(7)).toHaveAttribute('open', '');
    await expect(items.nth(3)).not.toHaveAttribute('open', '');
    await page.keyboard.press('Space');
    await expect(items.locator('[open]')).toHaveCount(0);
  });
}

test('the Services switch shows or hides each layout on its own, all shown at first, and keeps the choice for the visit', async ({ page }) => {
  await openPage(page);
  const row = page.getByRole('group', { name: 'Services shown' });
  const button = (i: number) => row.getByRole('button').nth(i);
  for (let i = 0; i < LAYOUTS.length; i++) {
    await expect(button(i)).toHaveAttribute('aria-pressed', 'true');
    await expect(option(page, LAYOUTS[i])).toBeVisible();
  }
  await button(0).click();
  await expect(button(0)).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('.tb-services-option').first()).toBeHidden();
  await expect(option(page, LAYOUTS[1])).toBeVisible();
  await page.reload();
  await page.evaluate(() => { document.querySelector<HTMLDetailsElement>('.tb-review')!.open = true; });
  await expect(page.locator('.tb-services-option').first()).toBeHidden();
  await expect(button(0)).toHaveAttribute('aria-pressed', 'false');
  await button(0).click();
  await expect(option(page, LAYOUTS[0])).toBeVisible();
});

test('opening a service in one layout leaves the others as they were', async ({ page }) => {
  await openPage(page);
  const [v, h, g] = LAYOUTS.map((n) => option(page, n).locator('.tb-service'));
  await v.nth(1).locator('summary').click();
  await h.nth(4).locator('summary').click();
  await g.nth(6).locator('summary').click();
  await expect(v.nth(1)).toHaveAttribute('open', '');
  await expect(h.nth(4)).toHaveAttribute('open', '');
  await expect(g.nth(6)).toHaveAttribute('open', '');
});

test('the horizontal accordion is a row at every width: every strip at least 24px, every name and the open text whole, and on phones the row reaching to 4px from each edge of the screen', async ({ page }) => {
  await openPage(page);
  const o = option(page, LAYOUTS[1]), list = o.locator('.tb-service-list'), cards = o.locator('.tb-service');
  await expect(list).toHaveCSS('display', 'flex');
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).locator('summary').click();
    await expect(cards.nth(i)).toHaveAttribute('open', '');
    await page.waitForTimeout(400);
    const bad = await o.evaluate((sec, i) => {
      const out: string[] = [], box = sec.getBoundingClientRect(), ds = [...sec.querySelectorAll('.tb-service')];
      const whole = (el: Element, edge: DOMRect) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].every((x) => x.right <= edge.right + 1 && x.left >= edge.left - 1 && x.bottom <= edge.bottom + 1); };
      ds.forEach((d, k) => { const s = d.querySelector('summary')!, sr = s.getBoundingClientRect(); if (sr.width < 23.5) out.push(`strip ${k} is ${sr.width}px`); if (!whole(s, sr)) out.push(`name ${k} cut`); });
      const p = ds[i].querySelector('p')!; if (!whole(p, ds[i].getBoundingClientRect())) out.push('open text cut');
      const row = sec.querySelector('.tb-service-list')!.getBoundingClientRect(); if (innerWidth < 600 && (Math.abs(row.left - 4) > 1 || Math.abs(innerWidth - 4 - row.right) > 1)) out.push(`row from ${row.left} to ${row.right}`); if (innerWidth >= 600 && row.right > box.right + 1) out.push('row wider than the section');
      return out;
    }, i);
    expect(bad, `service ${i} open`).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the grouped accordion keeps one group open, lists every service once under its group, and nothing is cut off or wider than the screen', async ({ page }) => {
  await openPage(page);
  const o = option(page, GROUPED), groups = o.locator('.tb-service');
  await expect(o.locator('summary')).toHaveText(['Business', 'Private client', 'Disputes and charities']);
  await expect(o.locator('h4')).toHaveText([SERVICES[0], SERVICES[3], SERVICES[4], SERVICES[7], SERVICES[8], SERVICES[2], SERVICES[9], SERVICES[6], SERVICES[1], SERVICES[5]], { useInnerText: false });
  await expect(groups.nth(0)).toHaveAttribute('open', '');
  const height = async () => (await o.locator('.tb-service-list').boundingBox())!.height;
  const first = await height();
  for (const g of [1, 2, 0, 0]) {
    await groups.nth(g).locator('summary').click();
    await expect(groups.nth(g)).toHaveAttribute('open', '');
    await expect(o.locator('details[open]')).toHaveCount(1);
    await page.waitForTimeout(400);
    const bad = await o.evaluate((sec, g) => {
      const out: string[] = [], ds = [...sec.querySelectorAll('.tb-service')];
      const whole = (el: Element, e: DOMRect) => { const r = document.createRange(); r.selectNodeContents(el); return [...r.getClientRects()].every((x) => x.right <= e.right + 1 && x.left >= e.left - 1 && x.bottom <= e.bottom + 1); };
      ds.forEach((d, k) => { const s = d.querySelector('summary')!, sr = s.getBoundingClientRect(); if (sr.width < 24) out.push(`strip ${k}`); if (!whole(s, sr)) out.push(`group name ${k} cut`); });
      for (const el of ds[g].querySelectorAll('h4, p')) if (!whole(el, ds[g].getBoundingClientRect())) out.push(`cut: ${el.textContent}`);
      const row = sec.querySelector('.tb-service-list')!.getBoundingClientRect();
      if (row.left < 0 || row.right > innerWidth) out.push('row off the screen');
      return out;
    }, g);
    expect(bad, `group ${g} open`).toEqual([]);
    expect(Math.abs((await height()) - first), `row height with group ${g} open`).toBeLessThan(1);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the grouped accordion passes WCAG 2.2 AA in both themes', async ({ page }) => {
  await openPage(page);
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    const results = await new AxeBuilder({ page }).include(`[data-layout="grouped"]`).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});

test('every press of a grid card animates it, the second and later presses as the first', async ({ page }) => {
  await openPage(page);
  const o = option(page, LAYOUTS[2]);
  await o.evaluate((e) => e.scrollIntoView());
  // Private wealth and trusts, then International trade, back and forth, then every card in turn
  for (const i of [2, 3, 2, 3, 2, 3, 1, 4, 5, 6, 7, 8, 9, 0]) {
    const sizes = await o.evaluate(async (o, i) => {
      const card = o.querySelectorAll('.tb-service')[i];
      const size = () => { const r = card.getBoundingClientRect(); return [r.width, r.height]; };
      const before = size();
      card.querySelector('summary')!.click();
      await new Promise((r) => setTimeout(r, 200));
      const mid = size();
      await new Promise((r) => setTimeout(r, 700));
      return { before, mid, end: size() };
    }, i);
    // whichever way the card changes size, it is part way there 0.2 s after the press
    const axes = [0, 1].filter((k) => Math.abs(sizes.end[k] - sizes.before[k]) > 2);
    expect(axes.length, `card ${i} changes size`).toBeGreaterThan(0);
    for (const k of axes) {
      const done = (sizes.mid[k] - sizes.before[k]) / (sizes.end[k] - sizes.before[k]);
      expect(done, `card ${i}, ${k ? 'height' : 'width'}, 0.2 s after the press`).toBeGreaterThan(0.05);
      expect(done, `card ${i}, ${k ? 'height' : 'width'}, 0.2 s after the press`).toBeLessThan(0.95);
    }
  }
});

test('on phones the grid fits the screen below the pinned row, closed rows only as tall as their names', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'phones only');
  await openPage(page);
  const o = option(page, LAYOUTS[2]);
  await o.locator('h3').evaluate((e) => e.scrollIntoView());
  const r = await o.evaluate((o) => {
    const h3 = o.querySelector('h3')!.getBoundingClientRect(), list = o.querySelector('.tb-service-list')!.getBoundingClientRect();
    // a closed card that has its row to itself is no taller than its name needs
    const lone = o.querySelectorAll('.tb-service')[3], s = lone.querySelector('summary')!.getBoundingClientRect();
    return { top: h3.top, bottom: list.bottom, screen: innerHeight, card: lone.getBoundingClientRect().height, name: s.height };
  });
  expect(r.top).toBeGreaterThanOrEqual(63);
  expect(r.bottom).toBeLessThanOrEqual(r.screen);
  expect(r.card - r.name).toBeLessThan(12);
});

for (const [name, next] of [[INDEX, 'ArrowDown'], [INDEX_TOP, 'ArrowRight']] as const) test(`${name}: every tab the same size with its whole name inside it, one page shown at a time, chosen by press or by the arrow keys`, async ({ page }) => {
  await openPage(page);
  const o = option(page, name), tabs = o.getByRole('tab');
  // Option 5's tabs write "and" as "&"; Option 6's, and every page heading, keep the full name
  await expect(tabs).toHaveText(name === INDEX ? SERVICES.map((n) => n.replace(/ and /g, ' & ')) : SERVICES);
  await expect(o.getByRole('tabpanel')).toHaveCount(1);
  const shapes = await tabs.evaluateAll((ts) => ts.map((t) => {
    const r = t.getBoundingClientRect(), l = t.querySelector('.tb-index-label')!;
    const rg = document.createRange(); rg.selectNodeContents(l);
    const whole = [...rg.getClientRects()].every((x) => x.left >= r.left - 1 && x.right <= r.right + 1 && x.top >= r.top - 1 && x.bottom <= r.bottom + 1);
    return { w: Math.round(r.width), h: Math.round(r.height), whole, size: parseFloat(getComputedStyle(l).fontSize) };
  }));
  // in brickwork the last tab of the top row and the first of the bottom are half a tab wider, so there are no gaps
  const widths = name === INDEX ? shapes : shapes.filter((_, i) => i !== 4 && i !== 5);
  for (const s of shapes) {
    expect(s.w).toBe(widths[0].w === s.w || !widths.includes(s) ? s.w : widths[0].w);
    expect(s.h).toBe(shapes[0].h);
    expect(s.whole).toBe(true);
    if (name === INDEX) expect(s.size).toBeGreaterThanOrEqual(12);
  }
  for (const s of widths) expect(s.w).toBe(widths[0].w);
  await tabs.nth(5).click();
  await expect(tabs.nth(5)).toHaveAttribute('aria-selected', 'true');
  await expect(o.getByRole('tabpanel')).toHaveText(new RegExp(SERVICES[5]));
  await page.keyboard.press(next);
  await expect(tabs.nth(6)).toBeFocused();
  await expect(tabs.nth(6)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(tabs.nth(9)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press(next);
  await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
  // the page beside the tabs is the same height whichever tab is chosen, so nothing below moves
  const height = async () => (await o.locator('.tb-index').boundingBox())!.height;
  const first = await height();
  for (const i of [2, 5, 9]) { await tabs.nth(i).click(); expect(Math.abs((await height()) - first)).toBeLessThan(1); }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('the index tabs pass WCAG 2.2 AA in both themes', async ({ page }) => {
  await openPage(page);
  for (const theme of ['Light', 'Dark']) {
    await setTheme(page, theme);
    await page.waitForTimeout(400);
    const results = await new AxeBuilder({ page }).include('[data-layout="index"]').include('[data-layout="index-top"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    expect(results.violations, theme).toEqual([]);
  }
});

test('an accordion service slides open, and with reduced motion opens without moving', async ({ page }) => {
  const durations = () => page.locator('.tb-services-option:not([data-layout="grid"]):not([data-layout="index"]):not([data-layout="index-top"])').evaluateAll((os) => os.map((o) => getComputedStyle(o.querySelector('.tb-service')!, '::details-content').transitionDuration));
  await openPage(page);
  for (const d of await durations()) expect(d).toMatch(/0\.3s/);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  for (const d of await durations()) expect(d).not.toMatch(/0\.3s/);
});

test('the grid always has one card open: pressing another grows it in place, the frame stays full and the same size, and no card moves', async ({ page }) => {
  await openPage(page);
  const o = option(page, LAYOUTS[2]), list = o.locator('.tb-service-list'), cards = o.locator('.tb-service');
  await expect(cards.nth(0)).toHaveAttribute('open', '');
  const frame = await list.boundingBox();
  const centres = async () => cards.evaluateAll((cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  const order = (pts: number[][]) => pts.map((_, i) => i).sort((a, b) => Math.round(pts[a][1] / 8) - Math.round(pts[b][1] / 8) || pts[a][0] - pts[b][0]);
  const before = await centres();
  await cards.nth(0).locator('summary').click();
  await expect(cards.nth(0)).toHaveAttribute('open', '');
  await cards.nth(5).locator('summary').focus();
  await page.keyboard.press('Enter');
  await expect(cards.nth(5)).toHaveAttribute('open', '');
  await expect(o.locator('details[open]')).toHaveCount(1);
  await page.waitForTimeout(600);
  const after = await list.boundingBox();
  expect(Math.round(after!.height)).toBe(Math.round(frame!.height));
  expect(Math.round(after!.width)).toBe(Math.round(frame!.width));
  expect(order(await centres())).toEqual(order(before));
  const areas = await cards.evaluateAll((cs) => cs.map((c) => { const r = c.getBoundingClientRect(); return r.width * r.height; }));
  for (let i = 0; i < areas.length; i++) if (i !== 5) expect(areas[i]).toBeLessThan(areas[5]);
  const filled = await list.evaluate((l) => { const f = l.getBoundingClientRect(); let a = 0; for (const c of l.querySelectorAll('.tb-service')) { const r = c.getBoundingClientRect(); a += r.width * r.height; } return a / (f.width * f.height); });
  expect(filled).toBeGreaterThan(0.85);
  // every row is filled edge to edge, whichever card is open
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).locator('summary').click();
    await page.waitForTimeout(600);
    const gaps = await list.evaluate((l) => { const f = l.getBoundingClientRect(), rows = new Map<number, number>();
      for (const c of l.querySelectorAll('.tb-service')) { const r = c.getBoundingClientRect(); rows.set(Math.round(r.top), (rows.get(Math.round(r.top)) ?? 0) + r.width); }
      return [...rows.values()].filter((w) => Math.abs(w - f.width) > 2).length; });
    expect(gaps, `card ${i} open`).toBe(0);
  }
});

test('no text in the grid is cut off, whichever card is open', async ({ page }) => {
  await openPage(page);
  const cards = option(page, LAYOUTS[2]).locator('.tb-service');
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).locator('summary').click();
    await expect(cards.nth(i)).toHaveAttribute('open', '');
    await page.waitForTimeout(900);
    const clipped = await cards.evaluateAll((cs) => cs.flatMap((c) => {
      const box = c.getBoundingClientRect(), st = getComputedStyle(c);
      const left = box.left + parseFloat(st.paddingLeft) - 1, right = box.right - parseFloat(st.paddingRight) + 1;
      const out: string[] = [];
      for (const el of c.querySelectorAll('summary, p')) {
        if (!el.checkVisibility()) continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        for (const r of range.getClientRects()) if (r.right > right || r.left < left || r.bottom > box.bottom + 1) out.push(el.textContent!.slice(0, 30));
      }
      return out;
    }));
    expect(clipped, `card ${i} open`).toEqual([]);
  }
});

test('card edges in neighbouring rows of the grid either line up or sit clearly apart, whichever card is open', async ({ page, isMobile }) => {
  // on phones closed cards are sized by their names, so that rows vary (WP-05 W-14); the rule holds on wider screens
  test.skip(isMobile, 'wider screens only');
  await openPage(page);
  const cards = option(page, LAYOUTS[2]).locator('.tb-service');
  for (let i = 0; i < 10; i++) {
    await cards.nth(i).locator('summary').click();
    await page.waitForTimeout(700);
    const near = await cards.evaluateAll((cs) => {
      const rows = new Map<number, number[]>();
      for (const c of cs) { const r = c.getBoundingClientRect(); const k = Math.round(r.top); rows.set(k, [...(rows.get(k) ?? []), r.left, r.right]); }
      const ys = [...rows.keys()].sort((a, b) => a - b), bad: string[] = [];
      for (let y = 1; y < ys.length; y++) for (const a of rows.get(ys[y - 1])!) for (const b of rows.get(ys[y])!) { const d = Math.abs(a - b); if (d > 1.5 && d < 24) bad.push(`${Math.round(a)} against ${Math.round(b)}`); }
      return bad;
    });
    expect(near, `card ${i} open`).toEqual([]);
  }
});

test('a press anywhere on a closed grid card opens it, not only on its heading', async ({ page }) => {
  await openPage(page);
  await page.evaluate(() => { document.querySelector<HTMLDetailsElement>('.tb-review')!.open = false; });
  const card = option(page, LAYOUTS[2]).locator('.tb-service').nth(9);
  const box = (await card.boundingBox())!;
  await card.click({ position: { x: box.width - 12, y: box.height - 12 } });
  await expect(card).toHaveAttribute('open', '');
});

test('each time a grid card opens, its text stays hidden while the card grows and then fades in, the second time as the first', async ({ page }) => {
  await openPage(page);
  const cards = option(page, LAYOUTS[2]).locator('.tb-service');
  const opacityAt = (i: number, ms: number) => cards.nth(i).evaluate(async (c, ms) => {
    c.querySelector('summary')!.click();
    await new Promise((r) => setTimeout(r, ms));
    return parseFloat(getComputedStyle(c.querySelector('p')!).opacity);
  }, ms);
  for (const i of [2, 5, 2, 5]) {
    expect(await opacityAt(i, 200), `card ${i} while growing`).toBeLessThan(0.05);
    await expect.poll(() => cards.nth(i).evaluate((c) => parseFloat(getComputedStyle(c.querySelector('p')!).opacity))).toBe(1);
  }
});

test('with reduced motion the grid changes without moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openPage(page);
  const d = await option(page, LAYOUTS[2]).locator('.tb-service').first().evaluate((c) => getComputedStyle(c).transitionDuration);
  expect(d).not.toMatch(/0\.45s/);
});

test('the hero sentence and the firm describe a general practice', async ({ page }) => {
  await openPage(page);
  await expect(page.locator('.tb-trial-body')).toHaveText('Lawyers to businesses and private clients in central London.');
  await expect(page.locator('.tb-trial-section', { hasText: 'The Firm' }).locator('p')).not.toContainText('family');
});

test.describe('with scripts turned off', () => {
  test.use({ javaScriptEnabled: false });
  test('every service still opens and closes, in every layout', async ({ page }) => {
    await page.goto(TB);
    for (const name of LAYOUTS) {
      const second = option(page, name).locator('.tb-service').nth(1);
      await second.locator('summary').click();
      await expect(second.locator('p')).toBeVisible();
      await second.locator('summary').click();
      await expect(second.locator('p')).toBeHidden();
    }
  });
});

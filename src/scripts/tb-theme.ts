// Taylor & Byrne's light and dark switch (C1.3). The theme is set before the page first paints by the short script
// in the layout's head: the visitor's saved choice, or failing that their device's setting. This keeps every switch
// on the page (header and pinned row) showing the current theme, and saves a choice for later pages and visits.
export function startTheme(): void {
  const root = document.documentElement;
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.tb-theme')];
  const show = () => {
    const dark = root.dataset.theme === 'dark';
    for (const b of buttons) b.setAttribute('aria-pressed', String(dark));
  };
  const set = (theme: 'light' | 'dark') => {
    if (theme === 'dark') root.dataset.theme = 'dark';
    else delete root.dataset.theme;
    show();
  };
  for (const b of buttons) b.addEventListener('click', () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    set(next);
    try { localStorage.setItem('tb-theme', next); } catch { /* without storage the choice lasts until the page closes */ }
  });
  // with no saved choice, follow the device as it changes
  matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('tb-theme'); } catch { /* none */ }
    if (!saved) set(e.matches ? 'dark' : 'light');
  });
  show();
}

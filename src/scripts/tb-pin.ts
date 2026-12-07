// Taylor & Byrne's pinned header (C1.2). Once the firm's name has scrolled out of view, a compact row fades in,
// fixed to the top of the window: the short name and the menu. The header itself stays in the page's flow, so
// nothing below it moves when the row appears. The row is a visual copy of the header, hidden from screen readers.
export function startPin(): void {
  const row = document.querySelector<HTMLElement>('.tb-pin');
  const name = document.querySelector<HTMLElement>('.tb-header .tb-firm');
  if (!row || !name) return;
  const observer = new IntersectionObserver(
    ([entry]) => document.documentElement.classList.toggle('tb-pinned', !entry.isIntersecting && entry.boundingClientRect.top < 0),
    { threshold: 0 },
  );
  observer.observe(name);

  // where the header ends on the page, so the hero, which runs behind the header on wider screens, keeps its line
  // clear of it (C2.2; as LDN's masthead sets --masthead-end)
  const header = document.querySelector<HTMLElement>('.tb-header');
  if (header) {
    const measure = () => document.documentElement.style.setProperty('--tb-header-end', `${header.offsetTop + header.offsetHeight}px`);
    new ResizeObserver(measure).observe(header);
    document.fonts.ready.then(measure);
    measure();
  }

  // the menu in the row fades at whichever end has more of it out of view
  const menu = row.querySelector<HTMLElement>('.tb-pin-menu');
  if (!menu) return;
  const ends = () => {
    menu.classList.toggle('more-before', menu.scrollLeft > 1);
    menu.classList.toggle('more-after', menu.scrollLeft + menu.clientWidth < menu.scrollWidth - 1);
  };
  menu.addEventListener('scroll', ends, { passive: true });
  new ResizeObserver(ends).observe(menu);
  ends();
}

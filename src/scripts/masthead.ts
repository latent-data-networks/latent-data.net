// Once the company name has scrolled out of view, the masthead becomes one compact row pinned to the top (A3).
// While it is compact, its slot keeps the masthead's full height in the page, so nothing below it moves.
export function startMasthead() {
  const slot = document.querySelector<HTMLElement>('.masthead-slot');
  const head = slot?.querySelector<HTMLElement>('.masthead');
  const menuRow = head?.querySelector<HTMLElement>('.menu');
  if (slot && head && menuRow) {
    const name = head.querySelector<HTMLElement>('.masthead-name');
    let full = 0;
    let nameEnd = 0;
    const measure = () => {
      head.removeAttribute('data-compact');
      slot.style.height = '';
      full = head.getBoundingClientRect().height;
      nameEnd = name ? name.getBoundingClientRect().bottom - head.getBoundingClientRect().top : full;
      // where the full masthead ends on the page, so the home page's hero line can keep clear of it
      document.documentElement.style.setProperty('--masthead-end', `${slot.offsetTop + full}px`);
      update();
    };
    const update = () => {
      const compact = scrollY > slot.offsetTop + nameEnd;
      if (compact === head.hasAttribute('data-compact')) return;
      slot.style.height = compact ? `${full}px` : '';
      head.toggleAttribute('data-compact', compact);
      if (compact) {
        // keep the current page's link in view in the row
        const current = menuRow.querySelector<HTMLElement>('[aria-current="page"]');
        if (current) menuRow.scrollLeft = current.offsetLeft - menuRow.offsetLeft - (menuRow.clientWidth - current.offsetWidth) / 2;
      }
    };
    addEventListener('scroll', update, { passive: true });
    addEventListener('resize', measure);
    document.fonts.ready.then(measure);
    measure();
  }
}

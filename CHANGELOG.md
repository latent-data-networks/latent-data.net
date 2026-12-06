# Changelog

## Unreleased

- With reduced motion, the hero's still scene is redrawn when the window changes size, so going full screen leaves no gap.
- A hidden demo page for a fictional firm, on its own layout and styles.
- On larger screens the home page's hero spans the whole window: the line sits just above the middle at every size, stays put when the masthead wraps, and the rooftops always reach the bottom edge, including after resizing or going full screen.
- The hero line is a fifth larger.
- Pages fit the visible window: short pages no longer scroll a little on phones, and the home page no longer scrolls on larger screens.
- The menu pins to the top as soon as the company name has scrolled out of view, so shorter pages pin it too.
- Between pages the old page fades out before the new one fades in, so text never overlaps, and the full masthead's name and menu stay still or glide into place.
- The menu is a little heavier and a fraction larger than the body text, so it stands apart from it.
- Moving between pages is smooth: the two typefaces are preloaded, so text never changes face as a page opens, and pages cross-fade beneath a still masthead.
- The company name is pressed slightly deeper, so it reads more easily.
- Page titles are no longer shown, as the menu marks the current page; screen readers and search engines still have them.
- The menu stays at the top once you scroll: a compact row on the paper, with the current page in view. The company name sits at its left, as the LDN monogram on phones, where a short pressed rule divides it from the menu, which swipes sideways and fades at its ends; on wider screens the menu keeps its place at the right.
- The hero's flight carries on when a phone's address bar shows or hides; only a change of width restarts the scene.
- The hero's foreground rooftop runs below the hero's bottom edge, so no band of colour shows along it.
- The hero is one component, themed by the page it is on, so other pages can use it in their own colours. The home page is unchanged.
- Every page has a favicon: the LDN monogram in Work Sans, as the company name, ink on paper.
- Base repository: Astro 7.4.13 on Node.js 26, with a holding page showing the company name.
- The site's address and base path are set from the build's settings.
- Every change is type-checked and tested in a browser at desktop and phone sizes, including an automated accessibility check.
- The documents describing the site, and a check that keeps them true to the repository.
- Every push is checked on GitHub, and the site is published only from checked commits on `main`.
- The site is drawn as one sheet of paper, lit from the upper left, with every style value held in one file.
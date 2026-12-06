# Changelog

## Unreleased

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
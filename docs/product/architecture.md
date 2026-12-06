# Architecture

This document lists the parts of the site and the rules, called invariants, that every change keeps. A change that would break an invariant needs a decision record, agreed before the change is made.

## Parts

| Part | Where | What it holds |
|---|---|---|
| Pages | `src/pages/` | One file for each page of the site |
| Build settings | `astro.config.mjs` | The site's address and base path, read from the `SITE_URL` and `SITE_BASE` settings |
| Browser tests | `tests/e2e/` | The tests that open the built site in a browser |
| Documentation check | `tools/check_docs.mjs` | The check that keeps the documents true to the repository |
| Documents | `docs/` | The documents listed in the [index](../readme.md) |
| Pipeline | `.github/workflows/pipeline.yml` | The checks run on every push, and the deployment from `main` |
| Dependency updates | `.github/dependabot.yml` | Weekly proposals of new versions of packages and actions |
| Static files | `public/` | Files served as they are, such as the favicon |
| Layout | `src/layouts/Base.astro` | The shared page every page is built in, with the masthead that becomes a compact row pinned to the top once scrolled past |
| Components | `src/components/` | Parts used within pages. The hero, `src/components/Hero.astro`, takes its colours and typeface from six variables the page sets, and is tested on a blank page, `src/pages/hero-test.astro`, that is not indexed and is linked from nowhere |
| Style | `src/styles/tokens.css`, then `src/styles/paper.css`, `src/styles/masthead.css`, `src/styles/page.css`, `src/styles/carousel.css`, `src/styles/finishes.css`, `src/styles/transitions.css`, loaded in that order by the layout | Every value in the tokens file, applied by the others: the sheet; the masthead, full and pinned; the page's text, sections and the hero's place; the Services carousel; the workbench's print finishes; page transitions |
| Scripts | `src/scripts/hero.js`, `src/scripts/masthead.ts` | The hero's flight and scene; the masthead's pinned row |
| Taylor & Byrne demo | `src/pages/preview/tb-rkipi4/index.astro`, `src/layouts/TbLayout.astro`, `src/styles/tb.css` | A demo site for a fictional firm, on its own layout and styles, sharing only the hero with LDN's pages. Not indexed and linked from nowhere |

## Invariants

1. Every page is built in advance as static HTML. Nothing is assembled on a server when a page is requested.
2. Every link within the site starts from `import.meta.env.BASE_URL`, never from a bare `/`, so that the site works under any base path.
3. Every install comes from `package-lock.json`, on Node.js 26.
4. Every page passes the automated WCAG 2.2 AA check at desktop and phone sizes.

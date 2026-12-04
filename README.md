# latent-data.net

The website of Latent Data Networks, published at www.latent-data.net.

It is a static site: Astro builds every page in advance as plain HTML, which GitHub Pages then serves. It is built on Node.js 26 and tested in a browser with Playwright, with axe checking each page for accessibility. Every change follows the [change process](docs/product/change-process.md), and every document is listed in the [index](docs/readme.md).

## Setup

```
nvm use
npm ci
npx playwright install --with-deps chromium
```

`nvm use` switches to the Node.js version in `.nvmrc`. `npm ci` installs exactly the versions in `package-lock.json`. The last command installs the browser the tests run in.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Serves the site locally at http://localhost:4321, reloading as files change |
| `npm run build` | Builds the site into `dist/` |
| `npm run preview` | Serves the built site from `dist/` |
| `npm run check` | Type-checks the site's code |
| `npm run test:e2e` | Runs the browser tests, at desktop and phone sizes |
| `npm run verify` | Runs the type check, the build and the browser tests, stopping at the first failure |
| `npm run check:docs` | Checks the documents: links, named files, the decisions record and the index |

The site's address and base path come from two settings, `SITE_URL` and `SITE_BASE`, read by `astro.config.mjs`. Without them the site builds for the root path, `/`.

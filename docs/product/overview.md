# Overview

This document describes what the site is, how it is built and how it is checked, and ends with a glossary of the terms used across these documents.

## What the site is

The site is the company website of Latent Data Networks, published at www.latent-data.net. It presents information about the company.

## How it is built

The site is built with Astro, a tool that turns the source files in `src/` into finished HTML pages in `dist/` when the site is built. Each file in `src/pages/` becomes one page: `src/pages/index.astro` becomes the home page. Nothing is assembled on a server when a visitor asks for a page, because every page already exists as a file. Styles are written in plain CSS, and any behaviour in small hand-written scripts, with no interface framework and no animation library. The reasons are in [DEC-0001](../records/decisions/DEC-0001-stack.md).

The site is built on Node.js 26. Every install comes from `package-lock.json`, which records the exact version of every package, so that every machine builds the same site.

## How it is checked

Every change is checked in four ways before it can reach the live site. The type check finds mistakes in the code, such as a misspelt name, before the site is built. The build confirms that the site builds. The browser tests open the built site in Chromium, at a desktop size and a phone size, confirm that the company name is visible, and run axe, which reports any failure of the Web Content Accessibility Guidelines (WCAG) 2.2 at level AA that can be found automatically. The documentation check confirms that every link and named file in the documents exists, that the decisions record matches the decisions, and that the index lists every document. How a change passes these checks is set out in the [change process](change-process.md). The pipeline, `.github/workflows/pipeline.yml`, runs every check on every push to every branch, and publishes the site from `main` only once they have all passed.

## Glossary

| Term | Meaning |
|---|---|
| Astro | The tool that builds the site's pages from the source in `src/` |
| Base path | The path the site is served under, such as `/` for the root of a domain. It is set by the `SITE_BASE` setting |
| Branch | A separate line of commits in git, where a change is made and checked before it joins `main` |
| `main` | The branch that holds the live site. Only checked commits reach it |
| axe | A tool that checks a page against the accessibility guidelines |
| Playwright | A tool that drives a real browser through the site, as a visitor would |
| Decision record | A document recording one decision about the site, with its context and consequences |

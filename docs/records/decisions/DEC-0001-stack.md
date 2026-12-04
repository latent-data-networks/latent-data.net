# DEC-0001: Stack

**Status:** Accepted

**Date:** 4 December 2026

## Context

The site is Latent Data Networks' company website. It is built on the same stack that LDN uses for client websites, so that the company's own site is a full working example of that stack and its checks.

## Decision

The site is a static site built with Astro 7, with plain CSS and small hand-written scripts, and with no interface framework and no animation library. It is built on Node.js 26, the Active LTS line, and tested with Playwright and axe. It is hosted on GitHub Pages, and published only by the pipeline, from checked commits on `main`. The exact version of every package is recorded in `package-lock.json`.

## Consequences

Every page is built in advance, so the site needs no server of its own and serves the same files to every visitor. Every version is pinned, so the site builds the same way on every machine. GitHub Pages sets its own response headers and allows no others, so security headers set as headers are not available while the site is hosted there.

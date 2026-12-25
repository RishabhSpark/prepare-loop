# Changelog

## [1.2.2](https://github.com/RishabhSpark/prepare-loop/compare/v1.2.1...v1.2.2) (2026-12-24)


### Bug Fixes

* resolve high/critical npm audit findings (ws, cross-spawn) ([#171](https://github.com/RishabhSpark/prepare-loop/issues/171)) ([24f1e53](https://github.com/RishabhSpark/prepare-loop/commit/24f1e535b11f60413b6a5394908c895b043a6aa0))

## [1.2.1](https://github.com/RishabhSpark/prepare-loop/compare/v1.2.0...v1.2.1) (2026-11-24)


### Bug Fixes

* serve /docs/cli on Vercel by anchoring .vercelignore patterns to the repo root ([#168](https://github.com/RishabhSpark/prepare-loop/issues/168)) ([1b06cb3](https://github.com/RishabhSpark/prepare-loop/commit/1b06cb3f65742263089b13c76c0e1a4ce5d0bb78)), closes [#164](https://github.com/RishabhSpark/prepare-loop/issues/164)

## [1.2.0](https://github.com/RishabhSpark/prepare-loop/compare/v1.1.0...v1.2.0) (2026-11-24)


### Features

* the public site looks like the app; the CLI works out of the box with any coding agent ([#165](https://github.com/RishabhSpark/prepare-loop/issues/165)) ([8096ff6](https://github.com/RishabhSpark/prepare-loop/commit/8096ff63d5ac12d9bf54133aa57a2cdff9875514)), closes [#164](https://github.com/RishabhSpark/prepare-loop/issues/164)

## [1.1.0](https://github.com/RishabhSpark/prepare-loop/compare/v1.0.0...v1.1.0) (2026-11-24)


### Features

* public landing page and a redesigned sign-in page ([#159](https://github.com/RishabhSpark/prepare-loop/issues/159)) ([3edcee8](https://github.com/RishabhSpark/prepare-loop/commit/3edcee822e77698a1a91011403da14cba6730eb3))

## [1.0.0](https://github.com/RishabhSpark/prepare-loop/compare/v0.1.0...v1.0.0) (2026-11-05)


### ⚠ BREAKING CHANGES

* rebrand Offer Loop to Prepare Loop ([#144](https://github.com/RishabhSpark/prepare-loop/issues/144)) (#145)
* remove Gmail email sync and the LLM integration ([#129](https://github.com/RishabhSpark/prepare-loop/issues/129)) (#130)

### Features

* bug reports and feature requests stored in the database, with an admin inbox ([#152](https://github.com/RishabhSpark/prepare-loop/issues/152)) ([#153](https://github.com/RishabhSpark/prepare-loop/issues/153)) ([d6ba2d6](https://github.com/RishabhSpark/prepare-loop/commit/d6ba2d67ff64ea94ebeb52423a39ef772d9a7a9e))
* **db:** migrate as a release step, not at app boot ([#131](https://github.com/RishabhSpark/prepare-loop/issues/131)) ([#132](https://github.com/RishabhSpark/prepare-loop/issues/132)) ([eefbd61](https://github.com/RishabhSpark/prepare-loop/commit/eefbd618159c766d43952a4f7fa08988c160a945))
* **deploy:** Vercel + Neon build script, release deploy workflow and runbook ([#140](https://github.com/RishabhSpark/prepare-loop/issues/140)) ([#141](https://github.com/RishabhSpark/prepare-loop/issues/141)) ([b2f2de9](https://github.com/RishabhSpark/prepare-loop/commit/b2f2de9e0e45ea3ce5c4b39a5c2ca6242518d94e))
* **ops:** health endpoint, security headers, JSON error logs, non-root Docker image ([#135](https://github.com/RishabhSpark/prepare-loop/issues/135)) ([#136](https://github.com/RishabhSpark/prepare-loop/issues/136)) ([a4881a0](https://github.com/RishabhSpark/prepare-loop/commit/a4881a035fd6f8b9a84afc73ed2ef324dce2f2b9))
* privacy policy, terms, account deletion; stop storing provider tokens ([#133](https://github.com/RishabhSpark/prepare-loop/issues/133)) ([#134](https://github.com/RishabhSpark/prepare-loop/issues/134)) ([b1f4bac](https://github.com/RishabhSpark/prepare-loop/commit/b1f4bac14f3b43ebf4529baed1de6229d19338f3))
* rebrand Offer Loop to Prepare Loop ([#144](https://github.com/RishabhSpark/prepare-loop/issues/144)) ([#145](https://github.com/RishabhSpark/prepare-loop/issues/145)) ([5157dc7](https://github.com/RishabhSpark/prepare-loop/commit/5157dc70f4adf24e190e2b344b52f344ca70ac63))
* release notes stored in the database, with a page, API operation and CLI command ([#150](https://github.com/RishabhSpark/prepare-loop/issues/150)) ([#151](https://github.com/RishabhSpark/prepare-loop/issues/151)) ([7dd1a38](https://github.com/RishabhSpark/prepare-loop/commit/7dd1a383e8a9c4fd79bd6afb12ba0da5f79f70f5))
* **release:** version the web app with release-please; versioned Docker images ([#137](https://github.com/RishabhSpark/prepare-loop/issues/137)) ([#138](https://github.com/RishabhSpark/prepare-loop/issues/138)) ([87f056e](https://github.com/RishabhSpark/prepare-loop/commit/87f056e30a7296248de045fcd35148c299ddcfd3))
* remove Gmail email sync and the LLM integration ([#129](https://github.com/RishabhSpark/prepare-loop/issues/129)) ([#130](https://github.com/RishabhSpark/prepare-loop/issues/130)) ([618460d](https://github.com/RishabhSpark/prepare-loop/commit/618460dfc0ce3369448af00acb5337bff5a7c382))


### Bug Fixes

* **backup:** restore backups exported before the rebrand ([#148](https://github.com/RishabhSpark/prepare-loop/issues/148)) ([#149](https://github.com/RishabhSpark/prepare-loop/issues/149)) ([664a8a1](https://github.com/RishabhSpark/prepare-loop/commit/664a8a173697968213fa2c3261d174d31084d304))
* **deps:** upgrade Next.js to 16.4.3, move shadcn to devDependencies, audit on high ([#127](https://github.com/RishabhSpark/prepare-loop/issues/127)) ([#128](https://github.com/RishabhSpark/prepare-loop/issues/128)) ([8a63f99](https://github.com/RishabhSpark/prepare-loop/commit/8a63f990f6db74a26a972f7d0332c74a2a9bad11))

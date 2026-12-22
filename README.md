<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./assets/logo-dark.svg">
    <img width="100" src="./assets/logo-light.svg" alt="Portfolio logo">
  </picture>
</p>

<h1 align="center">Portfolio</h1>
<p align="center">Hello, I'm Oussama Essamadi, EOussama for short.</p>
<p align="center"><a href="https://ouss.es/"><strong>ouss.es</strong></a></p>

<p align="center">
  <a href="https://github.com/eoussama/eoussama.github.io/actions/workflows/ci.yml"><img alt="Check status" src="https://github.com/eoussama/eoussama.github.io/actions/workflows/ci.yml/badge.svg?branch=master" /></a>
  <a href="https://github.com/eoussama/eoussama.github.io/actions/workflows/pages.yml"><img alt="Deploy status" src="https://github.com/eoussama/eoussama.github.io/actions/workflows/pages.yml/badge.svg?branch=master" /></a>
  <a href="https://github.com/eoussama/eoussama.github.io/releases"><img alt="Latest tag" src="https://img.shields.io/github/v/tag/eoussama/eoussama.github.io" /></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/eoussama/eoussama.github.io" /></a>
  <img alt="Code size" src="https://img.shields.io/github/languages/code-size/eoussama/eoussama.github.io" />
</p>

## Social links
* [Portfolio](https://ouss.es/)
* [GitHub](https://to.ouss.es/github)
* [LinkedIn](https://to.ouss.es/in)
* [Twitter/X](https://to.ouss.es/x)
* **Email**: [hi@ouss.es](https://to.ouss.es/mail)

## Versions
Every version of the site is still online. The current one lists them in its header's version menu; the older ones have a version switcher in the bottom-left corner.

* [v0.1 · 2018](https://ouss.es/v/0.1/): the original portfolio
* [v0.2 · 2021](https://ouss.es/v/0.2/): portfolio reset
* [v0.3 · 2023](https://ouss.es/v/0.3/): redesign
* [v0.4 · 2024](https://ouss.es/v/0.4/): minimal links page
* [v0.5 · 2026](https://ouss.es/): rewrite in Astro, in seven languages (current)

Versions are listed in [`archive/versions.json`](archive/versions.json) and built from their git refs (a tag each, except v0.2, which is the commit before its tag, and the current version, which is the checked-out tree) by [`scripts/build-site.sh`](scripts/build-site.sh) on every push to `master`, every Monday (to refresh the projects' GitHub stats and the short links), and on demand from the Actions tab.

## Working on it
Needs Node 26 (see `.nvmrc`) and pnpm.

* `pnpm install`, then `pnpm dev` for the site at http://localhost:4321
* `pnpm check` before committing: it audits the dependencies, lints, checks the types and builds
* `pnpm build`, then `pnpm preview`, to see the built site: preview serves what the last build wrote, and has nothing without one
* `bash scripts/build-site.sh` builds the whole hosted site, every version included, into `_site/`, building each version's pages for its own `BASE_PATH` (`/` for the root, `/v/<x.y>` under it)

Builds read from the network:

* The site's links to other places go through short links at [to.ouss.es](https://to.ouss.es/), which every build reads from the [redirector](https://github.com/eoussama/redirector)'s `src/links.json`. A build that can't read them fails, rather than link through outdated ones; `pnpm dev` links to the full addresses instead, and warns.
* The projects' stars, languages and dates come from the GitHub API too, falling back to the saved snapshot (`src/data/github.json`, refreshed with `pnpm snapshot`) when it can't be reached. `GITHUB_OFFLINE=1` uses the snapshot without asking (and `pnpm dev` always does); it doesn't apply to the short links.
* `GITHUB_TOKEN` lifts the GitHub API's limit of 60 requests an hour, which the projects' stats use up quickly. Without it, the short links are read from GitHub's raw file host instead, which may be up to five minutes behind.
* `PUBLIC_GA_ID` (see `.env.example`) turns on Google Analytics, behind a consent banner.

`/.well-known/security.txt` is written by each build, not kept as a file: its `Expires` is 364 days after the build (RFC 9116 asks for less than a year), and the weekly rebuild keeps it rolling.

Every page carries a Content Security Policy, as a `<meta>` at the top of its head, since GitHub Pages can't send headers: it is written by the build ([`src/lib/csp.ts`](src/lib/csp.ts)), not by `pnpm dev`, so try it with `pnpm build` and `pnpm preview`. The scripts a page carries inline run by their hash, worked out from the built pages, so a new one needs nothing added by hand, as long as its text is the same on every page: a page's own values go in `data-*` attributes on the script (as in `src/layouts/Base.astro`), never into its text (`define:vars` included). The build fails, rather than leave the browser to block quietly, on:

* more than 16 different inline scripts (11 today) or 4 different `<style>` elements (2 today), `MAX_SCRIPTS` and `MAX_STYLES` in `src/lib/csp.ts`: a script that changes from page to page is usually the cause
* an `onclick`-style handler or a `javascript:` link, however it is spelled or escaped
* a `<script src>` from another origin, or an inline `<script>` of a type that is neither one a browser runs nor a known data block (`application/ld+json`, `application/json`)

## License
Apache License 2.0, see [LICENSE](LICENSE). Copyright 2018-2026 Oussama Essamadi.

### Third-party
The site's icons are [Lucide](https://lucide.dev)'s, from [`@lucide/icons`](https://www.npmjs.com/package/@lucide/icons) (ISC License; a few of them come from [Feather](https://feathericons.com), MIT License), set by [`src/lib/icons.ts`](src/lib/icons.ts). A link to a selected passage is named, and the passage found again, by Google's [`text-fragments-polyfill`](https://github.com/GoogleChromeLabs/text-fragments-polyfill) (Apache License 2.0). Its fonts are Newsreader, Noto Naskh Arabic and Noto Serif JP, under the SIL Open Font License 1.1. Each license, in full, with its copyright, is in [`public/third-party-licenses.txt`](public/third-party-licenses.txt), which the site serves at [ouss.es/third-party-licenses.txt](https://ouss.es/third-party-licenses.txt) and lists in its command menu.

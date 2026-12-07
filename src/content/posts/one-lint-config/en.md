---
title: One lint config for every repo
date: 2025-08-17T12:00:00Z
summary: Why I moved every repo onto one shared ESLint config and one small utility package, and what each of them holds.
note: dx and core were both published on 20 July 2025, the same day as npx ouss.
tags: [ESLint, TypeScript, npm]
projects: [dx, core]
---

Ok so, every new repo of mine used to start the same way, copy the ESLint config from the last one, tweak it, forget about the tweak, and repeat, until all of my configs had drifted apart and no two repos agreed on anything. So I stopped copying, and published the config instead.

<figure class="comic" style="--w: 392px">
<a class="comic-zoom" href="/p/comics/xkcd-1179-2x.png" data-width="784" data-height="913" data-title="xkcd 1179, ISO 8601"><img src="/p/comics/xkcd-1179.png" srcset="/p/comics/xkcd-1179-2x.png 2x" width="392" height="457" alt="An xkcd comic, a public service announcement: &quot;Our different ways of writing dates as numbers can lead to online confusion. That&#x27;s why in 1988 ISO set a global standard numeric date format. This is the correct way to write numeric dates: 2013-02-27. The following formats are therefore discouraged:&quot; then dozens of other ways to write the same date, from 02/27/2013 and 27.02.13 to Roman numerals, a Unix timestamp, a sum to work out and a hissing cat." loading="lazy" decoding="async"></a>

<figcaption>

"ISO 8601 was published on 06/05/88 and most recently amended on 12/01/04." [xkcd 1179, ISO 8601](https://xkcd.com/1179/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## The config

[`@eoussama/dx`](../../projects/dx/) is my ESLint setup as a package. It's built on top of Anthony Fu's `@antfu/eslint-config`, which already gets most things right, with my own rules sitting on top, and it also handles formatting through ESLint's stylistic rules, so there's no separate Prettier config to keep in sync with the linter (_one less thing to fight with_).

A repo now needs one dependency and a short config file, and when I change a rule, every repo picks it up on its next update, so the argument about that rule happens once, not once per project.

## The CLI

The package also ships a small `dx` command, `dx lint` lints, `dx lint --fix` applies whatever can be fixed automatically, and `dx init` writes the config file into a new repo. It's not much, I know, but it means every repo exposes the same scripts, and I never have to remember how a given project wants to be linted.

## The core

[`@eoussama/core`](../../projects/core/) is the other half, it's the helpers I kept rewriting in every single project. At the center of it is `tryCatch`, which returns `[error, data]` instead of throwing:

<!-- eslint-skip -->

```ts
const [error, user] = await tryCatch(() => fetchUser(id));

if (error) {
  return null;
}
```

It's basically Go's way of handling errors, brought over to TypeScript, errors are values you handle right where they happen, not something that might fly past three functions before anyone notices. Around it sit a few small ones so far, `wait` for a pause, `isPromise` to tell a promise from a value, and the types they share, with no dependencies.

## The trade-off

Shared config means shared opinions, a rule that annoys me in one repo now annoys me in all of them, and the fix is a release, not a quick edit.

Both dx and core are on [npm](https://to.ouss.es/dx/npm) and [GitHub](https://to.ouss.es/dx/source) if you want to take a look.

---
title: What building NFT marketplaces taught me
date: 2022-08-28T12:00:00Z
summary: Four NFT projects in under a year, from a marketplace template to a synthwave landing page, and what I learned building them.
note: Farm Planet, Crypto Katana, Yukiments and Cybertown, between late 2021 and the summer of 2022.
tags: [Crypto, React, Next.js]
projects: [farm-planet, crypto-katana, yukiments, cybertown]
---

Between November 2021 and this summer I worked on four NFT projects, back to back. Some were landing pages, some were full marketplaces, and all of them were built at the speed the market was moving at the time, which was fast. Now that things have calmed down (_a lot_), it feels like a good moment to look back at what I actually learned.

## Build the template once

The first one was [Farm Planet](../../projects/farm-planet/). I started with an app shell, home, collection and filter pages, in [React](https://react.dev/), then turned it into a marketplace template on [Next.js](https://nextjs.org/) with [Chakra UI](https://chakra-ui.com/) and [web3.js](https://github.com/web3/web3.js). A month later, [Crypto Katana](../../projects/crypto-katana/) needed a marketplace, and that template is what it was built on.

Every marketplace needs the same skeleton: a grid of items, filters on the side, a page per item and a page for what a wallet owns. Writing it once, properly, and shaping it for each client is the habit I'd keep from that period.

## A marketplace is mostly filters

In Crypto Katana, a play-to-earn game, every katana is an NFT put together from four parts: a blade, a handle, a hand guard and a scabbard, each with its own rarity. On top of that, every katana has attack, skill damage, durability and dexterity. Players want to filter by any of it, and combine the filters freely.

So most of the work wasn't the blockchain at all, it was the filtering: keeping it fast, keeping the state in one place ([Redux](https://redux.js.org/), in that case), and making the results make sense when someone picks six filters at once.

## The wallet is the account

There is no sign-up in these apps. You connect a wallet, and the collection page reads what that wallet owns. Building a user's page without a user table also means a lot less to store and a lot less to secure on our side.

<figure class="comic" style="--w: 280px">
<a class="comic-zoom" href="/p/comics/xkcd-2267-2x.png" data-width="560" data-height="789" data-title="xkcd 2267, Blockchain"><img src="/p/comics/xkcd-2267.png" srcset="/p/comics/xkcd-2267-2x.png 2x" width="280" height="394" alt="An xkcd flowchart. &quot;Should your project use a blockchain?&quot; leads to &quot;Are you making the decision using a flowchart you found?&quot; Yes leads to No. No leads to &quot;You definitely are&quot;, and from there, to No." loading="lazy" decoding="async"></a>

<figcaption>

"Blockchains are like grappling hooks, in that it's extremely cool when you encounter a problem for which they're the right solution, but it happens way too rarely in real life." [xkcd 2267, Blockchain](https://xkcd.com/2267/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## Landing pages sell a mood

[Yukiments](../../projects/yukiments/) and [Cybertown](../../projects/cybertown/) were mostly about the look. Yukiments was soft, clouds, rainbows and sparkles drifting around its showcase, tokenomics, roadmap and FAQs. Cybertown was the opposite: a synthwave city in parallax, with the collection, the roadmap and the team framed in [augmented-ui](https://augmented-ui.com/)'s angled cyberpunk panels, and [React Spring](https://www.react-spring.dev/) and [tsParticles](https://particles.js.org/) doing the motion.

With pages like these, the code is the easy part. The hard part is getting the feeling right, and keeping all that motion smooth on a cheap phone. I designed both of them myself, so the feeling was mine to get right.

## Wrapping up

Some of the projects launched and some were short-lived, but the deadlines were relaxed and the clients were chill, so working with them was easy.

The market turned this spring, and the hype is mostly gone. What stays is the work itself: a reusable marketplace, a lot of practice with heavy filtering and animation, and Cybertown, which is [open source on my GitHub](https://to.ouss.es/cybertown/source) if you want to take a look. Looking back, I was on the fence about NFTs, but curiosity is what got me to take those projects in the first place.

---
title: Redesigning my portfolio
date: 2023-03-12T12:00:00Z
summary: The third version of my portfolio, and the first one I designed before writing a line of code.
note: The redesign went live in February 2023, with a follow-up release in March.
tags: [Design, Figma, Next.js]
projects: [portfolio]
---

My [portfolio](../../projects/portfolio/) has a new look, and for once, it existed before the code did. This is the third version since 2018, and the first one I designed properly, in Figma, before opening my editor.

## Two versions of the same mistake

The first version, in 2018, was a single HTML page I wrote by hand. It did the job: it put my work in one place for the first time. The second, last year, was a reset, again one HTML page, starting over instead of patching the old one.

Both were built the same way: I opened the editor and designed in the browser, one tweak at a time. That works for a while, then every new section looks a little different from the last one, and you end up with a page that is fine in parts and messy as a whole.

<figure class="comic" style="--w: 455px">
<a class="comic-zoom" href="/p/comics/xkcd-844.png" data-width="455" data-height="695" data-title="xkcd 844, Good Code"><img src="/p/comics/xkcd-844.png" width="455" height="695" alt="An xkcd flowchart, &quot;How to write good code&quot;. Start project. Do things right or do them fast? Fast: code fast until it almost works, but has become a mass of kludges and spaghetti code. Right: code well until the requirements change. Either way: throw it all out and start over. &quot;Good code&quot; is reached only from a question mark." loading="lazy" decoding="async"></a>

<figcaption>

"You can either hang out in the Android Loop or the HURD loop." [xkcd 844, Good Code](https://xkcd.com/844/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## Designing it first

So this time I drew the whole thing in Figma first: the layout, the type, the colors, and how it behaves on a phone.

It actually started with the logo. The Eclipse logo came first, and the rest of the design grew out of it.

The nice thing about a design file is that changing your mind is cheap. Moving a section in Figma takes a second, moving it in code means touching markup, styles and probably breaking something on mobile. By the time I started coding, most of the decisions were already made.

## Building it

I built it with Next.js and React, splitting the design into components that match the Figma frames one to one, so the code reads like the design.

With a reference, the build itself gets almost boring, in a good way. Every question like "how much space goes here?" already had an answer in the file.

## What I learned

Design first, then code. It sounds obvious.

The design is on [Behance](https://to.ouss.es/portfolio/behance), [Dribbble](https://to.ouss.es/portfolio/dribbble) and [Figma](https://to.ouss.es/portfolio/figma) if you want to see it without the code.

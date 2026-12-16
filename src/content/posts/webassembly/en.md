---
title: A fourth language for the web
date: 2019-12-08T12:00:00Z
summary: WebAssembly became a web standard this week, so browsers now run a fourth language beside HTML, CSS and JavaScript, and JavaScript is no longer the only way in.
note: WebAssembly, a web standard from December 2019.
tags: [WebAssembly, C#]
---

For as long as I've been building for the web, it has had three languages: HTML for what a page holds, CSS for how it looks, and JavaScript for everything it does. Whatever ran on the server, in the browser it all came down to those three. On Thursday, the group that sets the web's standards, the W3C, added a fourth: WebAssembly is [now an official web standard](https://www.w3.org/press-releases/2019/wasm/).

It's been a while since a piece of tech news made me want to open an editor rather than close a tab.

## What it is

WebAssembly isn't a language you write by hand, the way you write JavaScript. You write your program in another language, like C or C++, and a tool turns it into a small file that the browser can load and run beside its JavaScript, close to as fast as a program on your own computer. It runs inside the page with the same limits as everything else on it, so it can't touch anything the page couldn't. And it doesn't replace JavaScript: the two work together.

None of this is brand new, which is part of what I like about it. The main browsers have all supported it since 2017, and Figma, the design tool, wrote back then that it had [cut their load time by more than three times](https://www.figma.com/blog/webassembly-cut-figmas-load-time-by-3x/). What changed this week is that it's an official standard now, not just something a few browser makers agreed on.

## Code that already exists

The part that gets me is this. Decades of software have been written in languages like C and C++: programs that handle images, video, even whole games. Until now, bringing any of it to the web meant rewriting it in JavaScript, or not bringing it at all. Now it can be converted and loaded into a page as it is.

And not only C. In [Marrakech](../worldskills-2019/), I spent months writing little but C#, and since May, I've spent my days in [Angular](../first-job/), on the other side of that line. Microsoft is working on a way to run C# in the browser too, using WebAssembly. It isn't finished, since it's still an early preview, but the language I trained in and the place I work every day meeting, in the browser of all places, is something I didn't see coming this year.

That's what feels new. In the browser, it was always JavaScript or nothing. The web hasn't picked a winner this time: it picked a way to run things, and left the choice of language to us.

## Safe by design

Running code from anywhere on the web only works if it's safe. WebAssembly is built so that a program can't touch anything it isn't given: no files, no network, nothing beyond what the page hands over. That's what makes it safe to run in a page, and people are already talking about using the same idea outside the browser, on servers and other devices, where the same file could run anywhere.

It's a cycle tech keeps going around (_and xkcd has noticed it too_):

<figure class="comic" style="--w: 544px">
<a class="comic-zoom" href="/p/comics/xkcd-2044-2x.png" data-width="1087" data-height="1177" data-title="xkcd 2044, Sandboxing Cycle"><img src="/p/comics/xkcd-2044.png" srcset="/p/comics/xkcd-2044-2x.png 2x" width="544" height="589" alt="An xkcd comic, four panels in a loop, joined by arrows. First: &quot;I wish these parts could communicate more easily.&quot; Second: &quot;Ooh, this new technology makes it easy to create arbitrary connections, integrating everything!&quot; Third: &quot;Uh-oh, there are so many connections it&#x27;s creating bugs and security holes!&quot; Fourth: &quot;Ooh, this new technology makes it easy to enclose arbitrary things in secure sandboxes!&quot; And the arrow leads back to the first." loading="lazy" decoding="async"></a>

<figcaption>

"All I want is a secure system where it's easy to do anything I want. Is that so much to ask?" [xkcd 2044, Sandboxing Cycle](https://xkcd.com/2044/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

Every few years, something new connects everything, and then something newer has to wall it back off. WebAssembly starts with the wall: nothing is connected until it's handed over. Whether that breaks the cycle or only turns it once more, I don't know yet. But it's the first time I've seen the wall come first.

## What I'm taking from it

That the web keeps growing without growing old. It's been around for decades, and it just learned a new language.

That a good standard doesn't pick a winner; it makes room. WebAssembly doesn't ask anyone to give up JavaScript, or C, or C#. It asks them to meet.

That being safe and being free can go together. What makes WebAssembly safe to run anywhere is the same thing that makes it worth running everywhere.

And that what you learn in one place can turn up in another. The C# I trained on and the browser I work in seemed like two separate worlds this spring. This week, they got a little closer.

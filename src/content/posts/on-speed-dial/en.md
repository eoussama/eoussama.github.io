---
title: On speed dial
date: 2021-03-14T12:00:00Z
summary: Seven months after a release, on working close to the client and its support, where features, bugs and whatever is on fire right now all land on the same desk.
note: Seven months after a release, in March 2021.
tags: [Angular, Career]
---

[Seven months ago](../running-on-empty/), a few days before the app went out, I wrote that I kept telling myself things would ease up after the release. They didn't, and I suspect, looking back, that part of me knew they wouldn't. A release isn't a finish line. It's the moment the app stops being ours and starts being everyone's, and everyone has something to say about it.

## Since the release

Since the release, I've worked closer to the client than ever, and closer to its support, who stand between the people using the app and us. In practice, that means being on speed dial. A message comes in, a screenshot follows, and whatever I was doing a minute ago waits.

Before the release, my day had a shape: a feature to build, a part of the code to clean up, a plan for the week. Now, the plan for the week is a suggestion. Features still have to be built, but they share the day with bugs reported by real people, on devices I don't have, in situations I never thought to test, and with the things that can't wait at all, the ones happening right now, to someone, while I read about them.

<figure class="comic" style="--w: 658px">
<a class="comic-zoom" href="/p/comics/xkcd-1700-2x.png" data-width="1315" data-height="536" data-title="xkcd 1700, New Bug"><img src="/p/comics/xkcd-1700.png" srcset="/p/comics/xkcd-1700-2x.png 2x" width="658" height="268" alt="An xkcd comic. &quot;Can you take a look at the bug I just opened?&quot; &quot;Uh oh. Is this a normal bug, or one of those horrifying ones that prove your whole project is broken beyond repair and should be burned to the ground?&quot; &quot;It&#x27;s a normal one this time, I promise.&quot; &quot;Ok, what&#x27;s the bug?&quot; &quot;The server crashes if a user&#x27;s password is a resolvable URL.&quot; &quot;I&#x27;ll get the lighter fluid.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"There's also a unicode-handling bug in the URL request library, and we're storing the passwords unsalted ... so if we salt them with emoji, we can close three issues at once\!" [xkcd 1700, New Bug](https://xkcd.com/1700/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## The weight of maintenance

Nobody warns you how much maintenance a newly released app needs. You'd think the young ones need the least, being new; it's the other way around. Every assumption we made while building it is being tested at once, by people who don't know or care what we assumed, and every one that doesn't hold comes back as a ticket.

And it's draining in a way building never was. Building is tiring, but it moves forward, and at the end of the day there's something that wasn't there in the morning. Maintenance mostly moves sideways. A day spent putting out fires ends where it started, minus the fires, and the next day brings new ones. Some weeks, it's honestly soul-crushing: the feeling that I'm not building anything anymore, only keeping something from falling over.

Being the only one on the front end hasn't helped. Anything a user can see is mine, and almost everything a user reports is something they can see.

## And yet

Every now and then, it pays off in a way building never did. A bug gets reported in the morning, fixed by the afternoon, and the reply comes back that it works now, and somewhere, someone gets on with their day because of it. Before the release, the people using the app were an idea. Now they have names, and problems, and sometimes, a thank-you.

It doesn't happen often enough to make up for the rest. But it happens often enough to remind me why the rest is worth doing.

## Between the calls

That a release is the start of the work, not the end of it, and that anyone planning one should plan for what comes after, too.

That working close to the client teaches you things no specification will: what people actually do with what you built, as opposed to what you built it for.

And that being reachable at all times is not the same as being useful at all times. I'm still learning where one ends and the other begins.

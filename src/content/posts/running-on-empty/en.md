---
title: Running on empty
date: 2020-08-13T12:00:00Z
summary: A few days before the app I've worked on since my first day goes out, on the code we inherited, being its only front-end developer, and the burnout that came with getting it there.
note: Days before a release, in August 2020.
tags: [Angular, Career]
---

On Monday, the app I have been working on since [my first day](../first-job/) goes out. It's the moment the whole team has been working toward for over a year, and I should be excited. Mostly, I'm tired, in a way a weekend doesn't fix, and I think it's worth writing down why before the release makes it easy to forget.

## What we inherited

When I joined, the app wasn't starting from nothing. A freelancer had been looking after its codebase before us, and by the time I arrived, he was long gone. What he left behind was spaghetti: logic tangled across files that had no business knowing about each other, features that were broken, and key features that were simply missing, though the rest of the app behaved as if they were there.

So before we could build, we had to clean. Every feature we added meant first untangling the code it had to sit on, and every fix had a way of uncovering two more things to fix. That kind of work is slow, and worse, it's invisible: a week spent making something work the way it always should have looks, from the outside, like a week in which nothing happened.

## One front end, one developer

There were three of us on it. The other two were focused on the back end, and I was the only one on the front end. That meant every screen, every form and every bug a user could see went through me, and there was no one to split it with.

I wouldn't change who I worked with; I learned a great deal from both of them. But being the only one on a whole layer of an app is its own kind of weight. There's no one to pick up where you leave off, no one who knows that part of the code well enough to tell you it's fine to stop for the day, and no one who'll notice, before you do, that you've been running on empty.

## How it crept up

It didn't arrive all at once, and that's what made it hard to see. A year ago, I called the pace [refreshing](../first-job/), and I meant it. The pace hasn't changed since. What changed is how long I've kept it up, on top of cleaning up after someone else, as the only one who could.

There was always one more thing to finish before the release, and the release was always the reason to finish it. I kept telling myself it would ease up afterward, which is probably what everyone who burns out tells themselves.

<figure class="comic" style="--w: 355px">
<a class="comic-zoom" href="/p/comics/xkcd-2200-2x.png" data-width="710" data-height="931" data-title="xkcd 2200, Unreachable State"><img src="/p/comics/xkcd-2200.png" srcset="/p/comics/xkcd-2200-2x.png 2x" width="355" height="465" alt="An xkcd comic: an error message, above someone typing at a laptop. &quot;If you&#x27;re seeing this, the code is in what I thought was an unreachable state. I could give you advice for what to do. But honestly, why should you trust me? I clearly screwed this up. I&#x27;m writing a message that should never appear, yet I know it will probably appear someday. On a deep level, I know I&#x27;m not up to this task. I&#x27;m so sorry.&quot; The caption: never write error messages tired." loading="lazy" decoding="async"></a>

<figcaption>

"ERROR: We've reached an unreachable state. Anything is possible. The limits were in our heads all along. Follow your dreams." [xkcd 2200, Unreachable State](https://xkcd.com/2200/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## Before Monday

That inherited code costs more than it looks. A codebase that runs is not a codebase that works, and the gap between the two is paid for in someone's time, usually without anyone budgeting for it.

That a pace which is refreshing for a few weeks isn't one you can hold for a year. Speed is a good thing in a team, but it needs somewhere to rest.

And that being the only one on something means you're also the only one who can tell when you've had enough. Nobody else is going to say it, so I'll have to learn to.

The app goes out on Monday. I'm proud of what it has become, and I'll be glad to see it out the door.

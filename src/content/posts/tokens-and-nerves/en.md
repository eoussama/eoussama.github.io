---
title: Don't spend tokens to save your nerves
date: 2026-12-01T12:00:00Z
summary: "The popular advice is to stop watching the usage meter and just spend tokens. Why I don't buy it: who the meter is for, what the friction is good for, and what spending to avoid stress actually costs."
note: A follow-up to my post on agentic coding.
tags: [AI, Agents, Workflow]
---

There's a piece of advice going around a lot lately, and it goes something like this, stop rationing your tokens. The usage meter is stressing you out, you're holding back prompts, picking worse tools to save quota, and that's backwards, tokens are cheap and your nerves aren't, so just spend them.

I get the appeal, I really do, nobody likes watching a progress bar decide how much work they get done today. But the more I think about it, the less I agree with it, and this post is about why.

## Who the meter is for

Let's start with the obvious. The meters, the limits, the tiers, the "you've reached your limit, upgrade for more", all of it is designed by the companies selling the tokens. And "stop worrying and spend" is, word for word, what anyone selling something by the unit would love you to believe.

I'm not saying there's some conspiracy here, it's just incentives, a company that charges per token is going to build a product that makes spending tokens feel easy and natural, and that's fine, that's business. But when the advice to stop counting lines up that perfectly with the seller's interests, it's worth at least a second look before taking it.

## Rationing is a reasonable reaction

Now, that moment where you hold back a prompt because it might tip you over the limit, the advice treats it as a problem to fix. I'm not so sure it is. That little bit of friction forces a question that's actually useful, do I need the model for this?

A surprising amount of the time, the honest answer is no. It's a function I could read in two minutes, an error message that says exactly what's wrong if I bother reading it, a doc page I already know exists. The meter made me stop and think about that, and removing the meter also removes that moment of thinking, which I'm not convinced is a win.

## Spending tokens to avoid thinking

This is the part that bothers me the most. Some of the stress the advice wants to get rid of isn't the meter at all, it's the problem itself. Hard problems are uncomfortable, that's kind of what makes them hard, and sitting in that discomfort for a while is usually how you end up understanding them.

Throwing tokens at that feeling makes it go away, sure, but it often takes the understanding with it. A loop of "try again", "still wrong", "try something else", "make no mistakes" with an agent feels productive (okay, not the "make no mistakes" one), there's text moving on the screen, but more often than I'd like to admit, it's just me avoiding the part where I sit down and think. The nerves were telling me something, and I paid to stop hearing it.

<figure class="comic" style="--w: 371px">
<a class="comic-zoom" href="/p/comics/xkcd-1838-2x.png" data-width="742" data-height="877" data-title="xkcd 1838, Machine Learning"><img src="/p/comics/xkcd-1838.png" srcset="/p/comics/xkcd-1838-2x.png 2x" width="371" height="439" alt="An xkcd comic. One stick figure asks: &quot;This is your machine learning system?&quot; The other, standing with a paddle on a heap of data and linear algebra: &quot;Yup! You pour the data into this big pile of linear algebra, then collect the answers on the other side.&quot; &quot;What if the answers are wrong?&quot; &quot;Just stir the pile until they start looking right.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"The pile gets soaked with data and starts to get mushy over time, so it's technically recurrent." [xkcd 1838, Machine Learning](https://xkcd.com/1838/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## The bill is real

Tokens aren't free, and "cheap" depends a lot on where you're standing. A subscription priced with Silicon Valley salaries in mind is a rounding error for some developers and a real monthly expense for a lot of others around the world, and API bills have a way of growing quietly until the day they don't. Telling everyone to stop counting assumes everyone can afford not to.

And behind every token there's hardware and electricity somewhere, so even if the price on my screen is small, the cost doesn't disappear just because I'm not the one paying all of it.

## What happens when the meter changes

If my whole workflow only works with a generous limit and a model I don't control, then my workflow belongs to someone else's pricing page. Prices change, limits tighten, models get deprecated, and every one of those is a decision made far away from me, that I'll find out about in a changelog.

That's a big part of why I keep running models on my own machine (_I wrote about that a while back_). Not because they're better, they mostly aren't, but because a workflow that still works when the meter changes is a workflow I actually own.

## What I do instead

So instead of spending freely, I try to spend on purpose:

- **Ask whether I need a model at all.** Sometimes the fastest tool is reading the code.
- **Match the model to the job.** Renaming, summarizing, pulling things out of a log, a small or local model handles these, and the big one is for the work that actually needs it.
- **Keep the context lean.** Not to save quota, but because a model buried in an hour of conversation gives worse answers, a fresh session and a pointer to the right file beat pasting everything.
- **Let the checks talk.** When `pnpm check` fails, its output says what's wrong in fewer words than my third "still wrong" would.
- **Treat the limit as a stopping point.** When I hit it, that's usually a good moment to stop generating and start reading what I already have.

## Where I land

I'm not saying never spend tokens, I use them every day, most days in moderation, but rarely if ever a lot of them. What I'm against is the idea that the meter is the thing to get rid of, and that spending more is the way to feel less stressed. Sometimes the stress is the meter, and sometimes it's the work asking me to slow down, and I'd rather keep being able to tell the two apart.

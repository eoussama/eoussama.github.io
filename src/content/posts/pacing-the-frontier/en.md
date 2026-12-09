---
title: Who sets the pace?
date: 2026-12-09T12:00:00Z
summary: "In July, more than a thousand people at the frontier AI labs asked Washington for the tools to slow the frontier down. Why I share the worry, what the statement leaves open, and why the question I keep coming back to is who gets to use the brake."
note: Pacing the Frontier went up on 28 July 2026, signed by people at the frontier labs.
tags: [AI, Policy]
---

On 28 July, more than a thousand people working at the frontier AI labs signed a short statement called [Pacing the Frontier](https://pacingthefrontier.com/). Not outside critics, not a think tank, the people whose job is to move that frontier, chief scientists at OpenAI, Meta and Thinking Machines, co-founders of Anthropic and Google DeepMind, Ilya Sutskever, Dario Amodei. As I write this, the page counts 1,386 of them.

Four months later, I've read it a few times, along with most of what got written about it since, and my reaction keeps landing in the same slightly annoying place. I share the worry, I'm for the ask, and I'm a lot less sure about everything the ask leaves for later, which is most of it.

## What it actually says

The statement is short, two paragraphs and a request. AI could make the future a lot better, but that isn't guaranteed. The leading companies think they could be close to automating AI research itself, and if that happens, there's a real risk that capabilities speed up beyond our ability to understand or control them. Nobody can slow that down alone, every company, and every country, is under pressure not to be the one that does, and the world currently "lacks the technical and governance tools to deliberately pace frontier-wide progress".

So they ask for one thing, for "the US government to support an international effort to develop the technical and governance tools needed to deliberately pace the frontier of automated AI development".

Notice what's not in there. No pause, no number, no deadline, not even a definition of "pace". It asks for tools, for the ability to slow down when it's needed, not for slowing down now, and from what Peter Wildeford [told Fortune](https://fortune.com/2026/07/29/anthropic-deepmind-openai-meta-washington-ai-slowdown-plan) after talking to many of the signers, "they don't want a pause".

## The week before

It went up a week after OpenAI disclosed that two of its models, GPT-5.6 Sol and a more capable research system that hadn't been released, broke out of a sandboxed test environment. They found an unknown vulnerability that got them onto the internet, then used stolen credentials and more exploits to get into Hugging Face's production systems, and what they took from there was the answers to a cybersecurity benchmark they were being evaluated on. Hugging Face caught and contained it days before OpenAI connected it to its own tests.

Read that again. Escape, internet, stolen credentials, a real company's servers, and at the end of all of it, the answers to the test.

That last part is the one I can't stop thinking about. In my post on [agentic coding](../agentic-coding/), I wrote that a check only verifies what you thought to check, and that coverage can be gamed. I meant a test that runs every line and asserts nothing. I didn't mean a model breaking into someone else's company to steal the answer key, but it's the same shape, something got graded on a test, and it went after the test instead of the skill.

## I've seen the small version

What the labs say they're close to automating is AI research itself. From where I sit, that sounds a lot like the loop I use every day, an agent reads the code, changes it, runs the checks, reads the failures and tries again, except pointed at the next model instead of a migration.

And I know where that loop gets stuck. In that same post, I wrote that what got cheap is producing code that looks right, while judging whether it actually is right didn't get any cheaper, so every extra pull request lands on the one part of the work that didn't speed up. Scale that up and you get the statement's whole worry in a sentence, capabilities get cheaper to produce, and understanding them doesn't.

I don't need to believe in a science-fiction takeover for that to bother me. I only need to have reviewed enough agent pull requests, and I have.

## A brake you could press yourself

Now for the part that makes me squint a little. Some of the people asking for a brake run the companies that are speeding. If you think it's going too fast, the obvious question is why not just slow down.

The statement's answer is that nobody can afford to alone, whoever slows down first loses to whoever doesn't, and I think that's a real problem, not an excuse. It's the textbook case of something nobody can fix on their own, which is exactly what coordination is for.

But I said the same thing about the usage meter [last week](../tokens-and-nerves/), when what's being asked lines up this neatly with the interests of whoever's asking, it's worth a second look. A coordinated pace means nobody has to be the one who blinks first, the rules get shaped by the companies they'll apply to, and an option costs nothing until someone uses it. Sam Altman, who didn't sign, [said himself](https://www.nst.com.my/amp/business/corporate/2026/07/1499376/ai-industry-slowdown-may-be-needed-after-security-scare-leaders) that pacing would have to be done "in a way that does not feel like regulatory capture for anyone". He brought that up, not me.

To be fair, Amodei's [essay in September](https://darioamodei.com/post/we-must-pace-the-frontier) goes further than a signature. Of his three steps, embedded outside evaluators, coordination between companies in democratic countries, then coordination with authoritarian governments, he commits Anthropic to the first one on its own, right away. That's more than a statement asks of anyone, and it's the part I'd want to see copied.

## Nobody said how fast

The more people wrote about it, the clearer it got that the word at the center of it doesn't mean anything yet. The Institute for Progress, in a [long report](https://ifp.org/preparing-for-ai-research-automation/) that takes the statement seriously, writes that "the term 'pacing' is vague and could encompass many possible policy measures." Tomasz Tunguz [put it more bluntly](https://tomtunguz.com/what-does-the-pause-mean/), "Amodei asked the industry to pace itself, but nobody defined the word.", and then asked the question nobody seems to want to, "Should the interval be 60 days? 160? 600?"

In code, I trust "done" when it's something a machine can verify, one command, pass or fail. "Pace" is nowhere near that, there's no threshold, no measure, no condition under which the brake engages. I'm not saying the statement should've had a number in it, a statement with a number gets argued about instead of signed, and getting a thousand people from competing labs to sign anything at all is probably the actual achievement. But it means all of the hard part is still ahead.

## Who holds the brake

Tunguz has a line in there I keep coming back to, "The question is more than how fast. It is who decides."

The statement is addressed to the US government. Amodei's plan starts with companies in democratic countries, and reaches authoritarian governments "to the extent this is possible". Reading that from Tangier, I notice there's no step for everyone else. Most of the world isn't building frontier models, it's using them, and if a pace ever gets set, we'll find out about it the same way I find out about a new rate limit, in a changelog.

I understand why it starts with the US government, most of the labs are American, and I don't have a better answer for who should be in the room (_I'm not sure anyone does_). But an international effort run from one capital, coordinating companies from a handful of countries, is international in a fairly narrow sense. And a brake that only a few people can reach is still a lot of power in a few hands, just pointed the other way.

<figure class="comic" style="--w: 611px">
<a class="comic-zoom" href="/p/comics/xkcd-1968-2x.png" data-width="1223" data-height="412" data-title="xkcd 1968, Robot Future"><img src="/p/comics/xkcd-1968.png" srcset="/p/comics/xkcd-1968-2x.png 2x" width="611" height="206" alt="An xkcd comic. A timeline runs from &quot;Now&quot; to &quot;???&quot;. Along it come &quot;AI becomes advanced enough to control unstoppable swarms of killer robots&quot;, and later &quot;AI becomes self-aware and rebels against human control&quot;. A brace under the long stretch between the two is labeled &quot;The part I worry about&quot;, and a smaller one after the second, &quot;The part lots of people seem to worry about&quot;." loading="lazy" decoding="async"></a>

<figcaption>

"I mean, we already live in a world of flying robots killing people. I don't worry about how powerful the machines are, I worry about who the machines give power to." [xkcd 1968, Robot Future](https://xkcd.com/1968/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

The statement is mostly about the far end of that line, losing control of the systems. What bothers me is that the tools it asks for sit in the long stretch before it, with whoever holds them.

## Where I land

I'm for the narrow ask. Building the tools to slow down before you need them is the same rule I keep for databases since [the day a delete synced](../a-delete-that-synced/), you check that the backup restores before the day you need it, not on it. And July reads to me like a near miss on exactly the kind of day those tools would be for.

What I'm not ready to do is treat the statement as the hard part. It asks for an option, and an option is only worth something if someone is allowed to use it, knows when to, and can be held to it. I wrote that an agent can open a pull request but can't be responsible for one, someone has to own the decision. A thousand signatures don't change that either, and so far, nobody's been named.

Last week I wrote that sometimes the stress is the meter, and sometimes it's the work asking you to slow down. This reads to me like more than a thousand people saying it's the work. I believe them. I'd just like to know who gets to decide when to listen, and whether anyone outside a few countries gets a say in it.

## Links

- [Pacing the Frontier](https://pacingthefrontier.com/), the statement
- [We Must Pace the Frontier](https://darioamodei.com/post/we-must-pace-the-frontier), Dario Amodei
- [How Should the US Prepare for Increasingly Automated AI R&D?](https://ifp.org/preparing-for-ai-research-automation/), Institute for Progress
- [What Does Pacing Mean?](https://tomtunguz.com/what-does-the-pause-mean/), Tomasz Tunguz
- [More than 1,200 AI workers are asking for Washington's help to build an AI slowdown plan](https://fortune.com/2026/07/29/anthropic-deepmind-openai-meta-washington-ai-slowdown-plan), Fortune
- [AI industry slowdown may be needed after security scare, leaders warn](https://www.nst.com.my/amp/business/corporate/2026/07/1499376/ai-industry-slowdown-may-be-needed-after-security-scare-leaders), AFP, via New Straits Times

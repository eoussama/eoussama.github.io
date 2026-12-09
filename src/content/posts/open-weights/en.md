---
title: Open weights aren't open source
date: 2024-11-10T12:00:00Z
summary: Two weeks after the Open Source Initiative published its definition of open source AI, what the word promises, what most "open" models actually give you, and why open weights are still worth a lot to me.
note: The OSI released version 1.0 of its Open Source AI Definition on 28 October 2024.
tags: [AI, LLM, Open source]
---

Two weeks ago, the Open Source Initiative published version 1.0 of its Open Source AI Definition, the first attempt by the people who've been defining open source since the nineties to say what it means for a model. Meanwhile, "open source" is on pretty much every model announcement this year, and most of them mean something a lot narrower.

I run models on my own machine (_I wrote about that [last month](../local-language-models/)_), so this isn't an abstract argument for me. Whether a model is "open" decides what I'm actually allowed to do with it, and for most of them, the honest answer is in the license file, not in the announcement.

## What open source means for code

For software, open source has a pretty precise meaning. You get the source, the form you'd actually edit, and a license that lets you use it, study it, change it and share it, for any purpose, without asking anyone. Those last words matter. A license that says "free, unless you're too big" or "free, except for these uses" might be generous, but it isn't open source.

## What the source of a model is

A model is harder. The weights are what runs, but nobody writes weights by hand, they're the output of training, which takes data, training code and a lot of compute. So what's the source? The OSI's answer is all three: detailed information about the training data, the complete code used to train and run the model, and the weights themselves, under terms that give you the same four freedoms as code.

Notice it asks for information about the data, not the data itself. I get why, a lot of training data can't legally be shared again, but it means a model can qualify without anyone being able to rebuild it exactly. Whether that's a sensible compromise or a hole, I honestly don't know yet (_I lean towards sensible, ask me again in a year_).

<figure class="comic" style="--w: 500px">
<a class="comic-zoom" href="/p/comics/xkcd-927-2x.png" data-width="1000" data-height="567" data-title="xkcd 927, Standards"><img src="/p/comics/xkcd-927.png" srcset="/p/comics/xkcd-927-2x.png 2x" width="500" height="283" alt="An xkcd comic titled &quot;How standards proliferate (see: A/C chargers, character encodings, instant messaging, etc.)&quot;. First panel: &quot;Situation: there are 14 competing standards.&quot; Second panel, two people talking: &quot;14?! Ridiculous! We need to develop one universal standard that covers everyone&#x27;s use cases.&quot; &quot;Yeah!&quot; Third panel, labeled &quot;Soon:&quot;: &quot;Situation: there are 15 competing standards.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"Fortunately, the charging one has been solved now that we've all standardized on mini-USB. Or is it micro-USB? Shit." [xkcd 927, Standards](https://xkcd.com/927/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## What most "open" models give you

What most releases actually give you is the weights, the code to run them and a license. That's a lot, it's what lets me download a model, quantize it, run it offline and fine-tune it, but it's closer to a compiled program you're allowed to patch than to source code. You can change what it does, you can't see how it was made, and you can't make it again.

There's already an honest word for that, and some companies use it. Mistral's announcement in May calls Codestral "a 22B open-weight model", and I think "open weights" fits most of what's out there.

## Read the license, not the announcement

Take Llama, the family most of the "open source AI" conversation is about. Mark Zuckerberg's letter in July called Llama 3.1 405B the first frontier-level open source AI model. Its license says something else. If, the day it came out, your products had more than 700 million monthly active users the month before, you "must request a license from Meta". Share it, or anything built with it, and you have to display "Built with Llama", and a model you train or improve with it, or with what it outputs, has to start its name with "Llama" once you share that too. And however you use it, you agree to an acceptable use policy that Meta writes.

Compare that with the first freedom in the definition, using it for any purpose without asking permission. Most of us will never get near 700 million users, so in practice the clause barely matters to us, but "free, unless you're big enough to be a rival" is a business decision (_a reasonable one, maybe_), not open source.

It's not just Meta. Google's Gemma comes with its own terms of use and a prohibited use policy. Mistral shows how mixed it gets inside one company: Mixtral 8x22B in April and Mistral NeMo in July are Apache 2.0, a real open source license, while Codestral is under a non-production license, for research and testing, and Mistral Large 2 under a research license that keeps it out of commercial use. Qwen 2.5, in September, is Apache 2.0 for all its sizes but two, the 3B and the 72B. Microsoft's Phi-3 is MIT.

So "open" can mean anything from Apache 2.0 to "look, but don't ship".

## What fully open looks like

It does exist. AI2's OLMo, back in February, came with the weights, the training code, the full training data along with the code that produced it, and over five hundred checkpoints per model, the code and weights under Apache 2.0. With enough GPUs, you could train it again and check every claim made about it. That's the bar the word used to imply, and it's rare.

## Why the word matters

It's tempting to call all this pedantry, the weights are out, who cares what they're called. I care, for three reasons:

- **What I'm allowed to do.** For a side project it rarely matters, for client work the license decides whether I can ship it at all, and "open source" in a headline tells me nothing about that.
- **What I can check.** Without the data, nobody outside can check what a model was trained on, whether a benchmark leaked into it, or why it answers the way it does. The weights let you use a model, only the rest lets you audit it.
- **What the law reads.** The EU's AI Act, in force since August, gives general-purpose models released under a free and open-source license, with their weights public, lighter obligations from next August, as long as they're not big enough to count as a systemic risk. Once a word decides who does the paperwork, what it means stops being an argument between nerds.

## Where I land

For what I do every day, open weights are most of what I need. They're why I can run a model on my own desk, keep my notes off someone else's server and keep working when the connection drops, and I'm glad for every one of them, Llama included.

I'd just like the words to mean things. "Open weights" is a perfectly good, honest description of what most of these releases are, and I'd rather companies used it, and kept "open source" for releases like OLMo, where you get everything it takes to make the model again. Until then, I'll do what I do with any dependency, skip the announcement and read the license.

## Links

- [The Open Source AI Definition 1.0](https://opensource.org/ai/open-source-ai-definition), Open Source Initiative
- [Llama 3.1 Community License](https://www.llama.com/llama3_1/license/), Meta
- [Open Source AI Is the Path Forward](https://about.fb.com/news/2024/07/open-source-ai-is-the-path-forward/), Mark Zuckerberg
- [Codestral](https://mistral.ai/news/codestral/), Mistral AI
- [OLMo: Open Language Model](https://allenai.org/blog/olmo-open-language-model-87ccfc95f580), AI2
- [Qwen2.5](https://qwenlm.github.io/blog/qwen2.5/), Qwen

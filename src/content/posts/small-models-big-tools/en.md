---
title: Small models, big tools
date: 2026-09-20T12:00:00Z
summary: A small model is weak on its own. Give it your notes, a web search and a few tools, and it does real work on a fraction of the GPU.
note: Follows my posts on local models and on retrieval over my own notes.
tags: [AI, Local models, Agents]
---

Ask a 3-billion-parameter model who won a match last night, or what a library's newest API looks like, and it'll answer, wrongly, and with full confidence. It doesn't know, and it can't know, everything it knows got squeezed into a few gigabytes months ago.

Now give that same model a web search, my notes and a calculator, and ask again. It searches, reads, and answers from what it found, same model, same laptop, the only difference is that the knowledge now lives in the tools instead of the weights.

## Let the tools hold the knowledge

And that's pretty much the whole idea. A big model is expensive because it carries a huge amount of knowledge and reasoning in its weights, but for a lot of everyday tasks, most of that is wasted, the facts I need are in my notes or on the web, and the math is better done by actual code anyway.

So the small model's job shrinks down to three things, understand the question, pick the right tool, and phrase the answer from whatever came back. That's a job a small model can handle, on a CPU or a modest GPU, without sending anything to anyone.

## The tools

The ones that pay off the most:

- **Retrieval over my own data**, the setup from my [RAG post](../rag-over-notion-and-obsidian/), Notion databases queried by their properties, Obsidian notes searched by section.
- **Web search**, for anything recent or public, so the model reads the results instead of its memory.
- **Code**, for dates, sums, unit conversions, a model doing arithmetic in its head will get it wrong eventually, one that calls a function won't.

## Keeping a small model on track

Small models are worse at calling tools than big ones, they pick the wrong one, make up arguments, or just loop forever. So most of the work is making that hard to get wrong:

- **Few tools, clearly described**, every extra tool is one more wrong choice to make, so short descriptions and strict argument schemas.
- **Validate every call**, a call that doesn't match its schema gets rejected and retried, never run.
- **A step limit**, after a few rounds without an answer, it stops and says so.
- **A way up**, when the small model can't settle a question, it hands it over to a bigger one, and most questions never need to.

This is also the question my thesis keeps circling around, how to orchestrate several agents so each one does the part it's good at, and a small model with good tools is about the simplest version of that.

Everyone's busy watching models get bigger, but personally, I find it a lot more interesting to see how small one can get once it stops trying to know everything.

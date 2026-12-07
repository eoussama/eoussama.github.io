---
title: Prediction is compression
date: 2025-04-13T12:00:00Z
summary: You hear that LLMs are compression algorithms. It's true, just not for the reason most people think, and once you see why, a lot of what they get right and wrong starts to make sense.
note: Most of the numbers come from DeepMind's Language Modeling Is Compression and Fabrice Bellard's ts_zip.
tags: [AI, LLM, Compression]
---

You've probably heard it by now, "LLMs are just compression". Ted Chiang called ChatGPT [a blurry JPEG of the web](https://www.newyorker.com/tech/annals-of-technology/chatgpt-is-a-blurry-jpeg-of-the-web) back in 2023, and DeepMind later put out a paper literally titled [Language Modeling Is Compression](https://arxiv.org/abs/2309.10668). Some people say it to sound deep, others to sound dismissive, and I wanted to know which part of it is actually true.

A while back, I took apart the other line people love, "LLMs are just expensive autocomplete", and it came down to one thing, [autocomplete is prediction](../autocomplete-is-prediction/). This one comes down to the same thing. It is true, just not in the way most people mean it, LLMs aren't special here, predicting and compressing are the same thing, and LLMs just happen to be the best predictors of text we have.

## Guessing well is compressing

Say you're sending a message to a friend who's really good at guessing. Whenever they'd guess the next word right, you don't need to send it, just a quick "yep, what you thought". You only spend real effort on the words they wouldn't have seen coming.

That's how compression works, and has since Claude Shannon worked it out back in 1948. Whatever is predictable costs almost nothing to store, whatever is surprising costs a lot, so the better you can predict what comes next, the smaller the file gets.

```chart
title: A sure guess is nearly free, a surprise is not
x: { label: how sure the model was the word would come (%), min: 0 }
y: { label: bits it takes to store, min: 0 }
series:
  - name: cost
    points: [[1, 6.64], [2, 5.64], [3, 5.06], [5, 4.32], [7, 3.84], [10, 3.32], [15, 2.74], [20, 2.32], [30, 1.74], [40, 1.32], [50, 1.0], [60, 0.74], [70, 0.51], [80, 0.32], [90, 0.15], [100, 0.0]]
```

Now put a language model in the friend's place. After "The capital of France is", it's almost sure the next word is "Paris", so storing "Paris" costs next to nothing. To get the text back, you run the same model on the other end, it makes the exact same guesses, and the text comes back exactly as it was, not a word changed.

And it works scarily well. DeepMind tried it with Chinchilla 70B on enwik9, the first gigabyte of an old English Wikipedia dump and the classic test file for compressors. gzip gets it down to 32% of its size, Chinchilla got it down to 8.3% (_part of that is probably memory though, Wikipedia was in its training data_). It even beat PNG on images and FLAC on audio, two formats built exactly for that, while being trained mostly on text.

## You can actually try it

The one that got me is [ts_zip](https://bellard.org/ts_zip/), by Fabrice Bellard (_the person behind FFmpeg and QEMU_). It's an actual compressor for text files, with a small language model inside, RWKV, 169 million parameters. On that same gigabyte of Wikipedia, it gets down to about 135 MB, where xz, the usual go-to for squeezing text, stops at about 213 MB.

Bellard lists it against xz on a few of the classic test files, two books, Wikipedia, and the Linux source code, and it wins on every one of them, on the two books, it takes about half the space xz does:

```chart
title: How many bits each byte takes, xz against ts_zip
horizontal: true
x: { label: bits per byte (8 is not compressed at all), min: 0 }
categories: [alice29.txt, book1, enwik8, enwik9, linux-1.2.13.tar]
series:
  - name: xz
    values: [2.551, 2.717, 1.989, 1.707, 1.441]
  - name: ts_zip
    values: [1.142, 1.431, 1.106, 1.084, 1.021]
```

There's a catch though, and it's kind of the whole point. To decompress, you need the exact same model, and the model is a file too, about 169 MB of it. Count it, and ts_zip loses to xz even on that gigabyte of Wikipedia, it only pays off once lots of files share the same model. It's also slow, about 1 MB per second even on an RTX 4090, and without a GPU, it's barely usable.

Chinchilla has the same problem, only much bigger. Its weights are around 140 GB, so once you count them, its 8.3% turns into about 14,000%. A compressed file is only as small as the file plus whatever you need to open it.

## So what's actually compressing?

Not the LLM specifically. Compressors were predicting the next character decades before transformers, LLMs are just much better at it. And not neural networks either, a network only compresses what it's trained to predict, an image classifier predicts labels, so labels are all it could ever compress.

What does it is prediction, and the way models are trained. The loss a language model brings down during training is, quite literally, how much space its training data would take if you compressed it with that model. Every time the loss goes down, so does the compressed size. Training a language model is shrinking a really big file, whatever the architecture.

## The other meaning, a blurry copy

When Ted Chiang says "blurry JPEG" though, he means something else, that the model itself is a lossy copy of what it read. And the numbers back that up. Llama 3 8B was trained on over 15 trillion tokens, roughly 60 TB of text, and its weights take about 16 GB. That's around 3,700 to 1, while the best lossless compressors manage about 9 to 1 on Wikipedia. Most of what it read simply isn't in there.

A lossy compressor keeps what repeats, and that's exactly what we see, [models answer questions about popular things far better than about rare ones](https://arxiv.org/abs/2211.08411), and the more documents mention something, the better it's kept.

The gaps get filled with something that looks right. In 2013, David Kriesel found that some Xerox scanners were changing digits in scanned documents, a 6 turning into an 8, because their compression reused similar-looking blocks of pixels from elsewhere on the page. Chiang opens his essay with that story, and honestly, it's a better picture of hallucination than "blurry" is, the copy isn't blurry at all, it's sharp, and wrong.

And the flip side, whatever repeats too much gets kept word for word. In late 2023, researchers [got ChatGPT to print its training data](https://arxiv.org/abs/2311.17035) just by asking it to repeat one word forever, after a while it drifted off into memorized text, over 10,000 examples for about $200 of queries.

<figure class="comic" style="--w: 740px">
<a class="comic-zoom" href="/p/comics/xkcd-1683-2x.png" data-width="1480" data-height="564" data-title="xkcd 1683, Digital Data"><img src="/p/comics/xkcd-1683.png" srcset="/p/comics/xkcd-1683-2x.png 2x" width="740" height="282" alt="An xkcd comic in four panels, each a blurrier, more compressed copy of the one before, the last a phone screenshot of a reposted image, watermarks and all. &quot;The great thing about digital data is that it never degrades. Hard drives fail, of course, but their bits can be copied forever without loss. Film degrades, paint cracks, but a copy of a century-old data file is identical to the original. If humanity has a permanent record, we are the first generation in it.&quot; &quot;Amazing.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"‘If you can read this, congratulations—the archive you’re using still knows about the mouseover text’\!" [xkcd 1683, Digital Data](https://xkcd.com/1683/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## What I take from it

- **Trust the common, check the rare.** Popular libraries and famous facts got plenty of room in there, exact versions, citations and small details didn't, and the model sounds just as sure about both.
- **Give it the original.** Whatever's in the prompt is exact, whatever's in the weights is the blurry copy. Pasting the actual docs beats asking from memory, especially with the small local models I wrote about [last October](../local-language-models/).

## Where I land

So, are LLMs a compression algorithm? Hook one up to the right encoder and yes, the best one we have for text, as long as you don't count how big it is. But what compresses is the prediction, and training is what makes a model good at it.

And "it's just compression" isn't the put-down people think it is. You can't compress text well without finding its patterns, and finding the patterns in most of what people have ever written down is not a small thing. What the model gives you back is a very well-read copy, sharp on what it saw a lot, confidently wrong on what it barely saw, and at its best with the original right next to it.

## Links

- [Language Modeling Is Compression](https://arxiv.org/abs/2309.10668), Delétang et al., DeepMind
- [ChatGPT Is a Blurry JPEG of the Web](https://www.newyorker.com/tech/annals-of-technology/chatgpt-is-a-blurry-jpeg-of-the-web), Ted Chiang
- [ts_zip](https://bellard.org/ts_zip/), Fabrice Bellard
- [Large Language Models Struggle to Learn Long-Tail Knowledge](https://arxiv.org/abs/2211.08411), Kandpal et al.
- [Scalable Extraction of Training Data from (Production) Language Models](https://arxiv.org/abs/2311.17035), Nasr et al.

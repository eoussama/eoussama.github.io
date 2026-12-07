---
title: "Your notes are the best context: RAG over Notion and Obsidian"
date: 2026-06-14T12:00:00Z
summary: My Notion databases are structured, my Obsidian vault isn't. Retrieval works over both, as long as you don't treat them the same way.
note: Built on my Notion databases and my Obsidian vault.
tags: [AI, RAG, Notion, Obsidian]
projects: [no-tion]
---

Every model out there knows the internet, but none of them knows how I rated the last film I watched, or what I wrote about a project last week. And that's exactly the gap retrieval fills, find what's relevant in your own data, put it in front of the model, and let it answer from that.

Now, my data lives in two places, and they couldn't be more different. Notion holds my databases, films and shows among them, with properties and relations running between them, and Obsidian holds my vault, Markdown notes, half-finished thoughts, and links between ideas. The easy mistake here is to index both of them the same way.

## Structured: query, don't embed

The usual RAG recipe turns everything into text, splits it into chunks, and embeds the chunks. Do that to a Notion database though, and you lose its best part. "Films I rated above 8 last year" isn't a similarity search, it's a filter on two properties, and Notion's API answers it exactly.

So for databases, the model's first job is to turn a question into a query, which database, which properties, which values. The rows come back as rows, with their relations, and only then go into the prompt, no vector gets anywhere near a rating or a date.

I already had a head start here too, [no-tion](../../projects/no-tion/), the tool I built last year to fill in my databases through a few forms, already talks to them through Notion's API.

## Unstructured: keep the shape you wrote

Notes are where embeddings actually earn their keep, but how you chunk matters more than which embedding model you pick. Split a note every 500 characters, and it loses its argument halfway through a sentence, split it by headings instead, and each chunk is a section you actually wrote as one idea.

There are also two things in an Obsidian note that are worth more than their text. The frontmatter is metadata, dates, tags, status, stuff you can filter on before searching anything, and the links are a graph, when a chunk matches, the notes it links to are often the exact context the answer needs.

<figure class="comic" style="--w: 266px">
<a class="comic-zoom" href="/p/comics/xkcd-1459-2x.png" data-width="532" data-height="884" data-title="xkcd 1459, Documents"><img src="/p/comics/xkcd-1459.png" srcset="/p/comics/xkcd-1459-2x.png 2x" width="266" height="442" alt="An xkcd comic. Someone looks over another&#x27;s shoulder at a documents folder full of files like Untitled 138.docx, Untitled 138 copy.docx, Untitled 138 copy2.docx, Untitled 40 MOM ADDRESS.jpg and Untitled 243 IMPORTANT.doc. &quot;Oh my god.&quot; The caption: protip, never look in someone else&#x27;s documents folder." loading="lazy" decoding="async"></a>

<figcaption>

"Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Copy of Untitled.doc" [xkcd 1459, Documents](https://xkcd.com/1459/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## Together: filter first, then search

The pattern that works ends up being the same for both, narrow things down with structure first (_this database, these tags, this year_), then search whatever text is left. Mixing keyword search with vector search helps too, since names, titles and code are exactly where embeddings are weakest.

And every answer cites where it came from, the page, the row or the note. If I can't trace an answer, I can't trust it, and the citation is also how I catch a bad retrieval before it costs me anything.

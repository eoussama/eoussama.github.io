---
title: A delete that synced
date: 2021-05-16T12:00:00Z
summary: The time I deleted a client's data on a live CouchDB database while trying to fix a few of his records, how a copy on his offline device brought it back, and the rules I keep now.
note: A mistake on live data, CouchDB and PouchDB, in 2021.
tags: [CouchDB, PouchDB]
---

This one is a confession. A few weeks ago, I deleted a client's data. Not a test account, not a copy: his, live, in production. It came back, and not thanks to me, and I've been meaning to write it down ever since, mostly so that I never forget how it felt.

## Offline first

The app I work on is built to work offline. Each device keeps its own copy of the user's data in PouchDB, right there in the app, and syncs it with CouchDB on our servers whenever there's a connection. You can work for a whole day without signal, and everything you did shows up everywhere else the moment you're back online.

It's a lovely model, and it has one property that matters a great deal here: in CouchDB, a delete is not the absence of a document. It's a change like any other, a tombstone left in the document's place, and it syncs like any other change. Delete something on the server, and the next time a device connects, it gets deleted there too.

<figure class="comic" style="--w: 713px">
<a class="comic-zoom" href="/p/comics/xkcd-1718-2x.png" data-width="1426" data-height="545" data-title="xkcd 1718, Backups"><img src="/p/comics/xkcd-1718.png" srcset="/p/comics/xkcd-1718-2x.png 2x" width="713" height="273" alt="An xkcd comic in four panels. Someone at a laptop: &quot;Wait. My laptop is backing up some folders to this server, which is backing up its archives to that server, and that server is syncing certain folders over to my laptop.&quot; They click a few times, then: &quot;But the exponential growth is slightly slower than Moore&#x27;s law, so whatever.&quot; A voice from off the panel: &quot;Oh my god. You are why we can&#x27;t have nice things.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"Maybe you should keep FEWER backups; it sounds like throwing away everything you've done and starting from scratch might not be the worst idea." [xkcd 1718, Backups](https://xkcd.com/1718/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

## A surgical mutation

The fix was supposed to be small. A few of this client's records needed correcting, nothing the app itself could do, so I went to do it by hand, on the server, on his database. A surgical change: find the documents, touch just them, and let the sync carry the fix to his devices.

It wasn't surgical. I deleted more than I meant to change, and I realized it the way you always do with this kind of mistake: a second too late, staring at a result that says it went fine.

You know the joke, the one that goes around every few months: forget coffee, nothing wakes you up like deleting a production database first thing in the morning. I can confirm it works. I went from half asleep to wide awake in the time it took to read one line (_I don't recommend it, the coffee is cheaper_).

What makes it worse in an offline-first app is that the damage doesn't stay where you did it. Every one of his devices that came online would pull those tombstones down, and the copy it had kept, the one that could have saved us, would go with them.

## A copy from the past

What saved us was him. One of his devices had been offline, and its copy of the database was still in the state it had been in before my mistake. He sent us a dump of it, and from that, we brought his data back.

I want to be clear about whose work that was. The recovery wasn't clever engineering on our side; it was a client who had every reason to be angry, and who chose to help us fix it instead. I won't forget that either.

## The verdict

Sleep well. I didn't, that week, and I don't think it's a coincidence that the one change I couldn't afford to get wrong was the one I got wrong. On [speed dial](../on-speed-dial/), there's always a reason to do one more thing before stopping, and tired is exactly when a small fix feels small enough to do by hand.

Focus. A change to live data deserves my whole attention, not the half that's left over from the ticket before it and the one after.

And never, ever run a mutation on live data on a whim, without a safety net. Back it up first, and check that the backup restores. Try the change on a copy. Look at exactly what it will touch before it touches it. None of that would have taken long, and all of it would have taken less than what came after.

---
title: Keeping up with sampctl and open.mp
date: 2026-12-09T12:00:00Z
summary: Three years after open.mp left its release candidates, where SA:MP development stands at the end of 2026, from the open.mp server and its built-in NPCs to sampctl back in active development, and the libraries, compiler and editors around them.
note: open.mp released server v1.6.7.3218 and launcher v1.7.0 on 14 October 2026, and sampctl 1.17.0 came out on 23 November.
tags: [Pawn, "SA:MP", open.mp, sampctl]
projects: [vscode-pawn]
---

Hello again, three years later (_I know, I know_). Back in November 2023 I wrote about how [sampctl and open.mp changed SA:MP scripting](../sampctl-and-open-mp/), right as open.mp came out of its release candidates. A lot moved since then, the server got five releases, NPCs are a built-in feature now, and sampctl, which looked half asleep for a while, is shipping again. So this is the refreshed take, where things stand at the end of 2026, what changed, and how I'd set a project up today.

Grab a coffee again, this one's long too.

## A correction first

Every sampctl command in that post had `package` in it, `sampctl package init`, `sampctl package build`, and the server side went through a `samp.json` and `sampctl server run`. Truth is, by the time I wrote it, those were already gone, the commands are just `sampctl init`, `sampctl build`, `sampctl run` and friends (_the VS Code extension dropped `package` from its tasks back in December 2022, so I really have no excuse_), and what was left of `samp.json` got removed for good this year. Everything below uses the current ones.

## Where things stand

Here's the short version, the latest of everything as I write this:

| What | Latest | When |
| --- | --- | --- |
| open.mp server | v1.6.7.3218 | 14 October 2026 |
| open.mp launcher | v1.7.0 | 14 October 2026 |
| sampctl | 1.17.0 | 23 November 2026 |
| Pawn compiler | 3.10.11 | ships with the server |
| omp-stdlib | no releases, just `master` | last change 8 December 2026 |

Now the long version.

## open.mp, three years in

After v1.1.0 in November 2023, open.mp put out five more server releases, each one with its launcher alongside:

| Release | Date | The highlights |
| --- | --- | --- |
| v1.2.0.2670 | 29 January 2024 | Critical security fixes, launcher banners and a Discord invite |
| v1.3.1.2748 | 18 August 2024 | `OnScriptLoadPlayer` and `OnScriptUnloadPlayer`, a server logo for the launcher |
| v1.4.0.2779 | 12 January 2025 | Optional open.mp encryption, `IsPlayerUsingOmp`, components loaded from subfolders |
| v1.5.8.3079 | 17 December 2025 | Built-in NPCs, a C API, environment variables in `config.json` |
| v1.6.7.3218 | 14 October 2026 | NPCs in vehicles, environment variables for numbers and booleans |

The launcher grew a lot along the way too. Version 1.4.0 added the first take on an actual open.mp client and `omp://` links, 1.5.2 added encryption between the client and open.mp servers, 1.6.1 put a server browser inside the game itself (_press F9_), and 1.7.0 got a folder setting for the custom models cache.

### Encryption

That encryption is opt-in on the server side, `network.use_omp_encryption` in `config.json`, `false` by default, and the docs are clear that the default protocol keeps working next to it, so turning it on doesn't lock out anyone. And since there are open.mp clients and plain SA:MP ones now, your script can tell them apart with `IsPlayerUsingOmp`, handy the day you want to offer something only the open.mp client can do.

### Environment variables

This one is small, but I like it a lot. Since v1.5.8, strings in `config.json` can come from environment variables, so your RCON password doesn't have to live in a file you might commit by accident:

```json
{
  "name": "${SERVER_NAME:-My open.mp server}",
  "rcon": {
    "password": "${RCON_PASSWORD}"
  }
}
```

`${VAR}` reads a variable, `${VAR:-default}` falls back to a default when it isn't set, and `$${VAR}` keeps the text as it is. There's no `.env` parser in the server, so the variables have to be there already (_your shell, Docker, systemd, you name it_). Since v1.6.7, numbers and booleans can come from variables too.

### The rest

v1.5.8 is also the release that added a C API, so components can now be written against plain C and not only the C++ SDK, moved the server to OpenSSL 3 (_which, in the release's own words, officially deprecates legacy Linux distributions_), and removed the old Fixes component.

## NPCs, built in

This is the big one. NPCs used to mean either the old `ConnectNPC` with recorded `.rec` files, or a plugin like FCNPC. Since v1.5.8, they're part of the server itself, `ConnectNPC` is deprecated, and the open.mp docs list FCNPC as replaced by the official NPC component.

The natives live in `omp_npc`, which `#include <open.mp>` already pulls in, so there's nothing extra to add. Here's a guide that walks back and forth in front of the LSPD:

```pawn
#include <open.mp>

new gGuide = INVALID_NPC_ID;
new bool:gGoingBack;

public OnGameModeInit()
{
    gGuide = NPC_Create("Guide");
    NPC_Spawn(gGuide);
    return 1;
}

public OnNPCSpawn(npcid)
{
    if (npcid == gGuide)
    {
        NPC_SetSkin(npcid, 280);
        NPC_SetPos(npcid, 1544.0, -1675.0, 13.5);
        NPC_Move(npcid, 1544.0, -1650.0, 13.5, NPC_MOVE_TYPE_WALK);
    }
    return 1;
}

public OnNPCFinishMove(npcid)
{
    if (npcid == gGuide)
    {
        gGoingBack = !gGoingBack;
        NPC_Move(npcid, 1544.0, gGoingBack ? -1675.0 : -1650.0, 13.5, NPC_MOVE_TYPE_WALK);
    }
    return 1;
}
```

No plugin, no recording, and it walks, jogs, sprints or drives with `NPC_MOVE_TYPE_JOG`, `NPC_MOVE_TYPE_SPRINT` and `NPC_MOVE_TYPE_DRIVE`. There's a lot more where that came from, health, weapons, melee, following a player with `NPC_MoveToPlayer`, recordings, paths, and callbacks for pretty much all of it, `OnNPCTakeDamage`, `OnNPCDeath`, `OnNPCWeaponShot` and so on.

One thing that'll catch you out though, NPCs take player slots, and `max_bots` in `config.json` decides how many of them they can use, it's `0` by default, so raise it before anything else:

```json
{
  "max_bots": 10
}
```

There's also an `npc` block for how often NPCs sync, which you can leave alone until you have a lot of them. And if you used NPCs in vehicles in v1.5.8, heads up, since v1.6.7 `NPC_SetPos` takes an NPC out of its vehicle, use the new `NPC_SetVehiclePos` to move the two together.

## Running a server today

### What's in the box

The Windows package is pretty complete now, `omp-server.exe`, a `components` folder with 22 of them (_the Pawn VM itself is one, so are NPCs, recordings and custom models_), `gamemodes`, `filterscripts` with an NPC trains example, `npcmodes`, `models`, `scriptfiles`, a ready `config.json`, and `qawno`, the editor that replaced pawno, with the compiler, the includes and the upgrader inside. The Linux package has the same server, the compiler and the includes, but no editor and no upgrader.

Stable builds are 32-bit, for Windows and Linux, the 64-bit, ARM and macOS ones are in the nightly builds for now.

### Plugins or components

This is where most of the questions end up, so here's the map. Some libraries have an open.mp build that goes in `components/`, some are plain SA:MP plugins that open.mp still loads from `plugins/` (_listed in `legacy_plugins`_), and some aren't needed at all anymore:

| Library | Where it goes |
| --- | --- |
| sscanf, Pawn.CMD, Pawn.RakNet | `components/`, the open.mp builds |
| sampvoice, discord-connector | `components/`, the open.mp builds |
| streamer, MySQL, crashdetect, PawnPlus | `plugins/`, listed in `legacy_plugins` |
| YSF | Not needed, open.mp has most of its natives already |
| FCNPC | Replaced by the built-in NPCs |
| SKY | Replaced by Pawn.RakNet |

And some the server refuses outright, YSF, fixes2, FCNPC and SKY among them, they patch the old server's memory to work, and there's no old server to patch anymore, so open.mp logs that it's skipping them and moves on.

One heads up for sscanf, the install guide shows `sscanf.dll` in `plugins/` in one step and in `components/` in another, go with components, that's what sscanf's own README recommends too.

## sampctl, back in business

For a while there, sampctl looked done, 1.11.3 came out in May 2023 and then nothing, for two and a half years. Then in December 2025 it woke up, and it hasn't stopped since:

| Release | Date | The highlights |
| --- | --- | --- |
| 1.12.0 | 2 December 2025 | Better open.mp support, dependency overrides, URL dependencies |
| 1.13.0 | March 2026 | `pawn.lock`, presets, `component://`, new docs and an open.mp migration guide |
| 1.14.0 | 2 July 2026 | `ensure` can target one package, or force pinned ones forward |
| 1.15.0 | 13 October 2026 | `sampctl check`, and `runtime_dir` |
| 1.17.0 | 23 November 2026 | Project-level overrides |

Fair warning for Mac users, 1.12.0 also dropped the macOS builds, so there's been none since.

### A project today

Starting a project is still one command, and open.mp is the default now:

```bash
sampctl init                        # --preset openmp is the default, samp still exists
sampctl install Southclaws/formatex
sampctl build
sampctl run
```

A `pawn.json` for open.mp looks a lot like the old one, with a `preset` on top and the three standard libraries pinned to the right branches, straight from sampctl's migration guide:

```json
{
  "preset": "openmp",
  "entry": "gamemodes/main.pwn",
  "output": "gamemodes/main.amx",
  "dependencies": [
    "openmultiplayer/omp-stdlib@master",
    "pawn-lang/samp-stdlib@open.mp",
    "pawn-lang/pawn-stdlib@open.mp",
    "Southclaws/formatex",
    "component://katursis/Pawn.RakNet:1.6.0-omp",
    "plugin://samp-incognito/samp-streamer-plugin"
  ]
}
```

Notice the last two, `component://` downloads the open.mp build of Pawn.RakNet into `components/`, `plugin://` downloads streamer into `plugins/`, and both get added to the server's config for you. Pinning works just like before, `:1.2.3` for a tag, `@branch`, `#<sha>`, with or without a scheme in front.

### The server side

`samp.json` is gone, the server is configured from a `runtime` section in `pawn.json`, and sampctl writes `config.json` from it. The open.mp-only settings go right in there:

```json
{
  "runtime": {
    "port": 7777,
    "hostname": "My Server",
    "max_bots": 10
  }
}
```

You don't have to pin a server version either, without one, the open.mp preset picks it for you. And if you're moving an old SA:MP project over, you can keep both side by side with named `runtimes`, and pick one with `sampctl run samp` or `sampctl run openmp` while you test.

### pawn.lock

This is the one I'm happiest about. `sampctl ensure` now writes a `pawn.lock` next to your `pawn.json`, with the exact commit every dependency resolved to, the server files it downloaded and the compiler it built with. Commit it, and whoever clones the project, CI included, gets the exact same thing, not just the same version ranges. Updating is on purpose now:

```bash
sampctl ensure --update pawn-lang/samp-stdlib   # moves one dependency forward
sampctl ensure --update --force                 # also moves the ones pinned to a tag
```

Back in 2023 I said `pawn.json` kills the "what version do you have?" conversation, `pawn.lock` actually finishes it.

### Overrides

And for when two libraries want different versions of the same thing (_a classic_), 1.17.0 lets a project override what its dependencies ask for:

```json
{
  "dependencies": ["github.com/IllidanS4/PawnPlus:v1.5.2"],
  "overrides": {
    "github.com/IllidanS4/PawnPlus:v1.4.0.1": "github.com/IllidanS4/PawnPlus:v1.5.2"
  }
}
```

Anything in the tree that asks for PawnPlus 1.4.0.1 gets 1.5.2 instead.

### The small things

A couple more I use all the time now. `sampctl check` looks over your configuration, dependencies, runtime, compiler and cache, and `--fix` repairs what it can, it's the first thing I run when a project won't build. And before every build, sampctl writes a `sampctl_build_file.inc` with the sampctl version, the platform and the git commit, so a server can say exactly what it's running:

```pawn
#include <open.mp>
#include "sampctl_build_file.inc"

main()
{
    printf("Built from %s", SAMPCTL_BUILD_COMMIT_SHORT);
}
```

The docs moved too, the GitHub wiki hasn't been touched in years, the current ones live in the [docs folder](https://github.com/Southclaws/sampctl/tree/master/docs) of the repository, migration guide included.

<figure class="comic" style="--w: 492px">
<a class="comic-zoom" href="/p/comics/xkcd-1987-2x.png" data-width="983" data-height="974" data-title="xkcd 1987, Python Environment"><img src="/p/comics/xkcd-1987.png" srcset="/p/comics/xkcd-1987-2x.png 2x" width="492" height="487" alt="An xkcd comic: a tangle of arrows between pip, easy_install, $PYTHONPATH, $PATH, Anaconda Python, two Homebrew Pythons, the OS Python, a python.org binary, &quot;another pip??&quot;, &quot;misc folders owned by root&quot; and a pile of install paths, some leading to &quot;????&quot;. The caption: &quot;My Python environment has become so degraded that my laptop has been declared a superfund site.&quot;" loading="lazy" decoding="async"></a>

<figcaption>

"The Python environmental protection agency wants to seal it in a cement chamber, with pictorial messages to future civilizations warning them about the danger of using sudo to install random Python packages." [xkcd 1987, Python Environment](https://xkcd.com/1987/), by Randall Munroe, [CC BY-NC 2.5](https://creativecommons.org/licenses/by-nc/2.5/).

</figcaption>
</figure>

(_Every old `pawno/include` folder, basically._)

## The libraries

Most of the libraries everyone uses haven't had a release in a while, and honestly, that's mostly fine, the ones below work on open.mp as they are:

| Library | Latest release | When | On open.mp |
| --- | --- | --- | --- |
| sscanf | 2.13.8 | January 2023 | Component |
| YSI | 5.10.0006 | April 2024 | Includes |
| streamer | 2.9.6 | January 2023 | Legacy plugin |
| MySQL | R41-4 | September 2017 | Legacy plugin |
| crashdetect | 4.22 | November 2024 | Legacy plugin |
| Pawn.RakNet | 1.6.0-omp | February 2023 | Component |
| Pawn.CMD | 3.4.0-omp | February 2023 | Component |
| PawnPlus | 1.5.3 | February 2026 | Legacy plugin |

A few notes on that table:

- **crashdetect** changed hands, Zeex's repository isn't on GitHub anymore, and the build to use now is [AmyrAhmady's re-release](https://github.com/AmyrAhmady/samp-plugin-crashdetect), built properly for older Linux distributions, and it's the one the open.mp docs link.
- **PawnPlus** moved to [IS4Code/PawnPlus](https://github.com/IS4Code/PawnPlus), and it's the busiest of the bunch, 1.5 in August 2024 reworked locales and encodings and added a regex engine.
- **streamer** has unreleased work on its main branch, open.mp wrappers for the new NPC natives among it, so keep an eye out for a release.
- **sscanf**'s README already talks about 2.15.1, but there's no release past 2.13.8 yet, and that's the build the open.mp docs point to.

## The compiler

Still 3.10.11, the one open.mp ships with the server since 2023, which has a proper home now, [openmultiplayer/compiler](https://github.com/openmultiplayer/compiler), with a release for Windows and Linux since June 2025. The community `pawn-lang/compiler` I mentioned last time never got past 3.10.10, from February 2020. Everything I said about it in the old post still holds, `-O2`, longer symbol names, and include guards you can't skip.

## Editors

On Windows, `qawno` comes with the server and does the job. In VS Code, it's a bit of a crossroads right now:

- **Pawn Tools**, Southclaws' extension (_the one I [contributed to](../../projects/vscode-pawn/)_), hasn't changed since December 2022, it still works, but don't expect anything new.
- **Pawn Development Tool**, [open.mp's own extension](https://github.com/openmultiplayer/vscode-pawn), built on a language server, last updated in April 2025.
- And a new wave built on language servers: [PawnPro](https://github.com/NullSablex/PawnPro), at 4.0.0 since September 2026, Open Pawn, which showed up on the open.mp forum in May 2026, and [pawnlsp](https://github.com/pawnkit/pawnlsp), a language server written in Go. I haven't given these a proper try yet, so take this as a list, not a review.

And if you just want to try something out, the [Pawn Playground](https://pg.open.mp) lets you play with Pawn in the browser.

## What's next

A couple of things are merged but not released yet, Unicode support is coming back (_upgraded, after being turned off by default back in v1.3.1_), and the artwork web server got hardened. The open.mp homepage also teases a mobile launcher with "Client coming soon" on it, no date, no announcement, so take it as a teaser and nothing more. And the v1.5.8 release notes promised that it "lays the foundation for a new chapter in 2026", we'll see what that chapter turns out to be.

## Where we are now

Three years ago, I said SA:MP development looked nothing like when I started. It looks nothing like 2023 either. The server has NPCs built in and a client of its own on the way, the plugins that needed to hack memory are gone or replaced, sampctl pins every last commit and tells you what's wrong with your setup, and there are more people building editor tooling for Pawn than ever.

Not bad at all for a mod of a game that's now over twenty years old.

## Links

- [open.mp releases](https://github.com/openmultiplayer/open.mp/releases)
- [open.mp launcher releases](https://github.com/openmultiplayer/launcher/releases)
- [open.mp server installation](https://open.mp/docs/server/Installation)
- [config.json reference](https://open.mp/docs/server/config.json)
- [omp-stdlib](https://github.com/openmultiplayer/omp-stdlib)
- [sampctl releases](https://github.com/Southclaws/sampctl/releases)
- [sampctl docs](https://github.com/Southclaws/sampctl/tree/master/docs)
- [open.mp's compiler](https://github.com/openmultiplayer/compiler)
- [crashdetect](https://github.com/AmyrAhmady/samp-plugin-crashdetect)
- [PawnPlus](https://github.com/IS4Code/PawnPlus)

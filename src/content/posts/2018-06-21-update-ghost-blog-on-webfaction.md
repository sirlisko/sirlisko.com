---
title: Update Ghost Blog on WebFaction
pubDatetime: 2018-06-21
description: How to update a self-hosted Ghost blog on WebFaction with ghost-cli. Archived, since WebFaction shut down in 2020.
tags:
  - dev
---

> [!WARNING]
> **Archived.** WebFaction shut down in December 2020, so this guide no longer applies. I keep it here for reference only.

When WebFaction started to support [Ghost](https://ghost.org/) I obviously jumped on board, and after years (I don't know how many) I am still a loyal user.

I remember with pain the years of Ghost `0.x`. Actually, the real problem was (is?) how WebFaction deals with _one-click_ applications: it's super easy to install them, but it's a mess to update them. I remember spending ages, after every update, trying to get my blog back online.

Then Ghost `1.x` arrived, and a lot of things changed. One of my favourites was the introduction of [`ghost-cli`](https://github.com/TryGhost/Ghost-CLI), the command line tool to install, update and, in general, control Ghost.

In WebFaction every "app" is sandboxed. Basically, every app folder has a `bin/` folder containing all the commands that you need: _start_, _stop_ and, in the case of Ghost, _npm_ and _ghost-cli_ itself (`ghost`). The problem, in this case, is that sooner or later that ghost-cli is going to be outdated. So my suggestion is to install `npm` globally for your user, and then install a fresh version of `ghost-cli`.

To do that, you need `node` and `npm` available to your user. There are a bunch of different ways to achieve this. Personally, the one I like best is [`n`](https://github.com/tj/n). `n` is a Node version manager, and it can be easily installed via bash: `curl -L https://git.io/n-install | bash`.

Once we have `node` installed, nothing can stop us from installing `ghost-cli` :)

We still have a little problem to solve. Most likely, when you run `ghost update`, you will get a funny error saying:

    1) SystemError

    Message: The path /home/{yourUser}/ is not readable by other users on the system.
    This can cause issues with the CLI, please either make this directory readable by others or install node and Ghost-CLI in another location.

The problem here is that Ghost-CLI wants the home folder to be readable by other users, because by default it runs Ghost with its own Linux user. The easiest way to get around this problem is to use the flag `--no-setup-linux-user`, which skips this check.

That should be enough. If your blog goes down after this update, just run `ghost start --no-setup-linux-user` to have it up and 🚀.

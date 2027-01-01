# UniversalMenu plugin store

Plugins for the UniversalMenu Frida menu, installable from the **Store** tab of the vrfrida Quest app.
The app reads [`index.json`](index.json) and checks for plugin updates by itself.

| Folder | What |
|---|---|
| `official/` | **Trusted** plugins by idiotthemodder. They auto-update silently. |
| `community/` | **Untrusted** uploads. Anyone can upload one from the app. Uploads with no high or medium danger findings in the safety scan are published automatically (`store.py auto`), **nobody reads them first**. The rest, updates and copies of other plugins wait for approval by hand, and **approval is not a security review**. The app shows a warning, a safety scan and the code before installing, and asks again (showing what changed) on every update. |
| `sounds/` | Soundboard packs, uploaded from the app (Soundboard -> Sound packs) and published automatically (`store.py auto`), **nobody listens to them first**. Listed in `sounds.json`. |
| `shirts/` | Shirts and holdables for the Gorilla Tag plugin, converted from the PC mods GorillaShirts and HoldablePad (GPL-3.0, see its own README). |
| `scan_rules.json` | Patterns the safety scan looks for (networking, shell commands, account tokens, obfuscation...). The app downloads these too. |
| `tools/store.py` | Maintainer tool: sync official plugins, review / approve / reject uploads, rebuild the index. |

## Before you install a community plugin

A plugin runs inside the game with the same access as the game itself: your game account, its saves,
anything the game can reach on the network. **Read the code first.** The scan is a pattern check, not a
guarantee: clever or obfuscated code can hide from it. Be very suspicious of anything that:

- sends data to the internet (especially Discord webhooks, Telegram bots, paste sites, raw IP addresses)
- runs shell commands, or uses `eval` / `new Function` / downloads more code
- reads tokens, passwords or other apps' folders
- is obfuscated or minified (`_0x1a2b` names, long `\x..` strings, giant base64 blobs)

## Uploading

Store tab -> **Upload a plugin**. Pick a `.js` from `/sdcard/vrfrida/plugins` (it needs a `// game: <package>` line
in its first lines), add a name and description, and submit. Low danger ones are in the store within about 15 minutes, the rest wait until they're approved.

## Maintainer

    python tools/store.py sync               # after changing plugins in ~/Mods/imgui_plugins or official.json
    python tools/store.py tested <id> [--game <package>]   # it works on the game version the headset has now; the app warns on newer ones
    python tools/store.py publish -m "msg"
    python tools/store.py pending            # uploads waiting
    python tools/store.py show <id>          # download to review/ + scan. READ IT.
    python tools/store.py approve <id> [--as <plugin-id>]
    python tools/store.py reject <id>

`show`, `approve` and `reject` take sound packs too: `show` saves the sounds to `review/<id>/` to listen to.

## License

Copyright (C) 2026 idiotthemodder. The store tool, the scan rules and idiotthemodder's own plugin code in `official/` are licensed under
[GPL-3.0](LICENSE): use it, change it and share it, but keep this copyright notice, and if you share a fork or anything built on this code,
it has to be open source under GPL-3.0 too.

Not covered by it:

- `community/` and `sounds/`: these belong to whoever made them, ask them.
- `shirts/`: GPL-3.0, see [shirts/LICENSE](shirts/LICENSE).
- Code, icons and logos in `official/` that come from other people's mods and menus (the comments in each plugin name them): those keep their original terms.

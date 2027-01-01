# Shirts for the Gorilla Tag plugin

The 128 shirts of the PC mod [GorillaShirts](https://github.com/developer9998/GorillaShirts) by dev9998, converted so a Quest can load them.
The Gorilla Tag plugin in this store downloads a shirt from here the first time somebody wears it.

All credit for the shirts goes to the people who made them: staircase, cresmondo, dev9998, kpmaxo, supercatcraze, stridefr and ojsauce.
`index.json` names the author of each shirt. This is not made or supported by the GorillaShirts team.

**License:** GPL-3.0, the same as the mod, see [LICENSE](LICENSE). This applies to everything in this folder.

**Source:** the packs in `Packs/` of GorillaShirts at commit `29c6f174c35c2385bd5becfa75e1de040aff7699`.

**What was changed (December 2026):** the meshes were moved into the space of the bone they hang on and merged per material, textures were
scaled to at most 1024 pixels and stored as ASTC, and particles, animations and wobble were left out.

| File | What |
|---|---|
| `index.json` | the list: name, author, file, size, body parts, name tag position |
| `<hash>.bin` | one shirt: a JSON header (textures, materials, parts), then the raw data it points to |
| `pics.bin` | the pictures for the menu, PNG after PNG in the order of the list |
| `convert.py`, `thumbs.py` | make all of the above from the original packs. They need UnityPy, numpy and astc-encoder-py. `thumbs.py` also needs the game's own scene files, which are not included |

# Holdables

The four holdables (flashlight, gun, sword and torch, one file per hand) that come with the PC mod
[HoldablePad](https://github.com/developer9998/HoldablePad) by dev9998, converted for the same plugin.
All credit for them goes to dev9998. This is not made or supported by the HoldablePad team.

**License:** GPL-3.0, the same as the mod, see [LICENSE](LICENSE).

**Source:** HoldablePad at commit `adadf8b96f8d9f737016dad64e73da33cb0f5bf4`.

**What was changed (January 2027):** the meshes were moved into the space of the hand bone and merged per material, textures were stored as
ASTC, sounds were turned into 22 kHz mono, the torch's flame became two crossed pictures, and lights and loose particles were left out.

| File | What |
|---|---|
| `hold.json` | the list: file name in the mod, name, author, hand, file, size |
| `<hash>.bin` | one holdable, the same layout as a shirt plus sounds, trails, flames and bullets |
| `hold.py` | makes them from the original files. It uses `convert.py` and `thumbs.py` |

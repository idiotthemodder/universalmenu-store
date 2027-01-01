// gtag_copies.js - plugin for Gorilla Tag copies (fan games built on an old Gorilla Tag build with their own
// Photon app id) for the universal menu (v3.2). Checked against com.PEPSI (obfuscated late-2022 base) and
// com.MobyStudios.StarSeedTag 1.1.43 (plain 2023 base with Hunt / Paintbrawl / CTF / Ball modes), both Unity 2021.3.33.
// game: com.PEPSI, beetlemods.somerandomgameidk, com.Leo.Agora, com.Hollowc.ttg, ORIGINAL.GTAG, ORIGINAL.GTAG.MOD, ORIGINAL.GTAG.COMP, com.MobyStudios.StarSeedTag, com.karma.funmonkehorror, com.jukeboystudios.bananataggersv1, com.ProjectApexv5.ProjectApexv5, nkhhi.gorillatag, com.antifridaroot.antiverityroot, com.HyperGamesLLC.HypersGTH, com.BBLDestroyer77.DiddybludHorrorV2, com.ZoomTagge.ZoomTaggers, com.LuckTaggers.Tricksy, com.sillygames.gorillaroomremastered, com.blitz.tag, com.Milk.CCL.IresTag, gg.prismtag, com.FreakyRat.ogcloudy, com.ogtaggersv2, com.givemecredslikeagoodboy.yooahhbettagivemecreds, NEW.TAG, com.TrebStudios.ProjectTrebV4, com.ProjectFusion.HyperGamesLLC, com.TrashGames.gtaghorror, com.COOLOMEDSTUDIOS.FEARBORN, com.PhaxsStudios.GalaxyRunners1, com.Metaos.PremiumTaggers, com.DriftStudios.DriftTag, com.Controller.Tagg
//
// Loads in every game, but stays idle unless it finds Gorilla Tag's own classes (GorillaTagger + a
// GorillaLocomotion player). Everything is looked up by name the first time it is used, so one file works on
// copies built from different Gorilla Tag years: the Status block at the bottom shows what this copy has
// (tag manager, which RPCs exist, PUN or NetworkSystem era) and what a feature fell back to.
//
// Inputs: [G] = right grip, [G + T] = aim with right grip and fire with right trigger.
//
// What is in here:
//   PlayFab    login on startup (custom id / android id / email / username), swaps the game's own PlayFab login
//   Mothership insecure-provider login (account id + username) for copies on a Mothership clone back end
//   Bots       extra Photon clients (each its own PlayFab custom-id login, + "_bot", "_bot2", ...) that join your
//              room and move around you in formations (orbit, ring, line, wall, tower, swarm, follow path); live
//              names, colour (stump trick, rainbow), your fit or a player's, your properties, PlayFab display name
//   Room       room / region / app id / ping / master info, join by code, join random, leave, reconnect,
//              nickname, become master, master-only: lock / hide room, max players, anti AFK kick
//   Players    per-player list: tag, vibrate, slow, mat, teleport to, give master
//   Tag        tag all, spam tag, tag gun, tag aura, tag self, untag self / untag all (master), no tag freeze,
//              tag reach
//   Vibrate    vibrate all / gun / spam, slow all / gun / spam (master is reliable, non-master works on copies
//              that never added the sender check)
//   Material   mat changer (self), mat spam (cycle / random / strobe), mat all / gun (copies without the
//              sender check, or master), infection mat spam (master: flips everyone's tagged state)
//   Color      set color, RGB monke (networked through the game's own color RPC)
//   Sound      hand tap sound spam (everyone hears), tag sound spam
//   2023 mods  projectile spam / rain from the game's own pool, hunt target tag / auto tag, paintbrawl pop all /
//              revive all / infinite lives (master), slingshot hit all / spam
//   PeakPriv   photon prefab scan + prefab gun (capped), head mods, no hands, below players, strobe, tracers,
//              end infection, region, fps cap,
//              low gravity, dash, iron man, checkpoint
//              (PeakPriv's pull / push / orbit / slap players call RPCs Gorilla Tag doesn't have, so they were
//              not ported. its freeze all / lag / crash / kick / ban all / max score / CosmeticX were left out)
//   Movement   fly, speed boost, long arms, platforms, noclip, ghost / invis, teleport gun
//   v3.3       never it (master), object grab gun (takes PhotonView ownership, forced as master), open / close /
//              drum + instrument spam, hunt: make someone your target (master), player inspector
//              (ping estimate, update rate, user id, fps where the copy sends it, grip / trigger / thumb per hand,
//              every custom property) + mod check flags (master steals, speed, long arms, floods, frozen rig,
//              hovering, teleports, head mods, fake lag, name / colour changers, fast updates, gun pose)
//
//   v3.8      bots: ~10x less work per bot (incoming read at 10 Hz with stale movement dropped undecoded, raw native
//              calls, cached send options / boxes), GorillaNot room size raised with the room (the kick past 11),
//              lobby replay played by the bots, player tracker (FindFriends scout + auto join), scoreboard error
//              fix, mute game logs. PEPSI's anti-cheat neutralizer is its own plugin (gtag_anticheat.js) and PC-hosted
//              bots are gtag_pcbots.js + ~/Mods/pcbots
//   v3.9      ID gun: aim at a player, trigger grabs their user id into the Picked ID selector (show / track /
//              use as custom id). guns rebuild their line after a scene change and fall back to other shaders
//   v3.18     uses menu v1.12 widgets: colour pickers, radio rows, - / + number boxes, a player list with colour avatars
//              (actions for the picked player), plugin ms/frame graph; World split into World / Map + Sky / Projectiles.
//              Copy rows for the room code, user IDs and tracked IDs (clipboard through Unity, can fail in some games)
//   v3.19     local mods (head / hands, below players, try-on, keep unlocked, seasons, sky, maps) run out of a room too.
//              removed doors, rig clones / NPCs and the clone recorder (didn't work). copy-specific sections say
//              "some copies", and a feature the copy lacks pops a "Not in this copy" warning once
//   v3.20     paint splats (gun / hand trail, colour picker, everyone sees: SpawnSlingshotPlayerImpactEffect),
//              throwable hit sound spam (GorillaThrowable.PlaySurfaceHit),
//              live preview of the picked player in the player list (own camera, 5 renders a second, only while shown)
//   v3.22     report log (GorillaNot.SendReport, log only, flags reports about you), Public Info button in the player
//              inspector (names seen, what they wear, PlayFab display name + account date; nothing private or location)
//   v3.23     ESP: 2D box / corners, 3D box / capsule, movement prediction line (colour by tag / rainbow / custom).
//              World View: wireframe players (line mesh, Quest GLES has no GL.wireframe), collider view
//              (invisible walls red, triggers yellow), heat map (ThermalSourceVolume rings + heat-tinted players).
//              menu reordered: player stuff first, local visuals grouped under ESP + World View
//   v3.28     Flood Block skips a flooder's events before the game unpacks them, name tags cost a lot less with many players
//   v3.27     shirts are matte like cloth, they came out shiny like plastic
//   v3.26     from the real Gorilla Tag plugin: shirts (GorillaShirts, seen by others with this plugin), other menu users get a V logo,
//              mod checker with a list, popups and logos, more name tag lines (fps where a copy sends it, ping, updates, speed,
//              talking, size, cosmetics, number). talking works without GorillaSpeakerLoudness, ping also in renamed copies
//   v3.24     climb anything, air grab, floating name tags, hear everyone, hand tap volume, unlock competitive queue.
//              mods survive a scene reload, Tag Reach / Void Save / seasons / Full Bright / Sky / time of day work on the old
//              copies, guns and Object Grab Gun see players and objects on the 2021 ones
//   v3.21     host mods: rename any player / everyone for every client (OpSetPropertiesOfActor nickname, no master
//              needed), remove a player's rig / everyone's rig (master, DestroyPlayerObjects), Rename gun + Remove Rig gun (repeats on Spam Interval)
//   v3.17     time of day / day speed, rain, lightmaps, load all maps, bubbler spam, balloon pop gun, queue game mode,
//              snowball rain; seasons fixed (no Transform.get_root, scan spread over frames)
//   v3.16     seasons (winter / fall-halloween / spring / summer: the copy's own season objects on, other seasons' decor off),
//              snowballs anywhere, targets: hit / reset / set score / spam (takes ownership, forced as master)
//   v3.15     FPS spoofer removed. new: zero gravity, glide, pull mod, car monke, tp to random / nearest player,
//              rig toys (grab rig, orbit myself, bobbing, earthquake, rig hopper, hand mods), vibrate / slow / mat aura,
//              tag nearest, clock + player count name modes, fit cycler
//   v3.14     the gun line, lock and Gun Look settings moved into the menu (Settings > Gun), so every plugin shares them.
//              needs menu v1.12
//   v3.13.3   materials work again: the picked material always shows on your screen, and others see it through the real RPC
//              (checked against Photon's RPC list) or as tagged / normal colours when you're master in infection
//   v3.13.2   silhouettes measure + copy the rig that follows you (networked in a room, offline outside); the on-you silhouette is placed from a calibration taken while your rig is home (its spot relative
//              to your head), so it sits exactly where your rig would be. the rig-mod silhouette sits on you (where your rig would normally be), not where the networked rig went
//   v3.13.1   silhouettes skin a mirror of your rig's bones instead of BakeMesh (stripped in old copies: "couldn't find
//              non-static method BakeMesh")
//   v3.13     rig silhouettes (local only): see-through copy of your gorilla where your networked rig really is,
//              where your rig normally is while it's frozen away, and a rig gun landing preview
//   v3.12     more guns: follow (orbit / ride / copy / stalk while locked), copy name / colour / fit, give master,
//              untag, hunt target, projectile, inspect, track, bots wear, mute / hide (local), launch, platforms
//   v3.11     sticky gun lock: holding trigger locks onto the player and the line stays on them wherever you aim
//              until trigger is let go; grip alone only shows a dimmed suggestion
//   v3.10     one gun renderer for every gun (grab + grapple included, all lock-on like the ID gun) + Gun Look:
//              aim / locked colours (presets, rainbow, custom RGB), width, taper, patterns (dashed, dotted, beads,
//              pulse, fade, gradient, strobe) that flow, line shape maths (bend / bezier, sine, spiral, zigzag,
//              lightning, pulse wave, heartbeat), end dot shape / size / pulse, smoothing, lock radius, range,
//              vibration on lock / fire and local-only gun sounds
//
// Left out on purpose: crash all / crash player. The spam features have a rate floor so Photon doesn't drop YOUR connection for
// flooding (it disconnects the sender, not the room).

var input = ui.input;
var X = ui.read3;
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y"];
// ID gun picks: the select below renders this array by reference, so entries pushed later show up in it
var IDG_OPTS = ["None"];
var IDG = { map: {} };
var GUN_COL_OPTS = ["White", "Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Pink", "Black", "Rainbow", "Custom"];

var COMP_COLORS = { "White": "#ffffff", "Purple": "#b36bff", "Green": "#4dff88", "Cyan": "#4dd9ff", "Pink": "#ff7ac8", "Red": "#ff5a5a", "Yellow": "#ffe45c", "Black": "#000000" };
var COMP_COLOR_NAMES = Object.keys(COMP_COLORS);
var COMP_WALLS = { "Night": [[0.13, 0.10, 0.27], [0.02, 0.02, 0.07]], "Calm": [[0.12, 0.26, 0.34], [0.03, 0.06, 0.13]], "Blue": [[0.06, 0.24, 0.62], [0.02, 0.06, 0.24]], "Sunset": [[0.50, 0.19, 0.33], [0.10, 0.04, 0.17]], "Forest": [[0.07, 0.29, 0.18], [0.02, 0.08, 0.07]], "Black": [[0, 0, 0], [0, 0, 0]] };
var COMP_WALL_NAMES = Object.keys(COMP_WALLS);
// leaderboards: fonts every Quest has, and button shapes as distance from the middle at an angle (or a rounded box: width, height, corner)
var LB_FONTS = { "Game": "", "Meta": "/product/fonts/Optimistic_A_Bold.ttf", "Clean": "/system/fonts/SourceSansPro-Bold.ttf", "Roboto": "/system/fonts/RobotoStatic-Regular.ttf", "Small Caps": "/system/fonts/CarroisGothicSC-Regular.ttf",
    "Handwritten": "/system/fonts/ComingSoon.ttf", "Fancy": "/system/fonts/DancingScript-Regular.ttf", "Typewriter": "/system/fonts/CutiveMono.ttf", "Serif": "/system/fonts/NotoSerif-Bold.ttf", "Code": "/system/fonts/DroidSansMono.ttf" };
var LB_SHAPES = { "Rounded": [1, 1, 0.3], "Square": [1, 1, 0.08], "Circle": [1, 1, 0.5], "Pill": [1, 0.64, 0.32],
    "Cookie": function (a) { return 0.462 + 0.038 * Math.cos(8 * a); }, "Clover": function (a) { return 0.44 - 0.07 * Math.cos(4 * a); },
    "Hexagon": function (a) { var s = Math.PI / 3, q = ((a % s) + s) % s - s / 2; return Math.min(0.5, 0.45 / Math.cos(q)); } };
var NO_PREFABS = "(scan first)", PREFABS = [NO_PREFABS];   // filled by the prefab scan
var DEFS = [
    { type: "label", label: "Room", section: true },
    { type: "button", label: "Disconnect (Photon)", onClick: function () { run(photonDisconnect); } },
    { type: "label", label: "Join / Leave" },
    { type: "text", key: "roomCode", label: "Room Code", default: "" },
    { type: "button", label: "Join Code", onClick: function () { run(function () { joinCode(p.roomCode); }); } },
    { type: "button", label: "Join Random Public", onClick: function () { run(joinRandom); } },
    { type: "button", label: "Leave Room", onClick: function () { run(leaveRoom); } },
    { type: "button", label: "Reconnect", onClick: function () { run(reconnect); } },
    { type: "button", label: "Join Last Room", onClick: function () { run(function () { if (!rj.last) throw new Error("no room yet this session"); markIntent(); joinCode(rj.last); }); } },
    { type: "bool", key: "autoRejoin", label: "Auto Rejoin", default: false, desc: "if you get dropped from a room (not when you leave yourself) it reconnects and joins it again" },
    { type: "int", key: "hopMin", label: "Lobby Hop: Min Players", min: 2, max: 10, default: 5 },
    { type: "button", label: "Lobby Hop", onClick: function () { run(hopStart); }, desc: "keeps leaving and joining public rooms on the selected map (Teleports) until one has enough players" },
    { type: "button", label: "Stop Lobby Hop", onClick: function () { run(function () { hop.on = false; notify("lobby hop stopped", 2, "info", "Room"); }); } },
    { type: "button", label: "Scan Public Rooms", onClick: function () { run(roomScan); }, desc: "out of a room only: sits in the lobby and lists every public room (private ones are never sent by the server)" },
    { type: "button", label: "Stop Room Scan", onClick: function () { run(roomScanStop); } },
    { type: "label", label: "Master" },
    { type: "button", label: "Become Master", onClick: function () { run(function () { setMaster(localP()); }); } },
    { type: "button", label: "Lock / Unlock Room (master)", onClick: function () { run(function () { roomToggle("IsOpen"); }); } },
    { type: "button", label: "Hide / Show Room (master)", onClick: function () { run(function () { roomToggle("IsVisible"); }); } },
    { type: "int", key: "maxPlayers", label: "Max Players", min: 1, max: 255, default: 10 },
    { type: "button", label: "Set Max Players (master)", onClick: function () { run(setMaxPlayers); } },
    { type: "select", key: "modeSel", label: "Game Mode", options: ["Infection", "Casual", "Hunt", "Battle"], default: "Infection" },
    { type: "button", label: "Switch Game Mode (master)", onClick: function () { run(switchMode); }, desc: "updates the room's gameMode property, removes the old manager, waits until it's gone, then spawns the new one. tagging keeps working and GorillaNot doesn't flag a second manager. copies that never had a mode won't have its prefab" },
    { type: "bool", key: "modeSpam", label: "Game Mode Spam (master)", default: false, desc: "keeps switching Infection > Hunt > Battle (never Casual). each switch respawns the manager, so it won't go faster than the switch itself" },
    { type: "int", key: "modeSpamMs", label: "Mode Spam Interval (ms)", min: 1500, max: 30000, default: 4000 },
    { type: "button", label: "Queue Game Mode (no master)", onClick: function () { run(queueMode); }, desc: "same as pressing the mode button on the computer: the next room you join uses it" },
    { type: "button", label: "Unlock Competitive Queue", onClick: function () { run(unlockComp); }, desc: "same as pressing the unlock button in the game: COMPETITIVE works on the computer from then on" },
    { type: "button", label: "Give Slingshot (master)", onClick: function () { run(giveSlingshot); }, desc: "switches to Hunt for a moment (everyone gets the slingshot), then back to the mode you were in" },
    { type: "int", key: "slingHoldMs", label: "Give Slingshot Hold (ms)", min: 200, max: 3000, default: 500 },
    { type: "bool", key: "antiAfk", label: "Anti AFK Kick", default: true },
    { type: "text", key: "forceName", label: "Force Name", default: "MONKE", desc: "used by Rename Everyone, the Rename button in Players and the Rename Gun" },
    { type: "button", label: "Rename Everyone", onClick: function () { run(renameAllBurst); }, desc: "writes their Photon nickname on the server, so every client (theirs too) shows it on the board and nametag. no master needed unless the copy's server blocks it. keeps resending for 6 s to anyone whose name didn't change yet, then says how many took it" },
    { type: "bool", key: "renameAll", label: "Keep Renaming Everyone", default: false, desc: "loops the rename on everyone (and anyone who joins). Force Name = re-sends only to players who changed back; the other modes spam a new name every interval" },
    { type: "select", key: "renameAllMode", label: "Everyone Name Mode", options: ["Force Name", "Scary", "Name List", "Random Letters"], default: "Force Name", desc: "Scary = creepy ghost names, a different one per player; Name List = Self > Names list, shifted per player" },
    { type: "int", key: "renameAllMs", label: "Everyone Rename Interval (ms)", min: 200, max: 5000, default: 600, desc: "Scary / Name List / Random Letters: one new name per player per interval, 200 ms floor. Force Name ignores this: it resends as soon as someone changes back" },
    { type: "button", label: "Remove Everyone's Rig (master)", onClick: function () { run(function () { everyone(removeRig); }); }, desc: "PhotonNetwork.DestroyPlayerObjects on every other player: their rig is destroyed for everyone and wiped from the room cache, so they're invisible and can't tag or be tagged until they rejoin" },
    { type: "label", label: "Custom Room Creator" },
    { type: "text", key: "crCode", label: "New Room Code", default: "", desc: "empty = random 6 letters" },
    { type: "int", key: "crMax", label: "New Room Max Players", min: 1, max: 255, default: 20, desc: "over 10: everyone else's GorillaNot (roomSize 10) closes the room once it passes 10 players. yours is held up by Raise GorillaNot Room Size" },
    { type: "bool", key: "crHidden", label: "Hidden From Public List", default: true, desc: "joinable by code only" },
    { type: "text", key: "crMode", label: "Game Mode String", default: "", desc: "the room's gameMode property. empty = the current room's (or forestDEFAULTINFECTION). keep a mode word in it (INFECTION / CASUAL / HUNT / BATTLE) or GorillaNot calls it invalid; an odd zone/queue part (e.g. myzoneDEFAULTINFECTION) still keeps matchmaking out" },
    { type: "button", label: "Create Room", onClick: function () { run(createRoom); }, desc: "leaves the current room first, then creates yours as master" },
    { type: "label", label: "Region" },
    { type: "select", key: "region", label: "Region", options: ["us", "usw", "eu", "asia", "jp", "au", "sa", "kr", "in"], default: "us" },
    { type: "button", label: "Connect To Region", onClick: function () { run(connectRegion); } },

    { type: "label", label: "Account / Name", section: true },
    { type: "label", label: "PlayFab Login" },
    { type: "bool", key: "pfLogin", label: "Replace Login On Startup", default: true, desc: "logs into the copy's PlayFab with the login method below. the game's own PlayFab login (Oculus / Steam / device) is swapped for it. if the game already logged in before the menu loaded, Photon is disconnected and the session switched over (the game's own login handler reconnects it)" },
    { type: "select", key: "pfMethod", label: "Login Method", options: ["Custom ID", "Android Device ID", "Email + Password", "Username + Password"], default: "Custom ID", desc: "custom id / android device id make the account if it doesn't exist (the two are separate PlayFab accounts even with the same id). email / username log into an existing PlayFab account of this copy: they don't make one" },
    { type: "select", key: "pfIdMode", label: "ID", options: ["Device ID", "Custom"], default: "Device ID", desc: "for Custom ID / Android Device ID. device id = PlayFab's device id for this headset (same account every launch). custom = the text below. either way this id is also your Photon user id in rooms" },
    { type: "text", key: "pfCustomId", label: "Custom ID Text", default: "" },
    { type: "text", key: "pfUser", label: "Email / Username", default: "", desc: "for Email + Password / Username + Password" },
    { type: "text", key: "pfPass", label: "Password", default: "", desc: "saved in plain text in this plugin's settings file: only use a throwaway account's password" },
    { type: "button", label: "Login Now", onClick: function () { run(function () { pfLoginNow(true); }); }, desc: "logs in again with the method above, disconnecting Photon first so the game reconnects with the new account" },
    { type: "bool", key: "verBypass", label: "Bypass Version Gate", default: false, desc: "stops the game's wrong-version block so you can join on old builds" },
    { type: "label", label: "Mothership Login" },
    { type: "bool", key: "msLogin", label: "Replace Mothership Login", default: false, desc: "for copies on a Mothership back end instead of PlayFab (MothershipClientApiUnity). every Quest / Rift / Steam / Google / Apple login the game makes is swapped for the insecure provider below with your account id, and if nobody is logged in 15 s after load the menu logs in itself and hands the result to the game's MothershipAuthenticator. the back end must have that insecure provider on (clones usually do, real Another Axiom servers don't): if the login fails, turn this off and restart the game" },
    { type: "select", key: "msProvider", label: "Provider", options: ["Insecure1", "Insecure2"], default: "Insecure1" },
    { type: "text", key: "msAccountId", label: "Account ID", default: "", desc: "empty = this headset's device id (same account every launch). a new id = a new account" },
    { type: "text", key: "msUsername", label: "Username", default: "", desc: "empty = your nickname, or the account id" },
    { type: "button", label: "Mothership Login Now", onClick: function () { run(msLoginNow); }, desc: "logs in with the insecure provider now and passes the result to the game's login handler" },
    { type: "label", label: "Nickname" },
    { type: "text", key: "nick", label: "Nickname", default: "" },
    { type: "button", label: "Set Nickname", onClick: function () { run(function () { setNick(p.nick); }); } },
    { type: "bool", key: "idOnLeave", label: "Change Identity On Leave", default: false, desc: "every time you leave a room your name becomes GORILLA + 4 random digits (what a new player gets) and your colour goes random, so you don't join the next room as the same monke" },
    { type: "bool", key: "nameCycle", label: "Rapid Name Changer", default: false, desc: "changes your Photon nickname on a timer, everyone sees it on the board and above your head. your old name comes back when you turn it off" },
    { type: "select", key: "nameMode", label: "Name Mode", options: ["List", "Random List", "Scroll Text", "Random Letters", "Clock", "Player Count"], default: "List" },
    { type: "text", key: "nameList", label: "Names (comma separated)", default: "MONKE,GORILLA,BANANA,PEPSI,STARSEED" },
    { type: "text", key: "scrollText", label: "Scroll Text", default: "HELLO FROM THE MENU " },
    { type: "int", key: "nameMs", label: "Name Interval (ms)", min: 200, max: 3000, default: 333, desc: "200 ms floor so Photon doesn't drop you for flooding" },
    { type: "label", label: "Cosmetics (CosmeticX, some copies)" },
    { type: "button", label: "Unlock All Cosmetics", onClick: function () { run(function () { cosUnlockAll(false); }); } },
    { type: "bool", key: "keepUnlocked", label: "Keep Unlocked", default: false, desc: "re-unlocks every 5 s if the game reloads your inventory (it does on joins)" },
    { type: "bool", key: "bigTryOn", label: "Huge Try-On Room", default: false, desc: "blows the try-on area up so it covers the whole map and keeps you counted as inside it" },
    { type: "float", key: "tryOnScale", label: "Try-On Room Size", min: 10, max: 5000, default: 2000, decimals: 0 },
    { type: "label", label: "Shirts (GorillaShirts)" },
    { type: "bool", key: "shOn", label: "Shirts", default: true, desc: "the shirts of the PC mod GorillaShirts. pick yours under Shirts on the plugin's page. each one is downloaded the first time someone wears it" },
    { type: "bool", needs: "shOn", key: "shCustom", label: "Custom Shirt Color", default: false, desc: "off = shirts that can change color use your gorilla's color" },
    { type: "color", needs: "shCustom", key: "shCol", label: "Shirt Color", default: [1, 0.35, 0.8, 1], alpha: false },
    { type: "bool", needs: "shOn", key: "shOthers", label: "See Other Players' Shirts", default: true, desc: "from players who run this plugin too" },
    { type: "bool", needs: "shOn", key: "shShare", label: "Show Mine To Them", default: true },
    { type: "text", needs: "shOn=never", key: "shWorn", label: "Worn shirts", default: "" },   // only here to be saved
    { type: "text", needs: "shOn=never", key: "shSlots", label: "Saved shirt outfits", default: "" },

    { type: "label", label: "Tag", section: true },
    { type: "button", label: "Tag All", onClick: function () { run(function () { tagAllStart(false); }); } },
    { type: "bool", key: "spamTag", label: "Spam Tag", default: false, desc: "keeps tagging everyone who isn't tagged. as master it also untags + retags so the tag keeps flashing" },
    { type: "bool", key: "tagAura", label: "Tag Aura", default: false, desc: "tags anyone who gets within the aura range" },
    { type: "float", key: "auraRange", label: "Aura Range", min: 1, max: 15, default: 4, decimals: 1 },
    { type: "button", label: "Tag Self", onClick: function () { run(tagSelf); } },
    { type: "button", label: "Untag Self (master)", onClick: function () { run(function () { untag(localP()); }); } },
    { type: "button", label: "Untag All (master)", onClick: function () { run(untagAll); } },
    { type: "bool", key: "noTagFreeze", label: "No Tag Freeze", default: false },
    { type: "bool", key: "tagReach", label: "Tag Reach", default: false, desc: "you tag from further away, with no tag cooldown" },
    { type: "float", key: "tagReachDist", label: "Tag Reach Distance", min: 0.2, max: 10, default: 3, decimals: 1 },
    { type: "bool", key: "neverIt", label: "Never It (master)", default: false, desc: "the moment you get tagged you're taken back off the tagged list (in classic tag the 'it' goes to someone random, in hunt you come back alive)" },
    { type: "button", label: "End Infection (master)", onClick: function () { run(endInfection); } },
    { type: "bool", key: "tagAlarm", label: "Tagger Alarm", default: false, desc: "buzzes your hand and warns you when someone who is it gets close" },
    { type: "float", key: "alarmDist", label: "Alarm Distance (m)", min: 2, max: 20, default: 7, decimals: 0 },
    { type: "label", label: "Hunt Mode" },
    { type: "button", label: "Tag My Target", onClick: function () { run(tagMyTarget); } },
    { type: "bool", key: "autoTarget", label: "Auto Tag Target", default: false, desc: "keeps tagging your hunt target (teleports your rig to them for a moment)" },
    { type: "label", label: "Paintbrawl / Battle Mode (that mode only)" },
    { type: "button", label: "Pop All Balloons (master)", onClick: function () { run(function () { battleLivesAll(0); }); } },
    { type: "button", label: "Revive All (master)", onClick: function () { run(function () { battleLivesAll(3); }); } },
    { type: "bool", key: "infLives", label: "Infinite Lives (master)", default: false },
    { type: "button", label: "Slingshot Hit All", onClick: function () { run(function () { everyone(battleHit); }); } },
    { type: "bool", key: "hitSpam", label: "Slingshot Hit Spam (all)", default: false, desc: "reports a slingshot hit on everyone. the master still runs its own hit cooldown" },

    { type: "label", label: "Movement", section: true },
    { type: "label", label: "Flying" },
    { type: "bool", key: "fly", label: "Fly", default: false },
    { type: "select", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 40, default: 12, decimals: 1 },
    { type: "bool", key: "stickFly", label: "Joystick Fly", default: false, desc: "left stick moves where you look, right stick up / down" },
    { type: "float", key: "stickFlySpeed", label: "Joystick Fly Speed", min: 2, max: 40, default: 10, decimals: 0 },
    { type: "bool", key: "jetpack", label: "Jetpack (left trigger)", default: false, desc: "thrust up and the way you look" },
    { type: "float", key: "jetPow", label: "Jetpack Power", min: 5, max: 60, default: 20, decimals: 0 },
    { type: "bool", key: "ironMan", label: "Iron Man [G]", default: false, desc: "grips push you the way your palms face" },
    { type: "bool", key: "lowGrav", label: "Low Gravity", default: false },
    { type: "bool", key: "zeroGrav", label: "Zero Gravity", default: false, desc: "no gravity at all: you keep drifting the way you pushed off" },
    { type: "bool", key: "glide", label: "Glide [both G]", default: false, desc: "in the air, hold both grips with your arms out: you fall slowly and glide the way you look" },
    { type: "float", key: "glidePow", label: "Glide Speed", min: 2, max: 25, default: 9, decimals: 0 },
    { type: "label", label: "Jumping" },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", key: "maxJump", label: "Max Jump Speed", min: 6.5, max: 20, default: 9, decimals: 1 },
    { type: "float", key: "jumpMult", label: "Jump Multiplier", min: 1.1, max: 10, default: 1.5, decimals: 1 },
    { type: "bool", key: "superJump", label: "Super Jump (right stick click)", default: false },
    { type: "float", key: "superJumpPow", label: "Super Jump Power", min: 5, max: 40, default: 16, decimals: 0 },
    { type: "select", key: "airJump", label: "Air Jump (left stick click)", options: ["Off", "Double", "Infinite"], default: "Off" },
    { type: "float", key: "airJumpPow", label: "Air Jump Power", min: 4, max: 25, default: 9, decimals: 0 },
    { type: "bool", key: "dash", label: "Dash (A)", default: false },
    { type: "float", key: "dashPow", label: "Dash Power", min: 2, max: 40, default: 12, decimals: 0 },
    { type: "bool", key: "strafe", label: "Air Strafe", default: false, desc: "in the air your sideways speed turns to wherever you look, so you steer mid-jump" },
    { type: "float", key: "strafeSpeed", label: "Strafe Speed (0 = keep yours)", min: 0, max: 15, default: 0, decimals: 1 },
    { type: "bool", key: "groundHelper", label: "Ground Helper [right G]", default: false, desc: "holding right grip stops you going upward, so running on the ground doesn't keep popping you into the air" },
    { type: "bool", key: "throwSelf", label: "Throw Self [G release]", default: false, desc: "swing a hand while gripping and let go: you fly the way the hand was moving" },
    { type: "float", key: "throwMult", label: "Throw Strength", min: 1, max: 6, default: 2.5, decimals: 1 },
    { type: "bool", key: "bounce", label: "Super Bounce", default: false, desc: "every surface your hand hits throws you away from it" },
    { type: "float", key: "bouncePow", label: "Bounce Power", min: 2, max: 25, default: 8, decimals: 0 },
    { type: "bool", key: "pullMod", label: "Pull Mod", default: false, desc: "every time a hand lets go of a surface you get pushed further the way you were moving (faster running)" },
    { type: "float", key: "pullPow", label: "Pull Strength", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "bool", key: "carMonke", label: "Car Monke (left stick)", default: false, desc: "left stick drives you along the ground the way you look, gravity stays on. off while Joystick Fly is on" },
    { type: "float", key: "carSpeed", label: "Car Speed", min: 2, max: 30, default: 8, decimals: 0 },
    { type: "label", label: "Climbing / Body" },
    { type: "bool", key: "longArms", label: "Long Arms", default: false, desc: "arm changes kick in when you close the menu" },
    { type: "float", key: "armSize", label: "Arm Size", min: 1, max: 3, default: 1.3, decimals: 2 },
    { type: "bool", key: "sizeOn", label: "Size Changer [hold A = reset]", default: false, desc: "big or small monke. older copies get a size zone of their own that follows you, so the game scales you exactly like the maze / basement zones (others still see you normal size). Apex-era copies set the game's own synced NativeScale. hold A for a second to go back to normal" },
    { type: "float", key: "size", label: "Size", min: 0.2, max: 5, default: 2, decimals: 2 },
    { type: "bool", key: "platforms", label: "Platforms [G]", default: false },
    { type: "bool", key: "climb", label: "Climb Anything [G]", default: false, desc: "grip while a hand touches any surface: you hang on it and pull yourself around until you let go" },
    { type: "bool", key: "airGrab", label: "Air Grab [G]", default: false, desc: "hold grip and pull the air like it was a wall" },
    { type: "bool", key: "wallWalk", label: "Wall Walk (Spider Monke)", default: false, desc: "gravity pulls you into whatever wall your hand is touching" },
    { type: "bool", key: "wallGrip", label: "Wall Walk Only While Gripping", default: true },
    { type: "float", key: "wallPull", label: "Wall Pull", min: 4, max: 30, default: 12, decimals: 0 },
    { type: "bool", key: "wallLegit", label: "Legit Wall Walk [G]", default: false, desc: "a light pull into the wall a gripping hand is on, only while that hand is still right at the wall. harder to spot than Spider Monke" },
    { type: "float", key: "wallLegitPull", label: "Legit Wall Pull", min: 0.5, max: 6, default: 2, decimals: 1 },
    { type: "select", key: "slip", label: "Surfaces", options: ["Off", "No Slip", "Ice Everywhere"], default: "Off" },
    { type: "bool", key: "surfBoostOn", label: "Surface Boost", default: false, desc: "multiplies the extra speed of the game's special surfaces (GorillaSurfaceOverride: bouncy / speed / slide pads). only those surfaces, only you. Speed Boost covers every surface" },
    { type: "float", key: "surfBoost", label: "Surface Boost Amount", min: 1, max: 5, default: 2, decimals: 1 },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "hold the chosen button" },
    { type: "select", key: "clipBtn", label: "No Clip Button", options: BTNS, default: "Left Trigger" },
    { type: "bool", key: "airFreeze", label: "Air Freeze", default: false, desc: "hold the button to hang in the air" },
    { type: "select", key: "freezeBtn", label: "Air Freeze Button", options: BTNS, default: "Y" },
    { type: "label", label: "Teleports" },
    { type: "select", key: "mapSel", label: "Map", options: ["Forest", "City", "Cave", "Canyon", "Mountain", "Clouds"], default: "City" },
    { type: "button", label: "Go To Map", onClick: function () { run(function () { goMap(p.mapSel); }); }, desc: "walks you into that map's portal: if you're in a room on another map you move to that map's rooms" },
    { type: "int", key: "wpSlot", label: "Waypoint Slot", min: 1, max: 5, default: 1 },
    { type: "button", label: "Save Waypoint", onClick: function () { run(function () { mx.wp[p.wpSlot] = pos3(G.head); notify("waypoint " + p.wpSlot + " saved", 2, "success", "Waypoints"); }); } },
    { type: "button", label: "Go To Waypoint", onClick: function () { run(function () { var w = mx.wp[p.wpSlot]; if (!w) throw new Error("waypoint " + p.wpSlot + " is empty"); teleportHeadTo(w); }); } },
    { type: "bool", key: "checkpoint", label: "Checkpoint (Y set, X go)", default: false },
    { type: "bool", key: "pearl", label: "Ender Pearl [G]", default: false, desc: "hold a grip to hold a pearl, throw and let go: you teleport where it lands" },
    { type: "float", key: "pearlThrow", label: "Pearl Throw Strength", min: 0.5, max: 4, default: 1.5, decimals: 1 },
    { type: "button", label: "TP To Random Player", onClick: function () { run(function () { tpToPlayer(false); }); } },
    { type: "button", label: "TP To Nearest Player", onClick: function () { run(function () { tpToPlayer(true); }); } },
    { type: "bool", key: "voidSave", label: "Void Save", default: false, desc: "the quit boxes under the map stop closing the game; falling more than Void Drop below where you last stood puts you back there" },
    { type: "int", key: "voidDrop", label: "Void Drop (m)", min: 10, max: 150, default: 40 },

    { type: "label", label: "Guns [G + T]", section: true },
    { type: "label", label: "Player Guns (hold trigger to lock on)" },
    { type: "bool", key: "tagGun", label: "Tag Gun [G + T]", default: false },
    { type: "bool", key: "vibGun", label: "Vibrate Gun [G + T]", default: false },
    { type: "bool", key: "slowGun", label: "Slow Gun [G + T]", default: false },
    { type: "bool", key: "matGun", label: "Mat Gun [G + T]", default: false },
    { type: "bool", key: "followGun", label: "Follow Gun", default: false, desc: "while locked your rig orbits / rides / copies the player (others see it), or Stalk teleports you behind them. let go of trigger to stop" },
    { type: "select", key: "followMode", label: "Follow Mode", options: ["Orbit", "Ride", "Copy", "Stalk"], default: "Orbit", desc: "Orbit uses the Rig Control orbit speed / radius" },
    { type: "bool", key: "copyGun", label: "Copy Gun", default: false, desc: "takes their name, colour or fit (or all three) the moment it locks on" },
    { type: "select", key: "copyGunMode", label: "Copy What", options: ["Name", "Colour", "Fit", "Everything"], default: "Everything" },
    { type: "bool", key: "renameGun", label: "Rename Gun", default: false, desc: "renames the locked player to Room > Force Name for everyone" },
    { type: "bool", key: "rigGoneGun", label: "Remove Rig Gun (master)", default: false, desc: "while you hold trigger, destroys the locked player's rig for everyone every Spam Interval (DestroyPlayerObjects): it keeps removing the rig if they respawn it" },
    { type: "bool", key: "masterGun", label: "Give Master Gun", default: false, desc: "asks Photon to make them master (works when you're master)" },
    { type: "bool", key: "untagGun", label: "Untag Gun (master)", default: false },
    { type: "bool", key: "huntGun", label: "Hunt Target Gun (master)", default: false, desc: "hunt mode: makes them your target" },
    { type: "bool", key: "projGun", label: "Projectile Gun", default: false, desc: "shoots the projectile picked in Projectiles at the locked player (or where you aim), every Projectile Delay" },
    { type: "bool", key: "balloonGun", label: "Balloon Pop Gun", default: false, desc: "battle / paintbrawl: pops the locked player's balloons (master sets lives, otherwise reports a slingshot hit)" },
    { type: "bool", key: "splatPlayerGun", label: "Splat Player Gun", default: false, desc: "older copies: paint splat (slingshot hit effect, Splat Colour) on the locked player every Spam Interval" },
    { type: "select", key: "splatPlayerTo", label: "Splat Player Gun Sends To", options: ["Everyone", "Only Them"], default: "Everyone", desc: "Only Them = the RPC goes to their client only, nobody else sees the splats" },
    { type: "bool", key: "inspectGun", label: "Inspect Gun", default: false, desc: "shows their mod check report (turn Player Inspector on for the full stats)" },
    { type: "bool", key: "trackGun", label: "Track Gun", default: false, desc: "adds their user id to the Player Tracker" },
    { type: "bool", key: "botWearGun", label: "Bots Wear Gun", default: false, desc: "your bots put on their fit" },
    { type: "bool", key: "muteGun", label: "Mute Gun (local)", default: false, desc: "toggles their voice for you only" },
    { type: "bool", key: "hideGun", label: "Hide Gun (local)", default: false, desc: "toggles their rig for you only" },
    { type: "label", label: "ID Gun" },
    { type: "bool", key: "idGun", label: "ID Gun [G + T]", default: false, desc: "hold right grip: a line comes out of your hand and shows a dim green on a player. hold trigger to lock on and grab their user id into Picked ID below" },
    { type: "select", key: "idPick", label: "Picked ID", options: IDG_OPTS, default: "None", desc: "every id the ID gun grabbed this session, newest selected" },
    { type: "button", label: "Show Picked ID", onClick: function () { run(function () { var e = idgSel(); console.log("[id] " + e.name + "  user " + e.uid); notify(e.name + ": " + e.uid, 8, "info", "Picked ID"); }); } },
    { type: "button", label: "Track Picked ID", onClick: function () { run(function () { var e = idgSel(); trkAdd(e.uid, e.name); }); }, desc: "adds it to the Player Tracker's User IDs" },
    { type: "button", label: "Use Picked ID As Custom ID", onClick: function () { run(function () { var e = idgSel(); p.pfCustomId = e.uid; p.pfIdMode = "Custom"; notify("Custom ID set to " + e.name + "'s id (press Login With Custom ID Now to use it). your user id in rooms becomes theirs; the PlayFab account is still a new one of your own", 6, "info", "Picked ID"); }); } },
    { type: "button", label: "Clear Picked IDs", onClick: function () { IDG_OPTS.length = 1; IDG.map = {}; p.idPick = "None"; } },
    { type: "label", label: "Movement Guns" },
    { type: "bool", key: "teleGun", label: "Teleport Gun [G + T]", default: false },
    { type: "bool", key: "grapple", label: "Grapple Gun [G + T]", default: false, desc: "hold grip to aim, hold trigger to hook where it points and get pulled in" },
    { type: "float", key: "grapplePow", label: "Grapple Pull", min: 5, max: 60, default: 22, decimals: 0 },
    { type: "bool", key: "launchGun", label: "Launch Gun", default: false, desc: "each trigger pull flings you toward where you aim (or the locked player)" },
    { type: "float", key: "launchPow", label: "Launch Power", min: 3, max: 40, default: 14, decimals: 0 },
    { type: "bool", key: "platGun", label: "Platform Gun (local)", default: false, desc: "each trigger pull drops a platform where you aim, in the locked colour. only you can stand on them" },
    { type: "float", key: "platGunSize", label: "Platform Size", min: 0.2, max: 3, default: 0.8, decimals: 1 },
    { type: "int", key: "platGunMax", label: "Max Platforms", min: 1, max: 40, default: 10, desc: "the oldest goes when you place one more" },
    { type: "button", label: "Clear Platforms", onClick: function () { run(gunPlatsClear); } },
    { type: "label", label: "World Guns" },
    { type: "bool", key: "grabGun", label: "Object Grab Gun [G + T]", default: false, desc: "aim at any networked object (balloons, holdables, game props), hold trigger: you take ownership of it and it follows your hand for everyone. let go of trigger to drop it. as master it can't be refused" },
    { type: "bool", key: "rigGun", label: "Rig Gun [G + T]", default: false, desc: "your body appears where you shoot for everyone, while you stay put. turn off to bring it back" },
    { type: "bool", key: "lucyGun", label: "Lucy Target Gun", default: false, desc: "lock onto a player: Lucy chases them (master only)" },
    { type: "bool", key: "prefabGun", label: "Prefab Gun [G + T]", default: false, desc: "PhotonNetwork.Instantiate at the gun dot, everyone sees it. capped, the oldest is destroyed first" },
    { type: "label", label: "Fire Rate" },
    { type: "int", key: "spamMs", label: "Spam Interval (ms)", min: 100, max: 2000, default: 250, desc: "100 ms floor: faster than that and Photon kicks YOU for flooding" },

    { type: "label", label: "My Rig", section: true },
    { type: "label", label: "Ghost / Invis" },
    { type: "bool", key: "ghost", label: "Ghost (A toggles)", default: false, desc: "your rig freezes where it is for everyone else" },
    { type: "bool", key: "invis", label: "Invis (B toggles)", default: false, desc: "parks your rig far under the map for everyone else" },
    { type: "bool", key: "below", label: "Below Players", default: false, desc: "your rig sits under the map for everyone while you play normally" },
    { type: "label", label: "Look (everyone sees)" },
    { type: "color", key: "col", label: "Colour", default: [1, 0.4, 0.8, 1], alpha: false },
    { type: "button", label: "Set Color", onClick: function () { run(function () { setColor(p.col[0], p.col[1], p.col[2]); }); } },
    { type: "select", key: "nanCh", label: "Broken Channels", options: ["Red + Green", "Red + Blue", "Green + Blue", "Red", "Green", "Blue", "All"], default: "Red + Green", desc: "for the two buttons below" },
    { type: "button", label: "Set Broken Colour", onClick: function () { run(function () { setColor.apply(null, limitColor(p.nanCh, NaN)); }); }, desc: "those channels become NaN (not a number) and the rest 0. the computer shows them as -2147483648 and your gorilla looks wrong. Set Color puts a normal one back" },
    { type: "button", label: "Set +Limit Colour", onClick: function () { run(function () { setColor.apply(null, limitColor(p.nanCh, MAX_COL)); }); }, desc: "those channels go to 2147483647 and the rest 0, All = pure white. on copies that cap colours other players see the normal full colour, the overbright one is only on your side" },
    { type: "bool", key: "rgb", label: "RGB Monke", default: false },
    { type: "bool", key: "strobe", label: "Strobe Color", default: false, desc: "flips all channels between the - limit (broken) and the + limit (white). you keep the last one when you turn it off, Set Color puts a normal one back" },
    { type: "select", key: "headMod", label: "Head", options: ["Off", "Spin X", "Spin Y", "Spin Z", "Upside Down", "Backwards", "Sideways", "Broken Neck", "Spaz"], default: "Off", desc: "networked: everyone sees your head do it" },
    { type: "bool", key: "noHands", label: "No Hands", default: false },
    { type: "select", key: "bodyMod", label: "Body (everyone sees)", options: ["Off", "Helicopter", "Upside Down", "Lay Down", "Backwards"], default: "Off", desc: "your networked body spins / flips. your hands and head still move" },
    { type: "bool", key: "spaz", label: "Spaz Hands", default: false, desc: "your hands jitter around for everyone" },
    { type: "float", key: "spazAmt", label: "Spaz Amount", min: 0.05, max: 1, default: 0.25, decimals: 2 },
    { type: "bool", key: "fakeLag", label: "Fake Lag", default: false, desc: "your rig freezes for everyone, then jumps to where you are. off while ghost / invis / ride / anti tag use your rig" },
    { type: "int", key: "lagMs", label: "Fake Lag Freeze (ms)", min: 150, max: 2000, default: 600 },
    { type: "label", label: "Rig Toys (everyone sees)" },
    { type: "bool", key: "grabRig", label: "Grab Rig [left G]", default: false, desc: "hold left grip: your body sits in your left hand for everyone. let go and it snaps back" },
    { type: "bool", key: "selfOrbit", label: "Orbit Myself", default: false, desc: "your networked body circles around where you really are (Orbit Radius / Speed below)" },
    { type: "bool", key: "rigBob", label: "Bobbing Rig", default: false, desc: "your networked body floats up and down" },
    { type: "bool", key: "rigShake", label: "Earthquake Rig", default: false, desc: "your networked body shakes around where you are" },
    { type: "bool", key: "rigHop", label: "Rig Hopper", default: false, desc: "your networked body jumps onto a random player every Hop Interval, you stay put" },
    { type: "int", key: "rigHopMs", label: "Hop Interval (ms)", min: 300, max: 5000, default: 1200 },
    { type: "select", key: "handMod", label: "Hand Mods (everyone sees)", options: ["Off", "T-Pose", "Hands Up", "Orbit Head", "Helicopter Arms", "Clap", "Punch", "Wave", "Zombie"], default: "Off", desc: "your networked hands do this instead of following your controllers. works together with the other rig toys" },
    { type: "float", key: "handSpeed", label: "Hand Mod Speed", min: 0.2, max: 4, default: 1, decimals: 1 },
    { type: "label", label: "Anti Tag" },
    { type: "bool", key: "antiTag", label: "Anti Tag", default: false, desc: "when someone who is it gets close, your networked rig drops under the map so they can't touch it. you keep playing normally" },
    { type: "float", key: "antiTagDist", label: "Anti Tag Range (m)", min: 1.5, max: 8, default: 3.5, decimals: 1 },
    { type: "label", label: "Orbit / Ride / Copy" },
    { type: "float", key: "orbitRadius", label: "Orbit Radius (m)", min: 0.5, max: 5, default: 1.5, decimals: 1 },
    { type: "float", key: "orbitSpeed", label: "Orbit Speed", min: 0.5, max: 12, default: 3, decimals: 1 },
    { type: "button", label: "Stop Orbit / Ride / Copy", onClick: function () { run(rideStop); } },
    { type: "button", label: "Stop Stalking", onClick: function () { run(function () { stk.actor = -1; notify("stopped stalking", 2, "info", "Players"); }); } },
    { type: "label", label: "Silhouettes (only you see them)" },
    { type: "bool", key: "rigGhost", label: "Rig Silhouettes", default: true, desc: "see-through copies of your gorilla, posed like you. only you see them" },
    { type: "bool", key: "ghostReal", label: "On Me When Rig Mods Move My Rig", default: true, desc: "when a rig mod moved or turned your networked rig (rig gun, orbit / ride / copy, follow gun, anti tag, body mods): a copy on you, where your rig would normally be" },
    { type: "bool", key: "ghostHome", label: "On Me When My Rig Is Frozen Away", default: true, desc: "when your own rig is frozen somewhere else (ghost, invis, below players, tag gun parking): a copy on you, where your rig would normally be" },
    { type: "bool", key: "ghostGun", label: "Rig Gun Preview", default: true, desc: "while aiming the rig gun: a copy where your body will land if you fire" },
    { type: "float", key: "ghostAlpha", label: "Silhouette Opacity", min: 0.05, max: 0.8, default: 0.25, decimals: 2 },
    { type: "select", key: "ghostColReal", label: "Rig Mod Colour", options: GUN_COL_OPTS, default: "Cyan", desc: "the copy's colour while a rig mod has your rig. Custom = the custom aim color in the menu's Settings > Gun" },
    { type: "select", key: "ghostColHome", label: "Frozen Rig Colour", options: GUN_COL_OPTS, default: "White" },
    { type: "select", key: "ghostColGun", label: "Rig Gun Preview Colour", options: GUN_COL_OPTS, default: "Purple" },
    { type: "button", label: "Retry Silhouettes", onClick: function () { run(function () { ghostsClear(); gs.ok = true; }); }, desc: "if they turned themselves off after an error" },

    { type: "label", label: "Players (everyone sees)", section: true },
    { type: "label", label: "Vibrate / Slow" },
    { type: "button", label: "Vibrate All", onClick: function () { run(function () { everyone(vibrate); }); } },
    { type: "bool", key: "vibSpam", label: "Vibrate Spam (all)", default: false },
    { type: "button", label: "Slow All", onClick: function () { run(function () { everyone(slow); }); } },
    { type: "bool", key: "slowSpam", label: "Slow Spam (all)", default: false },
    { type: "bool", key: "vibAura", label: "Vibrate Aura", default: false, desc: "vibrates anyone within Aura Range (Tag section), every Spam Interval" },
    { type: "bool", key: "slowAura", label: "Slow Aura", default: false, desc: "slows anyone within Aura Range" },
    { type: "bool", key: "matAura", label: "Mat Aura", default: false, desc: "puts the picked material on anyone within Aura Range" },
    { type: "button", label: "Tag Nearest", onClick: function () { run(tagNearest); } },
    { type: "label", label: "Material" },
    { type: "int", key: "matIdx", label: "Material", min: 0, max: 40, default: 1, desc: "index into the rig's material list (0 puts it back to normal). you see the exact material; others only see it if the copy has the material RPC, or as tagged / normal colours when you're master in infection. the Status block shows how many this copy has" },
    { type: "button", label: "Set My Material", onClick: function () { run(function () { setMat(null, p.matIdx); }); } },
    { type: "select", key: "matSpam", label: "Mat Spam (self)", options: ["Off", "Cycle", "Random", "Strobe"], default: "Off" },
    { type: "button", label: "Mat All", onClick: function () { run(function () { everyone(function (pl) { setMat(pl, p.matIdx); }); }); } },
    { type: "bool", key: "matAllSpam", label: "Mat Spam All", default: false, desc: "random material on everyone. others only see it if the copy has the material RPC, or as tagged / normal flashing when you're master" },
    { type: "bool", key: "modeMatSpam", label: "Mode Skin Spam (master)", default: false, desc: "flips everyone's skin through whatever the current mode has: Infection tagged / not, Hunt hunted / not, Battle red / blue team + hit / stunned. everyone sees it. uses Spam Interval; works with Game Mode Spam" },
    { type: "bool", key: "infMatSpam", label: "Infection Mat Spam (master)", default: false, desc: "flips everyone between tagged and not tagged, everyone flashes lava color" },
    { type: "label", label: "Scary" },
    { type: "text", key: "driftTo", label: "Name Drift Goal", default: "HELP", desc: "Players > Drift: their name turns into this one letter at a time (sometimes through a look-alike first, N > M, O > 0)" },
    { type: "int", key: "driftSec", label: "Name Drift Step (s)", min: 3, max: 120, default: 15 },
    { type: "float", key: "angelStep", label: "Angel Step (m)", min: 0.2, max: 3, default: 0.8, decimals: 1, desc: "Players > Angel: how far your rig moves closer each time they look away" },
    { type: "int", key: "angelStepMs", label: "Angel Step Delay (ms)", min: 200, max: 5000, default: 900, desc: "how long they have to look away before it moves" },
    { type: "float", key: "angelDist", label: "Angel Start Distance (m)", min: 2, max: 15, default: 6, decimals: 0 },
    { type: "int", key: "echoDelay", label: "Echo Delay (s)", min: 1, max: 15, default: 5, desc: "Players > Echo: your rig walks exactly where they were this long ago, moving like they did" },
    { type: "bool", key: "echoLook", label: "Echo Copies Their Look", default: true, desc: "takes their name, colour and fit while echoing, gives yours back when it stops" },
    { type: "button", label: "Stop Angel / Echo / Drift", onClick: function () { run(function () { angelStop(); echoStop(); drift = {}; notify("stopped", 2, "info", "Scary"); }); } },
    { type: "label", label: "Sound" },
    { type: "bool", key: "tapSpam", label: "Hand Tap Spam", default: false, desc: "sends the game's hand tap sound to everyone" },
    { type: "int", key: "tapIdx", label: "Tap Sound", min: 0, max: 120, default: 1 },
    { type: "bool", key: "tapRandom", label: "Random Tap Sound", default: false },
    { type: "select", key: "tapVol", label: "Hand Tap Volume", options: ["Normal", "Silent", "Loud"], default: "Normal", desc: "how loud your own hand taps are, for you and everyone else. some copies always leave others a faint tap" },
    { type: "bool", key: "tagSndSpam", label: "Tag Sound Spam (master)", default: false },
    { type: "label", label: "Watch HUD (only you see, some copies)" },
    { type: "bool", key: "watchHud", label: "Watch HUD", default: false, desc: "keeps the hunt watch on your wrist in every mode and shows your own info on it instead of the hunt target" },
    { type: "bool", key: "watchFps", label: "FPS", default: true },
    { type: "bool", key: "watchPing", label: "Ping + Region", default: true },
    { type: "bool", key: "watchRoom", label: "Room + Players", default: true },
    { type: "bool", key: "watchMode", label: "Mode + Master", default: true },
    { type: "bool", key: "watchClock", label: "Clock", default: false },
    { type: "text", key: "watchText", label: "Custom Line", default: "", desc: "extra text on the last line" },
    { type: "label", label: "HUD Cards (only you see, needs the menu's Show HUD)" },
    { type: "bool", key: "roomCard", label: "Room Card", default: false, desc: "code, players, region, mode, master, your ping and how long you've been in the room" },
    { type: "bool", key: "playerCard", label: "Player List Card", default: false, desc: "everyone's name, IT / master and who's talking. Photon only gives your own ping" },
    { type: "bool", key: "micMeter", label: "Mic Meter", default: false, desc: "your own voice level as Photon Voice sends it (after Mic Gain). the white tick is the recent peak: keep it off the right edge or you clip" },
    { type: "label", label: "Voice (everyone hears)" },
    { type: "select", key: "voiceFx", label: "Voice Changer", options: ["Off", "Pitch", "Robot", "Echo", "Pitch + Echo"], default: "Off", desc: "changes your mic before Photon Voice encodes it, so everyone hears it" },
    { type: "int", key: "voicePitch", label: "Pitch (semitones)", min: -12, max: 12, default: 6 },
    { type: "int", key: "voiceRobotHz", label: "Robot Tone (Hz)", min: 20, max: 300, default: 70 },
    { type: "int", key: "voiceEchoMs", label: "Echo Delay (ms)", min: 50, max: 600, default: 250 },
    { type: "bool", key: "micBoost", label: "Mic Volume Boost", default: false, desc: "turns your mic gain up (soft clipped). how far you're heard still depends on everyone's own falloff, but louder carries further" },
    { type: "float", key: "micGain", label: "Mic Gain", min: 1, max: 30, default: 8 },
    { type: "label", label: "Rope Control (some copies)" },
    { type: "bool", key: "ropeCtl", label: "Rope Control", default: false, desc: "throws the swing ropes around through the game's rope velocity RPC, so everyone sees it. only copies with ropes (2023+ bases)" },
    { type: "select", key: "ropeMode", label: "Rope Motion", options: ["Whip", "Spin", "Fling Up", "Toward Me"], default: "Whip" },
    { type: "float", key: "ropePow", label: "Rope Strength", min: 1, max: 60, default: 15 },
    { type: "int", key: "ropeMs", label: "Rope Interval (ms)", min: 100, max: 2000, default: 250, desc: "per rope. lower floods Photon on maps with many ropes" },
    { type: "label", label: "Fit Cycler (some copies)" },
    { type: "bool", key: "fitCycle", label: "Fit Cycler", default: false, desc: "puts a random hat / badge / face on you every interval through the game's CosmeticsController (shows on you too). others only see what your account owns on copies that check" },
    { type: "int", key: "fitMs", label: "Fit Interval (ms)", min: 100, max: 5000, default: 800, desc: "under ~300 ms Photon may drop you for flooding" },

    { type: "label", label: "World", section: true },
    { type: "label", label: "Lucy (master only, some copies)" },
    { type: "button", label: "Lucy: Chase Me", onClick: function () { run(function () { lucyChase(localP()); }); }, desc: "the halloween ghost, where the map has her loaded. as master you own her, so everyone sees it" },
    { type: "button", label: "Lucy: Chase Random", onClick: function () { run(lucyRandom); } },
    { type: "button", label: "Lucy: Bring To Me", onClick: function () { run(lucyBring); } },
    { type: "button", label: "Lucy: Send Away", onClick: function () { run(lucyAway); } },
    { type: "label", label: "Bugs / Beach Ball / Balloons (some copies)" },
    { type: "select", key: "hkKind", label: "Object", options: ["Bugs", "Bat", "Beach Ball", "Balloons", "All"], default: "Bugs", desc: "bugs, bat and beach ball are on newer copies (Apex era) and only where their map is loaded. balloons: any copy" },
    { type: "bool", key: "hkHand", label: "Bring To Hand [G]", default: false, desc: "hold right grip: the nearest one sits in your hand. asks for ownership so everyone sees it; if refused only you do" },
    { type: "bool", key: "hkGun", label: "Object Gun [G + T]", default: false, desc: "aim, pull the trigger: every one of them goes to the dot" },
    { type: "bool", key: "hkOrbit", label: "Orbit Me", default: false, desc: "they circle around your head" },
    { type: "button", label: "Bring All To Me", onClick: function () { run(hkBringAll); } },
    { type: "button", label: "Pop Balloons", onClick: function () { run(hkPop); }, desc: "pops every balloon. yours pop for everyone, other people's only on your screen" },
    { type: "select", key: "bugSpeed", label: "Bug & Bat Speed", options: ["Game", "Slow", "Fast"], default: "Game" },
    { type: "label", label: "Music (some copies)" },
    { type: "bool", key: "drumSpam", label: "Drum Spam", default: false, desc: "sends the drum set RPC (everyone hears it from you)" },
    { type: "int", key: "drumIdx", label: "Drum", min: 0, max: 20, default: 0 },
    { type: "bool", key: "drumRandom", label: "Random Drum", default: true },
    { type: "bool", key: "instSpam", label: "Instrument Spam", default: false, desc: "random notes on the game's self-only instruments, sent to everyone" },
    { type: "int", key: "instIdx", label: "Instrument", min: 0, max: 20, default: 0 },
    { type: "label", label: "Paint Splats (everyone sees, older copies)" },
    { type: "bool", key: "splatGun", label: "Splat Gun [G + T]", default: false, desc: "paint splat (the slingshot hit effect) where you aim, every Spam Interval while you hold trigger" },
    { type: "bool", key: "nullSplatGun", label: "Null Splat Gun [G + T]", default: false, desc: "Splat Gun, but a rig-less bot (Bots Skip Rig) sends it on view 1 with a null position, so the sender's rig comes back null. colour / interval same as Splat Gun" },
    { type: "select", key: "splatTrail", label: "Splat Trail", options: ["Off", "Left", "Right", "Both"], default: "Off", desc: "splats behind your hands every Spam Interval (Both alternates hands)" },
    { type: "color", key: "splatCol", label: "Splat Colour", default: [1, 0.3, 0.8, 1], alpha: false },
    { type: "bool", key: "splatRainbow", label: "Rainbow Splats", default: false },
    { type: "text", key: "splatText", label: "Splat Text", default: "HI", desc: "letters, numbers and ! ? . - (3x5 dots, every dot is one splat)" },
    { type: "int", key: "splatTextSize", label: "Splat Text Dot Spacing (cm)", min: 8, max: 60, default: 20 },
    { type: "int", key: "splatTextDist", label: "Splat Text Distance (m)", min: 1, max: 15, default: 3 },
    { type: "button", label: "Write Splat Text", onClick: function () { run(splatTextPlace); }, desc: "spells the text in front of you, a few splats per frame so it doesn't lag" },
    { type: "bool", key: "splatTextKeep", label: "Keep Redrawing Splat Text", default: false, desc: "repaints every dot of the last written text in the same spot just before it fades, so the text stays up. turn off to stop" },
    { type: "label", label: "Throwable Hit Sounds (some copies)" },
    { type: "bool", key: "thrHit", label: "Hit Sound Spam", default: false, desc: "plays a surface hit sound on the map's throwables for everyone, every Spam Interval. needs throwables in the loaded map" },
    { type: "int", key: "thrIdx", label: "Hit Sound", min: 0, max: 60, default: 0, desc: "surface sound index (clamped to the game's sound list)" },
    { type: "bool", key: "thrRandom", label: "Random Hit Sound", default: true },
    { type: "float", key: "thrVol", label: "Hit Volume", min: 0, max: 3, default: 1, decimals: 2, style: "drag", step: 0.05, desc: "above 1 plays louder than the game ever does" },
    { type: "label", label: "Targets (slingshot score targets, some copies)" },
    { type: "button", label: "Hit All Targets", onClick: function () { run(function () { tgEach("hit", true); }); } },
    { type: "button", label: "Reset All Targets", onClick: function () { run(function () { tgEach("reset", true); }); } },
    { type: "int", key: "tgScore", label: "Target Score", min: 0, max: 999, default: 999 },
    { type: "button", label: "Set Target Score", onClick: function () { run(function () { tgEach("set", true); }); } },
    { type: "select", key: "tgSpam", label: "Target Spam", options: ["Off", "Hit", "Reset", "Random Score"], default: "Off", desc: "every Spam Interval. takes the target's ownership first (forced as master), otherwise only you see it" },
    { type: "label", label: "Cosmetic Spam (some copies)" },
    { type: "select", key: "bubbler", label: "Bubbler Spam", options: ["Off", "Mine", "All"], default: "Off", desc: "turns the bubble blower on and off every Spam Interval. Mine needs it equipped, All does everyone's (only you see theirs)" },

    { type: "label", label: "Projectiles / Spawns", section: true },
    { type: "label", label: "Projectiles (copies with ObjectPools, ~2023)" },
    { type: "int", key: "projIdx", label: "Projectile", min: 0, max: 60, default: 0, desc: "pick from the game's own projectile pool, the Status block shows the name" },
    { type: "bool", key: "projSpam", label: "Projectile Spam [G]", default: false, desc: "right grip fires the chosen projectile out of your right hand (sent like your slingshot). others see it most reliably while you have a slingshot equipped and the interval is 250 ms or slower" },
    { type: "float", key: "projSpeed", label: "Projectile Speed", min: 2, max: 60, default: 20, decimals: 0 },
    { type: "int", key: "projDelay", label: "Projectile Delay (ms)", min: 50, max: 2000, default: 250, desc: "time between shots for spam and rain" },
    { type: "bool", key: "projFeedback", label: "Shot Feedback", default: true, desc: "buzzes your right controller on every shot (where the game has it) and shows a 'sent' count so you know it fired" },
    { type: "bool", key: "projRain", label: "Projectile Rain (all)", default: false, desc: "drops the chosen projectile on every player" },
    { type: "bool", key: "snowRain", label: "Snowball Rain", default: false, desc: "snowballs fall around you every Projectile Delay (copies whose projectile pool has a snowball)" },
    { type: "select", key: "projTeam", label: "Projectile Colour (master, Battle)", options: ["Off", "Orange", "Blue", "Flash"], default: "Off", desc: "everyone colours a shot from your team in Battle, so this keeps you on that team: your shots (and skin) go orange / blue for everyone. Flash swaps every shot-ish 0.3 s. other modes have no shot colour to set" },
    { type: "bool", key: "projRainbow", label: "Random Projectile", default: false, desc: "picks a random projectile from the pool every shot" },
    { type: "select", key: "projPattern", label: "Spam Pattern", options: ["Single", "Burst", "Ring", "Spread", "Sphere"], default: "Single", desc: "shape of each [G] spam shot: Single = one, Burst = Count straight ahead, Ring = Count in a circle around your aim, Spread = Count fanned out, Sphere = Count in every direction. same Projectile Delay between shots" },
    { type: "int", key: "projCount", label: "Pattern Count", min: 1, max: 30, default: 8, desc: "how many projectiles each spam shot fires (Burst / Ring / Spread / Sphere)" },
    { type: "float", key: "projSpread", label: "Pattern Spread (deg)", min: 0, max: 90, default: 20, decimals: 0, desc: "cone / ring angle for Ring and Spread" },
    { type: "label", label: "Network Prefabs" },
    { type: "button", label: "Scan Photon Prefabs", onClick: function () { run(function () { prefabScan(false); }); }, desc: "everything the game has loaded or spawned so far" },
    { type: "button", label: "Full Prefab Scan", onClick: function () { run(function () { prefabScan(true); }); }, desc: "also loads the ones nobody has used yet. the game freezes for a moment" },
    { type: "select", key: "prefabPick", label: "Prefab", options: PREFABS, default: PREFABS[0], desc: "what the Prefab Gun spawns. a typed name below wins" },
    { type: "text", key: "prefabName", label: "Prefab Name", default: "" },
    { type: "int", key: "prefabCap", label: "Max Alive Prefabs", min: 1, max: 30, default: 10 },
    { type: "button", label: "Destroy My Prefabs", onClick: function () { run(prefabClear); } },

    { type: "label", label: "ESP (only you)", section: true },
    { type: "bool", key: "chams", label: "Chams / IT ESP", default: false, desc: "players glow through walls: red = it, green = safe" },
    { type: "bool", key: "skeleton", label: "Skeleton ESP", default: false, desc: "lines between every player's hands, body and head (red = it)" },
    { type: "bool", key: "nameTags", label: "Better Name Tags", default: false, desc: "[IT] / [M] and red text on the name above each player" },
    { type: "bool", key: "floatTags", label: "Name Tags", default: false, desc: "Gorilla Tag style name tag above every other player (same as the real GT plugin)" },
    { type: "select", needs: "floatTags", key: "tagLook", label: "Tag Style", options: ["Plate", "Plate + Bar", "Glass", "Outline", "Text Only"], default: "Plate + Bar", desc: "what's behind the text" },
    { type: "select", needs: "floatTags", key: "tagNameCol", label: "Name Colour", options: ["Status", "Their Colour", "Custom"], default: "Status", desc: "status = white, red when it, the game mode's colour. their colour = the gorilla's own, brightened so you can read it" },
    { type: "color", needs: "floatTags", key: "tagNameCustom", label: "Custom Name Colour", default: [1, 1, 1, 1], alpha: false },
    { type: "select", needs: "floatTags", key: "tagBarCol", label: "Bar / Outline Colour", options: ["Status", "Their Colour", "Custom"], default: "Their Colour" },
    { type: "color", needs: "floatTags", key: "tagBarCustom", label: "Custom Bar Colour", default: [0.5, 0.32, 0.95, 1], alpha: false },
    { type: "color", needs: "floatTags", key: "tagPlateCol", label: "Plate Colour", default: [0.05, 0.05, 0.08, 1], alpha: false },
    { type: "float", needs: "floatTags", key: "tagPlateA", label: "Plate Opacity", min: 0.05, max: 1, default: 0.65, decimals: 2 },
    { type: "float", needs: "floatTags", key: "tagRound", label: "Plate Corners", min: 0, max: 1, default: 0.6, decimals: 2, desc: "0 = square, 1 = a pill" },
    { type: "select", needs: "floatTags", key: "tagLayout", label: "Info Goes", options: ["Under The Name", "Above The Name", "Next To It"], default: "Under The Name" },
    { type: "bool", needs: "floatTags", key: "tagStatus", label: "Show: Status", default: true, desc: "it / the game mode's role" },
    { type: "bool", needs: "floatTags", key: "tagDist", label: "Show: Distance", default: true },
    { type: "bool", needs: "floatTags", key: "tagCode", label: "Show: Colour Code", default: false },
    { type: "bool", needs: "floatTags", key: "tagHost", label: "Show: Host", default: false },
    { type: "bool", needs: "floatTags", key: "tagMods", label: "Show: Mod Check", default: true, desc: "the mod menu / mods their properties name (same lists as the GT mod checker), else the Player Inspector's verdict: red = mod menu or modded, yellow = mods, orange = maybe. with the Mod Checker on, its first finding" },
    { type: "bool", needs: "floatTags", key: "tagFps", label: "Show: FPS", default: true, desc: "only on players whose game sends it. old Gorilla Tag never did, so in most copies nobody has one and the line stays away" },
    { type: "bool", needs: "floatTags", key: "tagPing", label: "Show: Ping", default: false, desc: "an estimate, from how long their movement takes to reach you" },
    { type: "bool", needs: "floatTags", key: "tagHz", label: "Show: Updates Per Second", default: false, desc: "how often their movement arrives. a low number = they lag" },
    { type: "bool", needs: "floatTags", key: "tagSpeed", label: "Show: Speed", default: false },
    { type: "bool", needs: "floatTags", key: "tagTalk", label: "Show: Talking", default: false, desc: "while their voice is coming in, also when you have them muted" },
    { type: "bool", needs: "floatTags", key: "tagSize", label: "Show: Size", default: false, desc: "only while they aren't the normal size" },
    { type: "bool", needs: "floatTags", key: "tagWorn", label: "Show: Cosmetics", default: false, desc: "how many items they wear" },
    { type: "bool", needs: "floatTags", key: "tagNum", label: "Show: Player Number", default: false, desc: "counts up with everyone who joins the room, so a low number has been here longest" },
    { type: "float", needs: "floatTags", key: "nameSize", label: "Name Tag Size", min: 0.5, max: 8, default: 2, decimals: 1 },
    { type: "float", needs: "floatTags", key: "tagInfoSize", label: "Info Text Size (%)", min: 40, max: 100, default: 70, decimals: 0 },
    { type: "bool", needs: "floatTags", key: "tagBold", label: "Bold Names", default: true },
    { type: "float", needs: "floatTags", key: "tagHeight", label: "Tag Height", min: 0.2, max: 2, default: 0.65, decimals: 2, desc: "metres above their body" },
    { type: "float", needs: "floatTags", key: "tagGrow", label: "Grow With Distance", min: 0, max: 1, default: 0.3, decimals: 2, desc: "0 = real size, 1 = looks the same size however far away they are" },
    { type: "int", needs: "floatTags", key: "tagMax", label: "Show Within (m)", min: 5, max: 200, default: 200 },
    { type: "bool", needs: "floatTags", key: "tagWalls", label: "Tags Through Walls", default: true },
    { type: "bool", key: "tracers", label: "Tracers", default: false, desc: "lines from your right hand to every player (only you see them, red = tagged)" },
    { type: "label", label: "Boxes / Prediction" },
    { type: "radio", key: "box2d", label: "2D Box", options: ["Off", "Full", "Corners"], default: "Off", desc: "flat box around each player that always faces you. Corners = only the 4 corners" },
    { type: "radio", key: "box3d", label: "3D Box", options: ["Off", "Box", "Capsule"], default: "Off", desc: "box or capsule in the world that turns with each player's body" },
    { type: "bool", key: "predict", label: "Movement Prediction", default: false, desc: "line from each moving player to where they'll be in Prediction Time (their speed + gravity while in the air, stops at walls)" },
    { type: "float", key: "predT", label: "Prediction Time (s)", min: 0.2, max: 1.5, default: 0.5, decimals: 1 },
    { type: "float", key: "espWidth", label: "Line Width", min: 0.005, max: 0.05, default: 0.015, decimals: 3, desc: "gets thicker with distance so far players stay readable" },
    { type: "radio", key: "espColMode", label: "Colour", options: ["Tag State", "Rainbow", "Custom"], default: "Tag State", desc: "Tag State = red it, green safe. in Hunt: gold = your target, red = hunting you. in Paintbrawl: orange = 1 life left, grey = out" },
    { type: "color", key: "espCustom", label: "Custom Colour", default: [1, 0.4, 0.8, 1], alpha: false },

    { type: "label", label: "World View (only you)", section: true },
    { type: "label", label: "Wireframe" },
    { type: "bool", key: "wire", label: "Wireframe Players", default: false, desc: "every other player's gorilla drawn as lines (follows their animation). copies that stripped the mesh data can't show it" },
    { type: "bool", key: "wireMe", label: "Wireframe Me", default: false, desc: "your own gorilla as lines too" },
    { type: "radio", key: "wireMeMode", label: "My Wire Colour", options: ["My Gorilla", "Rainbow", "Custom"], default: "My Gorilla", desc: "My Gorilla follows your colour when you change it" },
    { type: "color", key: "wireMeCustom", label: "My Custom Colour", default: [1, 0.4, 0.8, 1], alpha: false },
    { type: "color", key: "wireCol", label: "Wire Colour", default: [0.3, 0.9, 1, 0.8], alpha: true },
    { type: "label", label: "Collider View" },
    { type: "bool", key: "colView", label: "Collider View", default: false, desc: "outlines colliders around you. green = solid, red = solid you can't see (invisible wall), yellow = trigger" },
    { type: "bool", key: "colTrig", label: "Show Triggers", default: false, desc: "zones, buttons, tag volumes" },
    { type: "bool", key: "colHide", label: "Hide World", default: false, desc: "turns off every map mesh so only the outlines are left. you still stand on / collide with everything. players stay visible" },
    { type: "float", key: "colRange", label: "Range (m)", min: 5, max: 80, default: 25, decimals: 0, desc: "redraws when you move half this far" },
    { type: "label", label: "Heat Map (some copies)" },
    { type: "bool", key: "heat", label: "Heat Sources", default: false, desc: "rings around the copy's heat / cold zones (ThermalSourceVolume): bright = full heat, faint = where it fades out. blue cold, red hot" },
    { type: "bool", key: "heatRigs", label: "Heat Tint Players", default: false, desc: "colours every player by the temperature where they stand (replaces Chams colours while on)" },
    { type: "label", label: "Light / Sky" },
    { type: "bool", key: "fullBright", label: "Full Bright / No Fog", default: false },
    { type: "select", key: "sky", label: "Sky", options: ["Off", "Black", "White", "Red", "Pink", "Blue", "Green", "Purple"], default: "Off" },
    { type: "label", label: "Seasons / Snowballs (some copies)" },
    { type: "select", key: "season", label: "Season", options: ["Off", "Winter", "Fall / Halloween", "Spring", "Summer"], default: "Off", desc: "turns on the season objects the copy shipped with (snow, halloween decor, ...) and hides other seasons' decor. copies without that season's objects only get snowballs (Winter). Off puts everything back" },
    { type: "button", label: "Rescan Season Objects", onClick: function () { run(function () { ssApply(true); }); }, desc: "run again after a map / zone loads in" },
    { type: "bool", key: "snowAny", label: "Snowballs Anywhere", default: false, desc: "grip on any surface makes a snowball (the game's own snowball, everyone sees the throw). always on while Season is Winter" },
    { type: "label", label: "Time / Weather / Maps" },
    { type: "int", key: "todIdx", label: "Time Of Day", min: -1, max: 15, default: -1, desc: "-1 = the game's clock. 0 and up are the copy's own time slots (usually day, sunset, night...), extra slots wrap around" },
    { type: "float", key: "daySpeed", label: "Day/Night Speed", min: 0, max: 50, default: 1, decimals: 1, desc: "multiplies the game's day/night clock. 1 = normal, 0 = frozen" },
    { type: "select", key: "rain", label: "Rain", options: ["Game", "Always Rain", "Never Rain"], default: "Game", desc: "rewrites the weather cycle. shows up at the next time-of-day step (set Time Of Day to make it instant)" },
    { type: "select", key: "lightmap", label: "Lightmaps", options: ["Game", "Stormy", "None"], default: "Game", desc: "Stormy uses the copy's rain lightmaps + skybox all the time, None removes baked lighting (looks different per copy)" },
    { type: "bool", key: "allMaps", label: "Load All Maps", default: false, desc: "keeps every zone's geometry on so you can see the other maps from anywhere. heavy on the Quest (all maps render at once). Off lets the game hide them again as you walk through zone triggers" },

    { type: "label", label: "Info / Tracking", section: true },
    { type: "label", label: "Player Inspector / Mod Check" },
    { type: "bool", key: "repLog", label: "Report Log", default: true, desc: "lists every GorillaNot report this game makes (reason, player). log only: the report still goes out unchanged. a line with your own id = what other players' GorillaNot sees you doing" },
    { type: "bool", key: "inspect", label: "Player Inspector", default: true, desc: "shows ping (estimate), update rate, user id and a mod check under each player in the player list" },
    { type: "bool", key: "plPreview", label: "Player Preview", default: true, desc: "live picture of the picked player in the plugin tab's player list. a small extra camera renders 5 times a second, only while the list is on screen" },
    { type: "bool", key: "modAlert", label: "Alert When Someone Looks Modded", default: true },
    { type: "float", key: "modSpeed", label: "Speed Flag (m/s)", min: 8, max: 40, default: 14, decimals: 0, desc: "average body speed over a second above this, three times in a row = speed / fly flag" },
    { type: "float", key: "armMax", label: "Long Arms Flag (m)", min: 1, max: 3, default: 1.35, decimals: 2, desc: "head to hand distance (scaled by their size) above this, held for a second = long arms flag" },
    { type: "button", label: "Mod Check Report (log)", onClick: function () { run(modReportAll); } },
    { type: "label", label: "Mod Checker" },
    { type: "bool", key: "modCheck", label: "Mod Checker", default: false, desc: "collects signs of mods on everyone in your room for as long as they're in it: what the Player Inspector finds, network events the game doesn't have, cosmetics they wear but don't own, size. only reads, nobody can tell. the list is under Mod Checker on the plugin's page" },
    { type: "bool", needs: "modCheck", key: "mcPop", label: "Mod Checker: Popup", default: true, desc: "a notification when something new is found on somebody (takes over from the alert above)" },
    { type: "bool", needs: "modCheck", key: "mcLogo", label: "Mod Checker: Logos", default: true, desc: "the logo of their mod menu or mod checker next to their name tag, or above their head with Name Tags off" },
    { type: "bool", needs: "modCheck", key: "mcMove", label: "Mod Checker: Movement", default: true, desc: "speed, flying, teleporting, long arms and the other pose checks. only hints: maps and lag can look the same" },
    { type: "label", label: "Menu Users" },
    { type: "bool", key: "menuSee", label: "Menu Users In My Room", default: true, desc: "finds the other people in your room who have the menu and said yes to being shown. the plugin's page says if it works. asks the menu's own server every two minutes with scrambled ids, nothing of it goes through the game" },
    { type: "bool", needs: "menuSee", key: "menuHere", label: "Show Me To Menu Users", default: false, desc: "off = you still see them, they don't see you. only people with the menu ever can" },
    { type: "bool", needs: "menuSee=never", key: "menuAsked", label: "Asked", default: false },
    { type: "bool", needs: "menuSee", key: "menuPop", label: "Menu Users: Popup", default: true, desc: "a notification with a sound, once per player" },
    { type: "bool", needs: "menuSee", key: "menuTag", label: "Menu Users: V Logo", default: true, desc: "the vrfrida logo next to their name tag, or above their head with Name Tags off" },
    { type: "label", label: "Player Tracker" },
    { type: "bool", key: "trackOn", label: "Player Tracker", default: false, desc: "a scout client (custom id + _scout, one more Photon connection) asks Photon's FindFriends where the user ids below are: online or not and which room, private rooms included" },
    { type: "text", key: "trackIds", label: "User IDs (comma separated)", default: "", desc: "the id the ID button in the player list shows, or press Track on a player" },
    { type: "int", key: "trackSec", label: "Check Every (s)", min: 5, max: 120, default: 20 },
    { type: "bool", key: "trackAuto", label: "Auto Join Them", default: false, desc: "joins a tracked player's room when they show up in one (at most every 20 s)" },
    { type: "button", label: "Check Now", onClick: function () { TRK.askAt = 0; } },
    { type: "label", label: "Alerts / Muting" },
    { type: "bool", key: "joinAlerts", label: "Join / Leave Alerts", default: false },
    { type: "bool", key: "muteAll", label: "Mute All Players", default: false, desc: "only on your end. Mute in the player list mutes one person" },
    { type: "bool", key: "hearAll", label: "Hear Everyone", default: false, desc: "everyone's voice at full volume no matter how far away they are. only on your end" },

    { type: "label", label: "Computer / Scoreboard", section: true },
    { type: "bool", key: "compOn", label: "Computer Mods", default: false, desc: "custom start screen plus MODS and STATS pages (they replace Credits and Support in the up/down list). MODS: W / S picks, A / D changes the page, ENTER or 1-8 toggles, 0 cycles the colour" },
    { type: "bool", needs: "compOn", key: "compLook", label: "Custom Look", default: true, desc: "wallpaper, page list with a bar and big clean text on every computer. off = the game's own screen with only the extra pages" },
    { type: "select", needs: "compOn", key: "compWall", label: "Wallpaper", options: COMP_WALL_NAMES, default: "Night" },
    { type: "bool", key: "compBlack", label: "Black Screen", default: true },
    { type: "select", key: "compColor", label: "Screen / Board Colour", options: COMP_COLOR_NAMES, default: "Purple" },
    { type: "text", key: "compTitle", label: "Start Screen Title", default: "GORILLA TAG // MODDED" },
    { type: "text", key: "compMsg", label: "Start Screen Message", default: "have fun out there" },
    { type: "bool", key: "boardColor", label: "Board Colour", default: false, desc: "tints the scoreboard and the wall screen with the colour above (only you)" },
    { type: "bool", key: "boardInfo", label: "Scoreboard Info", default: false, desc: "tags after each name on the scoreboard, only you see them. runs the Player Inspector for fps / flags" },
    { type: "bool", key: "boardIt", label: "Show IT", default: true },
    { type: "bool", key: "boardMaster", label: "Show Master", default: true, desc: "M after the master's name; M-FIGHT after anyone who took master 3+ times in 30 s (always master / master spam)" },
    { type: "bool", key: "boardFps", label: "Show FPS", default: true, desc: "only for players whose rig sends their fps" },
    { type: "bool", key: "boardFlags", label: "Show Mod Flags", default: true, desc: "the Player Inspector's flags: speed, reach, mod props..." },
    { type: "float", key: "boardTagSize", label: "Tag Size", min: 0.4, max: 1, default: 0.6, decimals: 2, desc: "size of the IT / M / fps / flag tags vs the name" },
    { type: "select", key: "boardFont", label: "Name Font", options: ["Game", "Thin", "Condensed", "Mono"], default: "Game", desc: "headset system fonts, only on text boards (not TMP)" },
    { type: "float", key: "boardBtnSize", label: "Button Size", min: 0.3, max: 1, default: 0.7, decimals: 2, desc: "shrinks the mute / report buttons and speaker icon on each line" },
    { type: "bool", key: "boardFit", label: "Shrink To Fit", default: true, desc: "long lines shrink instead of cutting off" },
    { type: "label", label: "Custom Leaderboards" },
    { type: "bool", key: "lbOn", label: "Custom Leaderboards", default: false, desc: "your own look for the player list boards. only you see it, the buttons keep working" },
    { type: "select", needs: "lbOn", key: "lbWall", label: "Board Background", options: ["Original", "Custom"].concat(COMP_WALL_NAMES), default: "Night" },
    { type: "color", needs: "lbWall=Custom", key: "lbWallCol", label: "Custom Background", default: [0.16, 0.08, 0.24, 1], alpha: false },
    { type: "color", needs: "lbOn", key: "lbAccent", label: "Accent Color", default: [0.72, 0.5, 1, 1], alpha: false, desc: "the title and the border" },
    { type: "bool", needs: "lbOn", key: "lbEdge", label: "Border", default: true },
    { type: "select", needs: "lbOn", key: "lbFont", label: "Board Font", options: ["Game", "Menu"].concat(Object.keys(LB_FONTS).slice(1)), default: "Game", desc: "Game is the pixel one, Menu the one this menu uses, the others come from the headset" },
    { type: "int", needs: "lbOn", key: "lbSize", label: "Board Text Size (%)", min: 60, max: 130, default: 100 },
    { type: "select", needs: "lbOn", key: "lbNameCol", label: "Board Names", options: ["Status", "Their Colour", "Custom"], default: "Their Colour", desc: "the names get the colour, so there's no colour square anymore and its place shows the info below" },
    { type: "color", needs: "lbNameCol=Custom", key: "lbNameCustom", label: "Custom Board Names", default: [1, 0.6, 0.85, 1], alpha: false },
    { type: "select", needs: "lbOn", key: "lbRows", label: "Player Rows", options: ["Cards + Bars", "Cards", "Bars", "Stripes", "None"], default: "Cards + Bars", desc: "what's behind every player, in their colour" },
    { type: "select", needs: "lbOn", key: "lbBtn", label: "Button Shape", options: ["Original"].concat(Object.keys(LB_SHAPES)), default: "Rounded", desc: "the mute and report buttons" },
    { type: "color", needs: "lbOn", key: "lbBtnOff", label: "Button Color", default: [0.93, 0.9, 1, 1], alpha: false },
    { type: "color", needs: "lbOn", key: "lbBtnOn", label: "Pressed Button Color", default: [1, 0.33, 0.4, 1], alpha: false },
    { type: "select", needs: "lbOn", key: "lbBtnText", label: "Button Text", options: ["Words", "Letters", "None"], default: "Words" },
    { type: "bool", needs: "lbOn", key: "lbStatus", label: "Board: Status", default: true, desc: "tagged, hunted, team..." },
    { type: "bool", needs: "lbOn", key: "lbHost", label: "Board: Host", default: true },
    { type: "bool", needs: "lbOn", key: "lbDist", label: "Board: Distance", default: false },
    { type: "bool", needs: "lbOn", key: "lbCode", label: "Board: Colour Code", default: false },

    { type: "label", label: "Bots", section: true },
    { type: "label", label: "Spawn" },
    { type: "text", key: "botName", label: "Bot Name", default: "BOT" },
    { type: "int", key: "botCount", label: "Bot Count", min: 1, max: 50, default: 1, desc: "each bot is its own PlayFab account (custom id + _bot, _bot2, ...) and takes a player slot: capped by the room's free slots. every bot is also a connection on the copy's Photon app: small copies on Photon's free plan allow about 20 online in the WHOLE game, and going over locks everyone out" },
    { type: "bool", key: "botRaise", label: "Raise Room Limit For Bots (master)", default: false, desc: "when you're master and the room is full, raises its max players so the next bot fits (up to 255). without master, bots stop at the room's limit" },
    { type: "button", label: "Spawn Bots", onClick: function () { run(botsSpawn); }, desc: "adds bots until there are Bot Count of them: each logs into PlayFab with its own custom id, joins your room, spawns a rig and moves in the formation" },
    { type: "button", label: "Remove Bots", onClick: function () { run(function () { botsStop("removed"); }); } },
    { type: "bool", key: "deadStay", label: "Dead Player Stays", default: false, desc: "when someone leaves, a bot takes their name, colour and fit and stands where they left, turned to the nearest player. uses a free bot, or starts one (needs a free slot). turn off to send the bots back" },
    { type: "bool", key: "botNoRig", label: "Bots Skip Rig", default: false, desc: "bots spawned while this is on join the room but never spawn a rig (others' FindVRRigForPlayer gives null for them). they still take a slot and may show on the board. they do nothing but the Null Splat Gun" },
    { type: "bool", key: "botRespawn", label: "Respawn Deleted Bot Rigs", default: true, desc: "when someone deletes a bot's rig (destroy event / DestroyPlayerObjects) the bot spawns it again. it can't be made undeletable: every client removes it on its own when the destroy arrives" },
    { type: "bool", key: "gnSync", label: "Raise GorillaNot Room Size", default: true, desc: "Gorilla Tag's own GorillaNot (in every copy) leaves any room with more players than its roomSize (10): that was the kick past 11 bots. keeps yours at the room's max players. other players' clients still run theirs" },
    { type: "label", label: "Formation" },
    { type: "select", key: "botMode", label: "Bot Formation", options: ["Orbit", "Ring", "Line Behind", "In Front", "Side", "Wall", "Tower", "Swarm", "Follow Path", "On Me"], default: "Orbit", desc: "where the bots stand around you (same shapes as the Murder Mystery clones). Follow Path replays your movement late, each bot one Follow Delay after the last, so they trail you in a line" },
    { type: "float", key: "botRadius", label: "Bot Distance (m)", min: 0.5, max: 6, default: 1.5, decimals: 1 },
    { type: "float", key: "botSpin", label: "Bot Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "bool", key: "botFace", label: "Bot Faces Me", default: true, desc: "orbit / swarm / in front: turns the bot's body toward you" },
    { type: "int", key: "botDelay", label: "Follow Delay (ms)", min: 200, max: 3000, default: 700, desc: "Follow Path only: how far behind you (or the bot in front) each bot replays your movement" },
    { type: "label", label: "Shooting" },
    { type: "bool", key: "botProj", label: "Bots Shoot Projectiles", default: false, desc: "each bot fires the projectile picked in the Projectile section (Projectile / rainbow / speed) from its own rig through the game's slingshot RPC. needs a room with a game manager" },
    { type: "select", key: "botProjAim", label: "Bot Aim", options: ["Where I Aim", "At Players", "At Me", "Up (Fountain)", "Random"], default: "Where I Aim", desc: "Where I Aim = the way your right hand points; At Players = the nearest real player to each bot" },
    { type: "int", key: "botProjMs", label: "Bot Shot Interval (ms)", min: 100, max: 2000, default: 300, desc: "per bot. 100 ms floor: faster and Photon drops that bot for flooding" },
    { type: "label", label: "Looks" },
    { type: "bool", key: "botAutoLook", label: "Copy My Look On Join", default: true, desc: "a couple of seconds after each bot joins: your player properties, your fit and your colour (the colour walks it to the stump for a moment)" },
    { type: "select", key: "botNameStyle", label: "Bot Names", options: ["Numbered", "Same Name", "Copy Mine", "Random"], default: "Numbered", desc: "Numbered = Bot Name + 2, 3...; Copy Mine = your nickname; Random = monke-ish names. new bots use it, Rename Bots applies it now" },
    { type: "button", label: "Rename Bots", onClick: function () { run(botsRename); }, desc: "changes every bot's nickname live (board + name tag)" },
    { type: "button", label: "Set Bots' PlayFab Names", onClick: function () { run(botsPlayFabName); }, desc: "saves the name as each bot account's PlayFab display name, for copies that read it from there" },
    { type: "color", key: "botCol", label: "Bot Colour", default: [0.2, 0.6, 1, 1], alpha: false },
    { type: "button", label: "Set Bot Colour", onClick: function () { run(function () { botsColor([p.botCol[0], p.botCol[1], p.botCol[2]]); }); }, desc: "each bot walks to the colour stump, sends the colour through the game's own RPC, then goes back to the formation" },
    { type: "button", label: "Bots Copy My Colour", onClick: function () { run(function () { botsColor(myColor()); }); } },
    { type: "bool", key: "botRainbow", label: "Rainbow Bots", default: false, desc: "the bots stay at the colour stump and cycle colours (each a different hue). turn off to send them back" },
    { type: "button", label: "Bots Copy My Fit", onClick: function () { run(function () { botsWear(fitOfRig(myNetRig()), "your fit"); }); }, desc: "or press Bots Wear on a player below to copy theirs. copies that check ownership only show what the bot account owns" },
    { type: "button", label: "Clear Bot Fits", onClick: function () { run(function () { botsWear(fitOfRig(myNetRig()).map(function () { return "null"; }), "nothing"); }); } },
    { type: "button", label: "Copy My Properties To Bots", onClick: function () { run(function () { botEach(botCopyProps, "properties copied"); }); }, desc: "your player's custom properties on every bot (for copies that kick players missing them)" },
    { type: "label", label: "Lobby Replay" },
    { type: "bool", key: "recOn", label: "Record Lobby", default: false, desc: "keeps the last Record Length seconds of every other player's movement in this room (not the bots). turns itself off when you leave the room or start a replay" },
    { type: "int", key: "recLen", label: "Record Length (s)", min: 10, max: 180, default: 60, desc: "memory grows with players x seconds: 60 s of a full lobby is fine" },
    { type: "bool", key: "recMe", label: "Record Me Too", default: false },
    { type: "select", key: "rpPlace", label: "Replay Place", options: ["Where It Happened", "Around Me"], default: "Where It Happened", desc: "Around Me moves the whole replay so the busiest recorded player starts where you stand" },
    { type: "bool", key: "rpNames", label: "Bots Take Their Names", default: true, desc: "each bot uses the nickname of the player it replays, and gets its own back afterwards" },
    { type: "bool", key: "rpLoop", label: "Loop Replay", default: false },
    { type: "button", label: "Replay With Bots", onClick: function () { run(replayStart); }, desc: "each ready bot replays one recorded player (the busiest first): spawn as many bots as players you want back" },
    { type: "button", label: "Stop Replay", onClick: function () { run(function () { replayStop("stopped"); }); } },
    { type: "button", label: "Clear Recording", onClick: function () { run(function () { if (RP.on) replayStop("cleared"); recStop("cleared"); p.recOn = false; recFree(); notify("recording cleared", 2, "info", "Replay"); }); } },

    { type: "label", label: "Protection / Performance", section: true },
    { type: "plot", label: "Plugin ms / frame", min: 0, height: 40, get: function () { return perfHist; } },
    { type: "label", label: "Rig Shield / Punish" },
    { type: "bool", key: "rigShield", label: "Rig Shield", default: false, desc: "nobody can destroy your rig (Destroy / DestroyAll / Remove Rig): your game keeps it, and it's spawned again for everyone else so they see you again. your cosmetics may look default to them until you change one" },
    { type: "select", key: "punish", label: "Punish", options: ["Off", "Remove Their Rig", "Keep Removing Rig", "Rename Them", "Everything"], default: "Off", desc: "what happens to whoever destroys your rig (needs Rig Shield) or takes master (needs Always Master). Keep Removing Rig destroys their rig again every 0.5 s for 60 s (they stay invisible and can't tag, as close to a kick as this copy allows: its game ignores PUN kicks). the rig ones wait until you have master back" },
    { type: "text", key: "punishName", label: "Punish Name", default: "SKILL ISSUE", desc: "the name Rename Them gives them" },
    { type: "label", label: "Always Master" },
    { type: "bool", key: "alwaysMaster", label: "Always Master", default: false, desc: "takes master back the moment someone else gets it (next frame). Photon lets any player take master, so nobody can be fully locked out: they keep it for about your ping. if another player runs the same thing you'll trade it back and forth" },
    { type: "bool", key: "masterYield", label: "Back Off When Contested", default: false, desc: "after someone takes master 4 times in 20 s, stop reclaiming for 30 s. off: never gives up (two players spamming SetMasterClient adds some lag)" },
    { type: "int", key: "masterMs", label: "Always Master Retry (ms)", min: 100, max: 3000, default: 300, desc: "losing master is caught the next frame and reclaimed at once; this is the wait before trying again if that reclaim didn't stick. 100 = fastest (about one try per ping)" },
    { type: "label", label: "Flood / Lag" },
    { type: "bool", key: "floodBlock", label: "Flood Block", default: true, desc: "a player who sends more than the limit in one second gets ignored: nothing they send reaches the game (RPCs, rig sync, spawns, destroys) until they've been quiet for the block time. no hook: the game's own event listeners are moved behind a gatekeeper that passes everyone else's events on. joins, leaves, properties and master always pass. their rig freezes on your screen while blocked" },
    { type: "bool", key: "blockDestroys", label: "Block All Destroys", default: true, desc: "needs Flood Block on. drops every destroy event (204 Destroy / 207 DestroyPlayer) other players send, so nobody can delete your rig or objects or spam destroys to freeze you. empty destroy events are always dropped even with this off. objects other players remove may stay on your screen until you rejoin" },
    { type: "bool", key: "rigLock", label: "Protect Your Rig", default: true, desc: "needs Flood Block on. drops RPCs other players call on your own rig's views (your view ids), and ownership changes that would hand your views to someone else. menus use these to change, break or freeze another player's rig. scene / room objects aren't affected" },
    { type: "bool", key: "blockGlobalRpc", label: "Block Crash RPCs (global views)", default: true, desc: "needs Flood Block on. drops RPCs other players send to the game-manager / scene views (view id under 1000) - normal players only RPC rig views (1000+, which is how tagging works), so an RPC on a global view is a crafted crash / takeover. names the sender. may stop others' shared-object (holdable) RPCs showing on your screen; turn off if a copy needs those" },
    { type: "int", key: "spawnMax", label: "Spawn Limit (per s)", min: 0, max: 30, default: 3, desc: "needs Flood Block on. a player who spawns (event 202) more than this many objects in one second gets fully ignored for the block time. each spawn can cost the game 100+ ms. 0 = off" },
    { type: "int", key: "floodMax", label: "Flood Block Limit (events/s)", min: 60, max: 1000, default: 200, desc: "normal players send about 20 to 60 a second" },
    { type: "bool", key: "evLog", label: "Event Log (debug)", default: true, desc: "writes every event other players send you (except rig sync) to run.log before the game runs it: event code, RPC name, data type. the last lines before a freeze or crash show what did it. needs Flood Block on. turn off once you know" },
    { type: "int", key: "floodSecs", label: "Flood Block Time (s)", min: 3, max: 120, default: 15, desc: "how long they stay ignored after their last flood second" },
    { type: "bool", key: "lagDetect", label: "Lag Detector", default: true, desc: "counts every player's events per second and names whoever floods. only listens (no OnEvent hook), so it's safe on copies where the flood guards crash (PEPSI). can't block the flood, use Auto Leave for that" },
    { type: "int", key: "lagMax", label: "Lag Detector Limit (events/s)", min: 60, max: 600, default: 150, desc: "normal players send about 20 to 60 a second" },
    { type: "bool", key: "lagLeave", label: "Auto Leave On Flood", default: false, desc: "leaves the room when one player floods past the limit 3 seconds in a row" },
    { type: "label", label: "Old Flood Guards (crash PEPSI, keep off there)" },
    { type: "bool", key: "rpcGuard", label: "RPC Flood Guard", default: false, desc: "drops a player's RPCs / game events past the limit each second (sound spam, vibrate spam, lag RPCs). off by default: hooking PhotonNetwork.OnEvent aborts copies whose own OnEvent raises a managed exception (newer PUN bases, e.g. og taggers)" },
    { type: "int", key: "rpcMax", label: "Max RPCs Per Second Per Player", min: 10, max: 400, default: 60, desc: "Flood Block ignores a player's RPCs (event 200) past this many per second; the excess is dropped, they keep moving. stops the RPC floods that climb memory and crash the game. normal players send well under 60. lower it if a flooder still gets through" },
    { type: "bool", key: "rigGuard", label: "Rig Flood Guard", default: false, desc: "drops a player's rig sync events past the limit (freeze / lag all spams these). normal players send about 10 to 30 a second. off by default (same OnEvent-hook crash risk as RPC Flood Guard)" },
    { type: "int", key: "rigMax", label: "Max Rig Updates Per Second Per Player", min: 30, max: 400, default: 90 },
    { type: "bool", key: "spawnGuard", label: "Spawn Flood Guard", default: false, desc: "drops network spawns / destroys past 30 a second from one player (prefab spam lag). off for 15 s after joining a room so the join burst always goes through. off by default (same OnEvent-hook crash risk as RPC Flood Guard)" },
    { type: "bool", key: "autoBlock", label: "Auto Block Flooders", default: false, desc: "a player who floods 3 seconds in a row gets all their events ignored for 15 seconds (room joins / leaves still go through)" },
    { type: "label", label: "Game Fixes" },
    { type: "bool", key: "sbFix", label: "Scoreboard Error Fix (PEPSI)", default: true, desc: "PEPSI's scoreboard lines threw an error every frame for every player without a rig (bots, extra players): ~125 logged exceptions a second. pauses those lines until their player has a rig" },
    { type: "bool", key: "quietLogs", label: "Mute Game Logs", default: false, desc: "turns off Unity's logger: no more logcat spam from the game (makes logcat useless for debugging the game while on)" },
    { type: "bool", key: "audioFix", label: "Fix Choppy Audio", default: true, desc: "old GT copies ship a tiny Unity audio (DSP) buffer; on Quest's fast-audio path a frame hitch drains it and the sound cuts up. this raises the buffer so hitches don't starve it. a one-time apply blips the audio for a moment and adds a little latency. real GT isn't affected; copies are. turn off to compare" },
    { type: "int", key: "audioBuf", label: "Audio Buffer (samples)", min: 512, max: 4096, default: 1024, desc: "DSP buffer size the fix sets. bigger = fewer dropouts but more audio latency. 1024 is a good start; raise if it still chops" },

    { type: "label", label: "Server Info", section: true },
    { type: "button", label: "Dump All Server Info", onClick: function () { run(dumpServerInfo); }, desc: "reads the back-end identity of this copy: Photon realtime / voice / chat app ids + app version + region + connected server, PlayFab title id + the endpoint, engine version, the auth method, whether it ships GorillaNot (room size, SendReport), and any webhook / endpoint url. logs to console / logcat and lists copy rows below. only the server identity anyone on this copy would read - your own user id, PlayFab account, session ticket and auth token are left out, so the dump is safe to share" },
    { type: "bool", key: "srvScanUrls", label: "Scan For Discord Webhooks / URLs", default: true, desc: "on dump: scans every Assembly-CSharp class's static string and string[] fields for a discord webhook (discord.com / discordapp.com /api/webhooks/..., with or without https) or any other http(s) url (report / anti-cheat webhooks, mothership endpoints). reads static storage directly without running a class's static constructor, so it never crashes the game. won't find a webhook built at runtime, base64-encoded, or split across fields; obfuscated copies hide the field name. budget capped" },
    { type: "select", key: "srvFmt", label: "Copy Format", options: ["Discord", "Plain", "Markdown"], default: "Discord", desc: "how the whole dump is put on the clipboard. Discord = an ```ansi code block with coloured labels (paste into Discord for coloured text), Plain = label: value lines, Markdown = a ### heading + bullet list with the values in `code`. the per-value Copy rows below always copy the raw value" },
];
DEFS.forEach(function (d) {
    if (!d || d.style) return;
    if (d.type === "select" && d.options && d.options.length >= 2 && d.options.length <= 4 && d.options.join("").length <= 24) d.style = "radio";
    else if (d.type === "int" && d.max - d.min <= 64) d.style = "input";
});
var p = props(DEFS);

// ------------------------------------------------------------------------------------------
// basics
// ------------------------------------------------------------------------------------------
var G = { ok: false, initErr: "", notGT: false };
var seenErr = {};
function run(fn) { mainThread(function () { try { fn(); } catch (e) { log("error: " + e); notify(String(e).slice(0, 120), 4, "error", "GT Copy"); } }); }
var perf = {}, perfHist = [], perfTick = 0, safeIn = 0;
function safe(name, fn) {
    var t0 = Date.now(); safeIn++;
    try { fn(); } catch (e) {
        if (!seenErr[name]) {
            seenErr[name] = String(e); log(name + ": " + e);
            // a feature this copy doesn't have: say so once on screen instead of silently doing nothing
            var em = String(e && e.message || e);
            if (/this copy|no .* in this|not in this/i.test(em)) notify(name + ": " + em, 6, "warning", "Not in this copy");
        }
    } finally { safeIn--; }
    var dt = Date.now() - t0, pr = perf[name] || (perf[name] = { avg: 0, max: 0, at: 0 });
    if (!safeIn) perfTick += dt;   // a step inside another one is already in that one's time
    pr.avg = pr.avg * 0.95 + dt * 0.05;
    if (dt >= pr.max || t0 - pr.at > 5000) { pr.max = dt; pr.at = t0; }
    if (dt > 50 && !pr.warned) { pr.warned = true; log("slow step: " + name + " took " + dt + " ms"); }
}
function opt(fn, fb) { try { var v = fn(); return (v === undefined || v === null) ? fb : v; } catch (e) { return fb; } }
function img(name) { try { return Il2Cpp.domain.assembly(name).image; } catch (e) { return null; } }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function physics() { return img("UnityEngine.PhysicsModule"); }
function tryClass(names, images) {
    images = images || [cs()];
    for (var i = 0; i < names.length; i++) for (var j = 0; j < images.length; j++) {
        if (!images[j]) continue;
        try { var c = images[j].class(names[i]); if (c) return c; } catch (e) {}
    }
    return null;
}
// a Unity object the game destroyed (scene or room change) keeps its managed half, only m_CachedPtr goes null.
// the first word of an object is its class, so "is it a Unity object" is worked out once per class: this also runs in event hooks
var ak = { off: -1, by: {} };
function unityDead(o) {
    if (!C.UObject || !(o instanceof Il2Cpp.Object)) return false;
    if (ak.off < 0) ak.off = C.UObject.field("m_CachedPtr").offset;
    var k = o.handle.readPointer().toString();
    if (ak.by[k] === undefined) ak.by[k] = !!C.UObject.isAssignableFrom(o.class);
    return ak.by[k] && o.handle.add(ak.off).readPointer().isNull();
}
function alive(o) {
    if (!o || (o.isNull && o.isNull())) return false;
    try { return !unityDead(o); } catch (e) { return true; }
}
// Unity objects only this script knows about get garbage collected (GameObjects, materials, line renderers...): hold on to them
function keep(o) { try { o.ref(false); } catch (e) {} return o; }
function refFree(h) { try { if (h) h.free(); } catch (e) {} return null; }
// engine functions whose C# side was stripped from these copies. the engine itself still has them
var icalls = {};
function icall(name, ret, args) {
    if (!icalls[name]) {
        var h = Il2Cpp.exports.resolveInternalCall(Memory.allocUtf8String("UnityEngine." + name));
        if (h.isNull()) throw new Error(name + " isn't in this copy");
        icalls[name] = new NativeFunction(h, ret, args, BOT_NF);
    }
    return icalls[name];
}
// GetComponentInParent takes (Type) in the 2019 copies and only (Type, includeInactive) in the 2021 ones
var ipM = {};
function inParent(o, klass) {
    var key = o.class.name === "GameObject" ? "go" : "comp";
    for (var k = o.class; k && !ipM[key]; k = k.parent) k.methods.forEach(function (m) { if (!ipM[key] && m.name === "GetComponentInParent" && m.parameterCount && m.parameters[0].type.name === "System.Type") ipM[key] = m; });
    var m = ipM[key], f = m.bind(o);
    return m.parameterCount === 1 ? f.invoke(klass.type.object) : f.invoke(klass.type.object, false);
}
function str(v) { try { if (!alive(v)) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function tr(o) { return o.method("get_transform").invoke(); }
function pos3(o) { return X(tr(o).method("get_position").invoke()); }
function setPos(o, v) { tr(o).method("set_position").invoke(v); }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function fwd(o) { return X(tr(o).method("get_forward").invoke()); }
function hsv(h) {
    var i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f;
    switch (((i % 6) + 6) % 6) { case 0: return [1, f, 0]; case 1: return [q, 1, 0]; case 2: return [0, 1, f]; case 3: return [0, q, 1]; case 4: return [f, 0, 1]; default: return [1, 0, q]; }
}
function btnHeld(name) {
    switch (name) {
        case "Right Trigger": return input.trigger(1) > 0.6;
        case "Left Trigger": return input.trigger(0) > 0.6;
        case "A": return !!input.primary(1);
        case "B": return !!input.secondary(1);
        case "X": return !!input.primary(0);
        case "Y": return !!input.secondary(0);
    }
    return false;
}
// singleton lookups are cached: the slow fallbacks (field scan, FindObjectOfType) ran every frame from several
// steps when a singleton was missing, which is a real hitch source
var siCache = {};
function staticInstance(klass) {
    if (!klass) return null;
    var k = klass.handle.toString(), now = Date.now(), c = siCache[k];
    if (c && (c.v ? alive(c.v) && now - c.t < 2000 : now - c.t < 3000)) return c.v;
    var v = staticInstanceRaw(klass);
    siCache[k] = { v: v, t: now };
    return v;
}
function staticInstanceRaw(klass) {
    var ms = ["get_Instance", "get_instance"];
    for (var i = 0; i < ms.length; i++) { try { var v = klass.method(ms[i]).invoke(); if (alive(v)) return v; } catch (e) {} }
    var fs = ["Instance", "instance", "_instance", "<Instance>k__BackingField"];
    for (var j = 0; j < fs.length; j++) { try { var f = klass.field(fs[j]).value; if (alive(f)) return f; } catch (e) {} }
    // obfuscated copies rename the singleton field (Player.dfyw, ms.ddzv...): take the static field typed as
    // this class or one of its parents
    var chain = {};
    for (var k = klass; k; k = k.parent) chain[k.type.name] = 1;
    for (var k2 = klass; k2; k2 = k2.parent) {
        var hit = null;
        k2.fields.forEach(function (fd) { if (!hit && fd.isStatic && !fd.isLiteral && chain[fd.type.name]) { try { var v = fd.value; if (alive(v)) hit = v; } catch (e) {} } });
        if (hit) return hit;
        if (k2.name === "MonoBehaviour") break;
    }
    try { var o = C.UObject.method("FindObjectOfType", 1).invoke(klass.type.object); if (alive(o)) return o; } catch (e) {}
    return null;
}
function fieldOf(o, names) { for (var i = 0; i < names.length; i++) { try { var v = o.field(names[i]).value; if (v !== undefined && v !== null) return v; } catch (e) {} } return null; }
// first method with this name (+ optional param count) on the class or its parents
var fmSeen = new Map();
function findM(klass, name, count) {
    if (!klass) return null;
    var seen = fmSeen.get(klass), key = name + "/" + count;
    if (!seen) fmSeen.set(klass, seen = new Map());
    if (seen.has(key)) return seen.get(key);
    var m = null;
    for (var k = klass; k && !m; k = k.parent) m = k.methods.find(function (x) { return x.name === name && (count === undefined || x.parameterCount === count); }) || null;
    seen.set(key, m);
    return m;
}
function hasM(klass, name) { return !!(klass && findM(klass, name)); }
function call(obj, name, args) {
    var m = findM(obj.class, name, args.length);
    if (!m) throw new Error(obj.class.name + "." + name + "/" + args.length + " not in this copy");
    var f = m.isStatic ? m : m.bind(obj);
    return f.invoke.apply(f, args);
}
function scall(klass, name, args) {
    var m = findM(klass, name, args.length);
    if (!m) throw new Error(klass.name + "." + name + "/" + args.length + " not in this copy");
    return m.invoke.apply(m, args);
}

// ------------------------------------------------------------------------------------------
// setup: find the old Gorilla Tag classes
// ------------------------------------------------------------------------------------------
var C = {};
function init() {
    if (G.ok) return true;
    if (G.notGT) return false;
    if (Date.now() - (G.tryAt || 0) < 300) return false;   // still loading: no need to look every class up each frame
    G.tryAt = Date.now();
    try {
        if (!cs()) { G.initErr = "no Assembly-CSharp yet"; return false; }
        C.Tagger = tryClass(["GorillaTagger"]);
        C.Player = tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"]);
        if (!C.Tagger || !C.Player) { G.notGT = true; G.initErr = "not a Gorilla Tag copy (no GorillaTagger / GorillaLocomotion player)"; log(G.initErr + ", staying idle"); return false; }
        C.punImg = img("PhotonUnityNetworking");
        C.rtImg = img("PhotonRealtime");
        C.PN = tryClass(["Photon.Pun.PhotonNetwork"], [C.punImg]);
        C.PView = tryClass(["Photon.Pun.PhotonView"], [C.punImg]);
        C.GGM = tryClass(["GorillaGameManager"]);
        C.GameMode = tryClass(["GorillaGameModes.GameMode"]);
        C.NetSys = tryClass(["NetworkSystem"]);
        C.PNC = tryClass(["GorillaNetworking.PhotonNetworkController", "PhotonNetworkController"]);
        C.Computer = tryClass(["GorillaNetworking.GorillaComputer", "GorillaComputer"]);
        C.Parent = tryClass(["GorillaParent"]);
        C.RigCache = tryClass(["VRRigCache"]);
        C.VRRig = tryClass(["VRRig"]);
        C.Vector3 = core().class("UnityEngine.Vector3");
        C.GameObject = core().class("UnityEngine.GameObject");
        C.UObject = core().class("UnityEngine.Object");
        C.Obj = Il2Cpp.corlib.class("System.Object");

        G.player = staticInstance(C.Player);
        G.tagger = staticInstance(C.Tagger);
        if (!alive(G.player) || !alive(G.tagger)) { G.initErr = "game not ready yet (player or tagger is null)"; return false; }
        G.offRig = fieldOf(G.tagger, ["offlineVRRig"]);
        G.leftHand = fieldOf(G.tagger, ["leftHandTransform"]) || fieldOf(G.player, ["leftHandTransform", "leftControllerTransform"]);
        G.rightHand = fieldOf(G.tagger, ["rightHandTransform"]) || fieldOf(G.player, ["rightHandTransform", "rightControllerTransform"]);
        G.head = fieldOf(G.tagger, ["headCollider"]) || fieldOf(G.player, ["headCollider"]);
        G.body = fieldOf(G.tagger, ["bodyCollider"]) || fieldOf(G.player, ["bodyCollider"]);
        G.rb = fieldOf(G.player, ["playerRigidBody", "playerRigidbody", "<playerRigidBody>k__BackingField"]);
        if (!alive(G.rb)) { G.rb = null; G.player.class.fields.forEach(function (f) { if (!G.rb && f.type.name === "UnityEngine.Rigidbody" && !f.isStatic) G.rb = G.player.field(f.name).value; }); }
        if (!alive(G.offRig) || !alive(G.rb)) { G.initErr = "missing offline rig or rigidbody"; return false; }
        G.base = {
            maxJump: opt(function () { return G.player.field("maxJumpSpeed").value; }, 6.5),
            jump: opt(function () { return G.player.field("jumpMultiplier").value; }, 1.1),
            tagDist: opt(function () { return G.tagger.field("maxTagDistance").value; }, null),
            tagCool: opt(function () { return G.tagger.field("tagCooldown").value; }, null),
            scale: opt(function () { return X(tr(G.player).method("get_localScale").invoke()); }, [1, 1, 1]),
        };
        G.era = C.PN ? (C.NetSys ? "PUN + NetworkSystem" : "PUN") : (C.NetSys ? "NetworkSystem" : "unknown");
        G.ok = true; G.initErr = "";
        log("init ok (" + G.era + ")");
    } catch (e) {
        var msg = String(e);
        if (G.initErr !== msg) { G.initErr = msg; log("init failed: " + msg); }
        return false;
    }
    return true;
}

// ------------------------------------------------------------------------------------------
// Photon
// ------------------------------------------------------------------------------------------
function pn(name, args) { if (!C.PN) throw new Error("no Photon.Pun.PhotonNetwork in this copy"); return scall(C.PN, name, args || []); }
function inRoom() { return opt(function () { return !!pn("get_InRoom"); }, false); }
function room() { var r = opt(function () { return pn("get_CurrentRoom"); }, null); return alive(r) ? r : null; }
function localP() { return pn("get_LocalPlayer"); }
function isMaster() { return opt(function () { return !!pn("get_IsMasterClient"); }, false); }
function actor(pl) { return opt(function () { return Number(pl.method("get_ActorNumber").invoke()); }, -1); }
function pname(pl) { return opt(function () { return str(pl.method("get_NickName").invoke()); }, "?") || "?"; }
function others() {
    var out = [], arr = opt(function () { return pn("get_PlayerListOthers"); }, null);
    if (!arr) return out;
    for (var i = 0; i < arr.length; i++) { var x = arr.get(i); if (alive(x)) out.push(x); }
    return out;
}
function everyone(fn) {
    var list = others();
    if (!list.length) throw new Error("nobody else in the room");
    var ok = 0, last = null;
    list.forEach(function (pl) { try { fn(pl); ok++; } catch (e) { last = e; } });
    if (!ok && last) throw last;
}
function boxPrim(cn, v) { var o = Il2Cpp.corlib.class(cn).alloc(); o.field("m_value").value = v; return o; }
function boxIt(a) {
    if (a && a.i !== undefined) return boxPrim("System.Int32", a.i);
    if (a && a.b !== undefined) return boxPrim("System.Boolean", a.b);
    if (a && a.f !== undefined) return boxPrim("System.Single", a.f);
    if (a && a.v3 !== undefined) { var v = C.Vector3.alloc(); v.field("x").value = a.v3[0]; v.field("y").value = a.v3[1]; v.field("z").value = a.v3[2]; return v; }
    return a;
}
var RT = { All: 0, Others: 1, MasterClient: 2 };
// view.RPC(name, RpcTarget | Player, params object[])
function rpc(view, name, target, args) {
    if (!alive(view)) throw new Error("no PhotonView for " + name);
    var arr = Il2Cpp.array(C.Obj, (args || []).map(boxIt));
    var toPlayer = typeof target !== "number";
    var m = null;
    for (var k = view.class; k && !m; k = k.parent) {
        k.methods.forEach(function (x) {
            if (m || x.name !== "RPC" || x.parameterCount !== 3) return;
            var t = x.parameters[1].type.name;
            if (toPlayer ? t.indexOf("Player") >= 0 : t.indexOf("RpcTarget") >= 0) m = x;
        });
    }
    if (!m) throw new Error("PhotonView.RPC overload not found");
    m.bind(view).invoke(Il2Cpp.string(name), target, arr);
    rpcCount++;
}
var rpcCount = 0;
// the PhotonView on a component / game object
function viewOf(o) {
    if (!alive(o)) return null;
    if (C.PView && o.class.name === "PhotonView") return o;
    var v = opt(function () { return o.method("get_photonView").invoke(); }, null);
    if (alive(v)) return v;
    v = fieldOf(o, ["photonView", "myPhotonView", "netView"]);
    if (alive(v)) {
        if (v.class.name === "PhotonView") return v;
        var g = opt(function () { return v.method("GetView").invoke(); }, null) || fieldOf(v, ["punView", "photonView"]);
        if (alive(g)) return g;
    }
    if (C.PView) {
        try { var go = o.method("get_gameObject").invoke(); var c = go.method("GetComponent", 1).invoke(C.PView.type.object); if (alive(c)) return c; } catch (e) {}
    }
    return null;
}
function myNetRig() { var r = fieldOf(G.tagger, ["myVRRig"]) || opt(function () { return G.tagger.method("get_myVRRig").invoke(); }, null); return alive(r) ? r : null; }
// the rigs a pose / position mod has to touch: the offline rig (what you see) and, in these old builds, the
// separate networked VRRig (myVRRig) whose head / hands / position are what everyone else receives
function modRigs() {
    var out = [G.offRig], net = myNetRig();
    if (net && net.handle.toString() !== G.offRig.handle.toString() && opt(function () { return !!net.field("head").value; }, false)) out.push(net);
    return out;
}
function myView() { var v = viewOf(myNetRig()); if (!v) throw new Error("not in a room (no networked rig)"); return v; }

// rig list -> owner actor number
var rigMap = { at: 0, byActor: {}, list: [] };
function rigsNow() {
    var now = Date.now();
    if (now - rigMap.at < 400) return rigMap;
    rigMap.at = now; rigMap.byActor = {}; rigMap.list = [];
    var list = null;
    if (C.Parent) list = opt(function () { return fieldOf(staticInstance(C.Parent), ["vrrigs"]); }, null);
    if (!alive(list) && C.RigCache) list = opt(function () { return C.RigCache.field("m_activeRigs").value; }, null);
    if (!alive(list)) return rigMap;
    var n = list.method("get_Count").invoke();
    var mine = G.offRig.handle.toString(), myNet = myNetRig();
    for (var i = 0; i < n; i++) {
        var r = list.method("get_Item").invoke(i);
        if (!alive(r) || r.handle.toString() === mine || (myNet && r.handle.toString() === myNet.handle.toString())) continue;
        var a = -1;
        var v = viewOf(r);
        if (v) a = opt(function () { return actor(v.method("get_Owner").invoke()); }, -1);
        if (a < 0) a = opt(function () { return actor(r.field("myPlayer").value); }, -1);
        if (a < 0) a = opt(function () { return actor(r.field("creator").value); }, -1);
        if (a < 0) a = opt(function () { return Number(r.field("OwningNetPlayer").value.method("get_ActorNumber").invoke()); }, -1);
        rigMap.list.push({ rig: r, actor: a });
        if (a >= 0) rigMap.byActor[a] = r;
    }
    return rigMap;
}
function rigOf(pl) { return rigsNow().byActor[actor(pl)] || null; }
// straight to the engine: this runs for every player every frame, and going through the bridge was a big part of the lag in full rooms
var RB = { off: {}, at: Memory.alloc(16), rot: Memory.alloc(16) };
function engineFn(name, args) { if (RB[name] === undefined) RB[name] = opt(function () { return icall(name, "void", args); }, null); return RB[name]; }
function rigBody(r) {
    var get = engineFn("Transform::get_position_Injected", ["pointer", "pointer"]);
    if (get && alive(r) && ak.off >= 0) {
        var k = r.handle.readPointer().toString();
        if (RB.off[k] === undefined) RB.off[k] = opt(function () { return r.field("bodyTransform").offset; }, -1);
        var t = RB.off[k] >= 0 ? r.handle.add(RB.off[k]).readPointer() : NULL;
        if (!t.isNull() && !t.add(ak.off).readPointer().isNull()) { get(t, RB.at); return [RB.at.readFloat(), RB.at.add(4).readFloat(), RB.at.add(8).readFloat()]; }
    }
    var b = fieldOf(r, ["bodyTransform"]); return alive(b) ? X(b.method("get_position").invoke()) : pos3(r);
}
function playerOfRig(r) {
    var map = rigsNow(), h = r.handle.toString(), a = -1;
    for (var i = 0; i < map.list.length; i++) if (map.list[i].rig.handle.toString() === h) { a = map.list[i].actor; break; }
    if (a < 0) return null;
    for (var j = 0; j < info.players.length; j++) if (info.players[j].a === a) return info.players[j].pl;
    var list = others();
    for (var k = 0; k < list.length; k++) if (actor(list[k]) === a) return list[k];
    return null;
}

// ------------------------------------------------------------------------------------------
// game manager / tag
// ------------------------------------------------------------------------------------------
var mgrCache = { t: 0, m: null };
function mgr() {
    var now = Date.now();
    if (now - mgrCache.t < 1000 && (!mgrCache.m || alive(mgrCache.m))) return mgrCache.m;
    mgrCache.t = now; mgrCache.m = null;
    var m = null;
    if (C.GGM) m = staticInstance(C.GGM);
    if (!alive(m) && C.GameMode) m = opt(function () { return C.GameMode.method("get_ActiveGameMode").invoke(); }, null);
    mgrCache.m = alive(m) ? m : null;
    return mgrCache.m;
}
function mgrView() { var m = mgr(); if (!m) throw new Error("no game manager (not in a tag / infection room?)"); var v = viewOf(m); if (!v) throw new Error("game manager has no PhotonView"); return v; }
function infList() { var m = mgr(); return m ? fieldOf(m, ["currentInfected"]) : null; }
function isTagMode() { var m = mgr(); return m ? !!opt(function () { return m.field("isCurrentlyTag").value; }, false) : false; }
function listHas(list, pl) {
    if (!alive(list)) return false;
    var a = actor(pl), n = list.method("get_Count").invoke();
    for (var i = 0; i < n; i++) if (actor(list.method("get_Item").invoke(i)) === a) return true;
    return false;
}
function isTagged(pl) {
    var m = mgr(); if (!m) return false;
    if (hasM(m.class, "IsInfected")) { var r = opt(function () { return !!call(m, "IsInfected", [pl]); }, null); if (r !== null) return r; }
    if (isTagMode()) { var it = fieldOf(m, ["currentIt"]); return alive(it) && actor(it) === actor(pl); }
    var hunted = fieldOf(m, ["currentHunted"]);
    if (alive(hunted)) return listHas(hunted, pl);
    return listHas(infList(), pl);
}
// master: write the tag state directly (the game serializes currentInfected / currentIt to everyone)
function masterTag(pl) {
    var m = mgr(); if (!m) throw new Error("no game manager");
    if (isTagMode()) {
        if (hasM(m.class, "ChangeCurrentIt")) { call(m, "ChangeCurrentIt", [pl]); return; }
        m.field("currentIt").value = pl; return;
    }
    if (hasM(m.class, "AddInfectedPlayer")) { call(m, "AddInfectedPlayer", [pl]); return; }
    var hunted = fieldOf(m, ["currentHunted"]);
    if (alive(hunted)) { if (!listHas(hunted, pl)) hunted.method("Add").invoke(pl); return; }
    if (fieldOf(m, ["playerLives"])) { battleLives(pl, 0); return; }
    var l = infList();
    if (alive(l)) { if (!listHas(l, pl)) l.method("Add").invoke(pl); safe("updateState", function () { if (hasM(m.class, "UpdateState")) call(m, "UpdateState", []); }); return; }
    if (hasM(m.class, "ReportTag")) { var me = localP(); call(m, "ReportTag", findM(m.class, "ReportTag").parameterCount === 2 ? [pl, me] : [pl]); return; }
    throw new Error("this copy's manager has no way to add a tagged player");
}
function untag(pl) {
    if (!isMaster()) throw new Error("untag needs master (Room > Become Master first)");
    var m = mgr(); if (!m) throw new Error("no game manager");
    var l = infList();
    if (!alive(l)) throw new Error("no infected list in this mode");
    var a = actor(pl), n = l.method("get_Count").invoke();
    for (var i = n - 1; i >= 0; i--) if (actor(l.method("get_Item").invoke(i)) === a) l.method("RemoveAt").invoke(i);
}
function untagAll() {
    if (!isMaster()) throw new Error("untag all needs master");
    var l = infList(); if (!alive(l)) throw new Error("no infected list in this mode");
    l.method("Clear").invoke();
}
function tagSelf() {
    // the master uses the RPC sender as the tagger, so only the master can tag themselves
    if (!isMaster()) throw new Error("tag self needs master (Room > Become Master first)");
    masterTag(localP());
}
// non-master: send the game's own report RPC to the master. the master checks distance against your rig, so
// the stepper parks your rig on the target for a few frames first
function reportTag(pl) {
    var m = mgr(); if (!m) throw new Error("no game manager");
    if (C.GameMode && hasM(C.GameMode, "ReportTag") && C.NetSys) {
        try {
            var ns = staticInstance(C.NetSys);
            var np = call(ns, "GetPlayer", [actor(pl)]);
            if (alive(np)) { scall(C.GameMode, "ReportTag", [np]); return; }
        } catch (e) {}
    }
    var names = ["ReportTagRPC", "ReportTag"];
    for (var i = 0; i < names.length; i++) {
        var mm = findM(m.class, names[i]);
        if (!mm) continue;
        if (names[i] === "ReportTag" && mm.parameterCount !== 2) continue;
        rpc(mgrView(), names[i], RT.MasterClient, names[i] === "ReportTag" ? [pl, localP()] : [pl]);
        return;
    }
    throw new Error("no tag report RPC in this copy");
}
function tagNow(pl) { if (isMaster()) masterTag(pl); else reportTag(pl); }

// rig parking: the trick every gun uses, freeze your rig on the target so the master sees you next to them
var park = { on: false, rigs: [] };
function parkAt(p3) {
    var rigs = modRigs();
    rigs.forEach(function (r) { safe("park", function () { r.method("set_enabled").invoke(false); setPos(r, p3); }); });
    park.on = true; park.rigs = rigs;
}
function unpark() { if (!park.on) return; park.rigs.forEach(function (r) { safe("unpark", function () { r.method("set_enabled").invoke(true); }); }); park.on = false; park.rigs = []; }

// tag gun, the way the real Gorilla Tag plugin does it: one ride to the target that lasts until the tag counted, or 2 s after you let go.
// the master only counts a tag while it sees you next to them and your moved rig takes a moment to arrive, so the report waits 250 ms
var tj = null, tjWarn = 0, tjSeen = { at: 0, by: {} };
function canTag() {
    var m = mgr();
    return !!m && (isMaster() || isTagged(localP()) || alive(fieldOf(m, ["currentHunted"])) || !!fieldOf(m, ["playerLives"]));
}
// actor number -> already tagged, looked up 4 times a second
function taggedNow() {
    var now = Date.now();
    if (now - tjSeen.at > 250) { tjSeen = { at: now, by: {} }; if (canTag()) others().forEach(function (pl) { if (isTagged(pl)) tjSeen.by[actor(pl)] = true; }); }
    return tjSeen.by;
}
function tagGunEnd() { if (!tj) return; tj = null; if (!tq.list.length) unpark(); }
// lock = the player the gun is locked on, or null
function tagGunStep(now, lock) {
    if (!p.tagGun || tq.list.length) { tagGunEnd(); return; }
    if (lock && !isTagged(lock)) {
        if (canTag()) {
            var a = actor(lock);
            if (!tj || tj.a !== a) tj = { a: a, at: now + (isMaster() ? 0 : 250), until: 0, sent: 0 };
            tj.until = now + 2000;
        } else if (now - tjWarn > 2500) { tjWarn = now; notify("you need to be tagged first (or be master)", 3, "warning", "Tag Gun"); }
    }
    if (!tj) return;
    var rig = rigsNow().byActor[tj.a], pl = alive(rig) ? playerOfRig(rig) : null, done = !!pl && isTagged(pl);
    if (!pl || done || now > tj.until) {
        if (tj.sent) log("tag gun: " + (done ? "tagged after " : pl ? "the master never counted it, " : "they left after ") + tj.sent + " tries");
        tagGunEnd();
        return;
    }
    if (!isMaster()) parkAt(rigBody(rig));
    if (now < tj.at) return;
    tj.sent++;
    if (gunDo("Tag Gun", function () { tagNow(pl); })) { tj.at = now + 200; GUN.fired(); } else tj.at = now + 2500;
}

// tag queue: one target at a time, park ~4 frames, report, next
var tq = { list: [], i: 0, frames: 0 };
function tagStart(list) { tq.list = list; tq.i = 0; tq.frames = 0; }
function tagAllStart(quiet) {
    var list = others().filter(function (pl) { return !isTagged(pl); });
    if (!list.length) { if (!quiet) notify("everyone is already tagged", 3, "info", "GT Copy"); return; }
    if (isMaster()) { list.forEach(function (pl) { safe("masterTag", function () { masterTag(pl); }); }); return; }
    if (!others().some(isTagged) && !isTagged(localP())) { if (!quiet) notify("you need to be tagged first (or be master)", 4, "warning", "GT Copy"); return; }
    tagStart(list);
}
function tagQueueStep() {
    if (tq.i >= tq.list.length) { if (tq.list.length) { tq.list = []; unpark(); } return; }
    var pl = tq.list[tq.i], r = rigOf(pl);
    if (!r) { tq.i++; tq.frames = 0; return; }
    parkAt(rigBody(r));
    if (++tq.frames < 4) return;
    safe("tag", function () { reportTag(pl); });
    tq.i++; tq.frames = 0;
}

// ------------------------------------------------------------------------------------------
// vibrate / slow / mat / color / sounds
// ------------------------------------------------------------------------------------------
// args the RPC wants besides PhotonMessageInfo
function rpcArgs(klass, name, fill) {
    var m = findM(klass, name);
    if (!m) return null;
    var out = [];
    m.parameters.forEach(function (ps) { if (ps.type.name.indexOf("PhotonMessageInfo") < 0 && ps.type.name.indexOf("RpcInfo") < 0) out.push(fill(ps.type.name, out.length)); });
    return out;
}
function statusRpc(pl, names) {
    var fill = function (t) { return t.indexOf("Single") >= 0 ? { f: 2 } : (t.indexOf("Int32") >= 0 ? { i: 0 } : { b: true }); };
    for (var i = 0; i < names.length; i++) {
        // newer old builds: the RPC is on VRRig and the master sends it through the target's own rig
        if (C.VRRig && hasM(C.VRRig, names[i])) {
            var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
            rpc(viewOf(r), names[i], pl, rpcArgs(C.VRRig, names[i], fill));
            return;
        }
        var m = mgr();
        if (m && hasM(m.class, names[i])) { rpc(mgrView(), names[i], pl, rpcArgs(m.class, names[i], fill)); return; }
    }
    throw new Error(names[0] + " RPC isn't in this copy");
}
function vibrate(pl) { statusRpc(pl, ["SetTaggedTime", "SetJoinTaggedTime"]); }
function slow(pl) { statusRpc(pl, ["SetSlowedTime"]); }

function matCount() { return opt(function () { return G.offRig.field("materialsToChangeTo").value.length; }, 0); }
// most copies kept VRRig.ChangeMaterial but not as an RPC, so sending it does nothing: only trust Photon's own RPC list
function matRpc() {
    if (G.matRpc === undefined) G.matRpc = hasM(C.VRRig, "ChangeMaterial") && opt(function () {
        var l = pn("get_PhotonServerSettings").field("RpcList").value, n = l.method("get_Count").invoke();
        for (var i = 0; i < n; i++) if (str(l.method("get_Item").invoke(i)) === "ChangeMaterial") return true;
        return false;
    }, false);
    return G.matRpc;
}
var matOv = {}, matAt = 0; // "me" or actor number -> { i: material, until: ms }
// pl null = you. always shows on your screen; others see it through the RPC, or as tagged / normal colours when you're master
function setMat(pl, i, spam) {
    var n = matCount(), k = pl ? actor(pl) : "me";
    if (i >= n) throw new Error(n ? "this copy only has materials 0 to " + (n - 1) : "this copy has no material list");
    if (i || spam) matOv[k] = { i: i, until: spam ? Date.now() + 2 * Math.max(100, p.spamMs) + 500 : Infinity };
    else if (matOv[k]) matOv[k].until = 0;
    if (!inRoom()) return;
    if (matRpc()) rpc(pl ? viewOf(rigOf(pl)) : myView(), "ChangeMaterial", RT.All, [{ i: i }]);
    else if (isMaster() && !isTagMode() && alive(infList())) {
        var t = pl || localP();
        if (spam ? isTagged(t) : !i) untag(t); else masterTag(t);
    } else if (!G.matWarned) { G.matWarned = true; notify("only you see this material. as master in infection, others see tagged / normal colours", 6, "warning", "GT Copy"); }
}
// the game repaints rigs when their tag state changes, so keep the picked material on until it's cleared
function matStep(now, off) {
    if (!off && now - matAt < 100) return; matAt = now;
    Object.keys(matOv).forEach(function (k) {
        if (p.chams && k !== "me" && !off) return; // chams own the skin, carry on when they're off
        var o = matOv[k], done = off || now > o.until;
        (k === "me" ? modRigs() : [rigsNow().byActor[k]]).forEach(function (r) {
            if (alive(r)) safe("mat paint", function () {
                var skin = fieldOf(r, ["mainSkin"]), m = r.field("materialsToChangeTo").value.get(done ? r.field("setMatIndex").value : o.i);
                if (!alive(skin) || !alive(m)) return;
                var cur = skin.method("get_sharedMaterial").invoke();
                if (!alive(cur) || !cur.handle.equals(m.handle)) skin.method("set_sharedMaterial").invoke(m);
            });
        });
        if (done) delete matOv[k];
    });
}
function tapSound(idx) {
    if (C.VRRig && hasM(C.VRRig, "PlayHandTap") && myNetRig()) {
        var a = rpcArgs(C.VRRig, "PlayHandTap", function (t, n) { return n === 0 ? { i: idx } : (t.indexOf("Boolean") >= 0 ? { b: Math.random() < 0.5 } : { f: 999 }); });
        rpc(myView(), "PlayHandTap", RT.All, a);
        return;
    }
    if (hasM(G.offRig.class, "PlayHandTapLocal")) call(G.offRig, "PlayHandTapLocal", [idx, false, 1.0]);
}
function tagSound(idx) {
    if (!isMaster()) throw new Error("tag sounds need master");
    everyone(function (pl) { var r = rigOf(pl); if (r && hasM(r.class, "PlayTagSound")) rpc(viewOf(r), "PlayTagSound", RT.All, rpcArgs(r.class, "PlayTagSound", function (t, n) { return n === 0 ? { i: idx } : { f: 0.25 }; })); });
}

// ------------------------------------------------------------------------------------------
// projectiles: the game's own pool + the slingshot launch RPC on GorillaGameManager
// ------------------------------------------------------------------------------------------
var proj = { list: null, trails: null, at: 0, count: 0, last: 0, rain: 0 };
function projLoad() {
    if (proj.list && proj.list.length) return proj.list;
    if (Date.now() - proj.at < 3000) return proj.list || [];
    proj.at = Date.now();
    var OP = tryClass(["ObjectPools"]);
    var inst = staticInstance(OP);
    if (!inst) { proj.list = []; return proj.list; }
    // the pool's own hash -> pool dictionary (found by type: obfuscated copies rename it), so we never have
    // to call the hash function (PoolUtils is renamed / hidden among decoys in some copies)
    var dict = null;
    OP.fields.forEach(function (fd) { if (!dict && !fd.isStatic && fd.type.name.indexOf("Dictionary") >= 0 && fd.type.name.indexOf("SinglePool") >= 0) dict = inst.field(fd.name).value; });
    if (!alive(dict)) { proj.list = []; return proj.list; }
    var ents = fieldOf(dict, ["_entries", "entries"]), list = [], trails = [];
    for (var i = 0; ents && i < ents.length; i++) {
        var e = ents.get(i);
        if (Number(e.field("hashCode").value) < 0) continue;
        var go = opt(function () { return e.field("value").value.field("objectToPool").value; }, null);
        if (!alive(go)) continue;
        var name = str(go.method("get_name").invoke()), hash = Number(e.field("key").value);
        if (/trail/i.test(name)) trails.push({ name: name, hash: hash });
        else if (/projectile|ball|bomb|rock|egg|pie/i.test(name) && !/impact|fx|pop/i.test(name)) list.push({ name: name, hash: hash });
    }
    proj.list = list; proj.trails = trails;
    log("projectiles: " + list.length + " in the pool, " + trails.length + " trails");
    return list;
}
function projPick() {
    var l = projLoad(); if (!l.length) throw new Error("no projectile pool in this copy");
    if (proj.force) return proj.force;
    return p.projRainbow ? l[Math.floor(Math.random() * l.length)] : l[Math.min(p.projIdx, l.length - 1)];
}
function launchProj(from, velv, quiet) {
    var a = projArgs(from, velv);
    rpc(mgrView(), "LaunchSlingshotProjectile", RT.All, a.args);
    proj.sent = (proj.sent || 0) + 1; proj.lastName = a.name; proj.lastAt = Date.now();
    if (p.projFeedback && !quiet) shotFeedback();
}
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
// one spam shot (origin, aim dir, speed) -> a set of velocity vectors in the chosen pattern
function projPatternVels(dir, speed) {
    var pat = p.projPattern || "Single", n = Math.max(1, Math.min(30, p.projCount || 1));
    var d = norm3(dir); if (len3(d) < 1e-4) d = [0, 0, 1];
    if (pat === "Single" || (n <= 1 && pat !== "Ring" && pat !== "Sphere")) return [mul3(d, speed)];
    var up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    var right = norm3(cross3(d, up)), upv = norm3(cross3(right, d));
    var t = Math.tan((p.projSpread || 20) * Math.PI / 180), out = [], i, a;
    if (pat === "Ring") {
        for (i = 0; i < n; i++) { a = 2 * Math.PI * i / n; out.push(mul3(norm3(add3(d, add3(mul3(right, Math.cos(a) * t), mul3(upv, Math.sin(a) * t)))), speed)); }
    } else if (pat === "Spread") {
        for (i = 0; i < n; i++) { a = n === 1 ? 0 : (i / (n - 1) - 0.5) * 2 * t; out.push(mul3(norm3(add3(d, mul3(right, a))), speed)); }
    } else if (pat === "Sphere") {
        var ga = Math.PI * (3 - Math.sqrt(5));
        for (i = 0; i < n; i++) { var y = 1 - (i + 0.5) / n * 2, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i; out.push(mul3([Math.cos(th) * rr, y, Math.sin(th) * rr], speed)); }
    } else { // Burst: Count straight ahead, tiny fan so they don't perfectly overlap
        for (i = 0; i < n; i++) { var j = (i - (n - 1) / 2) * 0.03; out.push(mul3(norm3(add3(d, add3(mul3(right, j), mul3(upv, j * 0.5)))), speed)); }
    }
    return out;
}
function launchProjPattern(origin, dir, speed) {
    var vels = projPatternVels(dir, speed);
    for (var i = 0; i < vels.length; i++) launchProj(origin, vels[i], true);
    if (p.projFeedback) shotFeedback();
}
// LaunchSlingshotProjectile arguments for a shot (also sent by the bots, from their own clients)
function projArgs(from, velv) {
    var m = mgr(); if (!m || !hasM(m.class, "LaunchSlingshotProjectile")) throw new Error("this copy has no LaunchSlingshotProjectile RPC");
    var pr = projPick(), tr0 = 0;
    if (proj.trails && proj.trails.length) {
        // the trail that belongs to this projectile if there is one ("Ice..._Projectile" -> "Ice..._Trail")
        var base = pr.name.replace(/_?projectile.*$/i, "").toLowerCase(), hit = null;
        proj.trails.forEach(function (t) { if (!hit && base && t.name.toLowerCase().indexOf(base) === 0) hit = t; });
        tr0 = (hit || proj.trails[0]).hash;
    }
    proj.count++;
    var args = rpcArgs(m.class, "LaunchSlingshotProjectile", function (t, n) {
        if (n === 0) return { v3: from };
        if (n === 1) return { v3: velv };
        if (n === 2) return { i: pr.hash };
        if (n === 3) return { i: tr0 };
        if (t.indexOf("Boolean") >= 0) return { b: false };
        if (t.indexOf("Single") >= 0) return { f: 1 };
        return { i: proj.count };
    });
    return { args: args, name: pr.name };
}
function shotFeedback() {
    if (hasM(G.tagger.class, "StartVibration")) safe("shot buzz", function () { call(G.tagger, "StartVibration", [false, 0.4, 0.05]); });
    var now = Date.now();
    if (now - (proj.toldAt || 0) > 1000) {
        notify((proj.sent - (proj.toldN || 0)) + "x " + proj.lastName + " sent (" + proj.sent + " total)", 1, "success", "Projectile");
        proj.toldAt = now; proj.toldN = proj.sent;
    }
}
function projStep(now) {
    var ms = Math.max(50, p.projDelay);
    if (p.projSpam && input.grip(1) && !playerGunOn() && !p.grabGun && !p.grapple && now - proj.last > ms) {
        proj.last = now;
        safe("projectile spam", function () { var d = fwd(G.rightHand); launchProjPattern(add3(pos3(G.rightHand), mul3(d, 0.2)), d, p.projSpeed); });
    }
    if (p.snowRain && now - (proj.snow || 0) > ms) {
        proj.snow = now;
        safe("snowball rain", function () {
            var sb = projLoad().filter(function (e) { return /snow/i.test(e.name); })[0];
            if (!sb) { p.snowRain = false; notify("this copy's projectile pool has no snowball", 3, "warning", "Snowball Rain"); return; }
            var a = Math.random() * 2 * Math.PI, r = Math.random() * 4;
            proj.force = sb;
            try { launchProj(add3(pos3(G.head), [Math.cos(a) * r, 3, Math.sin(a) * r]), [0, -8, 0], true); } finally { proj.force = null; }
        });
    }
    // rain: other players' games only accept a shot that starts near the shooter's rig, so park your rig above
    // each target for a few frames (long enough to be sent), fire straight down from there, then move on
    if (p.projRain && !tq.list.length) {
        if (!proj.rq || !proj.rq.length) { if (now - proj.rain > ms) { proj.rain = now; proj.rq = rigsNow().list.map(function (e) { return e.rig; }); proj.rf = 0; } }
        if (proj.rq && proj.rq.length) {
            var r = proj.rq[0], above = null;
            safe("projectile rain", function () { above = add3(rigBody(r), [0, 2.5, 0]); });
            if (!above) { proj.rq.shift(); proj.rf = 0; }
            else {
                parkAt(above);
                if (++proj.rf >= 4) { safe("projectile rain", function () { launchProj(add3(above, [0, -0.4, 0]), [0, -12, 0]); }); proj.rq.shift(); proj.rf = 0; }
                if (!proj.rq.length) unpark();
            }
        }
    } else if (proj.rq && proj.rq.length) { proj.rq = []; unpark(); }
}

// ------------------------------------------------------------------------------------------
// hunt
// ------------------------------------------------------------------------------------------
// what a player is in hunt / paintbrawl: { txt, col }, or null in the other modes (plain it / not it)
function modeRole(pl) {
    var m = mgr(); if (!m) return null;
    if (hasM(m.class, "GetTargetOf")) {
        var a = actor(pl);
        return a === info.huntTA ? { txt: "TARGET", col: [1, 0.8, 0.2, 1] } : a === info.huntHA ? { txt: "HUNTER", col: [1, 0.2, 0.2, 1] } : { txt: "", col: [0.3, 1, 0.4, 1] };
    }
    if (!hasM(m.class, "GetPlayerLives")) return null;
    var n = opt(function () { return Number(call(m, "GetPlayerLives", [pl])); }, -1);
    if (n < 0) return null;
    return n === 0 ? { txt: "OUT", col: [0.5, 0.5, 0.5, 1] } : { txt: n + (n === 1 ? " LIFE" : " LIVES"), col: n === 1 ? [1, 0.6, 0.15, 1] : [0.3, 1, 0.4, 1] };
}
function huntTarget() {
    var m = mgr(); if (!m || !hasM(m.class, "GetTargetOf")) return null;
    var t = opt(function () { return call(m, "GetTargetOf", [localP()]); }, null);
    return alive(t) ? t : null;
}
function huntHunter() {
    var m = mgr(); if (!m || !hasM(m.class, "GetTargetOf")) return null;
    var me = actor(localP()), list = others();
    for (var i = 0; i < list.length; i++) { var t = opt(function () { return call(m, "GetTargetOf", [list[i]]); }, null); if (alive(t) && actor(t) === me) return list[i]; }
    return null;
}
function tagMyTarget() {
    var t = huntTarget(); if (!t) throw new Error("no hunt target (not in a hunt game?)");
    if (isMaster()) masterTag(t); else tagStart([t]);
}

// ------------------------------------------------------------------------------------------
// battle / paintbrawl: lives live in a Dictionary<actor, lives> the master serializes
// ------------------------------------------------------------------------------------------
function battleMgr() { var m = mgr(); if (!m || !fieldOf(m, ["playerLives"])) throw new Error("not in a paintbrawl / battle game"); return m; }
function battleLives(pl, n) {
    if (!isMaster()) throw new Error("setting lives needs master");
    var d = battleMgr().field("playerLives").value;
    d.method("set_Item").invoke(actor(pl), n);
}
function battleLivesAll(n) { battleMgr(); everyone(function (pl) { battleLives(pl, n); }); }
function battleHit(pl) {
    var m = battleMgr(), r = rigOf(pl);
    if (isMaster()) { battleLives(pl, Math.max(0, opt(function () { return Number(call(m, "GetPlayerLives", [pl])); }, 1) - 1)); return; }
    proj.count++;
    rpc(mgrView(), "ReportSlingshotHit", RT.MasterClient, [pl, { v3: r ? rigBody(r) : [0, 0, 0] }, { i: proj.count }]);
}
// the master's manager state is what every client feeds into MyMatIndex, so flipping it repaints rigs for everyone
var BATTLE_SKINS = [1 | 4, 2 | 4, 1 | 8, 2 | 8, 1 | 16, 2 | 16]; // BattleStatus: Red/Blue team + Normal / Hit / Stunned
var MODE_CYCLE = ["Infection", "Hunt", "Battle"];
var mspam = { mode: 0, skin: 0, i: 0 };
function modeSkinFlip(pl) {
    var m = mgr(); if (!m) return;
    var sd = fieldOf(m, ["playerStatusDict"]);
    if (alive(sd)) { sd.method("set_Item").invoke(actor(pl), BATTLE_SKINS[Math.floor(Math.random() * BATTLE_SKINS.length)]); return; }
    var hunted = fieldOf(m, ["currentHunted"]);
    if (alive(hunted)) {
        if (!listHas(hunted, pl)) { hunted.method("Add").invoke(pl); return; }
        var a = actor(pl); for (var i = hunted.method("get_Count").invoke() - 1; i >= 0; i--) if (actor(hunted.method("get_Item").invoke(i)) === a) hunted.method("RemoveAt").invoke(i);
        return;
    }
    if (isTagged(pl)) untag(pl); else masterTag(pl);
}
function modeSpamStep(now) {
    if (!inRoom() || !isMaster()) return;
    if (p.modeSpam && !modeSw.busy && now - mspam.mode > Math.max(1500, p.modeSpamMs)) {
        mspam.mode = now;
        var cur = curModeSel(), k = MODE_CYCLE.indexOf(cur);
        safe("mode spam", function () { switchMode(MODE_CYCLE[(k + 1) % MODE_CYCLE.length]); });
    }
    if (p.projTeam !== "Off" && !modeSw.busy && now - (mspam.team || 0) > 300) {
        mspam.team = now; mspam.flip = !mspam.flip;
        var bm = mgr(), sdm = bm ? fieldOf(bm, ["playerStatusDict"]) : null;
        if (alive(sdm)) safe("proj team", function () {
            var blue = p.projTeam === "Blue" || (p.projTeam === "Flash" && mspam.flip);
            sdm.method("set_Item").invoke(actor(localP()), (blue ? 2 : 1) | 4);
            if (hasM(bm.class, "CopyBattleDictToArray")) call(bm, "CopyBattleDictToArray", []);
        });
    }
    if (p.modeMatSpam && !modeSw.busy && now - mspam.skin > Math.max(100, p.spamMs)) {
        mspam.skin = now;
        others().concat([localP()]).forEach(function (pl) { safe("mode skin", function () { modeSkinFlip(pl); }); });
        var m = mgr(); if (m && hasM(m.class, "CopyBattleDictToArray")) safe("battle arr", function () { call(m, "CopyBattleDictToArray", []); });
    }
}
var bt = { hit: 0, lives: 0, target: 0 };
function modesStep(now) {
    modeSpamStep(now);
    var ms = Math.max(100, p.spamMs);
    if (p.infLives && isMaster() && now - bt.lives > 500) { bt.lives = now; safe("infinite lives", function () { battleLives(localP(), 3); }); }
    if (p.hitSpam && now - bt.hit > ms) { bt.hit = now; safe("hit spam", function () { everyone(battleHit); }); }
    if (p.autoTarget && !tq.list.length && now - bt.target > 1000) { bt.target = now; safe("auto target", tagMyTarget); }
}

// ------------------------------------------------------------------------------------------
// PeakPriv ports: photon prefabs, rig mods, anti moderator, region, fps, movement+
// ------------------------------------------------------------------------------------------
var pf = { list: [], alive: [], last: 0 };
function prefabScan(full) {
    var names = {}, old = p.prefabPick, lost = 0;
    safe("prefab pool", function () {
        var pool = pn("get_PrefabPool");
        var cache = fieldOf(pool, ["ResourceCache"]);
        var ents = fieldOf(cache, ["_entries", "entries"]);
        for (var i = 0; ents && i < ents.length; i++) { var e = ents.get(i); if (Number(e.field("hashCode").value) >= 0) names[str(e.field("key").value)] = 1; }
    });
    // loaded prefabs only know their name, and one in a Resources subfolder needs its folder in front: try the folders seen so far
    safe("loaded prefabs", function () {
        var R = core().class("UnityEngine.Resources"), GO = C.GameObject.type.object, dirs = { "": 1, "GorillaPrefabs/": 1, "Prefabs/": 1, "PhotonPrefabs/": 1 };
        var load = R.methods.filter(function (m) { return m.name === "Load" && m.parameterCount === 2; })[0];
        Object.keys(names).forEach(function (n) { dirs[n.slice(0, n.lastIndexOf("/") + 1)] = 1; });
        if (full) R.methods.filter(function (m) { return m.name === "LoadAll" && m.parameterCount === 2; })[0].invoke(Il2Cpp.string(""), GO);
        var arr = R.method("FindObjectsOfTypeAll", 1).invoke(C.PView.type.object), seen = {};
        for (var i = 0; i < arr.length; i++) {
            var go = arr.get(i).method("get_gameObject").invoke(), raw = str(go.method("get_name").invoke()), n = raw.replace(/\(Clone\)$/, "").trim();
            if (!n || seen[raw] || Object.keys(names).some(function (k) { return k === n || k.slice(-n.length - 1) === "/" + n; })) continue;
            seen[raw] = 1;
            var dir = Object.keys(dirs).filter(function (d) { return alive(load.invoke(Il2Cpp.string(d + n), GO)); })[0];
            if (dir !== undefined) names[dir + n] = 1; else if (raw !== n) names[n] = 1; else lost++;   // a clone came out of the game's own pool
        }
    });
    pf.list = Object.keys(names).sort();
    PREFABS.length = 0; PREFABS.push.apply(PREFABS, pf.list.length ? pf.list : [NO_PREFABS]);
    p.prefabPick = PREFABS.indexOf(old) < 0 ? PREFABS[0] : old;
    pf.list.forEach(function (n) { console.log("[prefab] " + n); });
    if (lost) log(lost + " networked objects can't be spawned by name (part of the map, or in a folder i don't know)");
    notify(pf.list.length + " prefabs found, pick one under Prefab", 4, "info", "Prefabs");
}
function prefabName() { var t = String(p.prefabName || "").trim(); if (t) return t; if (!pf.list.length) throw new Error("scan or type a prefab name first"); return p.prefabPick; }
// PhotonNetwork.Instantiate(string, Vector3, Quaternion, byte, object[]) picked by its parameter types: the old
// "first Instantiate with 5 params" lookup hit another overload on Starseed ("incorrect parameter types")
function pnSpawnM(room) {
    var key = room ? "roomM" : "instM";
    if (pf[key] !== undefined) return pf[key];
    var want = room ? "InstantiateRoomObject" : "Instantiate", hit = null;
    for (var k = C.PN; k && !hit; k = k.parent) k.methods.forEach(function (m) {
        if (hit || m.name !== want || !m.isStatic || m.parameterCount < 3) return;
        var ps = m.parameters;
        if (ps[0].type.name === "System.String" && /Vector3$/.test(ps[1].type.name) && /Quaternion$/.test(ps[2].type.name)) hit = m;
    });
    return (pf[key] = hit);
}
function pnSpawn(name, at, rot, room) {
    var m = pnSpawnM(room);
    if (!m) { if (room) return pnSpawn(name, at, rot, false); throw new Error("PhotonNetwork.Instantiate not found"); }
    var args = [Il2Cpp.string(name), at, rot || [0, 0, 0, 1]];
    for (var i = 3; i < m.parameterCount; i++) args.push(m.parameters[i].type.name === "System.Byte" ? 0 : NULL);
    var go;
    try { go = m.invoke.apply(m, args); }
    catch (e) { throw new Error(e + " [" + m.name + "(" + m.parameters.map(function (q) { return q.type.name; }).join(", ") + ")]"); }
    if (!alive(go)) throw new Error("Instantiate(" + name + ") returned nothing");
    return go;
}
function prefabSpawn(at) {
    var go = pnSpawn(prefabName(), at, null, false);
    if (alive(go)) pf.alive.push(go);
    while (pf.alive.length > p.prefabCap) { var old = pf.alive.shift(); safe("prefab destroy", function () { pnDestroyGO().invoke(old); }); }
}
function pnDestroyGO() {
    if (pf.destroyM) return pf.destroyM;
    C.PN.methods.forEach(function (m) { if (!pf.destroyM && m.name === "Destroy" && m.parameterCount === 1 && m.parameters[0].type.name === "UnityEngine.GameObject") pf.destroyM = m; });
    if (!pf.destroyM) throw new Error("PhotonNetwork.Destroy(GameObject) not found");
    return pf.destroyM;
}
function prefabClear() { while (pf.alive.length) { var o = pf.alive.shift(); safe("prefab destroy", function () { pnDestroyGO().invoke(o); }); } }

// ---- prefab pool helpers (the bots spawn the networked rig prefab found here)
var cl = { prefab: null, getComp: null };
function goComp(go, klass) {
    if (!cl.getComp) C.GameObject.methods.forEach(function (m) { if (!cl.getComp && m.name === "GetComponent" && m.parameterCount === 1 && m.parameters[0].type.name === "System.Type") cl.getComp = m; });
    var c = cl.getComp.bind(go).invoke(klass.type.object);
    return alive(c) ? new Il2Cpp.Object(c.handle) : null;
}
function poolEntries() {
    var pool = pn("get_PrefabPool"), cache = fieldOf(pool, ["ResourceCache"]), ents = fieldOf(cache, ["_entries", "entries"]), out = [];
    for (var i = 0; ents && i < ents.length; i++) { var e = ents.get(i); if (Number(e.field("hashCode").value) >= 0) out.push({ key: str(e.field("key").value), go: e.field("value").value }); }
    return out;
}
function rigPrefabName() {
    if (cl.prefab) return cl.prefab;
    var es = opt(poolEntries, []), byRig = null, byName = null;
    es.forEach(function (e) {
        if (!byRig && alive(e.go) && opt(function () { return !!goComp(e.go, C.VRRig); }, false)) byRig = e.key;
        if (!byName && /player ?networked/i.test(e.key)) byName = e.key;
    });
    var name = byRig || byName;
    if (!name) {
        var net = myNetRig();
        var n = net ? str(net.method("get_gameObject").invoke().method("get_name").invoke()).replace(/\(Clone\)$/, "").trim() : "";
        if (!n) throw new Error("couldn't find the networked rig prefab (scan prefabs in a room and send me the log)");
        name = "GorillaPrefabs/" + n;
    }
    log("rig prefab is '" + name + "' (" + (byRig ? "has a VRRig" : byName ? "by name" : "guessed from your rig") + ", " + es.length + " cached prefabs)");
    return (cl.prefab = name);
}
function lookAt(f) { return X4(core().class("UnityEngine.Quaternion").method("LookRotation", 1).invoke(f)); }
function X4(q) { return [q.field("x").value, q.field("y").value, q.field("z").value, q.field("w").value]; }
var MAPS = ["head", "leftHand", "rightHand"];


var rg = { headWas: null, handsWas: null, strobe: 0, strobeOn: false, tr: {}, cp: null, prevA: false, prevX: false, prevY: false, modAt: 0, fps: "Off" };
function headOffs() { return modRigs().map(function (r) { return r.field("head").value.field("trackingRotationOffset").value; }); }
function setV(v, x, y, z) { v.field("x").value = x; v.field("y").value = y; v.field("z").value = z; }
function rigModStep(now) {
    var hs = p.headMod !== "Off" || rg.headWas ? opt(headOffs, []) : [];
    if (hs.length) {
        if (p.headMod !== "Off") {
            if (!rg.headWas) rg.headWas = hs.map(function (h) { return X(h); });
            var t = (now / 1000) * 360, rx = Math.random() * 360, ry = Math.random() * 360, rz = Math.random() * 360;
            hs.forEach(function (h) {
                switch (p.headMod) {
                    case "Spin X": setV(h, t % 360, 0, 0); break;
                    case "Spin Y": setV(h, 0, t % 360, 0); break;
                    case "Spin Z": setV(h, 0, 0, t % 360); break;
                    case "Upside Down": setV(h, 0, 0, 180); break;
                    case "Backwards": setV(h, 0, 180, 0); break;
                    case "Sideways": setV(h, 0, 90, 0); break;
                    case "Broken Neck": setV(h, 0, 0, 90); break;
                    case "Spaz": setV(h, rx, ry, rz); break;
                }
            });
        } else if (rg.headWas) { hs.forEach(function (h, i) { var w = rg.headWas[i] || rg.headWas[0]; setV(h, w[0], w[1], w[2]); }); rg.headWas = null; }
    }
    var hands = ["leftHand", "rightHand"];
    var hrs = p.noHands || rg.handsWas ? modRigs() : [];
    if (p.noHands) {
        if (!rg.handsWas) rg.handsWas = hrs.map(function (r) { return hands.map(function (n) { return X(r.field(n).value.field("trackingPositionOffset").value); }); });
        hrs.forEach(function (r) { hands.forEach(function (n) { r.field(n).value.field("trackingPositionOffset").value.field("y").value = 999; }); });
    } else if (rg.handsWas) {
        hrs.forEach(function (r, ri) { var ws = rg.handsWas[ri] || rg.handsWas[0]; hands.forEach(function (n, i) { setV(r.field(n).value.field("trackingPositionOffset").value, ws[i][0], ws[i][1], ws[i][2]); }); });
        rg.handsWas = null;
    }
    if (p.strobe && now - rg.strobe > Math.max(200, p.spamMs)) { rg.strobe = now; rg.strobeOn = !rg.strobeOn; var c = rg.strobeOn ? MAX_COL : NaN; safe("strobe", function () { setColor(c, c, c); }); }
}
function belowStep() {
    if (p.below && !park.on && !mv.ghost && !mv.invis) {
        var rs = modRigs();
        if (!rg.below) { rs.forEach(function (r) { r.method("set_enabled").invoke(false); }); rg.below = true; }
        var me = pos3(G.player); rs.forEach(function (r) { setPos(r, [me[0], me[1] - 6, me[2]]); });
    } else if (rg.below && !p.below) { modRigs().forEach(function (r) { r.method("set_enabled").invoke(true); }); rg.below = false; }
}
function tracerStep() {
    var seen = {};
    if (p.tracers) {
        var from = pos3(G.rightHand);
        rigsNow().list.forEach(function (e) {
            var k = e.rig.handle.toString(); seen[k] = 1;
            var o = rg.tr[k];
            if (!o || !alive(o.go)) {
                var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_tracer"));
                var lr = keep(go.method("AddComponent", 1).invoke(tryClass(["UnityEngine.LineRenderer"], [core()]).type.object));
                lr.method("set_startWidth").invoke(0.006); lr.method("set_endWidth").invoke(0.006);
                o = rg.tr[k] = { go: go, lr: lr, tagged: null };
            }
            var tg = false;
            for (var q = 0; q < info.players.length; q++) if (info.players[q].a === e.actor) { tg = info.players[q].tagged; break; }
            if (o.tagged !== tg) { o.lr.method("set_material").invoke(gunMat(tg ? [1, 0.25, 0.25, 1] : [0.4, 0.8, 1, 1])); o.tagged = tg; }
            o.lr.method("SetPosition").invoke(0, from); o.lr.method("SetPosition").invoke(1, rigBody(e.rig));
        });
    }
    for (var k in rg.tr) if (!seen[k]) { try { C.UObject.method("Destroy", 1).invoke(rg.tr[k].go); } catch (e) {} delete rg.tr[k]; }
}
function photonDisconnect() {
    markIntent();
    if (findM(C.PN, "Disconnect", 0)) pn("Disconnect", []);
    notify("disconnected from Photon", 3, "info", "Room");
}
function endInfection() {
    if (!isMaster()) throw new Error("needs master");
    var m = mgr(); if (!m) throw new Error("no game manager");
    if (hasM(m.class, "ClearInfectionState")) { call(m, "ClearInfectionState", []); return; }
    if (hasM(m.class, "EndInfectionGame")) { call(m, "EndInfectionGame", []); return; }
    untagAll();
}
function connectRegion() {
    var r = p.region;
    markIntent();
    if (inRoom()) safe("leave", leaveRoom);
    safe("disc", function () { pn("Disconnect", []); });
    setTimeout(function () { mainThread(function () { safe("region", function () { pn("ConnectToRegion", [Il2Cpp.string(r)]); notify("connecting to " + r, 3, "info", "Room"); }); }); }, 1500);
}
function moveExtraStep(dt) {
    if (p.lowGrav) G.rb.method("AddForce", 2).invoke([0, 6.5, 0], 5);
    if (!p.dash && !p.ironMan && !p.checkpoint) { rg.prevA = rg.prevX = rg.prevY = true; return; }
    var a = !!input.primary(1), x = !!input.primary(0), y = !!input.secondary(0);
    if (p.dash && a && !rg.prevA && !p.ghost) G.rb.method("set_velocity").invoke(mul3(fwd(G.head), p.dashPow));
    if (p.ironMan) {
        if (input.grip(0)) G.rb.method("AddForce", 2).invoke(mul3(X(tr(G.leftHand).method("get_right").invoke()), 15 * dt * 60 * 0.2), 2);
        if (input.grip(1)) G.rb.method("AddForce", 2).invoke(mul3(X(tr(G.rightHand).method("get_right").invoke()), -15 * dt * 60 * 0.2), 2);
    }
    if (p.checkpoint) {
        if (y && !rg.prevY) { rg.cp = pos3(G.head); notify("checkpoint set", 2, "info", "GT Copy"); }
        if (x && !rg.prevX && rg.cp) teleportHeadTo(rg.cp);
    }
    rg.prevA = a; rg.prevX = x; rg.prevY = y;
}

// ------------------------------------------------------------------------------------------
// CosmeticX: unlock every wardrobe item (client side) + a huge try-on room
// ------------------------------------------------------------------------------------------
var CAT_LIST = { 1: "unlockedHats", 2: "unlockedBadges", 3: "unlockedFaces", 4: "unlockedHoldable", 5: "unlockedHoldable", 6: "unlockedHoldable" };
var cosx = { done: 0, trig: [], at: 0 };
function cosCtrl() { var c = staticInstance(tryClass(["GorillaNetworking.CosmeticsController", "CosmeticsController"])); if (!c) throw new Error("no CosmeticsController yet (load into the map first)"); return c; }
var CAT_NAMES = { None: 0, Hat: 1, Badge: 2, Face: 3, Holdable: 4, Gloves: 5, Slingshot: 6, Count: 7, Set: 8 };
// enum fields come back as wrapper objects (Number() gives NaN): read value__, else map the name
function enumInt(v) {
    if (typeof v === "number") return v;
    try { var x = Number(v.field("value__").value); if (!isNaN(x)) return x; } catch (e) {}
    var s = String(v), n = Number(s);
    if (!isNaN(n)) return n;
    var m = s.match(/[A-Za-z]+$/);
    return m && CAT_NAMES[m[0]] !== undefined ? CAT_NAMES[m[0]] : -1;
}
function listNames(lst) {
    var have = {}, n = lst.method("get_Count").invoke();
    for (var i = 0; i < n; i++) have[str(lst.method("get_Item").invoke(i).field("itemName").value)] = 1;
    return { have: have, n: n };
}
function cosUnlockAll(quiet) {
    var c = cosCtrl();
    var all = c.field("allCosmetics").value, unl = c.field("unlockedCosmetics").value;
    var have = listNames(unl).have, lists = {};
    Object.keys(CAT_LIST).forEach(function (k) { var ln = CAT_LIST[k]; if (!lists[ln]) lists[ln] = opt(function () { var L = c.field(ln).value; return { L: L, have: listNames(L).have }; }, null); });
    var unlockFn = findM(c.class, "UnlockItem");
    var allowed = str(fieldOf(c, ["concatStringCosmeticsAllowed"])), added = 0, cats = {};
    var n = all.method("get_Count").invoke();
    for (var j = 0; j < n; j++) {
        var it = all.method("get_Item").invoke(j);
        var name = str(it.field("itemName").value);
        // only the game's own wardrobe entries: no null items, no Set bundles (their parts are listed on their own)
        if (!name || name === "null" || opt(function () { return !!it.field("isNullItem").value; }, false)) continue;
        var cat = opt(function () { return enumInt(it.field("itemCategory").value); }, -1);
        if (cat === 8 || cat === 0 || cat === 7) continue;
        cats[cat] = (cats[cat] || 0) + 1;
        if (allowed.indexOf(name) < 0) allowed += name;
        var ln = CAT_LIST[cat], lo = ln ? lists[ln] : null;
        if (!have[name]) {
            // Starseed has the game's own UnlockItem(string): it fills the right lists itself
            var viaGame = false;
            if (unlockFn) viaGame = opt(function () { unlockFn.bind(c).invoke(Il2Cpp.string(name)); return true; }, false);
            if (!viaGame || !listNames(unl).have[name]) unl.method("Add").invoke(it);
            have[name] = 1; added++;
        }
        if (lo && !lo.have[name]) { safe("cos list", function () { lo.L.method("Add").invoke(it); }); lo.have[name] = 1; }
    }
    c.field("concatStringCosmeticsAllowed").value = Il2Cpp.string(allowed);
    modRigs().forEach(function (r) { safe("rig allowed", function () { r.field("concatStringOfCosmeticsAllowed").value = Il2Cpp.string(allowed); }); });
    ["UpdateWardrobeModelsAndButtons", "UpdateShoppingCart"].forEach(function (m) { if (hasM(c.class, m)) safe("cos refresh", function () { call(c, m, []); }); });
    cosx.done = listNames(unl).n;
    if (!quiet) {
        log("cosmetics by category: " + JSON.stringify(cats));
        notify(added + " new cosmetics unlocked, " + cosx.done + " total (your client; others see them only if the server allows)", 5, "success", "CosmeticX");
    }
    return added;
}
// the game re-reads your inventory from its server now and then (room joins, wardrobe), which wipes the unlocks
function keepUnlockedStep(now) {
    if (!p.keepUnlocked || now - (cosx.keepAt || 0) < 5000) return;
    cosx.keepAt = now;
    var c = opt(function () { return staticInstance(tryClass(["GorillaNetworking.CosmeticsController", "CosmeticsController"])); }, null);
    if (!c) return;
    var cnt = opt(function () { return c.field("unlockedCosmetics").value.method("get_Count").invoke(); }, -1);
    if (cnt >= 0 && cnt < cosx.done) { var a = cosUnlockAll(true); if (a) log("keep unlocked: re-added " + a); }
    else if (!cosx.done) cosUnlockAll(true);
}

// old copies ship a tiny Unity DSP buffer; a frame hitch drains it and the sound cuts up on Quest's fast-audio
// path. raise dspBufferSize via AudioSettings.Reset so hitches don't starve it. one apply; reverts when turned off
var AX = { at: 0, orig: 0, want: 0 };
function audioStep(now) {
    if (now - AX.at < 2000) return;
    AX.at = now;
    var AS = tryClass(["UnityEngine.AudioSettings"], [img("UnityEngine.AudioModule")]);
    if (!AS) return;
    var cfg = opt(function () { return AS.method("GetConfiguration").invoke(); }, null);
    if (!cfg) return;
    var dsp = opt(function () { return Number(cfg.field("dspBufferSize").value); }, 0);
    if (dsp <= 0) return;
    if (!AX.orig) AX.orig = dsp;   // the copy's own buffer, to restore when the fix is off
    var want = p.audioFix ? 1 << Math.round(Math.log2(Math.max(512, p.audioBuf | 0))) : AX.orig;   // the slider gives any number, mixers and spatializers want a power of two
    if (dsp === want || AX.want === want) return;   // one try per size: a refused one must not restart the sound every 2 s
    if (inRoom()) { if (!AX.told) { AX.told = true; log("audio: buffer is " + dsp + ", waiting until you're out of the room (a restart would cut voices)"); } return; }
    AX.want = want;
    safe("audio fix apply", function () {
        cfg.field("dspBufferSize").value = want;
        // a restart stops every sound: loops (ambience) have to be started again
        var K = tryClass(["UnityEngine.AudioSource"], [img("UnityEngine.AudioModule")]), arr = K && findAll(K), loops = [];
        for (var i = 0; arr && i < arr.length; i++) (function (s) {
            if (opt(function () { return icall("AudioSource::get_isPlaying", "bool", ["pointer"])(s.handle) && icall("AudioSource::get_loop", "bool", ["pointer"])(s.handle); }, 0)) loops.push(s);
        })(arr.get(i));
        // Reset is stripped from some copies (GTAG Archive), the engine call behind it isn't
        var ok = hasM(AS, "Reset") ? AS.method("Reset").invoke(cfg) : icall("AudioSettings::SetConfiguration_Injected", "bool", ["pointer"])(cfg.handle);
        loops.forEach(function (s) { opt(function () { s.method("Play", 0).invoke(); }); });
        log("audio: dspBufferSize " + dsp + " -> " + want + " at " + cfg.field("sampleRate").value + " Hz, " + loops.length + " loop(s) restarted" + (ok ? "" : " (refused)"));
    });
}
function tryOnStep(now) {
    if (p.bigTryOn) {
        cosx.trig = cosx.trig.filter(function (o) { return alive(o.t); });   // a map change replaces them
        if (!cosx.trig.length && now - cosx.at > 3000) {
            cosx.at = now;
            var K = tryClass(["CosmeticBoundaryTrigger"]);
            var arr = K ? opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(K.type.object); }, null) : null;
            for (var i = 0; arr && i < arr.length; i++) { var t = keep(tr(arr.get(i))); cosx.trig.push({ t: t, s: X(t.method("get_localScale").invoke()) }); }
            if (cosx.trig.length) log("try-on: " + cosx.trig.length + " boundary trigger(s)");
        }
        cosx.trig.forEach(function (o) { safe("tryon scale", function () { o.t.method("set_localScale").invoke(mul3(o.s, p.tryOnScale)); }); });
        modRigs().forEach(function (r) { safe("tryon flag", function () { r.field("inTryOnRoom").value = true; }); });
    } else if (cosx.trig.length) {
        cosx.trig.forEach(function (o) { safe("tryon restore", function () { o.t.method("set_localScale").invoke(o.s); }); });
        cosx.trig = [];
        modRigs().forEach(function (r) { safe("tryon flag", function () { r.field("inTryOnRoom").value = false; }); });
    }
}


// ------------------------------------------------------------------------------------------
// protection: hook PhotonNetwork.OnEvent and drop floods per sender before PUN runs them
// PUN codes: 200 RPC, 201 / 206 rig serialization, 202 instantiate, 204 destroy. >= 207 are PUN / Photon
// room bookkeeping (master, ownership, join, leave, properties) and are never touched
// ------------------------------------------------------------------------------------------
var pg = { graceUntil: 0, on: false, m: null, failed: false, win: 0, cnt: {}, floodSec: {}, blockUntil: {}, dropped: 0, by: {}, told: 0, toldAt: 0, me: -1, meAt: 0 };
function guardBucket(code) {
    if (code === 201 || code === 206) return "rig";
    if (code === 202 || code === 204) return "spawn";
    if (code === 200 || code < 200) return "rpc";
    return null;
}
// EventData.Code / sender are read raw (offsets resolved once) and the original is called natively: this runs for
// every incoming Photon event, and going through the bridge proxy per event was a big chunk of the lag
function guardOn() {
    if (pg.on || pg.failed) return;
    try {
        var m = findM(C.PN, "OnEvent", 1);
        if (!m) throw new Error("PhotonNetwork.OnEvent not found");
        var ED = m.parameters[0].type.class;
        var offCode = ED.field("Code").offset, offSender = ED.field("sender").offset;
        var st = m.isStatic, addr = m.virtualAddress;
        function check(ev) {
            if (ev.isNull()) return false;
            var code = ev.add(offCode).readU8(), sender = ev.add(offSender).readS32(), now = Date.now();
            if (!(sender > 0) || sender === pg.me || now < pg.graceUntil) return false;
            var b = guardBucket(code);
            if (!b) return false;
            var drop = false;
            if (now - pg.win >= 1000) {
                for (var k in pg.cnt) { var f = pg.cnt[k].flood; pg.floodSec[k] = f ? (pg.floodSec[k] || 0) + 1 : 0; if (p.autoBlock && pg.floodSec[k] >= 3 && !(pg.blockUntil[k] > now)) { pg.blockUntil[k] = now + 15000; pg.newBlock = k; } }
                pg.win = now; pg.cnt = {};
            }
            if (pg.blockUntil[sender] > now) drop = true;
            else {
                var c = pg.cnt[sender] || (pg.cnt[sender] = { rpc: 0, rig: 0, spawn: 0, flood: false });
                c[b]++;
                var lim = b === "rig" ? (p.rigGuard ? p.rigMax : 0) : b === "spawn" ? (p.spawnGuard ? 30 : 0) : (p.rpcGuard ? p.rpcMax : 0);
                if (lim && c[b] > lim) { drop = true; c.flood = true; }
            }
            if (drop) { pg.dropped++; pg.by[sender] = (pg.by[sender] || 0) + 1; }
            return drop;
        }
        // pass a plain function, never { onEnter }: the object form swaps the return address even without an onLeave, so
        // an exception in OnEvent (a modder's malformed event) can't unwind and the game aborts with "uncaught
        // Il2CppExceptionWrapper". a dropped event just gets its code set to 0 (PUN ignores it); PUN writes Code again
        // for every event it reads, so it never needs putting back
        pg.listener = Interceptor.attach(addr, function (args) {
            var ev = st ? args[0] : args[1];
            try { if (check(ev)) ev.add(offCode).writeU8(0); } catch (e) {}
        });
        pg.on = true; pg.addr = addr;
        log("protection: watching PhotonNetwork.OnEvent (code@" + offCode + " sender@" + offSender + ")");
    } catch (e) { pg.failed = true; log("protection unavailable: " + e); }
}
function guardOff() { if (pg.on) { try { if (pg.listener) pg.listener.detach(); Interceptor.flush(); } catch (e) {} pg.listener = null; pg.on = false; pg.addr = null; } }
// lag detector: counts every player's events per second from a listener on the Photon client's EventReceived (runs
// after PUN). raw reads only, nothing is dropped and no game code runs in it, so it needs no OnEvent hook (the flood
// guards' OnEvent hook aborts copies like PEPSI). it can't stop a flood, only name the lagger and get you out
var LD = { dlg: null, cli: null, err: "", win: 0, cnt: {}, sec: {}, top: {}, hit: null, toldAt: {}, leftAt: 0 };
function lagDetOn() {
    if (LD.dlg || LD.err) return;
    try {
        var cli = mainCli(), add = findM(cli.class, "add_EventReceived", 1);
        var ED = findM(C.PN, "OnEvent", 1).parameters[0].type.class;
        var offSender = ED.field("sender").offset;
        LD.off = offSender;
        // flood block up: it calls ldEv itself, so each event crosses into JS once instead of once per listener
        if (FB.dlg) { LD.via = true; LD.dlg = FB.dlg; LD.cli = FB.cli; log("lag detector: on (inside flood block)"); return; }
        LD.dlg = Il2Cpp.delegate(add.parameters[0].type.class, function (ev) { ldEv(ev.handle || ev); });
        add.bind(cli).invoke(LD.dlg); LD.cli = cli;
        log("lag detector: on (EventReceived listener, sender@" + offSender + ")");
    } catch (e) { LD.err = String(e); log("lag detector unavailable: " + e); lagDetOff(); }
}
function ldEv(h) {
            try {
                if (h.isNull()) return;
                var sender = h.add(LD.off).readS32(), now = Date.now();
                if (!(sender > 0)) return;
                if (now - LD.win >= 1000) {
                    for (var k in LD.cnt) {
                        var over = LD.cnt[k] > p.lagMax;
                        LD.sec[k] = over ? (LD.sec[k] || 0) + 1 : 0;
                        if (over) { LD.top[k] = LD.cnt[k]; if (!LD.hit) LD.hit = k; }
                    }
                    LD.win = now; LD.cnt = {};
                }
                LD.cnt[sender] = (LD.cnt[sender] || 0) + 1;
            } catch (e) {}
}
function lagDetOff() {
    try { if (LD.dlg && LD.cli && !LD.via) findM(LD.cli.class, "remove_EventReceived", 1).bind(LD.cli).invoke(LD.dlg); } catch (e) {}
    LD.via = false; LD.dlg = null; LD.cli = null; LD.cnt = {}; LD.sec = {}; LD.hit = null;
}
function lagDetStep(now) {
    if (p.lagDetect && !LD.dlg && inRoom()) lagDetOn(); else if (!p.lagDetect && LD.dlg) lagDetOff();
    if (!LD.dlg) return;
    // a reconnect makes a new client: follow it (cheap handle compare every 2 s)
    if (now - (LD.cliAt || 0) > 2000) { LD.cliAt = now; var c = opt(mainCli, null); if (c && !c.handle.equals(LD.cli.handle)) { lagDetOff(); return; } }
    var k = LD.hit; if (!k) return; LD.hit = null;
    if (Number(k) === opt(function () { return actor(localP()); }, -1)) return;
    if (now - (LD.toldAt[k] || 0) > 10000) {
        LD.toldAt[k] = now;
        notify(nameOfActor(k) + " is flooding (" + LD.top[k] + " events/s)" + (p.lagLeave ? ": leaving if it keeps up" : ""), 5, "warning", "Lag Detector");
        log("lag detector: " + nameOfActor(k) + " " + LD.top[k] + " events/s");
    }
    if (p.lagLeave && LD.sec[k] >= 3 && now - LD.leftAt > 10000 && inRoom()) {
        LD.leftAt = now; LD.sec = {};
        notify("left the room: " + nameOfActor(k) + " flooded 3 s straight", 5, "warning", "Lag Detector");
        safe("lag leave", leaveRoom);
    }
}
// flood block: the game and PUN stop listening to the Photon client's EventReceived directly; our gatekeeper takes
// their place and passes each event on (through runtime_invoke, so a throw is a JS error) unless the sender is blocked.
// no Interceptor hook, so it doesn't hit what aborts the flood guards on PEPSI. server events (250+) always pass
// destroy events (204 / 207) carry a Hashtable whose key 0 says what to destroy. one with no data (seen: ~330/s
// empty ones from a modder) only makes PUN and the game throw, and that pile of exceptions is the freeze. raw reads:
// EventData.customData, then the Dictionary's count - freeCount (offsets looked up once per class)
var EVE = { off: -1, cls: {} };
function evEmptyDestroy(h) {
    if (EVE.off < 0) EVE.off = findM(C.PN, "OnEvent", 1).parameters[0].type.class.field("customData").offset;
    var cd = h.add(EVE.off).readPointer(); if (cd.isNull()) return true;
    var k = cd.readPointer().toString(), o = EVE.cls[k];
    if (o === undefined) {
        o = null;
        for (var c = new Il2Cpp.Object(cd).class; c && !o; c = c.parent) {
            var n = c.fields.filter(function (f) { return !f.isStatic && /^_?count$/.test(f.name); })[0], fr = c.fields.filter(function (f) { return !f.isStatic && /^_?freeCount$/.test(f.name); })[0];
            if (n && fr) o = [n.offset, fr.offset];
        }
        EVE.cls[k] = o;
    }
    return !!o && cd.add(o[0]).readS32() - cd.add(o[1]).readS32() <= 0;
}
// Hashtable key 0 (a boxed byte) -> its boxed int value, raw: walks the Dictionary's entries array, no game calls
var HT = { cls: {}, byteK: null };
function htKey0Int(ht) {
    if (ht.isNull()) return null;
    var k = ht.readPointer().toString(), o = HT.cls[k];
    if (o === undefined) {
        o = null;
        for (var c = new Il2Cpp.Object(ht).class; c && !o; c = c.parent) {
            var e = c.fields.filter(function (f) { return !f.isStatic && /^_?entries$/.test(f.name); })[0], n = c.fields.filter(function (f) { return !f.isStatic && /^_?count$/.test(f.name); })[0];
            if (e && n) o = [e.offset, n.offset];
        }
        HT.cls[k] = o;
    }
    if (!o) return null;
    if (!HT.byteK) HT.byteK = Il2Cpp.corlib.class("System.Byte").handle;
    var arr = ht.add(o[0]).readPointer(), n = ht.add(o[1]).readS32(), hs = Il2Cpp.Object.headerSize;
    if (arr.isNull() || n <= 0 || n > 64) return null;
    for (var i = 0; i < n; i++) {
        var en = arr.add(0x20 + i * 24), key = en.add(8).readPointer();
        if (key.isNull() || !key.readPointer().equals(HT.byteK) || key.add(hs).readU8() !== 0) continue;
        var v = en.add(16).readPointer(); return v.isNull() ? null : v.add(hs).readS32();
    }
    return null;
}
// native front for the gatekeeper: a C function takes the delegate's place and drops destroys, flooders and blocked
// players without entering JS (a 14k events/s flood stalled the game in the JS check alone). only passing events
// reach the JS gatekeeper, which forwards them through runtime_invoke, so no game exception unwinds through the C frame
var FBN_SRC = [
    "#include <gum/guminterceptor.h>",
    "#define N 4096",
    "extern int me, limit, spawnLimit, blockDestroys, offCode, offSender, dropped, destroys, lastDestroyBy, spawns;",
    "extern unsigned char blocked[N]; extern int cnt[N]; extern int scnt[N];",
    "extern void *js;",
    "extern int offPos, offLen, offBuf, peek, badPeek, offCh, offLoose, offUsed, offFree, piles;",
    "extern char *proto; extern void *clearFn; extern void *clearMi;",
    "#define AT(t, p, o) (*(t *)((char *)(p) + (o)))",
    // who sent a packed event: [code][count] then [key][type][value]..., the sender is key 254, first or last
    "int who(unsigned char *d, int pos, int len) {",
    "  unsigned char *a = d + pos + 2, *e = d + len;",
    "  if (e - a < 3 || d[pos + 1] < 1) return -1;",
    "  if (a[0] == 254) return a[1] == 11 ? a[2] : a[1] == 13 && e - a > 3 ? a[2] | a[3] << 8 : -1;",
    "  if (e[-3] == 254 && e[-2] == 11) return e[-1];",
    "  if (e - a > 3 && e[-4] == 254 && e[-3] == 13) return e[-2] | e[-1] << 8;",
    "  return -1;",
    "}",
    // before Photon unpacks an event: one from a blocked player becomes an empty 173, which the gate throws away
    "void skim(GumInvocationContext *ic) {",
    "  char *din = gum_invocation_context_get_nth_argument(ic, 1); unsigned char *d; int pos, len, s; peek = -1;",
    "  if ((char *)gum_invocation_context_get_nth_argument(ic, 0) != proto || !din || badPeek || !(d = AT(unsigned char *, din, offBuf))) return;",
    "  d += 32; pos = AT(int, din, offPos); len = AT(int, din, offLen);",
    "  if (pos < 0 || len - pos < 2 || d[pos] >= 250) return;",
    "  peek = s = who(d, pos, len);",
    "  if (s > 0 && s < N && s != me && blocked[s]) { d[pos] = 173; d[pos + 1] = 0; peek = -1; dropped++; }",
    "}",
    // before Photon looks for the next event: it walks through every waiting unreliable one each time, so a pile of them freezes the game
    "void pile(GumInvocationContext *ic) {",
    "  char *arr = AT(char *, gum_invocation_context_get_nth_argument(ic, 0), offCh), *ch, *l; long i, n;",
    "  if (!arr) return;",
    "  for (n = AT(long, arr, 24), i = 0; i < n; i++) {",
    "    if (!(ch = AT(char *, arr, 32 + i * 8)) || !(l = AT(char *, ch, offLoose))) continue;",
    "    if (AT(int, l, offUsed) - AT(int, l, offFree) > 1000) { ((void (*)(void *, void *))clearFn)(l, clearMi); piles++; }",
    "  }",
    "}",
    "void gate(void *self, void *ev, void *mi) {",
    "  if (ev) {",
    "    unsigned char code = *((unsigned char *)ev + offCode);",
    "    int snd = *(int *)((char *)ev + offSender);",
    "    if (code == 173 && snd <= 0) return;",
    "    if (peek > 0 && snd > 0 && peek != snd) badPeek = 1;",   // packed differently here: never skip on a wrong guess
    "    peek = -1;",
    "    if (snd > 0 && snd < N && snd != me && code < 250) {",
    "      if (blocked[snd]) { dropped++; return; }",
    "      if (limit > 0 && ++cnt[snd] > limit) { blocked[snd] = 1; dropped++; return; }",
    "      if (code == 202 && spawnLimit > 0 && ++scnt[snd] > spawnLimit) { blocked[snd] = 1; spawns++; dropped++; return; }",
    "      if ((code == 204 || code == 207) && blockDestroys) { destroys++; lastDestroyBy = snd; return; }",
    "    }",
    "  }",
    "  ((void (*)(void *, void *, void *))js)(self, ev, mi);",
    "}",
].join("\n");
function fbNative(offCode, offSender) {
    FB.cm = null;
    try {
        // globals live in JS-allocated memory: this Frida maps CModule data read-only
        var sym = {}, sz = { blocked: 4096, cnt: 4096 * 4, scnt: 4096 * 4, js: 8, proto: 8, clearFn: 8, clearMi: 8 };
        "me limit spawnLimit blockDestroys offCode offSender dropped destroys lastDestroyBy spawns blocked cnt scnt js offPos offLen offBuf peek badPeek offCh offLoose offUsed offFree piles proto clearFn clearMi".split(" ").forEach(function (k) { sym[k] = Memory.alloc(sz[k] || 4); });
        var cm = new CModule(FBN_SRC, sym);
        Object.keys(sym).forEach(function (k) { cm[k] = sym[k]; });
        FB.cmMem = sym;
        cm.offCode.writeS32(offCode); cm.offSender.writeS32(offSender);
        cm.js.writePointer(FB.dlg.field("method_ptr").value);
        FB.cm = cm; FB.cblk = {}; FB.cwin = FB.syncAt = 0; fbNativeSync(Date.now());
        FB.dlg.field("method_ptr").value = cm.gate; FB.dlg.field("invoke_impl").value = cm.gate;
        log("flood block: native filter on");
    } catch (e) { FB.cm = null; log("flood block: native filter unavailable, JS only: " + e); }
}
// puts skim and pile in front of Photon's own code. they're C probes, so a C# error still passes through. every 2 s: each
// connection gets a new unpacker
function fbEarly() {
    if (!FB.cm || FB.noEarly) return;
    try {
        var base = FB.cli.method("get_LoadBalancingPeer").invoke().field("peerBase").value, proto = base.field("SerializationProtocol").value, chs = base.field("channelArray").value;
        if (!chs.length) return;   // not connected yet
        FB.cm.proto.writePointer(proto.handle);
        if (!FB.probes) {
            var off = function (k, re) { for (; k; k = k.parent) { var f = k.fields.filter(function (x) { return !x.isStatic && re.test(x.name); })[0]; if (f && f.offset >= 16) return f.offset; } throw new Error("no " + re); };
            var m = findM(proto.class, "DeserializeEventData"), SB = m.parameters[0].type.class, ch = chs.get(0), loose = ch.field("incomingUnreliableCommandsList").value, clr = loose.method("Clear", 0);
            [["offPos", SB, /^pos$/], ["offLen", SB, /^len$/], ["offBuf", SB, /^buf$/], ["offCh", base.class, /^channelArray$/], ["offLoose", ch.class, /^incomingUnreliableCommandsList$/], ["offUsed", loose.class, /^_?usedCount$/], ["offFree", loose.class, /^_?freeCount$/]]
                .forEach(function (q) { FB.cm[q[0]].writeS32(off(q[1], q[2])); });
            FB.cm.clearFn.writePointer(clr.virtualAddress); FB.cm.clearMi.writePointer(clr.handle);
            FB.probes = [[m, "skim"], [findM(base.class, "DispatchIncomingCommands", 0), "pile"]].map(function (q) { return Interceptor.attach(q[0].virtualAddress, FB.cm[q[1]]); });
            log("flood block: junk gets skipped before the game unpacks it");
        }
        var n = FB.cm.piles.readS32(); if (n) { FB.cm.piles.writeS32(0); log("flood block: threw away " + n + " pile(s) of 1000+ waiting events"); }
        if (FB.cm.badPeek.readS32() && !FB.badTold) { FB.badTold = true; log("flood block: this copy packs events differently, junk is only dropped after unpacking"); }
    } catch (e) { FB.noEarly = true; log("flood block: can't skip junk early: " + e); }
}
var FBN_ZERO = null;
function fbNativeSync(now) {
    var cm = FB.cm;
    if (cm && now - FB.cwin >= 1000) { FB.cwin = now; if (!FBN_ZERO) FBN_ZERO = new ArrayBuffer(4096 * 4); cm.cnt.writeByteArray(FBN_ZERO); cm.scnt.writeByteArray(FBN_ZERO); }
    if (now - FB.syncAt < 100) return;
    FB.syncAt = now; FB.me = opt(function () { return actor(localP()); }, -1);
    if (!cm) return;
    cm.me.writeS32(FB.me); cm.limit.writeS32(p.floodMax | 0); cm.blockDestroys.writeS32(p.blockDestroys ? 1 : 0); cm.spawnLimit.writeS32(p.spawnMax | 0);
    var b = new Uint8Array(cm.blocked.readByteArray(4096)), look = Object.assign({}, FB.until, FB.cblk);
    for (var j = 1; j < 4096; j++) if (b[j]) look[j] = 1;
    for (var k in look) {
        var i = Number(k), jsb = FB.until[i] > now;
        if (!(i > 0 && i < 4096)) continue;
        if (b[i]) {
            if (!FB.cblk[i]) { FB.cblk[i] = 1; if (!jsb) { FB.until[i] = now + p.floodSecs * 1000; FB.fresh[i] = 1; } }
            else if (!jsb) { cm.blocked.add(i).writeU8(0); delete FB.cblk[i]; }
        } else if (jsb) { cm.blocked.add(i).writeU8(1); FB.cblk[i] = 1; }
    }
    var d = cm.destroys.readS32(); if (d) { cm.destroys.writeS32(0); FB.empty = (FB.empty || 0) + d; FB.emptyBy = cm.lastDestroyBy.readS32(); }
    var sp = cm.spawns.readS32(); if (sp) { cm.spawns.writeS32(0); FB.spawnDrops = (FB.spawnDrops || 0) + sp; }
    var dr = cm.dropped.readS32(); if (dr) { cm.dropped.writeS32(0); FB.dropped += dr; }
}
var FB = { scnt: {}, rcnt: {}, rwin: 0, rpcDrop: 0, logWin: 0, logN: 0, logSkip: 0, lastCode: -1, dlg: null, cli: null, fld: null, fwd: [], keep: [], err: "", win: 0, cnt: {}, until: {}, fresh: {}, dropped: 0, errs: 0, lastErr: "", told: "", me: -1, scanAt: 0, cliAt: 0, cblk: {}, syncAt: 0 };
function fbMine(d) { return [FB.dlg, SH.dlg, LD.dlg, EV.dlg].some(function (x) { return x && d.handle.equals(x.handle); }); }
function fbAbsorb() {
    var cur = FB.cli.field(FB.fld).value; if (!alive(cur)) return;
    var list = cur.method("GetInvocationList").invoke(), rm = findM(FB.cli.class, "remove_EventReceived", 1).bind(FB.cli), n = 0;
    for (var i = 0; i < list.length; i++) {
        var d = list.get(i); if (fbMine(d)) continue;
        FB.keep.push(d.ref(false)); FB.fwd.push(d.method("Invoke", 1)); rm.invoke(d); n++;
    }
    if (n) log("flood block: " + n + " listener(s) behind the gatekeeper (" + FB.fwd.length + " total)");
}
function fbOn() {
    if (FB.dlg || FB.err) return;
    try {
        var cli = mainCli(), add = findM(cli.class, "add_EventReceived", 1), dt = add.parameters[0].type;
        var fld = cli.class.fields.filter(function (f) { return !f.isStatic && f.type.name === dt.name; })[0];
        if (!fld) throw new Error("no EventReceived field on " + cli.class.name);
        var ED = findM(C.PN, "OnEvent", 1).parameters[0].type.class;
        var offCode = ED.field("Code").offset, offSender = ED.field("sender").offset;
        FB.dlg = Il2Cpp.delegate(dt.class, function (ev) {
            var pass = true;
            try {
                var h = ev.handle || ev, code = h.add(offCode).readU8(), snd = h.add(offSender).readS32();
                if (LD.via) ldEv(h);
                if ((code === 204 || code === 207) && BOT.list.length) botDestroyEv(h, code);
                if ((code === 204 || code === 207) && snd !== FB.me && (p.blockDestroys || evEmptyDestroy(h))) {
                    FB.empty = (FB.empty || 0) + 1; FB.emptyBy = snd;
                    // an empty destroy is never legit: that sender gets fully ignored for the block time
                    if (snd > 0 && evEmptyDestroy(h)) { var tn = Date.now(); if (!(FB.until[snd] > tn)) FB.fresh[snd] = 1; FB.until[snd] = tn + p.floodSecs * 1000; }
                    return;
                }
                // RPCs on your rig's views (view id / 1000 = your actor) and 210/212 ownership changes of your views
                if (p.rigLock && FB.me > 0 && snd > 0 && snd !== FB.me && (code === 200 || code === 210 || code === 212)) {
                    if (EVE.off < 0) evEmptyDestroy(h);
                    var cd = h.add(EVE.off).readPointer(), mine = false;
                    if (code === 200) { var vw = htKey0Int(cd); mine = vw !== null && Math.floor(vw / 1000) === FB.me; }
                    else if (!cd.isNull()) { var ia = new Il2Cpp.Array(new Il2Cpp.Object(cd).handle); for (var q = 0; q + 1 < ia.length; q += 2) if (Math.floor(ia.get(q) / 1000) === FB.me && ia.get(q + 1) !== FB.me) mine = true; }
                    if (mine) { FB.rig = (FB.rig || 0) + 1; FB.rigBy = snd; FB.rigCode = code; return; }
                }
                // RPCs other players send to a global / scene view (view id under 1000): the game manager view
                // is 1, rig views are actor*1000+n, so a peer RPC here is a crafted crash / takeover, never tagging
                if (p.blockGlobalRpc && code === 200 && FB.me > 0 && snd > 0 && snd !== FB.me) {
                    if (EVE.off < 0) evEmptyDestroy(h);
                    var gv = htKey0Int(h.add(EVE.off).readPointer());
                    if (gv !== null && gv > 0 && gv < 1000) { FB.glob = (FB.glob || 0) + 1; FB.globBy = snd; FB.globView = gv; return; }
                }
                if (snd > 0 && code < 250 && snd !== FB.me) {
                    var now = Date.now();
                    if (now - FB.win >= 1000) { FB.win = now; FB.cnt = {}; FB.scnt = {}; }
                    // per-sender RPC (code 200) cap: a crafted RPC flood climbs memory until PUN throws a NullReference
                    // inside a libovr-decoded string and the game aborts (it can't unwind back through libovr). drop the
                    // excess RPCs here (the sender keeps moving); normal players stay well under rpcMax. inline in the
                    // gatekeeper, so no OnEvent Interceptor and none of the copy-crash risk the separate RPC guard has
                    if (code === 200 && p.rpcMax > 0) {
                        if (now - FB.rwin >= 1000) { FB.rwin = now; FB.rcnt = {}; }
                        if ((FB.rcnt[snd] = (FB.rcnt[snd] || 0) + 1) > p.rpcMax) { FB.rpcDrop = (FB.rpcDrop || 0) + 1; FB.rpcBy = snd; FB.dropped++; pass = false; }
                    }
                    var c = FB.cnt[snd] = (FB.cnt[snd] || 0) + 1;
                    if (code === 202 && p.spawnMax > 0 && (FB.scnt[snd] = (FB.scnt[snd] || 0) + 1) > p.spawnMax) c = p.floodMax + 1;
                    if (c > p.floodMax) { if (!(FB.until[snd] > now)) FB.fresh[snd] = 1; FB.until[snd] = now + p.floodSecs * 1000; }
                    if (FB.until[snd] > now) { FB.dropped++; pass = false; }
                }
                // event log: written (and flushed) before the game runs the event, so a freeze / crash leaves its cause as the last line
                if (p.evLog && snd > 0 && snd !== FB.me && code !== 201 && code !== 206) fbLogEv(h, code, snd, pass);
                else if (p.evLog && snd > 0 && FB.cnt[snd] === 61) log("ev: " + nameOfActor(snd) + " passed 60 events this second (rig sync)");
            } catch (e) {}
            if (!pass) return;
            var hv = ev.handle || ev;
            if (EV.via) evSee(hv);
            if (SH.via && (hv.add(offCode).readU8() === 253)) { for (var i0 = 0; i0 < FB.fwd.length; i0++) { try { FB.fwd[i0].invoke(ev); } catch (e) {} } shEv(hv); return; }
            if (SH.via && !p.blockDestroys) shEv(hv);
            for (var i = 0; i < FB.fwd.length; i++) {
                var t0 = Date.now();
                try { FB.fwd[i].invoke(ev); } catch (e) { FB.errs++; FB.lastErr = "listener " + i + ", event " + FB.lastCode + ": " + e; }
                // names the event that hangs the game (logged and flushed right away, before the next one)
                var dt = Date.now() - t0; if (dt > 100) try { var hh = ev.handle || ev; log("flood block: SLOW event " + hh.add(offCode).readU8() + " from " + nameOfActor(hh.add(offSender).readS32()) + " in listener " + i + " took " + dt + " ms"); } catch (e) {}
            }
        });
        fbNative(offCode, offSender);
        FB.cli = cli; FB.fld = fld.name;
        add.bind(cli).invoke(FB.dlg); // gatekeeper first: if moving the others fails midway, nothing is lost
        fbAbsorb();
        log("flood block: on (field " + fld.name + ", limit " + p.floodMax + "/s)");
    } catch (e) { FB.err = String(e); log("flood block unavailable: " + e); fbOff(); }
}
function fbLogEv(h, code, snd, pass) {
    FB.lastCode = code;
    var now = Date.now(); if (now - FB.logWin >= 1000) { if (FB.logSkip) log("ev: " + FB.logSkip + " more not logged"); FB.logWin = now; FB.logN = 0; FB.logSkip = 0; }
    if (++FB.logN > 40) { FB.logSkip++; return; }
    var extra = "";
    try {
        var evo = new Il2Cpp.Object(h);
        if (code === 200) {
            var ht = evo.method("get_CustomData").invoke(), gi = findM(ht.class, "get_Item", 1).bind(ht), hs = Il2Cpp.Object.headerSize;
            var nm = gi.invoke(boxPrim("System.Byte", 3)), sc = gi.invoke(boxPrim("System.Byte", 5)), vw = gi.invoke(boxPrim("System.Byte", 0));
            extra = " RPC " + (alive(nm) ? new Il2Cpp.String(nm.handle).content : alive(sc) ? "#" + sc.handle.add(hs).readU8() : "?") + (alive(vw) ? " view " + vw.handle.add(hs).readS32() : "");
        } else {
            var cd = evo.method("get_CustomData").invoke();
            if (alive(cd)) { extra = " data " + cd.class.name; try { extra += " n=" + cd.method("get_Count").invoke(); } catch (e) { try { extra += " len=" + cd.method("get_Length").invoke(); } catch (e2) {} } }
        }
    } catch (e) { extra += " (" + String(e).slice(0, 60) + ")"; }
    log("ev " + code + " from " + nameOfActor(snd) + extra + (pass ? "" : " [blocked]"));
}
function fbOff() {
    try {
        if (FB.cli) {
            var add = findM(FB.cli.class, "add_EventReceived", 1).bind(FB.cli);
            FB.keep.forEach(function (g) { try { add.invoke(g.target); } catch (e) {} });
            if (FB.dlg) findM(FB.cli.class, "remove_EventReceived", 1).bind(FB.cli).invoke(FB.dlg);
        }
    } catch (e) {}
    FB.keep.forEach(function (g) { try { g.free(); } catch (e) {} });
    if (LD.via) lagDetOff();
    if (EV.via) evOff();
    if (SH.via) shieldOff();
    if (FB.probes) { FB.probes.forEach(function (l) { try { l.detach(); } catch (e) {} }); Interceptor.flush(); FB.probes = null; }
    if (FB.cm) { (FB.oldCm || (FB.oldCm = [])).push(FB.cm); FB.cm = null; } // kept alive: a late call into a freed CModule would crash
    FB.dlg = null; FB.cli = null; FB.fwd = []; FB.keep = []; FB.cnt = {}; FB.until = {}; FB.fresh = {};
}
function fbStep(now) {
    if (p.floodBlock && !FB.dlg) fbOn(); else if (!p.floodBlock && FB.dlg) fbOff();
    if (!FB.dlg) return;
    fbNativeSync(now);
    if (now - FB.cliAt > 2000) {
        FB.cliAt = now;
        var c = opt(mainCli, null); if (c && !c.handle.equals(FB.cli.handle)) { fbOff(); return; }
        // listeners the game adds later (scene loads) go behind the gatekeeper too
        fbAbsorb();
        fbEarly();
    }
    for (var k in FB.fresh) {
        delete FB.fresh[k];
        notify("ignoring " + nameOfActor(k) + ": flooded past " + p.floodMax + " events/s", 4, "warning", "Flood Block");
        log("flood block: blocked " + nameOfActor(k) + " (" + FB.dropped + " dropped so far)");
    }
    if (p.evLog && now - (FB.memAt || 0) > 10000) { FB.memAt = now; try { var mm = /VmRSS:\s+(\d+)/.exec(File.readAllText("/proc/self/status")); if (mm) log("ev: memory " + Math.round(mm[1] / 1024) + " MB"); } catch (e) {} }
    if (FB.empty && now - (FB.emptyAt || 0) > 5000) { FB.emptyAt = now; notify("dropped " + FB.empty + " destroy events from " + nameOfActor(FB.emptyBy), 4, "warning", "Flood Block"); log("flood block: dropped " + FB.empty + " destroy events 204/207 (last from " + nameOfActor(FB.emptyBy) + ")"); FB.empty = 0; }
    if (FB.rig && now - (FB.rigAt || 0) > 5000) { FB.rigAt = now; notify("blocked " + FB.rig + " " + (FB.rigCode === 200 ? "RPCs on your rig" : "ownership grabs") + " from " + nameOfActor(FB.rigBy), 4, "warning", "Protect Your Rig"); log("flood block: blocked " + FB.rig + " event " + FB.rigCode + " on your views (last from " + nameOfActor(FB.rigBy) + ")"); FB.rig = 0; }
    if (FB.rpcDrop && now - (FB.rpcAt || 0) > 5000) { FB.rpcAt = now; notify("capped " + FB.rpcDrop + " RPC(s) from " + nameOfActor(FB.rpcBy) + " (over " + p.rpcMax + "/s)", 4, "warning", "Flood Block"); FB.rpcDrop = 0; }
    if (FB.glob && now - (FB.globAt || 0) > 3000) { FB.globAt = now; notify("blocked " + FB.glob + " global-view RPC(s) from " + nameOfActor(FB.globBy) + " (likely a crasher)", 6, "warning", "Block Crash RPCs"); log("flood block: blocked " + FB.glob + " global-view RPC(s) (last from " + nameOfActor(FB.globBy) + " on view " + FB.globView + ")"); FB.glob = 0; }
    if (FB.lastErr && FB.lastErr !== FB.told) { FB.told = FB.lastErr; log("flood block: a listener threw (" + FB.errs + "): " + FB.lastErr); }
}
function nameOfActor(a) { for (var i = 0; i < info.players.length; i++) if (info.players[i].a === Number(a)) return info.players[i].name; return "#" + a; }
function guardStep(now) {
    var want = !!(p.rpcGuard || p.rigGuard || p.spawnGuard);
    if (want !== pg.on) { if (want) guardOn(); else guardOff(); }
    if (!pg.on) return;
    if (now - pg.meAt > 2000) { pg.meAt = now; pg.me = opt(function () { return actor(localP()); }, -1); }
    if (pg.newBlock) { notify(nameOfActor(pg.newBlock) + " kept flooding: ignoring them for 15 s", 5, "warning", "Protection"); log("protection: blocked " + nameOfActor(pg.newBlock) + " for 15 s"); pg.newBlock = null; }
    if (pg.dropped > pg.told && now - pg.toldAt > 5000) {
        var who = []; for (var k in pg.by) who.push(nameOfActor(k) + " x" + pg.by[k]);
        notify("blocked " + (pg.dropped - pg.told) + " flooded events: " + who.join(", "), 4, "warning", "Protection");
        pg.told = pg.dropped; pg.toldAt = now; pg.by = {};
    }
}

// ------------------------------------------------------------------------------------------
// room
// ------------------------------------------------------------------------------------------
function joinCode(code) {
    markIntent();
    code = String(code || "").trim().toUpperCase();
    if (!code) throw new Error("type a room code first");
    var pnc = staticInstance(C.PNC);
    if (pnc && hasM(pnc.class, "AttemptToJoinSpecificRoom")) {
        var m = findM(pnc.class, "AttemptToJoinSpecificRoom");
        var args = [Il2Cpp.string(code)]; for (var i = 1; i < m.parameterCount; i++) args.push(0);
        m.bind(pnc).invoke.apply(m.bind(pnc), args);
    } else {
        if (inRoom()) pn("LeaveRoom", [false]);
        pn("JoinRoom", [Il2Cpp.string(code), null]);
    }
    notify("joining " + code, 3, "info", "Room");
}
function joinRandom() { if (inRoom()) { notify("leave the room first", 3, "warning", "Room"); return; } pn("JoinRandomRoom", []); }
function leaveRoom() {
    if (!inRoom()) throw new Error("not in a room");
    markIntent();
    if (findM(C.PN, "LeaveRoom", 1)) pn("LeaveRoom", [false]); else pn("LeaveRoom", []);
}
function reconnect() { markIntent(); safe("disc", function () { pn("Disconnect", []); }); setTimeout(function () { mainThread(function () { safe("connect", function () { pn("ConnectUsingSettings", []); }); }); }, 1500); }
function setNick(n) {
    n = String(n || "").trim(); if (!n) throw new Error("type a nickname first");
    pn("set_NickName", [Il2Cpp.string(n)]);
    safe("compname", function () { var c = staticInstance(C.Computer); if (c) { try { c.field("currentName").value = Il2Cpp.string(n); } catch (e) {} try { c.field("savedName").value = Il2Cpp.string(n); } catch (e) {} } });
    safe("nameprefs", function () { core().class("UnityEngine.PlayerPrefs").method("SetString").invoke(Il2Cpp.string("playerName"), Il2Cpp.string(n)); });
    notify("name set to " + n, 3, "success", "Room");
}
// game names are A-Z / 0-9 and at most 12 long (NormalizeName strips the rest)
function cleanName(n) { return String(n || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12); }
var nc = { at: 0, i: 0, orig: null };
function nameStep(now) {
    if (!p.nameCycle) {
        if (nc.orig !== null) { var o = nc.orig; nc.orig = null; safe("name restore", function () { pn("set_NickName", [Il2Cpp.string(o)]); var c = staticInstance(C.Computer); if (c) c.field("currentName").value = Il2Cpp.string(o); }); }
        return;
    }
    if (now - nc.at < Math.max(200, p.nameMs)) return;
    nc.at = now;
    if (nc.orig === null) nc.orig = opt(function () { return pname(localP()); }, "MONKE");
    var n = "";
    if (p.nameMode === "Scroll Text") {
        var t = String(p.scrollText || " ").toUpperCase().replace(/[^A-Z0-9 ]/g, "");
        if (!t.trim()) t = "MONKE ";
        var w = t + t; n = w.substr(nc.i % t.length, 12).replace(/ /g, "");
    } else if (p.nameMode === "Clock") {
        var d = new Date(), h = d.getHours() % 12 || 12, pad = function (v) { return (v < 10 ? "0" : "") + v; };
        n = h + pad(d.getMinutes()) + pad(d.getSeconds()) + (d.getHours() < 12 ? "AM" : "PM");
    } else if (p.nameMode === "Player Count") {
        n = "PLAYERS" + (others().length + 1);
    } else if (p.nameMode === "Random Letters") {
        var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; for (var k = 0; k < 8; k++) n += A[Math.floor(Math.random() * A.length)];
    } else {
        var list = String(p.nameList || "").split(",").map(cleanName).filter(Boolean);
        if (!list.length) return;
        n = p.nameMode === "Random List" ? list[Math.floor(Math.random() * list.length)] : list[nc.i % list.length];
    }
    nc.i++;
    n = cleanName(n) || "MONKE";
    pn("set_NickName", [Il2Cpp.string(n)]);
    safe("name comp", function () { var c = staticInstance(C.Computer); if (c) c.field("currentName").value = Il2Cpp.string(n); });
}
var am = { at: 0, tries: 0, wins: 0, lost: 0, was: false, fight: {}, pauseUntil: 0 };
function alwaysMasterStep(now) {
    if (!p.alwaysMaster || !inRoom()) { am.was = false; return; }
    var me = isMaster();
    if (me) { if (!am.was) am.wins++; am.was = true; return; }
    if (am.was) {
        am.lost++; am.was = false;
        var mc = opt(function () { return Number(room().method("get_MasterClientId").invoke()); }, -1);
        if (mc > 0) {
            shieldOffense(mc, "took master");
            // someone else running always master: trading it every 300 ms floods the room for everyone (you too),
            // so after 4 losses to them in 20 s stop reclaiming for 30 s
            var t = am.fight[mc] = (am.fight[mc] || []).filter(function (x) { return now - x < 20000; }); t.push(now);
            if (p.masterYield && t.length >= 4) { am.fight[mc] = []; am.pauseUntil = now + 30000; notify(nameOfActor(mc) + " keeps taking master: Always Master paused 30 s", 4, "warning", "Room"); log("always master: fighting " + nameOfActor(mc) + ", paused 30 s"); }
        }
        // first reclaim right away (they hold it one frame + ping instead of up to masterMs); only retries wait
        if (now >= am.pauseUntil && now - am.at >= 100) { am.at = now; am.tries++; pn("SetMasterClient", [localP()]); return; }
    }
    if (now < am.pauseUntil) return;
    if (now - am.at < Math.max(100, p.masterMs)) return;
    am.at = now; am.tries++;
    pn("SetMasterClient", [localP()]);
}
// ---- shield: your rig can't be destroyed, whoever tries (or takes master) gets punished
// PUN removes a networked object through RemoveInstantiatedGO(go, localOnly): a remote Destroy (204), DestroyPlayer
// (207) and DestroyAll (207, -1) all end there with localOnly = true. an enter-only hook nulls go for your own views
// while you're in the room, and PUN's own null check skips it (no replacement, no frame left under PUN). leaving the
// room runs the same cleanup with InRoom already false, so that still goes through
var SH = { hook: null, dlg: null, cli: null, me: -1, meAt: 0, saved: [], keep: {}, keepAt: 0, by: -1, lastBy: {}, pend: {}, rigHits: 0, punished: 0, err: "" };
function shieldMine(go) {
    var pv = goComp(go, C.PView); if (!pv) return false;
    return Math.floor(Number(pv.method("get_ViewID").invoke()) / 1000) === SH.me;
}
function shieldOn() {
    if (SH.hook || SH.err) return;
    try {
        var m = findM(C.PN, "RemoveInstantiatedGO", 2); if (!m) throw new Error("no PhotonNetwork.RemoveInstantiatedGO");
        SH.hook = Interceptor.attach(m.virtualAddress, function (args) { // plain function: see guardOn
            try {
                if (!(args[1].toUInt32() & 1) || args[0].isNull() || SH.me <= 0 || !p.rigShield) return;
                var go = new Il2Cpp.Object(args[0]);
                if (!inRoom() || !shieldMine(go)) return;
                args[0] = ptr(0);
                SH.saved.push(go.ref(false)); SH.rigHits++;
            } catch (e) {}
        });
        // who did it: our own listener on the client's events runs after PUN's (so after the destroy was skipped)
        var cli = mainCli(), add = findM(cli.class, "add_EventReceived", 1);
        var ED = findM(C.PN, "OnEvent", 1).parameters[0].type.class;
        var offCode = ED.field("Code").offset, offSender = ED.field("sender").offset, hs = Il2Cpp.Object.headerSize;
        SH.off = [offCode, offSender, hs];
        if (FB.dlg) { SH.via = true; SH.dlg = FB.dlg; SH.cli = FB.cli; log("shield: on (RemoveInstantiatedGO + inside flood block)"); return; }
        SH.dlg = Il2Cpp.delegate(add.parameters[0].type.class, function (ev) { shEv(ev.handle || ev); });
        add.bind(cli).invoke(SH.dlg); SH.cli = cli;
        log("shield: on (RemoveInstantiatedGO + event listener)");
    } catch (e) { SH.err = String(e); log("shield unavailable: " + e); shieldOff(); }
}
function shEv(h) {
            var offCode = SH.off[0], offSender = SH.off[1], hs = SH.off[2];
            try {
                var code = h.add(offCode).readU8();
                // 253 = room properties changed (master id is one): the client already applied it, so reclaim now instead of next frame
                if (code === 253 && p.alwaysMaster) { try { alwaysMasterStep(Date.now()); } catch (e) {} return; }
                if (code !== 204 && code !== 207) return;
                var sender = h.add(offSender).readS32(); if (!(sender > 0) || sender === SH.me) return;
                if (evEmptyDestroy(h)) return;
                var ht = new Il2Cpp.Object(h).method("get_CustomData").invoke();
                var v = findM(ht.class, "get_Item", 1).bind(ht).invoke(boxPrim("System.Byte", 0)), t = alive(v) ? v.handle.add(hs).readS32() : 0;
                if (code === 207 ? t === SH.me || t === -1 : Math.floor(t / 1000) === SH.me) SH.by = sender;
            } catch (e) {}
}
function shieldOff() {
    try { if (SH.hook) { SH.hook.detach(); Interceptor.flush(); } } catch (e) {}
    try { if (SH.dlg && SH.cli && !SH.via) findM(SH.cli.class, "remove_EventReceived", 1).bind(SH.cli).invoke(SH.dlg); } catch (e) {}
    SH.via = false; SH.hook = null; SH.dlg = null; SH.cli = null;
}
function shieldPlayer(a) { return others().filter(function (q) { return actor(q) === a; })[0] || null; }
function shieldOffense(a, what) {
    if (a === SH.me || BOT.list.some(function (b) { return b.actor === a; })) return;
    var now = Date.now(); if (now - (SH.lastBy[a] || 0) < 3000) return;
    SH.lastBy[a] = now;
    notify(nameOfActor(a) + " " + what, 4, "warning", "Shield"); log("shield: " + nameOfActor(a) + " " + what);
    if (p.punish !== "Off") SH.pend[a] = what;
}
// your saved objects again for everyone else: their instantiate event (same view ids, so your views keep syncing),
// the old cached one removed first (by instantiation id, PUN's own filter) so late joiners don't get two
function shieldRespawn() {
    var gos = SH.saved.splice(0), done = {}, rigPf = opt(rigPrefabName, null), net = myNetRig(), rigGo = net ? net.method("get_gameObject").invoke().handle : null;
    var b = { cli: mainCli() }, hs = Il2Cpp.Object.headerSize;
    gos.forEach(function (r) {
        try {
            var go = r.target || r; if (!alive(go)) return;
            var pv = goComp(go, C.PView); if (!pv) return;
            var gcic = null; C.GameObject.methods.forEach(function (m) { if (!gcic && m.name === "GetComponentsInChildren" && m.parameterCount === 2 && m.parameters[0].type.name === "System.Type") gcic = m; });
            var vs = gcic.bind(go).invoke(C.PView.type.object, true), ids = [];
            for (var i = 0; i < vs.length; i++) ids.push(Number(new Il2Cpp.Object(vs.get(i).handle).method("get_ViewID").invoke()));
            if (!ids.length || done[ids[0]]) return; done[ids[0]] = 1;
            var nm = str(go.method("get_name").invoke()).replace(/\(Clone\)$/, "").trim(), pf = null;
            if (rigGo && go.handle.equals(rigGo)) pf = rigPf;
            else opt(poolEntries, []).forEach(function (e) { if (!pf && alive(e.go) && str(e.go.method("get_name").invoke()) === nm) pf = e.key; });
            if (!pf) { log("shield: no prefab name for " + nm + ", not respawned for others"); return; }
            var tr = go.method("get_transform").invoke();
            botRaise(b, 202, botHT([[7, boxPrim("System.Int32", ids[0])]]), true, 6);   // 6 = RemoveFromRoomCache
            botRaise(b, 202, botHT([[0, Il2Cpp.string(pf)], [1, boxIt({ v3: X(tr.method("get_position").invoke()) })],
                [4, Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), ids)], [6, boxPrim("System.Int32", botTime(b))], [7, boxPrim("System.Int32", ids[0])]]), true, 4);
            log("shield: respawned " + pf + " (views " + ids.join(",") + ") for everyone");
        } catch (e) { log("shield: respawn failed: " + e); }
        try { r.free(); } catch (e) {}
    });
}
function shieldPunish(a) {
    var pl = shieldPlayer(a); if (!pl) { delete SH.pend[a]; return; }
    var how = p.punish, all = how === "Everything", keep = all || how === "Keep Removing Rig", needM = keep || how === "Remove Their Rig";
    if ((all || how === "Rename Them") && !SH.pend[a + "n"]) { SH.pend[a + "n"] = 1; safe("punish rename", function () { renamePlayer(pl, p.punishName || "SKILL ISSUE"); }); }
    if (needM && !isMaster()) return;   // wait for master to come back
    if (all || how === "Remove Their Rig") safe("punish rig", function () { removeRig(pl); });
    if (keep) SH.keep[a] = Date.now() + 60000;
    delete SH.pend[a]; delete SH.pend[a + "n"]; SH.punished++;
}
function shieldStep(now) {
    if (p.rigShield && !SH.hook) shieldOn(); else if (!p.rigShield && SH.hook) shieldOff();
    if (now - SH.meAt > 2000) { SH.meAt = now; SH.me = opt(function () { return actor(localP()); }, -1); }
    if (SH.saved.length) {
        if (now - (SH.hitAt || (SH.hitAt = now)) < 300) return;   // after the whole destroy burst
        SH.hitAt = 0;
        notify((SH.by > 0 ? nameOfActor(SH.by) : "someone") + " tried to destroy your rig: kept it, spawning it again for everyone", 4, "warning", "Shield");
        shieldRespawn();
        if (SH.by > 0) shieldOffense(SH.by, "destroyed your rig");
        SH.by = -1;
    }
    if (!inRoom()) { SH.pend = {}; SH.keep = {}; return; }
    if (now - SH.keepAt > 500) {
        SH.keepAt = now;
        for (var ka in SH.keep) { var kp = SH.keep[ka] > now && isMaster() && shieldPlayer(Number(ka)); if (!kp) { if (SH.keep[ka] <= now || !shieldPlayer(Number(ka))) delete SH.keep[ka]; continue; } safe("punish keep", function () { var dm = findM(C.PN, "DestroyPlayerObjects", 1); dm.invoke(dm.parameters[0].type.name === "System.Int32" ? Number(ka) : kp); }); }
    }
    for (var k in SH.pend) if (/^\d+$/.test(k)) shieldPunish(Number(k));
}
function setMaster(pl) {
    if (!inRoom()) throw new Error("not in a room");
    var ok = pn("SetMasterClient", [pl]);
    notify(ok ? "master request sent for " + pname(pl) : "Photon refused the master change", 3, ok ? "info" : "warning", "Room");
}
function roomToggle(prop) {
    var r = room(); if (!r) throw new Error("not in a room");
    if (!isMaster()) throw new Error("needs master");
    var v = !!r.method("get_" + prop).invoke();
    r.method("set_" + prop).invoke(!v);
    notify(prop + " = " + !v, 3, "info", "Room");
}
function setMaxPlayers() {
    var r = room(); if (!r) throw new Error("not in a room");
    if (!isMaster()) throw new Error("needs master");
    findM(r.class, "set_MaxPlayers", 1).bind(r).invoke(p.maxPlayers);
    notify("max players " + p.maxPlayers, 3, "info", "Room");
}
// leave (if needed), wait until back on the master server, then CreateRoom with our own RoomOptions
function createRoom() {
    var code = cleanName(p.crCode);
    if (!code) { var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ"; for (var i = 0; i < 6; i++) code += A[Math.floor(Math.random() * 26)]; }
    var mode = String(p.crMode || "").trim() || opt(function () { return getRoomProp("gameMode"); }, "") || "forestDEFAULTINFECTION";
    if (!/INFECTION|HUNT|BATTLE|CASUAL/.test(mode)) notify("game mode string has no INFECTION / CASUAL / HUNT / BATTLE: GorillaNot may call it an invalid game mode and players leave", 5, "warning", "Room");
    var RO = tryClass(["Photon.Realtime.RoomOptions"], [img("PhotonRealtime"), C.punImg]);
    if (!RO || !findM(C.PN, "CreateRoom")) throw new Error("this copy has no PhotonNetwork.CreateRoom");
    markIntent(); rj.pending = false; hop.on = false;
    if (inRoom()) leaveRoom();
    notify("creating " + code + " ...", 3, "info", "Room");
    var tries = 0;
    (function wait() {
        setTimeout(function () { mainThread(function () {
            var ready = !inRoom() && opt(function () { return !!pn("get_IsConnectedAndReady"); }, false);
            if (!ready) { if (++tries < 40) { markIntent(); wait(); } else notify("timed out waiting for the master server", 4, "error", "Room"); return; }
            safe("create room", function () {
                var o = RO.new();
                o.field("MaxPlayers").value = Math.min(255, p.crMax);
                var vis = !p.crHidden;
                if (!opt(function () { o.method("set_IsVisible").invoke(vis); return true; }, false)) o.field("isVisible").value = vis;
                if (!opt(function () { o.method("set_IsOpen").invoke(true); return true; }, false)) o.field("isOpen").value = true;
                var HK = tryClass(["ExitGames.Client.Photon.Hashtable"], [phImg()]);
                var h = HK.new(); findM(HK, "set_Item", 2).bind(h).invoke(Il2Cpp.string("gameMode"), Il2Cpp.string(mode));
                o.field("CustomRoomProperties").value = h;
                o.field("CustomRoomPropertiesForLobby").value = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), [Il2Cpp.string("gameMode")]);
                var m = findM(C.PN, "CreateRoom"), args = [Il2Cpp.string(code), o];
                for (var k = 2; k < m.parameterCount; k++) args.push(NULL);
                var ok = m.invoke.apply(m, args);
                notify(ok ? "room " + code + " (" + p.crMax + " max, " + (vis ? "public" : "hidden") + ", " + mode + ")" : "Photon refused CreateRoom", 4, ok ? "success" : "error", "Room");
            });
        }); }, 500);
    })();
}
var info = { at: 0, lines: [], players: [] };
function infoStep(now) {
    if (now - info.at < 1000) return;
    info.at = now;
    var L = [];
    var r = room();
    if (r) {
        var mc = opt(function () { return pname(pn("get_MasterClient")); }, "?");
        L.push("room " + str(r.method("get_Name").invoke()) + "   " + r.method("get_PlayerCount").invoke() + "/" + opt(function () { return r.method("get_MaxPlayers").invoke(); }, "?") +
            (opt(function () { return r.method("get_IsOpen").invoke(); }, true) ? "" : "  LOCKED") + (opt(function () { return r.method("get_IsVisible").invoke(); }, true) ? "" : "  HIDDEN"));
        L.push("master " + mc + (isMaster() ? "  (you)" : "") + "   mode " + (mgr() ? mgr().class.name + (isTagMode() ? " (tag)" : "") : "none"));
        var gm = opt(function () { return getRoomProp("gameMode"); }, "");
        if (gm) L.push("gameMode property " + gm);
    } else L.push(inRoom() ? "in room" : "not in a room");
    L.push("region " + opt(function () { return str(pn("get_CloudRegion")); }, "?") + "   ping " + opt(function () { return pn("GetPing"); }, "?") + " ms   nick " + opt(function () { return pname(localP()); }, "?"));
    var app = opt(function () { return str(pn("get_PhotonServerSettings").field("AppSettings").value.field("AppIdRealtime").value); }, "");
    if (app) L.push("photon app " + app.slice(0, 8) + "...  (this copy's own servers)");
    info.lines = L;
    safe("huntinfo", function () { var t = huntTarget(), h = huntHunter(); info.huntT = t ? pname(t) : "none"; info.huntH = h ? pname(h) : "none"; info.huntTA = t ? actor(t) : -1; info.huntHA = h ? actor(h) : -1; });
    if (!proj.list) safe("projload", projLoad);
    if (p.roomCard) safe("room card", cardRoom);
    info.players = others().map(function (pl) { return { pl: pl, a: actor(pl), name: pname(pl), master: opt(function () { return !!pl.method("get_IsMasterClient").invoke(); }, false), tagged: isTagged(pl), role: opt(function () { return modeRole(pl); }, null), col: opt(function () { return rigColor(rigOf(pl)); }, null) }; });
}

// HUD cards. data is cached here (bridge calls on the game thread), the card callbacks only draw it
var card = { room: null, key: "", joined: 0, talkAt: 0, spk: {}, talk: {}, spkK: undefined };
function cardRoom() {
    var r = room(); if (!r) { card.room = null; return; }
    var name = str(r.method("get_Name").invoke());
    if (name !== card.key) { card.key = name; card.joined = Date.now(); }
    card.room = { name: name, n: r.method("get_PlayerCount").invoke(), max: opt(function () { return r.method("get_MaxPlayers").invoke(); }, "?"),
        region: opt(function () { return str(pn("get_CloudRegion")); }, "?"), ping: opt(function () { return pn("GetPing"); }, "?"),
        mode: mgr() ? mgr().class.name.replace(/Manager$/, "") + (isTagMode() ? " (tag)" : "") : "none",
        master: opt(function () { return pname(pn("get_MasterClient")); }, "?") + (isMaster() ? " (you)" : ""),
        locked: !opt(function () { return r.method("get_IsOpen").invoke(); }, true), hidden: !opt(function () { return r.method("get_IsVisible").invoke(); }, true) };
}
function cardTalkStep(now) {
    if (!(p.playerCard || (p.floatTags && p.tagTalk)) || now - card.talkAt < 250) return;
    card.talkAt = now;
    if (card.spkK === undefined) card.spkK = tryClass(["GorillaSpeakerLoudness"], [cs()]) || tryClass(["Photon.Voice.Unity.Speaker"], [img("PhotonVoice")]);
    if (!card.spkK) return;
    var talk = {};
    info.players.forEach(function (e) {
        var c = card.spk[e.a];
        if (!alive(c) || (now - (c._at || 0)) > 3000) {   // re-find every few s: rigs get pooled / reassigned
            var rig = rigsNow().byActor[e.a];
            c = card.spk[e.a] = rig ? compsIn(rig, card.spkK)[0] || null : null;
            if (c) c._at = now;
        }
        if (alive(c)) talk[e.a] = opt(function () { return !!(hasM(card.spkK, "get_IsPlaying") ? c.method("get_IsPlaying").invoke() : c.field("isSpeaking").value); }, false);
    });
    card.talk = talk;
}
function mmss(ms) { var s = Math.floor(ms / 1000); return Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2); }
if (plugin.hudCard) plugin.hudCard(function (hud) {
    if (p.roomCard && card.room && inRoom()) {
        var R = card.room;
        hud.title("Room " + R.name + (R.locked ? "  LOCKED" : "") + (R.hidden ? "  HIDDEN" : ""));
        hud.line(R.n + "/" + R.max + " players   " + R.region + "   " + R.ping + " ms");
        hud.line(R.mode + "   master " + R.master);
        hud.line("in room " + mmss(Date.now() - card.joined));
    }
    if (p.playerCard && inRoom()) {
        hud.title("Players (" + (info.players.length + 1) + ")");
        info.players.forEach(function (e) {
            hud.line((card.talk[e.a] ? hud.col(")) ", hud.GOOD) : "    ") + e.name + (e.tagged ? "  " + hud.col("[IT]", hud.BAD) : "") + (e.master ? "  [M]" : ""));
        });
    }
    if (p.micMeter) {
        var age = Date.now() - meter.at, live = age < 300;
        var db = live && meter.rms > 0 ? 20 * Math.log(meter.rms) / Math.LN10 : -60;
        hud.title("Mic" + (vx.hooked ? "" : " (waiting for voice)") + (live ? "" : "  silent"));
        hud.bar((db + 60) / 60, meter.peak > 0.98 && live ? [1, 0.3, 0.3] : undefined, 260, live ? meter.peak : -1);
    }
});

// ------------------------------------------------------------------------------------------
// guns (aim line from the right hand). the menu draws the line + does the lock (plugin.gun, looks in Settings > Gun)
// ------------------------------------------------------------------------------------------
var GUN = plugin.gun || { range: 512, color: function () { return [1, 1, 1]; }, draw: function () {}, fired: function () {},
    step: function (t) { if (t && !gun.told) { gun.told = true; notify("guns need menu v1.12 or newer, update the menu", 6, "warning", "Guns"); } return null; } };
var gun = { last: 0, told: false, lock: null };
var matCache = {};
function gunMat(c) {
    var key = c.join(",");
    var m0 = matCache[key];
    if (m0 && alive(m0)) return m0;
    return (matCache[key] = gunMatNew(c));
}
function gunMatNew(c, first) {
    // GUI/Text Shader draws on top of everything; stripped from some builds, so try other always-included unlit ones
    var S = core().class("UnityEngine.Shader"), sh = null;
    [first || "GUI/Text Shader", "GUI/Text Shader", "Sprites/Default", "Unlit/Color", "Universal Render Pipeline/Unlit", "Hidden/Internal-Colored", "Standard"].some(function (n) {
        var x = opt(function () { return S.method("Find").invoke(Il2Cpp.string(n)); }, null);
        if (alive(x)) { sh = x; return true; } return false;
    });
    if (!sh) throw new Error("no usable shader for the gun line");
    var M = core().class("UnityEngine.Material"), m = M.alloc(), ctor = null;
    M.methods.forEach(function (x) { if (!ctor && x.name === ".ctor" && x.parameterCount === 1 && x.parameters[0].type.name === "UnityEngine.Shader") ctor = x; });
    ctor.bind(m).invoke(sh);
    m.method("set_color").invoke(c);
    m.method("set_hideFlags").invoke(32);   // DontUnloadUnusedAsset: map loads throw out materials nothing in the scene uses
    return keep(m);
}
function gunDraw(from, to, state) { GUN.draw(from, to, state, fwd(G.rightHand)); }

// h = { from, dir } to aim with, default the game's right hand
function aimRay(h) {
    var start = h ? h.from : pos3(G.rightHand), dir = h ? h.dir : fwd(G.rightHand);
    // all layers, triggers included: rig hitboxes are triggers / on layers the old -129 mask dropped, so guns went through players.
    // a collider under another player's VRRig is a hitbox (hitId = that rig, matches gunTargets ids); other triggers are skipped
    if (gun.ray === undefined) gun.ray = opt(function () { return physics().class("UnityEngine.Physics").method("RaycastAll").overload("UnityEngine.Vector3", "UnityEngine.Vector3", "System.Single", "System.Int32", "UnityEngine.QueryTriggerInteraction"); }, null);
    var o0 = add3(start, mul3(dir, 0.25));
    var hits = gun.ray ? gun.ray.invoke(o0, dir, GUN.range, -1, 2) : physics().class("UnityEngine.Physics").method("RaycastAll", 4).invoke(o0, dir, GUN.range, -1);
    var best = null, bd = Infinity, bestId = null;
    var tk = gun.rigOfCol || (gun.rigOfCol = {});
    var myNet = myNetRig(), mine = [alive(G.offRig) ? G.offRig.handle.toString() : "", myNet ? myNet.handle.toString() : ""];
    for (var i = 0; hits && i < hits.length; i++) {
        var h = hits.get(i), pt = X(h.method("get_point").invoke()), d = len3(sub3(pt, start));
        if (!(d > 0.01 && d < bd)) continue;
        var col = opt(function () { return h.method("get_collider").invoke(); }, null);
        if (!col) continue;
        var ck = col.handle.toString();
        if (tk[ck] === undefined) tk[ck] = opt(function () { if (ourObj(col)) return "ours"; var r = inParent(col, C.VRRig); return alive(r) ? r.handle.toString() : ""; }, "");
        var rid = tk[ck];
        if (rid === "ours" || (rid && mine.indexOf(rid) >= 0)) continue;     // our own rig / our spawned objects
        if (!rid && opt(function () { return !!col.method("get_isTrigger").invoke(); }, false)) continue;   // buttons / zones / tag volumes
        if (!rid && d < 0.6) continue;     // own body colliders now that every layer is in the mask
        bd = d; best = pt; bestId = rid || null;
    }
    return { from: start, to: best || add3(start, mul3(dir, Math.min(30, GUN.range))), dir: dir, hitId: bestId };
}
// tag gun alone: straight out of the controller like the menu's laser, with more help (degrees) because players move a lot
function tagAim() { var a = aimRay(GUN.aim && GUN.aim(0.01)); a.assist = 20; return a; }
// skip = actor numbers to leave out
function gunTargets(skip) { return rigsNow().list.filter(function (e) { return !(skip && skip[e.actor]); }).map(function (e) { return { id: e.rig.handle.toString(), pos: rigBody(e.rig), rig: e.rig }; }); }
// the guns that aim at players (grab + grapple draw their own line when none of these are on)
function playerGunOn() { return p.tagGun || otherGunOn(); }
function otherGunOn() {
    return p.vibGun || p.slowGun || p.matGun || p.teleGun || p.prefabGun || p.rigGun || p.idGun ||
        p.followGun || p.copyGun || p.masterGun || p.untagGun || p.huntGun || p.muteGun || p.hideGun || p.inspectGun ||
        p.trackGun || p.botWearGun || p.projGun || p.launchGun || p.platGun || p.lucyGun || p.balloonGun || p.renameGun || p.rigGoneGun || p.splatPlayerGun;
}
// one gun action: errors (needs master, not in this copy...) show as a notification instead of vanishing into the log
function gunDo(name, fn) { try { fn(); return true; } catch (e) { notify(String(e && e.message || e).slice(0, 120), 3, "warning", name); return false; } }
// v3.12 guns
var gx = { plats: [], rideBy: false, projAt: 0, rigPrev: null };
function gunPlat(at) {
    var go = keep(C.GameObject.method("CreatePrimitive").invoke(3));
    tr(go).method("set_localScale").invoke([p.platGunSize, 0.04, p.platGunSize]);
    setPos(go, at);
    safe("plat col", function () { var c = GUN.color("Locked"); go.method("GetComponent", 1).invoke(core().class("UnityEngine.Renderer").type.object).method("set_material").invoke(gunMat([c[0], c[1], c[2], 1])); });
    gx.plats.push(go);
    while (gx.plats.length > p.platGunMax) { var o = gx.plats.shift(); safe("plat old", function () { C.UObject.method("Destroy", 1).invoke(o); }); }
}
function gunPlatsClear() { gx.plats.forEach(function (o) { safe("plat clear", function () { C.UObject.method("Destroy", 1).invoke(o); }); }); gx.plats = []; }
// fires once when the gun locks onto a player
function gunOnLock(pl) {
    var name = pname(pl), a0 = actor(pl), did = false;
    if (p.copyGun) {
        var m = p.copyGunMode;
        if (m === "Name" || m === "Everything") did = gunDo("Copy Gun", function () { stealName(pl); }) || did;
        if (m === "Colour" || m === "Everything") did = gunDo("Copy Gun", function () { stealColor(pl); }) || did;
        if (m === "Fit" || m === "Everything") did = gunDo("Copy Gun", function () { copyFit(pl); }) || did;
    }
    if (p.masterGun) did = gunDo("Give Master Gun", function () { setMaster(pl); }) || did;
    if (p.renameGun) did = gunDo("Rename Gun", function () { renamePlayer(pl, p.forceName); notify(name + " is now " + cleanName(p.forceName), 2, "success", "Rename Gun"); }) || did;
    if (p.untagGun) did = gunDo("Untag Gun", function () { untag(pl); }) || did;
    if (p.huntGun) did = gunDo("Hunt Target Gun", function () { huntSetTarget(pl); notify(name + " is your target", 2, "success", "Hunt Target Gun"); }) || did;
    if (p.muteGun) { if (mh.muted[a0]) delete mh.muted[a0]; else mh.muted[a0] = 1; mh.at = 0; notify((mh.muted[a0] ? "muted " : "unmuted ") + name, 2, "info", "Mute Gun"); did = true; }
    if (p.hideGun) { if (mh.hidden[a0]) delete mh.hidden[a0]; else mh.hidden[a0] = 1; mh.at = 0; notify((mh.hidden[a0] ? "hid " : "unhid ") + name, 2, "info", "Hide Gun"); did = true; }
    if (p.inspectGun) did = gunDo("Inspect Gun", function () { notify(modReport({ pl: pl, a: a0, name: name }).join("\n"), 8, "info", "Inspect Gun"); }) || did;
    if (p.trackGun) did = gunDo("Track Gun", function () { var uid = opt(function () { return str(pl.method("get_UserId").invoke()); }, ""); if (!uid) throw new Error(name + " has no user id in this room"); trkAdd(uid, name); }) || did;
    if (p.lucyGun) did = gunDo("Lucy Target Gun", function () { lucyChase(pl); }) || did;
    if (p.botWearGun) did = gunDo("Bots Wear Gun", function () { if (!BOT.list.length) throw new Error("no bots spawned"); botsWear(fitOfRig(rigOf(pl)), name + "'s fit"); }) || did;
    return did;
}
function gunRideEnd() {
    if (!gx.rideBy) return;
    gx.rideBy = false;
    if (p.followMode === "Stalk" || stk.actor >= 0) stk.actor = -1;
    if (rd.mode) rideStop();
}
function gunStep(now) {
    // tag gun alone skips players who are tagged already, so after a tag it moves on to the next one
    var tagOnly = p.tagGun && !otherGunOn();
    var g = GUN.step(playerGunOn() && input.grip(1) ? gunTargets(tagOnly && taggedNow()) : null, tagOnly ? tagAim : aimRay);
    gun.lock = null;
    if (!g) { gx.rigPrev = null; gunRideEnd(); return; }
    var hit = g.hit && g.hit.rig, locked = g.locked, newLock = g.newLock, trig = g.trigger, aim = g.aim, to = g.to;
    gx.rigPrev = p.rigGun ? add3(locked ? to : aim, [0, 0.45, 0]) : null;
    // the ID gun grabs once per lock (or tells you it missed on a trigger pull at nothing)
    if (p.idGun && (newLock || (g.pulled && !hit))) { safe("id gun", function () { idgGrab(hit); }); if (hit) GUN.fired(); }
    var lpl = gun.lock = locked ? playerOfRig(hit) : null;
    if (newLock && lpl && gunOnLock(lpl)) GUN.fired();
    // follow gun: orbit / ride / copy / stalk the locked player for as long as the lock holds
    if (p.followGun && lpl) {
        var la = actor(lpl);
        if (p.followMode === "Stalk") { if (stk.actor !== la) { stk.actor = la; stk.name = pname(lpl); } }
        else if (rd.mode !== p.followMode || rd.actor !== la) rideStart(lpl, p.followMode);
        gx.rideBy = true;
    } else gunRideEnd();
    if (g.pulled && p.platGun) { gunPlat(add3(aim, [0, 0.02, 0])); GUN.fired(); }
    if (g.pulled && p.launchGun) { setVel(mul3(norm3(sub3(locked ? to : aim, pos3(G.body))), p.launchPow)); GUN.fired(); }
    if (trig && p.projGun && now - gx.projAt >= Math.max(p.spamMs, p.projDelay)) {
        gx.projAt = now;
        var from = add3(pos3(G.rightHand), mul3(fwd(G.rightHand), 0.2)), aimAt = locked ? add3(to, [0, 0.2, 0]) : aim;
        if (gunDo("Projectile Gun", function () { launchProj(from, mul3(norm3(sub3(aimAt, from)), p.projSpeed)); })) GUN.fired();
    }
    if (!trig || now - gun.last < p.spamMs) return;
    gun.last = now;
    var fired = false, at = locked ? to : aim;
    if (p.teleGun) { teleportHeadTo(add3(at, [0, 1.6, 0])); fired = true; }
    if (p.rigGun) { rgun.at = add3(at, [0, 0.45, 0]); fired = true; }
    if (p.prefabGun) { safe("prefab gun", function () { prefabSpawn(add3(at, [0, 0.3, 0])); }); fired = true; }
    var pl = lpl;
    if (pl) {
        if (p.vibGun) { safe("vib gun", function () { vibrate(pl); }); fired = true; }
        if (p.slowGun) { safe("slow gun", function () { slow(pl); }); fired = true; }
        if (p.balloonGun) { safe("balloon gun", function () { battleHit(pl); }); fired = true; }
        if (p.splatPlayerGun) { if (gunDo("Splat Player Gun", function () { splatAt(add3(to, [0, 0.2, 0]), p.splatPlayerTo === "Only Them" ? pl : null); })) fired = true; }
        if (p.rigGoneGun) { if (gunDo("Remove Rig Gun", function () { removeRig(pl); })) fired = true; }
        if (p.matGun) { safe("mat gun", function () { setMat(pl, 1 + Math.floor(Math.random() * Math.max(1, matCount() - 1))); }); fired = true; }
    }
    if (fired) GUN.fired();
}
// ID gun: one grab per trigger pull. the user id comes from Photon (rooms that don't publish user ids give "")
function idgGrab(hit) {
    if (!hit) { notify("not aiming at a player (line turns green on one)", 2, "warning", "ID Gun"); return; }
    var pl = playerOfRig(hit);
    if (!pl) { notify("that rig has no player (bot / clone?)", 2, "warning", "ID Gun"); return; }
    var a0 = actor(pl), name = pname(pl);
    var uid = opt(function () { return str(pl.method("get_UserId").invoke()); }, "");
    if (!uid && ins.by[a0]) uid = ins.by[a0].uid || "";
    if (!uid) { notify(name + " has no user id: this room doesn't publish them", 3, "warning", "ID Gun"); return; }
    var label = name + "  (" + uid.slice(0, 16) + ")";
    if (!IDG.map[label]) { IDG.map[label] = { uid: uid, name: name }; IDG_OPTS.push(label); }
    p.idPick = label;
    console.log("[id gun] " + name + "  actor " + a0 + "  user " + uid);
    notify(name + ": " + uid, 5, "success", "ID Gun");
}
function idgSel() {
    var e = IDG.map[p.idPick];
    if (!e) throw new Error("no id picked: use the ID Gun on a player first");
    return e;
}

// ------------------------------------------------------------------------------------------
// movement
// ------------------------------------------------------------------------------------------
var mv = { speed: false, armGoal: 1, armNow: 1, clip: false, platL: null, platR: null, ghost: false, invis: false, prevA: false, prevB: false, tagReach: false };
// off remembers which colliders were on, and only those come back: the game keeps some off on purpose, and ones whose map got
// hidden meanwhile aren't found by a second search
function setColliders(on) {
    var s = mv.cols; mv.cols = null;
    if (s) {
        s.on.forEach(function (i) { safe("col", function () { var c = s.arr.get(i); if (alive(c)) c.method("set_enabled").invoke(true); }); });
        refFree(s.ref);
    }
    if (on) return;
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(physics().class("UnityEngine.Collider").type.object);
    mv.cols = { arr: arr, ref: new Il2Cpp.Object(arr.handle).ref(false), on: [] };
    for (var i = 0; i < arr.length; i++) safe("col", function () { var c = arr.get(i); if (c.method("get_enabled").invoke()) { c.method("set_enabled").invoke(false); mv.cols.on.push(i); } });
}
function makePlat(hand) {
    var go = keep(C.GameObject.method("CreatePrimitive").invoke(3));
    tr(go).method("set_localScale").invoke([0.28, 0.02, 0.28]);
    var at = pos3(hand);
    setPos(go, [at[0], at[1] - 0.08, at[2]]);
    return go;
}
// keeps your head where it is: plain scaling starts at the playspace floor and puts you in the ground or a ceiling
function armsTo(s) {
    var head = pos3(G.head);
    tr(G.player).method("set_localScale").invoke(mul3(G.base.scale, s));
    setPos(G.player, add3(pos3(G.player), sub3(head, pos3(G.head))));
    mv.armNow = s;
}
function armsStep(dt) {
    // waits for the menu to close, so dragging the slider can't shove your hands into something
    if (!(globalThis.__imguiOpen && globalThis.__imguiOpen())) mv.armGoal = p.longArms ? p.armSize : 1;
    var left = mv.armGoal - mv.armNow;
    if (sizeOwnsScale()) mv.armNow = mv.armGoal;   // the size changer sets the scale (arm size included)
    else if (left) armsTo(Math.abs(left) < 0.02 ? mv.armGoal : mv.armNow + left * Math.min(1, dt * 8));   // eased: a jump in one frame launches you
    else if (mv.armNow !== 1) tr(G.player).method("set_localScale").invoke(mul3(G.base.scale, mv.armNow));
}
function movementStep(dt) {
    // fly
    if (p.fly && btnHeld(p.flyBtn)) {
        setPos(G.player, add3(pos3(G.player), mul3(fwd(G.head), p.flySpeed * dt)));
        G.rb.method("set_velocity").invoke([0, 0, 0]);
    }
    // speed
    if (p.speed) { G.player.field("maxJumpSpeed").value = p.maxJump; G.player.field("jumpMultiplier").value = p.jumpMult; mv.speed = true; }
    else if (mv.speed) { G.player.field("maxJumpSpeed").value = G.base.maxJump; G.player.field("jumpMultiplier").value = G.base.jump; mv.speed = false; }
    // long arms (old builds scale the player transform)
    armsStep(dt);
    // platforms
    if (p.platforms && input.grip(0)) { if (!alive(mv.platL)) mv.platL = makePlat(G.leftHand); } else if (mv.platL) { lmKillAll([mv.platL]); mv.platL = null; }
    if (p.platforms && input.grip(1) && !playerGunOn() && !p.grabGun && !p.grapple) { if (!alive(mv.platR)) mv.platR = makePlat(G.rightHand); } else if (mv.platR) { lmKillAll([mv.platR]); mv.platR = null; }
    // noclip
    var clip = p.noclip && btnHeld(p.clipBtn);
    if (clip !== mv.clip) { setColliders(!clip); mv.clip = clip; }
    // ghost / invis
    var a = !!input.primary(1), b = !!input.secondary(1);
    if (p.ghost && a && !mv.prevA) mv.ghost = !mv.ghost;
    if (p.invis && b && !mv.prevB) mv.invis = !mv.invis;
    mv.prevA = a; mv.prevB = b;
    if (!p.ghost) mv.ghost = false;
    if (!p.invis) mv.invis = false;
    if (!park.on) {
        var held = mv.ghost || mv.invis;
        if (held !== mv.rigOff) { modRigs().forEach(function (r) { r.method("set_enabled").invoke(!held); }); mv.rigOff = held; }
        if (mv.invis) modRigs().forEach(function (r) { setPos(r, add3(pos3(G.player), [0, -80, 0])); });
    }
    // tag reach / no tag freeze
    if (p.tagReach) {
        safe("reach", function () { if (G.base.tagDist !== null) G.tagger.field("maxTagDistance").value = p.tagReachDist; if (G.base.tagCool !== null) G.tagger.field("tagCooldown").value = 0; });
        mv.tagReach = true;
    } else if (mv.tagReach) {
        safe("reach off", function () { if (G.base.tagDist !== null) G.tagger.field("maxTagDistance").value = G.base.tagDist; if (G.base.tagCool !== null) G.tagger.field("tagCooldown").value = G.base.tagCool; });
        mv.tagReach = false;
    }
    if (p.noTagFreeze) safe("nofreeze", function () { G.player.field("disableMovement").value = false; });
}

// ------------------------------------------------------------------------------------------
// spam loops
// ------------------------------------------------------------------------------------------
var sp = { tag: 0, vib: 0, slow: 0, mat: 0, matAll: 0, inf: 0, infOn: false, rgb: 0, tap: 0, tagSnd: 0, matI: 0, aura: 0, reach: 0 };
function due(k, now, ms) { if (now - sp[k] < ms) return false; sp[k] = now; return true; }
function spamStep(now) {
    var ms = Math.max(100, p.spamMs);
    if (!inRoom()) return;
    if (p.spamTag && !tq.list.length && due("tag", now, ms)) {
        if (isMaster() && alive(infList())) safe("spam untag", untagAll);
        safe("spam tag", function () { tagAllStart(true); });
    }
    if (p.tagAura && !tq.list.length && due("aura", now, 200)) {
        var me = pos3(G.body);
        var near = others().filter(function (pl) { var r = rigOf(pl); return r && !isTagged(pl) && len3(sub3(rigBody(r), me)) < p.auraRange; });
        if (near.length) { if (isMaster()) near.forEach(function (pl) { safe("aura", function () { masterTag(pl); }); }); else tagStart(near); }
    }
    // most copies have no max tag distance to raise: tag whoever is in reach of a hand instead
    if (p.tagReach && G.base.tagDist === null && !tq.list.length && due("reach", now, 500)) safe("tag reach", function () {
        var hands = [pos3(G.leftHand), pos3(G.rightHand)];
        others().forEach(function (pl) {
            var r = rigOf(pl); if (!r || isTagged(pl)) return;
            var b = rigBody(r);
            if (hands.some(function (h) { return len3(sub3(b, h)) < p.tagReachDist; }) && gameCanTag(pl)) tagNow(pl);
        });
    });
    if ((p.vibAura || p.slowAura || p.matAura) && due("vaura", now, ms)) safe("auras", function () {
        var me = pos3(G.body);
        others().forEach(function (pl) {
            var r = rigOf(pl); if (!r || len3(sub3(rigBody(r), me)) >= p.auraRange) return;
            if (p.vibAura) vibrate(pl);
            if (p.slowAura) slow(pl);
            if (p.matAura) setMat(pl, p.matIdx, true);
        });
    });
    if (p.vibSpam && due("vib", now, ms)) safe("vib spam", function () { everyone(vibrate); });
    if (p.slowSpam && due("slow", now, ms)) safe("slow spam", function () { everyone(slow); });
    if (p.matSpam !== "Off" && due("mat", now, ms)) safe("mat spam", function () {
        var n = Math.max(2, matCount());
        if (p.matSpam === "Cycle") sp.matI = (sp.matI + 1) % n;
        else if (p.matSpam === "Random") sp.matI = Math.floor(Math.random() * n);
        else sp.matI = sp.matI ? 0 : Math.max(1, p.matIdx);
        setMat(null, sp.matI, true);
    });
    if (p.matAllSpam && due("matAll", now, ms)) safe("mat all spam", function () { var n = Math.max(2, matCount()); everyone(function (pl) { setMat(pl, Math.floor(Math.random() * n), true); }); });
    if (p.infMatSpam && isMaster() && due("inf", now, ms)) safe("infection mat spam", function () {
        sp.infOn = !sp.infOn;
        if (sp.infOn) others().forEach(function (pl) { masterTag(pl); }); else untagAll();
    });
    if (p.rgb && due("rgb", now, Math.max(ms, 200))) safe("rgb", function () { var c = hsv((now / 3000) % 1); setColor(c[0], c[1], c[2]); });
    if (p.tapSpam && due("tap", now, ms)) safe("tap spam", function () { tapSound(p.tapRandom ? Math.floor(Math.random() * 100) : p.tapIdx); });
    if (p.tagSndSpam && due("tagSnd", now, ms)) safe("tag sound spam", function () { tagSound(Math.floor(Math.random() * 10)); });
}
// the game's own rule for the mode you're in. renamed or takes another player type: only while you're it
function gameCanTag(pl) {
    var m = mgr(), f = m && findM(m.class, "LocalCanTag", 2);
    return f && f.parameters[0].type.name === "Photon.Realtime.Player" ? !!f.bind(m).invoke(localP(), pl) : isTagged(localP());
}
function afkStep() { if (!p.antiAfk) return; safe("afk", function () { var c = staticInstance(C.PNC); if (c) c.field("disableAFKKick").value = true; }); }

// ------------------------------------------------------------------------------------------
// frame / cleanup / ui
// ------------------------------------------------------------------------------------------
var lastT = Date.now(), afkAt = 0;
// room changes: Photon tears down every networked rig and the scene objects get rebuilt. anything cached from
// the old room (rigs, players, singletons, parked rig) is stale, so drop it all and stay quiet while it settles
var trans = { key: null, quietUntil: 0, changes: 0, stAt: 0, st: undefined };
function roomKey() {
    if (!inRoom()) return "none";
    return opt(function () { return str(room().method("get_Name").invoke()); }, "?");
}
// actor numbers are reused in every room: anything remembered per number would hit whoever has it next
function forgetActors() {
    var me = opt(function () { return actor(localP()); }, -1);
    FB.until = {}; FB.fresh = {}; FB.cnt = {}; FB.scnt = {}; FB.me = me;
    if (FB.cm) { FB.cm.blocked.writeByteArray(new ArrayBuffer(4096)); FB.cblk = {}; FB.cwin = 0; }
    LD.cnt = {}; LD.sec = {}; LD.toldAt = {}; LD.hit = null;
    SH.saved.splice(0).forEach(function (r) { try { r.free(); } catch (e) {} });
    SH.pend = {}; SH.keep = {}; SH.lastBy = {}; SH.by = -1; SH.hitAt = 0; SH.me = me;
    am.was = false; am.fight = {}; am.pauseUntil = 0;
    mh.muted = {}; mh.hidden = {}; ra.sent = {}; pg.by = {};
}
function onRoomChange(now) {
    safe("forget actors", forgetActors);
    trans.changes++; trans.quietUntil = now + 4000; pg.graceUntil = now + 15000;
    safe("transition", function () {
        try { unpark(); } catch (e) {}
        tq.list = []; tq.i = 0; tj = null; gun.lock = null; tjSeen.at = 0;
        siCache = {}; mgrCache.t = 0; mgrCache.m = null;
        rigMap.at = 0; rigMap.list = []; rigMap.byActor = {};
        Object.keys(matOv).forEach(function (k) { if (k !== "me") delete matOv[k]; });
        info.players = []; info.at = 0;
        proj.list = null; proj.at = 0; proj.rq = [];
        cl.prefab = null; pf.alive = [];
        at.on = false; at.rig = null; rd.mode = ""; rd.rig = null; rgun.at = null; rgun.rig = null; bt2.rig = null; chamsOff(); nameTagsOff(); espClear(); floatTagsOff(); hearOff(); gun.rigOfCol = null; own.by = ""; own.rig = null;
        grab.obj = null; grab.view = null; ins.by = {}; ins.master = -1;
        colJob = null; for (var skk in sk.map) { try { C.UObject.method("Destroy", 1).invoke(sk.map[skk].go); } catch (e) {} } sk.map = {}; rbz.scanning = false;
        stk.actor = -1; ang.actor = -1; echo.actor = -1; echo.buf = []; drift = {}; dead.seen = {}; dead.wait = [];
        b2.lag.frozen = false; b2.seen = null; muteHideReset();
        try { var sv = b2.spazSaved; for (var spk in sv) if (sv[spk].r.handle.equals(G.offRig.handle)) setV(sv[spk].r.field(sv[spk].n).value.field("trackingPositionOffset").value, sv[spk].v[0], sv[spk].v[1], sv[spk].v[2]); } catch (e) {}
        b2.spazSaved = {}; b2.spazOn = false;
        try { p.tracers && Object.keys(rg.tr).forEach(function (k) { try { C.UObject.method("Destroy", 1).invoke(rg.tr[k].go); } catch (e) {} delete rg.tr[k]; }); } catch (e) {}
        pg.cnt = {}; pg.floodSec = {}; pg.blockUntil = {};
        // the offline rig survives the room change: put it back before forgetting the saved values
        try { if (rg.headWas) { var w = rg.headWas[0]; setV(G.offRig.field("head").value.field("trackingRotationOffset").value, w[0], w[1], w[2]); } } catch (e) {}
        try { if (rg.handsWas) ["leftHand", "rightHand"].forEach(function (n, i) { var w2 = rg.handsWas[0][i]; setV(G.offRig.field(n).value.field("trackingPositionOffset").value, w2[0], w2[1], w2[2]); }); } catch (e) {}
        try { if (rg.below || mv.rigOff) G.offRig.method("set_enabled").invoke(true); } catch (e) {}
        mv.rigOff = false; rg.below = false; rg.headWas = null; rg.handsWas = null;
    });
    log("room change (" + trans.key + "): caches cleared, paused 4 s");
}
// the game reloaded its scene: new player, new map. what the mods below remember is about the old one, so they'd think they're
// still applied. forget it and they set themselves up again
function sceneReset() {
    if (mv.clip) { setColliders(true); mv.clip = false; }
    mv.platL = mv.platR = null;
    mx.slip = "Off"; mx.slipSaved = null; vis = { bright: false, saved: null, sky: "Off", skySaved: null };
    b2.froze = false; v315.zg = false; tv.mode = "Normal"; tv.base = null; HK.speed = "Game"; HK.orig = {};
    ssRestore(); ss.cur = "Off"; ss.arr = null; ss.ref = refFree(ss.ref);
    (wx.lmTex || []).forEach(function (t) { t.v.forEach(refFree); }); refFree(wx.lmNone);
    wx.tod = -1; wx.mult = null; wx.rain = "Game"; wx.cycle = null; wx.lm = "Game"; wx.lmTex = null; wx.lmNone = null;
    snowRestore(); voidOff(); surfOff(); colOff();
    if (SZ.on || SZ.zone) sizeOff();
    log("scene reloaded: mods set up again");
}
// ==========================================================================================
// v3.0 extras: anti tag, rig control (orbit / ride / copy, rig gun, body mods), clone recorder, map teleports,
// waypoints, movement extras, visuals, room tools (kick, game mode, rejoin, lobby hop)
// ==========================================================================================
function netRigOnly() { var n = myNetRig(); return n && !n.handle.equals(G.offRig.handle) ? n : null; }
function rigBusy() { return park.on || rg.below || mv.ghost || mv.invis; }
function C4(c) { return [c.field("r").value, c.field("g").value, c.field("b").value, c.field("a").value]; }
// keep the networked rig's head and hands moving like yours while the plugin drives its position
function copyPose(dst) {
    MAPS.forEach(function (n) {
        var src = G.offRig.field(n).value.field("rigTarget").value, d = dst.field(n).value.field("rigTarget").value;
        d.method("set_localPosition").invoke(src.method("get_localPosition").invoke());
        d.method("set_localRotation").invoke(src.method("get_localRotation").invoke());
    });
}
// one owner of the networked rig at a time: whoever holds it switches its script off and places it
var own = { by: "", rig: null };
function rigTake(who) {
    var n = netRigOnly(); if (!n) return null;
    if (own.by !== who || !own.rig || !own.rig.handle.equals(n.handle)) { n.method("set_enabled").invoke(false); own.by = who; own.rig = n; }
    return n;
}
function rigFree(who) { if (own.by === who) { safe("rig free", function () { if (own.rig) own.rig.method("set_enabled").invoke(true); }); own.by = ""; own.rig = null; } }

// ---- rig silhouettes (v3.13.1): see-through copies of your own gorilla, all local (nobody else sees them).
//   home = on you, where your rig would normally be, whenever it isn't: a rig mod moved / turned your networked rig
//          (rig gun, orbit / ride, anti tag, body) or your own rig is frozen away (ghost, invis, below, tag park)
//   gun  = rig gun preview: where your body lands if you fire now
// each copy is a second SkinnedMeshRenderer on your rig's own mesh, skinned to a mirror of its bones that copies
// their pose every frame (old copies strip SkinnedMeshRenderer.BakeMesh, so no baking). a pivot transform moves it
var gs = { src: null, srcFor: "", g: {}, awaySince: 0, ok: true, poseAt: 0, pose: null, cal: null, calAt: 0 };
function Q4(v) { return [v.field("x").value, v.field("y").value, v.field("z").value, v.field("w").value]; }
function qMul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
function qConj(a) { return [-a[0], -a[1], -a[2], a[3]]; }
function qVec(q, v) { var r = qMul(qMul(q, [v[0], v[1], v[2], 0]), qConj(q)); return [r[0], r[1], r[2]]; }
function qYaw(deg) { var h = deg * Math.PI / 360; return [0, Math.sin(h), 0, Math.cos(h)]; }
function rotY(deg, v) { var a = deg * Math.PI / 180, c = Math.cos(a), s0 = Math.sin(a); return [v[0] * c + v[2] * s0, v[1], -v[0] * s0 + v[2] * c]; }
function yawOf(f) { return Math.atan2(f[0], f[2]) * 180 / Math.PI; }
// your rig's skin: mesh, bones, each bone's parent (index in the bone list, -1 = a root bone)
function ghostSrc(rig) {
    var k = rig.handle.toString();
    if (gs.src && gs.srcFor === k && alive(gs.src.smr) && alive(gs.src.mesh)) return gs.src;
    gs.src = null; gs.srcFor = k;
    var S = core().class("UnityEngine.SkinnedMeshRenderer");
    var smr = fieldOf(rig, ["mainSkin"]);
    if (!alive(smr)) smr = opt(function () { return rig.method("GetComponentInChildren", 2).invoke(S.type.object, true); }, null);
    if (!alive(smr)) smr = opt(function () { return rig.method("GetComponentInChildren", 1).invoke(S.type.object); }, null);
    if (!alive(smr)) throw new Error("your rig has no skinned mesh to copy");
    var mesh = smr.method("get_sharedMesh").invoke(), arr = smr.method("get_bones").invoke();
    if (!alive(mesh) || !arr || !arr.length) throw new Error("your rig's skin has no mesh / bones");
    var bones = [], byH = {};
    for (var i = 0; i < arr.length; i++) { var b = arr.get(i); bones.push(b); if (alive(keep(b))) byH[b.handle.toString()] = i; }
    var par = bones.map(function (b) {
        if (!alive(b)) return -1;
        var pr = b.method("get_parent").invoke();
        var j = alive(pr) ? byH[pr.handle.toString()] : undefined;
        return j === undefined ? -1 : j;
    });
    var rb = smr.method("get_rootBone").invoke(), rootIdx = alive(rb) && byH[rb.handle.toString()] !== undefined ? byH[rb.handle.toString()] : 0;
    var subs = opt(function () { return mesh.method("get_subMeshCount").invoke(); }, 1);
    gs.src = { smr: smr, mesh: mesh, bones: bones, par: par, rootIdx: rootIdx, subs: Math.max(1, subs) };
    return gs.src;
}
// the source pose, read once per frame and shared by every copy: roots in world space, the rest local
function ghostPose(src, now) {
    if (gs.pose && gs.poseAt === now) return gs.pose;
    var pose = src.bones.map(function (b, i) {
        if (!alive(b)) return null;
        var t = b;
        if (src.par[i] < 0) return { w: true, p: t.method("get_position").invoke(), r: t.method("get_rotation").invoke(), s: t.method("get_lossyScale").invoke() };
        return { w: false, p: t.method("get_localPosition").invoke(), r: t.method("get_localRotation").invoke() };
    });
    gs.pose = pose; gs.poseAt = now;
    return pose;
}
function ghostObj(kind, src) {
    var g = gs.g[kind];
    if (g && g.src === src && alive(g.pivot) && alive(g.skin) && alive(g.mat)) return g;
    if (g) ghostKill(kind);
    var GO = C.GameObject, T = core().class("UnityEngine.Transform");
    function mk(name) { var o = keep(GO.alloc()); o.method(".ctor", 1).invoke(Il2Cpp.string(name)); return o; }
    var pv = mk("gtc_ghost_" + kind), ptr = keep(tr(pv));
    var mir = src.bones.map(function (b, i) { return keep(tr(mk("gtc_ghost_" + kind + "_b" + i))); });
    mir.forEach(function (m, i) {
        m.method("SetParent", 2).invoke(src.par[i] >= 0 ? mir[src.par[i]] : ptr, false);
        if (src.par[i] >= 0 && alive(src.bones[i])) safe("ghost bone scale", function () { m.method("set_localScale").invoke(src.bones[i].method("get_localScale").invoke()); });
    });
    var sk = mk("gtc_ghost_" + kind + "_skin");
    tr(sk).method("SetParent", 2).invoke(ptr, false);
    var smr = sk.method("AddComponent", 1).invoke(core().class("UnityEngine.SkinnedMeshRenderer").type.object);
    smr.method("set_sharedMesh").invoke(src.mesh);
    smr.method("set_bones").invoke(Il2Cpp.array(T, mir));
    setRootBone(smr, mir[src.rootIdx]);
    safe("ghost offscreen", function () { smr.method("set_updateWhenOffscreen").invoke(true); });
    var mat = gunMatNew([1, 1, 1, 0.25]), mats = [];
    for (var i = 0; i < src.subs; i++) mats.push(mat);
    var setMats = findM(smr.class, "set_materials", 1);
    if (setMats && src.subs > 1) setMats.bind(smr).invoke(Il2Cpp.array(core().class("UnityEngine.Material"), mats));
    else smr.method("set_material").invoke(mat);
    safe("ghost shadows", function () { smr.method("set_shadowCastingMode").invoke(0); smr.method("set_receiveShadows").invoke(false); });
    safe("dontdestroy", function () { C.UObject.method("DontDestroyOnLoad").invoke(pv); });
    g = gs.g[kind] = { src: src, pivot: pv, ptr: ptr, mir: mir, skin: sk, mat: mat, ck: "", on: true };
    ghostShow(g, false);
    return g;
}
function ghostShow(g, on) { if (g.on === on) return; g.on = on; safe("ghost show", function () { g.pivot.method("SetActive").invoke(on); }); }
function ghostKill(kind) {
    var g = gs.g[kind]; if (!g) return;
    [g.pivot, g.mat].forEach(function (o) { try { if (alive(o)) C.UObject.method("Destroy", 1).invoke(o); } catch (e) {} });
    delete gs.g[kind];
}
function ghostsClear() { Object.keys(gs.g).forEach(ghostKill); gs.src = null; gs.pose = null; }
function ghostsHide() { for (var k in gs.g) ghostShow(gs.g[k], false); }
// pose the copy like your rig with world point `src` at `dst`, turned by quaternion q around it
function ghostPlace(kind, sk, srcPt, dst, q, colName, now) {
    var g = ghostObj(kind, sk), pose = ghostPose(sk, now);
    var c = GUN.color(colName), col = [c[0], c[1], c[2], p.ghostAlpha];
    var ck = col.map(function (x) { return x.toFixed(2); }).join(",");
    if (g.ck !== ck) { g.ck = ck; g.mat.method("set_color").invoke(col); }
    // Keep the container at identity. Some copies (notably Starseed) resolve a
    // skinned rig's root bones in a different transform space; moving the parent
    // after assigning world-space root poses can collapse the rendered copy to 0,0.
    g.ptr.method("set_position").invoke([0, 0, 0]); g.ptr.method("set_rotation").invoke([0, 0, 0, 1]);
    for (var i = 0; i < pose.length; i++) {
        var ps = pose[i], m = g.mir[i]; if (!ps) continue;
        if (ps.w) { m.method("set_position").invoke(add3(dst, qVec(q, sub3(X(ps.p), srcPt)))); m.method("set_rotation").invoke(qMul(q, Q4(ps.r))); m.method("set_localScale").invoke(ps.s); }
        else { m.method("set_localPosition").invoke(ps.p); m.method("set_localRotation").invoke(ps.r); }
    }
    ghostShow(g, true);
}
function ghostStep(now) {
    if (!p.rigGhost || !gs.ok) { ghostsHide(); return; }
    var want = {};
    // the rig that is "you": in a room your networked rig (the one that follows you), offline the offline rig
    var rig = netRigOnly() || G.offRig;
    if (gs.cal && now - gs.calAt < 200 && !p.rigGun && gs.cal.rig === rig.handle.toString() && rig.method("get_enabled").invoke()) { gs.awaySince = 0; gs.told = 0; ghostsHide(); return; }
    var me = pos3(G.head), camYaw = yawOf(fwd(G.head));
    var root = pos3(rig), rq = Q4(tr(rig).method("get_rotation").invoke());
    var rh = opt(function () { return X(rig.field("head").value.field("rigTarget").value.method("get_position").invoke()); }, root);
    // away = a mod switched that rig's script off and it isn't where / turned how it normally sits on you
    var away = false;
    if (!rig.method("get_enabled").invoke()) {
        var expect = qYaw(camYaw + (gs.cal ? gs.cal.yaw : 0)), dq = qMul(rq, qConj(expect));
        var ang = 2 * Math.acos(Math.min(1, Math.abs(dq[3]))) * 180 / Math.PI;
        away = len3(sub3(rh, me)) > 0.6 || ang > 25;
    }
    // frozen (ghost / invis / below / tag parking) vs a rig mod holding it (rig gun, orbit / ride, follow, anti tag, body)
    var why = !away ? "" : rigBusy() ? (p.ghostHome ? "home" : "") : (p.ghostReal ? "real" : "");
    // calibration: while the rig IS on you, remember where its root sits relative to your head (in your head's yaw
    // frame) and how it's turned. the copy goes back to exactly that spot when the rig is away
    if (!away) {
        gs.awaySince = 0; gs.calAt = now;
        gs.cal = { rel: rotY(-camYaw, sub3(root, me)), yaw: yawOf(fwd(rig)) - camYaw, rig: rig.handle.toString() };
        gs.told = 0;
    } else if (!gs.awaySince) gs.awaySince = now;
    if (why && now - gs.awaySince > 250) {
        var cal = gs.cal || { rel: [0, -0.55, -0.05], yaw: 0 };
        if (!gs.told) { gs.told = 1; log("silhouettes: " + (rig === G.offRig ? "offline" : "networked") + " rig, " + why + ", calibrated " + (gs.cal ? cal.rel.map(function (v) { return v.toFixed(2); }).join(",") : "NO (default)")); }
        want.home = { src: root, dst: add3(me, rotY(camYaw, cal.rel)), q: qMul(qYaw(camYaw + cal.yaw), qConj(rq)), col: why === "real" ? p.ghostColReal : p.ghostColHome };
    }
    // gun: rig gun preview while aiming it
    if (p.ghostGun && p.rigGun && gx.rigPrev) want.gun = { src: root, dst: gx.rigPrev, q: [0, 0, 0, 1], col: p.ghostColGun };
    var kinds = Object.keys(want);
    for (var k in gs.g) if (!want[k]) ghostShow(gs.g[k], false);
    if (!kinds.length) return;
    try {
        var sk = ghostSrc(rig);
        kinds.forEach(function (k2) { var w = want[k2]; ghostPlace(k2, sk, w.src, w.dst, w.q, w.col, now); });
    } catch (e) {
        gs.ok = false; ghostsHide();
        log("silhouettes: " + (e && e.stack || e));
        notify("rig silhouettes off: " + String(e && e.message || e).slice(0, 100), 4, "warning", "Silhouettes");
    }
}

// ---- anti tag
var at = { on: false, rig: null, told: 0 };
function antiTagStep(now) {
    var want = false;
    if (p.antiTag && !colJob && !rigBusy() && !opt(function () { return isTagged(localP()); }, false)) {
        var me = rigBody(G.offRig), lim = at.on ? p.antiTagDist + 1.5 : p.antiTagDist;
        for (var i = 0; i < info.players.length && !want; i++) {
            var e = info.players[i]; if (!e.tagged) continue;
            var r = rigOf(e.pl); if (r && len3(sub3(rigBody(r), me)) < lim) want = true;
        }
    }
    if (want) {
        var n = rigTake("antitag"); if (!n) return;
        if (!at.on) { at.on = true; if (now - at.told > 6000) { at.told = now; notify("tagger close, dodging", 2, "warning", "Anti Tag"); } }
        var me2 = pos3(G.player); setPos(n, [me2[0], me2[1] - 40, me2[2]]);
    } else if (at.on) { rigFree("antitag"); at.on = false; }
}

// ---- orbit / ride / copy a player
var rd = { mode: "", actor: -1, name: "", rig: null, t: 0 };
function rideStart(pl, mode) { rd.mode = mode; rd.actor = actor(pl); rd.name = pname(pl); rd.t = 0; notify(mode + ": " + rd.name, 3, "info", "Rig"); }
function rideStop() { rd.mode = ""; rigFree("ride"); }
function rideStep(dt) {
    if (!rd.mode || at.on || colJob) return;
    var tgt = rigsNow().byActor[rd.actor];
    if (!tgt) { notify(rd.name + " is gone", 3, "info", "Rig"); rideStop(); return; }
    var n = rigTake("ride"); if (!n) return;
    var b = rigBody(tgt), pos;
    if (rd.mode === "Orbit") { rd.t += dt * p.orbitSpeed; pos = [b[0] + Math.cos(rd.t) * p.orbitRadius, b[1] + 0.2, b[2] + Math.sin(rd.t) * p.orbitRadius]; }
    else if (rd.mode === "Ride") pos = add3(b, [0, 0.95, 0]);
    else pos = b;
    setPos(n, pos);
    if (rd.mode === "Copy") tr(n).method("set_rotation").invoke(tr(tgt).method("get_rotation").invoke());
    copyPose(n);
}

// ---- rig gun
var rgun = { at: null, rig: null };
function rigGunStep() {
    if (!p.rigGun) { rgun.at = null; rigFree("riggun"); return; }
    if (!rgun.at || at.on || rd.mode || colJob) return;
    var n = rigTake("riggun"); if (!n) return;
    setPos(n, rgun.at); copyPose(n);
}

// ---- body mods (helicopter / flips)
var bt2 = { rig: null, t: 0 };
function bodyStep(dt) {
    if (p.bodyMod === "Off" || rigBusy() || at.on || rd.mode || rgun.at) { rigFree("body"); return; }
    var n = rigTake("body"); if (!n) return;
    bt2.t += dt;
    var yaw = X(tr(G.offRig).method("get_eulerAngles").invoke())[1];
    var e = p.bodyMod === "Helicopter" ? [0, yaw + (bt2.t * 900) % 360, 0] : p.bodyMod === "Upside Down" ? [0, yaw, 180] : p.bodyMod === "Lay Down" ? [-90, yaw, 0] : [0, yaw + 180, 0];
    setPos(n, pos3(G.offRig));
    tr(n).method("set_eulerAngles").invoke(e);
    copyPose(n);
}

// ---- portals: map teleports, lobby hop
var MAPRX = { Forest: /tree exit/i, City: /city front/i, Cave: /- cave/i, Canyon: /canyon/i, Mountain: /mountain/i, Clouds: /- clouds$/i };
function portal(mapName) {
    var K = tryClass(["GorillaNetworking.GorillaNetworkJoinTrigger", "GorillaNetworkJoinTrigger"]);
    if (!K) throw new Error("no join portals in this copy");
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(K.type.object), rx = MAPRX[mapName], hit = null, names = [];
    for (var i = 0; i < arr.length; i++) { var go = arr.get(i).method("get_gameObject").invoke(), n = str(go.method("get_name").invoke()); names.push(n); if (!hit && rx.test(n)) hit = go; }
    if (!hit) throw new Error("no " + mapName + " portal (have: " + names.join(", ") + ")");
    var ColK = tryClass(["UnityEngine.Collider"], [physics(), core()]);
    var col = ColK ? opt(function () { return goComp(hit, ColK); }, null) : null;
    return col ? X(col.method("get_bounds").invoke().method("get_center").invoke()) : pos3(hit);
}
function goMap(mapName) { teleportHeadTo(portal(mapName)); notify("going to " + mapName, 2, "info", "Teleports"); }
var hop = { on: false, phase: "", at: 0, tries: 0, since: 0 };
function hopStart() { hop.on = true; hop.tries = 0; hop.phase = "check"; hop.at = 0; notify("lobby hop: looking for " + p.hopMin + "+ players on " + p.mapSel, 3, "info", "Room"); }
function hopStep(now) {
    if (!hop.on || now < hop.at) return;
    var inR = inRoom(), st = netState();
    if (hop.phase === "check") {
        if (inR) {
            var n = Number(room().method("get_PlayerCount").invoke());
            if (n >= p.hopMin) { hop.on = false; notify("found a room with " + n + " players", 4, "success", "Room"); return; }
            if (++hop.tries > 12) { hop.on = false; notify("lobby hop gave up after 12 rooms", 4, "warning", "Room"); return; }
            leaveRoom(); hop.phase = "wait"; hop.at = now + 2500; return;
        }
        hop.phase = "wait";
    }
    if (hop.phase === "wait") { if (/ConnectedToMaster|JoinedLobby/.test(st)) hop.phase = "out"; else { hop.at = now + 1000; return; } }
    if (hop.phase === "out" || hop.phase === "in") {
        // a throw here used to retry the scene search every frame, forever
        try { var c = portal(p.mapSel); } catch (e) { hop.on = false; notify("lobby hop stopped: " + String(e && e.message || e).slice(0, 100), 5, "warning", "Room"); return; }
    }
    if (hop.phase === "out") { teleportHeadTo(add3(c, [0, 12, 0])); hop.phase = "in"; hop.at = now + 400; return; }
    if (hop.phase === "in") { markIntent(); teleportHeadTo(c); hop.phase = "joining"; hop.since = now; hop.at = now + 1000; return; }
    if (hop.phase === "joining") {
        if (inR) { hop.phase = "check"; hop.at = now + 5000; }
        else if (now - hop.since > 12000) { hop.phase = "out"; }
        else hop.at = now + 1000;
    }
}

// ---- auto rejoin
var rj = { last: "", wasIn: false, pending: false, at: 0, tries: 0, intentUntil: 0 };
// shared with gtag_anticheat.js / gtag_pcbots.js: "the plugin asked for this leave / disconnect / join"
function markIntent() { rj.intentUntil = Date.now() + 10000; globalThis.__gtcIntentUntil = rj.intentUntil; }
function netState() { return opt(function () { return String(pn("get_NetworkClientState")); }, "?"); }
function rejoinStep(now) {
    var rk = trans.key, inR = rk && rk !== "none";
    if (inR && rk !== "?") { rj.last = rk; rj.pending = false; rj.tries = 0; }
    if (p.autoRejoin && !hop.on && !inR && rj.wasIn && rj.last && now > rj.intentUntil && !rj.pending) {
        rj.pending = true; rj.at = now + 4000; notify("dropped from " + rj.last + ", rejoining", 3, "warning", "Room");
    }
    rj.wasIn = inR;
    if (!rj.pending || now < rj.at) return;
    if (!p.autoRejoin || inR) { rj.pending = false; return; }
    if (++rj.tries > 8) { rj.pending = false; notify("couldn't rejoin " + rj.last, 4, "warning", "Room"); return; }
    var st = netState();
    if (/ConnectedToMaster|JoinedLobby/.test(st)) { rj.at = now + 8000; safe("rejoin", function () { joinCode(rj.last); }); }
    else if (/Disconnected|PeerCreated/.test(st)) { rj.at = now + 7000; markIntent(); safe("rejoin connect", function () { pn("ConnectUsingSettings", []); }); }
    else rj.at = now + 1500;
}

// ---- room tools (master)
function kick(pl) {
    if (!isMaster()) throw new Error("needs master");
    var m = findM(C.PN, "CloseConnection", 1); if (!m) throw new Error("no PhotonNetwork.CloseConnection in this copy");
    // PUN 2.40: the sender needs EnableCloseConnection on, and so does the RECEIVER, whose game ignores the kick
    // event unless its own flag is on (off by default, and these copies never turn it on). So this only removes
    // players whose game allows kicks
    try { C.PN.field("EnableCloseConnection").value = true; } catch (e) {}
    var ok = m.invoke(pl), name = pname(pl), a0 = actor(pl);
    if (ok === false) { notify("kick refused for " + name + " (lost master?)", 3, "warning", "Room"); return; }
    notify("kick sent to " + name + ". their game may ignore it (PUN kicks are off by default)", 4, "info", "Room");
    setTimeout(function () { mainThread(function () { safe("kick check", function () {
        var still = others().some(function (q) { return actor(q) === a0; });
        notify(still ? name + " ignored the kick (their game doesn't allow PUN kicks)" : name + " left", 4, still ? "warning" : "success", "Room");
    }); }); }, 3000);
}
// the game only auto-bans a name its OWNER types on the computer (CheckForBadPlayerName); a NickName we push onto a
// remote actor is shown through NormalizeName (censor only), never through the ban path, so this can't ban anyone.
// still, run the copy's own GorillaComputer.CheckAutoBanListForName (the pure bool predicate, list from PlayFab
// TitleData): a flagged name only renders as BADGORILLA through NormalizeName, so we warn and send it anyway.
// copies without the method also have no censor list, so a missing check means nothing to warn about
function nameBannable(n) {
    if (!C.Computer) return false;
    return opt(function () {
        var c = staticInstance(C.Computer), m = findM(C.Computer, "CheckAutoBanListForName", 1);
        return c && m ? !!m.bind(c).invoke(Il2Cpp.string(n)) : false;
    }, false);
}
// any client can set another actor's properties (the server allows it unless a plugin blocks it). key 255 is the
// nickname; SetCustomProperties strips byte keys, so this goes straight to LoadBalancingClient.OpSetPropertiesOfActor
function renamePlayer(pl, n, quiet) {
    n = cleanName(n); if (!n) throw new Error("type a name in Room > Force Name first");
    if (!quiet && nameBannable(n)) notify("\"" + n + "\" is on the copy's censor list: it'll show as BADGORILLA (no ban, the ban only hits a name its owner types)", 5, "warning", "Rename");
    var cli = mainCli(), m = findM(cli.class, "OpSetPropertiesOfActor"); if (!m) throw new Error("no OpSetPropertiesOfActor in this copy");
    var args = [actor(pl), botHT([[255, Il2Cpp.string(n)]])]; for (var i = 2; i < m.parameterCount; i++) args.push(NULL);
    if (m.bind(cli).invoke.apply(m.bind(cli), args) === false) throw new Error("Photon refused the rename (not connected?)");
}
// one-shot renames get lost or undone (their own game re-sets its NickName), so resend until the name reads back
var SCARY_NAMES = ["BEHINDYOU", "IMWATCHING", "RUN", "LEAVENOW", "ITSINHERE", "DONTLOOK", "IHEARYOU", "NOESCAPE", "YOURENEXT", "HELPME",
    "TURNAROUND", "NOTALONE", "GETOUT", "LOOKUP", "WHOSTHERE", "IMINSIDE", "ITSCOLD", "DEADMONKE", "IWASHERE", "CANTLEAVE"];
var ra = { at: 0, i: 0, burst: 0, sent: {} };
function renameAllPick(j) {
    var m = p.renameAllMode, k = ra.i + j;
    if (m === "Scary") return SCARY_NAMES[Math.floor(Math.random() * SCARY_NAMES.length)];
    if (m === "Random Letters") { var A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789", n = ""; for (var c = 0; c < 8; c++) n += A[Math.floor(Math.random() * A.length)]; return n; }
    if (m === "Name List") { var l = String(p.nameList || "").split(",").map(cleanName).filter(Boolean); if (l.length) return l[k % l.length]; }
    return cleanName(p.forceName);
}
function renameAllBurst() {
    var t = cleanName(p.forceName); if (!t) throw new Error("type a name in Room > Force Name first");
    if (!others().length) throw new Error("nobody else in the room");
    if (nameBannable(t)) notify("\"" + t + "\" is on the copy's censor list: it'll show as BADGORILLA", 5, "warning", "Rename");
    ra.burst = Date.now() + 6000; ra.at = 0;
    notify("renaming everyone to " + t + " (retrying 6 s)", 3, "info", "Room");
}
function renameAllStep(now) {
    var keep = p.renameAll, burst = ra.burst > 0;
    if (!keep && !burst) return;
    if (!inRoom()) { ra.burst = 0; return; }
    if (burst && now >= ra.burst) {
        ra.burst = 0;
        var t = cleanName(p.forceName), L = others(), ok = L.filter(function (pl) { return pname(pl) === t; }).length;
        notify(ok + "/" + L.length + " renamed to " + t + (ok < L.length ? " (the rest undo it: turn on Keep Renaming Everyone)" : ""), 4, ok < L.length ? "warning" : "success", "Room");
        if (!keep) return;
    }
    var spam = keep && !burst && p.renameAllMode !== "Force Name";
    // Force Name: their game sets the real name back, so look every 100 ms and resend right away (250 ms per player, the echo takes a moment)
    if (now - ra.at < (spam ? Math.max(200, p.renameAllMs) : 100)) return;
    ra.at = now;
    others().forEach(function (pl, j) {
        var n = spam ? renameAllPick(j) : cleanName(p.forceName);
        if (!n || (!spam && pname(pl) === n)) return;
        if (!spam) { var a = actor(pl); if (now - (ra.sent[a] || 0) < 250) return; ra.sent[a] = now; }
        safe("rename all", function () { renamePlayer(pl, n, true); });
    });
    ra.i++;
}
// master: destroy event 207 for that actor + their instantiations removed from the room cache
function removeRig(pl) {
    if (!isMaster()) throw new Error("needs master (Room > Become Master first)");
    var m = findM(C.PN, "DestroyPlayerObjects", 1); if (!m) throw new Error("no PhotonNetwork.DestroyPlayerObjects in this copy");
    m.invoke(m.parameters[0].type.name === "System.Int32" ? actor(pl) : pl);
    notify("removed " + pname(pl) + "'s rig", 2, "success", "Room");
}
function getRoomProp(key) {
    var r = room(); if (!r) return "";
    var h = r.method("get_CustomProperties").invoke();
    var v = findM(h.class, "get_Item", 1).bind(h).invoke(Il2Cpp.string(key));
    return alive(v) ? str(new Il2Cpp.String(v.handle)) : "";
}
function setRoomProp(key, val) {
    var r = room(); if (!r) throw new Error("not in a room");
    var HK = tryClass(["ExitGames.Client.Photon.Hashtable"], [img("Photon3Unity3D")]);
    var h = HK.alloc(); findM(HK, ".ctor", 0).bind(h).invoke();
    findM(HK, "set_Item", 2).bind(h).invoke(Il2Cpp.string(key), Il2Cpp.string(val));
    var m = findM(r.class, "SetCustomProperties"); var args = [h]; for (var i = 1; i < m.parameterCount; i++) args.push(NULL);
    m.bind(r).invoke.apply(m.bind(r), args);
}
// the old manager has to be gone everywhere before the new one exists: a manager created while another is alive is
// destroyed by its own Awake ("existing game manager! ... destroying newly created manager", GorillaGameManager.instance
// then ends up null and tagging stops) and GorillaNot reports "trying to create multiple game managers". so:
// gameMode property first (GorillaNot wants a valid one), Destroy, wait until no manager is left plus a gap so other
// clients handle the destroy in an earlier frame than the instantiate, then InstantiateRoomObject as master
// Hunt hands every player a slingshot when its manager starts; switch there and straight back to the current mode
function curModeSel() {
    var m = mgr(), n = m ? m.class.name : "";
    if (/Hunt/i.test(n)) return "Hunt";
    if (/Battle|Paint/i.test(n)) return "Battle";
    return /CASUAL/.test(opt(function () { return getRoomProp("gameMode"); }, "")) ? "Casual" : "Infection";
}
function giveSlingshot() {
    var back = curModeSel();
    if (back === "Hunt") throw new Error("already in Hunt");
    switchMode("Hunt", function () {
        setTimeout(function () { mainThread(function () { safe("sling back", function () { switchMode(back); }); }); }, Math.max(200, p.slingHoldMs));
    });
}
var MODE_TOK = /INFECTION|HUNT|BATTLE|CASUAL|DEFAULT_MODE/;
// for gtag_pcbots' ghosts: TipToe switches the mode like the real one (Hunt <-> Infection). master only
globalThis.__gtcGhostMode = function () { safe("ghost mode", function () { switchMode(curModeSel() === "Infection" ? "Hunt" : "Infection"); }); };
// PBBV: flickers a player's skin through random game materials. ChangeMaterial only counts from the master, so it asks
// for master first (at most every 10 s, no SetMasterClient spam) and paints from the next flicker on
var ghMat = { askAt: 0 };
globalThis.__gtcGhostMat = function (a) { safe("ghost flicker", function () {
    if (!inRoom()) return;
    if (!isMaster()) { var now = Date.now(); if (now - ghMat.askAt > 10000) { ghMat.askAt = now; pn("SetMasterClient", [localP()]); } return; }
    var pl = others().filter(function (x) { return actor(x) === a; })[0], n = matCount();
    if (pl && n > 1) setMat(pl, 1 + Math.floor(Math.random() * (n - 1)), true);
}); };
// a chat ghost next to someone it was told to tag (actors). "go" = its tag report counts, "done" = they're tagged (or left),
// "no" = the ghost isn't it. as master the ghost is made it first
globalThis.__gtcTag = function (vic, bot) {
    var all = others().concat([localP()]), by = function (a) { return all.filter(function (x) { return actor(x) === a; })[0]; }, v = by(vic), b = by(bot);
    if (!b || !mgr()) return "no";
    if (!v || isTagged(v)) return "done";
    if (isTagged(b)) return "go";
    if (!isMaster()) return "no";
    masterTag(b); return "go";
};
onDisable(function () { delete globalThis.__gtcGhostMode; delete globalThis.__gtcGhostMat; delete globalThis.__gtcTag; });
var modeSw = { busy: false };
function switchMode(selArg, done) {
    if (!inRoom()) throw new Error("not in a room");
    if (!isMaster()) throw new Error("needs master (Room > Become Master first)");
    if (modeSw.busy) throw new Error("already switching");
    var sel = selArg || p.modeSel, tok = sel.toUpperCase();
    done = done || function () {};
    safe("mode prop", function () {
        var cur = getRoomProp("gameMode") || "forestDEFAULTINFECTION";
        setRoomProp("gameMode", MODE_TOK.test(cur) ? cur.replace(MODE_TOK, tok) : cur + tok);
    });
    // newer bases: one GameMode system with every manager in the scene, picked by the room property
    if (C.GameMode && findM(C.GameMode, "LoadGameMode")) {
        var nm = { Infection: "Infection", Casual: "Casual", Hunt: "HuntDown", Battle: "Paintbrawl" }[sel];
        var lm = null; C.GameMode.methods.forEach(function (m) { if (m.name === "LoadGameMode" && m.parameters[0].type.name === "System.String") lm = m; });
        var ok = lm ? lm.invoke(Il2Cpp.string(nm)) : false;
        mgrCache.t = 0;
        notify(ok ? "game mode: " + sel : "this copy refused " + nm, 3, ok ? "success" : "warning", "Room");
        done();
        return;
    }
    var pre = "GorillaPrefabs/" + { Infection: "Gorilla Tag Manager", Casual: "Gorilla Tag Manager", Hunt: "Gorilla Hunt Manager", Battle: "Gorilla Battle Manager" }[sel];
    var live = function () { var a = findAll(C.GGM), out = []; if (a) for (var i = 0; i < a.length; i++) { var g = a.get(i); if (alive(g)) out.push(g); } return out; };
    var old = live();
    old.forEach(function (m) { safe("old manager", function () { pnDestroyGO().invoke(m.method("get_gameObject").invoke()); }); });
    modeSw.busy = true; mgrCache.t = 0;
    var t0 = Date.now(), goneAt = old.length ? 0 : t0;
    (function wait() {
        setTimeout(function () { mainThread(function () {
            try {
                var now = Date.now();
                if (!goneAt) {
                    if (live().length) {
                        if (now - t0 > 2500) { modeSw.busy = false; notify("the old manager wouldn't go away (not owned by the master?)", 4, "error", "Room"); return; }
                        return wait();
                    }
                    goneAt = now;
                }
                if (now - goneAt < 400) return wait();
                pnSpawn(pre, [0, 0, 0], null, true);
                mgrCache.t = 0; siCache = {};
                modeSw.busy = false;
                setTimeout(function () { mainThread(function () {
                    var n = live(), m = mgr();
                    done();
                    notify(n.length === 1 && m ? "game mode: " + sel + " (" + m.class.name + ")" : n.length > 1 ? "two managers alive, switch again" : "the new manager didn't stick", 3, n.length === 1 && m ? "success" : "warning", "Room");
                }); }, 600);
            } catch (e) { modeSw.busy = false; notify(String(e).slice(0, 120), 4, "error", "Room"); }
        }); }, 100);
    })();
}

// ---- movement extras
var mx = { wp: {}, slip: "Off", slipSaved: null, prevJump: false };
function stickFlyStep(dt) {
    if (!p.stickFly) return;
    var l = input.stick(0), r = input.stick(1), dz = function (v) { return Math.abs(v) < 0.15 ? 0 : v; };
    var lx = dz(l[0]), ly = dz(l[1]), ry = dz(r[1]);
    if (!lx && !ly && !ry) return;
    var f = fwd(G.head), right = [f[2], 0, -f[0]], rl = len3(right) || 1; right = mul3(right, 1 / rl);
    var sp = p.stickFlySpeed * dt;
    setPos(G.player, add3(pos3(G.player), add3(add3(mul3(f, ly * sp), mul3(right, lx * sp)), [0, ry * sp, 0])));
    G.rb.method("set_velocity").invoke([0, 0, 0]);
}
function wallWalkStep() {
    if (!p.wallWalk) return;
    var pulled = false;
    [["wasLeftHandTouching", "leftHandHitPoint", 0], ["wasRightHandTouching", "rightHandHitPoint", 1]].forEach(function (h) {
        if (pulled || !G.player.field(h[0]).value) return;
        if (p.wallGrip && !input.grip(h[2])) return;
        var d = sub3(X(G.player.field(h[1]).value), pos3(G.body)), l = len3(d);
        if (l < 0.05) return;
        G.rb.method("AddForce", 2).invoke(add3(mul3(d, p.wallPull / l), [0, 9.81, 0]), 5);
        pulled = true;
    });
}
// ---- Seralyth-style movement: legit wall walk, air strafe, ground helper, ender pearl
function legitWallStep() {
    if (!p.wallLegit) return;
    [[G.leftHand, "leftHandHitPoint", 0], [G.rightHand, "rightHandHitPoint", 1]].some(function (h) {
        if (!input.grip(h[2])) return false;
        var d = sub3(X(G.player.field(h[1]).value), pos3(h[0])), l = len3(d);
        if (l < 0.01 || l > 0.2) return false;     // only while that hand is still at the wall (the hit point goes stale once it leaves)
        G.rb.method("AddForce", 2).invoke(mul3(d, p.wallLegitPull / l), 5);
        return true;
    });
}
function strafeStep() {
    if (!p.strafe || G.player.field("wasLeftHandTouching").value || G.player.field("wasRightHandTouching").value) return;
    var f = fwd(G.head), fl = Math.hypot(f[0], f[2]); if (fl < 0.1) return;   // looking straight up / down: no heading
    var v = vel(), sp = p.strafeSpeed > 0 ? p.strafeSpeed : Math.hypot(v[0], v[2]);
    setVel([f[0] / fl * sp, v[1], f[2] / fl * sp]);
}
function groundHelperStep() {
    if (!p.groundHelper || !input.grip(1)) return;
    var v = vel(); if (v[1] > 0) setVel([v[0], 0, v[2]]);
}
var pearl = { go: null, hand: -1, hist: [], fly: null, t: 0 };
function pearlKill() { if (pearl.go) { var o = pearl.go; safe("pearl kill", function () { C.UObject.method("Destroy", 1).invoke(o); }); } pearl.go = null; pearl.fly = null; pearl.hand = -1; pearl.hist = []; }
function pearlGo() {
    if (pearl.go && alive(pearl.go)) return pearl.go;
    var go = keep(C.GameObject.method("CreatePrimitive").invoke(0));
    safe("pearl col", function () { C.UObject.method("Destroy", 1).invoke(go.method("GetComponent", 1).invoke(physics().class("UnityEngine.Collider").type.object)); });   // no collider: it'd bump our own hands
    tr(go).method("set_localScale").invoke([0.1, 0.1, 0.1]);
    safe("pearl mat", function () { go.method("GetComponent", 1).invoke(core().class("UnityEngine.Renderer").type.object).method("set_material").invoke(gunMat([0.1, 0.55, 0.45, 1])); });
    return (pearl.go = go);
}
// first solid hit on the segment a -> b, as { p, n }, or null. triggers are ignored
function segHit(a, b) {
    var d = sub3(b, a), l = len3(d); if (l < 1e-4) return null;
    if (pearl.ray === undefined) pearl.ray = opt(function () { return physics().class("UnityEngine.Physics").method("RaycastAll").overload("UnityEngine.Vector3", "UnityEngine.Vector3", "System.Single", "System.Int32", "UnityEngine.QueryTriggerInteraction"); }, null);
    if (!pearl.ray) return null;
    var hits = pearl.ray.invoke(a, mul3(d, 1 / l), l, opt(function () { return Number(G.player.field("locomotionEnabledLayers").value.field("m_Mask").value); }, -129), 1);
    var best = null, bd = Infinity;
    for (var i = 0; hits && i < hits.length; i++) {
        var h = hits.get(i), dist = Number(h.field("m_Distance").value);
        if (dist < bd) { bd = dist; best = { p: X(h.method("get_point").invoke()), n: X(h.method("get_normal").invoke()) }; }
    }
    return best;
}
function pearlStep(now, dt) {
    if (!p.pearl) { if (pearl.go) pearlKill(); return; }
    if (pearl.fly) {
        var f = pearl.fly, np = add3(f.p, mul3(f.v, dt));
        f.v = add3(f.v, [0, -9.81 * dt, 0]);
        var hit = segHit(f.p, np);
        if (hit) { teleportHeadTo(add3(hit.p, add3(mul3(hit.n, 0.4), [0, 0.5, 0]))); pearlKill(); return; }
        f.p = np; setPos(pearlGo(), np);
        if (now - pearl.t > 8000) pearlKill();     // flew off the map
        return;
    }
    var g = pearl.hand >= 0 ? (input.grip(pearl.hand) ? pearl.hand : -1) : input.grip(1) ? 1 : input.grip(0) ? 0 : -1;   // stick to the hand holding it
    if (g < 0 && pearl.hand < 0) return;
    if (g >= 0) {
        pearl.hand = g;
        var hp = pos3(g ? G.rightHand : G.leftHand);
        pearl.hist.push({ t: now, p: hp }); while (pearl.hist.length > 6) pearl.hist.shift();
        setPos(pearlGo(), hp);
        return;
    }
    // let go: throw with the hand's world velocity (running speed included)
    var hs = pearl.hist, a = hs[0], b = hs[hs.length - 1];
    if (hs.length < 3) { pearlKill(); return; }
    var v = mul3(sub3(b.p, a.p), p.pearlThrow / Math.max(0.01, (b.t - a.t) / 1000));
    if (len3(v) < 1) { pearlKill(); return; }    // just opened the hand, no throw
    pearl.fly = { p: b.p, v: v }; pearl.t = now; pearl.hand = -1; pearl.hist = [];
}
// ---- change identity on leave: a fresh new-player name + random colour each time you leave a room
var idw = { prev: null };
function identityStep() {
    var k = trans.key;
    if (p.idOnLeave && idw.prev && idw.prev !== "none" && k === "none") {
        var n = "GORILLA"; for (var i = 0; i < 4; i++) n += Math.floor(Math.random() * 10);
        setNick(n);
        setColor(Math.round(Math.random() * 9) / 9, Math.round(Math.random() * 9) / 9, Math.round(Math.random() * 9) / 9);   // the colour sliders are 0-9 steps
    }
    idw.prev = k;
}
function slipStep() {
    if (p.slip === mx.slip) return;
    var list = G.player.field("materialData").value, items = list.field("_items").value, n = Number(list.field("_size").value);
    if (!mx.slipSaved) {
        mx.slipSaved = { def: G.player.field("defaultSlideFactor").value, md: [] };
        for (var i = 0; i < n; i++) { var md = items.get(i); mx.slipSaved.md.push([md.field("overrideSlidePercent").value, md.field("slidePercent").value]); }
    }
    var sv = mx.slipSaved;
    if (p.slip === "Off") {
        G.player.field("defaultSlideFactor").value = sv.def;
        for (var j = 0; j < n && j < sv.md.length; j++) { var m2 = items.get(j); m2.field("overrideSlidePercent").value = sv.md[j][0]; m2.field("slidePercent").value = sv.md[j][1]; }
    } else {
        var v = p.slip === "Ice Everywhere" ? 0.95 : 0;
        G.player.field("defaultSlideFactor").value = v;
        for (var k = 0; k < n; k++) { var m3 = items.get(k); m3.field("overrideSlidePercent").value = true; m3.field("slidePercent").value = v; }
    }
    mx.slip = p.slip;
}
function superJumpStep() {
    if (!p.superJump) { mx.prevJump = true; return; }   // true: a button already held when it's switched on isn't a new press
    var c = !!input.stickClick(1);
    if (p.superJump && c && !mx.prevJump) { var v = X(G.rb.method("get_velocity").invoke()); G.rb.method("set_velocity").invoke([v[0], p.superJumpPow, v[2]]); }
    mx.prevJump = c;
}

// ---- visuals
var SKY = { Black: [0, 0, 0, 1], White: [1, 1, 1, 1], Red: [0.7, 0.05, 0.05, 1], Pink: [1, 0.45, 0.75, 1], Blue: [0.1, 0.35, 1, 1], Green: [0.1, 0.7, 0.25, 1], Purple: [0.45, 0.15, 0.85, 1] };
var vis = { bright: false, saved: null, sky: "Off", skySaved: null };
// v undefined = read it
function skybox(v) {
    var RS = core().class("UnityEngine.RenderSettings"), n = v === undefined ? "get_skybox" : "set_skybox";
    if (hasM(RS, n)) return v === undefined ? RS.method(n).invoke() : RS.method(n).invoke(v);
    if (v === undefined) return new Il2Cpp.Object(icall("RenderSettings::get_skybox", "pointer", [])());
    icall("RenderSettings::set_skybox", "void", ["pointer"])(v.handle || v);
}
function fogLight(fog, mode, light) {
    icall("RenderSettings::set_fog", "void", ["bool"])(fog); icall("RenderSettings::set_ambientMode", "void", ["int"])(mode);
    var c = Memory.alloc(16); c.writeByteArray(light); icall("RenderSettings::set_ambientLight_Injected", "void", ["pointer"])(c);
}
function visualStep() {
    if (p.fullBright === vis.bright && p.sky === vis.sky) return;
    if (p.fullBright !== vis.bright) {
        if (p.fullBright) {
            var c0 = Memory.alloc(16); icall("RenderSettings::get_ambientLight_Injected", "void", ["pointer"])(c0);
            vis.saved = { fog: icall("RenderSettings::get_fog", "bool", [])(), mode: icall("RenderSettings::get_ambientMode", "int", [])(), light: c0.readByteArray(16) };
            fogLight(0, 3, new Float32Array([1, 1, 1, 1]).buffer);
        } else if (vis.saved) fogLight(vis.saved.fog, vis.saved.mode, vis.saved.light);
        vis.bright = p.fullBright;
    }
    if (p.sky !== vis.sky) {
        var cam = core().class("UnityEngine.Camera").method("get_main").invoke();
        if (!alive(cam)) return;
        if (!vis.skySaved) vis.skySaved = { flags: cam.method("get_clearFlags").invoke(), bg: C4(cam.method("get_backgroundColor").invoke()), box: keep(skybox()) };
        if (p.sky === "Off") { cam.method("set_clearFlags").invoke(vis.skySaved.flags); cam.method("set_backgroundColor").invoke(vis.skySaved.bg); skybox(alive(vis.skySaved.box) ? vis.skySaved.box : NULL); vis.skySaved = null; }
        else { if (alive(vis.skySaved.box)) vis.skySaved.box.method("set_hideFlags").invoke(32); skybox(NULL); cam.method("set_clearFlags").invoke(2); cam.method("set_backgroundColor").invoke(SKY[p.sky]); }
        vis.sky = p.sky;
    }
}
var ch = { on: false, at: 0, saved: {} };
var CH_IT = [1, 0.15, 0.15, 0.55], CH_SAFE = [0.2, 1, 0.35, 0.55];
function chamsStep(now) {
    if (!p.chams && !p.heatRigs) { if (ch.on) chamsOff(); return; }
    if (now - ch.at < 400) return; ch.at = now; ch.on = true;
    var mIt = gunMat(CH_IT), mSafe = gunMat(CH_SAFE), seen = {};
    if (p.heatRigs) heatScan(now);
    var tagged = {}, ro = {}; info.players.forEach(function (e) { tagged[e.a] = e.tagged; ro[e.a] = e.role; });
    rigsNow().list.forEach(function (e) {
        var skin = fieldOf(e.rig, ["mainSkin"]); if (!alive(skin)) return;
        var k = e.rig.handle.toString(); seen[k] = 1;
        var want = p.heatRigs ? gunMat(heatCol(heatAt(rigBody(e.rig)))) : ro[e.actor] ? gunMat(ro[e.actor].col) : tagged[e.actor] ? mIt : mSafe, cur = skin.method("get_sharedMaterial").invoke();
        var ours = alive(cur) && Object.keys(matCache).some(function (q) { return alive(matCache[q]) && matCache[q].handle.equals(cur.handle); });
        if (!ch.saved[k] || (alive(cur) && !ours)) ch.saved[k] = { skin: skin, orig: keep(cur) };
        if (!alive(cur) || !cur.handle.equals(want.handle)) skin.method("set_sharedMaterial").invoke(want);
    });
    for (var k in ch.saved) if (!seen[k]) delete ch.saved[k];
}
function chamsOff() { for (var k in ch.saved) { var s0 = ch.saved[k]; safe("chams off", function () { if (alive(s0.orig) && alive(s0.skin)) s0.skin.method("set_sharedMaterial").invoke(s0.orig); }); } ch.saved = {}; ch.on = false; }
var nt = { on: false, at: 0, set: {} };
function tagText(e) { return (e.role ? (e.role.txt ? "[" + e.role.txt + "] " : "") : e.tagged ? "[IT] " : "") + (e.master ? "[M] " : "") + e.name; }
function tagCol(e) { return e.role && e.role.txt ? e.role.col : e.tagged && !e.role ? [1, 0.3, 0.3, 1] : [1, 1, 1, 1]; }
function nameTagStep(now) {
    if (!p.nameTags) { if (nt.on) nameTagsOff(); return; }
    if (now - nt.at < 500) return; nt.at = now; nt.on = true;
    info.players.forEach(function (e) {
        var r = rigOf(e.pl); if (!r) return;
        var t = fieldOf(r, ["playerText"]); if (!alive(t)) return;
        var k = r.handle.toString();
        if (!nt.set[k]) nt.set[k] = { t: t, orig: str(t.method("get_text").invoke()), col: C4(t.method("get_color").invoke()) };
        t.method("set_text").invoke(Il2Cpp.string(tagText(e)));
        t.method("set_color").invoke(tagCol(e));
    });
}
function nameTagsOff() { for (var k in nt.set) { var s0 = nt.set[k]; safe("tags off", function () { if (!alive(s0.t)) return; s0.t.method("set_text").invoke(Il2Cpp.string(s0.orig)); s0.t.method("set_color").invoke(s0.col); }); } nt.set = {}; nt.on = false; }

// ==========================================================================================
// v3.1: grapple, jetpack, air jump, throw self, air freeze, super bounce, tagger alarm, fake lag, stalk, spaz hands,
// steal name / colour, copy fit, mute / hide players, join alerts, room history
// ==========================================================================================
var b2 = { hook: null, jump: false, airUsed: 0, hist: [[], []], prevGrip: [false, false], froze: false, prevTouch: [false, false],
    alarmAt: 0, alarmTold: 0, lag: { frozen: false, at: 0 }, spazSaved: {}, spazOn: false, seen: null };
function touching(i) { return opt(function () { return !!G.player.field(i ? "wasRightHandTouching" : "wasLeftHandTouching").value; }, false); }
function vel() { return X(G.rb.method("get_velocity").invoke()); }
function setVel(v) { G.rb.method("set_velocity").invoke(v); }
function norm3(v) { var l = len3(v); return l > 1e-5 ? mul3(v, 1 / l) : [0, 0, 0]; }

function grappleStep(dt) {
    if (!p.grapple || !input.grip(1)) { b2.hook = null; b2.hooked = false; return; }
    if (input.trigger(1) > 0.6) { if (!b2.hook) b2.hook = aimRay().to; }
    else b2.hook = null;
    var to = b2.hook || aimRay().to, from = pos3(G.rightHand);
    if (b2.hook && !b2.hooked) GUN.fired();
    b2.hooked = !!b2.hook;
    if (!playerGunOn()) gunDraw(from, to, !!b2.hook, Date.now());
    if (!b2.hook) return;
    var d = sub3(b2.hook, pos3(G.body));
    if (len3(d) < 1.2) { setVel(mul3(vel(), 0.8)); return; }
    // steer toward the hook, keep some of the old velocity so it swings instead of snapping
    setVel(add3(mul3(vel(), 0.85), mul3(norm3(d), p.grapplePow * 0.15 + 9.81 * dt)));
}
function jetpackStep(dt) {
    if (!p.jetpack || input.trigger(0) < 0.5) return;
    var f = fwd(G.head);
    setVel(add3(vel(), mul3(add3([0, 1.2, 0], mul3(f, 0.8)), p.jetPow * dt)));
}
function airJumpStep() {
    if (p.airJump === "Off") { b2.jump = true; b2.airUsed = 0; return; }
    var c = !!input.stickClick(0), grounded = touching(0) || touching(1);
    if (grounded) b2.airUsed = 0;
    if (p.airJump !== "Off" && c && !b2.jump && !grounded && (p.airJump === "Infinite" || b2.airUsed < 1)) {
        var v = vel(); setVel([v[0], p.airJumpPow, v[2]]); b2.airUsed++;
    }
    b2.jump = c;
}
function throwStep(now) {
    if (!p.throwSelf) { b2.hist = [[], []]; b2.prevGrip = [false, false]; return; }
    var body = pos3(G.body);
    [G.leftHand, G.rightHand].forEach(function (h, i) {
        var g = input.grip(i), hs = b2.hist[i];
        // hand position relative to the body, so running / falling doesn't count as a swing
        hs.push({ t: now, p: sub3(pos3(h), body) }); while (hs.length > 6) hs.shift();
        if (p.throwSelf && b2.prevGrip[i] && !g && hs.length >= 3) {
            var a = hs[0], b = hs[hs.length - 1], dts = Math.max(0.01, (b.t - a.t) / 1000);
            var hv = mul3(sub3(b.p, a.p), 1 / dts);
            if (len3(hv) > 1.5) setVel(add3(vel(), mul3(hv, p.throwMult)));
        }
        b2.prevGrip[i] = g;
    });
}
function airFreezeStep() {
    var want = p.airFreeze && btnHeld(p.freezeBtn);
    if (want) { setVel([0, 0, 0]); if (!b2.froze) { G.rb.method("set_useGravity").invoke(false); b2.froze = true; } }
    else if (b2.froze) { G.rb.method("set_useGravity").invoke(true); b2.froze = false; }
}
function bounceStep() {
    if (!p.bounce) { b2.prevTouch = [true, true]; return; }
    [0, 1].forEach(function (i) {
        var t = touching(i);
        if (p.bounce && t && !b2.prevTouch[i]) {
            var hit = opt(function () { return X(G.player.field(i ? "rightHandHitPoint" : "leftHandHitPoint").value); }, null);
            if (hit) {
                var away = norm3(sub3(pos3(G.body), hit));
                setVel(add3(vel(), mul3(away, p.bouncePow)));
            }
        }
        b2.prevTouch[i] = t;
    });
}

// ---- v3.15: zero gravity, glide, pull mod, car monke, tp to player (local physics on GorillaLocomotion: every copy)
var v315 = { zg: false, touch: [true, true], orbT: 0, bobT: 0 };
function zeroGravStep() {
    if (b2.froze) { v315.zg = false; return; }   // air freeze owns gravity while held; re-apply after it lets go
    if (p.zeroGrav !== v315.zg) { G.rb.method("set_useGravity").invoke(!p.zeroGrav); v315.zg = p.zeroGrav; }
}
function glideStep(dt) {
    if (!p.glide || !input.grip(0) || !input.grip(1) || touching(0) || touching(1)) return;
    // arms out = hands at least 0.9 m apart
    if (len3(sub3(pos3(G.leftHand), pos3(G.rightHand))) < 0.9) return;
    var v = vel(), f = fwd(G.head), h = norm3([f[0], 0, f[2]]);
    var fwdV = add3(mul3([v[0], 0, v[2]], 0.9), mul3(h, p.glidePow * 0.1 + p.glidePow * dt));
    setVel([fwdV[0], Math.max(v[1], -1.5), fwdV[2]]);
}
function pullStep() {
    if (!p.pullMod) { v315.touch = [true, true]; return; }
    [0, 1].forEach(function (i) {
        var t = touching(i);
        if (v315.touch[i] && !t && !touching(1 - i)) {
            var v = vel(), h = [v[0], 0, v[2]];
            if (len3(h) > 1) setVel(add3(v, mul3(norm3(h), p.pullPow)));
        }
        v315.touch[i] = t;
    });
}
function carStep() {
    if (!p.carMonke || p.stickFly) return;
    var l = input.stick(0), lx = Math.abs(l[0]) < 0.15 ? 0 : l[0], ly = Math.abs(l[1]) < 0.15 ? 0 : l[1];
    if (!lx && !ly) return;
    var f = fwd(G.head), h = norm3([f[0], 0, f[2]]), right = [h[2], 0, -h[0]];
    var d = mul3(add3(mul3(h, ly), mul3(right, lx)), p.carSpeed), v = vel();
    setVel([d[0], v[1], d[2]]);
}
function tpToPlayer(nearest) {
    var me = pos3(G.body), list = info.players.map(function (e) { var r = rigOf(e.pl); return r ? { e: e, at: rigBody(r) } : null; }).filter(Boolean);
    if (!list.length) throw new Error("no other players with a rig");
    var pick = nearest ? list.sort(function (a, b) { return len3(sub3(a.at, me)) - len3(sub3(b.at, me)); })[0] : list[Math.floor(Math.random() * list.length)];
    teleportHeadTo(add3(pick.at, [0, 0.5, 0]));
    notify("teleported to " + pick.e.name, 2, "info", "Teleport");
}
// ---- rig toys: grab rig / orbit myself / bobbing. lowest priority after the other rig mods
function rigToyStep(dt) {
    var who = p.grabRig && input.grip(0) ? "grabrig" : p.rigHop ? "hopper" : p.selfOrbit ? "selforbit" : p.rigBob ? "bob" : p.rigShake ? "shake" : p.handMod !== "Off" ? "pose" : "";
    TOYS.forEach(function (w) { if (w !== who) rigFree(w); });
    if (!who || rigBusy() || at.on || rd.mode || rgun.at || p.bodyMod !== "Off" || (own.by && own.by !== who)) { rigFree(who); return; }
    var n = rigTake(who); if (!n) return;
    var home = pos3(G.offRig), pos;
    if (who === "grabrig") pos = sub3(pos3(G.leftHand), [0, 0.35, 0]);
    else if (who === "selforbit") { v315.orbT += dt * p.orbitSpeed; pos = [home[0] + Math.cos(v315.orbT) * p.orbitRadius, home[1], home[2] + Math.sin(v315.orbT) * p.orbitRadius]; }
    else if (who === "bob") { v315.bobT += dt * 3; pos = add3(home, [0, 0.4 + Math.sin(v315.bobT) * 0.4, 0]); }
    else if (who === "shake") { var j = function () { return (Math.random() * 2 - 1) * 0.25; }; pos = add3(home, [j(), j() * 0.5, j()]); }
    else if (who === "hopper") {
        var now = Date.now();
        if (!v315.hopAt || now - v315.hopAt >= p.rigHopMs || !v315.hopTo) {
            v315.hopAt = now;
            var rs = others().map(rigOf).filter(Boolean);
            v315.hopTo = rs.length ? rs[Math.floor(Math.random() * rs.length)] : null;
        }
        pos = v315.hopTo && alive(v315.hopTo) ? add3(rigBody(v315.hopTo), [0, 0.9, 0]) : home;
    }
    else pos = home;
    setPos(n, pos);
    tr(n).method("set_rotation").invoke(tr(G.offRig).method("get_rotation").invoke());
    copyPose(n);
    handPose(n, dt);
}
var TOYS = ["grabrig", "hopper", "selforbit", "bob", "shake", "pose"];
// hand mods: move the networked rig's hand IK targets (what other clients receive) to a shape around its head
function handPose(n, dt) {
    if (p.handMod === "Off") return;
    v315.handT = (v315.handT || 0) + dt * p.handSpeed;
    var t = v315.handT, hd = n.field("head").value.field("rigTarget").value, h = X(hd.method("get_position").invoke());
    var f = fwd(hd), fw = norm3([f[0], 0, f[2]]), rt = [fw[2], 0, -fw[0]], up = [0, 1, 0];
    var at = function (o) { return add3(h, add3(add3(mul3(rt, o[0]), mul3(up, o[1])), mul3(fw, o[2]))); };
    var L, R, s = Math.sin(t * 8), c = Math.cos(t * 8);
    switch (p.handMod) {
        case "T-Pose": L = [-0.8, -0.3, 0]; R = [0.8, -0.3, 0]; break;
        case "Hands Up": L = [-0.25, 0.45, 0.05]; R = [0.25, 0.45, 0.05]; break;
        case "Orbit Head": L = [Math.cos(t * 6) * 0.5, 0, Math.sin(t * 6) * 0.5]; R = [-L[0], 0, -L[2]]; break;
        case "Helicopter Arms": L = [Math.cos(t * 14) * 0.75, 0.25, Math.sin(t * 14) * 0.75]; R = [-L[0], 0.25, -L[2]]; break;
        case "Clap": var g = 0.05 + Math.abs(s) * 0.3; L = [-g, -0.3, 0.45]; R = [g, -0.3, 0.45]; break;
        case "Punch": L = [-0.2, -0.2, 0.15 + Math.max(0, s) * 0.55]; R = [0.2, -0.2, 0.15 + Math.max(0, -s) * 0.55]; break;
        case "Wave": L = null; R = [0.45 + c * 0.15, 0.35, 0.1]; break;
        default: L = [-0.2, -0.25, 0.65]; R = [0.2, -0.25, 0.65];   // Zombie
    }
    if (L) n.field("leftHand").value.field("rigTarget").value.method("set_position").invoke(at(L));
    n.field("rightHand").value.field("rigTarget").value.method("set_position").invoke(at(R));
}
function tagNearest() {
    var me = pos3(G.body), best = null, bd = 1e9;
    others().forEach(function (pl) { if (isTagged(pl)) return; var r = rigOf(pl); if (!r) return; var d = len3(sub3(rigBody(r), me)); if (d < bd) { bd = d; best = pl; } });
    if (!best) throw new Error("nobody untagged with a rig");
    if (isMaster()) masterTag(best); else tagStart([best]);
    notify("tagging " + pname(best), 2, "info", "Tag");
}

// ---- v3.15 fit cycler: random hat / badge / face (slots 0-2) over your current fit, worn through the CosmeticsController
var fc = { at: 0, pool: null };
function fitPool() {
    if (fc.pool) return fc.pool;
    var all = cosCtrl().field("allCosmetics").value, n = all.method("get_Count").invoke(), pool = { 1: [], 2: [], 3: [] };
    for (var j = 0; j < n; j++) {
        var it = all.method("get_Item").invoke(j), name = str(it.field("itemName").value);
        if (!name || name === "null") continue;
        var cat = opt(function () { return enumInt(it.field("itemCategory").value); }, -1);
        if (pool[cat]) pool[cat].push(name);
    }
    return (fc.pool = pool);
}
function fitCycleStep(now) {
    if (!p.fitCycle || now - fc.at < Math.max(100, p.fitMs)) return;
    fc.at = now;
    var names = wornNames(), pool = fitPool();
    // one slot per tick, the rest stays: the fit keeps stacking instead of all three changing at once
    var slots = [1, 2, 3].filter(function (cat, slot) { return pool[cat].length && slot < names.length; });
    if (!slots.length) return;
    var cat = slots[Math.floor(Math.random() * slots.length)], l = pool[cat];
    names[cat - 1] = l[Math.floor(Math.random() * l.length)];
    try { wearFit(names); } catch (e) { p.fitCycle = false; throw e; }
}

// ---- tagger alarm
function tagAlarmStep(now) {
    if (!p.tagAlarm || now - b2.alarmAt < 300) return;
    b2.alarmAt = now;
    if (opt(function () { return isTagged(localP()); }, false)) return;
    var me = pos3(G.body), best = null, bd = p.alarmDist;
    info.players.forEach(function (e) { if (!e.tagged) return; var r = rigOf(e.pl); if (!r) return; var d = len3(sub3(rigBody(r), me)); if (d < bd) { bd = d; best = e; } });
    if (!best) return;
    var k = 1 - bd / p.alarmDist;
    safe("alarm buzz", function () { call(G.tagger, "StartVibration", [true, 0.2 + 0.6 * k, 0.08]); call(G.tagger, "StartVibration", [false, 0.2 + 0.6 * k, 0.08]); });
    if (now - b2.alarmTold > 3000) { b2.alarmTold = now; notify(best.name + " (it) is " + bd.toFixed(1) + " m away", 2, "warning", "Tagger Alarm"); }
}

// ---- fake lag: hold the networked rig still, then let it catch up. lowest priority owner of the rig
function fakeLagStep(now) {
    var L = b2.lag;
    if (!p.fakeLag || rigBusy() || (own.by && own.by !== "lag")) { if (L.frozen) { rigFree("lag"); L.frozen = false; } return; }
    if (now < L.at) return;
    if (L.frozen) { rigFree("lag"); L.frozen = false; L.at = now + 120 + Math.random() * 120; }
    else if (rigTake("lag")) { L.frozen = true; L.at = now + p.lagMs * (0.7 + Math.random() * 0.6); }
}

// ---- stalk: stay right behind someone
var stk = { actor: -1, name: "", at: 0 };
function stalkStep(now) {
    if (stk.actor < 0 || now - stk.at < 150) return;
    stk.at = now;
    var r = rigsNow().byActor[stk.actor];
    if (!r) { notify(stk.name + " is gone", 3, "info", "Stalk"); stk.actor = -1; return; }
    var f = fwd(r); f = norm3([f[0], 0, f[2]]);
    teleportHeadTo(add3(add3(rigBody(r), mul3(f, -1.1)), [0, 0.45, 0]));
}

// ---- scary: weeping angel, echo, name drift (dead player stays lives with the bots)
function headTr(r) { return opt(function () { return r.field("head").value.field("rigTarget").value; }, null) || tr(r); }
// angel: your networked rig is only there while the target isn't looking at it (head forward within ~70 deg = hidden
// 80 m under the map), and it takes a step closer each time they've looked away for Angel Step Delay
var ang = { actor: -1, name: "", pos: null, at: 0, moveAt: 0 };
function angelStart(pl) {
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    if (!netRigOnly()) throw new Error("join a room first");
    echoStop();
    var f = fwd(headTr(r)); f = norm3([f[0], 0, f[2]]);
    ang.actor = actor(pl); ang.name = pname(pl); ang.pos = add3(rigBody(r), mul3(f, -p.angelDist)); ang.moveAt = 0;
    notify("angel on " + ang.name + ": it only moves when they look away", 3, "info", "Scary");
}
function angelStop() { if (ang.actor < 0) return; ang.actor = -1; rigFree("angel"); }
function angelStep(now) {
    if (ang.actor < 0 || colJob || at.on || rd.mode || rigBusy() || now - ang.at < 50) return;
    ang.at = now;
    var r = rigsNow().byActor[ang.actor];
    if (!r) { notify(ang.name + " is gone", 3, "info", "Scary"); angelStop(); return; }
    var n = rigTake("angel"); if (!n) return;
    var ht = headTr(r), h = X(ht.method("get_position").invoke()), f = norm3(fwd(ht)), body = rigBody(r);
    var v = sub3(add3(ang.pos, [0, 0.4, 0]), h), d = len3(v);
    if (d > 0.01 && dot3(v, f) / d > 0.34) { setPos(n, add3(ang.pos, [0, -80, 0])); ang.moveAt = now + p.angelStepMs; return; }
    if (now >= ang.moveAt) {
        ang.moveAt = now + p.angelStepMs;
        var to = sub3(body, ang.pos); to[1] = 0; var l = len3(to);
        if (l > 1) ang.pos = add3(ang.pos, mul3(to, Math.min(p.angelStep, l - 1) / l));
        ang.pos[1] = body[1];
    }
    setPos(n, ang.pos);
    var lk = sub3(body, ang.pos); lk[1] = 0;
    if (len3(lk) > 0.01) tr(n).method("set_rotation").invoke(lookAt(lk));
    copyPose(n);
}
// echo: records the target's rig (root + head / hand targets) and plays it back on your networked rig Echo Delay later
var echo = { actor: -1, name: "", buf: [], at: 0, mine: null };
function echoStart(pl) {
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    if (!netRigOnly()) throw new Error("join a room first");
    angelStop(); echoStop();
    echo.actor = actor(pl); echo.name = pname(pl); echo.buf = [];
    if (p.echoLook) {
        echo.mine = { nick: opt(function () { return pname(localP()); }, ""), col: opt(myColor, null), fit: opt(wornNames, null) };
        safe("echo name", function () { stealName(pl); });
        safe("echo colour", function () { stealColor(pl); });
        safe("echo fit", function () { copyFit(pl); });
    }
    notify("echoing " + echo.name + " " + p.echoDelay + " s behind", 3, "info", "Scary");
}
function echoStop() {
    if (echo.actor < 0) return;
    echo.actor = -1; echo.buf = []; rigFree("echo");
    echoBack();
}
// your own look again. also runs every frame, since a room change ends the echo without echoStop
function echoBack() {
    if (echo.actor >= 0 || !echo.mine) return;
    var m = echo.mine; echo.mine = null;
    if (m) {
        if (m.nick) safe("echo name back", function () { setNick(m.nick); });
        if (m.col) safe("echo colour back", function () { setColor(m.col[0], m.col[1], m.col[2]); });
        if (m.fit) safe("echo fit back", function () { wearFit(m.fit); });
    }
}
function echoStep(now) {
    if (echo.actor < 0) return;
    var r = rigsNow().byActor[echo.actor];
    if (!r) { notify(echo.name + " is gone", 3, "info", "Scary"); echoStop(); return; }
    echo.buf.push({ t: now, p: pos3(r), q: X4(tr(r).method("get_rotation").invoke()), m: MAPS.map(function (k) {
        var t = r.field(k).value.field("rigTarget").value;
        return [X(t.method("get_localPosition").invoke()), X4(t.method("get_localRotation").invoke())];
    }) });
    var cut = now - p.echoDelay * 1000, i = 0;
    while (i + 1 < echo.buf.length && echo.buf[i + 1].t <= cut) i++;
    if (i > 0) echo.buf.splice(0, i);
    if (colJob || at.on || rd.mode || rigBusy()) return;
    var n = rigTake("echo"); if (!n) return;
    var e = echo.buf[0];
    if (e.t > cut) { setPos(n, add3(e.p, [0, -80, 0])); return; }   // still filling the delay: stay out of sight
    setPos(n, e.p); tr(n).method("set_rotation").invoke(e.q);
    MAPS.forEach(function (k, j) { var t = n.field(k).value.field("rigTarget").value; t.method("set_localPosition").invoke(e.m[j][0]); t.method("set_localRotation").invoke(e.m[j][1]); });
}
// name drift: one letter per step from their name to Name Drift Goal, re-sent if their game puts the old one back
var drift = {}, LOOKALIKE = { A: "4", E: "3", I: "1", O: "0", S: "5", B: "8", G: "6", T: "7", N: "M", M: "N", L: "1", Z: "2" };
function driftStart(pl) {
    var g = cleanName(p.driftTo) || "HELP";
    drift[actor(pl)] = { cur: cleanName(pname(pl)) || "MONKE", goal: g, at: Date.now(), sent: 0 };
    notify(pname(pl) + " slowly turns into " + g, 3, "info", "Scary");
}
function driftNext(c, g) {
    var idx = [];
    for (var i = 0; i < Math.max(c.length, g.length); i++) if (c[i] !== g[i]) idx.push(i);
    if (!idx.length) return c;
    var k = idx[Math.floor(Math.random() * idx.length)];
    if (k >= g.length) return c.slice(0, -1);
    if (k >= c.length) return c + g[c.length];
    var lk = LOOKALIKE[c[k]], ch = lk && lk !== g[k] && Math.random() < 0.4 ? lk : g[k];
    return c.slice(0, k) + ch + c.slice(k + 1);
}
function driftStep(now) {
    var ks = Object.keys(drift); if (!ks.length || !inRoom()) return;
    var byA = {}; others().forEach(function (pl) { byA[actor(pl)] = pl; });
    ks.forEach(function (a) {
        var e = drift[a], pl = byA[a];
        if (!pl) { delete drift[a]; return; }
        if (now - e.at >= p.driftSec * 1000) { e.at = now; e.cur = driftNext(e.cur, e.goal); }
        if (pname(pl) !== e.cur && now - e.sent > 1000) { e.sent = now; safe("drift rename", function () { renamePlayer(pl, e.cur, true); }); }
    });
}
// dead player stays: remembers every real player's spot / colour / fit; when one leaves, a free bot (or a new one)
// takes their name and look and stands there. botsTick places it through deadOff
var dead = { seen: {}, wait: [], at: 0, asked: 0 };
function deadOff(b) {
    var o = botPinOff(b.dead.pos), best = null, bd = 1e9;
    var bots = {}; BOT.list.forEach(function (x) { bots[x.actor] = 1; });
    var rs = rigsNow().byActor;
    Object.keys(rs).forEach(function (a) { if (bots[a]) return; var q = rigBody(rs[a]), d = len3(sub3(q, b.dead.pos)); if (d < bd) { bd = d; best = q; } });
    var me = rigBody(G.offRig); if (len3(sub3(me, b.dead.pos)) < bd) best = me;
    if (best) { var dv = sub3(best, b.dead.pos); o.yaw = Math.round((Math.atan2(dv[0], dv[2]) * 180 / Math.PI + 360) % 360); }
    return o;
}
function deadStep(now) {
    if (!p.deadStay) {
        BOT.list.forEach(function (b) { if (b.dead) { b.dead = null; if (b.cli) safe("dead name back", function () { b.cli.method("set_NickName").invoke(Il2Cpp.string(botName(b))); }); } });
        dead.seen = {}; dead.wait = [];
        return;
    }
    if (!inRoom() || now - dead.at < 500) return;
    dead.at = now;
    var bots = {}; BOT.list.forEach(function (b) { bots[b.actor] = 1; });
    var here = {};
    others().forEach(function (pl) {
        var a = actor(pl); if (bots[a]) return;
        here[a] = 1;
        var r = rigOf(pl); if (!r) return;
        var s0 = dead.seen[a] || (dead.seen[a] = { fitAt: 0 });
        s0.name = pname(pl); s0.pos = rigBody(r);
        s0.col = opt(function () { return rigColor(r).slice(0, 3); }, s0.col || null);
        if (now - s0.fitAt > 3000) { s0.fitAt = now; s0.fit = opt(function () { return fitOfRig(r); }, s0.fit || null); }
    });
    Object.keys(dead.seen).forEach(function (a) { if (!here[a]) { var s1 = dead.seen[a]; delete dead.seen[a]; if (s1.pos) dead.wait.push({ name: s1.name, pos: s1.pos, col: s1.col, fit: s1.fit, at: now }); } });
    dead.wait = dead.wait.filter(function (w) { return now - w.at < 60000; });
    while (dead.wait.length) {
        var b = botsReady().filter(function (x) { return !x.dead && !x.rp && !x.col && !x.lookAt; })[0];
        if (!b) {
            if (!BOT.pending && !BOT.list.some(function (x) { return x.stage; }) && now - dead.asked > 15000 && roomSpace() > 0) { dead.asked = now; BOT.pending++; }
            break;
        }
        var w = dead.wait.shift();
        b.dead = w;
        safe("dead name", function () { b.cli.method("set_NickName").invoke(Il2Cpp.string(cleanName(w.name) || "MONKE")); });
        if (w.col) botColor(b, w.col);
        if (w.fit) safe("dead fit", function () { botWear(b, w.fit); });
        notify(w.name + " left... but they're still standing there", 3, "info", "Scary");
    }
}

// ---- spaz hands
function spazStep() {
    if (!p.spaz) { if (b2.spazOn) spazOff(); return; }
    b2.spazOn = true;
    modRigs().forEach(function (r) {
        var k = r.handle.toString();
        ["leftHand", "rightHand"].forEach(function (n) {
            var o = r.field(n).value.field("trackingPositionOffset").value, key = k + n;
            if (!b2.spazSaved[key]) b2.spazSaved[key] = { r: r, n: n, v: X(o) };
            var b = b2.spazSaved[key].v, a = p.spazAmt, rn = function () { return (Math.random() * 2 - 1) * a; };
            setV(o, b[0] + rn(), b[1] + rn(), b[2] + rn());
        });
    });
}
function spazOff() {
    for (var k in b2.spazSaved) { var s0 = b2.spazSaved[k]; safe("spaz off", function () { var o = s0.r.field(s0.n).value.field("trackingPositionOffset").value; setV(o, s0.v[0], s0.v[1], s0.v[2]); }); }
    b2.spazSaved = {}; b2.spazOn = false;
}

// ---- steal name / colour / fit
function stealName(pl) { setNick(pname(pl)); }
function rigColor(r) {
    var k = r.handle.toString();
    var c = opt(function () { return C4(r.field("materialsToChangeTo").value.get(0).method("get_color").invoke()); }, null);
    if (!c) c = opt(function () {
        var skin = fieldOf(r, ["mainSkin"]);
        var m = ch.saved[k] && alive(ch.saved[k].orig) ? ch.saved[k].orig : skin.method("get_sharedMaterial").invoke();
        return C4(m.method("get_color").invoke());
    }, null);
    if (!c) throw new Error("couldn't read their colour");
    return c;
}
function stealColor(pl) {
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    var c = rigColor(r);
    setColor(c[0], c[1], c[2]);
    notify("colour " + c.slice(0, 3).map(function (x) { return Math.round(x * 9); }).join(" ") + " (0-9)", 3, "success", "Players");
}
function copyFit(pl) {
    // same read as the inspector's "wearing:" line, slot by slot so holdables stay in the right hand
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    // stacks onto what you wear: their filled slots replace yours, your other slots stay
    var names = fitOfRig(r), mine = opt(wornNames, []);
    names = names.map(function (n, i) { return n && n !== "null" && n !== "NOTHING" ? n : (mine[i] || "null"); });
    wearFit(names);
    notify("wearing " + pname(pl) + "'s fit (" + names.filter(function (n) { return n && n !== "null" && n !== "NOTHING"; }).length + " items). others only see what your account owns", 5, "info", "Players");
}
// wear a fit through the CosmeticsController like the wardrobe does: its currentWornSet is what the game re-sends
// (new players' RequestCosmetics, room joins), so a bare UpdateCosmetics RPC got reverted and never showed on you
function wornNames() {
    var items = cosCtrl().field("currentWornSet").value.field("items").value, names = [];
    for (var i = 0; i < items.length; i++) names.push(str(items.get(i).field("itemName").value) || "null");
    return names;
}
function wearFit(names) {
    var c = cosCtrl(), worn = c.field("currentWornSet").value, K = worn.class;
    var S = Il2Cpp.corlib.class("System.String"), arr = Il2Cpp.array(S, names.map(function (n) { return Il2Cpp.string(n || "null"); }));
    // the game's own CosmeticSet(string[] names, CosmeticsController) looks every name up in the controller's dict
    var set = K.alloc(); findM(K, ".ctor", 2).bind(set).invoke(arr, c);
    // write barrier: a raw pointer write lets the incremental GC (Unity 2021+) free the new array while worn still
    // points at it, then CosmeticSet name checks read garbage and SIGSEGV (PEPSI tombstones, String.Equals on 0x1)
    var itemsF = K.field("items"), wb = Il2Cpp.module.findExportByName("il2cpp_gc_wbarrier_set_field");
    if (wb) new NativeFunction(wb, "void", ["pointer", "pointer", "pointer"])(worn.handle, worn.handle.add(itemsF.offset), set.field("items").value.handle);
    else worn.field("items").value = set.field("items").value;
    // un-obfuscated copies: the controller's own UpdateWornCosmetics applies it to your rig and sends the RPC
    var upd = findM(c.class, "UpdateWornCosmetics", 1) || findM(c.class, "UpdateWornCosmetics", 2);
    if (upd) { upd.bind(c).invoke.apply(upd.bind(c), upd.parameterCount === 2 ? [true, false] : [true]); return; }
    // obfuscated copies (PEPSI): LocalUpdateCosmeticsWithTryon is renamed, but every same-signature
    // VRRig.(CosmeticSet, CosmeticSet) clone does the same thing (sets cosmeticSet + tryOnSet, turns them on)
    var local = findM(C.VRRig, "LocalUpdateCosmeticsWithTryon", 2);
    if (!local) C.VRRig.methods.forEach(function (m) { if (!local && !m.isStatic && m.parameterCount === 2 && m.returnType.name === "System.Void" && m.parameters.every(function (q) { return q.type.class.name === K.name; })) local = m; });
    var tryOn = opt(function () { return c.field("tryOnSet").value; }, null);
    if (local && alive(G.offRig)) safe("local fit", function () { local.bind(G.offRig).invoke(worn, tryOn || worn); });
    if (hasM(C.VRRig, "UpdateCosmetics")) rpc(myView(), "UpdateCosmetics", RT.All, [arr]);
    else if (hasM(C.VRRig, "UpdateCosmeticsWithTryon")) rpc(myView(), "UpdateCosmeticsWithTryon", RT.All, [arr, Il2Cpp.array(S, names.map(function () { return Il2Cpp.string("null"); }))]);
    else throw new Error("no UpdateCosmetics RPC in this copy");
}

// ==========================================================================================
// v3.24: climb anything, air grab, floating name tags, hear everyone, hand tap volume, competitive queue
// ==========================================================================================
var cb = { hold: [null, null], last: null };
// the controller itself: the hand you see stops at walls
function ctrlAt(i) { return pos3(fieldOf(G.player, i ? ["rightHandTransform", "rightControllerTransform"] : ["leftHandTransform", "leftControllerTransform"]) || (i ? G.rightHand : G.leftHand)); }
function climbStep(dt) {
    var pull = [0, 0, 0], n = 0;
    [0, 1].forEach(function (i) {
        if (!p.climb || !input.grip(i)) { cb.hold[i] = null; return; }
        var at = ctrlAt(i);
        if (cb.hold[i] && len3(sub3(cb.hold[i], at)) > 2) cb.hold[i] = null;   // you got teleported
        if (!cb.hold[i]) { if (!touching(i)) return; cb.hold[i] = at; }
        pull = add3(pull, sub3(cb.hold[i], at)); n++;
    });
    if (!n || dt < 0.001) return;
    var v = mul3(pull, 0.5 / n / dt), l = len3(v);
    setVel(l > 12 ? mul3(v, 12 / l) : v);
}
function airGrabStep(dt) {
    var held = [0, 1].filter(function (i) { return p.airGrab && input.grip(i) && !cb.hold[i]; });
    if (!held.length || dt < 0.001) { cb.last = null; return; }
    // measured next to your body, so flying along doesn't count as moving your hands
    var root = pos3(G.player), rel = [0, 1].map(function (i) { return sub3(ctrlAt(i), root); }), was = cb.last, want = [0, 0, 0];
    cb.last = rel;
    if (!was) return;
    held.forEach(function (i) { var d = sub3(rel[i], was[i]); if (len3(d) < 0.3) want = add3(want, mul3(d, -1 / dt / held.length)); });   // further in one frame = snap turn
    setVel(mul3(add3(vel(), want), 0.5));
}

// name tags ported from gorilla_tag.js: text drawn like the menu draws its own (UI Text, the menu's font) with a rounded plate / outline / bar mesh behind it, turned to you
var ft = { map: {}, font: null, fontAt: 0 };
// the menu's own font: one of its live texts if the menu made any (follows the font picked in its settings), else what it would pick
function ftFont() {
    if (ft.font && alive(ft.font)) return ft.font;
    if (Date.now() - ft.fontAt < 3000) return null; ft.fontAt = Date.now();
    var T = tryClass(["UnityEngine.UI.Text"], [img("UnityEngine.UI")]), F = tryClass(["UnityEngine.Font"], [img("UnityEngine.TextRenderingModule"), core()]), R = core().class("UnityEngine.Resources");
    var all = function (K) { return opt(function () { return R.method("FindObjectsOfTypeAll", 1).invoke(K.type.object); }, null); };
    var texts = T ? all(T) : null, fonts = F ? all(F) : null, byName = {};
    for (var i = 0; texts && i < texts.length && !ft.font; i++) opt(function () {
        var t = texts.get(i); if (str(t.method("get_gameObject").invoke().method("get_name").invoke()) !== "imgui_text") return;
        var f = t.method("get_font").invoke(); if (alive(f)) ft.font = keep(f);
    }, 0);
    for (var j = 0; fonts && j < fonts.length; j++) opt(function () { var f = fonts.get(j); byName[str(f.method("get_name").invoke()).toLowerCase()] = f; }, 0);
    if (!ft.font) ["liberationsans", "roboto-regular", "robotomono-medium"].some(function (n) { if (byName[n]) ft.font = keep(byName[n]); return !!ft.font; });
    if (!ft.font && F) ["LegacyRuntime.ttf", "Arial.ttf"].some(function (n) { var f = opt(function () { return R.method("GetBuiltinResource", 2).invoke(F.type.object, Il2Cpp.string(n)); }, null); if (alive(f)) ft.font = keep(f); return !!ft.font; });
    return ft.font;
}
function ftInt(m, n, v) { opt(function () { m.method("SetInt").overload("System.String", "System.Int32").invoke(Il2Cpp.string(n), v); }, 0); }
function ftGO(name) { var go = C.GameObject.alloc(); go.method(".ctor").overload("System.String").invoke(Il2Cpp.string(name)); return keep(go); }
function ftActive(o, on) { if (o.on === on) return; o.go.method("SetActive", 1).invoke(on); o.on = on; }
function ftLook(d) {   // LookRotation in JS: [x, y, z, w]
    var y = Math.atan2(d[0], d[2]) / 2, x = -Math.atan2(d[1], Math.hypot(d[0], d[2])) / 2;
    return [Math.cos(y) * Math.sin(x), Math.sin(y) * Math.cos(x), -Math.sin(y) * Math.sin(x), Math.cos(y) * Math.cos(x)];
}
function ftNear(a, b, e) { if (!a || !b) return false; for (var i = 0; i < b.length; i++) if (Math.abs(a[i] - b[i]) > e) return false; return true; }
function ftPlace(o, at, rot, size) {   // only sends what changed
    if (!ftNear(o.at, at, 0.002) || !ftNear(o.rot, rot, 0.002)) {
        var set = engineFn("Transform::SetPositionAndRotation_Injected", ["pointer", "pointer", "pointer"]);
        if (set) { at.forEach(function (n, i) { RB.at.add(i * 4).writeFloat(n); }); rot.forEach(function (n, i) { RB.rot.add(i * 4).writeFloat(n); }); set(o.t.handle, RB.at, RB.rot); }
        else o.t.method("SetPositionAndRotation", 2).invoke(at, rot);
        o.at = at.slice(); o.rot = rot;
    }
    if (!ftNear(o.size, size, 0.001)) { o.t.method("set_localScale").invoke(size); o.size = size.slice(); }
}
// a world-space canvas with a UI Text, the way the menu draws its own text, under an empty object that gets placed / turned / scaled
var FT_PX = 48;   // font size the text is drawn at; scaled down to the tag size
function floatTagMake() {
    var f = ftFont(); if (!f) return null;   // no font yet: tried again in a moment
    var UI = img("UnityEngine.UI"), T = tryClass(["UnityEngine.UI.Text"], [UI]), CV = tryClass(["UnityEngine.Canvas"], [img("UnityEngine.UIModule"), core()]), SC = tryClass(["UnityEngine.UI.CanvasScaler"], [UI]);
    if (!T || !CV) throw new Error("no UI text in this copy");
    var root = ftGO("gtc_tag"), cgo = ftGO("gtc_tag_canvas"), ct, canvas = cgo.method("AddComponent", 1).invoke(CV.type.object);
    ct = keep(tr(cgo));   // the canvas swaps the Transform for a RectTransform
    ct.method("SetParent", 2).invoke(tr(root), false);
    ct.method("set_localPosition").invoke([0, 0, 0]); ct.method("set_localRotation").invoke([0, 0, 0, 1]);
    canvas.method("set_renderMode").invoke(2);   // world space
    if (SC) opt(function () { cgo.method("AddComponent", 1).invoke(SC.type.object).method("set_dynamicPixelsPerUnit").invoke(3.0); }, 0);
    var tgo = ftGO("gtc_tag_text"), text = keep(tgo.method("AddComponent", 1).invoke(T.type.object)), tt = tr(tgo);
    tt.method("SetParent", 2).invoke(ct, false);
    tt.method("set_localPosition").invoke([0, 0, 0]); tt.method("set_localRotation").invoke([0, 0, 0, 1]); tt.method("set_localScale").invoke([1, 1, 1]);
    text.method("set_font").invoke(f);
    opt(function () { text.method("set_horizontalOverflow").invoke(1); text.method("set_verticalOverflow").invoke(1); }, 0);
    opt(function () { text.method("set_alignment").invoke(4); }, 0);   // middle center
    opt(function () { text.method("set_supportRichText").invoke(true); }, 0);
    opt(function () { text.method("set_raycastTarget").invoke(false); }, 0);
    text.method("set_fontSize").invoke(FT_PX);
    text.method("set_color").invoke([1, 1, 1, 1]);
    var mat = gunMatNew([1, 1, 1, 1]); mat.method("set_renderQueue").invoke(4000); text.method("set_material").invoke(mat);
    return { go: root, ui: text, uiT: ct, mat: mat, t: keep(tr(root)), txt: "" };
}
function floatTagKill(t) {
    ["plate", "edge", "bar", "logo", "logoV"].forEach(function (n) { if (t[n]) lmKillAll([t[n].mesh, t[n].mat]); });
    lmKillAll((t.icons || []).map(function (o) { return o.mesh; }));   // their material is shared
    lmKillAll([t.go, t.mat]);
}
// a rounded rectangle around 0, 0: clockwise points, 6 per corner
function ftRound(w, h, r) {
    var out = [], c = [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, -180]];
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    c.forEach(function (q) { for (var i = 0; i < 6; i++) { var a = (q[2] - i * 18) * Math.PI / 180; out.push([q[0] * (w / 2 - r) + Math.cos(a) * r, q[1] * (h / 2 - r) + Math.sin(a) * r]); } });
    return out;
}
// filled: the points around a middle one. ring: the points and the same ones t further in
function ftGeo(w, h, r, t) {
    var a = ftRound(w, h, r), n = a.length, v = t ? a.concat(ftRound(w - 2 * t, h - 2 * t, r - t)) : a.concat([[0, 0]]), idx = [];
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; if (t) idx.push(i, j, n + i, j, n + j, n + i); else idx.push(n, i, j); }
    return { v: v, i: idx };
}
function ftPart(t, name, order, mat) {
    if (t[name]) return t[name];
    lmK();
    var go = ftGO("gtc_tag_" + name), o = { go: go, t: keep(tr(go)), z: 0.012 - order * 0.004, order: order };
    o.mesh = keep(LM.M.alloc()); o.mesh.method(".ctor", 0).invoke();
    go.method("AddComponent", 1).invoke(LM.MF.type.object).method("set_sharedMesh").invoke(o.mesh);
    o.mat = mat || gunMatNew([1, 1, 1, 1]); if (!mat) o.mat.method("set_renderQueue").invoke(3990 + order);
    go.method("AddComponent", 1).invoke(LM.MR.type.object).method("set_sharedMaterial").invoke(o.mat);
    o.t.method("SetParent", 2).invoke(t.t, false);
    return (t[name] = o);
}
function ftShape(o, x, w, h, r, ring) {
    var key = [x, w, h, r, ring].map(function (n) { return n.toFixed(3); }).join();
    if (o.key === key) return;
    o.key = key;
    ftMesh(o, ftGeo(w, h, r, ring));
    o.t.method("set_localPosition").invoke([x, 0, o.z]);
}
function ftMesh(o, g) {
    var arr = Il2Cpp.array(LM.V3, g.v.length), at = arr.elements.handle;
    g.v.forEach(function (q, i) { var e = at.add(i * 12); e.writeFloat(q[0]); e.add(4).writeFloat(q[1]); e.add(8).writeFloat(0); });
    o.mesh.method("set_vertices").invoke(arr);
    if (!o.tris) {   // the same points every time, only somewhere else
        o.tris = true;
        var ti = Il2Cpp.array(LM.I32, g.i.length), th = ti.elements.handle;
        g.i.forEach(function (n, i) { th.add(i * 4).writeS32(n); });
        o.mesh.method("set_triangles").invoke(ti);
        var white = Il2Cpp.array(core().class("UnityEngine.Color32"), g.v.length), wb = [];   // some shaders need vertex colours to show anything
        for (var k = 0; k < g.v.length * 4; k++) wb.push(255);
        white.elements.handle.writeByteArray(wb); o.mesh.method("set_colors32").invoke(white);
    }
    o.mesh.method("RecalculateBounds", 0).invoke();
}
function ftZ(t, o) { if (o.zAt !== t.z) { o.zAt = t.z; ["unity_GUIZTestMode", "_ZTest"].forEach(function (n) { ftInt(o.mat, n, t.z); }); } }
function ftTint(o, c) { var k = c.map(function (n) { return n.toFixed(2); }).join(); if (o.col === k) return; o.col = k; o.mat.method("set_color").invoke(c); }
function ftRigCol(r, e) {
    var c = opt(function () { var q = r.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Number(q.field(k).value); }); }, null) || (e && e.col ? e.col.slice(0, 3) : [1, 1, 1]);
    c = c.map(function (n) { return n || 0; });   // a broken colour has channels that aren't numbers
    var top = Math.max(c[0], c[1], c[2]);   // black gorillas would be black text on a dark plate
    return top < 0.65 ? c.map(function (n) { return n + 0.65 - top; }) : c;
}
// Status / Their Colour / Custom
function ftCol(mode, custom, r, e) {
    if (mode === "Status") return e && e.role && e.role.txt ? e.role.col.slice(0, 3) : e && e.tagged ? [1, 0.3, 0.3] : [1, 1, 1];
    if (mode === "Custom") return custom.slice(0, 3);
    return ftRigCol(r, e);
}
function ftHex(c) { return "#" + c.slice(0, 3).map(function (n) { return ("0" + Math.round(Math.min(1, Math.max(0, n || 0)) * 255).toString(16)).slice(-2); }).join(""); }
function ftWalls(t) {
    if (t.walls === p.tagWalls) return;   // drawn over everything, or hidden behind walls like a normal object
    t.walls = p.tagWalls; t.z = p.tagWalls ? 8 : 4;
    ["unity_GUIZTestMode", "_ZTest"].forEach(function (n) { ftInt(t.mat, n, t.z); });
}
// the mod check on a tag: a named menu first, then a named mod, then the inspector's verdict. red = mod menu / modded, yellow = mods, orange = maybe
function ftMods(a) {
    if (p.modCheck) return mcTag(a);
    var s = ins.by[a]; if (!s) return "";
    var n = s.named || { menus: [], mods: [] }, c = function (col, txt) { return "<color=" + col + ">" + txt + "</color>"; };
    if (n.menus.length) return c("#ff6b6b", n.menus[0] + (n.menus.length + n.mods.length > 1 ? " +" + (n.menus.length + n.mods.length - 1) : ""));
    if (s.score >= 2) return c("#ff6b6b", "modded");
    if (n.mods.length) return c("#ffd84d", n.mods[0] + (n.mods.length > 1 ? " +" + (n.mods.length - 1) : ""));
    if (n.fake) return c("#ffa94d", "fake props");
    return s.score >= 1 ? c("#ffa94d", "suspicious") : "";
}
function ftText(t, r, e, d) {
    var name = String(e.name || "player").replace(/[<>]/g, "");   // names can't bring their own text tags
    var bits = [];
    if (p.tagStatus && ((e.role && e.role.txt) || e.tagged)) bits.push("<color=" + ftHex(e.role && e.role.txt ? e.role.col : [1, 0.35, 0.35]) + ">" + (e.role && e.role.txt ? e.role.txt : "TAGGED") + "</color>");
    if (p.tagDist) bits.push(d.toFixed(0) + "m");
    if (p.tagCode) { var rc = opt(function () { var q = r.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Number(q.field(k).value); }); }, e.col); bits.push(rc ? rc.slice(0, 3).map(function (n) { return Math.round(n * 9); }).join(" ") : "?"); }
    if (p.tagHost && e.master) bits.push("host");
    if (p.tagMods) { var mt = ftMods(e.a); if (mt) bits.push(mt); }
    var s = ins.by[e.a];
    if (p.tagFps && s && s.fps > 0) bits.push(Math.round(s.fps) + " fps");
    if (p.tagPing && s && s.ping !== null) bits.push("~" + s.ping + " ms");
    if (p.tagHz && s && s.hz > 0) bits.push(s.hz.toFixed(0) + "/s");
    if (p.tagSpeed && s) bits.push(s.spd.toFixed(1) + " m/s");
    if (p.tagTalk && card.talk[e.a]) bits.push("talking");
    if (p.tagSize) { var sz = Number(opt(function () { return r.field("scaleFactor").value; }, 1)); if (sz > 0 && Math.abs(sz - 1) > 0.05) bits.push(sz.toFixed(1) + "x size"); }
    if (p.tagWorn) { var worn = opt(function () { return fitOfRig(r).filter(function (n) { return n && n !== "null" && n !== "NOTHING"; }).length; }, -1); if (worn >= 0) bits.push(worn + (worn === 1 ? " item" : " items")); }
    if (p.tagNum) bits.push("#" + e.a);
    var nm = "<color=" + ftHex(ftCol(p.tagNameCol, p.tagNameCustom, r, e)) + ">" + (p.tagBold ? "<b>" + name + "</b>" : name) + "</color>";
    var info = bits.length ? "<size=" + Math.round(FT_PX * p.tagInfoSize / 100) + ">" + bits.join(" | ") + "</size>" : "";
    var txt = !info ? nm : p.tagLayout === "Above The Name" ? info + "\n" + nm : nm + (p.tagLayout === "Next To It" ? "  " : "\n") + info;
    ftWrite(t, txt);
    ftBack(t, r, e);
    ftLogo(t, tagIcons(e.a), false);
}
function ftWrite(t, txt) {
    if (t.font !== p.nameSize || txt !== t.txt) {   // units are font pixels, scaled so one line is about nameSize * 0.1 m
        var k = p.nameSize * 0.1 / FT_PX;
        if (t.font !== p.nameSize) { t.uiT.method("set_localScale").invoke([k, k, k]); t.font = p.nameSize; }
        t.ui.method("set_text").invoke(Il2Cpp.string(txt)); t.txt = txt;
        t.w = txt ? Number(t.ui.method("get_preferredWidth").invoke()) * k : 0; t.h = txt ? Number(t.ui.method("get_preferredHeight").invoke()) * k : 0;
    }
}
// Name Tags off: only the logos, with the mod checker's finding under them
function ftBare(t, a, icons) {
    var txt = p.tagMods && p.modCheck ? mcTag(a) : "";
    ftWrite(t, txt && "<size=" + Math.round(FT_PX * p.tagInfoSize / 100) + ">" + txt + "</size>"); ftWalls(t);
    ["plate", "edge", "bar"].forEach(function (n) { if (t[n]) ftActive(t[n], false); });
    ftLogo(t, icons, true);
}
// the app's logo, a cookie with a V in it
function logoGeo(isV) {
    if (isV) return { v: [[-0.52, 0.34], [-0.27, 0.34], [0, -0.12], [0.27, 0.34], [0.52, 0.34], [0, -0.54]], i: [0, 1, 2, 0, 2, 5, 5, 2, 4, 2, 3, 4] };
    var v = [], idx = [], n = 96;
    for (var i = 0; i < n; i++) { var a = -i / n * 2 * Math.PI, r = 0.93 + 0.07 * Math.cos(a * 12); v.push([Math.cos(a) * r, Math.sin(a) * r]); idx.push(n, i, (i + 1) % n); }
    return { v: v.concat([[0, 0]]), i: idx };
}
function ftLogo(t, icons, alone) {
    var on = icons.indexOf(-1) >= 0, s = p.nameSize * (alone ? 0.085 : 0.065), n = icons.length;
    // next to the name: to the left, the first one closest. on their own: in a row in the middle, over the text if there is one
    var at = icons.map(function (q, i) { return [alone ? (i - (n - 1) / 2) * s * 2.2 : t.left - s * 1.25 - i * s * 2.2, alone && t.h ? t.h / 2 + s * 1.15 : 0]; });
    ["logo", "logoV"].forEach(function (name, i) {
        if (!on) { if (t[name]) ftActive(t[name], false); return; }
        var o = ftPart(t, name, i + 1);
        ftActive(o, true); ftZ(t, o);
        if (!o.tris) ftMesh(o, logoGeo(i));
        ftSpot(o, at[0], s); ftTint(o, i ? [1, 1, 1, 1] : [0.5, 0.32, 0.95, 1]);
    });
    var k = 0, m = n > (on ? 1 : 0) ? mcMat() : null;
    if (m) {
        if (m.z !== t.z) { m.z = t.z; ftInt(m.m, "unity_GUIZTestMode", t.z); }
        icons.forEach(function (q, i) { if (q >= 0) { var o = ftIcon(t, k++, m.m, q); ftActive(o, true); ftSpot(o, at[i], s); } });
    }
    (t.icons || []).forEach(function (o, i) { if (i >= k) ftActive(o, false); });
}
function ftSpot(o, at, s) {
    var key = at.concat(s).map(function (n) { return n.toFixed(3); }).join();
    if (o.key === key) return;
    o.key = key; o.t.method("set_localPosition").invoke([at[0], at[1], o.z]); o.t.method("set_localScale").invoke([s, s, 1]);
}
function ftIcon(t, k, mat, cell) {   // a square that shows one place of the logo sheet
    var l = t.icons || (t.icons = []), o = l[k];
    if (!o) { o = l[k] = ftPart({ t: t.t }, "icon", 2, mat); ftMesh(o, { v: [[-1, 1], [1, 1], [1, -1], [-1, -1]], i: [0, 1, 2, 0, 2, 3] }); }
    if (o.cell !== cell) {
        o.cell = cell;
        var x = cell % MC_COLS / MC_COLS, y = 1 - Math.floor(cell / MC_COLS) / MC_ROWS, w = 1 / MC_COLS, h = 1 / MC_ROWS, uv = Il2Cpp.array(core().class("UnityEngine.Vector2"), 4);
        [x, y, x + w, y, x + w, y - h, x, y - h].forEach(function (n, i) { uv.elements.handle.add(i * 4).writeFloat(n); });
        o.mesh.method("set_uv").invoke(uv);
    }
    return o;
}
// what's behind the text
function ftBack(t, r, e) {
    var L = p.tagLook, u = p.nameSize * 0.1, fill = L.indexOf("Plate") === 0 || L === "Glass", ring = L === "Glass" || L === "Outline", bar = L === "Plate + Bar";   // u = one line of text, about
    [["plate", fill], ["edge", ring], ["bar", bar]].forEach(function (q) { if (t[q[0]]) ftActive(t[q[0]], q[1]); });
    ftWalls(t);
    t.left = -t.w / 2 - u * 0.1;   // where the logos start
    if (!fill && !ring) return;
    var extra = bar ? u * 0.55 : 0, w = t.w + u * 1.1 + extra, h = t.h + u * 0.5, rad = p.tagRound * Math.min(h / 2, u * 1.3), c = ftCol(p.tagBarCol, p.tagBarCustom, r, e);
    t.left = -(w + extra) / 2;
    var draw = function (name, order, x, ww, hh, rr, ringW, col) {
        var o = ftPart(t, name, order);
        ftActive(o, true); ftZ(t, o); ftShape(o, x, ww, hh, rr, ringW); ftTint(o, col);
    };
    if (fill) draw("plate", 0, -extra / 2, w, h, rad, 0, L === "Glass" ? [1, 1, 1, p.tagPlateA * 0.3] : p.tagPlateCol.slice(0, 3).concat(p.tagPlateA));
    if (ring) draw("edge", 1, 0, w, h, rad, u * 0.09, c.concat(0.9));
    if (bar) draw("bar", 1, -w / 2 - extra / 2 + u * 0.55, u * 0.16, h - u * 0.7, u * 0.08, 0, c.concat(1));
}
function floatTagStep(now) {
    var bare = !p.floatTags && ((p.menuSee && p.menuTag && Object.keys(here.on).length > 0) || (p.modCheck && p.mcLogo && Object.keys(mc.got).length > 0));
    if (!p.floatTags && !bare) { floatTagsOff(); return; }
    var me = pos3(G.head), seen = {}, who = {}, texts = 0, rigs = rigsNow().list, every = Math.max(300, rigs.length * 100);
    info.players.forEach(function (e) { who[e.a] = e; });
    rigs.forEach(function (e) {
        var k = e.rig.handle.toString(), t = ft.map[k], pe = who[e.actor], ic = bare ? tagIcons(e.actor) : null; seen[k] = 1;
        if (ic && !ic.length) { if (t) ftActive(t, false); return; }
        var rp = rigBody(e.rig), d = len3(sub3(rp, me));
        if (!pe || d > p.tagMax) { if (t) ftActive(t, false); return; }
        if (!t || !alive(t.go)) { if (t) floatTagKill(t); delete ft.map[k]; t = floatTagMake(); if (!t) return; ft.map[k] = t; }
        ftActive(t, true);
        if (!t.textAt || (now - t.textAt >= every && texts < 1)) { texts++; t.textAt = now; if (bare) ftBare(t, e.actor, ic); else ftText(t, e.rig, pe, d); }   // new text is the expensive part: 10 a second for the whole room, one player per frame
        var s = Math.round((1 + p.tagGrow * Math.max(0, d / 4 - 1)) * 20) / 20;   // in small steps, so walking around doesn't resize it every frame
        var at = add3(rp, [0, p.tagHeight + (s - 1) * (t.h || 0) / 2, 0]);
        ftPlace(t, at, ftLook(sub3(at, me)), [s, s, s]);
    });
    for (var k in ft.map) if (!seen[k]) { floatTagKill(ft.map[k]); delete ft.map[k]; }
}
function floatTagsOff() { for (var k in ft.map) floatTagKill(ft.map[k]); ft.map = {}; }

// spatial blend 0 = plain stereo sound, distance doesn't matter any more
var he = { at: 0, on: {} };
function voiceSrc(r) {
    var s = fieldOf(r, ["voiceAudio"]); if (alive(s)) return s;
    var K = tryClass(["Photon.Voice.Unity.Speaker"], [img("PhotonVoice")]), sp0 = K && audioK() ? compsIn(r, K)[0] : null;
    return sp0 ? goComp(sp0.method("get_gameObject").invoke(), audioK()) : null;
}
function hearStep(now) {
    if (!p.hearAll) { hearOff(); return; }
    if (now - he.at < 1000) return;
    he.at = now;
    rigsNow().list.forEach(function (e) {
        var s = voiceSrc(e.rig); if (!s) return;
        var k = s.handle.toString();
        if (!he.on[k]) he.on[k] = { s: keep(s), was: icall("AudioSource::get_spatialBlend", "float", ["pointer"])(s.handle) };
        icall("AudioSource::set_spatialBlend", "void", ["pointer", "float"])(s.handle, 0);
    });
}
function hearOff() { for (var k in he.on) { var o = he.on[k]; if (alive(o.s)) icall("AudioSource::set_spatialBlend", "void", ["pointer", "float"])(o.s.handle, o.was); } he.on = {}; }

var tv = { mode: "Normal", base: null };
function tapVolStep() {
    if (p.tapVol === tv.mode) return;
    var f = G.tagger.field("handTapVolume");
    if (tv.base === null) tv.base = f.value;
    f.value = p.tapVol === "Loud" ? 1 : p.tapVol === "Silent" ? 0 : tv.base;
    tv.mode = p.tapVol;
}
function unlockComp() {
    var c = C.Computer ? staticInstance(C.Computer) : null;
    if (!alive(c)) throw new Error("the computer isn't loaded yet");
    if (hasM(c.class, "CompQueueUnlockButtonPress")) call(c, "CompQueueUnlockButtonPress", []);
    else {
        c.field("allowedInCompetitive").value = true;
        var PP = core().class("UnityEngine.PlayerPrefs");
        PP.method("SetInt").invoke(Il2Cpp.string("allowedInCompetitive"), 1); PP.method("Save").invoke();
    }
    notify("competitive queue unlocked: pick it on the computer", 3, "success", "Room");
}

// ---- mute / hide (only on your end)
var mh = { muted: {}, hidden: {}, at: 0, comps: null, audioK: undefined, mutedSrc: {}, offRend: {} };
function compsIn(obj, klass) {
    if (!mh.comps) C.GameObject.methods.forEach(function (m) { if (!mh.comps && m.name === "GetComponentsInChildren" && m.parameterCount === 2 && m.parameters[0].type.name === "System.Type" && m.parameters[1].type.name === "System.Boolean") mh.comps = m; });
    var go = obj.class.name === "GameObject" ? obj : obj.method("get_gameObject").invoke();
    var arr = mh.comps.bind(go).invoke(klass.type.object, true), out = [];
    for (var i = 0; arr && i < arr.length; i++) { var c = arr.get(i); if (alive(c)) out.push(new Il2Cpp.Object(c.handle)); }
    return out;
}
function audioK() { if (mh.audioK === undefined) mh.audioK = tryClass(["UnityEngine.AudioSource"], [img("UnityEngine.AudioModule"), core()]); return mh.audioK; }
function muteHideStep(now) {
    if (now - mh.at < 1000) return;
    mh.at = now;
    var AK = audioK(), RK = core().class("UnityEngine.Renderer"), seenA = {}, seenR = {};
    rigsNow().list.forEach(function (e) {
        var mute = p.muteAll || !!mh.muted[e.actor], hide = !!mh.hidden[e.actor];
        if (AK && (mute || mh.mutedSrc[e.actor])) {
            var srcs = compsIn(e.rig, AK);
            srcs.forEach(function (s) { s.method("set_mute").invoke(mute); });
            if (mute) { if (!mh.mutedSrc[e.actor]) mh.mutedSrc[e.actor] = srcs.map(keep); seenA[e.actor] = 1; } else delete mh.mutedSrc[e.actor];
        }
        if (hide) {
            var list = mh.offRend[e.actor] || [];
            compsIn(e.rig, RK).forEach(function (rd0) { if (rd0.method("get_enabled").invoke()) { rd0.method("set_enabled").invoke(false); list.push(keep(rd0)); } });
            mh.offRend[e.actor] = list; seenR[e.actor] = 1;
        } else if (mh.offRend[e.actor]) mhShow(e.actor);
    });
    for (var a in mh.offRend) if (!seenR[a]) mhShow(a);
    for (var b in mh.mutedSrc) if (!seenA[b]) mhUnmute(b);
}
// some copies reuse the rig for the next player, so whoever leaves gets their rig and sound switched back on first
function mhShow(a) { mh.offRend[a].forEach(function (rd1) { safe("unhide", function () { if (alive(rd1)) rd1.method("set_enabled").invoke(true); }); }); delete mh.offRend[a]; }
function mhUnmute(b) { mh.mutedSrc[b].forEach(function (s) { safe("unmute src", function () { if (alive(s)) s.method("set_mute").invoke(false); }); }); delete mh.mutedSrc[b]; }
function muteHideReset() { Object.keys(mh.offRend).forEach(mhShow); Object.keys(mh.mutedSrc).forEach(mhUnmute); }
function muteHideOff() { p.muteAll = false; mh.muted = {}; mh.hidden = {}; mh.at = 0; safe("unmute", function () { muteHideStep(Date.now()); }); }

// ---- join / leave alerts + room history
var hist = { list: [], cur: "" };
function alertsStep() {
    var now = {}; info.players.forEach(function (e) { now[e.a] = e.name; });
    if (b2.seen && p.joinAlerts) {
        for (var a in now) if (!b2.seen[a]) notify(now[a] + " joined", 3, "info", "Room");
        for (var b in b2.seen) if (!now[b]) notify(b2.seen[b] + " left", 3, "info", "Room");
    }
    b2.seen = now;
    var rk = trans.key;
    if (rk && rk !== "none" && rk !== "?") {
        var n = info.players.length + 1;
        if (hist.cur !== rk) {
            hist.cur = rk;
            hist.list = hist.list.filter(function (h) { return h.code !== rk; });
            hist.list.unshift({ code: rk, at: new Date(), max: n });
            if (hist.list.length > 10) hist.list.pop();
        } else if (hist.list[0] && n > hist.list[0].max) hist.list[0].max = n;
    }
}

// colour: other players only accept InitializeNoobMaterial after the first one while your rig is inside the stump's
// friend-join capsule (GorillaComputer.friendJoinCollider checks it about once a second on THEIR side). so the
// plugin parks your networked rig in that capsule for ~1.6 s, sends the colour, then lets the rig go back.
// already standing in it: the rig stays on you, the colour goes out right away and once more after everyone's next check
var colJob = null;
function capsuleCenter() {
    var c = staticInstance(C.Computer); if (!c) return null;
    var fc = fieldOf(c, ["friendJoinCollider"]); if (!alive(fc)) return null;
    var cap = opt(function () { return fc.field("thisCapsule").value; }, null);
    if (alive(cap)) { var b = opt(function () { return X(cap.method("get_bounds").invoke().method("get_center").invoke()); }, null); if (b && len3(b) > 0.01) return b; }
    return pos3(fc);
}
// is this rig where the game looks for players: a sphere at the collider's own position with the capsule's radius
// (GorillaFriendCollider.UpdatePlayersInSphere). k < 1 = well inside, so standing on the edge doesn't flip back and forth
function inColorZone(rig, k) {
    return opt(function () {
        var fc = fieldOf(staticInstance(C.Computer), ["friendJoinCollider"]); if (!alive(fc) || !alive(rig)) return false;
        return len3(sub3(rigBody(rig), pos3(fc))) < fc.field("thisCapsule").value.method("get_radius").invoke() * k;
    }, false);
}
function colorLocal(r, g, b) {
    var did = false;
    var m = findM(G.offRig.class, "InitializeNoobMaterialLocal");
    if (m) did = opt(function () { var a = [r, g, b]; for (var i = 3; i < m.parameterCount; i++) a.push(false); var f = m.bind(G.offRig); f.invoke.apply(f, a); return true; }, false);
    if (!did) safe("color direct", function () { G.offRig.field("materialsToChangeTo").value.get(0).method("set_color").invoke([r, g, b, 1]); });
    safe("color tagger", function () { if (findM(G.tagger.class, "UpdateColor", 3)) call(G.tagger, "UpdateColor", [r, g, b]); });
}
function colorRpc(c) {
    rpc(myView(), "InitializeNoobMaterial", RT.All, rpcArgs(C.VRRig, "InitializeNoobMaterial", function (t, n) { return n < 3 ? { f: c[n] } : { b: false }; }));
}
var MAX_COL = 2147483647;   // not Infinity: the computer turns that into -2147483648
function limitColor(ch, v) { return ["Red", "Green", "Blue"].map(function (n) { return ch === "All" || ch.indexOf(n) >= 0 ? v : 0; }); }
function setColor(r, g, b) {
    colorLocal(r, g, b);
    safe("colorprefs", function () {
        var PP = core().class("UnityEngine.PlayerPrefs");
        PP.method("SetFloat").invoke(Il2Cpp.string("redValue"), r); PP.method("SetFloat").invoke(Il2Cpp.string("greenValue"), g); PP.method("SetFloat").invoke(Il2Cpp.string("blueValue"), b);
        PP.method("Save").invoke();
    });
    if (!C.VRRig || !hasM(C.VRRig, "InitializeNoobMaterial") || !netRigOnly()) return;
    if (colJob && colJob.phase === "zone") { colJob.rgb = [r, g, b]; colorRpc(colJob.rgb); colJob.at = Date.now() + 1600; return; }
    if (!colJob && inColorZone(netRigOnly(), 0.9)) { colJob = { rgb: [r, g, b], c: null, phase: "zone", at: Date.now() + 1600 }; colorRpc(colJob.rgb); return; }
    if (rigBusy()) { colorRpc([r, g, b]); notify("ghost / invis is holding your rig: colour sent without the stump trick, others may not see it", 5, "warning", "Colour"); return; }
    // rainbow / strobe call this over and over: keep the rig at the stump and just send each new colour
    if (colJob) { colJob.rgb = [r, g, b]; if (colJob.phase === "hold") { colorRpc(colJob.rgb); colJob.at = Date.now() + 900; } return; }
    colJob = { rgb: [r, g, b], c: null, phase: "", at: 0 };
}
function colorStep(now) {
    if (!colJob) return;
    if (colJob.phase === "zone") {
        if (!inColorZone(netRigOnly(), 1)) {                       // walked out before everyone's check: finish it from the stump
            if (rigBusy()) { colJob = null; return; }
            colJob.phase = "";
        } else {
            if (now < colJob.at) return;
            colorRpc(colJob.rgb); colJob = null;
            notify("colour sent, you're in the stump so your rig stayed put", 2, "success", "Colour");
            return;
        }
    } else if (colJob.c && inColorZone(G.offRig, 0.9)) {           // rainbow / strobe had the rig parked and you walked in: give it back
        rigFree("color"); colJob.c = null; colJob.phase = "zone"; colJob.at = now + 1600; colorRpc(colJob.rgb);
        return;
    }
    var n = rigTake("color"); if (!n) { colJob = null; return; }
    if (!colJob.c) {
        colJob.c = capsuleCenter();
        if (!colJob.c) { colorRpc(colJob.rgb); rigFree("color"); colJob = null; notify("no stump collider in this copy: colour sent anyway", 4, "warning", "Colour"); return; }
        colJob.phase = "wait"; colJob.at = now + 1600;
    }
    setPos(n, colJob.c); copyPose(n);
    if (now < colJob.at) return;
    if (colJob.phase === "wait") { colorRpc(colJob.rgb); colJob.phase = "hold"; colJob.at = now + 900; return; }
    rigFree("color"); colJob = null;
    notify("colour sent from the stump", 2, "success", "Colour");
}

// ---- room browser: the server only sends the room list to clients sitting in the lobby, and only rooms that are
// visible. private (hidden) rooms are never sent to anyone, so they can't be listed
var rbz = { hooked: false, map: {}, scanning: false, updates: 0 };
function roomListHook() {
    if (rbz.hooked) return;
    var K = tryClass(["Photon.Realtime.LobbyCallbacksContainer"], [img("PhotonRealtime")]);
    var m = K ? findM(K, "OnRoomListUpdate", 1) : null;
    if (!m) throw new Error("no room list callback in this copy");
    Interceptor.attach(m.virtualAddress, function (args) { try { readRooms(new Il2Cpp.Object(args[1])); } catch (e) { log("room list: " + e); } });
    rbz.hooked = true;
}
function readRooms(list) {
    var n = Number(list.method("get_Count").invoke());
    for (var i = 0; i < n; i++) {
        var ri = list.method("get_Item").invoke(i);
        var name = str(ri.method("get_Name").invoke());
        if (!name) continue;
        if (ri.field("RemovedFromList").value) { delete rbz.map[name]; continue; }
        var mode = opt(function () { var h = ri.method("get_CustomProperties").invoke(); var v = findM(h.class, "get_Item", 1).bind(h).invoke(Il2Cpp.string("gameMode")); return alive(v) ? str(new Il2Cpp.String(v.handle)) : ""; }, "");
        rbz.map[name] = { name: name, n: Number(ri.method("get_PlayerCount").invoke()), max: Number(ri.method("get_MaxPlayers").invoke()), open: !!ri.method("get_IsOpen").invoke(), mode: mode };
    }
    rbz.updates++;
}
function roomScan() {
    if (inRoom()) throw new Error("leave the room first: the server only sends the room list in the lobby");
    roomListHook();
    rbz.map = {}; rbz.updates = 0;
    if (opt(function () { return !!pn("get_InLobby"); }, false)) { notify("already in the lobby, list updates as rooms change", 3, "info", "Rooms"); rbz.scanning = true; return; }
    if (!/ConnectedToMaster/.test(netState())) throw new Error("not connected to Photon yet (" + netState() + ")");
    pn("JoinLobby", []);
    rbz.scanning = true;
    notify("joined the lobby, rooms show up in the player tab", 3, "info", "Rooms");
}
function roomScanStop() { rbz.scanning = false; if (opt(function () { return !!pn("get_InLobby"); }, false)) safe("leave lobby", function () { pn("LeaveLobby", []); }); }

// ---- skeleton ESP (only you)
var sk = { map: {} };
function skeletonStep() {
    var seen = {};
    if (p.skeleton) {
        rigsNow().list.forEach(function (e) {
            var k = e.rig.handle.toString(); seen[k] = 1;
            var o = sk.map[k];
            if (!o || !alive(o.go)) {
                var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_skel"));
                var lr = keep(go.method("AddComponent", 1).invoke(tryClass(["UnityEngine.LineRenderer"], [core()]).type.object));
                lr.method("set_positionCount").invoke(5); lr.method("set_startWidth").invoke(0.012); lr.method("set_endWidth").invoke(0.012);
                o = sk.map[k] = { go: go, lr: lr, tagged: null };
            }
            var tg = false;
            for (var q = 0; q < info.players.length; q++) if (info.players[q].a === e.actor) { tg = info.players[q].tagged; break; }
            if (o.tagged !== tg) { o.lr.method("set_material").invoke(gunMat(tg ? [1, 0.2, 0.2, 1] : [1, 1, 1, 1])); o.tagged = tg; }
            var pt = function (n) { return X(e.rig.field(n).value.field("rigTarget").value.method("get_position").invoke()); };
            var body = rigBody(e.rig), pts = [pt("leftHand"), body, pt("head"), body, pt("rightHand")];
            for (var i = 0; i < 5; i++) o.lr.method("SetPosition").invoke(i, pts[i]);
        });
    }
    for (var k in sk.map) if (!seen[k]) { try { C.UObject.method("Destroy", 1).invoke(sk.map[k].go); } catch (e) {} delete sk.map[k]; }
}

// ==========================================================================================
// v3.23 (all local, only you see it): 2D box / corners, 3D box / capsule, movement prediction, wireframe,
// collider view, heat map. LineRenderers for per-player shapes, line meshes (MeshTopology.Lines) for the map
// ==========================================================================================
function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
var esp = { map: {}, LR: null, vel: {}, lc: undefined };
function espLR() {
    if (!esp.LR) esp.LR = tryClass(["UnityEngine.LineRenderer"], [core()]);
    var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_esp"));
    var lr = keep(go.method("AddComponent", 1).invoke(esp.LR.type.object));
    safe("esp lr", function () { lr.method("set_shadowCastingMode").invoke(0); lr.method("set_numCapVertices").invoke(0); });
    return { go: go, lr: lr, n: -1, ck: "", w: -1 };
}
// one LineRenderer per polyline in a slot; spare ones get 0 points (kept for the next frame)
function espDraw(o, slot, polys, col, w) {
    var set = o[slot] || (o[slot] = []);
    while (set.length < polys.length) set.push(espLR());
    var ck = col.join(","), mat = null;
    for (var i = 0; i < set.length; i++) {
        var l = set[i], pts = polys[i];
        if (!alive(l.go)) l = set[i] = espLR();
        if (!pts || !pts.length) { if (l.n !== 0) { l.lr.method("set_positionCount").invoke(0); l.n = 0; } continue; }
        if (l.ck !== ck) { l.lr.method("set_material").invoke(mat || (mat = gunMat(col))); l.ck = ck; }
        if (Math.abs(l.w - w) > 0.0005) { l.lr.method("set_startWidth").invoke(w); l.lr.method("set_endWidth").invoke(w); l.w = w; }
        if (l.n !== pts.length) { l.lr.method("set_positionCount").invoke(pts.length); l.n = pts.length; }
        for (var j = 0; j < pts.length; j++) l.lr.method("SetPosition").invoke(j, pts[j]);
    }
}
function espKill(o) {
    for (var s in o) if (Array.isArray(o[s])) o[s].forEach(function (l) { try { C.UObject.method("Destroy", 1).invoke(l.go); } catch (e) {} });
}
function espClear() { for (var k in esp.map) espKill(esp.map[k]); esp.map = {}; esp.vel = {}; }
// colours stay on a few fixed steps so gunMat's cache doesn't grow every frame
function espCol(a, tagged, now, role) {
    if (p.espColMode === "Rainbow") { var c = hsv((Math.floor(((now / 25 + a * 47) % 360) / 15) * 15) / 360); return [c[0], c[1], c[2], 1]; }
    if (p.espColMode === "Custom") return [p.espCustom[0], p.espCustom[1], p.espCustom[2], 1].map(function (x) { return Math.round(x * 20) / 20; });
    return role ? role.col : tagged ? [1, 0.2, 0.2, 1] : [0.3, 1, 0.4, 1];
}
// closed loops around an axis: two rings + two profile loops (semicircle top, semicircle bottom). origin / axes in
// world space for ESP, unit axes at 0 for the collider meshes
function capLoops(o, ax, az, up, r, c1, c2, seg) {
    var P = function (x, y, z) { return add3(o, add3(mul3(ax, x), add3(mul3(up, y), mul3(az, z)))); };
    var ring = function (y) { var l = []; for (var i = 0; i <= seg; i++) { var t = i / seg * Math.PI * 2; l.push(P(Math.cos(t) * r, y, Math.sin(t) * r)); } return l; };
    var prof = function (useX) {
        var l = [], h = seg / 2;
        for (var i = 0; i <= h; i++) { var t = i / h * Math.PI, a = Math.cos(t) * r, y = c2 + Math.sin(t) * r; l.push(useX ? P(a, y, 0) : P(0, y, a)); }
        for (var j = 0; j <= h; j++) { var u = Math.PI + j / h * Math.PI, b = Math.cos(u) * r, y2 = c1 + Math.sin(u) * r; l.push(useX ? P(b, y2, 0) : P(0, y2, b)); }
        l.push(l[0]);
        return l;
    };
    return [ring(c1), ring(c2), prof(true), prof(false)];
}
function box2d(c, pts, cr, cu, style) {
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    pts.forEach(function (q) { var d = sub3(q, c), x = dot3(d, cr), y = dot3(d, cu); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
    x0 -= 0.12; x1 += 0.12; y1 += 0.15; y0 -= 0.45; // head top + legs (feet aren't tracked)
    var P = function (x, y) { return add3(c, add3(mul3(cr, x), mul3(cu, y))); };
    if (style === "Full") return [[P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1), P(x0, y0)]];
    var lx = (x1 - x0) * 0.3, ly = (y1 - y0) * 0.25;
    return [[P(x0, y0 + ly), P(x0, y0), P(x0 + lx, y0)], [P(x1 - lx, y0), P(x1, y0), P(x1, y0 + ly)],
        [P(x1, y1 - ly), P(x1, y1), P(x1 - lx, y1)], [P(x0 + lx, y1), P(x0, y1), P(x0, y1 - ly)]];
}
// 3D shapes in the rig's own yaw frame, so they turn with the body
function box3d(c, pts, f, style) {
    var fz = norm3([f[0], 0, f[2]]); if (!len3(fz)) fz = [0, 0, 1];
    var rx = [fz[2], 0, -fz[0]], up = [0, 1, 0];
    var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
    pts.forEach(function (q) { var d = sub3(q, c), x = dot3(d, rx), y = d[1], z = dot3(d, fz); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    y1 += 0.15; y0 -= 0.45;
    if (style === "Capsule") {
        var r = Math.max(0.3, Math.min(0.6, Math.max(x1 - x0, z1 - z0) / 2 + 0.05));
        return capLoops(add3(c, add3(mul3(rx, (x0 + x1) / 2), mul3(fz, (z0 + z1) / 2))), rx, fz, up, r, y0 + r, Math.max(y0 + r, y1 - r), 16);
    }
    x0 -= 0.1; x1 += 0.1; z0 -= 0.1; z1 += 0.1;
    var P = function (x, y, z) { return add3(c, add3(mul3(rx, x), add3(mul3(up, y), mul3(fz, z)))); };
    var b = [P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1)], t = [P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)];
    // one path over all 12 edges (a few walked twice)
    return [[b[0], b[1], b[2], b[3], b[0], t[0], t[1], b[1], t[1], t[2], b[2], t[2], t[3], b[3], t[3], t[0]]];
}
function linecast(a, b) {
    if (esp.lc === undefined) esp.lc = opt(function () { return physics().class("UnityEngine.Physics").method("Linecast").overload("UnityEngine.Vector3", "UnityEngine.Vector3", "System.Int32", "UnityEngine.QueryTriggerInteraction"); }, null);
    return esp.lc ? !!esp.lc.invoke(a, b, -129, 1) : false;
}
// where the body will be in predT seconds: smoothed velocity from the rig's own movement (works on every copy),
// gravity arc while they're clearly in the air, cut at the first wall / floor
function predictPts(k, body, now) {
    var v = esp.vel[k];
    if (!v) { esp.vel[k] = { p: body, t: now, v: [0, 0, 0] }; return null; }
    var dt = (now - v.t) / 1000;
    if (dt >= 0.02) {
        var inst = mul3(sub3(body, v.p), 1 / dt);
        if (len3(inst) > 60) inst = v.v; // teleport / respawn
        v.v = add3(mul3(v.v, 0.65), mul3(inst, 0.35)); v.p = body; v.t = now;
    }
    if (len3(v.v) < 0.6) return null;
    var air = Math.abs(v.v[1]) > 0.8, out = [body], steps = 8, prev = body;
    for (var i = 1; i <= steps; i++) {
        var t = p.predT * i / steps, q = add3(body, mul3(v.v, t));
        if (air) q[1] -= 4.905 * t * t;
        if (linecast(prev, q)) break;
        out.push(q); prev = q;
    }
    return out.length > 1 ? out : null;
}
function espStep(now) {
    var on = p.box2d !== "Off" || p.box3d !== "Off" || p.predict, seen = {};
    if (on) {
        var cam = opt(function () { return core().class("UnityEngine.Camera").method("get_main").invoke(); }, null);
        var ct = alive(cam) ? tr(cam) : null, eye = ct ? X(ct.method("get_position").invoke()) : pos3(G.head);
        var cr = ct ? X(ct.method("get_right").invoke()) : [1, 0, 0], cu = ct ? X(ct.method("get_up").invoke()) : [0, 1, 0];
        var tg = {}, ro = {}; info.players.forEach(function (q) { tg[q.a] = q.tagged; ro[q.a] = q.role; });
        rigsNow().list.forEach(function (e) {
            var k = e.rig.handle.toString(); seen[k] = 1;
            var o = esp.map[k] || (esp.map[k] = {});
            var pt = function (n) { return X(e.rig.field(n).value.field("rigTarget").value.method("get_position").invoke()); };
            var body = rigBody(e.rig), pts = [pt("head"), pt("leftHand"), pt("rightHand"), body];
            var col = espCol(e.actor, !!tg[e.actor], now, ro[e.actor]), w = p.espWidth * (1 + len3(sub3(body, eye)) / 8); // far boxes stay readable
            espDraw(o, "b2", p.box2d === "Off" ? [] : box2d(body, pts, cr, cu, p.box2d), col, w);
            var bt = fieldOf(e.rig, ["bodyTransform"]), f = alive(bt) ? X(bt.method("get_forward").invoke()) : fwd(e.rig);
            espDraw(o, "b3", p.box3d === "Off" ? [] : box3d(body, pts, f, p.box3d), col, w);
            var pr = p.predict ? predictPts(k, body, now) : null;
            espDraw(o, "pr", pr ? [pr] : [], col, w * 0.8);
        });
    }
    for (var k in esp.map) if (!seen[k]) { espKill(esp.map[k]); delete esp.map[k]; delete esp.vel[k]; }
}

// ---- line meshes. Quest GLES has no GL.wireframe, so wireframe = a copy of the mesh drawn as MeshTopology.Lines (3)
var LM = { cache: {}, made: [], bad: 0, M: null, I32: null, V3: null, MF: null, MR: null, SMR: null };
function lmK() {
    if (LM.M) return;
    LM.M = core().class("UnityEngine.Mesh"); LM.I32 = Il2Cpp.corlib.class("System.Int32"); LM.V3 = core().class("UnityEngine.Vector3");
    LM.MF = core().class("UnityEngine.MeshFilter"); LM.MR = core().class("UnityEngine.MeshRenderer"); LM.SMR = core().class("UnityEngine.SkinnedMeshRenderer");
}
// verts: an Il2Cpp Vector3[] (from a mesh) or a Float32Array of xyz; idx: Int32Array of line pairs
function lmNew(verts, nv, idx) {
    lmK();
    var m = keep(LM.M.alloc()); m.method(".ctor", 0).invoke();
    if (nv > 65000) safe("index format", function () { m.method("set_indexFormat").invoke(1); });
    var va = verts;
    if (verts instanceof Float32Array) { va = Il2Cpp.array(LM.V3, nv); va.elements.handle.writeByteArray(verts.buffer); }
    m.method("set_vertices").invoke(va);
    var ia = Il2Cpp.array(LM.I32, idx.length); ia.elements.handle.writeByteArray(idx.buffer);
    m.method("SetIndices").overload("System.Int32[]", "UnityEngine.MeshTopology", "System.Int32").invoke(ia, 3, 0);
    LM.made.push(m);
    return m;
}
// unique triangle edges of a readable mesh (one line mesh per source mesh, shared by every object using it)
function lmFromMesh(src, skinned) {
    var k = src.handle.toString() + (skinned ? "s" : "");
    if (k in LM.cache && (!LM.cache[k] || alive(LM.cache[k]))) return LM.cache[k];
    var out = null;
    try {
        if (!opt(function () { return src.method("get_isReadable").invoke(); }, true)) throw new Error("not readable");
        var tris = src.method("get_triangles").invoke(), nt = tris.length;
        var verts = src.method("get_vertices").invoke(), nv = verts.length;
        if (nt >= 3 && nv && nt <= 900000) {
            var t = new Int32Array(tris.elements.handle.readByteArray(nt * 4)), seen = new Set(), L = new Int32Array(nt * 2), n = 0;
            for (var i = 0; i + 2 < nt; i += 3) for (var e = 0; e < 3; e++) {
                var a = t[i + e], b = t[i + (e + 1) % 3];
                if (a > b) { var s0 = a; a = b; b = s0; }
                var key = a * nv + b;
                if (seen.has(key)) continue;
                seen.add(key); L[n++] = a; L[n++] = b;
            }
            out = lmNew(verts, nv, L.slice(0, n));
            if (skinned) { out.method("set_boneWeights").invoke(src.method("get_boneWeights").invoke()); out.method("set_bindposes").invoke(src.method("get_bindposes").invoke()); }
        }
    } catch (e) { LM.bad++; out = null; }
    LM.cache[k] = out;
    return out;
}
function lmLoops(loops) {
    var nv = 0; loops.forEach(function (l) { nv += l.length; });
    var V = new Float32Array(nv * 3), I = [], at = 0;
    loops.forEach(function (l) {
        l.forEach(function (q, i) { V[(at + i) * 3] = q[0]; V[(at + i) * 3 + 1] = q[1]; V[(at + i) * 3 + 2] = q[2]; if (i) I.push(at + i - 1, at + i); });
        at += l.length;
    });
    return lmNew(V, nv, new Int32Array(I));
}
function lmAttach(parent, mesh, mat) {
    lmK();
    var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_wire"));
    if (parent) tr(go).method("SetParent", 2).invoke(parent, false);
    go.method("AddComponent", 1).invoke(LM.MF.type.object).method("set_sharedMesh").invoke(mesh);
    var mr = go.method("AddComponent", 1).invoke(LM.MR.type.object);
    mr.method("set_sharedMaterial").invoke(mat);
    safe("wire shadows", function () { mr.method("set_shadowCastingMode").invoke(0); mr.method("set_receiveShadows").invoke(false); });
    return go;
}
function lmKillAll(list) { list.forEach(function (o) { try { if (alive(o)) C.UObject.method("Destroy", 1).invoke(o); } catch (e) {} }); }
// meshes are only freed when nothing (wireframe or collider view) uses them any more
function lmFree() { if (Object.keys(cv.by).length || Object.keys(wf.rigs).length) return; lmKillAll(LM.made); LM.made = []; LM.cache = {}; LM.bad = 0; }
function underRig(c) { return !!opt(function () { return alive(inParent(c, C.VRRig)); }, false); }
function ourObj(go) { return str(go.method("get_name").invoke()).indexOf("gtc_") === 0; }
function wireMat(slot, col) {
    var m = slot.mat;
    if (!m || !alive(m)) { m = slot.mat = gunMatNew(col); slot.ck = ""; }
    var ck = col.map(function (x) { return x.toFixed(2); }).join(",");
    if (slot.ck !== ck) { m.method("set_color").invoke(col); slot.ck = ck; }
    return m;
}

// ---- wireframe players: the other gorillas' skinned mesh drawn as lines on their own bones
var wf = { rigs: {}, m: {}, me: {} };
function wireStep(now) {
    var seen = {};
    if (p.wire && roomKey() !== "none") {
        var mat = wireMat(wf.m, p.wireCol);
        rigsNow().list.forEach(function (e) {
            var k = e.rig.handle.toString(); seen[k] = 1;
            var w = wf.rigs[k];
            if (w && alive(w)) return;
            var go = wireRig(e.rig, mat); if (go) wf.rigs[k] = go;
        });
    }
    if (p.wireMe && alive(G.offRig)) {
        var mk = G.offRig.handle.toString(); seen[mk] = 1;
        // editing the custom colour picks Custom (it was silently ignored while the mode stayed on My Gorilla)
        var cc = String(p.wireMeCustom);
        if (wf.cc !== undefined && wf.cc !== cc) p.wireMeMode = "Custom";
        wf.cc = cc;
        // myColor: the networked rig has your real colour, the offline rig's material read as black
        var c0 = p.wireMeMode === "Custom" ? p.wireMeCustom : p.wireMeMode === "Rainbow" ? hsv((now / 4000) % 1) : opt(myColor, p.wireCol);
        var mm = wireMat(wf.me, [c0[0], c0[1], c0[2], 1]);
        if (!(wf.rigs[mk] && alive(wf.rigs[mk]))) wf.rigs[mk] = wireRig(G.offRig, mm);
    }
    for (var k in wf.rigs) if (!seen[k]) { lmKillAll([wf.rigs[k]]); delete wf.rigs[k]; }
}
function setRootBone(smr, t) { if (hasM(smr.class, "set_rootBone")) smr.method("set_rootBone").invoke(t); else icall("SkinnedMeshRenderer::set_rootBone", "void", ["pointer", "pointer"])(smr.handle, t.handle); }
function wireRig(rig, mat) {
    var skin = fieldOf(rig, ["mainSkin"]); if (!alive(skin)) return null;
    var lm = lmFromMesh(skin.method("get_sharedMesh").invoke(), true);
    if (!lm) throw new Error("the gorilla mesh is stripped (not readable) in this copy");
    var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_wire_rig"));
    tr(go).method("SetParent", 2).invoke(tr(rig), false);
    var smr = go.method("AddComponent", 1).invoke(LM.SMR.type.object);
    smr.method("set_sharedMesh").invoke(lm);
    smr.method("set_bones").invoke(skin.method("get_bones").invoke());
    setRootBone(smr, skin.method("get_rootBone").invoke());
    smr.method("set_sharedMaterial").invoke(mat);
    safe("wire rig offscreen", function () { smr.method("set_updateWhenOffscreen").invoke(true); smr.method("set_shadowCastingMode").invoke(0); });
    return go;
}
function wireOff() { p.wire = false; p.wireMe = false; for (var k in wf.rigs) lmKillAll([wf.rigs[k]]); wf.rigs = {}; lmFree(); }

// ---- collider view: green = solid you can see, red = solid with no visible renderer (invisible wall),
// yellow = trigger (zone / button / tag volume). only colliders within range, rebuilt as you move
var cv = { by: {}, seen: {}, scanAt: 0, hid: [], hidSet: {}, hide: false, arr: null, ref: null, i: 0, objs: [], at: null, trig: null, range: 0, m: { s: {}, i: {}, t: {} }, unit: {}, cap: {}, R: null, n: [0, 0, 0] };
var CV_COL = { s: [0.2, 1, 0.35, 0.8], i: [1, 0.15, 0.15, 0.9], t: [1, 0.9, 0.1, 0.6] };
function cvUnit(kind) {
    var u = cv.unit[kind];
    if (u && alive(u)) return u;
    if (kind === "box") {
        var V = new Float32Array([-.5, -.5, -.5, .5, -.5, -.5, .5, -.5, .5, -.5, -.5, .5, -.5, .5, -.5, .5, .5, -.5, .5, .5, .5, -.5, .5, .5]);
        u = lmNew(V, 8, new Int32Array([0, 1, 1, 2, 2, 3, 3, 0, 4, 5, 5, 6, 6, 7, 7, 4, 0, 4, 1, 5, 2, 6, 3, 7]));
    } else u = lmLoops(capLoops([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], 0.5, 0, 0, 24)); // sphere: rings + profiles collapse to 3 circles
    return (cv.unit[kind] = u);
}
function cvCapsule(r, h) {
    var k = r.toFixed(3) + "/" + h.toFixed(3), m = cv.cap[k];
    if (m && alive(m)) return m;
    var c = Math.max(0, h / 2 - r);
    return (cv.cap[k] = lmLoops(capLoops([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 1, 0], r, -c, c, 16)));
}
function colStep(now) {
    if (!p.colView) { if (cv.arr || cv.rarr || Object.keys(cv.by).length || cv.hid.length) colOff(); return; }
    lmK();
    if (!p.colHide && cv.hid.length) cvUnhide();
    var me = pos3(G.player);
    var stale = (p.colHide && !cv.hide) || !cv.at || len3(sub3(me, cv.at)) > p.colRange / 2 || cv.trig !== p.colTrig || cv.range !== p.colRange || now - cv.scanAt > 8000;
    if (!cv.arr && !cv.rarr && stale) {
        cv.hide = p.colHide; cv.scanAt = now; cv.seen = {};
        if (!cv.R) cv.R = core().class("UnityEngine.Renderer");
        cv.rarr = C.UObject.method("FindObjectsOfType", 1).invoke(cv.R.type.object);
        cv.rref = new Il2Cpp.Object(cv.rarr.handle).ref(false); cv.ri = 0; cv.rb = []; cv.at = me;
        return;
    }
    if (cv.rarr) {
        var t1 = Date.now();
        for (; cv.ri < cv.rarr.length && Date.now() - t1 < 5; cv.ri++) {
            var rr = cv.rarr.get(cv.ri);
            try {
                var rn = rr.class.name, rk = rr.handle.toString();
                if (!alive(rr) || (rn !== "MeshRenderer" && rn !== "SkinnedMeshRenderer")) continue;
                if (!cv.hidSet[rk] && !rr.method("get_enabled").invoke()) continue;
                if (ourObj(rr.method("get_gameObject").invoke())) continue;
                // Hide World: every map mesh off (players, your body and our lines stay), colliders still work
                if (p.colHide && !cv.hidSet[rk] && !underRig(rr)) { rr.method("set_enabled").invoke(false); cv.hid.push(keep(rr)); cv.hidSet[rk] = 1; }
                var rbb = rr.method("get_bounds").invoke(), rc = X(rbb.field("m_Center").value), re = X(rbb.field("m_Extents").value);
                if (len3(sub3(rc, me)) - len3(re) > p.colRange + 5) continue;
                cv.rb.push([rc[0] - re[0], rc[1] - re[1], rc[2] - re[2], rc[0] + re[0], rc[1] + re[1], rc[2] + re[2]]);
            } catch (e) {}
        }
        if (cv.ri < cv.rarr.length) return;
        cv.rarr = null; cv.rref = refFree(cv.rref);
        cv.arr = C.UObject.method("FindObjectsOfType", 1).invoke(physics().class("UnityEngine.Collider").type.object);
        cv.ref = new Il2Cpp.Object(cv.arr.handle).ref(false); cv.i = 0; cv.at = me; cv.trig = p.colTrig; cv.range = p.colRange; cv.n = [0, 0, 0];
    }
    if (!cv.arr) return;
    var mats = { s: wireMat(cv.m.s, CV_COL.s), i: wireMat(cv.m.i, CV_COL.i), t: wireMat(cv.m.t, CV_COL.t) };
    var t0 = Date.now();
    for (; cv.i < cv.arr.length && Date.now() - t0 < 5; cv.i++) {
        var c = cv.arr.get(cv.i);
        try {
            if (!alive(c) || !c.method("get_enabled").invoke()) continue;
            var trig = !!c.method("get_isTrigger").invoke();
            if (trig && !p.colTrig) continue;
            var b = c.method("get_bounds").invoke(), ctr = X(b.field("m_Center").value), ext = X(b.field("m_Extents").value);
            if (len3(sub3(ctr, me)) - len3(ext) > p.colRange) continue;
            var ch0 = c.handle.toString(); cv.seen[ch0] = 1;
            if (cv.by[ch0] && alive(cv.by[ch0])) continue;
            var go = c.method("get_gameObject").invoke();
            if (ourObj(go) || underRig(c)) continue;
            if (opt(function () { return alive(inParent(c, G.player.class)); }, false)) continue; // your own body
            var kind = trig ? "t" : "s";
            if (!trig) { var r = goComp(go, cv.R); if ((!r || !r.method("get_enabled").invoke()) && !cvCovered(ctr, ext)) kind = "i"; }
            var cn = c.class.name, mesh = null, obj = null;
            if (cn === "BoxCollider") {
                obj = lmAttach(tr(go), cvUnit("box"), mats[kind]);
                tr(obj).method("set_localPosition").invoke(c.method("get_center").invoke()); tr(obj).method("set_localScale").invoke(c.method("get_size").invoke());
            } else if (cn === "SphereCollider") {
                var d = c.method("get_radius").invoke() * 2;
                obj = lmAttach(tr(go), cvUnit("sphere"), mats[kind]);
                tr(obj).method("set_localPosition").invoke(c.method("get_center").invoke()); tr(obj).method("set_localScale").invoke([d, d, d]);
            } else if (cn === "CapsuleCollider") {
                var dir = c.method("get_direction").invoke();
                obj = lmAttach(tr(go), cvCapsule(c.method("get_radius").invoke(), c.method("get_height").invoke()), mats[kind]);
                tr(obj).method("set_localPosition").invoke(c.method("get_center").invoke());
                tr(obj).method("set_localEulerAngles").invoke(dir === 0 ? [0, 0, 90] : dir === 2 ? [90, 0, 0] : [0, 0, 0]);
            } else if (cn === "MeshCollider") {
                var src = c.method("get_sharedMesh").invoke();
                if (alive(src) && (mesh = lmFromMesh(src, false))) obj = lmAttach(tr(go), mesh, mats[kind]);
            }
            if (obj) { cv.by[ch0] = obj; cv.n[kind === "s" ? 0 : kind === "i" ? 1 : 2]++; }
        } catch (e) {}
    }
    if (cv.i >= cv.arr.length) {
        cv.arr = null; cv.ref = refFree(cv.ref);
        for (var h in cv.by) if (!cv.seen[h] || !alive(cv.by[h])) { lmKillAll([cv.by[h]]); delete cv.by[h]; }
    }
}
// share of the (padded) collider box inside any visible mesh's bounds
function cvCovered(ctr, ext) {
    var a = [], b = [], vol = 1, i, j;
    for (i = 0; i < 3; i++) { a[i] = ctr[i] - ext[i] - 0.05; b[i] = ctr[i] + ext[i] + 0.05; vol *= b[i] - a[i]; }
    for (j = 0; j < cv.rb.length; j++) {
        var q = cv.rb[j], v = 1;
        for (i = 0; i < 3 && v > 0; i++) v *= Math.max(0, Math.min(b[i], q[i + 3]) - Math.max(a[i], q[i]));
        if (v / vol > 0.25) return true;
    }
    return false;
}
function cvUnhide() { cv.hid.forEach(function (r) { try { if (alive(r)) r.method("set_enabled").invoke(true); } catch (e) {} }); cv.hid = []; cv.hidSet = {}; cv.hide = false; }
function colOff(keepHidden) { if (!keepHidden) cvUnhide(); for (var h in cv.by) lmKillAll([cv.by[h]]); cv.by = {}; cv.arr = null; cv.ref = refFree(cv.ref); cv.rarr = null; cv.rref = refFree(cv.rref); cv.at = null; lmFree(); }

// ---- heat map: the copy's ThermalSourceVolumes (campfires, heaters, cold zones). rings at the inner (full heat)
// and outer (fades out) radius coloured by temperature; Heat Tint Players recolours the chams by the heat where each player stands
var ht = { K: null, at: 0, srcs: [], map: {} };
// field names are obfuscated in PEPSI: fall back to the n-th float field (celsius, innerRadius, outerRadius)
function nthFloat(o, name, i) {
    try { return o.field(name).value; } catch (e) {}
    var fs = o.class.fields.filter(function (f) { return !f.isStatic && f.type.name === "System.Single"; });
    return o.field(fs[i].name).value;
}
function heatScan(now) {
    if (now - ht.at < 2000) return ht.srcs;
    ht.at = now;
    if (!ht.K) ht.K = tryClass(["ThermalSourceVolume"]);
    if (!ht.K) throw new Error("no ThermalSourceVolume in this copy");
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(ht.K.type.object), out = [];
    for (var i = 0; i < arr.length; i++) safe("heat src", function () {
        var s0 = arr.get(i), sc = opt(function () { return X(tr(s0).method("get_lossyScale").invoke())[0]; }, 1);
        out.push({ k: s0.handle.toString(), pos: pos3(s0), c: nthFloat(s0, "celsius", 0), r0: nthFloat(s0, "innerRadius", 1) * sc, r1: nthFloat(s0, "outerRadius", 2) * sc });
    });
    ht.srcs = out;
    return out;
}
function heatAt(pos) {
    var t = 20;
    ht.srcs.forEach(function (s0) {
        var d = len3(sub3(pos, s0.pos)), w = d <= s0.r0 ? 1 : d >= s0.r1 ? 0 : 1 - (d - s0.r0) / Math.max(0.01, s0.r1 - s0.r0);
        var v = 20 + (s0.c - 20) * w;
        t = s0.c >= 20 ? Math.max(t, v) : Math.min(t, v);
    });
    return t;
}
// -10 C blue -> 25 C yellow -> 60 C red, in tenths so there are only 11 materials
function heatCol(c) {
    var t = Math.round(Math.max(0, Math.min(1, (c + 10) / 70)) * 10) / 10, a, b, u;
    if (t < 0.5) { a = [0.15, 0.4, 1]; b = [1, 0.9, 0.2]; u = t * 2; } else { a = [1, 0.9, 0.2]; b = [1, 0.15, 0.1]; u = (t - 0.5) * 2; }
    return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, 0.7].map(function (x) { return Math.round(x * 100) / 100; });
}
function heatStep(now) {
    var seen = {};
    if (p.heat || p.heatRigs) {
        var srcs = heatScan(now);
        if (p.heat) srcs.forEach(function (s0) {
            seen[s0.k] = 1;
            var o = ht.map[s0.k] || (ht.map[s0.k] = {}), col = heatCol(s0.c), faint = [col[0], col[1], col[2], 0.35];
            var outer = capLoops(s0.pos, [1, 0, 0], [0, 0, 1], [0, 1, 0], s0.r1, 0, 0, 32), inner = capLoops(s0.pos, [1, 0, 0], [0, 0, 1], [0, 1, 0], s0.r0, 0, 0, 24);
            espDraw(o, "out", outer.slice(1), faint, 0.015);
            espDraw(o, "in", inner.slice(1), col, 0.03);
        });
    }
    for (var k in ht.map) if (!seen[k]) { espKill(ht.map[k]); delete ht.map[k]; }
}
function heatOff() { for (var k in ht.map) espKill(ht.map[k]); ht.map = {}; }

// ==========================================================================================
// v3.3: never it, object grab gun (ownership), doors, drums / instruments, player inspector + mod check
// ==========================================================================================
function neverItStep(now) {
    if (!p.neverIt || !isMaster() || now - (sp.never || 0) < 300) return;
    sp.never = now;
    var me = localP();
    if (!isTagged(me)) return;
    var m = mgr(); if (!m) return;
    if (isTagMode()) {
        var o = others(); if (!o.length) return;
        masterTag(o[Math.floor(Math.random() * o.length)]);
    } else {
        var hunted = fieldOf(m, ["currentHunted"]);
        var l = alive(hunted) ? hunted : infList();
        if (!alive(l)) return;
        var a = actor(me), n = l.method("get_Count").invoke();
        for (var i = n - 1; i >= 0; i--) if (actor(l.method("get_Item").invoke(i)) === a) l.method("RemoveAt").invoke(i);
    }
    if (now - (sp.neverTold || 0) > 5000) { sp.neverTold = now; notify("got tagged: undid it", 2, "info", "Never It"); }
}

// ---- object grab gun: any PhotonView that isn't a rig or the game manager. ownership moves to you (as master it is
// forced: TransferOwnership + the game's own AdminOnlySetOwner on RequestableOwnershipGuard), then the owner's
// transform is what everyone receives
function methodByParam(klass, name, count, typeHas) {
    for (var k = klass; k; k = k.parent) {
        var ms = k.methods;
        for (var i = 0; i < ms.length; i++) if (ms[i].name === name && ms[i].parameterCount === count && (!count || ms[i].parameters[0].type.name.indexOf(typeHas) >= 0)) return ms[i];
    }
    return null;
}
var grab = { obj: null, view: null, go: null, name: "", at: 0, prevT: false, list: null, listAt: 0, checked: false, aim: null, aimAt: 0 };
function netObjects(now) {
    if (grab.list && now - grab.listAt < 3000) return grab.list;
    grab.listAt = now; grab.list = [];
    if (!C.PView) return grab.list;
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(C.PView.type.object);
    var mv0 = opt(function () { return mgrView().handle.toString(); }, "");
    for (var i = 0; arr && i < arr.length; i++) {
        var v = arr.get(i);
        safe("netobj", function () {
            if (v.handle.toString() === mv0) return;
            var go = v.method("get_gameObject").invoke();
            if (C.VRRig && alive(inParent(go, C.VRRig))) return;
            grab.list.push({ view: v, go: go });
        });
    }
    return grab.list;
}
function rayDist(pt, from, dir) { var d = sub3(pt, from), t = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2]; if (t < 0) return { off: Infinity, t: t }; return { off: len3(sub3(d, mul3(dir, t))), t: t }; }
function takeOwnership(view, go) {
    var me = localP();
    if (isMaster()) {
        var tm = methodByParam(view.class, "TransferOwnership", 1, "Player");
        if (tm) safe("transfer", function () { tm.bind(view).invoke(me); });
        var RG = tryClass(["RequestableOwnershipGuard"]);
        var g = RG ? opt(function () { return inParent(go, RG); }, null) : null;
        if (alive(g)) {
            safe("guard rpc", function () { rpc(viewOf(g), "AdminOnlySetOwner", RT.All, [me]); });
            safe("guard set", function () { if (hasM(g.class, "TransferOwnership")) call(g, "TransferOwnership", [me]); });
        }
    }
    if (!opt(function () { return !!view.method("get_IsMine").invoke(); }, false)) safe("request own", function () { view.method("RequestOwnership").invoke(); });
}
// the networked object nearest the aim ray (rescanned every 100 ms while aiming)
function grabAimed(now, force) {
    if (!force && now - grab.aimAt < 100 && (!grab.aim || alive(grab.aim.go))) return grab.aim;
    grab.aimAt = now; grab.aim = null;
    var from = pos3(G.rightHand), dir = fwd(G.rightHand), bt = Infinity;
    netObjects(now).forEach(function (e) {
        var pt = opt(function () { return pos3(e.go); }, null); if (!pt) return;
        var r = rayDist(pt, from, dir);
        if (r.off < Math.max(0.5, r.t * 0.06) && r.t < Math.min(60, GUN.range) && r.t < bt) { bt = r.t; grab.aim = e; }
    });
    return grab.aim;
}
function grabStep(now) {
    if (!p.grabGun) { grab.obj = null; grab.prevT = false; grab.aim = null; return; }
    var grip = input.grip(1), trig = grip && input.trigger(1) > 0.6;
    // same line as the other guns: aim colour on nothing, lock colour + snapped onto the object it would grab
    if (grip && !playerGunOn()) safe("grab line", function () {
        var held = trig && grab.obj && alive(grab.go), tgt = held ? null : grabAimed(now);
        var at = held ? pos3(grab.go) : tgt ? opt(function () { return pos3(tgt.go); }, null) : null;
        gunDraw(pos3(G.rightHand), at || aimRay().to, held ? 2 : at ? 1 : 0, now);
    });
    if (trig && !grab.prevT) {
        var best = grabAimed(now, true);
        if (best) {
            GUN.fired();
            grab.obj = tr(best.go); grab.view = best.view; grab.go = best.go; grab.at = now; grab.checked = false;
            grab.name = opt(function () { return str(best.go.method("get_name").invoke()); }, "object");
            takeOwnership(best.view, best.go);
        } else notify("no networked object where you're aiming", 2, "warning", "Grab Gun");
    }
    if (trig && grab.obj && alive(grab.go)) {
        var hold = add3(pos3(G.rightHand), mul3(fwd(G.rightHand), 0.35));
        grab.obj.method("set_position").invoke(hold);
        safe("grab rb", function () { var rb = grab.go.method("GetComponent", 1).invoke(physics().class("UnityEngine.Rigidbody").type.object); if (alive(rb)) rb.method("set_velocity").invoke([0, 0, 0]); });
        if (!grab.checked && now - grab.at > 800) {
            grab.checked = true;
            var mine = opt(function () { return !!grab.view.method("get_IsMine").invoke(); }, false);
            notify(mine ? "you own " + grab.name + ": everyone sees it move" : grab.name + " refused the ownership change: only you see it move (try as master)", 3, mine ? "success" : "warning", "Grab Gun");
        }
    }
    if (!trig) grab.obj = null;
    grab.prevT = trig;
}

// ---- seasons: copies keep their holiday decor as (mostly disabled) scene objects named after the season. on: turn the
// season's objects on and other seasons' decor off (remembered, Off restores). on = broad match, off = only clear holiday words
var SEASON = {
    "Winter": { on: /winter|snow(?!ball)|christmas|xmas|holiday|frost|icicle/i, off: /winter|christmas|xmas/i },
    "Fall / Halloween": { on: /halloween|autumn|spooky|pumpkin|(^|[^a-z])fall([^a-z]|$)/i, off: /halloween|autumn|spooky/i },
    "Spring": { on: /spring(?!joint)|easter|blossom/i, off: /easter/i },
    "Summer": { on: /summer|tropical/i, off: /summer/i },
};
var ss = { cur: "Off", changed: [], arr: null, ref: null, i: 0, on: 0, off: 0 };
function ssRestore() { ss.changed.forEach(function (c) { try { var go = c.h.target; if (alive(go)) go.method("SetActive").invoke(c.was); c.h.free(); } catch (e) {} }); ss.changed = []; }
function ssPath(go) { // Transform.get_root is stripped in some copies (StarSeed), so walk the parents
    var t = tr(go), path = [];
    for (var n = 0; n < 40 && alive(t); n++) { path.unshift(str(t.method("get_name").invoke())); t = t.method("get_parent").invoke(); }
    return path.join("/");
}
// winter hats, snow screen effects etc. sit under the player rig / camera / hands: turning them on covers your view
var SS_SKIP = /player|rig|cosmetic|camera|head|hand|body|xr ?origin|tracking|canvas|ui\b|hud|overlay|screen|vision|offline|local|turn ?parent|gorilla ?(player|rig)/i;
// FindObjectsOfTypeAll(GameObject) is tens of thousands of objects (a 3 s freeze in one go), so 400 a frame
function ssApply(force) {
    if (force || p.season !== ss.cur) {
        ssRestore();
        if (ss.ref) { try { ss.ref.free(); } catch (e) {} }
        ss.cur = p.season; ss.arr = null; ss.ref = null;
        if (p.season === "Off") return;
        ss.arr = core().class("UnityEngine.Resources").method("FindObjectsOfTypeAll", 1).invoke(C.GameObject.type.object);
        ss.ref = new Il2Cpp.Object(ss.arr.handle).ref(false);
        ss.n = ss.arr.length; ss.i = 0; ss.on = 0; ss.off = 0;
    }
    if (!ss.arr) return;
    var want = SEASON[ss.cur], others = Object.keys(SEASON).filter(function (k) { return k !== ss.cur; });
    for (var end = Math.min(ss.n, ss.i + 400); ss.i < end; ss.i++) {
        try {
            var go = ss.arr.get(ss.i), nm = str(go.method("get_name").invoke());
            var isOn = want.on.test(nm), isOff = !isOn && others.some(function (k) { return SEASON[k].off.test(nm); });
            if (!isOn && !isOff) continue;
            if (go.method("get_scene").invoke().field("m_Handle").value === 0) continue; // prefab / asset, not in the scene
            var path = ssPath(go);
            if (SS_SKIP.test(path)) { if (isOn && (ss.skips = (ss.skips || 0) + 1) <= 40) log("season skip: " + path); continue; } // never the hands' snowballs, the camera or anyone's cosmetics
            if (isOn && alive(go.method("GetComponentInChildren", 2).invoke(core().class("UnityEngine.Camera").type.object, true))) continue;
            var was = !!go.method("get_activeSelf").invoke();
            if (was === isOn) continue;
            go.method("SetActive").invoke(isOn);
            ss.changed.push({ h: go.ref(false), was: was });
            if (isOn) ss.on++; else ss.off++;
            log("season " + (isOn ? "on: " : "off: ") + path);
        } catch (e) { if (!ss.err) { ss.err = 1; log("season obj: " + e); } }
    }
    if (ss.i < ss.n) return;
    try { ss.ref.free(); } catch (e) {}
    ss.arr = null; ss.ref = null;
    log("season " + ss.cur + ": scanned " + ss.n + " objects, " + ss.on + " on, " + ss.off + " off");
    notify(ss.on || ss.off ? ss.cur + ": " + ss.on + " object(s) on, " + ss.off + " other-season object(s) off" : "this copy has no " + ss.cur.toLowerCase() + " objects loaded" + (ss.cur === "Winter" ? " (snowballs still work)" : ""), 3, ss.on ? "info" : "warning", "Season");
}

// ---- v3.17 sky / weather / maps / bubbler / queue mode (BetterDayNightManager is a static instance)
function dnm() { var K = tryClass(["BetterDayNightManager"]); return K ? staticInstance(K) : null; }
var wx = { tod: -1, todAt: 0, mult: null, rain: "Game", cycle: null, lm: "Game", lmTex: null, lmNone: null, lmAt: 0, mapAt: 0, bub: false };
function skyStep(now) {
    var m = dnm(); if (!m) return;
    if (p.todIdx !== wx.tod) {
        // -1 only goes into the field: SetOverrideIndex(-1) looks up lightmap -1 and throws. older copies don't have the method, their clock reads the field
        var ix = p.todIdx < 0 ? -1 : p.todIdx % todSlots(m);
        if (ix >= 0 && hasM(m.class, "SetOverrideIndex")) m.method("SetOverrideIndex").invoke(ix); else m.field("overrideIndex").value = ix;
        wx.tod = p.todIdx; wx.todAt = now;
    }
    if (p.daySpeed !== 1 && wx.mult === null) wx.mult = m.field("timeMultiplier").value;
    if (wx.mult !== null) { m.field("timeMultiplier").value = p.daySpeed === 1 ? wx.mult : wx.mult * p.daySpeed; if (p.daySpeed === 1) wx.mult = null; }
    if (p.rain !== wx.rain) { // WeatherType[] is an enum array: raw int32 reads / writes (None 0, Raining 1)
        var c = m.field("weatherCycle").value, base = c.elements.handle, i;
        if (!wx.cycle) { wx.cycle = []; for (i = 0; i < c.length; i++) wx.cycle.push(base.add(i * 4).readS32()); }
        for (i = 0; i < c.length; i++) base.add(i * 4).writeS32(p.rain === "Game" ? wx.cycle[i] : p.rain === "Always Rain" ? 1 : 0);
        if (p.rain === "Game") wx.cycle = null;
        wx.rain = p.rain;
    }
    if (p.lightmap !== wx.lm || (p.lightmap === "None" && now - wx.lmAt > 2000)) { lmApply(m); wx.lmAt = now; }
}
// SetOverrideIndex indexes several per-slot arrays; some copies ship them with different lengths, so use the shortest
function todSlots(m) {
    var n = 0;
    ["dayNightLightmaps", "dayNightSkyboxTextures", "cloudsDayNightSkyboxTextures", "standardUnlitColor", "standardUnlitColorWithPremadeColorDarker", "timeOfDayRange"].forEach(function (f) {
        try { var a = m.field(f).value; if (alive(a) && a.length && (!n || a.length < n)) n = a.length; } catch (e) {}
    });
    return n || 1;
}
function lmApply(m) {
    var LS = core().class("UnityEngine.LightmapSettings");
    if (p.lightmap !== wx.lm) {
        if (wx.lmTex) { wx.lmTex.forEach(function (t) { var a = m.field(t.f).value; t.v.forEach(function (v, i) { if (v) { a.set(i, v.target); v.free(); } }); }); wx.lmTex = null; }
        if (wx.lmNone) { LS.method("set_lightmaps").invoke(wx.lmNone.target); wx.lmNone.free(); wx.lmNone = null; }
        if (p.lightmap === "Stormy") {
            wx.lmTex = [];
            [["dayNightLightmaps", "dayNightWeatherLightmaps"], ["dayNightSkyboxTextures", "dayNightWeatherSkyboxTextures"]].forEach(function (pr) {
                var a = m.field(pr[0]).value, w = m.field(pr[1]).value; if (!alive(a) || !alive(w)) return;
                var keep = { f: pr[0], v: [] };
                for (var i = 0; i < a.length; i++) { var o = a.get(i); keep.v.push(alive(o) ? o.ref(false) : null); if (i < w.length) a.set(i, w.get(i)); }
                wx.lmTex.push(keep);
            });
            if (!wx.lmTex.length) notify("this copy has no rain lightmaps", 3, "warning", "Lightmaps");
        }
        wx.lm = p.lightmap;
        var cur = m.field("currentTimeIndex").value, n = todSlots(m);
        safe("change maps", function () { m.method("ChangeMaps", 2).invoke(cur, (cur + 1) % n); });
    }
    if (p.lightmap === "None") {
        if (!wx.lmNone) wx.lmNone = new Il2Cpp.Object(LS.method("get_lightmaps").invoke().handle).ref(false);
        LS.method("set_lightmaps").invoke(Il2Cpp.array(core().class("UnityEngine.LightmapData"), 0));
    }
}
function allMapsStep(now) {
    if (!p.allMaps || now - wx.mapAt < 2000) return;
    wx.mapAt = now;
    var a = findAll(tryClass(["GorillaGeoHideShowTrigger"]));
    for (var i = 0; a && i < a.length; i++) ["makeSureThisIsDisabled", "makeSureThisIsEnabled"].forEach(function (f) {
        try { var l = a.get(i).field(f).value; for (var j = 0; alive(l) && j < l.length; j++) { var g = l.get(j); if (alive(g) && !g.method("get_activeSelf").invoke()) g.method("SetActive").invoke(true); } } catch (e) {}
    });
}
function bubblerStep(now) {
    if (p.bubbler === "Off" || !due2("bubbler", now, Math.max(100, p.spamMs))) return;
    var K = tryClass(["Bubbler"]), a = K ? findAll(K) : null, n = 0;
    wx.bub = !wx.bub;
    for (var i = 0; a && i < a.length; i++) {
        var b = a.get(i);
        if (p.bubbler === "Mine" && !opt(function () { return b.method("IsMyItem").invoke(); }, false)) continue;
        b.method(wx.bub ? "OnActivate" : "OnDeactivate").invoke(); n++;
    }
    if (!n && !wx.bubTold) { wx.bubTold = 1; notify(p.bubbler === "Mine" ? "equip the bubbler cosmetic first" : "nobody has a bubbler out", 3, "warning", "Bubbler Spam"); }
    if (n) wx.bubTold = 0;
}
function queueMode() {
    var tok = { Infection: "INFECTION", Casual: "CASUAL", Hunt: "HUNT", Battle: "BATTLE" }[p.modeSel];
    var c = C.Computer ? staticInstance(C.Computer) : null;
    if (c && hasM(c.class, "OnModeSelectButtonPress")) call(c, "OnModeSelectButtonPress", [Il2Cpp.string(tok), false]);
    else {
        var a = findAll(tryClass(["ModeSelectButton"])), hit = null;
        for (var i = 0; a && i < a.length; i++) if (str(a.get(i).field("gameMode").value).toUpperCase() === tok) hit = a.get(i);
        if (!hit) throw new Error("no mode button for " + p.modeSel + " in this copy");
        hit.method("ButtonActivationWithHand").invoke(false);
    }
    notify("next room: " + p.modeSel, 3, "success", "Room");
}

// ---- snowballs anywhere: old SnowballMaker only makes one on the surface material indexes in matDataIndexes (List<int>),
// newer ones look the material up in matSnowballLookup (Dictionary<int, SnowballThrowable>). fill every index, Off undoes it
var sn = { at: 0, saved: [] };
var SNOW_MATS = 128;
function snowStep(now) {
    var want = p.snowAny || p.season === "Winter";
    if (!want) { if (sn.saved.length) snowRestore(); return; }
    if (now - sn.at < 2000) return;
    sn.at = now;
    var K = tryClass(["SnowballMaker"]); if (!K) { if (!sn.told) { sn.told = 1; notify("this copy has no snowballs", 3, "warning", "Snowballs"); } return; }
    var arr = core().class("UnityEngine.Resources").method("FindObjectsOfTypeAll", 1).invoke(K.type.object);
    for (var i = 0; arr && i < arr.length; i++) safe("snow maker", function () {
        var m = new Il2Cpp.Object(arr.get(i).handle);
        if (sn.saved.some(function (s) { return eqObj(s.m, m); })) return;
        var go = m.method("get_gameObject").invoke();
        if (go.method("get_scene").invoke().field("m_Handle").value === 0) return; // prefab asset
        m.method("set_enabled").invoke(true);
        if (!go.method("get_activeSelf").invoke()) { var par = tr(go).method("get_parent").invoke(); if (!alive(par) || par.method("get_gameObject").invoke().method("get_activeInHierarchy").invoke()) go.method("SetActive").invoke(true); }
        if (K.tryField("matDataIndexes")) {
            var l = m.field("matDataIndexes").value, n = l.method("get_Count").invoke(), orig = [];
            for (var j = 0; j < n; j++) orig.push(l.method("get_Item").invoke(j));
            l.method("Clear").invoke();
            for (var k = 0; k < SNOW_MATS; k++) l.method("Add").invoke(k);
            sn.saved.push({ m: m, list: orig });
        } else if (K.tryField("matSnowballLookup")) {
            var d = m.field("matSnowballLookup").value, c = d.method("get_Count").invoke();
            if (!c) return;
            var vals = Il2Cpp.array(tryClass(["SnowballThrowable"]), c);
            d.method("get_Values").invoke().method("CopyTo").invoke(vals, 0);
            var added = [];
            for (var q = 0; q < SNOW_MATS; q++) if (!d.method("ContainsKey").invoke(q)) { d.method("set_Item").invoke(q, vals.get(0)); added.push(q); }
            if (K.tryField("requiresFreshMaterialContact")) m.field("requiresFreshMaterialContact").value = false;
            sn.saved.push({ m: m, keys: added });
        }
        if (!sn.logged) { sn.logged = 1; log("snowballs: patched " + str(go.method("get_name").invoke()) + (K.tryField("snowball") ? ", snowball " + (alive(m.field("snowball").value) ? "ok" : "MISSING") : "")); }
    });
}
function snowRestore() {
    sn.saved.forEach(function (s) {
        safe("snow restore", function () {
            if (!alive(s.m)) return;
            if (s.list) { var l = s.m.field("matDataIndexes").value; l.method("Clear").invoke(); s.list.forEach(function (v) { l.method("Add").invoke(v); }); }
            else { var d = s.m.field("matSnowballLookup").value; s.keys.forEach(function (k) { d.method("Remove", 1).invoke(k); }); }
        });
    });
    sn.saved = [];
}

// ---- targets: HitTargetWithScoreCounter (old, int networkedScore sent by its owner) or HitTargetNetworkState (newer,
// networked Data). the owner's score is what everyone sees, so each one asks for ownership first (forced as master)
var tg = { at: 0, list: [], own: {} };
function tgList() {
    var now = Date.now();
    if (now - tg.at < 5000) return tg.list;
    tg.at = now; tg.list = [];
    ["HitTargetWithScoreCounter", "HitTargetNetworkState"].forEach(function (n) {
        var a = findAll(tryClass([n]));
        for (var i = 0; a && i < a.length; i++) tg.list.push(new Il2Cpp.Object(a.get(i).handle));
    });
    return tg.list;
}
function tgScore(t, v) {
    if (hasM(t.class, "set_Data")) call(t, "set_Data", [v]);
    else t.field("networkedScore").value = v;
}
function tgEach(what, loud) {
    var l = tgList().filter(alive), now = Date.now();
    if (!l.length) { if (loud) notify(tryClass(["HitTargetWithScoreCounter", "HitTargetNetworkState"]) ? "no targets loaded on this map" : "this copy has no targets", 3, "warning", "Targets"); return; }
    l.forEach(function (t) {
        safe("target", function () {
            var v = viewOf(t), key = t.handle.toString();
            if (alive(v) && now - (tg.own[key] || 0) > 2000 && !opt(function () { return !!v.method("get_IsMine").invoke(); }, true)) { tg.own[key] = now; takeOwnership(v, t.method("get_gameObject").invoke()); }
            if (what === "hit") {
                if (t.class.tryField("hitCooldownTime")) t.field("hitCooldownTime").value = 0;
                if (t.class.tryField("nextHittableTimestamp")) t.field("nextHittableTimestamp").value = 0;
                var m = findM(t.class, "TargetHit");
                if (!m) throw new Error("TargetHit not in this copy");
                if (m.parameterCount === 2) { var at = pos3(t); m.bind(t).invoke(add3(at, [0, 0, 5]), at); }
                else m.bind(t).invoke();
            } else tgScore(t, what === "reset" ? 0 : what === "set" ? p.tgScore : Math.floor(Math.random() * 1000));
        });
    });
    if (loud) notify(what + ": " + l.length + " target(s)" + (isMaster() ? "" : " (not master: others see it only if you got ownership)"), 2, "info", "Targets");
}

// ---- paint splats: GorillaGameManager.SpawnSlingshotPlayerImpactEffect (older copies), everyone sees them
var spl = { hue: 0, side: 0 };
// to = Photon Player (only they get it), default everyone. nul: null position, sent on view 1 by a rig-less bot
function splatAt(at, to, nul) {
    var m = mgr(); if (!m || !hasM(m.class, "SpawnSlingshotPlayerImpactEffect")) throw new Error("this copy has no SpawnSlingshotPlayerImpactEffect RPC");
    var c = p.splatCol;
    if (p.splatRainbow) { spl.hue = (spl.hue + 0.07) % 1; c = hsv(spl.hue); }
    proj.count++;
    var args = rpcArgs(m.class, "SpawnSlingshotPlayerImpactEffect", function (t, k) {
        if (k === 0) return nul ? NULL : { v3: at };
        if (k <= 3) return { f: c[k - 1] };
        if (k === 4) return { f: 1 };
        return { i: proj.count };
    });
    if (!nul) { rpc(mgrView(), "SpawnSlingshotPlayerImpactEffect", to || RT.All, args); return; }
    var bs = botsRigless(); if (!bs.length) throw new Error("no rig-less bot: turn on Bots Skip Rig, then Spawn Bots");
    var b = bs[spl.nb = ((spl.nb || 0) + 1) % bs.length];
    botRpc(b, "SpawnSlingshotPlayerImpactEffect", args, false, 1);
}
function splatStep(now) {
    var ms = Math.max(100, p.spamMs);
    if (p.nullSplatGun && input.grip(1) && !playerGunOn() && !p.grabGun && !p.splatGun) {
        var trig1 = input.trigger(1) > 0.6;
        gunDraw(pos3(G.rightHand), aimRay().to, trig1 ? 2 : 0);
        if (trig1 && due2("nullsplatgun", now, ms) && gunDo("Null Splat Gun", function () { splatAt(null, null, true); })) GUN.fired();
    }
    if (p.splatGun && input.grip(1) && !playerGunOn() && !p.grabGun) {
        var to = aimRay().to, trig = input.trigger(1) > 0.6;
        gunDraw(pos3(G.rightHand), to, trig ? 2 : 0);
        if (trig && due2("splatgun", now, ms)) { GUN.fired(); splatAt(to); }
    }
    if (p.splatTrail !== "Off" && due2("splattrail", now, ms)) {
        spl.side ^= 1;
        var left = p.splatTrail === "Left" || (p.splatTrail === "Both" && spl.side);
        splatAt(pos3(left ? G.leftHand : G.rightHand));
    }
}
// ---- splat text: 3x5 dot font in front of your head, one splat per dot, drained a few per frame (same font as animal_rivals)
var SPLAT_GLYPHS = {
    A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
    F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
    K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
    P: "110101110100100", Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
    U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
    Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
    "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
    "9": "111101111001110", "!": "010010010000010", "?": "110001010000010", ".": "000000000000010", "-": "000000111000000",
    " ": "000000000000000"
};
var splatQ = [];
function splatTextPlace() {
    var chars = String(p.splatText || "").toUpperCase().split("").filter(function (ch) { return SPLAT_GLYPHS[ch] !== undefined; }).slice(0, 16);
    if (!chars.length) throw new Error("no letters to write");
    var m = mgr(); if (!m || !hasM(m.class, "SpawnSlingshotPlayerImpactEffect")) throw new Error("this copy has no SpawnSlingshotPlayerImpactEffect RPC");
    var f = fwd(G.head); f = [f[0], 0, f[2]]; var fl = len3(f) || 1; f = mul3(f, 1 / fl);
    var r = [f[2], 0, -f[0]], sp = p.splatTextSize / 100;
    var c = add3(pos3(G.head), mul3(f, p.splatTextDist)), cols = chars.length * 4 - 1;
    splatQ = [];
    chars.forEach(function (ch, ci) {
        var g = SPLAT_GLYPHS[ch];
        for (var row = 0; row < 5; row++) for (var col = 0; col < 3; col++) {
            if (g[row * 3 + col] !== "1") continue;
            var x = (ci * 4 + col - (cols - 1) / 2) * sp;
            splatQ.push(add3(add3(c, mul3(r, x)), [0, (2 - row) * sp, 0]));
        }
    });
    spl.pts = splatQ.slice(); spl.cycleAt = Date.now(); spl.warned = false;
    notify("writing \"" + chars.join("") + "\": " + splatQ.length + " splats", 2, "info", "Splats");
}
// splats are pooled objects with DelayedDestroy (lifetime float at 0x18): read it off a live one so keep mode
// repaints each dot before it fades, instead of nonstop
function splatLife() {
    if (spl.life) return spl.life;
    // FindObjectOfType is slow: at most once a second until a live splat answers
    var now = Date.now(); if (now - (spl.lifeTry || 0) < 1000) return 0; spl.lifeTry = now;
    var k = tryClass(["DelayedDestroy"]); if (!k) return 0;
    var o = opt(function () { return C.UObject.method("FindObjectOfType", 1).invoke(k.type.object); }, null);
    if (!alive(o)) return 0;
    var fd = k.fields.filter(function (x) { return !x.isStatic && x.offset === 0x18; })[0];
    var v = fd ? Number(o.field(fd.name).value) : 0;
    if (v > 0) { spl.life = v; log("splats: last " + v.toFixed(1) + " s"); }
    return spl.life || 0;
}
function splatTextStep(now) {
    if (!splatQ.length && p.splatTextKeep && spl.pts) {
        var life = splatLife();
        // repaint at 60% of the lifetime so the new splat lands before the old one goes (unknown lifetime: nonstop)
        if (!life || now - (spl.cycleAt || 0) >= life * 600) {
            if (life && spl.pts.length / 60 > life * 0.9 && !spl.warned) { spl.warned = true; notify("text too long to keep every dot up (" + spl.pts.length + " dots, splats last " + life.toFixed(1) + " s): some will blink", 4, "warning", "Splats"); }
            splatQ = spl.pts.slice(); spl.cycleAt = now;
        }
    }
    if (!splatQ.length || !due2("splattext", now, 50)) return;
    for (var n = 0; n < 3 && splatQ.length; n++) splatAt(splatQ.shift());   // ~60 splats / s: fast, but not a Photon flood
}
// ---- GorillaThrowable.PlaySurfaceHit(soundIndex, volume) on the map's throwables, everyone hears it
var thr = { list: [], at: 0 };
function thrStep(now) {
    if (!p.thrHit || !due2("thrhit", now, Math.max(100, p.spamMs))) return;
    var k = tryClass(["GorillaThrowable"]);
    if (!k || !hasM(k, "PlaySurfaceHit")) throw new Error("this copy has no GorillaThrowable.PlaySurfaceHit RPC");
    thr.list = thr.list.filter(alive);
    if (!thr.list.length && now - thr.at > 5000) {
        thr.at = now;
        var a = findAll(k);
        for (var i = 0; a && i < a.length; i++) { var v = viewOf(a.get(i)); if (v) thr.list.push(v); }
    }
    if (!thr.list.length) throw new Error("no throwables in this map");
    var n = Math.max(1, opt(function () { return Number(G.player.field("materialData").value.field("_size").value); }, 20));
    var idx = p.thrRandom ? Math.floor(Math.random() * n) : Math.min(p.thrIdx, n - 1);
    rpc(thr.list[Math.floor(Math.random() * thr.list.length)], "PlaySurfaceHit", RT.All, [{ i: idx }, { f: p.thrVol }]);
}

// ---- player preview: a disabled camera rendered by hand into a small RenderTexture, 5 times a second, only while
// the plugin tab is showing a picked player (PV.want is refreshed by the tab draw)
var PV = { go: null, cam: null, rt: null, a: -1, want: 0, at: 0, meAt: 0, turn: { v: 0 } };   // a = "me": yourself, for the shirts
function pvMake() {
    pvFree();
    var R0 = core().class("UnityEngine.RenderTexture"), rt = keep(R0.alloc()), ctor = null;
    R0.methods.forEach(function (x) { if (!ctor && x.name === ".ctor" && x.parameterCount === 3 && x.parameters.every(function (q) { return q.type.name === "System.Int32"; })) ctor = x; });
    if (!ctor) throw new Error("no RenderTexture(int, int, int)");
    ctor.bind(rt).invoke(192, 192, 16);
    rt.method("set_hideFlags").invoke(32); // DontUnloadUnusedAsset: survives map loads
    rt.method("Create").invoke();
    var go = keep(C.GameObject.alloc()); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_preview"));
    C.UObject.method("DontDestroyOnLoad").invoke(go);
    var cam = keep(go.method("AddComponent", 1).invoke(core().class("UnityEngine.Camera").type.object));
    cam.method("set_enabled").invoke(false);
    opt(function () { cam.method("set_stereoTargetEye").invoke(0); }, null); // None: never draws to the headset
    cam.method("set_targetTexture").invoke(rt);
    cam.method("set_fieldOfView").invoke(38);
    cam.method("set_nearClipPlane").invoke(0.05);
    cam.method("set_farClipPlane").invoke(25);
    PV.go = go; PV.cam = cam; PV.rt = rt; PV.at = 0;
}
function pvFree() {
    try { if (PV.go && alive(PV.go)) C.UObject.method("Destroy", 1).invoke(PV.go); } catch (e) {}
    try { if (PV.rt && alive(PV.rt)) { PV.rt.method("Release").invoke(); C.UObject.method("Destroy", 1).invoke(PV.rt); } } catch (e) {}
    PV.go = PV.cam = PV.rt = null; PV.at = 0;
}
function pvStep(now) {
    if (!p.plPreview || now - PV.want > 400 || now - PV.at < 200) return;
    var self = PV.a === "me", r = self ? G.offRig : rigsNow().byActor[PV.a];
    if (!r) return;
    if (!PV.cam || !alive(PV.cam) || !alive(PV.rt)) pvMake();
    var hd = opt(function () { return r.field("head").value.field("rigTarget").value; }, null) || tr(r);
    var h = pos3(hd), f = fwd(hd);
    f = [f[0], 0, f[2]]; f = len3(f) < 0.1 ? [0, 0, 1] : norm3(f);
    if (self) { var ta = PV.turn.v * Math.PI / 180; f = [f[0] * Math.cos(ta) + f[2] * Math.sin(ta), 0, f[2] * Math.cos(ta) - f[0] * Math.sin(ta)]; }
    var eye = add3(h, add3(mul3(f, self ? 1.6 : 1.1), [0, 0.05, 0])), look = add3(h, [0, self ? -0.35 : -0.25, 0]);
    var t = tr(PV.go);
    t.method("set_position").invoke(eye);
    t.method("set_rotation").invoke(lookAt(sub3(look, eye)));
    PV.cam.method("Render").invoke();
    PV.at = now;
}

// ---- drums / self-only instruments
function musicStep(now) {
    var ms = Math.max(100, p.spamMs);
    if (p.drumSpam && due2("drum", now, ms)) safe("drum spam", function () {
        if (!C.VRRig || !hasM(C.VRRig, "PlayDrum")) throw new Error("this copy has no PlayDrum RPC");
        var n = Math.max(1, opt(function () { return G.offRig.field("musicDrums").value.length; }, 8));
        var idx = p.drumRandom ? Math.floor(Math.random() * n) : Math.min(p.drumIdx, n - 1);
        rpc(myView(), "PlayDrum", RT.All, rpcArgs(C.VRRig, "PlayDrum", function (t, k) { return k === 0 ? { i: idx } : { f: 1 }; }));
    });
    if (p.instSpam && due2("inst", now, ms)) safe("instrument spam", function () {
        if (!C.VRRig || !hasM(C.VRRig, "PlaySelfOnlyInstrument")) throw new Error("this copy has no PlaySelfOnlyInstrument RPC");
        var n = Math.max(1, opt(function () { return G.offRig.field("instrumentSelfOnly").value.length; }, 1));
        var idx = Math.min(p.instIdx, n - 1), note = Math.floor(Math.random() * 8);
        rpc(myView(), "PlaySelfOnlyInstrument", RT.All, rpcArgs(C.VRRig, "PlaySelfOnlyInstrument", function (t, k) { return k === 0 ? { i: idx } : (k === 1 ? { i: note } : { f: 1 }); }));
    });
}
var sp2 = {};
function due2(k, now, ms) { if (now - (sp2[k] || 0) < ms) return false; sp2[k] = now; return true; }

// ---- player inspector + mod check
// ping: each rig keeps a velocity history stamped with the sender's PhotonNetwork.Time (SentServerTime). now minus
// the newest stamp = how long their update took to reach you (their half + your half of the trip). the fastest one
// in the last few seconds, doubled, minus your own ping, is their ping. FPS is not sent by these old builds (only if
// the copy added an fps field to VRRig does it show)
var ins = { at: 0, slowAt: 0, by: {}, master: -1, alerted: {}, fpsField: undefined, room: "", myPing: 0 };
function insEntry(a) {
    return ins.by[a] || (ins.by[a] = { last: 0, lat: [], upd: 0, hz: 0, hzAt: Date.now(), pos: [], mAt: 0, slowAt: 0, spdHits: 0, spd: 0, armHits: 0, reach: 0, flags: [], score: 0, keys: [], uid: "", masterSteal: 0, fps: null, ping: null,
        fing: null, gunT: 0, gunHits: 0, frozenSince: 0, lastHead: null, floatT: 0, floatHits: 0, tps: [], upside: 0, headOff: 0, gapT: [], names: [], cols: [], lastName: "", lastCol: "", props: [] });
}
// the list on a rig with their last speeds and when they sent them. renamed copies keep its shape: a list of structs with one double in it
function histNames(r) {
    if (ins.hist) return ins.hist;
    if (ins.histN > 50) return null;
    if (alive(fieldOf(r, ["velocityHistoryList"]))) return (ins.hist = ["velocityHistoryList", "time"]);
    ins.histN = (ins.histN || 0) + 1;
    r.class.fields.forEach(function (f) {
        if (ins.hist || f.isStatic || f.type.name.indexOf("System.Collections.Generic.List<") !== 0) return;
        var l = r.field(f.name).value, t = alive(l) ? opt(function () { return l.field("_items").value.elementType.class.fields.filter(function (q) { return !q.isStatic && q.type.name === "System.Double"; }); }, []) : [];
        if (t.length === 1) ins.hist = [f.name, t[0].name];
    });
    return ins.hist;
}
function rigSentTime(r) {
    var at = histNames(r), l = at ? r.field(at[0]).value : null; if (!alive(l)) return null;
    var n = Number(l.method("get_Count").invoke()); if (!n) return null;
    var a = Number(l.method("get_Item").invoke(0).field(at[1]).value);
    var b = n > 1 ? Number(l.method("get_Item").invoke(n - 1).field(at[1]).value) : a;
    return Math.max(a, b);
}
function vrPos(r, n) { return X(r.field(n).value.field("rigTarget").value.method("get_position").invoke()); }
function fpsFieldName() {
    if (ins.fpsField !== undefined) return ins.fpsField;
    ins.fpsField = null;
    if (C.VRRig) C.VRRig.fields.forEach(function (f) { if (!ins.fpsField && !f.isStatic && /fps|framerate/i.test(f.name) && /^System\.(Int32|Single|Double|Int16|Byte)$/.test(f.type.name)) ins.fpsField = f.name; });
    return ins.fpsField;
}
function propKeys(pl) {
    var h = pl.method("get_CustomProperties").invoke(); if (!alive(h)) return [];
    var ents = fieldOf(h, ["_entries", "entries"]);
    if (!ents) h.class.fields.forEach(function (f) { if (!ents && !f.isStatic && f.type.name.indexOf("Dictionary") >= 0) { var d = h.field(f.name).value; ents = alive(d) ? fieldOf(d, ["_entries", "entries"]) : null; } });
    var out = [];
    for (var i = 0; ents && i < ents.length; i++) {
        var e = ents.get(i);
        if (Number(e.field("hashCode").value) < 0) continue;
        var k = e.field("key").value; if (!alive(k)) continue;
        out.push(k.class.name === "String" ? str(new Il2Cpp.String(k.handle)) : opt(function () { return str(k.method("ToString").invoke()); }, k.class.name));
    }
    return out;
}
// named mods / menus / checkers by the custom property they put on their player, same lists as gorilla_tag.js's mod checker
var MC_MENUS = {
    "Obsidian": ["obsidianmc", "obsidian.lol"],
    "Genesis": ["genesis", "genesisv2"],
    "Orbit": ["orbit", "\u00f8\u0280\u0253\u0269\u01ad", "\u00f8rbit"],
    "Cronos": ["cronos"],
    "Untitled": ["untitled"],
    "Violet": ["violet on top", "violetpaiduser", "violetfree", "violetfreeuser"],
    "Asteroid Lite": ["asteroidlite", "asteroid lite"],
    "Void": ["void", "void_menu_open", "org.cubic.gorillatag.void"],
    "Colossal (CCM V2)": ["6xpyykmrcthkhfeufkygxv7xnxpoe2", "6p72ly3j85pau2g9mda6ib8px"],
    "Elux": ["elux"],
    "Oblivion": ["oblivionuser"],
    "Eyerock": ["eyerock reborn"],
    "ShibaGT Dark": ["dark", "shibagt dark"],
    "Hidden": ["hidden menu", "hidden"],
    "Resurgence": ["hgrehngio889584739_hugb"],
    "Elixir": ["elixir", "elixirmenu"],
    "Atlas": ["atlas", "atlasnetworkedconsent"],
    "Mist": ["mistuser"],
    "Explicit": ["explicit", "explicit menu"],
    "Malachi": ["y u lookin in here weirdo", "1y u lookin in here weirdo", "malachistemp"],
    "Seralyth": ["seralyth", "seralyth menu", "seralyth software"],
    "ii's Stupid Menu": ["goldentrophy", "iiadmin"],
    "Console": ["com.goldentrophy.gorillatag.console", "gorillatag.console", "devconsole", "debugconsole", "exec-safe", "safelua"],
    "Shizuku": ["shizukumodmenu"],
    "Vivid": ["vivid"],
    "Rexon": ["rexonpaid", "rexon"],
    "Galactic": ["usinggalacticmenu"],
    "Juul": ["juul_"],
    "R3": ["r3_menu"],
    "Pulsar": ["pulsarmenu"],
    "Euphoria": ["euphoric", "euphoria"],
    "CosmetX": ["cokecosmetics", "com.oxded.gorillatag.cosmetx", "cosmeticx"],
    "Envision": ["envision build transform flourish"],
    "Chqser": ["https://chqser.lol/"],
    "Shibex": ["shibex"],
    "Vanta": ["vantamenu"],
    "Nexus": ["nexussize"],
    "Phantom": ["phantom"],
    "Elysor": ["elysorpaid"],
    "Ghost Elite": ["ghosteliteuser"],
    "Evicted": ["evicteduser"],
    "Xyfer": ["xyferuser"] };
var MC_CHECKS = {
    "TooMuchInfo": ["github.com/zlothy29iq/toomuchinfo", "toomuchinfo"],
    "Who Is Cheating": ["cheese is gouda", "whoischeating"],
    "Who Is That Monke": ["whoisthatmonke version"],
    "Boy Do I Love Information": ["boy do i love information", "boydoiloveinformation public"],
    "GorillaInfo": ["gorillainfo", "com.duv14.gorillatag.gorillainfo"],
    "DTASLOI": ["dtasloi", "dtaoi"],
    "Thareon's Checker": ["thareonschecker"],
    "Blossom Checker": ["blossomchecker"],
    "Sentinel": ["femboychecker"],
    "That Utils Pad": ["thatutilspad", "thatutilspad free", "thatutilspadgui"],
    "Kitty Info": ["ki.gui", "kittygui", "kittyinfosync"],
    "MonkEye": ["monkster mod checker", "monksters mod checker", "monkeye mod checker"],
    "Simple Info": ["simpleinfo"],
    "Sakuraa Checker": ["za5fih", "lbjubzwl9", "jsqls2jevxzj6ei", "vjx0hkty", "lfae3j", "va7blsuhwvsqnkh", "wuc97wz67", "gw0ybcndar", "sakuraacheck"] };
var MC_MODS = { "Gorilla Shirts": ["gorillashirts", "shirtproperties", "gs", "shirtversion", "gorillashirtsfeb26"], "Gorilla Trials": ["gtrials"], Pronouns: ["gpronouns"], "Gorilla Faces": ["gfaces"], BananaOS: ["bananaos"], "FPS Nametags": ["fps-nametags for zlothy"],
    "Info Watch": ["infowatch"], MonkePhone: ["monkephone", "mp25"], "Holdable Pad": ["hp_left"], Grate: ["grateversion"], Bark: ["barkversion", "bark"], "Monke Smartphone": ["msp"], "Gorilla Vehicles": ["carname"], "Gorilla Watch": ["gorillawatch"],
    "Body Tracking": ["body tracking", "body estimation", "gorilla track", "gorilla track 2.3.0", "gorilla track packed", "gorillatrackpacked", "gorillatorsoestimator"], BananaPhone: ["bananaphone"], "Player Models": ["pmversion"], "Gorilla Stats": ["gorillastats"], "Gorilla Drift": ["using gorilladrift"],
    "Monke Havoc": ["monkehavocversion"], Spectape: ["spectapeversion"], "Chained Together": ["chainedtogether", "chainedtogetheractive"], "Rec Room Rig": ["i like cheese", "recroomrig"], "Media Pad": ["mediapad"], "Gorilla Cinema": ["gorillacinema"], "Custom Skin": ["csversion"],
    "Custom Cosmetics": ["custommaterial", "colour", "rgba", "monkecosmetics::material"], "Emote Wheel": ["emotewheel", "zlothydances"], GorillaCraft: ["gc"], TicTacToe: ["tictactoe"], Index: ["ccolor"], "Gorilla Among Us": ["imposter"], Cats: ["cats"], Dogs: ["made by biotest05 :3"],
    "Fys Magic Mod": ["fys cool magic mod"], "Goofy Walk": ["goofywalkversion"], "Walk Simulator": ["walksimulator"], Silliness: ["silliness"], "Name Tags": ["gorillanametags", "deetags", "nametagsplusplus"], "Gorilla Shop": ["gorillashop"], GPhys: ["usinggphys"],
    "Info Board": ["drowsiiigorillainfoboard"], "Oculus Report Menu": ["oculusreportmenu"], "Fall Monke": ["fallmonke_prop"] };
var MC_FAKE = ["fuck mod checkers", "gorilla buttplug", "femboy client", "we run this game", "custompropertysetter"];   // only put there to mess with checkers
var mcNames = null;
function mcMod(key) {   // [name, 2 = mod menu / 1 = mod or checker] or null
    if (!mcNames) { mcNames = {}; [[MC_MENUS, 2], [MC_CHECKS, 1], [MC_MODS, 1]].forEach(function (q) { for (var n in q[0]) q[0][n].forEach(function (k) { mcNames[k] = [n, q[1]]; }); }); }
    var k = String(key).toLowerCase().trim(), git = /^(https:\/\/)?github\.com\/[^\/]+\/([\w.-]+)/.exec(String(key).trim());
    return Object.prototype.hasOwnProperty.call(mcNames, k) ? mcNames[k] : git ? [git[2], 1] : null;
}
// what a mod check finds in their properties: { menus, mods, fake }. keys the game also puts on you aren't from a mod
function mcNamed(keys) {
    if (!ins.mine) ins.mine = opt(function () { var o = {}; propKeys(localP()).forEach(function (k) { o[k] = 1; }); return o; }, null);
    var menus = [], mods = [], fake = false, seen = {};
    keys.forEach(function (k) {
        if (ins.mine && ins.mine[k]) return;
        if (MC_FAKE.indexOf(String(k).toLowerCase().trim()) >= 0) fake = true;
        var m = mcMod(k); if (!m || seen[m[0]]) return;
        seen[m[0]] = 1; (m[1] === 2 ? menus : mods).push(m[0]);
    });
    if (menus.length >= 3 || menus.length + mods.length >= 15) fake = true;   // nobody runs three menus or fifteen mods: names put there to fool checkers
    return fake ? { menus: [], mods: [], fake: true } : { menus: menus, mods: mods, fake: false };
}
var MOD_KEY = /mod|menu|cheat|hack|client|inject|frida|cosmet|steal|ii'?s|exploit/i;
function inspectStep(now) {
    if (!p.inspect && !p.modCheck && !(p.boardInfo && (p.boardFps || p.boardFlags)) && !(p.floatTags && (p.tagMods || p.tagFps || p.tagPing || p.tagHz || p.tagSpeed))) return;
    if (trans.key !== ins.room) { ins.room = trans.key; ins.by = {}; ins.master = -1; ins.alerted = {}; ins.mine = null; }
    insMotion(now);
    insPlayer(now);
    if (now - ins.at < 100) return;
    ins.at = now;
    var pnt = opt(function () { return Number(pn("get_Time")); }, null);
    rigsNow().list.forEach(function (e) {
        if (e.actor < 0) return;
        var s = insEntry(e.actor);
        var t = opt(function () { return rigSentTime(e.rig); }, null);
        if (t && t !== s.last) { if (s.last) { s.upd++; if (t - s.last > 0.8) s.gapT.push(now); } s.last = t; if (pnt !== null) { var lat = pnt - t; if (lat > -0.5 && lat < 5) s.lat.push([now, lat]); } }
        if (now - s.hzAt >= 2000) { s.hz = s.upd * 1000 / (now - s.hzAt); s.upd = 0; s.hzAt = now; s.lat = s.lat.filter(function (x) { return now - x[0] < 6000; }); }
    });
    if (now - ins.slowAt < 1000) return;
    ins.slowAt = now;
    var myA = opt(function () { return actor(localP()); }, -1);
    ins.myPing = opt(function () { return Number(pn("GetPing")); }, 0);
    var here = {}; here[myA] = 1; info.players.forEach(function (e) { here[e.a] = 1; });
    var cur = opt(function () { return actor(pn("get_MasterClient")); }, -1);
    if (ins.master >= 0 && cur >= 0 && cur !== ins.master && here[ins.master] && cur !== myA) insEntry(cur).masterSteal++;
    if (cur >= 0) ins.master = cur;
}
// doing everyone in the same frame was a 20-40 ms hitch in a full room. this takes whoever waited longest, one per frame
function insNext(list, id, field, now, ms) {
    var best = null;
    list.forEach(function (e) { if (!(e[id] >= 0)) return; var s = insEntry(e[id]); if (now - s[field] >= ms && (!best || s[field] < best.s[field])) best = { e: e, s: s }; });
    if (best) best.s[field] = now;
    return best;
}
function insMotion(now) {
    var n = insNext(rigsNow().list, "actor", "mAt", now, 250); if (!n) return;
    var e = n.e, s = n.s;
    safe("ins motion", function () {
        var body = rigBody(e.rig);
        var prev = s.pos.length ? s.pos[s.pos.length - 1] : null;
        if (prev && len3(sub3(body, prev[1])) > 10) { s.pos = []; s.tps.push(now); }   // teleport / respawn / map change: don't count it
        s.pos.push([now, body]);
        while (s.pos.length && now - s.pos[0][0] > 1100) s.pos.shift();
        if (s.pos.length >= 4) {
            var f0 = s.pos[0], dtt = (now - f0[0]) / 1000;
            s.spd = dtt > 0.6 ? len3(sub3(body, f0[1])) / dtt : s.spd;
            if (dtt > 0.6) s.spdHits = s.spd > p.modSpeed ? s.spdHits + 1 : Math.max(0, s.spdHits - 0.25);
        }
        var sc = opt(function () { var v = Number(e.rig.field("scaleFactor").value); return v > 0.05 ? v : 1; }, 1);
        var hd = vrPos(e.rig, "head");
        s.reach = Math.max(len3(sub3(vrPos(e.rig, "leftHand"), hd)), len3(sub3(vrPos(e.rig, "rightHand"), hd))) / sc;
        s.armHits = s.reach > p.armMax ? s.armHits + 1 : Math.max(0, s.armHits - 0.5);
        var ff = fpsFieldName();
        if (ff) s.fps = opt(function () { return Number(e.rig.field(ff).value); }, null);
        extraMotion(e.rig, s, now, body, hd, prev);
    });
}
function insPlayer(now) {
    var n = insNext(info.players, "a", "slowAt", now, 1000); if (!n) return;
    var e = n.e, s = n.s, F = [];
    if (!s.uid) s.uid = opt(function () { return str(e.pl.method("get_UserId").invoke()); }, "");
    if (s.lat.length) { var mn = Math.min.apply(null, s.lat.map(function (x) { return x[1]; })); s.ping = Math.max(0, Math.round(mn * 2000 - ins.myPing)); }
    s.props = opt(function () { return propList(e.pl); }, s.props);
    s.keys = s.props.map(function (kv) { return kv[0]; });
    if (!fpsFieldName()) { var fk = s.props.filter(function (kv) { return /fps|frame/i.test(kv[0]); })[0]; if (fk && !isNaN(Number(fk[1]))) s.fps = Number(fk[1]); }
    if (s.masterSteal) F.push(["took master " + s.masterSteal + "x while the old master was still here", 2, "took master"]);
    if (s.spdHits >= 3) F.push(["speed / fly (" + s.spd.toFixed(1) + " m/s)", 2, "fast"]);
    if (s.armHits >= 4) F.push(["long arms (" + s.reach.toFixed(2) + " m reach)", 2, "long arms"]);
    if (pg.blockUntil[e.a] > now || pg.floodSec[e.a] >= 1) F.push(["flooding RPCs / events", 2, "flooding"]);
    s.named = mcNamed(s.keys);
    if (s.named.fake) F.push(["fake properties to fool mod checkers", 1]);
    if (s.named.menus.length) F.push(["mod menu: " + s.named.menus.join(", "), 2]);
    if (s.named.mods.length) F.push(["mods: " + s.named.mods.join(", "), 0.5]);
    var badKeys = s.keys.filter(function (k) { return MOD_KEY.test(k) && !mcMod(k); });
    if (badKeys.length) F.push(["mod property: " + badKeys.join(", "), 2]);
    else if (s.keys.filter(function (k) { return !/fps|frame/i.test(k); }).length) F.push(["custom properties: " + s.keys.slice(0, 4).join(", "), 0.5]);
    if (e.name !== cleanName(e.name)) F.push(["name the game can't set (" + e.name + ")", 1, "odd name"]);
    moreFlags(e, s, now, F);
    var r = rigOf(e.pl);
    if (r) {
        var col = opt(function () { return [Number(r.field("red").value), Number(r.field("green").value), Number(r.field("blue").value)]; }, null);
        if (col) {
            if (col.some(function (v) { return v < -0.01 || v > 1.01; })) F.push(["colour outside 0-1", 2, "odd colour"]);
            else if (col.some(function (v) { return Math.abs(v * 9 - Math.round(v * 9)) > 0.02; })) F.push(["colour not on the 0-9 sliders", 0.5, "mixed colour"]);
        }
    }
    s.flags = F; s.score = F.reduce(function (a, f) { return a + f[1]; }, 0);
    if (p.modAlert && !(p.modCheck && p.mcPop) && s.score >= 2 && !ins.alerted[e.a]) { ins.alerted[e.a] = 1; notify(e.name + " looks modded: " + F.filter(function (f) { return f[1] >= 1; }).map(function (f) { return f[0]; }).join("; "), 6, "warning", "Mod Check"); }
}
// ---- v3.3.1: finger readout (what the network actually carries: grip / trigger / thumb curl per hand, decoded
// into each finger map's calcT on remote rigs. which face button or stick direction never leaves their headset)
function fingerVal(rig, map, alt) {
    var m = rig.field(map).value;
    var v = opt(function () { return Number(m.field("calcT").value); }, null);
    if (v === null || isNaN(v)) v = opt(function () { return Number(m.field(alt).value); }, 0);
    return Math.max(0, Math.min(1, v));
}
function readFingers(rig) {
    return {
        L: [fingerVal(rig, "leftMiddle", "gripValue"), fingerVal(rig, "leftIndex", "triggerValue"), fingerVal(rig, "leftThumb", "calcT")],
        R: [fingerVal(rig, "rightMiddle", "gripValue"), fingerVal(rig, "rightIndex", "triggerValue"), fingerVal(rig, "rightThumb", "calcT")],
    };
}
function fingerStr(f) {
    if (!f) return "";
    var h = function (a) { return "grip " + Math.round(a[0] * 100) + "% trig " + Math.round(a[1] * 100) + "% thumb " + (a[2] > 0.5 ? "down" : "up"); };
    return "L " + h(f.L) + "  |  R " + h(f.R);
}
function groundDist(from) {
    var hits = physics().class("UnityEngine.Physics").method("RaycastAll", 4).invoke(from, [0, -1, 0], 60.0, -129);
    var best = Infinity;
    for (var i = 0; hits && i < hits.length; i++) { var d = Number(hits.get(i).method("get_distance").invoke()); if (d > 0.3 && d < best) best = d; }
    return best;
}
function extraMotion(rig, s, now, body, hd, prev) {
    safe("ins fingers", function () { s.fing = readFingers(rig); });
    // gun pose: grip + trigger held on one hand, that hand pointing at a player more than 3 m away
    safe("ins gun", function () {
        if (!s.fing) return;
        var aiming = false;
        [["R", "rightHand"], ["L", "leftHand"]].forEach(function (h) {
            var f = s.fing[h[0]];
            if (aiming || f[0] < 0.7 || f[1] < 0.7) return;
            var t = rig.field(h[1]).value.field("rigTarget").value;
            var from = X(t.method("get_position").invoke()), dir = X(t.method("get_forward").invoke());
            var targets = rigsNow().list.map(function (x) { return x.rig.handle.equals(rig.handle) ? null : rigBody(x.rig); }).filter(Boolean);
            targets.push(pos3(G.body));
            targets.forEach(function (pt) { var r = rayDist(pt, from, dir); if (r.t > 3 && r.off < Math.max(0.8, r.t * 0.08)) aiming = true; });
        });
        if (aiming) { s.gunT += 0.25; if (s.gunT >= 1.5 && !s.gunOn) { s.gunOn = true; s.gunHits++; } }
        else { s.gunT = Math.max(0, s.gunT - 0.25); if (s.gunT === 0) s.gunOn = false; }
    });
    // frozen rig: a real headset always jitters a little, a ghost / freeze mod sends the exact same pose
    if (s.lastHead && len3(sub3(hd, s.lastHead)) < 1e-4 && s.hz > 3) { if (!s.frozenSince) s.frozenSince = now; } else s.frozenSince = 0;
    s.lastHead = hd;
    // upside-down head / head far from the body
    safe("ins head", function () {
        var up = X(rig.field("head").value.field("rigTarget").value.method("get_up").invoke());
        s.upside = up[1] < -0.2 ? s.upside + 1 : Math.max(0, s.upside - 1);
    });
    s.headOff = len3(sub3(hd, body)) > 1.0 ? s.headOff + 1 : Math.max(0, s.headOff - 1);
    // hovering: nothing under them for 3 m and barely moving up / down, a few seconds in a row
    if (now - (s.floatAt || 0) >= 1000) {
        s.floatAt = now;
        safe("ins float", function () {
            var vy = prev ? Math.abs(body[1] - prev[1][1]) / Math.max(0.05, (now - prev[0]) / 1000) : 9;
            var g = groundDist(body);
            s.floatHits = (g > 3 && vy < 0.5) ? s.floatHits + 1 : Math.max(0, s.floatHits - 1);
        });
    }
}
function recent(list, now, ms) { while (list.length && now - list[0] > ms) list.shift(); return list.length; }
function moreFlags(e, s, now, F) {
    if (s.gunHits >= 2) F.push(["gun pose: grip + trigger aimed at players from far away " + s.gunHits + "x", 1, "gun pose"]);
    if (s.frozenSince && now - s.frozenSince > 4000) F.push(["rig frozen perfectly still for " + Math.round((now - s.frozenSince) / 1000) + " s (ghost / freeze)", 1, "frozen"]);
    if (s.floatHits >= 3) F.push(["hovering with nothing under them (fly / platforms)", 1.5, "hovering"]);
    var tp = recent(s.tps, now, 60000); if (tp >= 3) F.push(["teleported " + tp + "x in a minute", 1, "teleports"]);
    if (s.upside >= 8) F.push(["head upside down (head mod)", 2, "head mod"]);
    if (s.headOff >= 4) F.push(["head far from the body (head / body mod)", 1.5, "body mod"]);
    var gp = recent(s.gapT, now, 20000); if (gp >= 3 && (s.ping === null || s.ping < 200)) F.push(["rig freezes then jumps " + gp + "x (fake lag)", 1, "fake lag"]);
    if (e.name !== s.lastName) { if (s.lastName) s.names.push(now); s.lastName = e.name; }
    var nn = recent(s.names, now, 30000); if (nn >= 3) F.push(["name changed " + nn + "x in 30 s (name changer)", 2, "name changer"]);
    var r = rigOf(e.pl);
    var ck = r ? opt(function () { return [r.field("red").value, r.field("green").value, r.field("blue").value].map(function (v) { return Number(v).toFixed(2); }).join(","); }, "") : "";
    if (ck && ck !== s.lastCol) { if (s.lastCol) s.cols.push(now); s.lastCol = ck; }
    var cc = recent(s.cols, now, 30000); if (cc >= 4) F.push(["colour changed " + cc + "x in 30 s (RGB / strobe)", 1.5, "RGB"]);
    var hzs = Object.keys(ins.by).map(function (k) { return ins.by[k].hz; }).filter(function (h) { return h > 0; }).sort(function (a, b) { return a - b; });
    var med = hzs.length >= 3 ? hzs[Math.floor(hzs.length / 2)] : 0;
    if (med > 0 && s.hz > med * 1.8 && s.hz > 15) F.push(["sends rig updates " + (s.hz / med).toFixed(1) + "x faster than everyone else", 1, "fast updates"]);
    var badVals = s.props.filter(function (kv) { return MOD_KEY.test(kv[1]); });
    if (badVals.length) F.push(["property value looks like a menu: " + badVals.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ").slice(0, 80), 2, "menu value"]);
}
// every custom property as [key, value text]: whatever a menu set on their player and never cleared shows up here
function propList(pl) {
    var h = pl.method("get_CustomProperties").invoke(); if (!alive(h)) return [];
    var ents = fieldOf(h, ["_entries", "entries"]);
    if (!ents) h.class.fields.forEach(function (f) { if (!ents && !f.isStatic && f.type.name.indexOf("Dictionary") >= 0) { var d = h.field(f.name).value; ents = alive(d) ? fieldOf(d, ["_entries", "entries"]) : null; } });
    var txt = function (o) { if (!alive(o)) return "null"; if (o.class.name === "String") return str(new Il2Cpp.String(o.handle)); return opt(function () { return str(o.method("ToString").invoke()); }, o.class.name); };
    var out = [];
    for (var i = 0; ents && i < ents.length; i++) {
        var e = ents.get(i);
        if (Number(e.field("hashCode").value) < 0) continue;
        var k = e.field("key").value; if (!alive(k)) continue;
        out.push([txt(k), txt(e.field("value").value).slice(0, 40)]);
    }
    return out;
}
function verdict(s) { return s.score >= 2 ? "LIKELY MODDED" : s.score >= 1 ? "suspicious" : "clean so far"; }
function insLine(e) {
    var s = ins.by[e.a]; if (!s) return "  inspecting...";
    return "  ping " + (s.ping === null ? "?" : "~" + s.ping + " ms") + "   " + s.hz.toFixed(0) + " upd/s   fps " + (s.fps === null ? "n/a" : Math.round(s.fps)) + "   " + verdict(s);
}
function modReport(e) {
    var s = ins.by[e.a] || insEntry(e.a);
    var lines = [e.name + "  actor " + e.a + "  user " + (s.uid || "?"), insLine(e).trim(),
        "speed " + s.spd.toFixed(1) + " m/s   reach " + s.reach.toFixed(2) + " m", "fingers: " + (fingerStr(s.fing) || "?"),
        "props: " + (s.props.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ") || "none")];
    s.flags.forEach(function (f) { lines.push("  [" + f[1] + "] " + f[0]); });
    lines.forEach(function (l) { console.log("[modcheck] " + l); });
    return lines;
}
function modReportAll() {
    if (!p.inspect) throw new Error("turn Player Inspector on first");
    if (!info.players.length) throw new Error("nobody else in the room");
    var bad = info.players.filter(function (e) { modReport(e); return ins.by[e.a] && ins.by[e.a].score >= 1; });
    notify(bad.length ? bad.map(function (e) { return e.name + ": " + verdict(ins.by[e.a]); }).join(", ") : "nobody looks modded so far (full report in the log)", 6, bad.length ? "warning" : "success", "Mod Check");
}

// ==========================================================================================
// v3.26: menu users, mod checker and GorillaShirts from gorilla_tag.js. the old copies lost a lot of C# side, so these only use what
// StarSeed, PEPSI, GTAG MOD and GTAG COMP all still have, or the engine function behind it
// ==========================================================================================
function rawArr(klass, n, buf) { var a = Il2Cpp.array(klass, n); a.elements.handle.writeByteArray(buf); return a; }
function byteArr(buf) { return rawArr(Il2Cpp.corlib.class("System.Byte"), buf.byteLength, buf); }
function texNew(w, h, f, mip) {   // f = TextureFormat
    var T = core().class("UnityEngine.Texture2D"), x = keep(T.alloc());
    T.methods.filter(function (m) { return m.name === ".ctor" && m.parameterCount === 5 && /TextureFormat$/.test(m.parameters[2].type.name) && m.parameters[3].type.name === "System.Boolean"; })[0].bind(x).invoke(w, h, f, mip, false);
    x.method("set_hideFlags").invoke(32);
    return x;
}
function pngTex(buf) {   // png / jpg
    var x = texNew(2, 2, 4, false);
    if (!icall("ImageConversion::LoadImage", "bool", ["pointer", "pointer", "bool"])(x.handle, byteArr(buf).handle, 0)) { lmKillAll([x]); throw new Error("a picture can't be read"); }
    x.method("set_wrapMode").invoke(1);
    return x;
}
// ---- web requests through the game's own code: a GET, or a POST when there's JSON to send. webPoll gives null while it runs, then { code, data } ----
function webOpen(url, json) {
    var U = tryClass(["UnityEngine.Networking.UnityWebRequest"], [img("UnityEngine.UnityWebRequestModule")]), q = { at: Date.now() };
    if (!U) throw new Error("no web requests in this copy");
    if (json === undefined) q.req = U.method("Get").overload("System.String").invoke(Il2Cpp.string(url));
    else {   // only ASCII goes through here
        q.req = U.method("Put").overload("System.String", "System.Byte[]").invoke(Il2Cpp.string(url), byteArr(new Uint8Array(json.split("").map(function (c) { return c.charCodeAt(0); })).buffer));
        q.req.method("set_method").invoke(Il2Cpp.string("POST"));
        q.req.method("SetRequestHeader").invoke(Il2Cpp.string("Content-Type"), Il2Cpp.string("application/json"));
    }
    q.pin = q.req.ref(false);
    q.req.method("SendWebRequest").invoke();
    return q;
}
function webPoll(q, maxMs) {
    var done = hasM(q.req.class, "get_isDone") ? q.req.method("get_isDone").invoke() : icall("Networking.UnityWebRequest::get_isDone", "bool", ["pointer"])(q.req.handle);
    if (!done && Date.now() - q.at < maxMs) return null;
    var r = { code: 0, data: null };
    opt(function () {
        r.code = done ? Number(q.req.method("get_responseCode").invoke()) : 0;
        var a = r.code === 200 ? q.req.method("get_downloadHandler").invoke().method("get_data").invoke() : null;
        if (alive(a) && a.length) r.data = a.elements.handle.readByteArray(a.length);
    }, 0);
    opt(function () { q.req.method("Dispose").invoke(); }, 0);
    q.pin = refFree(q.pin);
    return r;
}
function bufText(b) { var u = new Uint8Array(b), t = ""; for (var i = 0; i < u.length; i += 8192) t += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); return t; }

// ---- events for the shirts and the mod checker. with Flood Block on they come from there, so each event crosses into JS once ----
var EV = { dlg: null, cli: null, via: false, err: "", off: null, at: 0, bad: false };
function evOn() {
    try {
        var cli = mainCli(), add = findM(cli.class, "add_EventReceived", 1), ED = findM(C.PN, "OnEvent", 1).parameters[0].type.class;
        EV.off = [ED.field("Code").offset, ED.field("sender").offset];
        if (FB.dlg) { EV.via = true; EV.dlg = FB.dlg; EV.cli = FB.cli; return; }
        EV.dlg = Il2Cpp.delegate(add.parameters[0].type.class, function (ev) { evSee(ev.handle || ev); });
        add.bind(cli).invoke(EV.dlg); EV.cli = cli;
    } catch (e) { EV.err = String(e); log("event listener unavailable: " + e); evOff(); }
}
function evOff() {
    try { if (EV.dlg && EV.cli && !EV.via) findM(EV.cli.class, "remove_EventReceived", 1).bind(EV.cli).invoke(EV.dlg); } catch (e) {}
    EV.via = false; EV.dlg = null; EV.cli = null;
}
function evStep(now) {
    if (now - EV.at < 500) return;
    EV.at = now;
    var want = inRoom() && (p.modCheck || (p.shOn && p.shOthers));
    if (EV.dlg && (!want || !mainCli().handle.equals(EV.cli.handle))) evOff();
    if (want && !EV.dlg && !EV.err) evOn();
}
function evSee(h) {   // runs inside Photon's event code: looks and takes notes, nothing else
    try {
        var code = h.add(EV.off[0]).readU8(); if (code >= 200) return;   // 200 and up are Photon's
        var from = h.add(EV.off[1]).readS32(); if (!(from > 0)) return;
        if (code === SH_EV) { if (p.shOn && p.shOthers) gshRecv(h, from); }
        else if (p.modCheck && !MC_GAME_EV[code]) (mc.heard[from] || (mc.heard[from] = {}))[code] = 1;
    } catch (e) { if (!EV.bad) { EV.bad = true; log("event listener: " + e); } }
}

// ---- other menu users in the lobby: asked on the menu's own server, nothing of it goes through the game's network. the
// server only tells you about players who have you in their lobby too and who said yes to being shown ----
var HERE_URL = "https://menu-chat.lcskidgtag.workers.dev/v1/here";
var here = { at: 0, got: 0, room: "", me: "", n: "", tags: {}, on: {}, told: {}, look: 0, next: 0, again: 0, fails: 0, req: null, sent: 0, due: 0, shown: null };
function hereTag(name, uid) { return Checksum.compute("sha256", "menu|" + name + "|" + uid).slice(0, 32); }
function hereLeave() { here.room = here.me = here.n = ""; here.tags = {}; here.on = {}; here.told = {}; here.again = here.got = 0; }
function hereSend(see) {
    here.sent = Date.now(); here.shown = !!p.menuHere;
    here.req = webOpen(HERE_URL + (p.menuHere ? "" : "/look"), JSON.stringify({ me: here.me, see: see, n: here.n }));
    here.req.me = here.me;
}
function hereGot(now) {
    var q = here.req, a = webPoll(q, 20000), r = null;
    if (!a) return;
    here.req = null;
    if (a.data) r = opt(function () { return JSON.parse(bufText(a.data)); }, null);
    if (q.me !== here.me) return;   // left that lobby, or turned it off
    if (!r || !r.ok || !Array.isArray(r.with)) {
        here.next = now + Math.min(600000, 60000 << here.fails); if (here.fails < 4) here.fails++;
        if (here.fails === 1) log("menu users: no answer from the server (" + a.code + ")" + (a.code === 409 ? ", someone else is signed in as you in this lobby" : ""));
        return;
    }
    here.fails = 0; here.n = String(r.n); here.on = {};
    var fresh = [];
    for (var k in here.tags) if (r.with.indexOf(here.tags[k]) >= 0) { here.on[k] = true; if (!here.told[k]) { here.told[k] = true; fresh.push(nameOfActor(k).replace(/[<>]/g, "")); } }
    if (!here.got) log("menu users: asked, " + hereCount());
    here.got = now;
    if (!fresh.length) return;
    log("menu users: " + fresh.join(", "));
    if (p.menuPop) notify(fresh.join(", "), 5, "success", fresh.length > 1 ? "They have the menu too" : "Has the menu too");
}
function hereCount() { return Object.keys(here.on).length + " of " + Math.max(0, Object.keys(here.tags).length - 1) + " others in this lobby have it on"; }
function hereState(now) {
    return !here.room ? "not in a lobby" : !here.me ? "this copy doesn't tell players apart (no user ids), can't look them up" : here.fails ? "no answer from the server, trying again" :
        here.got ? hereCount() + ", asked " + Math.round((now - here.got) / 1000) + " s ago" + (p.menuHere ? "" : " (they don't see you)") : "asking...";
}
function hereAsk(ui) {   // once: being seen is their own choice, seeing others isn't a question
    if (!p.menuSee || p.menuAsked || !ui.confirm) return;
    p.menuAsked = true;
    if (!p.menuHere) ui.confirm("Show other menu users that you use the menu?", ["They get a V logo on you, like the one you see on them.", "Only people with the menu can see it, never normal players.", "You can change it later: Show Me To Menu Users."], "Show me", function () { p.menuHere = true; }, "Stay hidden");
}
function hereStep(now) {
    if (now - here.at < 250) return;
    here.at = now;
    if (here.req) hereGot(now);
    if (!p.menuSee) { if (here.me && !here.req) { if (here.n) hereSend([]); hereLeave(); } return; }   // an empty list = nobody gets told about you from now on
    if (!inRoom()) { hereLeave(); return; }
    if (now < here.look) return;
    here.look = now + 1000;
    var name = roomKey(), me = localP(), mine = actor(me), tags = {}, isNew = false;
    if (name !== here.room) { hereLeave(); here.room = name; here.next = now + 3000; here.again = now + 20000; here.due = now + 30000; }   // twice: the others need a moment to have you in their list
    others().concat([me]).forEach(function (pl) {
        var a = actor(pl), uid = "";
        if (a < 0) return;
        if (!here.tags[a]) { uid = str(pl.method("get_UserId").invoke()); if (!uid) return; isNew = true; }
        tags[a] = here.tags[a] || hereTag(name, uid);
    });
    here.tags = tags;
    for (var k in here.told) if (!tags[k]) { delete here.told[k]; delete here.on[k]; }
    if (!tags[mine]) return;
    here.me = tags[mine];
    if (isNew) {   // they need a few seconds to ask first. busy lobbies: four times a minute at most
        if (!here.again) here.due = now + 25000;
        here.again = Math.min(here.due, Math.max(here.again, now + 8000, here.sent + 15000));
    }
    if (here.n && here.shown !== !!p.menuHere) here.next = now;
    if (here.again && now >= here.again) { here.again = 0; if (!here.fails) here.next = now; }
    if (now < here.next || here.req) return;
    here.next = now + 120000;
    hereSend(Object.keys(tags).map(function (a) { return tags[a]; }).filter(function (t) { return t !== here.me; }).slice(0, 30));
}

// ---- mod checker: the Player Inspector's findings (property names, movement, floods) plus events the game doesn't have, cosmetics they don't
// own and their size, remembered for as long as they're in the lobby. everything here only reads ----
var MC_GAME_EV = [1, 2, 3, 8, 9, 50, 51].reduce(function (o, c) { o[c] = 1; return o; }, {});   // what the game's own code sends in all four copies
var MC_EV = { 68: ["Console", 2], 170: ["vrfrida plugin", 1], 171: ["vrfrida plugin", 1], 172: ["vrfrida plugin", 1], 173: ["vrfrida plugin", 1] };
var MC_COL = ["#ffa94d", "#ffd84d", "#ff6b6b"];   // maybe, a mod, a mod menu
var MC_MOVE = ["fast", "long arms", "gun pose", "frozen", "hovering", "teleports", "head mod", "body mod", "fake lag", "fast updates"];   // the inspector's movement flags
var MC_GAME_PROPS = ["didTutorial", "giftDeploy", "gtfcExpirationTime", "platform", "mothershipId", "isRedTeam", "matIndex"];
// the logos in the order of MC_MENUS + MC_CHECKS, same picture as in gorilla_tag.js (made by Dumps/modlogos/make.py, which only writes that file)
var MC_COLS = 8, MC_ROWS = 7, MC_SHEET = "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";
var mc = { at: 0, next: 0, room: "", got: {}, heard: {}, fake: {}, mat: null, logos: null };
// short for the name tag, long for the popup and the list
function mcAdd(a, key, short, long, bad, quiet) {
    var g = mc.got[a] || (mc.got[a] = { name: "", n: 0, f: {}, fresh: [] }), f = g.f[key];
    if (f) { f.long = long; return; }
    if (g.n >= 20) return;
    g.n++; f = g.f[key] = { short: short, long: long, bad: bad, logo: key.indexOf("mod ") ? -1 : mcLogos().indexOf(key.slice(4)) };
    if (!quiet) g.fresh.push(f);
}
function mcLogos() { return mc.logos || (mc.logos = Object.keys(MC_MENUS).concat(Object.keys(MC_CHECKS))); }
function mcSort(a) { var g = mc.got[a]; return g ? Object.keys(g.f).map(function (k) { return g.f[k]; }).sort(function (x, y) { return y.bad - x.bad; }) : []; }
// copies send things of their own that we can't know: what most of the lobby has comes from the game, not from a mod
function mcMaybe(a, key, short, long, has) {
    var n = info.players.filter(function (e) { return has(e.a); }).length;
    if (n < 3 || n * 2 <= info.players.length) mcAdd(a, key, short, long, 0);
    else if (mc.got[a]) delete mc.got[a].f[key];
}
function mcFakes(a, r, now) {   // worn, but not in the items the copy's server says they own. twice, 10 s apart: right after joining the list isn't there yet
    var own = opt(function () { return str(r.field("concatStringOfCosmeticsAllowed").value); }, ""), was = mc.fake[a] || {}, fake = mc.fake[a] = {};
    if (!own || !opt(function () { return r.field("initializedCosmetics").value && !r.field("inTryOnRoom").value; }, false)) return 0;
    return opt(function () { return fitOfRig(r); }, []).filter(function (n) {
        if (!n || n === "null" || n === "NOTHING" || n === "Slingshot" || own.indexOf(n) >= 0) return false;
        fake[n] = was[n] || now; return now - fake[n] >= 10000;
    }).length;
}
function mcLook(e, now) {
    var a = e.a, s = ins.by[a], r = rigOf(e.pl);
    if (!s || !s.named) return;   // the inspector hasn't had a turn on them yet
    if (s.named.fake) mcAdd(a, "fake props", "fake props", "fake properties to fool mod checkers", 1);
    else if (ins.mine) s.keys.forEach(function (k) {   // what the game put on you too isn't from a mod
        var m = mcMod(k), c = k.replace(/[<>]/g, "").slice(0, 40);
        if (ins.mine[k] || MC_GAME_PROPS.indexOf(k) >= 0) return;
        if (m) mcAdd(a, "mod " + m[0], m[0], m[0], m[1]);
        else if (MOD_KEY.test(k)) mcAdd(a, "prop " + c, "unknown mod", "unknown mod \"" + c + "\"", 1);
        else mcMaybe(a, "prop " + c, "unknown mod", "property \"" + c + "\"", function (o) { return !!ins.by[o] && ins.by[o].keys.indexOf(k) >= 0; });
    });
    s.flags.forEach(function (f) { if (f[2] && (p.mcMove || MC_MOVE.indexOf(f[2]) < 0)) mcAdd(a, "flag " + f[2], f[2], f[0], f[1] >= 2 ? 1 : 0, f[1] < 2); });   // weak ones can be somebody who put their headset down: no popup
    if (gsh.got[a]) mcAdd(a, "mod Gorilla Shirts", "Gorilla Shirts", "Gorilla Shirts", 1);
    for (var c in mc.heard[a]) {
        if (MC_EV[c]) mcAdd(a, "mod " + MC_EV[c][0], MC_EV[c][0], MC_EV[c][0], MC_EV[c][1]);
        else (function (c) { mcMaybe(a, "event " + c, "unknown event", "sends event " + c + ", old Gorilla Tag has no such event", function (o) { return !!mc.heard[o] && !!mc.heard[o][c]; }); })(c);
    }
    if (r) {
        var n = mcFakes(a, r, now), size = Number(opt(function () { return r.field("scaleFactor").value; }, 1));
        mc.fake[a].n = n;
        if (n) mcMaybe(a, "cosmetics", "fake cosmetics", "wears " + n + (n > 1 ? " items" : " item") + " they don't own", function (o) { return !!mc.fake[o] && mc.fake[o].n > 0; });
        if (size > 2) mcAdd(a, "size", "odd size", size.toFixed(1) + "x the normal size", 0);   // maps only make you smaller
    }
    var g = mc.got[a];
    if (!g) return;
    g.name = String(e.name).replace(/[<>]/g, "");
    if (!g.fresh.length) return;
    var l = g.fresh.sort(function (x, y) { return y.bad - x.bad; }), txt = l.slice(0, 5).map(function (x) { return x.long; }).join(", ") + (l.length > 5 ? " +" + (l.length - 5) : ""), bad = l[0].bad;
    g.fresh = [];
    log("mod checker: " + g.name + ": " + txt);
    if (p.mcPop) notify(txt, 6, bad === 1 ? "info" : "warning", g.name + (bad === 2 ? " has a mod menu" : bad ? " has mods" : " might have mods"));
}
function mcStep(now) {
    var at = p.modCheck ? trans.key : "";
    if (at !== mc.room) { mc.room = at; mc.got = {}; mc.heard = {}; mc.fake = {}; }
    if (!p.modCheck || now - mc.at < 500 || !info.players.length) return;   // one player at a time
    mc.at = now;
    mcLook(info.players[mc.next++ % info.players.length], now);
}
function mcTag(a) { var f = mcSort(a); return f.length ? "<color=" + MC_COL[f[0].bad] + ">" + f[0].short + (f.length > 1 ? " +" + (f.length - 1) : "") + "</color>" : ""; }
// which logos a player gets: -1 = the V, the others are places on the logo sheet
function tagIcons(a) {
    var out = p.menuSee && p.menuTag && here.on[a] ? [-1] : [];
    if (p.modCheck && p.mcLogo) mcSort(a).forEach(function (f) { if (f.logo >= 0 && out.length < 4) out.push(f.logo); });
    return out;
}
function unb64(s) {
    var abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", n = s.length / 4 * 3 - (/=*$/.exec(s)[0].length), out = new Uint8Array(n), at = {};
    for (var k = 0; k < 64; k++) at[abc[k]] = k;
    for (var i = 0, o = 0; i < s.length; i += 4) {
        var v = at[s[i]] << 18 | at[s[i + 1]] << 12 | (at[s[i + 2]] || 0) << 6 | (at[s[i + 3]] || 0);
        for (var b = 16; b >= 0 && o < n; b -= 8) out[o++] = v >> b & 255;
    }
    return out.buffer;
}
function mcMat() {   // one material with the logo sheet for all of them, null if this copy can't make it
    if (mc.mat && !alive(mc.mat.m)) mc.mat = null;
    if (!mc.mat) safe("mod logos", function () {
        mc.mat = { m: null, z: 0 };   // tried once
        var ui = opt(function () { return alive(core().class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("UI/Default"))); }, false);   // Sprites/Default can't draw through walls
        var tex = pngTex(unb64(MC_SHEET)), m = gunMatNew([1, 1, 1, 1], ui ? "UI/Default" : "Sprites/Default");
        m.method("set_mainTexture").invoke(tex); m.method("set_renderQueue").invoke(3992);
        mc.mat.m = m;
    });
    return mc.mat && mc.mat.m ? mc.mat : null;
}
function mcDraw(ui) {
    var n = 0, seen = 0;
    if (!inRoom()) { ui.textDisabled("join a room first"); return; }
    info.players.forEach(function (e) {
        var l = mcSort(e.a);
        if (ins.by[e.a] && ins.by[e.a].named) seen++;
        if (!l.length) return;
        n++; ui.text(String(e.name).replace(/[<>]/g, ""));
        l.forEach(function (f) { ui.textDisabled("   " + f.long + (f.bad === 2 ? "  (mod menu)" : f.bad ? "" : "  - maybe")); });
    });
    if (!n) ui.textDisabled("nothing found on the " + seen + " players checked so far");
}

// ---- shirts: the PC mod GorillaShirts, same files and same message as gorilla_tag.js. nobody can run the PC mod in a copy, so the ones who
// see yours are people with this plugin. copies have none of real GT's shader, body type or badge code: the cloth is a copy of the gorilla's
// own fur material, and a model that replaces the body just stops the fur from being drawn ----
var SH_EV = 176, SH_ID = 1735746419, SH_FALL = ["", "Longsleeve Shirt", "Turtleneck", "Tee Shirt", "Hoodie", "Overcoat", "Croptop", "Silly's Croptop", "Steady's Hoodie"];   // the id only has to be the same in every copy
var SH_URL = "https://raw.githubusercontent.com/idiotthemodder/universalmenu-store/main/shirts/";
var gsh = { dir: "", list: [], by: {}, wait: {}, bad: {}, queue: [], dl: null, asked: false, pics: null, pic: {}, load: {}, rigs: {}, got: {}, told: {}, rate: {}, room: "", at: 0, sentAt: 0, cat: { v: 0 }, sel: { v: [] }, q: { v: "" }, slot: { v: 0 } };
function gshList() {
    if (gsh.dir) return gsh.list;
    gsh.dir = str(core().class("UnityEngine.Application").method("get_persistentDataPath").invoke()) + "/imgui_plugins/shirts/";
    Il2Cpp.corlib.class("System.IO.Directory").method("CreateDirectory", 1).invoke(Il2Cpp.string(gsh.dir));
    opt(function () { gshUse(JSON.parse(File.readAllText(gsh.dir + "index.json"))); }, 0);
    return gsh.list;
}
function gshUse(t) {
    var l = t.shirts.filter(function (s) { return /^[0-9a-f]{12}$/.test(s.f) && s.n > 0 && s.n < 8e6 && Array.isArray(s.on) && typeof s.id === "string"; }), at = 0;
    if (!l.length) throw new Error("no shirts in the list");
    gsh.list = l; gsh.by = {}; gsh.rows = null; gsh.pic = {}; gsh.picsN = t.pics;
    if (gsh.pics && gsh.pics.byteLength !== t.pics) gsh.pics = null;
    l.forEach(function (s) { gsh.by[s.id] = s; s.at = at; at += s.p; });
    for (var a in gsh.got) gsh.got[a].ids = null;
}
// ---- downloads, one at a time ----
function gshGet(name, size, then) {
    if (gsh.wait[name] || Date.now() < (gsh.bad[name] || 0)) return;
    gsh.wait[name] = true; gsh.queue.push({ name: name, size: size, then: then });
}
function gshIndex() { gsh.asked = true; gshGet("index.json", 0, function (b) { gshUse(JSON.parse(bufText(b))); }); }
function gshNet(now) {
    var d = gsh.dl, r = { code: 0, data: null }, ok = false;
    try {
        if (!d) {
            if (!(d = gsh.queue.shift())) return;
            d.q = webOpen(SH_URL + d.name); gsh.dl = d;
            return;
        }
        if (!(r = webPoll(d.q, 65000))) return;
        if (r.data && (!d.size || r.data.byteLength === d.size)) {
            if (d.then) d.then(r.data);   // before saving: a list that can't be read isn't kept
            File.writeAllBytes(gsh.dir + d.name, r.data);
            ok = true;
        }
    } catch (e) { log("shirts: " + d.name + ": " + e); }
    gsh.dl = null; delete gsh.wait[d.name];
    if (ok) return;
    gsh.bad[d.name] = now + 30000;
    log("shirts: couldn't download " + d.name + " (" + (r ? r.code : 0) + ")");
    if (!gsh.toldNet) { gsh.toldNet = true; notify("Couldn't download shirts, trying again in a bit", 4, "warning", "Shirts"); }
}
function gshMine() { return String(p.shWorn || "").split("\n").filter(function (id) { return gsh.by[id]; }); }
// like on PC: two shirts only go together when they don't cover the same body part
function gshToggle(s) {
    var was = gshMine(), had = was.indexOf(s.id) >= 0;
    var now = was.filter(function (id) { return id !== s.id && (had || !gsh.by[id].on.some(function (b) { return s.on.indexOf(b) >= 0; })); });
    p.shWorn = (had ? now : now.concat(s.id)).join("\n");
}
// own: 0 = its own colour, 1 / 3 = the player's colour (1 never goes fully black)
function gshTint(c, own) { var v = Math.max(c[0], c[1], c[2]); return own !== 1 ? c : v ? mul3(c, (v * 0.9 + 0.1) / v) : [0.1, 0.1, 0.1]; }
function gshMat(m, tex) {   // the keyword sets for holes and glass are ones materials of these builds use, others aren't in the build
    var Mat = core().class("UnityEngine.Material"), x = keep(Mat.alloc()), fur = opt(function () { return G.offRig.field("materialsToChangeTo").value.get(0); }, null);
    if (!alive(fur)) fur = G.offRig.field("mainSkin").value.method("get_sharedMaterial").invoke();
    Mat.methods.filter(function (k) { return k.name === ".ctor" && k.parameterCount === 1 && k.parameters[0].type.name === "UnityEngine.Material"; })[0].bind(x).invoke(fur);
    x.method("set_hideFlags").invoke(32);
    x.method("set_mainTexture").invoke(tex || NULL);
    // URP copies have no fur with holes in the build: those are drawn like glass there
    var urp = /Universal/.test(str(x.method("get_shader").invoke().method("get_name").invoke())), cut = m.k === "c" && !urp, clear = m.k !== "o" && !cut;
    var key = function (k, v) { x.method(v ? "EnableKeyword" : "DisableKeyword").invoke(Il2Cpp.string(k)); }, num = function (n, v) { x.method("SetFloat").overload("System.String", "System.Single").invoke(Il2Cpp.string(n), v); };
    // cloth is matte. the fur takes its shine from the picture's alpha, which is solid on a shirt, so a plain copy looks like plastic
    key("_SMOOTHNESS_TEXTURE_ALBEDO_CHANNEL_A", false);
    ["_Glossiness", "_Smoothness", "_GlossMapScale", "_Metallic"].forEach(function (n) { num(n, 0); });
    key(urp ? "_ENVIRONMENTREFLECTIONS_OFF" : "_GLOSSYREFLECTIONS_OFF", true);
    key("_SPECULARHIGHLIGHTS_OFF", !clear);   // the old builds have no glass with this one, and the fur brings it along
    if (cut) { key("_ALPHATEST_ON", true); num("_Cutoff", m.x); }
    if (clear) { key(urp ? "_SURFACE_TYPE_TRANSPARENT" : "_ALPHABLEND_ON", true); ftInt(x, "_SrcBlend", 5); ftInt(x, "_DstBlend", 10); ftInt(x, "_ZWrite", m.k === "c" ? 1 : 0); }
    x.method("set_renderQueue").invoke(clear ? 3000 : cut ? 2450 : 2000);
    x.method("set_color").invoke(m.c);
    return x;
}
// the old shaders always hide the back of a triangle. u: 2 = like that, 1 = the front is hidden instead, 0 = both sides show
function gshSides(t, u) {
    if (u === 2) return t;
    var back = new Int32Array(t.length);
    for (var i = 0; i < t.length; i += 3) { back[i] = t[i]; back[i + 1] = t[i + 2]; back[i + 2] = t[i + 1]; }
    if (u === 1) return back;
    var both = new Int32Array(t.length * 2); both.set(t); both.set(back, t.length);
    return both;
}
function gshLoad(id) {
    var s = gsh.by[id], file = s.f + ".bin";
    if (gsh.wait[file]) return;
    var raw = opt(function () { return File.readAllBytes(gsh.dir + file); }, null);
    if (!raw || raw.byteLength !== s.n) { gshGet(file, s.n); return; }
    lmK();
    var L = gsh.load[id] = { tex: [], mats: [], parts: [], at: Date.now() };   // stays empty when the file is broken, so it isn't tried over and over
    var n = new DataView(raw).getUint32(0, true), head = JSON.parse(String.fromCharCode.apply(null, new Uint8Array(raw, 4, n)));
    var bytes = function (at, size) { return raw.slice(4 + n + at, 4 + n + at + size); };
    head.tex.forEach(function (t) {
        var x = texNew(t.w, t.h, t.f, true);
        L.tex.push(x);
        icall("Texture2D::LoadRawTextureDataImplArray", "bool", ["pointer", "pointer"])(x.handle, byteArr(bytes(t.o, t.n)).handle);
        x.method("Apply", 2).invoke(false, true);
        if (t.p) x.method("set_filterMode").invoke(0);
        if (t.l) x.method("set_wrapMode").invoke(1);
    });
    L.def = head.mats;
    L.mats = head.mats.map(function (m) { return m.own ? null : gshMat(m, L.tex[m.t]); });   // coloured ones are made per player
    head.parts.forEach(function (q) {
        var me = keep(LM.M.alloc()), tri = gshSides(new Int32Array(bytes(q.i, q.t * 4)), head.mats[q.m].u);
        me.method(".ctor", 0).invoke(); me.method("set_hideFlags").invoke(32);
        L.parts.push({ b: q.b, m: q.m, mesh: me });
        me.method("set_vertices").invoke(rawArr(LM.V3, q.n, bytes(q.v, q.n * 12)));
        me.method("set_normals").invoke(rawArr(LM.V3, q.n, bytes(q.r, q.n * 12)));
        me.method("set_uv").invoke(rawArr(core().class("UnityEngine.Vector2"), q.n, bytes(q.u, q.n * 8)));
        me.method("set_triangles").invoke(rawArr(LM.I32, tri.length, tri.buffer));
        me.method("RecalculateBounds", 0).invoke();
        me.method("UploadMeshData").invoke(true);
    });
}
function gshFree(id) {
    var L = gsh.load[id]; delete gsh.load[id];
    lmKillAll(L.parts.map(function (q) { return q.mesh; }).concat(L.mats, L.tex));
}
function quat4(q) { return ["x", "y", "z", "w"].map(function (k) { return Number(q.field(k).value); }); }
function gshFur(st, hide) { st.fur.forEach(function (o) { if (alive(o)) icall("Renderer::set_forceRenderingOff", "void", ["pointer", "bool"])(o.handle, hide ? 1 : 0); }); }
function gshOff(h) {
    var st = gsh.rigs[h]; if (!st) return;
    delete gsh.rigs[h];
    lmKillAll(st.gos.concat(st.own.map(function (o) { return o.x; })));
    if (st.name && alive(st.name.t)) { st.name.t.method("set_localPosition").invoke(st.name.at); st.name.t.method("set_localRotation").invoke(st.name.rot); }
    gshFur(st, false);
}
function gshOn(r, ids, key, me) {
    var h = r.handle.toString(), st = { r: keep(r), key: key, gos: [], own: [], fur: [], tag: null, name: null }, bones = {}, hide = false;
    gshOff(h); gsh.rigs[h] = st; lmK();
    if (gsh.layer === undefined) gsh.layer = Number(core().class("UnityEngine.LayerMask").method("NameToLayer").invoke(Il2Cpp.string("MirrorOnly")));
    var skin = r.field("mainSkin").value, bs = skin.method("get_bones").invoke();
    for (var i = 0; i < bs.length; i++) { var b = bs.get(i); if (!alive(b)) continue;
        // newer copies: the skin has bones of its own ("body_new") lying on the ones everything else hangs on ("body")
        var nm = str(b.method("get_name").invoke()), base = nm.replace(/_(new|nhd|skl)$/, "");
        bones[base] = base === nm ? b : b.method("get_parent").invoke();
    }
    ids.forEach(function (id, n) {
        var s = gsh.by[id], L = gsh.load[id], mine = {};
        L.at = Date.now();
        L.parts.forEach(function (q) {
            if (!bones[q.b] || (me && q.b === "head" && gsh.layer < 0)) return;
            var go = ftGO("gtc_shirt"), def = L.def[q.m], o = mine[q.m];
            st.gos.push(go);
            if (me && q.b === "head") go.method("set_layer").invoke(gsh.layer);   // a hat or face would sit in front of your eyes: only mirrors show it
            tr(go).method("SetParent", 2).invoke(bones[q.b], false);
            go.method("AddComponent", 1).invoke(LM.MF.type.object).method("set_sharedMesh").invoke(q.mesh);
            if (def.own && !o) st.own.push(o = mine[q.m] = { x: gshMat(def, L.tex[def.t]), own: def.own, a: def.c[3], n: n, was: "" });
            go.method("AddComponent", 1).invoke(LM.MR.type.object).method("set_sharedMaterial").invoke(def.own ? o.x : L.mats[q.m]);
        });
        if (s.body < 0) hide = true;
        // the oldest shirts don't say where the name goes: as far out as on the hoodie
        var tag = s.tag || (s.on.indexOf("body") >= 0 ? [0, 0, 0.036, 0, 0, 0, 1] : null);
        if (tag && (!st.tag || tag[2] > st.tag[2])) st.tag = tag;
    });
    if (!st.gos.length) throw new Error("no bones to hang " + ids.join() + " on: " + Object.keys(bones).slice(0, 6));
    log("shirts: " + (me ? "you wear " : "someone wears ") + ids.join(", ") + ", " + st.gos.length + " pieces");
    if (hide) safe("shirts, body", function () {   // the face and chest are objects of their own
        var K = core().class("UnityEngine.Renderer");
        icall("Renderer::set_forceRenderingOff", "void", ["pointer", "bool"]);   // a copy without it stops here: the model goes over the fur, and there's nothing to put back
        st.fur = [skin].concat([["head", "gorillaface"], ["body", "gorillachest"]].map(function (q) { var t = bones[q[0]] ? bones[q[0]].method("Find").invoke(Il2Cpp.string(q[1])) : null; return alive(t) ? goComp(t.method("get_gameObject").invoke(), K) : null; })).filter(alive).map(keep);
        gshFur(st, true);
    });
    var AK = tryClass(["VRRigAnchorOverrides"]), an = AK ? goComp(r.method("get_gameObject").invoke(), AK) : null, t = an ? fieldOf(an, ["nameTransform"]) : null;
    if (st.tag && alive(t) && bones.body && alive(t.method("get_parent").invoke()) && t.method("get_parent").invoke().handle.equals(bones.body.handle)) st.name = { t: keep(t), at: X(t.method("get_localPosition").invoke()), rot: quat4(t.method("get_localRotation").invoke()) };
}
function gshLook(st, cols, off) {   // colours follow the player, the chest name sits in front of the cloth
    var c = null;
    st.own.forEach(function (o) {
        if (!c && !cols[o.n]) c = rigColor(st.r).slice(0, 3).map(Number);
        var t = gshTint(cols[o.n] || c, o.own).concat(o.a), k = t.map(function (v) { return v.toFixed(3); }).join();
        if (o.was !== k) { o.was = k; o.x.method("set_color").invoke(t); }
    });
    if (!st.name || !alive(st.name.t)) return;
    var at = [st.tag[0], st.tag[1], st.tag[2] + off * 0.02];
    if (len3(sub3(X(st.name.t.method("get_localPosition").invoke()), at)) > 0.001) { st.name.t.method("set_localPosition").invoke(at); st.name.t.method("set_localRotation").invoke(st.tag.slice(3)); }
}
// a colour as the mod sends it: 0-9 per part, -1 = the player's own colour
function gshPack(c) { return [0, 1, 2].reduce(function (n, i) { return n | Math.ceil(Math.max(0, Math.min(1, c[i])) * 9) << i * 8; }, 0); }
function gshUnpack(n) { return n < 0 ? null : [0, 8, 16].map(function (s) { return Math.min(9, n >> s & 255) / 9; }); }
function gshRecv(h, from) {   // [id, { Shirts, Colours, Fallbacks, TagOffset }]. anyone can send anything here, so every type and length is checked
    var now = Date.now(), q = gsh.rate[from] || (gsh.rate[from] = { at: now, n: 0 }), kind = function (o) { return alive(o) ? o.class.type.name : ""; }, hs = Il2Cpp.Object.headerSize;
    if (now - q.at > 5000) { q.at = now; q.n = 0; }
    if (++q.n > 5) return;
    var d = new Il2Cpp.Object(h).method("get_CustomData").invoke();
    if (kind(d) !== "System.Object[]") return;
    var a = new Il2Cpp.Array(d.handle);
    if (a.length < 2 || kind(a.get(0)) !== "System.Int32" || a.get(0).handle.add(hs).readS32() !== SH_ID || !/Photon\.Hashtable$/.test(kind(a.get(1)))) return;
    var get = function (k) { return a.get(1).method("get_Item").overload("System.Object").invoke(Il2Cpp.string(k)); };
    var list = function (v, type) { var l = kind(v) === type ? new Il2Cpp.Array(v.handle) : [], out = []; for (var i = 0; i < Math.min(l.length, 16); i++) out.push(type === "System.String[]" ? str(l.get(i)) : Number(l.get(i))); return out; };
    var g = gsh.got[from], off = get("TagOffset");
    if (!g) { g = gsh.got[from] = { off: 0 }; log("shirts: " + nameOfActor(from) + " has them too"); }
    if (kind(off) === "System.Int32" && Math.abs(off.handle.add(hs).readS32()) <= 20) g.off = off.handle.add(hs).readS32();
    g.names = list(get("Shirts"), "System.String[]"); g.col = list(get("Colours"), "System.Int32[]"); g.fb = list(get("Fallbacks"), "System.Int32[]"); g.ids = null; g.cols = [];
}
function gshKnown(g) {   // their shirts as ours
    g.ids = []; g.cols = [];
    g.names.forEach(function (id, i) {
        if (!gsh.by[id]) id = "Default/" + (SH_FALL[g.fb[i]] || "");   // one we don't have
        if (gsh.by[id] && g.ids.indexOf(id) < 0) { g.ids.push(id); g.cols.push(gshUnpack(i < g.col.length ? g.col[i] : -1)); }
    });
}
function gshSend(to, ids, col) {
    var refs = [], lib = Il2Cpp.corlib, m = findM(C.PN, "RaiseEvent", 4), hold = function (o) { refs.push(new Il2Cpp.Object(o.handle).ref(false)); return o; };   // nothing else holds these while Photon packs them
    if (!m) throw new Error("no PhotonNetwork.RaiseEvent in this copy: others can't see your shirts");
    var ints = function (l) { return hold(rawArr(lib.class("System.Int32"), l.length, new Int32Array(l).buffer)); };
    var H = hold(tryClass(["ExitGames.Client.Photon.Hashtable"], [phImg()]).new()), put = function (k, v) { H.method("set_Item").overload("System.Object", "System.Object").invoke(hold(Il2Cpp.string(k)), v); };
    put("Fallbacks", ints(ids.map(function (id) { return gsh.by[id].fb || 0; })));
    put("Colours", ints(ids.map(function () { return col; })));
    put("Shirts", hold(Il2Cpp.array(lib.class("System.String"), ids.map(function (v) { return Il2Cpp.string(v); }))));
    var ro = hold(m.parameters[2].type.class.new());
    ro.field("TargetActors").value = ints(to);
    try { scall(C.PN, "RaiseEvent", [SH_EV, hold(Il2Cpp.array(C.Obj, [hold(boxPrim("System.Int32", SH_ID)), H])), ro, m.parameters[3].type.class.field("SendReliable").value]); }
    finally { refs.forEach(refFree); }
}
function gshStep(now) {
    if (now - gsh.at < 250) return;
    gsh.at = now;
    gshList();
    gshNet(now);
    if (gsh.room !== trans.key) { gsh.room = trans.key; gsh.got = {}; gsh.told = {}; gsh.rate = {}; }
    if (!gsh.list.length) {   // the list is only fetched when somebody has a shirt on, or you open the page
        if (p.shOn && (p.shWorn || Object.keys(gsh.got).some(function (a) { return gsh.got[a].names.length; }))) gshIndex();
        return;
    }
    if (!p.shOn) gshClear();
    var mine = p.shOn ? gshMine() : [], col = p.shCustom ? p.shCol.slice(0, 3) : null, seen = {}, loads = 0;
    var wear = function (r, ids, cols, off, me) {
        ids = ids.filter(function (id) { return gsh.load[id] || !(now < gsh.bad[gsh.by[id].f + ".bin"]); });   // the others don't wait for one that can't be downloaded
        var h = r.handle.toString(), st = gsh.rigs[h], key = ids.join("\n");
        if (!ids.length) return;
        seen[h] = 1;
        if (!st || st.key !== key || (st.gos.length && !alive(st.gos[0]))) {
            // one file per round (a missing one is downloaded first), so a full room doesn't freeze a frame. until then they keep what they had on
            if (!ids.every(function (id) { if (!gsh.load[id] && !loads++) gshLoad(id); return gsh.load[id]; })) return;
            gshOn(r, ids, key, me); st = gsh.rigs[h];
        }
        gshLook(st, cols, off);
    };
    safe("shirts, mine", function () { wear(G.offRig, mine, mine.map(function () { return col; }), 0, true); });
    var room = trans.key === "none" ? [] : rigsNow().list.filter(function (o) { return o.actor > 0; });
    if (p.shOn && p.shOthers) room.forEach(function (o) { var g = gsh.got[o.actor]; if (g && !mh.hidden[o.actor]) safe("shirts, others", function () { if (!g.ids) gshKnown(g); wear(o.rig, g.ids, g.cols, g.off, false); }); });
    for (var h in gsh.rigs) if (!seen[h]) gshOff(h);
    // files nobody wears anymore
    var idle = Object.keys(gsh.load).filter(function (id) { for (var k in gsh.rigs) if (gsh.rigs[k].key.split("\n").indexOf(id) >= 0) return false; return now - gsh.load[id].at > 20000; });
    if (Object.keys(gsh.load).length > 12) idle.forEach(gshFree);
    var ids = p.shShare ? mine : [], c = col ? gshPack(col) : -1, key = ids.length ? ids.join("\n") + "|" + c : "";
    var to = now - gsh.sentAt < 1000 ? [] : room.map(function (o) { return o.actor; }).filter(function (a) { return (gsh.told[a] || "") !== key; });
    if (!to.length) return;
    gsh.sentAt = now;
    to.forEach(function (a) { gsh.told[a] = key; });
    gshSend(to, ids, c);
}
function gshClear() { for (var h in gsh.rigs) gshOff(h); for (var id in gsh.load) gshFree(id); }
// saved outfits: { w: shirts like shWorn, c: custom colour or null }, null = empty
var SH_SLOTS = 6;
function gshSlots() {
    var a = opt(function () { return JSON.parse(p.shSlots); }, []), out = [];
    for (var i = 0; i < SH_SLOTS; i++) { var o = Array.isArray(a) ? a[i] : null; out.push(o && typeof o.w === "string" && o.w ? { w: o.w, c: Array.isArray(o.c) && o.c.length >= 3 ? o.c : null } : null); }
    return out;
}
function gshName(id) { return id.split("/").slice(1).join("/"); }
function gshSlotsDraw(ui, worn) {
    var a = gshSlots(), i = gsh.slot.v, o = a[i], put = function (v) { a[i] = v; p.shSlots = JSON.stringify(a); };
    ui.chips("Saved outfits##shslot", gsh.slot, a.map(function (q, n) { var l = q ? q.w.split("\n") : 0; return l ? gshName(l[0]) + (l.length > 1 ? " +" + (l.length - 1) : "") : "Slot " + (n + 1); }), { multi: false });
    if (o) {
        if (ui.button("Wear##shslot")) { p.shWorn = o.w; p.shCustom = !!o.c; if (o.c) p.shCol = o.c; }
        ui.sameLine(); if (ui.button("Delete##shslot")) put(null);
        if (worn.length) ui.sameLine();
    } else if (!worn.length) ui.textDisabled("empty. put shirts on first, then save them here");
    if (worn.length && ui.button((o ? "Replace" : "Save What I'm Wearing") + "##shslot")) put({ w: worn.join("\n"), c: p.shCustom ? p.shCol : null });
}
// every word has to be in the shirt's name, its pack or who made it
function gshFind(rows, q) { var w = q.toLowerCase().split(/\s+/); return rows.filter(function (r) { var t = (r.s.id + " " + (r.s.by || "")).toLowerCase(); return w.every(function (x) { return t.indexOf(x) >= 0; }); }); }
function gshPic(s) {
    if (!gsh.pics) return null;
    if (gsh.pic[s.f] === undefined) gsh.pic[s.f] = opt(function () { return pngTex(gsh.pics.slice(s.at, s.at + s.p)); }, null);
    return gsh.pic[s.f];
}
function gshDraw(ui) {
    var L = gshList(), packs = [], worn = gshMine();
    if (!gsh.asked) gshIndex();   // once per game start, for new shirts
    if (!L.length) { if (!gsh.wait["index.json"]) gshIndex(); ui.textDisabled(gsh.wait["index.json"] ? "getting the shirt list..." : "couldn't get the shirt list, trying again soon"); return; }
    if (!gsh.pics && !gsh.wait["pics.bin"]) {
        var b = opt(function () { return File.readAllBytes(gsh.dir + "pics.bin"); }, null);
        if (b && b.byteLength === gsh.picsN) gsh.pics = b; else gshGet("pics.bin", gsh.picsN);
    }
    if (!gsh.rows) gsh.rows = L.map(function (s) {   // getters: only the rows on screen load a picture
        return { s: s, label: gshName(s.id), get sub() { return gsh.wait[s.f + ".bin"] ? "downloading..." : "by " + (s.by || "?"); }, get icon() { return gshPic(s); } };
    });
    L.forEach(function (s) { var k = s.id.split("/")[0]; if (packs.indexOf(k) < 0) packs.push(k); });
    if (p.plPreview && ui.image) {
        PV.want = PV.meAt = Date.now();
        if (PV.a !== "me") { PV.a = "me"; PV.at = 0; }
        if (PV.at && PV.rt && alive(PV.rt)) ui.image(PV.rt, 200, 200); else ui.textDisabled("preview loading...");
        ui.sliderFloat("Turn##sh", PV.turn, -180, 180);
    }
    gshSlotsDraw(ui, worn);
    ui.inputText("Search##sh", gsh.q);
    if (ui.chips("##shcat", gsh.cat, ["Wearing " + worn.length].concat(packs), { multi: false })) gsh.q.v = "";   // a pack ends the search
    var find = gsh.q.v.trim(), pack = find ? "?" : packs[gsh.cat.v - 1], rows = find ? gshFind(gsh.rows, find) : gsh.rows.filter(function (q) { return pack ? q.s.id.indexOf(pack + "/") === 0 : worn.indexOf(q.s.id) >= 0; });
    if (find && ui.button("Clear Search (" + rows.length + " found)##sh")) gsh.q.v = "";
    if (!rows.length) { ui.textDisabled(find ? "no shirt, pack or maker is called that" : "nothing on, pick a pack"); return; }
    var on = rows.map(function (q, i) { return worn.indexOf(q.s.id) >= 0 ? i : -1; }).filter(function (i) { return i >= 0; });
    gsh.sel.v = on.slice();
    if (ui.listBox("##shlist" + (pack || ""), gsh.sel, rows, { rows: 6, multi: true })) rows.forEach(function (q, i) { if ((on.indexOf(i) >= 0) !== (gsh.sel.v.indexOf(i) >= 0)) gshToggle(q.s); });
}

// hunt (master): move a player right after you in the target chain, then check GetTargetOf agrees (else try before)
function huntSetTarget(pl) {
    if (!isMaster()) throw new Error("needs master");
    var m = mgr(); var l = m ? fieldOf(m, ["currentTarget"]) : null;
    if (!alive(l)) throw new Error("not in a hunt game");
    var me = actor(localP()), them = actor(pl);
    function idx(a) { var n = l.method("get_Count").invoke(); for (var i = 0; i < n; i++) if (actor(l.method("get_Item").invoke(i)) === a) return i; return -1; }
    function place(after) {
        var ti = idx(them); if (ti >= 0) l.method("RemoveAt").invoke(ti);
        var mi = idx(me); if (mi < 0) throw new Error("you're not in the hunt");
        l.method("Insert").invoke(after ? mi + 1 : mi, pl);
    }
    place(true);
    var ok = function () { var t = huntTarget(); return t && actor(t) === them; };
    if (!ok()) place(false);
    notify(ok() ? "your hunt target is now " + pname(pl) : "the hunt chain didn't take it", 3, ok() ? "success" : "warning", "Hunt");
}

// ---- wiring
function extrasAnyStep(now, dt) {
    safe("grapple", function () { grappleStep(dt); });
    safe("zero grav", zeroGravStep);
    safe("glide", function () { glideStep(dt); });
    safe("pull mod", pullStep);
    safe("car monke", carStep);
    safe("jetpack", function () { jetpackStep(dt); });
    safe("air jump", airJumpStep);
    safe("throw", function () { throwStep(now); });
    safe("air freeze", airFreezeStep);
    safe("bounce", bounceStep);
    safe("stick fly", function () { stickFlyStep(dt); });
    safe("wall walk", wallWalkStep);
    safe("legit wall walk", legitWallStep);
    safe("strafe", strafeStep);
    safe("ground helper", groundHelperStep);
    safe("ender pearl", function () { pearlStep(now, dt); });
    safe("identity", identityStep);
    safe("surfaces", slipStep);
    safe("super jump", superJumpStep);
    safe("visuals", visualStep);
    safe("air grab", function () { airGrabStep(dt); });
    safe("player preview", function () { pvStep(now); });
    safe("climb", function () { climbStep(dt); });
    safe("tap volume", tapVolStep);
}
// ------------------------------------------------------------------------------------------
// watch HUD: the local rig's hunt watch (VRRig.huntComputer) kept on, its GorillaHuntComputer turned off so its
// Update stops overwriting the text / hiding it, and our own lines written to its Text. local only
// ------------------------------------------------------------------------------------------
var wh = { on: false, go: null, hc: null, imgs: [], at: 0, frames: 0, fAt: 0, fps: 0, last: "" };
var WATCH_IMGS = ["material", "hat", "face", "badge", "leftHand", "rightHand"];
function watchFind() {
    wh.go = opt(function () { return G.offRig.field("huntComputer").value; }, null);
    if (!alive(wh.go)) { wh.go = null; return false; }
    var K = tryClass(["GorillaHuntComputer"]);
    wh.hc = K ? opt(function () { return wh.go.method("GetComponentInChildren", 2).invoke(K.type.object, true); }, null) : null;
    if (!alive(wh.hc)) { wh.hc = null; return false; }
    wh.imgs = WATCH_IMGS.map(function (n) { return opt(function () { return wh.hc.field(n).value.method("get_gameObject").invoke(); }, null); }).filter(alive).map(keep);
    return true;
}
function watchOff() {
    if (wh.hc && alive(wh.hc)) {
        safe("watch restore", function () { wh.hc.method("set_enabled").invoke(true); });
        wh.imgs.forEach(function (g) { safe("watch img", function () { if (alive(g)) g.method("SetActive").invoke(true); }); });
        // the game's own Update decides again whether the watch shows (hunt only)
    }
    wh.on = false; wh.go = wh.hc = null; wh.imgs = []; wh.last = "";
}
function watchStep(now) {
    wh.frames++;
    if (now - wh.fAt >= 500) { wh.fps = Math.round(wh.frames * 1000 / Math.max(1, now - wh.fAt)); wh.frames = 0; wh.fAt = now; }
    if (!p.watchHud) { if (wh.on) watchOff(); return; }
    if (now - wh.at < 250) return;
    wh.at = now;
    if (!wh.hc || !alive(wh.hc) || !alive(wh.go)) { wh.on = false; if (!watchFind()) return; }
    if (!wh.on) {
        wh.hc.method("set_enabled").invoke(false);
        wh.imgs.forEach(function (g) { safe("watch img", function () { g.method("SetActive").invoke(false); }); });
        wh.on = true; wh.last = "";
    }
    if (!opt(function () { return wh.go.method("get_activeSelf").invoke(); }, true)) wh.go.method("SetActive").invoke(true);
    var L = [];
    if (p.watchFps) L.push(wh.fps + " FPS");
    if (p.watchPing) L.push(opt(function () { return pn("GetPing"); }, "?") + " ms " + opt(function () { return str(pn("get_CloudRegion")).toUpperCase(); }, ""));
    var r = inRoom() ? room() : null;
    if (p.watchRoom) L.push(r ? opt(function () { return str(r.method("get_Name").invoke()); }, "?") + " " + r.method("get_PlayerCount").invoke() + "/" + opt(function () { return r.method("get_MaxPlayers").invoke(); }, "?") : "NO ROOM");
    if (p.watchMode && r) {
        var m = mgr();
        L.push((m ? m.class.name.replace(/^Gorilla|Manager$/g, "").toUpperCase() : "NO MODE") + (isMaster() ? " (M)" : ""));
        if (m && /Hunt/.test(m.class.name) && info.huntT) L.push("TARGET " + info.huntT);
    }
    if (p.watchClock) { var d = new Date(); L.push(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2)); }
    if (p.watchText) L.push(String(p.watchText));
    var s = L.join("\n");
    if (s === wh.last) return;
    var t = wh.hc.field("text").value;
    if (alive(t)) { t.method("set_text").invoke(Il2Cpp.string(s)); wh.last = s; }
}

function extrasRoomStep(now, dt) {
    safe("anti tag", function () { antiTagStep(now); });
    safe("ride", function () { rideStep(dt); });
    safe("rig gun", rigGunStep);
    safe("body", function () { bodyStep(dt); });
    safe("rig toys", function () { rigToyStep(dt); });
    safe("fit cycler", function () { fitCycleStep(now); });
    safe("rope control", function () { ropeStep(now); });
    if ((p.voiceFx !== "Off" || p.micBoost || p.micMeter) && !vx.hooked) safe("voice hook", voiceHook);
    safe("chams", function () { chamsStep(now); });
    safe("name tags", function () { nameTagStep(now); });
    safe("floating tags", function () { floatTagStep(now); });
    safe("hear everyone", function () { hearStep(now); });
    safe("tag alarm", function () { tagAlarmStep(now); });
    safe("fake lag", function () { fakeLagStep(now); });
    safe("stalk", function () { stalkStep(now); });
    safe("spaz", spazStep);
    safe("mute hide", function () { muteHideStep(now); });
    safe("alerts", alertsStep);
    safe("colour", function () { colorStep(now); });
    safe("skeleton", skeletonStep);
    safe("esp", function () { espStep(now); });
    safe("never it", function () { neverItStep(now); });
    safe("grab gun", function () { grabStep(now); });
    safe("bubbler", function () { bubblerStep(now); });
    safe("target spam", function () { if (p.tgSpam !== "Off" && due2("target", now, Math.max(100, p.spamMs))) tgEach(p.tgSpam === "Hit" ? "hit" : p.tgSpam === "Reset" ? "reset" : "rand", false); });
    safe("music spam", function () { musicStep(now); });
    safe("splats", function () { splatStep(now); });
    safe("splat text", function () { splatTextStep(now); });
    safe("hit sounds", function () { thrStep(now); });
    safe("inspector", function () { inspectStep(now); });
    safe("mod checker", function () { mcStep(now); });
}
// every voice frame goes through POpusCodec.OpusEncoder.Encode(float[] | short[]) on the voice thread before it's sent,
// so the samples are edited in place there. raw memory only on that thread (no bridge calls)
var vx = { hooked: false, B: new Float32Array(16384), w: 0, d: 0, ph: 0 };
function voiceHook() {
    vx.hooked = true;
    var K = tryClass(["POpusCodec.OpusEncoder"], [img("PhotonVoice.API"), img("PhotonVoice")]);
    if (!K) { notify("no Photon Voice encoder in this copy", 4, "warning", "Voice"); return; }
    var hs = Il2Cpp.Object.headerSize, ps = Process.pointerSize, n = 0;
    K.methods.forEach(function (m) {
        if (m.isStatic || m.parameterCount !== 1) return;
        var t = m.parameters[0].type.name, f = t === "System.Single[]", sh = t === "System.Int16[]";
        if (!f && !sh) return;
        n++;
        Interceptor.attach(m.virtualAddress, function (args) {
            try {
                var fx = p.voiceFx !== "Off" || p.micBoost;
                if (!fx && !p.micMeter) return;
                var a = args[1]; if (a.isNull()) return;
                var len = a.add(hs + ps).readU32(); if (!len || len > 16384) return;
                var sr = args[0].add(0x1C).readS32(); if (sr < 8000 || sr > 48000) sr = 48000;
                var data = a.add(hs + 2 * ps), x;
                if (f) x = new Float32Array(data.readByteArray(len * 4));
                else { var s16 = new Int16Array(data.readByteArray(len * 2)); x = new Float32Array(len); for (var i = 0; i < len; i++) x[i] = s16[i] / 32768; }
                if (fx) {
                    voiceFx(x, sr);
                    if (f) data.writeByteArray(x.buffer);
                    else { var o = new Int16Array(len); for (var j = 0; j < len; j++) o[j] = Math.max(-32768, Math.min(32767, Math.round(x[j] * 32767))); data.writeByteArray(o.buffer); }
                }
                if (p.micMeter) meterFeed(x);
            } catch (e) {}
        });
    });
    notify(n ? "voice hooked (" + n + ")" : "Photon Voice encoder has no Encode to hook", 3, n ? "success" : "warning", "Voice");
}
// mic meter: written on the voice thread, read by the HUD card. no frames (muted / push to talk) = it falls to zero
var meter = { rms: 0, peak: 0, at: 0 };
function meterFeed(x) {
    var sq = 0, pk = 0;
    for (var i = 0; i < x.length; i++) { var v = Math.abs(x[i]); sq += v * v; if (v > pk) pk = v; }
    var now = Date.now(), held = meter.peak * Math.max(0, 1 - (now - meter.at) / 1500);
    meter.rms = Math.sqrt(sq / x.length); meter.peak = Math.max(pk, held); meter.at = now;
}
function voiceFx(x, sr) {
    var B = vx.B, M = B.length - 1, mode = p.voiceFx;
    var pitch = mode === "Pitch" || mode === "Pitch + Echo", echo = mode === "Echo" || mode === "Pitch + Echo";
    var r = Math.pow(2, p.voicePitch / 12), W = Math.floor(sr * 0.04), ed = Math.min(M - W, Math.floor(sr * p.voiceEchoMs / 1000));
    var g = p.micBoost ? p.micGain : 1, rw = 2 * Math.PI * p.voiceRobotHz / sr;
    function tap(dl) { var pos = vx.w - dl, i0 = Math.floor(pos), fr = pos - i0; return B[i0 & M] * (1 - fr) + B[(i0 + 1) & M] * fr; }
    for (var i = 0; i < x.length; i++) {
        var s = x[i];
        if (pitch) {
            // two taps sweeping a 40 ms delay window half a window apart, crossfaded (sin^2 + cos^2 = 1)
            B[vx.w & M] = s;
            vx.d += 1 - r; if (vx.d < 0) vx.d += W; else if (vx.d >= W) vx.d -= W;
            var d2 = vx.d + W / 2; if (d2 >= W) d2 -= W;
            var c = Math.sin(Math.PI * vx.d / W); c *= c;
            s = tap(vx.d) * c + tap(d2) * (1 - c);
        }
        if (mode === "Robot") { s *= Math.sin(vx.ph) * 1.6; vx.ph += rw; if (vx.ph > 6.2832) vx.ph -= 6.2832; }
        if (echo) { var e = B[(vx.w - ed) & M]; s += e * 0.5; if (!pitch) B[vx.w & M] = s; else B[vx.w & M] = x[i] + e * 0.45; }
        else if (!pitch) B[vx.w & M] = s;
        vx.w = (vx.w + 1) & 0x3fffffff;
        s *= g;
        x[i] = g > 1 ? Math.tanh(s) : Math.max(-1, Math.min(1, s));
    }
}
// RopeSwingManager.SetVelocity(ropeId, boneIndex, velocity, wholeRope) is a PunRPC on the manager's view; RpcTarget.All
// makes every client (us too) apply it to the whole rope
var rope = { list: null, at: 0, scanAt: 0, i: 0, told: false };
function ropeStep(now) {
    if (!p.ropeCtl || !inRoom()) { rope.told = false; return; }
    if (!rope.list || now - rope.scanAt > 5000) {
        rope.scanAt = now; rope.list = null;
        var RK = tryClass(["GorillaLocomotion.Gameplay.RopeSwingManager", "RopeSwingManager"], [img("Assembly-CSharp")]);
        var GK = tryClass(["GorillaLocomotion.Gameplay.GorillaRopeSwing", "GorillaRopeSwing"], [img("Assembly-CSharp")]);
        var mg = RK && (staticInstance(RK) || opt(function () { return findAll(RK).get(0); }, null));
        var view = mg && viewOf(mg), arr = GK && findAll(GK);
        if (!view || !arr || !arr.length) {
            if (!rope.told) { rope.told = true; notify("no swing ropes in this copy / map", 4, "warning", "Rope Control"); }
            return;
        }
        var ids = [];
        for (var i = 0; i < arr.length; i++) { var r = arr.get(i); if (alive(r)) ids.push({ id: r.field("ropeId").value, r: r }); }
        rope.list = { view: view, ropes: ids };
    }
    if (!rope.list.ropes.length) return;
    // one rope per tick, round robin, so each rope gets hit every ropeMs
    var gap = Math.max(100, p.ropeMs) / rope.list.ropes.length;
    if (now - rope.at < Math.max(40, gap)) return;
    rope.at = now;
    var e = rope.list.ropes[rope.i++ % rope.list.ropes.length], s = p.ropePow, v;
    if (p.ropeMode === "Spin") { var a = now / 300 + e.id; v = [Math.cos(a) * s, 0, Math.sin(a) * s]; }
    else if (p.ropeMode === "Fling Up") v = [0, s, 0];
    else if (p.ropeMode === "Toward Me") {
        var d = opt(function () { return sub3(pos3(G.head), pos3(e.r)); }, [0, 0, 0]);
        v = mul3(norm3(d), s);
    } else v = [(Math.random() * 2 - 1) * s, (Math.random() * 2 - 1) * s * 0.5, (Math.random() * 2 - 1) * s];
    rpc(rope.list.view, "SetVelocity", RT.All, [{ i: e.id }, { i: 0 }, { v3: v }, { b: true }]);
}
function extrasOff() {
    safe("echo off", echoStop); safe("echo back", echoBack);
    rigFree(own.by); at.on = false; rd.mode = ""; rgun.at = null; hop.on = false; rj.pending = false;
    safe("chams off", chamsOff); safe("mat off", function () { matStep(Date.now(), true); }); safe("tags off", nameTagsOff);
    stk.actor = -1; b2.hook = null; b2.lag.frozen = false;
    colJob = null; p.skeleton = false; safe("skeleton off", skeletonStep); safe("lobby", roomScanStop);
    safe("spaz off", spazOff); safe("mute off", muteHideOff);
    if (b2.froze) safe("gravity", function () { G.rb.method("set_useGravity").invoke(true); }); b2.froze = false;
    if (v315.zg) safe("zero grav off", function () { G.rb.method("set_useGravity").invoke(true); }); v315.zg = false; p.zeroGrav = false;
    p.slip = "Off"; safe("surfaces off", slipStep);
    p.fullBright = false; p.sky = "Off"; safe("visuals off", visualStep);
    safe("floating tags off", floatTagsOff); safe("hear off", hearOff); p.tapVol = "Normal"; safe("tap volume off", tapVolStep);
}

// a teleport that sticks: GT moves the body by how far the hands travelled since last frame, so the saved last
// hand / head positions have to move with you or the next frame drags you straight back. PEPSI obfuscates the
// hand ones (dfzb / dfzc, the two Vector3s before lastHeadPosition)
function shiftField(o, names, d) {
    var err = "";
    for (var i = 0; i < names.length; i++) {
        try { var v = o.field(names[i]).value; var c = X(v); setV(v, c[0] + d[0], c[1] + d[1], c[2] + d[2]); return names[i]; } catch (e) { err += names[i] + ": " + e + "; "; }
    }
    return "FAILED(" + err + ")";
}
function teleportHeadTo(target) {
    var d = sub3(target, pos3(G.head));
    var np = add3(pos3(G.player), d);
    var moved = [];
    [["lastHeadPosition"], ["lastLeftHandPosition", "dfzb"], ["lastRightHandPosition", "dfzc"]].forEach(function (ns) { var n = shiftField(G.player, ns, d); if (n) moved.push(n); });
    try { G.rb.method("set_position").invoke(np); } catch (e) {}
    setPos(G.player, np);
    G.rb.method("set_velocity").invoke([0, 0, 0]);
    return moved;
}
// ------------------------------------------------------------------------------------------
// PlayFab: LoginWithCustomID on startup
// ------------------------------------------------------------------------------------------
// Copies log in through PlayFabAuthenticator -> PlayFabClientAPI.LoginWith<Oculus/Steam/AndroidDeviceID/...>, then
// the success callback asks PlayFab for a Photon token and connects. Two paths:
//  * hook: every other PlayFabClientAPI.LoginWith* is replaced by LoginWithCustomID with the game's own callbacks,
//    so the game's flow (Photon token, title data, name) runs unchanged on the custom-id account. A game that
//    already calls LoginWithCustomID just gets its CustomId swapped on the way in.
//  * startup: if nobody is logged in a few seconds after load (plugin injected late, or the game's login failed
//    before reaching PlayFab, e.g. Oculus entitlement / Steam ticket on Quest), log in ourselves and pass the
//    LoginResult to the authenticator's own LoginResult handler (RequestPhotonToken on most copies).
// Hooks never let anything throw back into the game (an il2cpp exception can't unwind through Frida frames).
var pfs = { hooked: false, hookErr: "", redirected: 0, startAt: Date.now(), nextAt: 0, tried: false, busy: false, msg: "", id: "", pid: "", uid: "" };
function pfImg() { return img("PlayFab") || cs(); }
function pfApi() { return tryClass(["PlayFab.PlayFabClientAPI"], [pfImg()]); }
function pfAuthClass() { return tryClass(["GorillaNetworking.PlayFabAuthenticator", "PlayFabAuthenticator"]); }
function pfLoggedIn() { var a = pfApi(); return !!(a && opt(function () { return !!a.method("IsClientLoggedIn", 0).invoke(); }, false)); }
function pfCustomId() {
    if (p.pfIdMode === "Custom" && String(p.pfCustomId || "").trim()) return String(p.pfCustomId).trim();
    var id = opt(function () { return str(tryClass(["PlayFab.PlayFabSettings"], [pfImg()]).method("get_DeviceUniqueIdentifier", 0).invoke()); }, "");
    if (!id) id = opt(function () { return str(core().class("UnityEngine.SystemInfo").method("get_deviceUniqueIdentifier", 0).invoke()); }, "");
    if (!id) throw new Error("no device id to log in with: set Custom ID");
    return id;
}
// Nullable<bool> is two bools (value + has-value, order differs between corlibs): set both bytes to 1
function pfSetTrue(req, name) {
    var f = req.class.field(name);
    req.handle.add(f.offset).writeU8(1); req.handle.add(f.offset + 1).writeU8(1);
}
// login method -> [PlayFabClientAPI method, request class, id / login field]. these four are never replaced by the
// hooks (a replaced method can't be called from inside a replacement), so the redirect can always reach them
var PF_METHODS = {
    "Custom ID": ["LoginWithCustomID", "LoginWithCustomIDRequest", "CustomId"],
    "Android Device ID": ["LoginWithAndroidDeviceID", "LoginWithAndroidDeviceIDRequest", "AndroidDeviceId"],
    "Email + Password": ["LoginWithEmailAddress", "LoginWithEmailAddressRequest", "Email"],
    "Username + Password": ["LoginWithPlayFab", "LoginWithPlayFabRequest", "Username"]
};
function pfMethod(idOverride) { return (!idOverride && PF_METHODS[p.pfMethod]) || PF_METHODS["Custom ID"]; }
// id-based methods (custom id / android id) put the id into Photon's user id; email / username never go there
function pfIdBased() { return !/Password/.test(p.pfMethod || ""); }
function pfRequest(from, idOverride) {
    var mm = pfMethod(idOverride);
    var k = tryClass(["PlayFab.ClientModels." + mm[1]], [pfImg()]);
    if (!k) throw new Error("no " + mm[1] + " in this copy");
    var req = k.new(), id;
    if (pfIdBased() || idOverride) {
        id = idOverride || pfCustomId();
        req.field(mm[2]).value = Il2Cpp.string(id);
        pfSetTrue(req, "CreateAccount");
    } else {
        id = String(p.pfUser || "").trim();
        if (!id || !p.pfPass) throw new Error("set Email / Username and Password first");
        req.field(mm[2]).value = Il2Cpp.string(id);
        req.field("Password").value = Il2Cpp.string(String(p.pfPass));
    }
    if (idOverride) return req;
    if (from) ["TitleId", "InfoRequestParameters"].forEach(function (n) {
        try { var v = from.field(n).value; if (alive(v)) req.field(n).value = v; } catch (e) {}
    });
    pfs.id = id;
    return req;
}
function pfErrText(err) { return opt(function () { return str(err.method("GenerateErrorReport", 0).invoke()); }, opt(function () { return str(err.field("ErrorMessage").value); }, "unknown error")); }
function pfInstallHooks() {
    if (pfs.hooked) return;
    var api = pfApi();
    if (!api) return;   // PlayFab not loaded yet
    pfs.hooked = true;
    var done = [];
    api.methods.forEach(function (m) {
        if (!m.isStatic || m.name.indexOf("LoginWith") !== 0 || m.parameterCount !== 5) return;
        var target = null;
        Object.keys(PF_METHODS).forEach(function (k) { if (PF_METHODS[k][0] === m.name) target = PF_METHODS[k]; });
        if (target) {
            if (target[2] === "Email" || target[2] === "Username") return;   // copies don't log in this way themselves
            // game logs in by custom / android id itself: swap in our id. with email / username picked it can't be
            // redirected from here, so it's left alone and pfTick switches the session once it's logged in
            try {
                Interceptor.attach(m.virtualAddress, function (args) {
                    try {
                        if (!p.pfLogin || !pfIdBased()) return;
                        var req = new Il2Cpp.Object(args[0]), id = pfCustomId();
                        req.field(target[2]).value = Il2Cpp.string(id); pfSetTrue(req, "CreateAccount");
                        if (pfs.id !== id || !pfs.tried) log("playfab: game called " + m.name + ", id set to " + id);
                        pfs.id = id; pfs.tried = true;
                    } catch (e) { pfs.msg = "id swap failed: " + e; }
                });
                done.push(m.name);
            } catch (e) { pfs.hookErr = m.name + ": " + e; }
            return;
        }
        var name = m.name;
        try {
            m.implementation = function (request, ok, bad, customData, headers) {
                try {
                    if (p.pfLogin) {
                        var to = pfMethod()[0];
                        pfs.redirected++; pfs.tried = true;
                        pfs.msg = name + " -> " + to;
                        log("playfab: game called " + name + ", logging in with " + to + " instead");
                        api.method(to, 5).invoke(pfRequest(request), ok, bad, customData, headers);
                        return;
                    }
                } catch (e) { pfs.msg = "redirect failed, game login dropped: " + e; log("playfab: " + pfs.msg); return; }
                // switched off after the hook went in: the original can't be called from inside its own replacement,
                // so the login is dropped; a game restart (with the option off) brings the stock login back
                pfs.msg = name + " dropped (custom id login was turned off: restart the game)";
            };
            done.push(name);
        } catch (e) { pfs.hookErr = name + ": " + e; }
    });
    log("playfab: hooked " + (done.join(", ") || "nothing") + (pfs.hookErr ? "  (failed: " + pfs.hookErr + ")" : ""));
    pfUidHook();
}
// PlayFab always makes its own PlayFabId for a custom id, and Photon's UserId (what id guns / trackers show) defaults
// to that. Put the custom id we log in with (typed text, or the device id) into the main client's AuthValues.UserId right before it connects, so
// the room sees the set id. Bots / the scout have their own clients and keep their ids. A copy whose Photon custom
// auth returns its own user id overrides this server side (the status line shows the id Photon actually gave).
function pfUidHook() {
    var LBC = tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]);
    if (!LBC) return;
    var AV = tryClass(["Photon.Realtime.AuthenticationValues"], [rtImg()]);
    LBC.methods.forEach(function (m) {
        if (m.isStatic || !/^(ConnectToNameServer|ConnectToMasterServer|ConnectToRegionMaster)$/.test(m.name)) return;
        try {
            Interceptor.attach(m.virtualAddress, function (args) {
                try {
                    if (!p.pfLogin || !pfIdBased()) return;
                    var id = pfs.id || pfCustomId();
                    var cli = new Il2Cpp.Object(args[0]);
                    if (!cli.handle.equals(mainCli().handle)) return;
                    var av = cli.method("get_AuthValues").invoke();
                    if (!alive(av)) { av = AV.new(); cli.method("set_AuthValues").invoke(av); }
                    av.method("set_UserId").invoke(Il2Cpp.string(id));
                    pfs.uid = id;
                } catch (e) { pfs.msg = "user id swap failed: " + e; }
            });
        } catch (e) { pfs.hookErr = m.name + ": " + e; }
    });
}
// the authenticator's own method that takes the LoginResult (RequestPhotonToken on StarSeed-era copies). obfuscated
// copies (PEPSI) keep it on a renamed parent next to same-signature decoys (bbs, bfc, ccpn...): several unnamed
// candidates = no handler, pfLoginNow then gets the Photon token itself
function pfGameHandler(auth) {
    var best = null, score = -1, n = 0;
    for (var k = auth.class; k && k.name !== "MonoBehaviour"; k = k.parent) k.methods.forEach(function (m) {
        if (m.isStatic || m.parameterCount !== 1) return;
        var t = m.parameters[0].type.name;
        if (!/(^|\.)LoginResult$/.test(t)) return;
        n++;
        var s = /photon/i.test(m.name) ? 3 : /success|onlogin|loggedin/i.test(m.name) ? 2 : /login/i.test(m.name) ? 1 : 0;
        if (s > score) { score = s; best = m; }
    });
    return score === 0 && n > 1 ? null : best;
}
// no usable game handler: ask PlayFab for a Photon token on the custom-id session (same as bots), put it into the
// main client's AuthValues and reconnect. needs the game to have logged in once (AuthValues from its own login)
function pfSelfToken() {
    var api = pfApi(), gt = api.method("GetPhotonAuthenticationToken", 5);
    var K = tryClass(["PlayFab.ClientModels.GetPhotonAuthenticationTokenRequest"], [pfImg()]);
    // the client's AppId stays empty until Photon has connected once: fall back to the PUN server settings
    var app = opt(function () { return str(mainCli().method("get_AppId").invoke()); }, "") ||
        opt(function () { return str(pn("get_PhotonServerSettings").field("AppSettings").value.field("AppIdRealtime").value); }, "");
    if (!app) { pfs.msg += ", no Photon app id for the token"; log("playfab: no Photon app id (client or PhotonServerSettings)"); return; }
    var req = K.new(); req.field("PhotonApplicationId").value = Il2Cpp.string(app);
    log("playfab: asking for Photon token, app id " + app);
    gt.invoke(req,
        Il2Cpp.delegate(gt.parameters[1].type.class, function (r) {
            try {
                var av = botAuth({ token: str(r.field("PhotonCustomAuthenticationToken").value), pid: pfs.pid }, mainCli());
                if (av) mainCli().method("set_AuthValues").invoke(av);
                pfs.msg += ", Photon token set, reconnecting";
                log("playfab: got Photon token for " + pfs.pid + (av ? "" : " (game had no AuthValues, user id only)") + ", reconnecting");
                reconnect();
            } catch (e) { pfs.msg = "photon token apply failed: " + e; log("playfab: " + pfs.msg); }
        }),
        Il2Cpp.delegate(gt.parameters[2].type.class, function (err) {
            try { pfs.msg = "photon token failed: " + pfErrText(err).slice(0, 160); log("playfab: " + pfs.msg); notify(pfs.msg, 6, "error", "PlayFab"); } catch (e) {}
        }),
        NULL, NULL);
}
function pfLoginNow(force) {
    var api = pfApi();
    if (!api) throw new Error("no PlayFabClientAPI in this copy");
    if (p.pfLogin) pfInstallHooks();
    if (pfs.busy) throw new Error("a login is already running");
    var lw = api.method(pfMethod()[0], 5);
    var auth = staticInstance(pfAuthClass());
    var handler = alive(auth) ? pfGameHandler(auth) : null;
    // with no handler the disconnect waits for pfSelfToken, so nothing reconnects on the old token meanwhile
    if (force && handler && C.PN && opt(function () { return !!pn("get_IsConnected"); }, false)) { try { markIntent(); pn("Disconnect", []); } catch (e) {} }
    var okD = Il2Cpp.delegate(lw.parameters[1].type.class, function (result) {
        pfs.busy = false;
        try {
            pfs.pid = opt(function () { return str(result.field("PlayFabId").value); }, "");
            var isNew = opt(function () { return !!result.field("NewlyCreated").value; }, false);
            pfs.msg = "logged in as " + (pfs.pid || "?") + (isNew ? " (new account)" : "");
            log("playfab: " + pfs.msg + " with " + p.pfMethod + (pfIdBased() ? " " + pfs.id : ""));
            notify(pfs.msg, 4, "success", "PlayFab");
            if (handler) { handler.bind(auth).invoke(result); pfs.msg += ", passed to " + handler.name; log("playfab: login result passed to " + handler.name); }
            else { pfs.msg += " (no usable game login handler)"; pfSelfToken(); }
        } catch (e) { pfs.msg = "logged in, game handler failed: " + e; log("playfab: " + pfs.msg); }
    });
    var badD = Il2Cpp.delegate(lw.parameters[2].type.class, function (err) {
        pfs.busy = false;
        try { pfs.msg = "login failed: " + pfErrText(err).slice(0, 160); log("playfab: " + pfs.msg); notify(pfs.msg, 6, "error", "PlayFab"); } catch (e) {}
    });
    pfs.busy = true; pfs.tried = true;
    pfs.msg = "logging in...";
    log("playfab: " + pfMethod()[0] + (pfIdBased() ? " (" + p.pfIdMode + ")" : "") + (force ? " after disconnecting Photon" : "") + ", game handler: " + (handler ? handler.name : alive(auth) ? "none found" : "no PlayFabAuthenticator"));
    lw.invoke(pfRequest(null), okD, badD, NULL, NULL);
}
// once a second from onFrame: hooks go in as soon as PlayFab is loaded; the startup login waits 4 s so a login the
// game already started (and the hook redirected) can finish first, then runs once
function pfTick() {
    var now = Date.now();
    if (!p.pfLogin || now < pfs.nextAt) return;
    pfs.nextAt = now + 1000;
    pfInstallHooks();
    if (pfs.tried || pfs.busy || !pfs.hooked || now - pfs.startAt < 4000) return;
    if (!alive(staticInstance(pfAuthClass())) && now - pfs.startAt < 15000) return;   // give the authenticator time to spawn
    // the menu injects a few seconds after launch, so most copies have already logged in their own way by now:
    // switch that session over (Photon disconnects, the game's handler reconnects it on the custom-id account)
    var was = pfLoggedIn();
    // injected while the game's own login was in flight (sent before the hooks, no answer yet): let it land first,
    // a second login on top of it leaves Photon with no AuthValues (PEPSI at a 20 s delay)
    if (!was && now - pfs.startAt < 15000) return;
    if (!was) log("playfab: not logged in " + Math.round((now - pfs.startAt) / 1000) + " s after load, logging in");
    if (was) log("playfab: game already logged in with its own login, switching to " + p.pfMethod);
    pfLoginNow(was);
}

// ------------------------------------------------------------------------------------------
// Mothership: insecure-provider login (copies on a Mothership clone back end instead of PlayFab)
// ------------------------------------------------------------------------------------------
// MothershipClientApiUnity (AA.Mothership) has static LogInWith<Quest/Rift/Google/Apple/...>(..., Action<LoginResponse>,
// Action<MothershipError,int>) plus two-step Start*/Complete* (Meta attestation, Steam ticket). Every one but the
// insecure ones is replaced by LogInWithInsecure1/2(username, accountId) with the game's own callbacks; a Start*
// step gets our own success callback that hands the LoginResponse to MothershipAuthenticator's handler. A game
// that calls LogInWithInsecure* itself (TestAccountId) just gets its arguments swapped.
var mss = { hooked: false, hookErr: "", redirected: 0, nextAt: 0, tried: false, busy: false, msg: "", pid: "" };
function msApi() { return tryClass(["MothershipClientApiUnity"], [img("AA.Mothership"), cs()]); }
function msIds() {
    var acc = String(p.msAccountId || "").trim() ||
        opt(function () { return str(core().class("UnityEngine.SystemInfo").method("get_deviceUniqueIdentifier", 0).invoke()); }, "");
    if (!acc) throw new Error("no device id: set the Mothership Account ID");
    return { acc: acc, user: String(p.msUsername || "").trim() || String(p.nick || "").trim() || acc };
}
function msLoginM(api) { return findM(api, "LogInWith" + p.msProvider, 4) || findM(api, "LogInWithInsecure1", 4); }
function msErrText(err, code) { return opt(function () { return str(err.method("get_Message").invoke()); }, "unknown error") + (code !== undefined ? " (" + code + ")" : ""); }
// MothershipAuthenticator's own LoginResponse handler (the LogInWithInsecure lambda on GT-era builds), else its
// OnLoginSuccess action
function msHandOff(resp) {
    var auth = staticInstance(tryClass(["MothershipAuthenticator"]));
    if (!alive(auth)) { mss.msg += " (no MothershipAuthenticator to pass it to)"; return; }
    var best = null, score = -1;
    auth.class.methods.forEach(function (m) {
        if (m.isStatic || m.parameterCount !== 1 || !/(^|\.)LoginResponse$/.test(m.parameters[0].type.name)) return;
        var s = /insecure/i.test(m.name) ? 3 : /complete/i.test(m.name) ? 2 : 1;
        if (s > score) { score = s; best = m; }
    });
    if (best) { best.bind(auth).invoke(resp); mss.msg += ", passed to " + best.name; return; }
    var cb = opt(function () { return auth.field("OnLoginSuccess").value; }, null);
    if (alive(cb)) { cb.method("Invoke").invoke(); mss.msg += ", OnLoginSuccess called"; }
    else mss.msg += " (no game login handler found)";
}
function msOkDelegate(klass) {
    return Il2Cpp.delegate(klass, function (r) {
        mss.busy = false;
        try {
            mss.pid = opt(function () { return str(r.method("get_MothershipPlayerId").invoke()); }, "");
            mss.msg = "logged in as " + (mss.pid || "?");
            log("mothership: " + mss.msg); notify(mss.msg, 4, "success", "Mothership");
            msHandOff(r);
        } catch (e) { mss.msg = "logged in, game handler failed: " + e; log("mothership: " + mss.msg); }
    });
}
function msInstallHooks(api) {
    if (mss.hooked) return;
    mss.hooked = true;
    var done = [];
    api.methods.forEach(function (m) {
        if (!m.isStatic || !/^(Start|Complete)?Log[Ii]nWith/.test(m.name)) return;
        var ps = m.parameters, okI = -1, badI = -1;
        ps.forEach(function (q, i) { if (/[<.]LoginResponse>$/.test(q.type.name)) okI = i; else if (/MothershipError/.test(q.type.name)) badI = i; });
        if (badI < 0) return;
        var name = m.name;
        if (/Insecure/.test(name)) {
            try {
                Interceptor.attach(m.virtualAddress, function (args) {
                    try {
                        if (!p.msLogin) return;
                        var id = msIds();
                        args[0] = Il2Cpp.string(id.user).handle; args[1] = Il2Cpp.string(id.acc).handle;
                        mss.tried = true;
                    } catch (e) { mss.msg = "insecure id swap failed: " + e; }
                });
                done.push(name);
            } catch (e) { mss.hookErr = name + ": " + e; }
            return;
        }
        try {
            m.implementation = function () {
                var a = arguments;
                try {
                    if (!p.msLogin) { mss.msg = name + " dropped (Mothership login was turned off: restart the game)"; return false; }
                    var lm = msLoginM(api), id = msIds();
                    if (!lm) throw new Error("no LogInWithInsecure1 in this copy");
                    mss.redirected++; mss.tried = true; mss.msg = name + " -> " + lm.name;
                    log("mothership: game called " + name + ", logging in with " + lm.name + " instead");
                    // Start* success is a begin-login response, not a LoginResponse: use our own and hand off
                    var ok = okI >= 0 ? a[okI] : msOkDelegate(lm.parameters[2].type.class);
                    return !!lm.invoke(Il2Cpp.string(id.user), Il2Cpp.string(id.acc), ok, a[badI]);
                } catch (e) { mss.msg = "redirect failed, game login dropped: " + e; log("mothership: " + mss.msg); return false; }
            };
            done.push(name);
        } catch (e) { mss.hookErr = name + ": " + e; }
    });
    log("mothership: hooked " + (done.join(", ") || "nothing") + (mss.hookErr ? "  (failed: " + mss.hookErr + ")" : ""));
}
function msLoginNow() {
    var api = msApi();
    if (!api) throw new Error("no Mothership in this copy");
    if (p.msLogin) msInstallHooks(api);
    if (mss.busy) throw new Error("a Mothership login is already running");
    var lm = msLoginM(api), id = msIds();
    if (!lm) throw new Error("no LogInWithInsecure1 in this copy");
    var bad = Il2Cpp.delegate(lm.parameters[3].type.class, function (err, code) {
        mss.busy = false;
        try { mss.msg = "login failed: " + msErrText(err, code).slice(0, 160); log("mothership: " + mss.msg); notify(mss.msg, 6, "error", "Mothership"); } catch (e) {}
    });
    mss.busy = true; mss.tried = true; mss.msg = "logging in...";
    log("mothership: " + lm.name + " as " + id.user);
    if (!lm.invoke(Il2Cpp.string(id.user), Il2Cpp.string(id.acc), msOkDelegate(lm.parameters[2].type.class), bad)) {
        mss.busy = false;
        throw new Error(lm.name + " refused (Mothership client not ready yet)");
    }
}
// once a second from onFrame: hooks as soon as Mothership is loaded; logs in itself only if nobody has 15 s in
function msTick() {
    var now = Date.now();
    if (!p.msLogin || now < mss.nextAt) return;
    mss.nextAt = now + 1000;
    var api = msApi();
    if (!api) return;
    msInstallHooks(api);
    if (mss.tried || mss.busy || now - pfs.startAt < 15000) return;
    mss.tried = true;
    if (!opt(function () { return !!api.method("IsEnabled", 0).invoke(); }, true)) { mss.msg = "Mothership is off in this copy"; return; }
    if (opt(function () { return !!api.method("IsClientLoggedIn", 0).invoke(); }, false)) { mss.msg = "game logged in before the hooks: press Mothership Login Now to switch"; return; }
    log("mothership: not logged in 15 s after load, logging in");
    msLoginNow();
}

// ------------------------------------------------------------------------------------------
// Bots: extra Photon clients inside this game that join your room and move around you
// ------------------------------------------------------------------------------------------
// Each bot is its own client:
//  1. login: PlayFabClientInstanceAPI (its own auth context, so the game's session is untouched) with
//     LoginWithCustomID = your custom id + "_bot" / "_bot2" / ... (same request builder as the startup login), so
//     every bot is its own PlayFab account, then a Photon token
//  2. a new Photon.Realtime.LoadBalancingClient with the game's app id / version / region and the same custom auth
//     parameters the game uses (username / token swapped for the bot's), joins your current room by name
//  3. spawns the networked rig prefab as the bot (raw PUN instantiate event 202) with view ids actor*1000 + yours
//  4. movement: your own rig's OnSerialize events (201 / 206) are copied as they go out, and each bot resends them
//     with its own view ids and the rig position moved to its slot in the formation (Follow Path: replayed late
//     instead, each bot a bit later than the one before, so they trail you in a line)
// "BOT" not "bt": bt is the battle-mode timer state further up.
var BOT = { list: [], pending: 0, startAt: 0, q: [], seq: 0, hooked: false, mainH: null, mine: [], mineSet: {}, msg: "", next: 0 };
function rtImg() { return img("PhotonRealtime"); }
function phImg() { return img("Photon3Unity3D"); }
// PUN2 keeps it in a static field (no getter on StarSeed)
function mainCli() { var c = opt(function () { return C.PN.field("NetworkingClient").value; }, null) || opt(function () { return pn("get_NetworkingClient"); }, null); if (!alive(c)) throw new Error("no PhotonNetwork.NetworkingClient"); return c; }
function botLabel(b) { return b.scout ? "tracker" : "bot " + (b.i + 1); }
function botSay(b, m) { b.msg = m; log(botLabel(b) + ": " + m); }
// picks the constructor by parameter type (PlayFabClientInstanceAPI has (settings) and (context), both 1 arg:
// taking the first one passed the context as settings and crashed reading TitleId)
function newWith(klass, args, types) {
    var o = klass.alloc(), ctor = null;
    klass.methods.forEach(function (m) {
        if (ctor || m.name !== ".ctor" || m.parameterCount !== args.length) return;
        if (types && !m.parameters.every(function (pp, i) { return pp.type.name.indexOf(types[i]) >= 0; })) return;
        ctor = m;
    });
    if (!ctor) throw new Error(klass.name + " has no (" + (types || [args.length + " args"]).join(", ") + ") constructor");
    ctor.bind(o).invoke.apply(ctor.bind(o), args);
    return o;
}
function botsReady() { return BOT.list.filter(function (b) { return b.cli && !b.stage && b.actor > 0 && !b.noRig; }); }
function botsRigless() { return BOT.list.filter(function (b) { return b.cli && !b.stage && b.actor > 0 && b.noRig; }); }
function botFreeSlot() { for (var i = 0; ; i++) if (!BOT.list.some(function (b) { return b.i === i; })) return i; }
// free player slots in your room (MaxPlayers 0 = no limit); bots that are still joining already count once they connect
function roomSpace() {
    var r = room(); if (!r) return 0;
    var max = Number(r.method("get_MaxPlayers").invoke()), n = Number(r.method("get_PlayerCount").invoke());
    return max <= 0 ? 255 : max - n;
}
// room full: as master (and allowed), make room for one more
function botMakeRoom() {
    if (roomSpace() > 0) return true;
    if (!p.botRaise || !isMaster()) return false;
    var r = room(), max = Number(r.method("get_MaxPlayers").invoke());
    if (max <= 0 || max >= 255) return false;
    findM(r.class, "set_MaxPlayers", 1).bind(r).invoke(max + 1);
    log("bot: room was full, max players " + max + " -> " + (max + 1));
    safe("gorillanot size", function () { gnSync(true); });
    return true;
}
// tops the bots up to Bot Count, as far as the room has (or can be given) space
function botsSpawn() {
    if (!inRoom()) throw new Error("join a room first: the bots join the room you're in");
    var want = Math.max(1, p.botCount) - BOT.list.length - BOT.pending;
    if (want <= 0) throw new Error((BOT.list.length + BOT.pending) + " bot(s) already (raise Bot Count)");
    var joining = BOT.list.filter(function (b) { return b.stage; }).length;
    var space = roomSpace() - joining;
    if (space < want && !(p.botRaise && isMaster())) {
        if (space <= 0) throw new Error("the room is full" + (isMaster() ? ": turn on Raise Room Limit For Bots" : " (raising the limit needs master)"));
        notify("only " + space + " free slot(s): starting " + space + " of " + want, 4, "warning", "Bot");
        want = space;
    }
    BOT.pending += want;
    notify("starting " + want + " bot(s), one at a time", 3, "info", "Bot");
}
function botStart(i) {
    var IA = tryClass(["PlayFab.PlayFabClientInstanceAPI"], [pfImg()]), Ctx = tryClass(["PlayFab.PlayFabAuthenticationContext"], [pfImg()]);
    if (!IA || !Ctx) throw new Error("this copy's PlayFab SDK has no instance API (needed for a second login)");
    var b = { i: i, cli: null, ref: null, api: null, apiRef: null, pid: "", token: "", stage: "login", at: 0, actor: -1, map: {}, last: 0, sent: 0, msg: "", noRig: !!p.botNoRig,
        room: str(room().method("get_Name").invoke()) };
    BOT.list.push(b);
    try { botLogin(b, IA, Ctx); } catch (e) { botStop(b, "start failed: " + e); throw e; }
}
// PlayFab session tickets last 24 h: keep each bot's in persistentDataPath/gtc_bots.json so relaunching the game (or
// respawning bots) reuses it instead of calling LoginWithCustomID again. too many logins from one headset got the
// title throttled ("exceeded the maximum API request rate")
var BOT_TICKET_MS = 20 * 3600 * 1000;
function botCachePath() { return str(core().class("UnityEngine.Application").method("get_persistentDataPath", 0).invoke()) + "/gtc_bots.json"; }
function botCacheLoad() { try { return JSON.parse(File.readAllText(botCachePath())) || {}; } catch (e) { return {}; } }
function botCacheSet(id, v) {
    try { var c = botCacheLoad(); if (v) c[id] = v; else delete c[id]; File.writeAllText(botCachePath(), JSON.stringify(c)); }
    catch (e) { log("bot: couldn't save session cache: " + e); }
}
function botLogin(b, IA, Ctx) {
    var i = b.i;
    var ctx = Ctx.new();
    b.ctx = ctx;
    b.api = newWith(IA, [ctx], ["PlayFabAuthenticationContext"]); b.apiRef = b.api.ref(false);
    var id = b.cid || (pfCustomId() + "_bot" + (i ? i + 1 : ""));
    b.cid = id;
    var hit = botCacheLoad()[id];
    if (!b.noCache && hit && hit.ticket && Date.now() - hit.at < BOT_TICKET_MS) {
        ctx.field("ClientSessionTicket").value = Il2Cpp.string(hit.ticket);
        ctx.field("PlayFabId").value = Il2Cpp.string(hit.pid);
        b.pid = hit.pid; b.cached = true; b.stage = "token";
        botSay(b, "reusing saved session for " + id + " (" + Math.round((Date.now() - hit.at) / 60000) + " min old)");
        botToken(b);
        return;
    }
    var lw = findM(IA, "LoginWithCustomID", 5);
    var req = pfRequest(null, id);
    try { req.field("AuthenticationContext").value = ctx; } catch (e) {}
    botSay(b, "logging in as " + id);
    lw.bind(b.api).invoke(req,
        Il2Cpp.delegate(lw.parameters[1].type.class, function (res) { try { botLoggedIn(b, res); } catch (e) { botStop(b, "after login: " + e); } }),
        Il2Cpp.delegate(lw.parameters[2].type.class, function (err) { botFailed(b, "login failed: " + pfErrText(err).slice(0, 120)); }),
        NULL, NULL);
}
// throttled: put the bot back in the queue and wait instead of hammering PlayFab
function botFailed(b, why) {
    if (b.scout) { TRK.retryAt = Date.now() + (/throttl|rate|429/i.test(why) ? 60000 : 20000); botStop(b, why); return; }
    if (/throttl|rate|429/i.test(why)) {
        BOT.pending++; BOT.startAt = Date.now() + 60000;
        botStop(b, "PlayFab is throttling logins, retrying in 60 s");
        return;
    }
    botStop(b, why);
}
function botLoggedIn(b, res) {
    if (b.stage !== "login") return;
    b.pid = str(res.field("PlayFabId").value);
    var ticket = opt(function () { return str(res.field("SessionTicket").value); }, "") || opt(function () { return str(b.ctx.field("ClientSessionTicket").value); }, "");
    if (ticket) botCacheSet(b.cid, { pid: b.pid, ticket: ticket, at: Date.now() });
    b.stage = "token";
    botToken(b);
}
function botToken(b) {
    var app = str(mainCli().method("get_AppId").invoke());
    var gt = findM(b.api.class, "GetPhotonAuthenticationToken", 5);
    var K = tryClass(["PlayFab.ClientModels.GetPhotonAuthenticationTokenRequest"], [pfImg()]);
    if (!gt || !K) { botConnect(b); return; }   // no token API: try without one
    var req = K.new(); req.field("PhotonApplicationId").value = Il2Cpp.string(app);
    try { req.field("AuthenticationContext").value = b.ctx; } catch (e) {}
    botSay(b, (b.cached ? "saved session " : "logged in as ") + b.pid + ", getting Photon token");
    gt.bind(b.api).invoke(req,
        Il2Cpp.delegate(gt.parameters[1].type.class, function (r) { try { if (b.stage !== "token") return; b.token = str(r.field("PhotonCustomAuthenticationToken").value); botConnect(b); } catch (e) { botStop(b, "connect failed: " + e); } }),
        Il2Cpp.delegate(gt.parameters[2].type.class, function (err) {
            var why = pfErrText(err).slice(0, 120);
            // saved ticket expired / revoked: forget it and log in properly once
            if (b.cached && !/throttl|rate|429/i.test(why)) { botCacheSet(b.cid, null); botStop(b, "saved session rejected, logging in again"); if (b.scout) TRK.retryAt = 0; else BOT.pending++; return; }
            botFailed(b, "photon token failed: " + why);
        }),
        NULL, NULL);
}
// the game's own auth parameters with the bot's playfab id / token put in
function botAuth(b, main) {
    var mav = main.method("get_AuthValues").invoke();
    if (!alive(mav)) return null;
    var AV = tryClass(["Photon.Realtime.AuthenticationValues"], [rtImg()]);
    var av = AV.new();
    safe("bot authtype", function () { av.method("set_AuthType").invoke(mav.method("get_AuthType").invoke()); });
    var mainUser = opt(function () { return str(mav.method("get_UserId").invoke()); }, "");
    var qs = opt(function () { return str(mav.method("get_AuthGetParameters").invoke()); }, "");
    qs.split("&").forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf("="), k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1));
        if (/token|ticket/i.test(k)) v = b.token;
        else if ((mainUser && v === mainUser) || (pfs.pid && v === pfs.pid) || /^(user(name|id)?|id|playfabid)$/i.test(k)) v = b.pid;
        av.method("AddAuthParameter").invoke(Il2Cpp.string(k), Il2Cpp.string(v));
    });
    av.method("set_UserId").invoke(Il2Cpp.string(b.pid));
    return av;
}
function botConnect(b) {
    var main = mainCli();
    var LBC = tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]);
    var proto = opt(function () { return main.method("get_LoadBalancingPeer").invoke().method("get_TransportProtocol").invoke(); }, 0);
    b.cli = newWith(LBC, [proto], ["ConnectionProtocol"]); b.ref = b.cli.ref(false);
    b.cli.method("set_AppId").invoke(main.method("get_AppId").invoke());
    b.cli.method("set_AppVersion").invoke(main.method("get_AppVersion").invoke());
    b.cli.method("set_NickName").invoke(Il2Cpp.string(botName(b)));
    var av = botAuth(b, main); if (av) b.cli.method("set_AuthValues").invoke(av);
    var region = str(pn("get_CloudRegion")).split("/")[0] || "us";
    if (!b.scout) botHook();
    b.stage = "connect"; b.at = Date.now();
    b.cli.method("ConnectToRegionMaster").invoke(Il2Cpp.string(region));
    botSay(b, "connecting to " + region + (av ? " (custom auth)" : ""));
}
// v3.8 bot performance: every bot used to run its client's full Service() every frame, so each one decoded every
// player's movement updates in the room (10 bots x 11 senders x ~15 Hz into managed objects): that garbage was the
// 50-90 ms GC hitches. now, once a bot is in the room:
//   * outgoing data goes every frame (the bot's own movement and acks), incoming is read at ~10 Hz
//   * LimitOfUnreliableCommands = 2 drops stale unreliable movement updates before Photon decodes them (reliable
//     traffic: RPCs, joins, properties, is still all handled)
//   * the per-frame state checks run twice a second, and every hot call is a raw NativeFunction made once per bot
//     instead of a by-name bridge lookup
var BOT_NF = globalThis.__il2cppNF || { exceptions: "propagate" };
var BOT_DISPATCH_MS = 100;
function botFast(b) {
    var peer = b.cli.method("get_LoadBalancingPeer").invoke();
    safe("bot unreliable limit", function () { peer.method("set_LimitOfUnreliableCommands").invoke(2); });
    function nf(obj, name) {
        var m = findM(obj.class, name, 0); if (!m) throw new Error("no " + obj.class.name + "." + name);
        var f = new NativeFunction(m.virtualAddress, "uint8", ["pointer", "pointer"], BOT_NF), h = obj.handle, mh = m.handle;
        return function () { return f(h, mh) !== 0; };
    }
    b.fx = { send: nf(peer, "SendOutgoingCommands"), disp: nf(peer, "DispatchIncomingCommands"),
        inRoom: nf(b.cli, "get_InRoom"), ready: nf(b.cli, "get_IsConnectedAndReady"), conn: nf(b.cli, "get_IsConnected") };
}
// the same as LoadBalancingClient.Service(): everything waiting in, then everything waiting out
function botService(b) {
    var fx = b.fx;
    for (var i = 0; i < 200 && fx.disp(); i++);
    for (var j = 0; j < 8 && fx.send(); j++);
}
function botWhy(c) { return opt(function () { return String(c.method("get_DisconnectedCause").invoke()); }, "?"); }
function botStep(b, now) {
    if (!b.cli) return;
    if (!b.fx) botFast(b);
    var fx = b.fx, c = b.cli;
    if (!b.stage) {
        if (!(b.scout && trkPump(b))) {
            for (var k = 0; k < 8 && fx.send(); k++);
            if (now - (b.dispAt || 0) >= BOT_DISPATCH_MS) { b.dispAt = now; for (var k2 = 0; k2 < 200 && fx.disp(); k2++); }
        }
        if (!b.cli || now - (b.chkAt || 0) < 500) return;
        b.chkAt = now;
        if (!fx.conn()) { botStop(b, "disconnected (" + botWhy(c) + ")"); return; }
        if (b.scout) { trkScoutStep(b, now); return; }
        if (!fx.inRoom()) { botStop(b, "dropped from the room (" + botWhy(c) + ")"); return; }
        if (p.botRespawn) botRespawnStep(b, now);
        return;
    }
    botService(b);
    if (!b.cli) return;
    var inR = fx.inRoom(), ready = fx.ready(), connected = fx.conn();
    if (!connected && now - b.at > 3000) { botStop(b, "disconnected (" + botWhy(c) + ")"); return; }
    if (b.scout) {
        if (b.stage === "connect" && ready) { b.stage = ""; botSay(b, "on the master server, watching " + trkIds().length + " id(s)"); TRK.askAt = 0; }
        return;
    }
    if (b.stage === "connect" && ready && !inR) {
        var ERP = tryClass(["Photon.Realtime.EnterRoomParams"], [rtImg()]);
        var erp = ERP.new(); erp.field("RoomName").value = Il2Cpp.string(b.room);
        c.method("OpJoinRoom").invoke(erp);
        b.stage = "join"; b.at = now;
        botSay(b, "joining " + b.room);
    } else if (b.stage === "join" && inR) {
        b.actor = Number(c.method("get_LocalPlayer").invoke().method("get_ActorNumber").invoke());
        if (!b.noRig) try { botSpawn(b); } catch (e) { botStop(b, "rig spawn failed: " + e); return; }
        b.spawnAt = now; b.rigGone = false;
        b.stage = ""; b.last = BOT.seq; b.lookAt = now + 2500;
        botSay(b, "in " + b.room + " as actor " + b.actor);
        notify(botName(b) + " joined " + b.room, 3, "success", "Bot");
    } else if (b.stage === "join" && now - b.at > 12000) { botStop(b, "join timed out (room full?)"); return; }
}
function botsTick() {
    var now = Date.now();
    BOT.frame = (BOT.frame || 0) + 1;
    if (BOT.pending > 0 && now >= BOT.startAt && !BOT.list.some(function (b) { return b.stage; })) {
        BOT.pending--; BOT.startAt = now + 1500;
        if (!inRoom()) BOT.pending = 0;
        else if (!botMakeRoom()) { notify("room is full: " + (BOT.pending + 1) + " bot(s) not started", 4, "warning", "Bot"); BOT.pending = 0; }
        else try { botStart(botFreeSlot()); } catch (e) { log("bot: start failed: " + e); }
    }
    BOT.list.slice().forEach(function (b) { try { botStep(b, now); } catch (e) { botStop(b, "tick: " + e); } });
    var rd = botsReady();
    if (!rd.length) { botQueueTrim(now, 0); return; }
    var path = p.botMode === "Follow Path";
    if (RP.on) safe("replay", function () { replayStep(now); });
    rd.forEach(function (b, s) {
        if (b.rp) { if (!RP.on) b.rp = null; b.last = BOT.seq; return; }   // playing a recorded player instead
        safe("bot look", function () { botLookStep(b, now); });
        try { botProjStep(b, now, s); } catch (e) { if (!seenErr["bot projectile"]) { seenErr["bot projectile"] = String(e); log("bot: projectile failed: " + e); } }
        var pin = null; try { pin = botColorStep(b, now, s, rd.length); } catch (e) { b.col = null; if (!seenErr["bot colour"]) { seenErr["bot colour"] = String(e); log("bot: colour failed: " + e); } }
        // Follow Path: everything once it's old enough (each bot one Follow Delay later than the one before);
        // formations / parked at the stump: only the newest batch, with the rig moved to this bot's spot
        var usePath = path && !pin && !b.dead, wait = usePath ? p.botDelay * (s + 1) : 0, todo = [];
        for (var i = 0; i < BOT.q.length; i++) { var e = BOT.q[i]; if (e.seq > b.last && now - e.at >= wait) todo.push(e); }
        if (!todo.length) return;
        if (!usePath) todo = [todo[todo.length - 1]];
        var off = usePath ? null : pin ? botPinOff(pin) : b.dead ? deadOff(b) : botOffset(now, s, rd.length);
        todo.forEach(function (e) {
            try { botSendAs(b, e, off); b.sent++; }
            catch (er) { if (!seenErr["bot send"]) { seenErr["bot send"] = String(er); log("bot: send failed: " + er); } }
            b.last = e.seq;
        });
    });
    botQueueTrim(now, path ? p.botDelay * rd.length : 0);
    if (now - (BOT.diagAt || 0) > 5000) { BOT.diagAt = now; rd.forEach(function (b) { b.msg = "in " + b.room + " as actor " + b.actor + ", sent " + b.sent + (b.shots ? ", shots " + b.shots : ""); }); BOT.msg = p.botMode + ", copied " + BOT.seq; }
}
// drops batches every bot has sent (or that are older than the longest delay needs)
function botQueueTrim(now, keepMs) {
    var rd = botsReady(), minLast = rd.length ? Math.min.apply(null, rd.map(function (b) { return b.last; })) : Infinity;
    while (BOT.q.length && (BOT.q[0].seq <= minLast || now - BOT.q[0].at > keepMs + 2000 || BOT.q.length > 600)) BOT.q.shift().h.free();
}
// one copied batch [time, prefix, view[]...] (your view ids) -> a fresh batch with this bot's ids / position
// mapId(srcViewId) -> the bot's view id (or undefined to skip that view)
function botSendAs(b, e, off, mapId) {
    var src = e.h.target; if (!alive(src)) return;
    var sa = new Il2Cpp.Array(src.handle), out = Il2Cpp.array(C.Obj, sa.length), hs = Il2Cpp.Object.headerSize;
    out.set(0, botTimeBox());
    var pre = sa.get(1); if (alive(pre)) out.set(1, pre);
    for (var j = 2; j < sa.length; j++) {
        var v = sa.get(j); if (!alive(v)) continue;
        var va = new Il2Cpp.Array(v.handle);
        var sid = va.get(0).handle.add(hs).readS32(), nid = mapId ? mapId(sid) : b.map[sid];
        if (nid === undefined) continue;
        var cp = new Il2Cpp.Array(new Il2Cpp.Object(va.handle).method("Clone").invoke().handle);
        cp.set(0, botIdBox(b, nid));
        if (off) botMoveView(cp, off);
        out.set(j, new Il2Cpp.Object(cp.handle));
    }
    botRaise(b, e.code, new Il2Cpp.Object(out.handle), e.code === 206);
}
// one boxed server time per frame for every bot (they're all on the same game server), and each bot's boxed view
// ids are made once: the batch boxes were most of the per-send garbage
var BOX = { t: null, tRef: null, frame: -1 };
function botTimeBox() {
    if (BOX.frame !== BOT.frame || !BOX.t) {
        if (BOX.tRef) { try { BOX.tRef.free(); } catch (e) {} }
        BOX.t = boxPrim("System.Int32", Number(pn("get_ServerTimestamp"))); BOX.tRef = BOX.t.ref(false); BOX.frame = BOT.frame;
    }
    return BOX.t;
}
function botIdBox(b, id) {
    var c = b.idBox || (b.idBox = {});
    if (!c[id]) { var o = boxPrim("System.Int32", id); c[id] = { o: o, r: o.ref(false) }; }
    return c[id].o;
}
function botTime(b) { return Number(b.cli.method("get_LoadBalancingPeer").invoke().method("get_ServerTimeInMilliSeconds").invoke()); }
// OpRaiseEvent, its default RaiseEventOptions and the two SendOptions are looked up once (they were looked up and a
// new options object made on every send)
function botRaiseInfo(klass) {
    if (BOT.ri) return BOT.ri;
    var m = findM(klass, "OpRaiseEvent", 4);
    var RO = m.parameters[2].type.class, SO = m.parameters[3].type.class, ro0 = RO.new();
    return (BOT.ri = { m: m, RO: RO, ro0: ro0, ro0Ref: ro0.ref(false), rel: SO.field("SendReliable").value, unrel: SO.field("SendUnreliable").value, cached: {} });
}
function botRaise(b, code, content, reliable, caching) {
    var R = botRaiseInfo(b.cli.class), ro = R.ro0;
    if (caching) {
        // EventCaching is a byte enum: the bridge wants a struct for enum fields ("expected a pointer"), so write the byte
        var c = R.cached[caching];
        if (!c) { var o = R.RO.new(); o.handle.add(R.RO.field("CachingOption").offset).writeU8(caching); c = R.cached[caching] = { o: o, r: o.ref(false) }; }
        ro = c.o;
    }
    (b.raiseM || (b.raiseM = R.m.bind(b.cli))).invoke(code, content, ro, reliable ? R.rel : R.unrel);
}
function botPinOff(at) { var body = opt(function () { return pos3(myNetRig()); }, null) || rigBody(G.offRig); return { o: sub3(at, body), body: body, yaw: null }; }
// slot s of n: same shapes as the Murder Mystery clone formations
function botOffset(now, s, n) {
    var f = fwd(G.head); f[1] = 0; var l = len3(f) || 1; f = mul3(f, 1 / l);
    var rt = [f[2], 0, -f[0]], R = p.botRadius, t = now / 1000, m = p.botMode, o, w = (s - (n - 1) / 2) * R * 0.6;
    if (m === "Line Behind") o = mul3(f, -(s + 1) * R);
    else if (m === "In Front") o = add3(mul3(f, R), mul3(rt, w));
    else if (m === "Side") o = mul3(rt, (s + 1) * R);
    else if (m === "Wall") o = mul3(rt, w);
    else if (m === "Tower") o = [0, (s + 1) * 1.7, 0];
    else if (m === "On Me") o = [0, 0, 0];
    else {
        var a = s / n * Math.PI * 2, rr = R, y = 0;
        if (m === "Orbit") a += t * p.botSpin * Math.PI / 180;
        if (m === "Swarm") { a += Math.sin(t * 1.1 + s * 1.7) * 0.6; rr = R * (0.7 + 0.3 * Math.sin(t * 1.4 + s * 2.3)); y = 0.3 * Math.sin(t * 2 + s); }
        o = [Math.cos(a) * rr, y, Math.sin(a) * rr];
    }
    var face = p.botFace && (m === "Orbit" || m === "Ring" || m === "Swarm" || m === "In Front");
    return { o: o, body: opt(function () { return pos3(myNetRig()); }, null) || rigBody(G.offRig), yaw: face ? Math.round((Math.atan2(-o[0], -o[2]) * 180 / Math.PI + 360) % 360) : null };
}
// a rig view's data: the one world-space Vector3 near your body is the rig position (hands / head are local).
// set a new boxed Vector3 (the original box is shared with PUN's own delta state), and the int right after it is the
// body yaw on 2021-2023 rigs
function botMoveView(va, off) {
    var hs = Il2Cpp.Object.headerSize, best = -1, bd = 3;
    if (off.idx !== undefined) {   // replay: the position item is known, just shift it
        if (off.idx <= 0 || off.idx >= va.length) return;
        var e0 = va.get(off.idx); if (!alive(e0) || e0.class.name !== "Vector3") return;
        var q0 = e0.handle.add(hs);
        va.set(off.idx, boxIt({ v3: add3([q0.readFloat(), q0.add(4).readFloat(), q0.add(8).readFloat()], off.o) }));
        return;
    }
    for (var i = 1; i < va.length; i++) {
        var e = va.get(i);
        if (!alive(e) || e.class.name !== "Vector3") continue;
        var q = e.handle.add(hs), d = len3(sub3([q.readFloat(), q.add(4).readFloat(), q.add(8).readFloat()], off.body));
        if (d < bd) { bd = d; best = i; }
    }
    if (best < 0) return;
    var q2 = va.get(best).handle.add(hs);
    va.set(best, boxIt({ v3: add3([q2.readFloat(), q2.add(4).readFloat(), q2.add(8).readFloat()], off.o) }));
    if (off.yaw !== null && best + 1 < va.length) {
        var n = va.get(best + 1);
        if (alive(n) && n.class.name === "Int32") va.set(best + 1, boxPrim("System.Int32", off.yaw));
    }
}
// your rig's PhotonViews (prefab order) -> the bot's ids: same slot, the bot's actor block
function botMine() {
    var rig = myNetRig(); if (!rig) throw new Error("no networked rig of yours to copy");
    if (!C.PView) throw new Error("no PhotonView class");
    var go = rig.method("get_gameObject").invoke(), gcic = null;
    C.GameObject.methods.forEach(function (m) { if (!gcic && m.name === "GetComponentsInChildren" && m.parameterCount === 2 && m.parameters[0].type.name === "System.Type") gcic = m; });
    var views = gcic.bind(go).invoke(C.PView.type.object, true), ids = [];
    for (var i = 0; i < views.length; i++) ids.push(Number(new Il2Cpp.Object(views.get(i).handle).method("get_ViewID").invoke()));
    if (!ids.length) throw new Error("your rig has no PhotonView");
    BOT.mine = ids; BOT.mineSet = {}; ids.forEach(function (id) { BOT.mineSet[id] = 1; });
    return ids;
}
function botSpawn(b) {
    var mine = botMine(), ids = mine.map(function (id) { return b.actor * 1000 + (id % 1000); });
    b.map = {}; b.ids = ids; mine.forEach(function (id, j) { b.map[id] = ids[j]; });
    var ht = botHT([[0, Il2Cpp.string(rigPrefabName())], [1, boxIt({ v3: rigBody(G.offRig) })],
        [4, Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), ids)], [6, boxPrim("System.Int32", botTime(b))], [7, boxPrim("System.Int32", ids[0])]]);
    botRaise(b, 202, ht, true, 4);   // 4 = AddToRoomCache: late joiners see it, dropped when the bot leaves
    log("bot " + (b.i + 1) + ": spawned " + rigPrefabName() + " views " + ids.join(","));
}
// same as pcbots Bot.OnEvent: a 204 (key 0 = view id) or 207 (key 0 = actor, -1 = DestroyAll) aimed at a bot marks its rig gone; runs inside the event listener, raw reads only
function botDestroyEv(h, code) {
    if (EVE.off < 0) EVE.off = findM(C.PN, "OnEvent", 1).parameters[0].type.class.field("customData").offset;
    var v = htKey0Int(h.add(EVE.off).readPointer()); if (v === null) return;
    BOT.list.forEach(function (b) { if (b.ids && (code === 207 ? v === b.actor || v === -1 : b.ids.indexOf(v) >= 0)) b.rigGone = true; });
}
// respawn when a destroy for it came in, or its first view is gone from our scene (3 s grace for the spawn to arrive)
function botRespawnStep(b, now) {
    if (!b.ids || now - (b.spawnAt || 0) < 3000) return;
    var gone = b.rigGone;
    if (!gone) {
        var m = BOT.gpv === undefined ? (BOT.gpv = findM(C.PN, "GetPhotonView", 1)) : BOT.gpv;
        if (m) gone = !alive(opt(function () { return m.invoke(b.ids[0]); }, true));
    }
    if (!gone) return;
    b.rigGone = false; b.spawnAt = now; b.lookAt = now + 2500;   // lookAt: looks sent again on the new rig
    botRaise(b, 202, botHT([[7, boxPrim("System.Int32", b.ids[0])]]), true, 6);   // 6 = RemoveFromRoomCache, like pcbots SpawnRig
    botSpawn(b);
    b.respawns = (b.respawns || 0) + 1;
    notify(botName(b) + "'s rig was deleted: respawned", 2, "info", "Bot");
}
// PUN 2.4x sends List<object> (batch and each view's data) and clears / reuses those lists after the send, so the
// hook copies their items right away; older PUN sends object[]. null for anything else
function botItems(o) {
    if (!alive(o)) return null;
    var cn = o.class.name, out = [];
    if (cn.indexOf("List`1") === 0) {
        var items = o.field("_items").value, n = Number(o.field("_size").value);
        for (var i = 0; i < n; i++) { var e = items.get(i); out.push(alive(e) ? e : null); }
        return out;
    }
    if (cn === "Object[]") {
        var a = new Il2Cpp.Array(o.handle);
        for (var j = 0; j < a.length; j++) { var e2 = a.get(j); out.push(alive(e2) ? e2 : null); }
        return out;
    }
    return null;
}
function botArr(items) { var a = Il2Cpp.array(C.Obj, items.length); items.forEach(function (e, i) { if (e) a.set(i, e); }); return a; }
// copy your rig's views out of each serialize batch PUN sends: [time, prefix, view0[], view1[], ...]. the copy keeps
// your view ids; each bot remaps its own when it sends
function botHook() {
    if (BOT.hooked) return;
    var m = findM(tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]), "OpRaiseEvent", 4);
    if (!m) throw new Error("no LoadBalancingClient.OpRaiseEvent");
    BOT.mainH = mainCli().handle;
    var hs = Il2Cpp.Object.headerSize;
    Interceptor.attach(m.virtualAddress, function (args) {
        try {
            if (!args[0].equals(BOT.mainH)) return;
            var wantRec = REC.on && p.recMe;
            if (!BOT.list.length && !wantRec) return;
            var code = args[1].toUInt32() & 0xff;
            if (code !== 201 && code !== 206) return;
            var wantBots = BOT.list.length && botsReady().length;
            if (!wantBots && !wantRec) return;
            var src = botItems(new Il2Cpp.Object(args[2])), keep = [];
            if (!src) return;
            for (var i = 2; i < src.length; i++) {
                var va = alive(src[i]) ? botItems(src[i]) : null; if (!va || !va.length) continue;
                var b0 = va[0];
                if (!alive(b0) || !BOT.mineSet[b0.handle.add(hs).readS32()]) continue;
                keep.push(botArr(va));
            }
            if (!keep.length) return;
            var out = Il2Cpp.array(C.Obj, keep.length + 2);
            if (alive(src[1])) out.set(1, src[1]);
            keep.forEach(function (cp, j) { out.set(j + 2, new Il2Cpp.Object(cp.handle)); });
            if (wantBots) BOT.q.push({ seq: ++BOT.seq, at: Date.now(), code: code, h: new Il2Cpp.Object(out.handle).ref(false) });
            if (wantRec) recPush(REC.me, code, new Il2Cpp.Object(out.handle));
        } catch (e) { if (!seenErr["bot copy"]) { seenErr["bot copy"] = String(e); log("bot: copy failed: " + e); } }
    });
    BOT.hooked = true;
}
function botStop(b, why) {
    var i = BOT.list.indexOf(b); if (i >= 0) BOT.list.splice(i, 1);
    var c = b.cli;
    b.cli = null; b.stage = "stopped"; b.map = {};
    if (c) { try { c.method("Disconnect").invoke(); } catch (e) {} }
    b.fx = null; b.raiseM = null;
    if (b.idBox) { for (var k in b.idBox) { try { b.idBox[k].r.free(); } catch (e) {} } b.idBox = null; }
    if (b.scout && TRK.b === b) { TRK.b = null; if (TRK.retryAt < Date.now() + 5000) TRK.retryAt = Date.now() + 10000; }
    try { if (b.ref) b.ref.free(); } catch (e) {}
    try { if (b.apiRef) b.apiRef.free(); } catch (e) {}
    b.ref = null; b.api = null; b.apiRef = null;
    if (why) { botSay(b, why); if (!/removed|off/.test(why)) notify(botLabel(b) + ": " + why, 4, "error", b.scout ? "Tracker" : "Bot"); }
    if (!BOT.list.length) while (BOT.q.length) { try { BOT.q.shift().h.free(); } catch (e) {} }
}
// ---- bot looks: name, colour, cosmetics, player properties, PlayFab display name
// RPCs go out as raw PUN RPC events (200) from the bot's own client on its own rig view, so the game's sender checks
// (info.Sender == rig owner) pass. colour needs the stump trick like yours: the bot's rig is parked at the colour
// stump for a moment before InitializeNoobMaterial is sent
var BOT_RNAMES = ["MONKE", "BANANA", "GORILLA", "TAGGER", "LAVA", "CANYON", "SKYJUNGLE", "CAVEMAN", "SHIBA", "PBBV", "JMANCURLY", "CLIMBER", "LEMMING", "BIGFOOT", "STUMP"];
function botHT(pairs) {
    var HT = tryClass(["ExitGames.Client.Photon.Hashtable"], [phImg()]);
    var ht = HT.new(), set = findM(HT, "set_Item", 2).bind(ht);
    pairs.forEach(function (kv) { set.invoke(boxPrim("System.Byte", kv[0]), kv[1]); });
    return ht;
}
function botRpc(b, name, args, cache, viewId) {
    if (!viewId && (!b.ids || !b.ids.length)) throw new Error("bot has no rig yet");
    var ht = botHT([[0, boxPrim("System.Int32", viewId || b.ids[0])], [2, boxPrim("System.Int32", botTime(b))], [3, Il2Cpp.string(name)],
        [4, Il2Cpp.array(C.Obj, args.map(boxIt))]]);
    botRaise(b, 200, ht, true, cache ? 4 : 0);
}
function botEach(fn, what) {
    var rd = botsReady(); if (!rd.length) throw new Error("no bots in the room yet");
    var ok = 0, last = null;
    rd.forEach(function (b) { try { fn(b); ok++; } catch (e) { last = e; } });
    if (what) notify(what + ": " + ok + "/" + rd.length + " bot(s)" + (last ? " (" + String(last).slice(0, 60) + ")" : ""), 3, last ? "warning" : "success", "Bot");
}
function botName(b) {
    var n = cleanName(p.botName) || "BOT", st = p.botNameStyle;
    if (st === "Same Name") return n;
    if (st === "Copy Mine") return cleanName(opt(function () { return pname(localP()); }, n)) || n;
    if (st === "Random") { if (!b.rname) b.rname = BOT_RNAMES[Math.floor(Math.random() * BOT_RNAMES.length)]; return b.rname; }
    return b.i ? n.slice(0, 10) + (b.i + 1) : n;
}
function botsRename() { botEach(function (b) { b.rname = ""; b.cli.method("set_NickName").invoke(Il2Cpp.string(botName(b))); }, "renamed"); }
function botsPlayFabName() {
    var K = tryClass(["PlayFab.ClientModels.UpdateUserTitleDisplayNameRequest"], [pfImg()]);
    if (!K) throw new Error("no UpdateUserTitleDisplayNameRequest in this copy");
    botEach(function (b) {
        var m = findM(b.api.class, "UpdateUserTitleDisplayName", 5); if (!m) throw new Error("no UpdateUserTitleDisplayName");
        var nm = botName(b); while (nm.length < 3) nm += "0";
        var req = K.new(); req.field("DisplayName").value = Il2Cpp.string(nm);
        try { req.field("AuthenticationContext").value = b.ctx; } catch (e) {}
        m.bind(b.api).invoke(req,
            Il2Cpp.delegate(m.parameters[1].type.class, function () { log("bot " + (b.i + 1) + ": PlayFab display name set to " + nm); }),
            Il2Cpp.delegate(m.parameters[2].type.class, function (err) { log("bot " + (b.i + 1) + ": PlayFab name failed: " + pfErrText(err).slice(0, 120)); notify(botName(b) + ": PlayFab name failed", 4, "error", "Bot"); }),
            NULL, NULL);
    }, "PlayFab name sent");
}
// your player's custom properties onto the bot (copies that kick players missing their properties, cosmetics flags...)
function botCopyProps(b) {
    var mine = localP().method("get_CustomProperties").invoke(); if (!alive(mine)) return;
    var lp = b.cli.method("get_LocalPlayer").invoke();
    findM(lp.class, "SetCustomProperties", 3).bind(lp).invoke(mine, NULL, NULL);
}
function fitOfRig(r) {
    if (!r) throw new Error("no rig");
    var items = r.field("cosmeticSet").value.field("items").value, names = [];
    for (var i = 0; i < items.length; i++) names.push(str(items.get(i).field("itemName").value) || "null");
    return names;
}
function botWear(b, names) {
    if (!C.VRRig) throw new Error("no VRRig");
    var S = Il2Cpp.corlib.class("System.String"), arr = Il2Cpp.array(S, names.map(function (n) { return Il2Cpp.string(n); }));
    if (hasM(C.VRRig, "UpdateCosmetics")) botRpc(b, "UpdateCosmetics", [arr], true);
    else if (hasM(C.VRRig, "UpdateCosmeticsWithTryon")) botRpc(b, "UpdateCosmeticsWithTryon", [arr, Il2Cpp.array(S, names.map(function () { return Il2Cpp.string("null"); }))], true);
    else throw new Error("no UpdateCosmetics RPC in this copy");
}
function botsWear(names, who) { var n = names.filter(function (x) { return x !== "null"; }).length; botEach(function (b) { botWear(b, names); }, "bots wearing " + who + " (" + n + " items, only shows what each bot account owns on copies that check)"); }
function myColor() { return rigColor(myNetRig() || G.offRig).slice(0, 3); }
// queue a colour; botColorStep walks the rig to the stump, sends, holds, and lets it go (rainbow keeps it there)
function botColor(b, rgb) { b.col = { rgb: rgb, phase: "", at: 0 }; }
function botsColor(rgb) { botEach(function (b) { botColor(b, rgb); }, "colour queued"); }
function botColorRpc(b, rgb) { botRpc(b, "InitializeNoobMaterial", rpcArgs(C.VRRig, "InitializeNoobMaterial", function (t, n) { return n < 3 ? { f: rgb[n] } : { b: false }; }), true); }
function botColorStep(b, now, s, n) {
    if (!b.col && p.botRainbow) b.col = { rgb: hsv(0), phase: "", at: 0, rainbow: true };
    var j = b.col; if (!j) return null;
    if (!C.VRRig || !hasM(C.VRRig, "InitializeNoobMaterial")) { b.col = null; return null; }
    if (!j.phase) {
        BOT.stump = BOT.stump || capsuleCenter();
        if (!BOT.stump) { botColorRpc(b, j.rgb); b.col = null; return null; }   // no stump in this copy: just send it
        j.phase = "wait"; j.at = now + 1600;
    }
    var spot = add3(BOT.stump, [Math.cos(s / n * Math.PI * 2) * 0.15, 0, Math.sin(s / n * Math.PI * 2) * 0.15]);
    if (now < j.at) return spot;
    if (p.botRainbow) j.rgb = hsv(((now / 1000) * 0.15 + s / n) % 1);
    if (j.phase === "wait" || p.botRainbow) { botColorRpc(b, j.rgb); j.phase = "hold"; j.at = now + (p.botRainbow ? 700 : 900); return spot; }
    b.col = null;
    return null;
}
// ---- bot projectiles: LaunchSlingshotProjectile on the game manager's view, sent by the bot, starting at the bot's rig
// as your own game shows it (others only accept a shot that starts near the shooter's rig)
function botRigPos(b) { var r = rigsNow().byActor[b.actor]; return r ? rigBody(r) : null; }
function botAim(b, from, s) {
    var sp = p.projSpeed, m = p.botProjAim, d;
    if (m === "Where I Aim") d = fwd(G.rightHand);
    else if (m === "At Me") d = sub3(add3(rigBody(G.offRig), [0, 0.3, 0]), from);
    else if (m === "At Players") {
        var mine = {}; BOT.list.forEach(function (x) { mine[x.actor] = 1; });
        var best = null, bd = 1e9;
        rigsNow().list.forEach(function (e) { if (mine[e.actor]) return; var q = opt(function () { return rigBody(e.rig); }, null); if (!q) return; var dd = len3(sub3(q, from)); if (dd < bd) { bd = dd; best = q; } });
        d = best ? sub3(add3(best, [0, 0.3, 0]), from) : fwd(G.rightHand);
    }
    else if (m === "Up (Fountain)") d = [(Math.random() - 0.5) * 0.4, 1, (Math.random() - 0.5) * 0.4];
    else { var a = Math.random() * Math.PI * 2; d = [Math.cos(a), 0.2 + Math.random() * 0.8, Math.sin(a)]; }
    var l = len3(d) || 1;
    return mul3(d, sp / l);
}
function botProjStep(b, now, s) {
    if (!p.botProj || b.col || now - (b.projAt || 0) < Math.max(100, p.botProjMs)) return;
    b.projAt = now;
    var at = botRigPos(b); if (!at) return;
    var from = add3(at, [0, 0.5, 0]), vel = botAim(b, from, s), l = len3(vel) || 1;
    from = add3(from, mul3(vel, 0.3 / l));
    var a = projArgs(from, vel);
    botRpc(b, "LaunchSlingshotProjectile", a.args, false, Number(mgrView().method("get_ViewID").invoke()));
    b.shots = (b.shots || 0) + 1;
}
// once after joining: your properties, your fit, your colour
function botLookStep(b, now) {
    if (!b.lookAt || now < b.lookAt) return;
    b.lookAt = 0;
    if (!p.botAutoLook) return;
    safe("bot props", function () { botCopyProps(b); });
    safe("bot fit", function () { botWear(b, fitOfRig(myNetRig())); });
    safe("bot colour", function () { botColor(b, myColor()); });
}
function botsStop(why) {
    var n = BOT.list.length; BOT.pending = 0;
    BOT.list.slice().forEach(function (b) { botStop(b, why); });
    if (n && why === "removed") notify("removed " + n + " bot(s)", 3, "info", "Bot");
}

// ==========================================================================================
// v3.8: scoreboard error fix, GorillaNot room size, player tracker, lobby replay (played by the bots)
// (the PEPSI anti-cheat neutralizer is its own plugin: gtag_anticheat.js)
// ==========================================================================================

// ---- scoreboard error fix
// PEPSI's GorillaPlayerScoreboardLine.Update (on its obfuscated parent) threw a NullReferenceException every frame for
// every line whose player or rig was missing (bots, the 11th player): ~125 exceptions a second, each written to
// logcat with a stack trace. v3.8.0 replaced Update natively and called the original from the hook: when the original
// threw, the il2cpp exception unwound into the Frida frame and aborted the game (crash on joining a lobby). now no
// hook at all: a line without a live player + rig gets its component disabled (Unity stops calling Update), and is
// enabled again once both are there
var SBF = { on: false, failed: false, skipped: 0, k: null, oP: 0, oR: 0, oC: 0, at: 0, off: {}, lines: null, ref: null, key: "", fastUntil: 0, scanAt: 0 };
function sbfField(k, name) { for (var c = k; c; c = c.parent) { try { var f = c.field(name); if (f) return f; } catch (e) {} } return null; }
function sbfSetup() {
    if (SBF.k || SBF.failed) return !!SBF.k;
    try {
        var k = tryClass(["GorillaPlayerScoreboardLine"]); if (!k) throw new Error("no GorillaPlayerScoreboardLine in this copy");
        var fp = sbfField(k, "linePlayer"), fr = sbfField(k, "playerVRRig");
        if (!fp || !fr) throw new Error("scoreboard line has no linePlayer / playerVRRig");
        SBF.oP = fp.offset; SBF.oR = fr.offset; SBF.oC = C.UObject.field("m_CachedPtr").offset; SBF.k = k; SBF.on = true;
        return true;
    } catch (e) { SBF.failed = true; SBF.err = String(e); log("scoreboard fix unavailable: " + e); return false; }
}
function sbfLineOk(o) {
    var h = o.handle, pl = h.add(SBF.oP).readPointer(), r = h.add(SBF.oR).readPointer();
    return !pl.isNull() && !r.isNull() && !r.add(SBF.oC).readPointer().isNull();
}
function sbfStep() {
    var now = Date.now();
    if (!p.sbFix) { if (SBF.ref || Object.keys(SBF.off).length) sbfRestore(); return; }
    if (now - SBF.at < 250 || !sbfSetup()) return;
    SBF.at = now;
    // the search goes through every object in the scene (6 ms): 4x a second only for 2 s after someone joins or leaves
    // or the room changes, that's when lines are made
    var who = trans.key + "/" + info.players.length;
    if (who !== SBF.key) { SBF.key = who; SBF.fastUntil = now + 2000; }
    if (now < SBF.fastUntil || now - SBF.scanAt >= 3000) {
        sbfForget(); SBF.scanAt = now;
        SBF.lines = opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(SBF.k.type.object); }, null);
        if (SBF.lines) SBF.ref = new Il2Cpp.Object(SBF.lines.handle).ref(false);
    }
    var objs = SBF.lines;
    for (var i = 0; objs && i < objs.length; i++) {
        var o = new Il2Cpp.Object(objs.get(i).handle), key = o.handle.toString();
        if (!alive(o)) continue;
        var ok = sbfLineOk(o), off = !!SBF.off[key];
        if (!ok && !off) { if (opt(function () { return !!o.method("get_enabled").invoke(); }, false)) { o.method("set_enabled").invoke(false); SBF.off[key] = o.ref(false); SBF.skipped++; } }
        else if (ok && off) { o.method("set_enabled").invoke(true); try { SBF.off[key].free(); } catch (e) {} delete SBF.off[key]; }
    }
}
// FindObjectsOfType skips disabled components, so the disabled lines are remembered (GC handles) to turn back on
function sbfForget() { if (SBF.ref) { try { SBF.ref.free(); } catch (e) {} } SBF.ref = SBF.lines = null; SBF.scanAt = 0; }
function sbfRestore() { sbfForget(); for (var k in SBF.off) { try { var o = SBF.off[k].target; if (alive(o)) o.method("set_enabled").invoke(true); SBF.off[k].free(); } catch (e) {} } SBF.off = {}; }
function sbfOff() { sbfRestore(); }
// Debug.unityLogger.logEnabled: the game's own log spam (logcat writes with stack traces) costs real frame time
var QL = { applied: null };
function quietLogsStep() {
    if (QL.applied === p.quietLogs) return;
    var lg = core().class("UnityEngine.Debug").method("get_unityLogger", 0).invoke();
    lg.method("set_logEnabled").invoke(!p.quietLogs);
    if (QL.applied !== null || p.quietLogs) log("game logs " + (p.quietLogs ? "muted" : "back on"));
    QL.applied = p.quietLogs;
}

// ---- GorillaNot room size
// every copy ships Gorilla Tag's GorillaNot (PEPSI renames it to a parent "lp" but keeps the field names): its
// CheckReports coroutine treats a room with more than roomSize players as invalid (ShouldDisconnectFromRoom /
// CloseInvalidRoom) and leaves it. that was the kick once the bots took the room past 11. raising the room's max
// players now raises your own GorillaNot.roomSize to match. other players' clients still run their own copy
var GN = { at: 0, cls: undefined, told: 0 };
function gnSync(force) {
    if (!p.gnSync) return;
    var r = room(); if (!r) return;
    var active = BOT.list.some(function (b) { return !b.scout; });
    if (active) holdRoomSize(255);
    else {
        var max = Number(r.method("get_MaxPlayers").invoke()), want = max <= 0 ? 255 : Math.min(255, Math.max(max, Number(r.method("get_PlayerCount").invoke())));
        holdRoomSize(want);
    }
    roomTrace(r);
    if (active && p.botRaise) roomRescue(r, BOT.list.some(function (b) { return (b.stage === "join" || b.stage === "connect" || b.stage === "token") && !b.scout; }));
}
// Gorilla Tag's GorillaNot (and in some copies GorillaGameManager) checks the room every few seconds: more players
// than roomSize (10) -> it closes the room (IsOpen/IsVisible false, joins fail "Game closed") and quits a few seconds
// later. while bots are around, hold every roomSize at 255, checked 4x a second (a 1 s poll lost the race), and if
// the room still got closed, cancel the pending quit and reopen it (master)
function roomGuards(now) {
    if (GN.list && now - GN.listAt < 3000) return GN.list;
    GN.listAt = now; GN.list = [];
    if (GN.cls === undefined) GN.cls = tryClass(["GorillaNot"]) || null;
    if (GN.ggm === undefined) GN.ggm = tryClass(["GorillaGameManager"]) || null;
    var gn = GN.cls ? staticInstance(GN.cls) : null;
    if (alive(gn)) GN.list.push(gn);
    if (GN.ggm && opt(function () { return GN.ggm.field("roomSize"); }, null)) {
        var arr = opt(function () { return core().class("UnityEngine.Object").method("FindObjectsOfType", 1).invoke(GN.ggm.type.object); }, null);
        if (alive(arr)) for (var i = 0; i < arr.length; i++) { var g = arr.get(i); if (alive(g)) GN.list.push(g); }
    }
    return GN.list;
}
function guardSizes() { return roomGuards(Date.now()).map(function (o) { return o.class.name + " " + opt(function () { return Number(o.field("roomSize").value); }, "?"); }).join(", ") || "none found"; }
function holdRoomSize(want) {
    var list = roomGuards(Date.now());
    for (var i = 0; i < list.length; i++) {
        var o = list[i], cur;
        try { cur = Number(o.field("roomSize").value); } catch (e) { GN.listAt = 0; continue; }
        if (cur < want) { o.field("roomSize").value = want; log(o.class.name + ": roomSize " + cur + " -> " + want + " (it closes and leaves rooms with more players than that)"); }
    }
}
function roomRescue(r, waiting) {
    if (!opt(function () { return !r.method("get_IsOpen").invoke(); }, false)) { GN.rescued = false; return; }
    if (!waiting && GN.rescued) return;
    if (!isMaster()) { if (Date.now() - (GN.closedLog || 0) > 15000) { GN.closedLog = Date.now(); log("the room got closed and you're not master: bots can't join until the master reopens it"); } return; }
    // the quit after closing is a GorillaNot coroutine: stop it so you aren't kicked
    if (GN.cls) { var gn = staticInstance(GN.cls); if (alive(gn)) opt(function () { gn.method("StopAllCoroutines").invoke(); return 1; }, null); }
    findM(r.class, "set_IsOpen", 1).bind(r).invoke(true);
    opt(function () { findM(r.class, "set_IsVisible", 1).bind(r).invoke(true); return 1; }, null);
    if (!GN.rescued) log("the room got closed (" + guardSizes() + "): cancelled the quit and reopened it");
    GN.rescued = true;
}
// one log line whenever the room's state changes, so a kick shows what led to it
function roomTrace(r) {
    var s = opt(function () { return str(r.method("get_Name").invoke()) + " " + Number(r.method("get_PlayerCount").invoke()) + "/" + Number(r.method("get_MaxPlayers").invoke()) + (r.method("get_IsOpen").invoke() ? " open" : " CLOSED") + (isMaster() ? ", you're master" : ", not master"); }, "");
    if (s && s !== GN.trace) { GN.trace = s; log("room " + s + " (" + guardSizes() + ")"); }
}
function gnStep(now) { if (now - GN.at < 250) return; GN.at = now; gnSync(false); }

// ---- report log
// GorillaNot.SendReport(reason, id, nick) is what a client calls when its own checks flag someone. this only listens:
// the call runs unchanged. reports other players' clients send about you never reach this game, but the same checks run
// here, so a line with your own id is what everyone else's GorillaNot sees you doing
var REP = { tried: false, list: [], err: "", told: {} };
function repHook() {
    if (REP.tried) return;
    REP.tried = true;
    var K = tryClass(["GorillaNot"]), m = K ? findM(K, "SendReport", 3) : null;
    if (!m) { REP.err = "no GorillaNot.SendReport in this copy"; return; }
    var o = m.isStatic ? 0 : 1;
    Interceptor.attach(m.virtualAddress, function (args) {
        try {
            var s = function (a) { return a.isNull() ? "" : str(new Il2Cpp.String(a)); };
            var e = { at: new Date(), reason: s(args[o]), id: s(args[o + 1]), nick: s(args[o + 2]) };
            e.me = !!e.id && e.id === opt(function () { return str(localP().method("get_UserId").invoke()); }, "");
            REP.list.unshift(e); if (REP.list.length > 30) REP.list.pop();
            log("report: " + e.reason + " -> " + (e.nick || "?") + " (" + (e.id || "no id") + ")" + (e.me ? "  [YOU]" : ""));
            if (e.me && Date.now() - (REP.told[e.reason] || 0) > 10000) { REP.told[e.reason] = Date.now(); notify("GorillaNot flagged you: " + e.reason, 5, "warning", "Report Log"); }
        } catch (err) { log("report log: " + err); }
    });
    log("report log: listening on " + K.name + ".SendReport");
}

// ------------------------------------------------------------------------------------------
// Server Info dump: everything this copy exposes about its back end
// ------------------------------------------------------------------------------------------
// Photon app ids / region / connected server, PlayFab title id, engine, GorillaNot presence + room size, the auth
// method (mechanism only), and an optional scan for webhook / mothership urls in static strings.
// Only the server identity anyone on this copy would read: no user id, PlayFab account id, session ticket, entity
// token or auth token - those are your own session and left out on purpose, so the dump is safe to share. Each value
// is read through opt() so a copy that lacks it just shows "(none)". Logged to console and shown as copy rows.
// a row is [label, value, note?]. copy rows copy the raw value; the note only shows in the dump (e.g. the url's source
// class, or an endpoint confirmation). repeated labels (several Auth URLs) print the label once, then blank-aligned
var srv = { rows: [], at: 0, urls: 0 };
function srvAppSettings() { return opt(function () { return pn("get_PhotonServerSettings").field("AppSettings").value; }, null); }
function dumpServerInfo() {
    var rows = [];
    function add(label, val, note, kind) { val = (val === undefined || val === null) ? "" : String(val); rows.push([label, val, note || "", kind || ""]); }
    function sec(name) { rows.push([name, "", "", "sec"]); }
    function g(fn) { return opt(fn, ""); }

    // scan first: used to confirm the PlayFab endpoint and to list every auth / webhook url at the bottom
    var urls = p.srvScanUrls ? srvScanUrls() : [];
    var PROTO = { 0: "UDP", 1: "TCP", 3: "RHTTP", 4: "WebSocket", 5: "WebSocket Secure" };
    var App = opt(function () { return core().class("UnityEngine.Application"); }, null);
    function appGet(m) { return App ? g(function () { return str(App.method(m, 0).invoke()); }) : ""; }

    // ---- PlayFab
    var pfSet = tryClass(["PlayFab.PlayFabSettings"], [pfImg()]);
    sec("PLAYFAB");
    var title = !pfSet ? "" : (g(function () { return str(pfSet.field("staticSettings").value.field("TitleId").value); })
        || g(function () { return str(pfSet.field("TitleId").value); })
        || g(function () { return str(pfSet.method("get_TitleId", 0).invoke()); }));
    var pfUrl = urls.filter(function (u) { return /playfabapi\.com/i.test(u[1]); })[0];
    var apiHost = g(function () { return str(pfSet.field("ProductionEnvironmentUrl").value); }) || g(function () { return str(pfSet.field("staticSettings").value.field("ProductionEnvironmentUrl").value); });
    if (pfSet || title) {
        add("Title ID", title, title ? "endpoint " + (pfUrl ? pfUrl[1].replace(/^https?:\/\//, "").split("/")[0] + " (confirmed)" : (title + (apiHost || ".playfabapi.com"))) : "(PlayFab present, title id not set yet)");
        if (apiHost) add("API Host", apiHost);
        var vert = g(function () { return str(pfSet.field("VerticalName").value); }); if (vert) add("Vertical", vert);
        var sdk = g(function () { return str(pfSet.field("SdkVersionString").value); }) || g(function () { return str(pfSet.field("SdkVersion").value); }) || g(function () { return str(pfSet.method("get_SdkVersion", 0).invoke()); }); if (sdk) add("SDK Version", sdk);
    } else add("PlayFab", "not in this copy");

    // ---- Photon
    sec("PHOTON");
    var as = srvAppSettings(), AMAP = { AppIdRealtime: "AppId Photon", AppIdVoice: "AppId Voice", AppIdChat: "AppId Chat", AppVersion: "App Version", FixedRegion: "Fixed Region", Server: "Server (cfg)", Port: "Port", ProxyServer: "Proxy Server" };
    if (as) Object.keys(AMAP).forEach(function (n) {
        var v = opt(function () { return as.field(n).value; }, null);
        if (v !== null && v !== undefined && String(v) !== "" && String(v) !== "0") add(AMAP[n], str(v) || String(v));
    }); else add("AppSettings", "no PhotonServerSettings in this copy");
    if (as) { var pr = opt(function () { return Number(as.field("Protocol").value); }, null); if (pr !== null) add("Protocol", PROTO[pr] || pr); }
    if (as) { var am = opt(function () { return Number(as.field("AuthMode").value); }, null); if (am !== null) add("Auth Mode", am === 0 ? "AuthOnce" : am === 1 ? "AuthOnceWss" : am); }
    add("AppId (live)", g(function () { return str(mainCli().method("get_AppId").invoke()); }));
    add("Region (live)", g(function () { return str(pn("get_CloudRegion")); }), "connected region");
    add("Photon Server (live)", g(function () { return str(mainCli().method("get_CurrentServerAddress").invoke()); }));
    var ns = g(function () { return str(mainCli().method("get_NameServerHost", 0).invoke()); }); if (ns) add("Name Server", ns);
    var pun = g(function () { return str(C.PN.field("PunVersion").value); }) || g(function () { return str(scall(C.PN, "get_PunVersion", [])); }); if (pun) add("PUN Version", pun);
    var sr = opt(function () { return Number(pn("get_SendRate")); }, null), ser = opt(function () { return Number(pn("get_SerializationRate")); }, null);
    if (sr !== null) add("Send Rate", sr + (ser !== null ? " / " + ser : "") + " Hz", "send / serialize per second");

    // ---- Game build (identity of the apk, same for everyone on this version)
    sec("GAME");
    var gv = g(function () { return str(C.Computer.field("version").value); }) || appGet("get_version"); if (gv) add("Game Version", gv);
    var pkg = appGet("get_identifier"); if (pkg) add("Package", pkg);
    var guid = appGet("get_buildGUID"); if (guid) add("Build GUID", guid);
    add("Engine", g(function () { return "Unity " + String(Il2Cpp.unityVersion); }));
    var plat = g(function () { return String(App.method("get_platform", 0).invoke()); }); if (plat) add("Platform", plat);

    // ---- GorillaNot (anti-cheat): in every real GT copy
    sec("GORILLANOT");
    var GNc = tryClass(["GorillaNot"]);
    if (GNc) {
        add("GorillaNot", "present", "class " + GNc.name);
        add("Room Size", guardSizes());
        add("SendReport", findM(GNc, "SendReport", 3) ? "yes" : "no", "report log can hook it");
        var av = opt(function () { return mainCli().method("get_AuthValues").invoke(); }, null);
        if (alive(av)) add("Auth Method", g(function () { return String(av.method("get_AuthType").invoke()); }), "0 = custom, 1 = custom id");
    } else add("GorillaNot", "not in this copy");

    // ---- every webhook / endpoint url: the static-field scan + any url field on GorillaNot's live instance.
    // discord webhooks are split out under their own label, everything else goes under Auth URLs
    sec("WEBHOOKS / URLS");
    var gn = GNc ? staticInstance(GNc) : null, gnUrls = [];
    if (alive(gn)) GNc.fields.forEach(function (fd) {
        if (fd.isStatic || fd.type.name !== "System.String") return;
        var v = opt(function () { return str(gn.field(fd.name).value); }, ""), c = srvClassify(v);
        if (c) gnUrls.push([GNc.name + "." + fd.name, c[0], c[1]]);
    });
    var all = gnUrls.concat(urls), useen = {};
    srv.urls = 0;
    all.filter(function (r) { return r[2] === "discord"; }).forEach(function (r) { if (useen[r[1]]) return; useen[r[1]] = 1; srv.urls++; add("Discord Webhook", r[1], "src: " + r[0], "discord"); });
    all.filter(function (r) { return r[2] !== "discord"; }).forEach(function (r) { if (useen[r[1]]) return; useen[r[1]] = 1; srv.urls++; add("Auth URLs", r[1], "src: " + r[0], "url"); });
    if (p.srvScanUrls && !srv.urls) add("Auth URLs", "none found", "no http(s) / discord webhook in static strings (runtime-built, encoded or split urls won't show; obfuscated copy hides field names)");

    srv.rows = rows; srv.at = Date.now();
    var text = srvFormat(rows, p.srvFmt);
    console.log("[server info] " + rows.length + " values" + (p.srvScanUrls ? ", " + srv.urls + " url(s)" : "") + "\n" + srvFormat(rows, "Plain"));
    var copied = ui.setClipboard && ui.setClipboard(text);
    notify("server info: " + rows.length + " values" + (copied ? " copied (" + p.srvFmt + ")" : " dumped to console (clipboard blocked)") + ", copy rows below", 5, copied ? "success" : "warning", "Server Info");
}
// reads static storage directly (fieldGetStaticValue), so it never runs a class's static constructor and can't crash
// the game: it only misses a value whose class hasn't initialised yet. budget-capped so a huge obfuscated copy can't
// hang. returns [source, url, kind] where kind is "discord" (a discord webhook) or "url". scans static string and
// static string[] fields (webhooks are often held in a list). NOTE: a webhook assembled at runtime, base64-encoded or
// split across fields (id and token apart) won't show as one url - this only finds it when the literal is in the code
var DISCORD_RE = /(?:https?:\/\/)?(?:\w+\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/\d+\/[\w-]+/i;
var URL_RE = /https?:\/\/[^\s"'<>\\]+/;
function srvClassify(v) {
    if (!v || v.length > 2000) return null;
    var d = v.match(DISCORD_RE); if (d) return [d[0].indexOf("http") === 0 ? d[0] : "https://" + d[0], "discord"];
    var u = v.match(URL_RE); if (u) return [u[0], "url"];
    return null;
}
function srvScanUrls() {
    var out = [], seen = {}, img0 = cs(), budget = 160000;
    var classes = opt(function () { return img0 && img0.classes; }, null);
    if (!classes) return out;
    function take(src, v) { var c = srvClassify(v); if (c && !seen[c[0]]) { seen[c[0]] = 1; out.push([src, c[0], c[1]]); } }
    for (var i = 0; i < classes.length && budget > 0 && out.length < 60; i++) {
        var fs = opt(function () { return classes[i].fields; }, null);
        if (!fs) continue;
        for (var j = 0; j < fs.length && budget > 0; j++) {
            var fd = fs[j], tn = fd.type.name;
            if (!fd.isStatic) continue;
            if (tn === "System.String") { budget--; take(classes[i].name + "." + fd.name, opt(function () { return str(fd.value); }, "")); }
            else if (tn === "System.String[]") {
                budget--;
                var arr = opt(function () { return fd.value; }, null);
                for (var a = 0; alive(arr) && a < arr.length && a < 64; a++) take(classes[i].name + "." + fd.name + "[" + a + "]", opt(function () { return str(arr.get(a)); }, ""));
            }
        }
    }
    return out;
}
// aligned label : value columns. Discord = ```ansi block, coloured (paste into Discord). Plain = text. Markdown = ### + bullets.
// a note is dim after the value; a row whose label repeats the one above prints a blank label so values stack under it
function srvPad(s, w) { s = String(s); while (s.length < w) s += " "; return s; }
function srvIsSec(r) { return r[3] === "sec"; }
function srvFormat(rows, fmt) {
    var w = 0; rows.forEach(function (r) { if (!srvIsSec(r) && r[0].length > w) w = r[0].length; });
    function lbl(r, i) { return (i > 0 && !srvIsSec(rows[i - 1]) && rows[i - 1][0] === r[0]) ? "" : r[0]; }
    if (fmt === "Markdown") return "### GT Copy Server Info\n" + rows.map(function (r, i) {
        if (srvIsSec(r)) return "\n**" + r[0] + "**";
        var mark = r[3] === "discord" ? " (discord webhook)" : r[3] === "url" ? " (link)" : "";
        var v = (r[1] ? "`" + r[1] + "`" : "(none)") + mark + (r[2] ? "  " + r[2] : "");
        return lbl(r, i) ? "- **" + r[0] + "**: " + v : "  - " + v;
    }).join("\n");
    if (fmt === "Plain") return rows.map(function (r, i) {
        if (srvIsSec(r)) return "\n== " + r[0] + " ==";
        var mark = r[3] === "discord" ? " <<< WEBHOOK" : r[3] === "url" ? " <<<" : "";
        return srvPad(lbl(r, i), w) + " : " + (r[1] || "(none)") + mark + (r[2] ? "   " + r[2] : "");
    }).join("\n");
    var E = "\u001b";
    // found urls get a background: discord webhooks bold white on red (41), other urls bold black on orange (43)
    var body = rows.map(function (r, i) {
        if (srvIsSec(r)) return "\n" + E + "[1;4;33m" + r[0] + E + "[0m";
        var hl = r[3] === "discord" || r[3] === "url";
        var vcol = r[3] === "discord" ? "[1;37;41m" : r[3] === "url" ? "[1;30;43m" : "[0;37m";
        var v = r[1] || "(none)"; var pv = hl ? " " + v + " " : v;
        return E + "[1;36m" + srvPad(lbl(r, i), w) + E + "[0m : " + E + vcol + pv + E + "[0m" + (r[2] ? E + "[1;30m   " + r[2] + E + "[0m" : "");
    }).join("\n");
    return "```ansi\n" + E + "[1;32m===== GT Copy Server Info =====" + E + "[0m\n" + body + "\n```";
}

// ---- public player info
// only in-game data: names this player used while you saw them, what they wear, and from PlayFab only the title display
// name and the account's creation date. GetAccountInfo's PrivateInfo (email) and any location/IP data are never read
var PUB = { by: {} };
function pubOf(uid) { return PUB.by[uid] || (PUB.by[uid] = { names: [], fit: null, pf: null, busy: false, msg: "" }); }
function pubSeen(uid, name) {
    if (!uid) return;
    var o = pubOf(uid);
    if (name && o.names.indexOf(name) < 0) { o.names.push(name); if (o.names.length > 8) o.names.shift(); }
}
function pubLookup(e, uid) {
    if (!uid) throw new Error(e.name + " has no user id in this room");
    var o = pubOf(uid);
    o.fit = opt(function () { return fitOfRig(rigOf(e.pl)).filter(function (n) { return n && n !== "null" && n !== "NOTHING"; }); }, null);
    var api = pfApi(), m = api ? findM(api, "GetAccountInfo", 5) : null, K = tryClass(["PlayFab.ClientModels.GetAccountInfoRequest"], [pfImg()]);
    if (!m || !K) { o.msg = "no PlayFab GetAccountInfo in this copy"; return; }
    if (o.busy) return;
    o.busy = true; o.msg = "asking PlayFab...";
    var req = K.new(); req.field("PlayFabId").value = Il2Cpp.string(uid);
    m.invoke(req,
        Il2Cpp.delegate(m.parameters[1].type.class, function (r) {
            o.busy = false;
            try {
                var ti = r.field("AccountInfo").value.field("TitleInfo").value;
                o.pf = { name: opt(function () { return str(ti.field("DisplayName").value); }, ""),
                         made: opt(function () { return str(ti.field("Created").value.box().method("ToString", 0).invoke()).split(" ")[0]; }, "") };
                o.msg = "";
            } catch (err) { o.msg = "PlayFab answer unreadable: " + err; }
        }),
        Il2Cpp.delegate(m.parameters[2].type.class, function (err) { o.busy = false; o.msg = "PlayFab: " + pfErrText(err).slice(0, 100); }),
        NULL, NULL);
}

// ---- player tracker
// a separate client (its own account: custom id + "_scout") waits on the master server and asks Photon's FindFriends
// for the user ids you list: it answers online / offline and the room each one is in (private rooms too). Auto Join
// takes you there. user ids are the ones the ID button in the player list shows. the scout is one more connection on
// the copy's Photon app
var TRK = { b: null, retryAt: 0, askAt: 0, asked: [], res: {}, hooked: false, msg: "", join: null, joinedAt: 0 };
function trkIds() { return String(p.trackIds || "").split(/[\s,;]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 50); }
function trkAdd(uid, name) {
    if (!uid || uid === "?") throw new Error("no user id for " + name + " (this room doesn't publish user ids)");
    var ids = trkIds(); if (ids.indexOf(uid) >= 0) { notify(name + " is already tracked", 3, "info", "Tracker"); return; }
    ids.push(uid); p.trackIds = ids.join(", ");
    (TRK.names || (TRK.names = {}))[uid] = name;
    TRK.askAt = 0;
    notify("tracking " + name + (p.trackOn ? "" : " (turn on Player Tracker)"), 3, "success", "Tracker");
}
function trkHook() {
    if (TRK.hooked) return;
    var LBC = tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]);
    var m = LBC && findM(LBC, "OnOperationResponse", 1); if (!m) throw new Error("no LoadBalancingClient.OnOperationResponse");
    var getItem = null;
    log("tracker: hooked " + m.class.name + "." + m.name + " @ " + m.virtualAddress);
    Interceptor.attach(m.virtualAddress, function (args) {
        try {
            if (!TRK.anyOp) { TRK.anyOp = 1; log("tracker: OnOperationResponse fires (first: " + (TRK.b && TRK.b.cli && args[0].equals(TRK.b.cli.handle) ? "scout" : "other client") + ")"); }
            if (!TRK.b || !TRK.b.cli || !args[0].equals(TRK.b.cli.handle)) return;
            var resp = new Il2Cpp.Object(args[1]);
            var opc = Number(resp.field("OperationCode").value) & 0xff;
            if (!(TRK.ops || (TRK.ops = {}))[opc]) { TRK.ops[opc] = 1; log("tracker: scout got op " + opc + " rc=" + Number(resp.field("ReturnCode").value)); }
            if (opc !== 222) return;
            var rc = Number(resp.field("ReturnCode").value);
            if (rc !== 0) { TRK.msg = "FindFriends error " + rc + ": " + str(resp.field("DebugMessage").value); log("tracker: " + TRK.msg); return; }
            var pars = resp.field("Parameters").value;
            if (!getItem) pars.class.methods.forEach(function (mm) { if (!getItem && mm.name === "get_Item" && mm.parameterCount === 1 && /Byte/.test(mm.parameters[0].type.name)) getItem = mm; });
            var on = getItem.bind(pars).invoke(1), rooms = getItem.bind(pars).invoke(2);
            var oa = alive(on) ? new Il2Cpp.Array(on.handle) : null, ra = alive(rooms) ? new Il2Cpp.Array(rooms.handle) : null, now = Date.now();
            TRK.asked.forEach(function (id, i) {
                var online = oa && i < oa.length ? !!oa.get(i) : false, rn = ra && i < ra.length ? str(ra.get(i)) : "";
                var old = TRK.res[id], nm = (TRK.names && TRK.names[id]) || id.slice(0, 10);
                if (old && online && !old.online) notify(nm + " came online" + (rn ? " in " + rn : ""), 4, "info", "Tracker");
                else if (old && rn && rn !== old.room) notify(nm + " moved to " + rn, 4, "info", "Tracker");
                TRK.res[id] = { online: online, room: rn, at: now };
                if (p.trackAuto && rn && rn !== trans.key && !TRK.join && now - TRK.joinedAt > 20000) TRK.join = { room: rn, who: nm };
            });
            if (!TRK.okLogged) { TRK.okLogged = true; log("tracker: FindFriends works, first reply: " + JSON.stringify(TRK.res)); }
            TRK.msg = "checked " + TRK.asked.length + " id(s) at " + new Date(now).toTimeString().slice(0, 8);
        } catch (e) { TRK.msg = "reading FindFriends failed: " + e; if (!TRK.readErr) { TRK.readErr = 1; log("tracker: " + TRK.msg); } }
    });
    TRK.hooked = true;
}
function trkStart() {
    var IA = tryClass(["PlayFab.PlayFabClientInstanceAPI"], [pfImg()]), Ctx = tryClass(["PlayFab.PlayFabAuthenticationContext"], [pfImg()]);
    if (!IA || !Ctx) throw new Error("this copy's PlayFab SDK has no instance API (needed for the tracker's login)");
    trkHook();
    var b = { scout: true, i: -1, cid: pfCustomId() + "_scout", cli: null, ref: null, api: null, apiRef: null, pid: "", token: "", stage: "login", at: 0, actor: -1, map: {}, last: 0, sent: 0, msg: "" };
    TRK.b = b;
    try { botLogin(b, IA, Ctx); } catch (e) { botStop(b, "start failed: " + e); throw e; }
}
function trkScoutStep(b, now) {
    var ids = trkIds();
    if (!ids.length || now - TRK.askAt < Math.max(5, p.trackSec) * 1000) return;
    TRK.askAt = now;
    var m = findM(b.cli.class, "OpFindFriends", 2); if (!m) throw new Error("no OpFindFriends in this copy");
    var S = Il2Cpp.corlib.class("System.String");
    TRK.asked = ids;
    var sent = m.bind(b.cli).invoke(Il2Cpp.array(S, ids.map(function (x) { return Il2Cpp.string(x); })), NULL);
    if (!TRK.sentLogged) { TRK.sentLogged = true; log("tracker: OpFindFriends sent=" + sent + " state=" + opt(function () { return String(b.cli.method("get_State").invoke()); }, "?")); }
}
// logs each new reason the tracker is idle once (the UI line alone left "it no work" undiagnosable)
function trkWait(why) { if (TRK.msg === why) return; TRK.msg = why; log("tracker: " + why); }
// the scout's replies have to be dispatched outside the menu's frame hook: Frida doesn't fire other hooks for calls
// made inside one, so OnOperationResponse never saw a FindFriends reply. A script-thread timer does the scout's
// send + dispatch once it is connected (Photon allows sending from another thread; the login stays on the main thread)
function trkPump(b) {
    if (TRK.iv && TRK.ivB === b) return true;
    if (TRK.iv) clearInterval(TRK.iv);
    TRK.ivB = b;
    TRK.iv = setInterval(function () {
        if (TRK.b !== b || !b.fx) { clearInterval(TRK.iv); TRK.iv = null; TRK.ivB = null; return; }
        try {
            if (!TRK.att) { Il2Cpp.domain.attach(); TRK.att = true; log("tracker: scout replies now dispatched on the script thread"); }
            var fx = b.fx;
            for (var k = 0; k < 8 && fx.send(); k++);
            for (var k2 = 0; k2 < 50 && b.fx && fx.disp(); k2++);
        } catch (e) { if (!TRK.pumpErr) { TRK.pumpErr = true; log("tracker: reply pump failed: " + e); } }
    }, 100);
    return true;
}
function trkTick(now) {
    if (!p.trackOn) { if (TRK.b) botStop(TRK.b, "off"); return; }
    if (TRK.join) {
        var j = TRK.join; TRK.join = null; TRK.joinedAt = now;
        if (j.room !== trans.key) { log("tracker: joining " + j.who + " in " + j.room); notify("joining " + j.who + " in " + j.room, 4, "info", "Tracker"); safe("tracker join", function () { joinCode(j.room); }); }
    }
    if (TRK.b) { try { botStep(TRK.b, now); } catch (e) { botStop(TRK.b, "tick: " + e); } return; }
    if (now < TRK.retryAt) return;
    if (!trkIds().length) { trkWait("no user ids to track"); return; }
    var st = netState();
    if (!/Joined|ConnectedToMaster|JoinedLobby/.test(st)) { trkWait("waiting for the game's Photon connection (" + st + ")"); return; }   // let the game's own connection come up first
    TRK.retryAt = now + 30000;
    log("tracker: starting scout for " + trkIds().length + " id(s)");
    try { trkStart(); } catch (e) { TRK.msg = String(e); log("tracker: " + e); }
}

// ---- lobby replay
// Record Lobby keeps the last Record Length seconds of every other player's movement updates (and yours with Record Me
// Too); Replay With Bots hands each recorded player to one of your bots, which replays it with its own view ids (the
// newest recording is kept until you record again). Where It Happened = the same spots; Around Me = moved so the
// first player's start is on you
var REC = { on: false, frames: [], names: {}, me: -1, posIdx: null, hooked: false, startAt: 0, bots: {} };
var RP = { on: false, frames: [], i: 0, start: 0, t0: 0, t1: 0, assign: {}, off: null, msg: "" };
function recFree() { while (REC.frames.length) { try { REC.frames.shift().h.free(); } catch (e) {} } }
function recCopy(content) {
    var src = botItems(content); if (!src || src.length < 3) return null;
    var out = Il2Cpp.array(C.Obj, src.length);
    if (alive(src[1])) out.set(1, src[1]);
    for (var i = 2; i < src.length; i++) { if (!alive(src[i])) continue; out.set(i, new Il2Cpp.Object(src[i].handle).method("Clone").invoke()); }
    return new Il2Cpp.Object(out.handle);
}
function recPush(actorNo, code, batch) {
    if (!batch || actorNo < 0) return;
    REC.frames.push({ at: Date.now(), actor: actorNo, code: code, h: batch.ref(false) });
}
function recHook() {
    if (REC.hooked) return;
    var LBC = tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]);
    var m = LBC && findM(LBC, "OnEvent", 1); if (!m) throw new Error("no LoadBalancingClient.OnEvent");
    var ED = m.parameters[0].type.class, oCode = ED.field("Code").offset;
    if (!BOT.mainH) BOT.mainH = mainCli().handle;
    Interceptor.attach(m.virtualAddress, function (args) { // plain function: see guardOn
        try {
            if (!REC.on || !args[0].equals(BOT.mainH)) return;
            var code = args[1].add(oCode).readU8();
            if (code !== 201 && code !== 206) return;
            var ev = new Il2Cpp.Object(args[1]), who = Number(ev.method("get_Sender").invoke());
            if (who <= 0 || REC.bots[who]) return;
            recPush(who, code, recCopy(ev.method("get_CustomData").invoke()));
        } catch (e) { if (!seenErr["rec copy"]) { seenErr["rec copy"] = String(e); log("replay: recording failed: " + e); } }
    });
    REC.hooked = true;
}
function recStart() {
    if (!inRoom()) throw new Error("join a room first");
    if (RP.on) replayStop("new recording");
    recHook(); botHook(); safe("rec mine", botMine);
    recFree(); REC.names = {}; REC.posIdx = null; REC.startAt = Date.now();
    REC.me = actor(localP());
    REC.on = true;
    notify("recording the lobby (last " + p.recLen + " s are kept)", 3, "info", "Replay");
}
function recStop(why) { if (!REC.on) return; REC.on = false; log("replay: recording stopped (" + why + "), " + REC.frames.length + " updates kept"); }
function recTick(now) {
    if (p.recOn && !REC.on && !RP.on && !REC.wantedOff) { if (inRoom()) safe("rec start", recStart); }
    if (!p.recOn) { REC.wantedOff = false; if (REC.on) recStop("turned off"); }
    if (!REC.on) return;
    if (trans.key === "none") { recStop("left the room"); p.recOn = false; return; }
    REC.bots = {}; BOT.list.forEach(function (b) { if (b.actor > 0) REC.bots[b.actor] = 1; });
    info.players.forEach(function (e) { if (!REC.bots[e.a]) REC.names[e.a] = e.name; });
    REC.names[REC.me] = opt(function () { return pname(localP()); }, "ME");
    var keep = Math.max(10, p.recLen) * 1000;
    while (REC.frames.length && now - REC.frames[0].at > keep) { try { REC.frames.shift().h.free(); } catch (e) {} }
}
// the index of the world position Vector3 in a rig view's data: the one closest to that player's rig in your scene
function recPosIdx() {
    if (REC.posIdx !== null) return REC.posIdx;
    var rigs = rigsNow().byActor, hs = Il2Cpp.Object.headerSize, votes = {};
    for (var f = 0; f < REC.frames.length && f < 400; f++) {
        var fr = REC.frames[f], r = fr.actor === REC.me ? myNetRig() : rigs[fr.actor]; if (!r) continue;
        var body = opt(function () { return rigBody(r); }, null); if (!body) continue;
        var sa = new Il2Cpp.Array(fr.h.target.handle);
        for (var j = 2; j < sa.length; j++) {
            var v = sa.get(j); if (!alive(v)) continue;
            var va = new Il2Cpp.Array(v.handle), best = -1, bd = 4;
            for (var i = 1; i < va.length; i++) {
                var e = va.get(i); if (!alive(e) || e.class.name !== "Vector3") continue;
                var q = e.handle.add(hs), d = len3(sub3([q.readFloat(), q.add(4).readFloat(), q.add(8).readFloat()], body));
                if (d < bd) { bd = d; best = i; }
            }
            if (best > 0) votes[best] = (votes[best] || 0) + 1;
        }
    }
    var top = -1, n = 0; for (var k in votes) if (votes[k] > n) { n = votes[k]; top = Number(k); }
    REC.posIdx = top > 0 ? top : -1;
    log("replay: position is item " + REC.posIdx + " of the rig data (" + n + " votes)");
    return REC.posIdx;
}
function recFirstPos(actorNo, idx) {
    var hs = Il2Cpp.Object.headerSize;
    for (var f = 0; f < REC.frames.length; f++) {
        if (REC.frames[f].actor !== actorNo) continue;
        var sa = new Il2Cpp.Array(REC.frames[f].h.target.handle);
        for (var j = 2; j < sa.length; j++) {
            var v = sa.get(j); if (!alive(v)) continue;
            var va = new Il2Cpp.Array(v.handle); if (idx >= va.length) continue;
            var e = va.get(idx); if (!alive(e) || e.class.name !== "Vector3") continue;
            var q = e.handle.add(hs); return [q.readFloat(), q.add(4).readFloat(), q.add(8).readFloat()];
        }
    }
    return null;
}
function replayStart() {
    if (!REC.frames.length) throw new Error("nothing recorded: turn on Record Lobby first");
    var rd = botsReady(); if (!rd.length) throw new Error("spawn bots first: each one replays a recorded player");
    if (REC.on) { recStop("replaying"); REC.wantedOff = true; p.recOn = false; }
    var count = {}; REC.frames.forEach(function (f) { count[f.actor] = (count[f.actor] || 0) + 1; });
    var actors = Object.keys(count).map(Number).sort(function (a, b) { return count[b] - count[a]; }).slice(0, rd.length);
    RP.assign = {};
    actors.forEach(function (a, i) {
        var b = rd[i], byK = {};
        b.ids.forEach(function (id) { byK[id % 1000] = id; });
        b.rp = { actor: a, byK: byK };
        RP.assign[a] = b;
        if (p.rpNames && REC.names[a]) safe("rp name", function () { b.cli.method("set_NickName").invoke(Il2Cpp.string(REC.names[a])); });
    });
    RP.off = null;
    if (p.rpPlace === "Around Me") {
        var idx = recPosIdx(), from = idx > 0 ? recFirstPos(actors[0], idx) : null;
        if (from) RP.off = { idx: idx, o: sub3(rigBody(G.offRig), from) };
        else notify("couldn't find the position in the recording: replaying where it happened", 4, "warning", "Replay");
    }
    RP.frames = REC.frames.slice(); RP.i = 0; RP.t0 = RP.frames[0].at; RP.t1 = RP.frames[RP.frames.length - 1].at; RP.start = Date.now();
    RP.on = true;
    RP.msg = actors.length + " player(s), " + ((RP.t1 - RP.t0) / 1000).toFixed(0) + " s";
    notify("replaying " + RP.msg + " with " + actors.length + " bot(s)" + (actors.length < Object.keys(count).length ? " (spawn more bots for the other " + (Object.keys(count).length - actors.length) + ")" : ""), 4, "success", "Replay");
}
function replayStep(now) {
    var el = now - RP.start, sent = 0;
    while (RP.i < RP.frames.length && RP.frames[RP.i].at - RP.t0 <= el && sent < 60) {
        var f = RP.frames[RP.i++], b = RP.assign[f.actor];
        if (!b || !b.cli || !b.rp) continue;
        var rp = b.rp;
        try { botSendAs(b, f, RP.off, function (sid) { return Math.floor(sid / 1000) === rp.actor ? rp.byK[sid % 1000] : undefined; }); b.sent++; sent++; }
        catch (e) { if (!seenErr["replay send"]) { seenErr["replay send"] = String(e); log("replay: send failed: " + e); } }
    }
    if (RP.i >= RP.frames.length) {
        if (p.rpLoop) { RP.i = 0; RP.start = now + 500; }
        else replayStop("finished");
    }
}
function replayStop(why) {
    if (!RP.on) return;
    RP.on = false;
    BOT.list.forEach(function (b) { if (b.rp) { b.rp = null; if (p.rpNames && b.cli) safe("rp name back", function () { b.rname = ""; b.cli.method("set_NickName").invoke(Il2Cpp.string(botName(b))); }); } });
    RP.assign = {};
    notify("replay " + why + ": bots back in formation", 3, "info", "Replay");
}

// ------------------------------------------------------------------------------------------
// size changer, void save, surface boost, Lucy, computer screen + scoreboard
// ------------------------------------------------------------------------------------------
function findAll(k) { return k ? opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(k.type.object); }, null) : null; }
function eqObj(a, b) { return alive(a) && alive(b) && a.handle.equals(b.handle); }
function freeRefs(list, fn) { list.forEach(function (h) { try { var o = h.target; if (alive(o)) fn(o); h.free(); } catch (e) {} }); }

// ---- bugs / bat / beach ball / balloons: ThrowableBug (bat = the one named "...Bat..."), TransferrableBall or a
// "BeachBall" object, BalloonHoldable. moving one asks for its PhotonView's ownership first (takeOwnership, every 2 s
// while it isn't yours) so everyone sees it; ones that refuse only move on your screen
var HK = { at: 0, list: [], kind: "", own: {}, prevT: false, told: 0, speed: "Game", orig: {} };
function hkList(now) {
    if (HK.kind === p.hkKind && now - HK.at < 3000) return HK.list;
    HK.at = now; HK.kind = p.hkKind; HK.list = [];
    var want = function (k) { return p.hkKind === "All" || p.hkKind === k; }, seen = {};
    var add = function (comp, kind) {
        safe("holdable", function () {
            comp = new Il2Cpp.Object(comp.handle);
            var go = comp.class.name === "GameObject" ? comp : comp.method("get_gameObject").invoke(), key = go.handle.toString();
            if (seen[key]) return; seen[key] = 1;
            var v = C.PView ? opt(function () { return inParent(go, C.PView); }, null) : null;
            HK.list.push({ go: go, comp: comp, kind: kind, view: alive(v) ? v : null });
        });
    };
    var bugs = findAll(tryClass(["ThrowableBug"]));
    for (var i = 0; bugs && i < bugs.length; i++) {
        var b = new Il2Cpp.Object(bugs.get(i).handle), bat = /bat/i.test(opt(function () { return str(b.method("get_gameObject").invoke().method("get_name").invoke()); }, ""));
        if (want(bat ? "Bat" : "Bugs")) add(b, bat ? "Bat" : "Bugs");
    }
    if (want("Beach Ball")) {
        var balls = findAll(tryClass(["TransferrableBall"]));
        for (var j = 0; balls && j < balls.length; j++) add(balls.get(j), "Beach Ball");
        ["BeachBall", "Beach Ball"].forEach(function (n) { var go = opt(function () { return C.GameObject.method("Find", 1).invoke(Il2Cpp.string(n)); }, null); if (alive(go)) add(go, "Beach Ball"); });
    }
    if (want("Balloons")) {
        var bl = findAll(tryClass(["BalloonHoldable"]));
        for (var k = 0; bl && k < bl.length; k++) add(bl.get(k), "Balloons");
    }
    return HK.list;
}
function hkMove(e, at, now) {
    if (e.view && now - (HK.own[e.go.handle.toString()] || 0) > 2000 && !opt(function () { return !!e.view.method("get_IsMine").invoke(); }, true)) {
        HK.own[e.go.handle.toString()] = now;
        takeOwnership(e.view, e.go);
    }
    setPos(e.go, at);
    safe("holdable rb", function () { var rb = e.go.method("GetComponent", 1).invoke(physics().class("UnityEngine.Rigidbody").type.object); if (alive(rb)) rb.method("set_velocity").invoke([0, 0, 0]); });
}
function hkNone() { notify("no " + p.hkKind.toLowerCase() + " loaded here" + (p.hkKind === "Balloons" ? "" : " (bugs, bat, beach ball: newer copies, near where they live)"), 3, "warning", "Objects"); }
function hkBringAll() {
    var l = hkList(Date.now()).filter(function (e) { return alive(e.go); }), now = Date.now(), h = pos3(G.head);
    if (!l.length) return hkNone();
    l.forEach(function (e, i) { hkMove(e, add3(h, [Math.cos(i) * 0.8, -0.2, Math.sin(i) * 0.8]), now); });
    notify(l.length + " moved to you", 2, "info", "Objects");
}
function hkPop() {
    var l = findAll(tryClass(["BalloonHoldable"])), n = 0;
    for (var i = 0; l && i < l.length; i++) safe("pop", function () {
        var b = new Il2Cpp.Object(l.get(i).handle), m = findM(b.class, "OwnerPopBalloon") || findM(b.class, "PopBalloon");
        if (m) { m.bind(b).invoke(); n++; }
    });
    notify(n ? n + " balloons popped (yours for everyone, others only on your screen)" : "no balloons here", 3, n ? "info" : "warning", "Balloons");
}
function hkStep(now) {
    if (p.bugSpeed !== HK.speed) safe("bug speed", function () {
        var bugs = findAll(tryClass(["ThrowableBug"])), v = p.bugSpeed === "Fast" ? 9 : 2;
        for (var i = 0; bugs && i < bugs.length; i++) {
            var b = new Il2Cpp.Object(bugs.get(i).handle), key = b.handle.toString();
            if (!HK.orig[key]) HK.orig[key] = [b.field("bobingSpeed").value, b.field("maxNaturalSpeed").value, b.field("startingSpeed").value];
            var o = p.bugSpeed === "Game" ? HK.orig[key] : [v, v, v];
            b.field("bobingSpeed").value = o[0]; b.field("maxNaturalSpeed").value = o[1]; b.field("startingSpeed").value = o[2];
        }
        HK.speed = p.bugSpeed;
    });
    if (!p.hkHand && !p.hkGun && !p.hkOrbit) { HK.prevT = false; return; }
    var grip = input.grip(1), free = !playerGunOn() && !p.grabGun, l = hkList(now).filter(function (e) { return alive(e.go); });
    if (p.hkOrbit) {
        var h = pos3(G.head);
        l.forEach(function (e, i) { var a = now / 600 + i * 2 * Math.PI / l.length; hkMove(e, add3(h, [Math.cos(a) * 1.3, -0.1, Math.sin(a) * 1.3]), now); });
    }
    if (p.hkGun && grip && free) {
        var to = aimRay().to, trig = input.trigger(1) > 0.6;
        gunDraw(pos3(G.rightHand), to, trig ? 2 : l.length ? 1 : 0);
        if (trig) { if (!HK.prevT) { GUN.fired(); if (!l.length) hkNone(); } l.forEach(function (e, i) { hkMove(e, add3(to, [0, 0.25 + i * 0.05, 0]), now); }); }
        HK.prevT = trig;
    } else HK.prevT = false;
    if (p.hkHand && grip && free && !p.hkGun) {
        var hand = pos3(G.rightHand), best = null, bd = Infinity;
        l.forEach(function (e) { var d = len3(sub3(opt(function () { return pos3(e.go); }, [1e9, 0, 0]), hand)); if (d < bd) { bd = d; best = e; } });
        if (best) hkMove(best, add3(hand, mul3(fwd(G.rightHand), 0.25)), now);
        else if (now - HK.told > 4000) { HK.told = now; hkNone(); }
    }
}

// ---- size changer. Apex-era copies: GTPlayer.set_NativeScale (the game syncs it). older copies: a size zone of our
// own (a SizeChanger on a trigger that follows you, Static type, min = max = Size) fed into your SizeManagers, so the
// game scales you exactly like the maze / basement zones and eases back when it's removed. if the zone doesn't take
// within 4 s it falls back to writing Player.scale + the rig directly. hold A to reset
var SZ = { on: false, nat: undefined, k: undefined, at: 0, off: [], base: 1, rigBase: 1, rigScale: [1, 1, 1], natBase: 1,
    zone: null, leaveAt: 0, zoneFail: false, startAt: 0, mgrAt: 0, mgrs: [], manual: false, aAt: 0 };
function sizeNative() { if (SZ.nat === undefined) SZ.nat = hasM(G.player.class, "set_NativeScale"); return SZ.nat; }
function sizeOwnsScale() { return p.sizeOn && SZ.manual; }
function rawI(o, name) { return o.handle.add(o.class.field(name).offset).readS32(); }
function sizeZoneMake() {
    var ck = tryClass(["SizeChanger"]);
    if (!ck) throw new Error("no SizeChanger in this copy");
    var go = C.GameObject.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_sizezone"));
    // Default layer + queriesHitTriggers = hand casts bump the sphere. use a real zone's layer (locomotion ignores it), else Ignore Raycast
    var lay = opt(function () { var a = findAll(ck); return a && a.length ? Number(new Il2Cpp.Object(a.get(0).handle).method("get_gameObject").invoke().method("get_layer").invoke()) : 2; }, 2);
    go.method("set_layer").invoke(lay);
    var col = go.method("AddComponent", 1).invoke(physics().class("UnityEngine.SphereCollider").type.object);
    col.method("set_isTrigger").invoke(true);
    var ch = new Il2Cpp.Object(go.method("AddComponent", 1).invoke(ck.type.object).handle);
    ch.field("myCollider").value = col;
    ch.handle.add(ch.class.field("myType").offset).writeS32(0);   // Static: scale = minScale
    try { ch.field("priority").value = 9999; } catch (e) {}
    // keep the layer mask you already have so this zone never changes which real zones / colliders apply to you
    var mask = opt(function () { return Number(G.offRig.method("get_SizeLayerMask").invoke()); }, 0) || opt(function () { return G.player.field("sizeLayerMask").value; }, 0) || 15;
    ["affectLayerA", "affectLayerB", "affectLayerC", "affectLayerD"].forEach(function (n, i) { try { ch.field(n).value = !!(mask & (1 << i)); } catch (e) {} });
    return { go: go.ref(false), ch: ch.ref(false), col: col.ref(false) };
}
// mine (LocalOffline 0 / LocalOnline 1) get the zone; anyone else whose rig wandered into the trigger loses it
function sizeZoneMgrs(now, keep) {
    var ch = SZ.zone.ch.target;
    if (!keep || now - SZ.mgrAt > 1000) {
        SZ.mgrAt = now; freeRefs(SZ.mgrs, function () {}); SZ.mgrs = [];
        if (SZ.k === undefined) SZ.k = tryClass(["SizeManager"]);
        var arr = findAll(SZ.k);
        for (var i = 0; arr && i < arr.length; i++) { var o = new Il2Cpp.Object(arr.get(i).handle); SZ.mgrs.push(o.ref(false)); }
    }
    SZ.mgrs.forEach(function (h) {
        safe("size zone mgr", function () {
            var o = h.target; if (!alive(o)) return;
            var l = fieldOf(o, ["touchingChangers"]); if (!alive(l)) return;
            var mine = keep && rawI(o, "myType") < 2, has = !!l.method("Contains", 1).invoke(ch);
            if (mine && !has) l.method("Add", 1).invoke(ch);
            else if (!mine && has) l.method("Remove", 1).invoke(ch);
        });
    });
}
// SizeManager keeps the last zone in lastSizeChanger: a destroyed one there leaves you stuck at its size
function sizeZoneFinish() {
    SZ.leaveAt = 0;
    if (!SZ.zone) return;
    var ch = SZ.zone.ch.target;
    SZ.mgrs.forEach(function (h) { safe("size last", function () { var o = h.target; if (alive(o) && eqObj(fieldOf(o, ["lastSizeChanger"]), ch)) o.field("lastSizeChanger").value = null; }); });
    sizeZoneKill();
    try { if (Math.abs(G.player.field("scale").value - 1) > 0.01) G.player.field("scale").value = 1; } catch (e) {}
    try { if (Math.abs(G.offRig.field("scaleFactor").value - 1) > 0.01) G.offRig.field("scaleFactor").value = 1; } catch (e) {}
}
function sizeZoneKill() {
    if (!SZ.zone) return;
    try { if (alive(SZ.zone.ch.target)) sizeZoneMgrs(0, false); } catch (e) {}
    try { var go = SZ.zone.go.target; if (alive(go)) C.UObject.method("Destroy", 1).invoke(go); } catch (e) {}
    try { SZ.zone.go.free(); SZ.zone.ch.free(); SZ.zone.col.free(); } catch (e) {}
    freeRefs(SZ.mgrs, function () {}); SZ.mgrs = [];
    SZ.zone = null;
}
function sizeStep(now) {
    if (p.sizeOn && input.primary(1)) {
        if (!SZ.aAt) SZ.aAt = now;
        else if (now - SZ.aAt > 800) { p.sizeOn = false; SZ.aAt = 0; notify("size reset", 2, "info", "Size Changer"); }
    } else SZ.aAt = 0;
    if (!p.sizeOn) {
        if (SZ.on) sizeOff(now);
        else if (SZ.zone && SZ.leaveAt) safe("size leave", function () {
            setPos(SZ.zone.go.target, pos3(G.player)); sizeZoneMgrs(now, true);
            if (now - SZ.leaveAt > 1500) sizeZoneFinish();
        });
        return;
    }
    SZ.leaveAt = 0;
    var s = p.size;
    if (sizeNative()) {
        if (!SZ.on) { SZ.natBase = opt(function () { return Number(G.player.method("get_NativeScale").invoke()); }, 1); SZ.on = true; }
        if (Math.abs(Number(G.player.method("get_NativeScale").invoke()) - s) > 0.001) G.player.method("set_NativeScale").invoke(s);
        return;
    }
    if (!SZ.on) { SZ.on = true; SZ.startAt = now; SZ.manual = SZ.zoneFail; SZ.at = 0; }
    if (!SZ.manual) {
        try {
            if (SZ.zone && !alive(SZ.zone.go.target)) sizeZoneKill();   // went away with its map
            if (!SZ.zone) SZ.zone = sizeZoneMake();
            var ch = SZ.zone.ch.target, go = SZ.zone.go.target;
            ch.field("minScale").value = s; ch.field("maxScale").value = s;
            SZ.zone.col.target.method("set_radius").invoke(1 + s);
            setPos(go, pos3(G.player));
            sizeZoneMgrs(now, true);
            if (Math.abs(s - 1) > 0.05 && now - SZ.startAt > 4000 && Math.abs(opt(function () { return G.player.field("scale").value; }, s) - 1) < 0.02) throw new Error("zone didn't take");
        } catch (e) {
            log("size zone: " + e.message + ", using direct scale");
            notify("zone method failed here (" + e.message + "), scaling directly", 4, "info", "Size Changer");
            sizeZoneFinish(); SZ.zoneFail = true; SZ.manual = true;
        }
        if (!SZ.manual) return;
    }
    sizeManual(now, s);
}
function sizeManual(now, s) {
    if (!SZ.baseSet) {
        SZ.base = 1; SZ.rigBase = 1; SZ.rigScale = [1, 1, 1];   // the SizeManagers re-enabled on off put real zones back
        SZ.baseSet = true;
    }
    if (now - SZ.at > 2000) {
        SZ.at = now;
        if (SZ.k === undefined) SZ.k = tryClass(["SizeManager"]);
        var arr = findAll(SZ.k);
        for (var i = 0; arr && i < arr.length; i++) safe("size mgr", function () {
            var o = new Il2Cpp.Object(arr.get(i).handle);
            if (!eqObj(fieldOf(o, ["targetPlayer"]), G.player) && !eqObj(fieldOf(o, ["targetRig"]), G.offRig)) return;
            if (o.method("get_enabled").invoke()) { o.method("set_enabled").invoke(false); SZ.off.push(o.ref(false)); }
        });
    }
    try { G.player.field("scale").value = s; } catch (e) {}
    try { G.offRig.field("scaleFactor").value = s; } catch (e) {}
    tr(G.player).method("set_localScale").invoke(mul3(G.base.scale, s * mv.armNow));
    tr(G.offRig).method("set_localScale").invoke(mul3(SZ.rigScale, s));
}
// zone off: min = max = 1 so the game eases you back like walking out of a zone, then sizeZoneFinish detaches it.
// without "now" (plugin unload) it finishes at once
function sizeOff(now) {
    SZ.on = false;
    if (sizeNative()) { try { G.player.method("set_NativeScale").invoke(SZ.natBase); } catch (e) {} return; }
    if (SZ.zone && now) {
        try { var ch = SZ.zone.ch.target; ch.field("minScale").value = 1; ch.field("maxScale").value = 1; SZ.leaveAt = now; } catch (e) { sizeZoneFinish(); }
    } else sizeZoneFinish();
    if (!SZ.manual) return;
    SZ.manual = false; SZ.baseSet = false;
    try { G.player.field("scale").value = SZ.base; } catch (e) {}
    try { G.offRig.field("scaleFactor").value = SZ.rigBase; } catch (e) {}
    try { tr(G.offRig).method("set_localScale").invoke(SZ.rigScale); } catch (e) {}
    try { tr(G.player).method("set_localScale").invoke(mul3(G.base.scale, mv.armNow)); } catch (e) {}
    freeRefs(SZ.off, function (o) { o.method("set_enabled").invoke(true); }); SZ.off = [];
}

// ---- void save: the GorillaQuitBox colliders under the map get switched off (no hook: PEPSI renames the trigger
// method and its quit box overrides nothing), and a fall of more than Void Drop below the last spot you stood on
// puts you back there
var VS = { k: undefined, at: 0, scanAt: 0, spot: null, off: [] };
function voidStep(now) {
    if (!p.voidSave) { if (VS.off.length) voidOff(); VS.spot = null; return; }
    if (VS.k === undefined) VS.k = tryClass(["GorillaQuitBox"]);
    if (now - VS.scanAt > 3000) {
        VS.scanAt = now;
        var arr = findAll(VS.k), Col = physics().class("UnityEngine.Collider");
        for (var i = 0; arr && i < arr.length; i++) safe("void box", function () {
            compsIn(arr.get(i), Col).forEach(function (c) { if (c.method("get_enabled").invoke()) { c.method("set_enabled").invoke(false); VS.off.push(c.ref(false)); } });
        });
    }
    if (now - VS.at < 250) return;
    VS.at = now;
    var h = pos3(G.head), vy = X(G.rb.method("get_velocity").invoke())[1];
    // a hand on something (Apex-era: wasColliding) and barely moving up / down = standing or climbing
    var touch = opt(function () { return !!(fieldOf(G.player, ["wasLeftHandTouching"]) || fieldOf(G.player, ["wasRightHandTouching"]) || fieldOf(G.player, ["wasColliding"])); }, false);
    if (touch && Math.abs(vy) < 1.5) VS.spot = h;
    if (VS.spot && vy < -3 && h[1] < VS.spot[1] - p.voidDrop) {
        teleportHeadTo(add3(VS.spot, [0, 0.3, 0]));
        notify("void save: back where you last stood", 2, "info", "Void Save");
    }
}
function voidOff() { freeRefs(VS.off, function (o) { o.method("set_enabled").invoke(true); }); VS.off = []; }

// ---- surface boost: GorillaSurfaceOverride.extraVelMultiplier / extraVelMaxMultiplier on every special surface
var SB = { k: undefined, at: 0, applied: 1, saved: {} };
function surfStep(now) {
    var want = p.surfBoostOn ? p.surfBoost : 1;
    if (want === SB.applied && (want === 1 || now - SB.at < 2000)) return;
    SB.at = now; SB.applied = want;
    if (want === 1) { surfOff(); return; }
    if (SB.k === undefined) SB.k = tryClass(["GorillaSurfaceOverride"]);
    var arr = findAll(SB.k);
    for (var i = 0; arr && i < arr.length; i++) safe("surface", function () {
        var o = new Il2Cpp.Object(arr.get(i).handle), key = o.handle.toString(), sv = SB.saved[key];
        if (!sv) sv = SB.saved[key] = { ref: o.ref(false), a: o.field("extraVelMultiplier").value, b: o.field("extraVelMaxMultiplier").value };
        o.field("extraVelMultiplier").value = Math.max(1, sv.a) * want;
        o.field("extraVelMaxMultiplier").value = Math.max(1, sv.b) * want;
    });
}
function surfOff() {
    for (var k in SB.saved) { var sv = SB.saved[k]; freeRefs([sv.ref], function (o) { o.field("extraVelMultiplier").value = sv.a; o.field("extraVelMaxMultiplier").value = sv.b; }); }
    SB.saved = {}; SB.applied = 1;
}

// ---- Lucy (HalloweenGhostChaser). ChaseState: Dormant 1, InitialRise 2, Gong 4, Chasing 8, Grabbing 16. the owner
// (master) streams its state to everyone, so writes only stick as master. Apex-era copies sync it through Fusion
var LUCY_ST = { Dormant: 1, Chasing: 8 };
var LU = { k: undefined };
function lucyGet() {
    if (LU.k === undefined) LU.k = tryClass(["HalloweenGhostChaser"]);
    if (!LU.k) throw new Error("no Lucy (HalloweenGhostChaser) in this copy");
    if (!isMaster()) throw new Error("Lucy control needs master");
    var o = opt(function () { return C.UObject.method("FindObjectOfType", 1).invoke(LU.k.type.object); }, null);
    if (!alive(o)) throw new Error("Lucy isn't loaded in this map");
    o = new Il2Cpp.Object(o.handle);
    var v = C.PView ? opt(function () { return o.method("GetComponent", 1).invoke(C.PView.type.object); }, null) : null;
    if (alive(v) && !opt(function () { return !!v.method("get_IsMine").invoke(); }, true)) opt(function () { v.method("RequestOwnership").invoke(); return 1; }, 0);
    return o;
}
function lucyState(o, name) {
    var m = findM(o.class, "ChangeState", 1);
    if (m) { try { m.bind(o).invoke(LUCY_ST[name]); return; } catch (e) {} }
    o.field("currentState").value = LUCY_ST[name];
}
function lucyTarget(o, pl) {
    var f = o.field("targetPlayer"), v = pl;
    if (pl && f.type.name !== pl.class.type.name) {   // NetPlayer-era copies
        v = opt(function () { return staticInstance(C.NetSys).method("GetPlayer", 1).invoke(actor(pl)); }, null);
        if (!alive(v)) throw new Error("couldn't turn " + pname(pl) + " into this copy's player type");
    }
    f.value = v || NULL;
}
function lucyChase(pl) {
    var o = lucyGet();
    lucyTarget(o, pl);
    try { o.field("isSummoned").value = true; } catch (e) {}
    lucyState(o, "Chasing");
    notify("Lucy is chasing " + pname(pl), 2, "success", "Lucy");
}
function lucyRandom() { var l = others(); if (!l.length) throw new Error("nobody else here"); lucyChase(l[Math.floor(Math.random() * l.length)]); }
function lucyBring() { var o = lucyGet(); setPos(o, add3(pos3(G.head), mul3(fwd(G.head), 3))); }
function lucyAway() {
    var o = lucyGet();
    lucyState(o, "Dormant");
    try { o.field("isSummoned").value = false; } catch (e) {}
    try { lucyTarget(o, null); } catch (e) {}
    notify("Lucy sent away", 2, "info", "Lucy");
}

// ---- computer screen: custom start screen + MODS (Credits slot) and STATS (Support slot) pages, like gorilla_tag.js.
// the state enum is found by its "Credits" value (PEPSI renames the enum, keeps value names; Apex adds AutoMute so
// the numbers shift). keys are read by polling each key's pressTime (no hook: PEPSI renames PressButton and the
// per-state handlers all take the key too)
function compMods() { return CP.mods || (CP.mods = DEFS.filter(function (d) { return d.type === "bool" && !d.needs && d.key !== "compOn"; })); }
function compHi(t) { return "<color=" + (p.compColor === "Black" ? "#ffffff" : COMP_COLORS[p.compColor] || "#ffffff") + ">" + t + "</color>"; }
var CP = { ready: false, failed: false, err: "", getter: null, ST: {}, apex: false, keyK: null, oPress: 0, oChar: 0, keyList: null, keyAt: 0, kseen: {}, sel: 0, mods: null,
    cur: -1, cache: null, cacheKey: "", cacheAt: 0, matAt: 0, mats: {}, fps: 60, tickM: null, tick: null, on: false, inst: null };
function hexRgb(h) { return [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255, 1]; }
function enumNum(v) {
    if (typeof v === "number") return v;
    try { var f = v.field("value__").value; if (typeof f === "number") return f; } catch (e) {}
    var t = String(v), n = parseInt(t, 10);
    if (!isNaN(n)) return n;
    var nm = t.replace(/^.*\./, "").trim();
    return nm in CP.ST ? CP.ST[nm] : -1;
}
function compSetup() {
    if (CP.ready || CP.failed) return CP.ready;
    try {
        var k = C.Computer; if (!k) throw new Error("no GorillaComputer in this copy");
        var best = null;
        k.methods.forEach(function (m) {
            if (m.isStatic || m.parameterCount !== 0) return;
            var c = opt(function () { return m.returnType.class; }, null);
            if (!c || !c.isEnum || !opt(function () { return !!c.field("Credits"); }, false)) return;
            var rank = m.name === "get_currentState" ? 3 : /^get_/.test(m.name) ? 2 : 1;
            if (!best || rank > best.rank) best = { m: m, c: c, rank: rank };
        });
        if (!best) throw new Error("no computer state getter");
        CP.getter = best.m;
        var i = 0;
        best.c.fields.forEach(function (f) { if (!f.isStatic) return; var v = opt(function () { return enumNum(f.value); }, -1); CP.ST[f.name] = v >= 0 ? v : i; i++; });
        var kk = tryClass(["GorillaNetworking.GorillaKeyboardButton", "GorillaKeyboardButton"]);
        if (!kk) k.methods.forEach(function (m) {
            if (kk || m.parameterCount !== 1) return;
            var c = opt(function () { return m.parameters[0].type.class; }, null);
            if (c && !c.isEnum && sbfField(c, "characterString") && sbfField(c, "pressTime")) kk = c;
        });
        var fP = kk && sbfField(kk, "pressTime"), fC = kk && sbfField(kk, "characterString");
        if (fP && fC) { CP.keyK = kk; CP.oPress = fP.offset; CP.oChar = fC.offset; } else CP.err = "no keyboard key class: MODS page keys won't work";
        var gtk = tryClass(["GorillaNetworking.GorillaText", "GorillaText"]);
        CP.apex = !!(gtk && findM(gtk, "Set", 1) && sbfField(gtk, "currentText"));
        // newer text system: the manager pushes texts in PostTick, so the custom page is written again right before
        var tm = tryClass(["GorillaNetworking.GorillaTextManager", "GorillaTextManager"]);
        CP.tickM = tm ? findM(tm, "PostTick", 0) : null;
        CP.ready = true;
        log("computer: Credits " + CP.ST.Credits + ", Support " + CP.ST.Support + ", getter " + best.m.name + (CP.keyK ? "" : ", " + CP.err));
        return true;
    } catch (e) { CP.failed = true; CP.err = String(e); log("computer mods unavailable: " + e); return false; }
}
function gtGet(gt) {
    if (!alive(gt)) return "";
    if (CP.apex) return str(gt.field("currentText").value);
    var t = gt.field("text").value;
    return alive(t) ? str(t.method("get_text").invoke()) : "";
}
function gtSet(gt, s) {
    if (!alive(gt) || gtGet(gt) === s) return;
    if (CP.apex) { gt.method("Set", 1).invoke(Il2Cpp.string(s)); opt(function () { gt.method("InvokeIfUpdated").invoke(); return 1; }, 0); return; }
    gt.field("text").value.method("set_text").invoke(Il2Cpp.string(s));
}
function compApply() {
    var inst = CP.inst;
    if (!inst || !p.compOn || CS.own) return;
    if (CP.cache) gtSet(inst.field("screenText").value, CP.cache);
    var fs = inst.field("functionSelectText").value, ft = gtGet(fs);
    if (ft) { var nt = ft.replace(/CREDITS|CRDTS/gi, "MODS").replace(/SUPPORT/gi, "STATS"); if (nt !== ft) gtSet(fs, nt); }
}
function compPage(st) {
    var hd = "<color=" + (p.compColor === "Black" ? "#ffffff" : COMP_COLORS[p.compColor] || "#ffffff") + ">", e = "</color>", L = [], r = room();
    var rn = r ? str(r.method("get_Name").invoke()) : "not in a room", n = r ? Number(r.method("get_PlayerCount").invoke()) : 0, m = r && isMaster();
    if (st === CP.ST.Startup) {
        L.push(hd + p.compTitle + e, "", "room: " + rn, "players: " + n + (m ? "   (master)" : ""), "", hd + p.compMsg + e, "", "press any key to begin");
        return L.join("\n");
    }
    if (st === CP.ST.Credits) {
        var M = compMods(), sel = Math.min(CP.sel, M.length - 1), pg = sel - sel % 8;
        L.push(hd + "MODS" + e + (CP.keyK ? "" : "  (keys not readable in this copy)"), "");
        M.slice(pg, pg + 8).forEach(function (d, i) { L.push((i + 1) + " " + d.label.slice(0, 22) + ": " + (p[d.key] ? hd + "ON" + e : "off") + (pg + i === sel ? hd + " < " + e : "")); });
        L.push("Page " + (pg / 8 + 1) + "/" + Math.ceil(M.length / 8));
        return L.join("\n");
    }
    if (st === CP.ST.Support) {
        var bp = opt(function () { return pos3(G.body); }, [0, 0, 0]), on = 0;
        compMods().forEach(function (d) { if (p[d.key]) on++; });
        L.push(hd + "STATS" + e, "", "fps: " + Math.round(CP.fps), "room: " + rn, "players: " + n + (m ? "   (master)" : ""),
            "you are it: " + (r && opt(function () { return isTagged(localP()); }, false) ? "yes" : "no"),
            "pos: " + bp.map(function (v) { return v.toFixed(1); }).join(" "), "mods on: " + on);
        return L.join("\n");
    }
    return null;
}
function compKey(k) {
    var L = compMods(), n = L.length, s = Math.min(CP.sel, n - 1), pg = s - s % 8;
    if (k === "W") s = (s + n - 1) % n;
    else if (k === "S") s = (s + 1) % n;
    else if (k === "A") s = pg ? pg - 8 : n - 1 - (n - 1) % 8;
    else if (k === "D") s = pg + 8 < n ? pg + 8 : 0;
    else if (k === "0") p.compColor = COMP_COLOR_NAMES[(COMP_COLOR_NAMES.indexOf(p.compColor) + 1) % COMP_COLOR_NAMES.length];
    else if (k === "enter" || (/^[1-8]$/.test(k) && pg + Number(k) <= n)) { if (k !== "enter") s = pg + Number(k) - 1; p[L[s].key] = !p[L[s].key]; }
    CP.sel = s; CP.cacheKey = "";
}
// a key's pressTime changes on each real press; the first sight of a key (or of the page) is only the baseline
function compKeysPoll(now) {
    if (!CP.keyK) return;
    if (!CP.keyList || now - CP.keyAt > 1000) {
        CP.keyAt = now; CP.keyList = [];
        var arr = findAll(CP.keyK);
        for (var i = 0; arr && i < arr.length; i++) CP.keyList.push(arr.get(i).handle);
    }
    CP.keyList.forEach(function (h) {
        var k = h.toString(), t = h.add(CP.oPress).readFloat(), was = CP.kseen[k];
        CP.kseen[k] = t;
        if (was === undefined || t === was) return;
        var sp = h.add(CP.oChar).readPointer(); if (sp.isNull()) return;
        compKey(str(new Il2Cpp.String(sp)));
    });
}
function matTint(inst, fname, rgba) {
    var saved = CP.mats[fname];
    if (!rgba && !saved) return;
    var rend = fieldOf(inst, [fname]); if (!alive(rend)) return;
    var arr = rend.method("get_sharedMaterials").invoke(), n = arr.length;
    if (rgba) {
        if (!saved) { saved = CP.mats[fname] = []; for (var i = 0; i < n; i++) { var m0 = arr.get(i); saved.push(opt(function () { return C4(m0.method("get_color").invoke()); }, null)); } }
        for (var j = 0; j < n; j++) { var m = arr.get(j); opt(function () { m.method("set_color").invoke(rgba); return 1; }, 0); opt(function () { m.method("SetColor", 2).invoke(Il2Cpp.string("_BaseColor"), rgba); return 1; }, 0); }
    } else {
        for (var k = 0; k < n && k < saved.length; k++) { var m2 = arr.get(k), c = saved[k]; if (c) opt(function () { m2.method("set_color").invoke(c); m2.method("SetColor", 2).invoke(Il2Cpp.string("_BaseColor"), c); return 1; }, 0); }
        delete CP.mats[fname];
    }
}
function compStep(now, dt) {
    if (dt > 0) CP.fps = CP.fps * 0.9 + (1 / dt) * 0.1;
    if (!p.compOn && !p.boardColor && !CP.on && !Object.keys(CP.mats).length) return;
    var inst = C.Computer ? staticInstance(C.Computer) : null;
    if (!alive(inst)) return;
    if (now - CP.matAt > 500) {
        CP.matAt = now;
        var bc = p.boardColor ? hexRgb(COMP_COLORS[p.compColor] || "#ffffff") : null;
        matTint(inst, "computerScreenRenderer", p.compOn && p.compBlack ? [0, 0, 0, 1] : null);
        matTint(inst, "scoreboardRenderer", bc);
        matTint(inst, "wallScreenRenderer", bc);
    }
    if (!p.compOn) { if (CP.on) compOff(true); return; }
    if (!compSetup()) return;
    CP.on = true; CP.inst = inst;
    var st = enumNum(CP.getter.bind(inst).invoke());
    if (st !== CP.cur) { CP.cur = st; CP.kseen = {}; CP.cacheKey = ""; }
    if (st === CP.ST.Credits) compKeysPoll(now);
    CS.own = csRun(now, dt, inst, st);
    if (CS.own) return;
    var key = st + "|" + p.compColor + "|" + p.compTitle + "|" + p.compMsg;
    if (key !== CP.cacheKey || now - CP.cacheAt > 250) { CP.cache = compPage(st); CP.cacheKey = key; CP.cacheAt = now; }
    if (CP.tickM && !CP.tick) {
        try { CP.tick = Interceptor.attach(CP.tickM.virtualAddress, function () { try { compApply(); } catch (e) {} }); }
        catch (e) { CP.tickM = null; log("computer tick hook: " + e); }
    }
    compApply();
}
function compOff(keepMats) {
    if (CP.tick) { try { CP.tick.detach(); } catch (e) {} CP.tick = null; }
    CP.on = false; CP.cache = null; CP.cur = -1; CP.kseen = {}; csOff();
    if (keepMats) return;
    var inst = C.Computer ? staticInstance(C.Computer) : null;
    if (alive(inst)) ["computerScreenRenderer", "scoreboardRenderer", "wallScreenRenderer"].forEach(function (f) { try { matTint(inst, f, null); } catch (e) {} });
    CP.mats = {};
}

// ---------------------------------------------------------------------------
// our own text and shapes on the game's screens (computer, leaderboards). sizes are in the screen's own units. the pixel font of
// these copies has one fixed size, so every text is scaled instead: h = how tall one line comes out
// ---------------------------------------------------------------------------
var SK = { line: {} };
function skMat(queue) {   // hidden behind walls and hands, unlike the text shader the guns use
    var m = gunMatNew([1, 1, 1, 1], "Sprites/Default");
    ["unity_GUIZTestMode", "_ZTest"].forEach(function (n) { ftInt(m, n, 4); });
    m.method("set_renderQueue").invoke(queue);
    return m;
}
function skAt(t, at, s) { t.method("set_localPosition").invoke(at); t.method("set_localScale").invoke([s, s, s]); }
function skRoot(parent, at, font) {   // a canvas of its own, so a change here doesn't rebuild everything on the game's
    var CV = tryClass(["UnityEngine.Canvas"], [img("UnityEngine.UIModule"), core()]), go = ftGO("gtc_screen");
    go.method("AddComponent", 1).invoke(CV.type.object).method("set_renderMode").invoke(2);
    var o = { go: go, t: keep(tr(go)), txt: {}, font: font };
    o.t.method("SetParent", 2).invoke(parent, false);
    o.t.method("set_localRotation").invoke([0, 0, 0, 1]); skAt(o.t, at, 1);
    return o;
}
function skFree(o) {
    if (!o) return;
    var dead = [o.go];
    for (var k in o) if (o[k] && o[k].mesh) dead.push(o[k].mesh, o[k].mat);
    lmKillAll(dead);
}
function skText(o, name, mid, wrap) {
    if (o.txt[name]) return o.txt[name];
    var go = ftGO("gtc_screen_text"), ui = keep(go.method("AddComponent", 1).invoke(tryClass(["UnityEngine.UI.Text"], [img("UnityEngine.UI")]).type.object)), t = keep(tr(go));
    t.method("SetParent", 2).invoke(o.t, false);
    t.method("set_localRotation").invoke([0, 0, 0, 1]);
    t.method("set_pivot").invoke([mid ? 0.5 : 0, 1]);
    [["set_font", o.font], ["set_fontSize", 64], ["set_alignment", mid ? 1 : 0], ["set_horizontalOverflow", wrap ? 0 : 1], ["set_verticalOverflow", 1], ["set_supportRichText", true], ["set_raycastTarget", false], ["set_color", [1, 1, 1, 1]]].forEach(function (q) { ui.method(q[0]).invoke(q[1]); });
    return (o.txt[name] = { go: go, ui: ui, t: t, key: "", font: o.font });
}
function skSet(b, txt) { b.ui.method("set_text").invoke(Il2Cpp.string(txt)); }
function skLine(b) {   // how far apart two lines of this font are before scaling
    var k = b.font.handle.toString();
    if (!SK.line[k]) {
        var tall = function (t) { skSet(b, t); return Number(b.ui.method("get_preferredHeight").invoke()); }, one;
        b.ui.method("set_lineSpacing").invoke(1);
        one = tall("A"); SK.line[k] = tall("A\nA") - one || 12;
    }
    return SK.line[k];
}
// lines that are pitch apart, y = the middle of the first one. too wide for max: all of it gets smaller, the lines stay where they are
function skBlock(o, name, mid, x, y, z, h, pitch, max, txt) {
    if (!txt && !o.txt[name]) return;
    var b = skText(o, name, mid, false), key = [o.font.handle, x, y, z, h, pitch, max, txt].join("|");
    if (b.key === key) return;
    if (b.font !== o.font) { b.font = o.font; b.ui.method("set_font").invoke(o.font); }
    var L = skLine(b), s = h / L;
    skSet(b, txt);
    var w = txt ? Number(b.ui.method("get_preferredWidth").invoke()) * s : 0;
    if (w > max) s *= max / w;
    b.ui.method("set_lineSpacing").invoke(pitch / (L * s));
    skAt(b.t, [x, y + 0.46 * L * s, z], s);
    b.key = key;
}
// text that wraps inside w x hh from the top left corner, smaller when it doesn't fit
function skArea(o, name, x, y, w, hh, h, txt) {
    if (!txt && !o.txt[name]) return;
    var b = skText(o, name, false, true), key = [x, y, w, hh, h, txt].join("|");
    if (b.key === key) return;
    var s = h / skLine(b);
    skSet(b, txt);
    for (var i = 0; i < 8; i++) {
        b.t.method("set_sizeDelta").invoke([w / s, hh / s]);
        if (i === 7 || Number(b.ui.method("get_preferredHeight").invoke()) * s <= hh) break;
        s *= 0.88;
    }
    skAt(b.t, [x, y, -0.4], s);
    b.key = key;
}
function skBox(o, name, order, x, y, w, h, r, c, ring) {
    var q = ftPart(o, name, order, o[name] ? null : skMat(2980 + order));
    ftShape(q, x, w, h, r, ring || 0); ftTint(q, c);
    q.t.method("set_localPosition").invoke([x, y, -0.05 * order]);
    return q;
}
function skArr(klass, n, list) { var a = Il2Cpp.array(klass, list.length / n); a.elements.handle.writeByteArray(new Float32Array(list).buffer); return a; }
function skFlat(l) { return Array.prototype.concat.apply([], l); }
// a box that goes from one colour at the top to another at the bottom, through its corner colours
function skFade(o, x, y, w, h, g) {
    var top = g[0].map(function (n, j) { return Math.max(n, g[1][j], 0.001); }), q = skBox(o, "plate", 0, x, y, w, h, 3, top.concat(1));
    q.mesh.method("set_colors").invoke(skArr(core().class("UnityEngine.Color"), 4, skFlat(ftGeo(w, h, 3, 0).v.map(function (v) {
        var f = 0.5 - v[1] / h;
        return top.map(function (n, j) { return (g[0][j] + (g[1][j] - g[0][j]) * f) / n; }).concat(1);
    }))));
}
function skMesh(mesh, v, idx, col) {   // points, triangles, a colour per point
    mesh.method("Clear", 0).invoke();
    if (!v.length) return;
    mesh.method("set_vertices").invoke(skArr(LM.V3, 3, skFlat(v)));
    mesh.method("set_colors").invoke(skArr(core().class("UnityEngine.Color"), 4, skFlat(col)));
    var t = Il2Cpp.array(LM.I32, idx.length);
    t.elements.handle.writeByteArray(new Int32Array(idx).buffer);
    mesh.method("set_triangles").invoke(t);
    mesh.method("RecalculateBounds", 0).invoke();
}
// the game keeps writing its text / squares, they're only see-through
function skHide(ui, on) { ui.method("get_canvasRenderer").invoke().method("SetColor").invoke([1, 1, 1, on ? 0 : 1]); }
function skHold(refs, o) { refs.push(o.ref(false)); return o; }

// ---- the computer's own look, after gorilla_tag.js. the game still does the typing and the pages, this only draws them: the page list
// and the "NAME: value" lines come out of the text it writes, so it needs no field names and works in renamed copies too
var CS = { list: [], at: 0, drawn: 0, own: false, failed: false, key: "" };
var COMP_TIPS = {
    Room: "Type a code, ENTER joins it\nOPTION 1 leaves the room", Name: "Type a name, ENTER saves it", Color: "OPTION 1-3 picks red, green or blue\n0-9 sets it",
    Turn: "OPTION 1-3: snap, smooth or none\n0-9 sets the speed", Mic: "OPTION 1-3: all chat, push to talk\nor push to mute", Queue: "OPTION 1-3: default, minigames\nor competitive",
    Group: "The number keys pick the map\nENTER takes everyone there", Voice: "OPTION 1 turns voice chat on\nOPTION 2 turns it off", Visuals: "OPTION 1 shows item particles, OPTION 2 hides them\n0-9 sets the instrument volume",
    Credits: "W / S picks a mod, A / D changes the page\nENTER or 1-8 turns it on or off", Support: "Live numbers, nothing to press here",
};
function csNice(t) { t = t.trim(); return t.charAt(0).toUpperCase() + t.slice(1).toLowerCase(); }
function csPlain(t) { return t.replace(/<\/?(color|size|b|i)\b[^>]*>/gi, ""); }
// the game's page: instructions first (the tip says it shorter), then the values. a page without values stays whole (ban and update messages)
function csBody(raw) {
    var L = csPlain(raw).split("\n"), first = -1, clean = function (t) { return t.replace(/[<>]/g, ""); };
    L.some(function (l, i) { if (/^[^:]{2,40}:/.test(l.trim())) first = i; return first >= 0; });
    if (first < 0) return clean(L.join("\n")).trim();
    var out = L.slice(first).map(function (l) {
        var at = l.indexOf(":"), t = l.trim();
        if (at < 0) return t ? "<color=#ff6b6b>" + csNice(clean(t)) + "</color>" : "";
        var v = l.slice(at + 1), here = /<-/.test(v);
        v = clean(v.replace(/<-+/, "")).trim().replace("-2147483648", "BROKEN").replace("2147483647", "MAX");   // a channel that isn't a number / at the + limit
        return csNice(clean(l.slice(0, at))) + ": " + compHi(v + (here ? "  < " : ""));
    });
    if (/BEAT THE OBSTACLE/i.test(raw)) out.push("", "<color=#a6aac0>Competitive is still locked</color>");
    return out.join("\n").trim();
}
function csList(raw) {
    var out = { names: [], row: -1 };
    csPlain(raw).split("\n").forEach(function (l) {
        var t = l.replace(/<-.*/, "").trim();
        if (!t) return;
        if (/<-/.test(l)) out.row = out.names.length;
        out.names.push(/^(CRDTS|CREDITS|MODS)$/i.test(t) ? "Mods" : /^(SUPPORT|STATS)$/i.test(t) ? "Stats" : csNice(t));
    });
    return out;
}
function csName(st) { return Object.keys(CP.ST).filter(function (n) { return CP.ST[n] === st; })[0] || ""; }
function csView(st, inst) {
    var name = csName(st), raw = gtGet(inst.field("screenText").value), grey = function (t) { return "<color=#a6aac0>" + t + "</color>"; };
    if (name === "Startup") {
        var d = new Date(), h = d.getHours(), r = room(), n = /([\d,]+)\s+PLAYERS ONLINE/i.exec(raw);
        return { rows: [[50, 13, compHi(p.compTitle)], [23, 30, (h % 12 || 12) + ":" + ("0" + d.getMinutes()).slice(-2) + (h < 12 ? " AM" : " PM")], [-2, 11, d.toDateString().slice(0, 10)],
            [-18, 10, r ? "Room " + compHi(str(r.method("get_Name").invoke())) + "   Players " + compHi(Number(r.method("get_PlayerCount").invoke())) : n ? "Players online: " + compHi(n[1]) : ""],
            [-36, 12, p.compMsg], [-57, 9, grey("Press any key")]] };
    }
    var l = csList(gtGet(inst.field("functionSelectText").value)), own = st === CP.ST.Credits || st === CP.ST.Support;
    return { row: l.row, n: l.names.length, tip: COMP_TIPS[name], body: own ? compPage(st).split("\n").slice(2).join("\n") : csBody(raw),
        list: l.names.map(function (t, i) { return i === l.row ? "> " + t : grey(t); }).join("\n") };
}
// one unit is 2.5 mm, 0, 0 is the middle of the glass: 252 x 141, a bit more goes under the slope of the frame
function csSkin(c) {
    var s = c.skin = skRoot(tr(c.ref), [-23.9, -0.2, -1], c.ref.method("get_font").invoke());
    if (!alive(s.font)) s.font = ftFont();
    if (!alive(s.font)) throw new Error("no font");
    var ls = X(tr(c.ref).method("get_lossyScale").invoke()), k = ls[0] / ls[2];   // the game's screens are 2.5 mm a unit sideways but a whole meter a unit in depth
    s.t.method("set_localPosition").invoke([-23.9, -0.2, -k]); s.t.method("set_localScale").invoke([1, 1, k]);
    keep(s.font); s.barY = null; s.on = true; ftActive(s, false);
    s.steps = [function () { csWall(s); }, function () { skBox(s, "edge", 1, -57, 0, 0.5, 122, 0.2, [1, 1, 1, 0.16]); }, function () { skBox(s, "bar", 2, -88, 0, 58, 12.7, 3, [1, 1, 1, 0.3]); },
        function () { skText(s, "list", false, false); }, function () { skText(s, "tip", false, true); }, function () { skText(s, "body", false, true); }];
}
function csWall(s) { if (s.wall !== p.compWall) { s.wall = p.compWall; skFade(s, 0, 0, 257, 144, COMP_WALLS[p.compWall] || COMP_WALLS.Night); } }
function csDraw(s, v) {
    var start = !!v.rows, pitch = Math.min(13, 128 / Math.max(1, v.n || 1));
    csWall(s);
    ftTint(s.bar, hexRgb(p.compColor === "Black" ? "#ffffff" : COMP_COLORS[p.compColor] || "#ffffff").slice(0, 3).concat(0.3));
    ftActive(s.edge, !start); ftActive(s.bar, !start && v.row >= 0);
    for (var i = 0; i < 6; i++) { var q = start ? v.rows[i] : [0, 10, ""]; skBlock(s, "s" + i, true, 0, q[0], -0.4, q[1], q[1], 230, q[2]); }
    skBlock(s, "list", false, -114, 62 - pitch / 2, -0.4, pitch, pitch, 55, start ? "" : v.list);
    skArea(s, "tip", -50, 62, 170, 24, 8.5, start ? "" : "<color=#b4b8cc>" + v.tip + "</color>");
    skArea(s, "body", -50, 34, 164, 100, 13, start ? "" : v.body);
    s.to = start || v.row < 0 ? undefined : 62 - pitch * (v.row + 0.5);
    if (start) s.barY = null;
}
function csShow(c, on) {
    if (c.on !== on) { c.on = on; ftActive(c.skin, on); }
    [c.ref, c.fn].forEach(function (t) { skHide(t, on); });
}
function csFind(inst, now) {
    if (now < CS.at) return;
    CS.at = now + 3000;
    var add = function (ref, fn) {
        if (!alive(ref) || !alive(fn)) return;
        var key = ref.handle.toString();
        if (CS.list.some(function (c) { return c.key === key; })) return;
        var w = Number(tr(ref).method("get_sizeDelta").invoke().field("x").value), refs = [];
        CS.list.push({ key: key, refs: refs, ref: skHold(refs, ref), fn: skHold(refs, fn), at: pos3(ref), skin: null, on: false, bad: !hasM(ref.class, "set_resizeTextForBestFit") || Math.abs(w - 197.2) > 12 });   // another screen than the one this was measured on
    };
    if (!CP.apex) add(fieldOf(inst.field("screenText").value, ["text"]), fieldOf(inst.field("functionSelectText").value, ["text"]));
    if (CS.K === undefined) CS.K = tryClass(["GorillaComputerTerminal", "GorillaNetworking.GorillaComputerTerminal"]);
    var arr = findAll(CS.K);
    for (var i = 0; arr && i < arr.length; i++) { var t = new Il2Cpp.Object(arr.get(i).handle); add(fieldOf(t, ["myScreenText"]), fieldOf(t, ["myFunctionText"])); }
}
// true = the computers show our look, the text written into the game's own screen isn't needed
function csRun(now, dt, inst, st) {
    if (!p.compLook || CS.failed) { if (CS.list.length) csOff(); return false; }
    try { return csStep(now, dt, inst, st); }
    catch (e) { CS.failed = true; log("computer look: " + e + ", the game's own screen stays"); csOff(); return false; }
}
function csStep(now, dt, inst, st) {
    csFind(inst, now);
    CS.list = CS.list.filter(function (c) { if (alive(c.ref) && alive(c.fn)) return true; csKill(c); return false; });
    // making all of it at once would be a visible hitch, so it's one piece per frame
    var job = CS.list.filter(function (c) { return c.skin && c.skin.steps.length; })[0];
    if (job) { job.skin.steps.shift()(); CS.drawn = 0; return CS.own; }
    CS.list.forEach(function (c) {   // the bar glides to the page you opened
        var s = c.skin;
        if (!s || !c.on || s.to === undefined || s.barY === s.to) return;
        s.barY = s.barY === null || Math.abs(s.to - s.barY) < 0.1 ? s.to : s.barY + (s.to - s.barY) * Math.min(1, dt * 16);
        s.bar.t.method("set_localPosition").invoke([-88, s.barY, -0.1]);
    });
    var key = st + "|" + CP.sel;
    if (key === CS.key && now - CS.drawn < 250) return CS.own;
    CS.key = key; CS.drawn = now;
    var name = csName(st), ok = name === "Startup" || name in COMP_TIPS, head = pos3(G.head), v = null;   // name warnings, loading and so on: the game's own screen
    CS.list.forEach(function (c) {
        var d = len3(sub3(c.at, head));
        if (c.bad) return;
        if (!c.skin) { if (ok && d < 16) csSkin(c); return; }
        if (c.skin.steps.length) return;
        if (ok && (d < 8 || !c.on)) csDraw(c.skin, v || (v = csView(st, inst)));
        csShow(c, ok);
    });
    return ok && !CS.list.some(function (c) { return c.bad; });
}
function csKill(c) {
    if (c.skin) { try { if (alive(c.ref)) csShow(c, false); } catch (e) {} skFree(c.skin); c.skin = null; }
    c.refs.forEach(refFree);
}
function csOff() { CS.list.forEach(csKill); CS.list = []; CS.at = CS.drawn = 0; CS.own = false; }

// ---- custom leaderboards, after gorilla_tag.js. the game keeps doing the work: who's in which row, the buttons and what they do.
// its text is only see-through, ours stands in the same place, and the buttons get another mesh and materials
var LB_LOOK = ["lbWall", "lbWallCol", "lbAccent", "lbEdge", "lbFont", "lbSize", "lbNameCol", "lbNameCustom", "lbRows", "lbBtn", "lbBtnOff", "lbBtnOn", "lbBtnText", "lbStatus", "lbHost", "lbDist", "lbCode"];
// left, right, bottom, top of the glass behind each board, measured in the map file
var LB_SCREENS = [["Forest", -121.8, 82.2, -136.5, 67.5], ["Mountain", -121.6, 82.3, -136.4, 67.6], ["Cloud", -126, 91.1, -145.3, 72.1], ["Cosmetics", -131.6, 71.4, -118.3, 84.7], ["Canyon", -128.7, 77.3, -129.3, 77.2], ["Cave", -125.6, 99.5, -153.8, 71.3], ["", -121.7, 82.1, -132, 67.5]];
// the buttons by where they are in their row: our word, our letter. report and toxicity share a place, only one of them is there at a time
var LB_WORDS = [[6.6, "MUTE", "M"], [32.5, "HATE", "H"], [47.5, "REPORT", "R"], [62.1, "CHEAT", "C"], [76.9, "CANCEL", "X"]];
var LB = { list: [], at: 0, scan: 0, look: null, font: null, fonts: {}, mats: null, cap: null, shape: null, field: null };

function lbFontLoad(name) {   // the engine can read a font file, only the C# way there was stripped
    try {
        var f = name === "Menu" ? ftFont() : null;
        if (name !== "Menu") {
            f = keep(tryClass(["UnityEngine.Font"], [img("UnityEngine.TextRenderingModule"), core()]).alloc());
            icall("Font::Internal_CreateFontFromPath", "void", ["pointer", "pointer"])(f.handle, Il2Cpp.string(LB_FONTS[name]).handle);
            if (alive(f)) f.method("set_hideFlags").invoke(32);
        }
        if (alive(f)) return f;
        throw new Error("empty");
    } catch (e) { log("board font " + name + ": " + e); notify("The " + name + " font doesn't work here, using the game's", 4, "warn", "Leaderboards"); return null; }
}
function lbFont(b) {
    if (p.lbFont !== "Game" && LB.fonts[p.lbFont] === undefined) LB.fonts[p.lbFont] = lbFontLoad(p.lbFont);
    return LB.fonts[p.lbFont] || b.font;
}
// a key cap as big as the game's cube: darker sides, a slope lit from above, a flat front looking at -z. back to front, the shader has no depth of its own
function lbCap(shape) {
    var s = LB_SHAPES[shape], pts = [], v = [], idx = [], col = [];
    if (Array.isArray(s)) pts = ftRound(s[0], s[1], s[2]);
    else for (var i = 0; i < 48; i++) { var a = Math.PI / 2 - i * Math.PI / 24, r = s(a); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    var n = pts.length, ring = function (k, z, shade) { pts.forEach(function (q) { var c = shade(q[1] * 2); v.push([q[0] * k, q[1] * k, z]); col.push([c, c, c, 1]); }); };
    var front = function (y) { return 0.93 + 0.05 * y; }, slope = function (y) { return 0.76 + 0.24 * y; }, side = function (y) { return 0.5 + 0.12 * y; };
    ring(0.86, -0.5, front); ring(0.86, -0.5, slope); ring(1, -0.42, slope); ring(1, -0.42, side); ring(1, 0.05, side);
    v.push([0, 0, -0.5]); col.push([0.93, 0.93, 0.93, 1]);
    [3, 1].forEach(function (q) { for (var j = 0; j < n; j++) { var k = (j + 1) % n; idx.push(q * n + j, (q + 1) * n + j, (q + 1) * n + k, q * n + j, (q + 1) * n + k, q * n + k); } });
    for (var m = 0; m < n; m++) idx.push(5 * n, m, (m + 1) % n);
    return { v: v, i: idx, c: col };
}
function lbButtonLook() {
    if (p.lbBtn === "Original") return;
    if (!LB.mats) { lmK(); LB.mats = [skMat(2990), skMat(2990)]; LB.cap = keep(LM.M.alloc()); LB.cap.method(".ctor", 0).invoke(); LB.cap.method("set_hideFlags").invoke(32); }
    [p.lbBtnOff, p.lbBtnOn].forEach(function (c, i) { LB.mats[i].method("set_color").invoke(c.slice(0, 3).concat(1)); });
    if (LB.shape !== p.lbBtn) { LB.shape = p.lbBtn; var g = lbCap(p.lbBtn); skMesh(LB.cap, g.v, g.i, g.c); }
}
// what a row is made of, looked up once per row
function lbLine(b, L) {
    var key = L.handle.toString();
    if (b.rows[key]) return b.rows[key];
    var c = b.rows[key] = { refs: [], btns: [], ours: false, sw: null }, mute = fieldOf(L, ["muteButton"]), sw = fieldOf(L, ["playerSwatch"]);
    c.L = skHold(c.refs, L);
    if (alive(sw)) { c.sw = skHold(c.refs, sw); skHide(sw, true); }
    lmK();
    if (alive(mute)) compsIn(L, mute.class).forEach(function (q) {
        var go = q.method("get_gameObject").invoke(), x = X(tr(q).method("get_localPosition").invoke())[0], mf = goComp(go, LM.MF), r = goComp(go, LM.MR);
        var at = LB_WORDS.map(function (w) { return Math.abs(w[0] - x); }), i = at.indexOf(Math.min.apply(null, at));
        if (!mf || !r || at[i] > 5) return;
        var o = { q: skHold(c.refs, q), go: skHold(c.refs, go), mf: skHold(c.refs, mf), r: skHold(c.refs, r), i: i, mesh: mf.method("get_sharedMesh").invoke(), mats: [q.field("offMaterial").value, q.field("onMaterial").value] };
        [o.mesh].concat(o.mats).forEach(function (m) { if (alive(m)) skHold(c.refs, m); });
        c.btns.push(o);
    });
    return c;
}
function lbButtons(c, ours) {   // the game picks the material itself, so on and off keep working
    c.btns.forEach(function (o) {
        if (!alive(o.q)) return;
        var m = ours ? LB.mats : o.mats;
        if (c.ours !== ours) { o.mf.method("set_sharedMesh").invoke(ours ? LB.cap : o.mesh); o.q.field("offMaterial").value = m[0]; o.q.field("onMaterial").value = m[1]; }
        o.r.method("set_sharedMaterial").invoke(m[o.q.field("isOn").value ? 1 : 0]);
    });
    c.ours = ours;
}
function lbBoardOf(sp) {   // renamed copies: the field that holds something with a boardText
    if (LB.field === null) {
        LB.field = "";
        sp.class.fields.forEach(function (f) { if (!f.isStatic && !LB.field && opt(function () { return !!sbfField(f.type.class, "boardText"); }, false)) LB.field = f.name; });
        if (!LB.field) log("leaderboards: no board on " + sp.class.name);
    }
    return LB.field ? sp.field(LB.field).value : null;
}
function lbFind() {
    if (LB.K === undefined) LB.K = tryClass(["GorillaScoreboardSpawner"]);
    var arr = findAll(LB.K), seen = {};
    for (var i = 0; arr && i < arr.length; i++) {
        var sp = new Il2Cpp.Object(arr.get(i).handle), o = lbBoardOf(sp);
        if (!alive(o)) continue;
        var key = o.handle.toString(); seen[key] = 1;
        if (LB.list.some(function (b) { return b.key === key; })) continue;
        var text = o.field("boardText").value, btn = o.field("buttonText").value, name = str(tr(sp).method("get_name").invoke()), refs = [];
        if (!alive(text) || !alive(btn)) continue;
        var font = hasM(text.class, "set_resizeTextForBestFit") ? text.method("get_font").invoke() : null;
        LB.list.push({ key: key, refs: refs, o: skHold(refs, o), text: skHold(refs, text), btn: skHold(refs, btn), font: alive(font) ? skHold(refs, font) : null, bad: !alive(font), at: pos3(text), d: 1e9, rows: {}, root: null, job: null, next: 0, paint: true,
            y0: Number(o.field("startingYValue").value), pitch: Number(o.field("lineHeight").value) || 14, scr: LB_SCREENS.filter(function (q) { return name.indexOf(q[0]) >= 0; })[0] });
    }
    LB.list = LB.list.filter(function (b) { if (seen[b.key] && alive(b.o)) return true; lbOff(b); return false; });
}
function lbPlate(b) {
    var q = b.scr, w = q[2] - q[1] + 2, h = q[4] - q[3] + 2, x = (q[1] + q[2]) / 2, y = (q[3] + q[4]) / 2, c = p.lbWallCol.slice(0, 3), o = b.root;
    if (p.lbWall !== "Original") skFade(o, x, y, w, h, p.lbWall === "Custom" ? [c, c.map(function (n) { return n * 0.4; })] : COMP_WALLS[p.lbWall] || COMP_WALLS.Night);
    if (o.plate) ftActive(o.plate, p.lbWall !== "Original");
    if (p.lbEdge) skBox(o, "edge", 1, x, y, w - 7, h - 7, 7, p.lbAccent.slice(0, 3).concat(0.85), 0.9);
    if (o.edge) ftActive(o.edge, p.lbEdge);
    for (var k in b.rows) lbButtons(b.rows[k], p.lbBtn !== "Original");
}
function lbReadable(c) { var l = c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, f = l < 0.42 ? (0.42 - l) / (1 - l) : 0; return c.map(function (n) { return n + (1 - n) * f; }); }   // dark red and brown names, lighter
function lbRow(b, i) {
    var ls = b.o.field("lines").value;
    if (i >= Number(ls.method("get_Count").invoke())) return;   // rows are read one per frame: someone left since the job started
    var L = ls.method("get_Item").invoke(i);
    if (!alive(L)) return;
    var pl = fieldOf(L, ["linePlayer"]);
    if (!alive(pl) || !L.method("get_gameObject").invoke().method("get_activeInHierarchy").invoke()) return;
    var c = lbLine(b, L), rig = fieldOf(L, ["playerVRRig"]), at = Math.round((b.y0 - X(tr(L).method("get_localPosition").invoke())[1]) / b.pitch);
    if (at < 0 || at > 19) return;
    if (p.lbBtn !== "Original" && !c.ours) lbButtons(c, true);
    if (!alive(rig)) rig = rigOf(pl);
    var there = alive(rig), e = { tagged: isTagged(pl), role: opt(function () { return modeRole(pl); }, null), col: there ? opt(function () { return rigColor(rig); }, null) : null }, bits = [], has = !!(e.role && e.role.txt);
    var me = actor(pl) === actor(localP()), on = c.btns.filter(function (o) { return alive(o.go) && o.go.method("get_activeSelf").invoke(); });
    if (p.lbStatus && (has || e.tagged)) bits.push("<color=" + ftHex(has ? e.role.col : [1, 0.4, 0.4]) + ">" + (has ? e.role.txt : "TAGGED") + "</color>");
    if (p.lbHost && opt(function () { return !!pl.method("get_IsMasterClient").invoke(); }, false)) bits.push("HOST");
    if (p.lbDist && there && !me) bits.push(Math.round(len3(sub3(rigBody(rig), pos3(G.head)))) + "M");
    if (p.lbCode && there) bits.push(opt(function () { var q = rig.field("playerColor").value; return ["r", "g", "b"].map(function (k) { return Math.round(Number(q.field(k).value) * 9); }).join(" "); }, "?"));
    b.job.rows[at] = { name: pname(pl).replace(/[<>\n]/g, "").slice(0, 16).toUpperCase(), col: lbReadable(ftCol(p.lbNameCol, p.lbNameCustom, rig, e)), card: ftCol(p.lbStatus && (has || e.tagged) ? "Status" : "Their Colour", null, rig, e), bits: bits,
        words: on.map(function (o) { return o.i; }) };
}
function lbDraw(b) {
    var J = b.job, o = b.root, size = p.lbSize / 100, h = Math.min(12.5 * size, b.pitch * 1.05), last = J.rows.length, words = p.lbBtnText === "Words", info = p.lbStatus || p.lbHost || p.lbDist || p.lbCode;
    var each = function (fn) { var out = []; for (var i = 0; i < last; i++) out.push(J.rows[i] ? fn(J.rows[i]) : ""); return out.join("\n"); }, grey = "<color=#a6aac0>";
    var col = function (name, mid, x, y, z, hh, max, txt) { skBlock(o, name, mid, x, y, z, hh, b.pitch, max, /[^\n]/.test(txt) ? txt : ""); };
    o.font = lbFont(b);
    var head = csPlain(str(b.text.method("get_text").invoke())).split("\n")[0].replace(/[<>]/g, "").replace(/ {2,}/g, "  ").trim();
    col("head", false, -110, 57.5, -0.4, 11.5 * size, 185, "<color=" + ftHex(p.lbAccent) + ">" + head + "</color>");
    col("player", false, -109, 46.5, -0.4, 7.5 * size, 60, grey + "PLAYER</color>"); col("infoT", true, -31, 46.5, -0.4, 7.5 * size, 24, info ? grey + "INFO</color>" : "");
    col("muteT", true, 6.6, 46.5, -0.4, 7.5 * size, 22, words ? "" : grey + "MUTE</color>"); col("reportT", true, 47.5, 46.5, -0.4, 7.5 * size, 26, words ? "" : grey + "REPORT</color>");
    col("names", false, -109, b.y0, -0.4, h, info ? 63 : 87, each(function (r) { return "<color=" + ftHex(r.col) + ">" + r.name + "</color>"; }));
    // the info goes where the colour square was: alone in the middle of its row, or in two small lines
    var part = function (which) { return each(function (r) { var n = r.bits.length, k = Math.ceil(n / 2); return (n < 2 ? which === 2 ? r.bits : [] : which === 0 ? r.bits.slice(0, k) : which === 1 ? r.bits.slice(k) : []).join(" "); }); };
    [[0, 3.1], [1, -3.1], [2, 0]].forEach(function (q) { col("info" + q[0], true, -31, b.y0 + q[1], -0.4, 6.8 * size, 24, info ? part(q[0]) : ""); });
    lbRows(b, J);
    var k = p.lbBtnOff, ink = k[0] * 0.3 + k[1] * 0.59 + k[2] * 0.11 > 0.5 || p.lbBtn === "Original" ? "<color=#17131f>" : "<color=#ffffff>";
    LB_WORDS.forEach(function (w, i) {
        col("b" + i, true, w[0], b.y0, -6.5, words ? 4.6 : 9, 10.6, p.lbBtnText === "None" ? "" : each(function (r) {
            if (r.words.indexOf(i) < 0) return "";
            return ink + (i === 2 && r.words.indexOf(1) >= 0 ? words ? "TOXIC" : "T" : w[words ? 1 : 2]) + "</color>";
        }));
    });
}
function lbRows(b, J) {
    var s = p.lbRows, v = [], idx = [], col = [], h = b.pitch * 0.88, key = JSON.stringify([s, J.rows.map(function (r) { return r && r.card.map(function (n) { return n.toFixed(2); }); })]);
    if (b.rowsKey === key) return;
    b.rowsKey = key;
    var add = function (x, y, w, hh, r, c) { var g = ftGeo(w, hh, r, 0), n = v.length; g.v.forEach(function (q) { v.push([q[0] + x, q[1] + y, 0]); col.push(c); }); g.i.forEach(function (i) { idx.push(n + i); }); };
    J.rows.forEach(function (r, i) {
        var y = b.y0 - b.pitch * i;
        if (s.indexOf("Cards") === 0) add(-19.5, y, 191, h, h * 0.28, r.card.concat(0.17));
        if (s === "Stripes" && i % 2 === 0) add(-19.5, y, 191, b.pitch, 1, [1, 1, 1, 0.08]);
        if (s.indexOf("Bars") >= 0) add(-112, y, 1.9, h * 0.62, 0.95, r.card.concat(1));
    });
    var o = b.root.rowsM || ftPart(b.root, "rowsM", 3, skMat(2985));
    o.t.method("set_localPosition").invoke([0, 0, -0.2]);
    skMesh(o.mesh, v, idx, col);
}
function lbOff(b) {   // the game's board as it was. every bit on its own: some of it can be gone already
    var tryDo = function (fn) { try { fn(); } catch (e) {} };
    if (alive(b.o)) [b.text, b.btn].forEach(function (t) { tryDo(function () { skHide(t, false); }); });
    for (var k in b.rows) (function (c) {
        tryDo(function () { if (c.ours) lbButtons(c, false); });
        tryDo(function () { if (alive(c.sw)) skHide(c.sw, false); });
        c.refs.forEach(refFree);
    })(b.rows[k]);
    skFree(b.root); b.root = null; b.rows = {}; b.job = null;
    b.refs.forEach(refFree); b.refs = [];
}
function lbClear() { LB.list.forEach(lbOff); LB.list = []; LB.look = null; LB.at = LB.scan = 0; }
// one small piece of work, true when there was one
function lbWork(b, now) {
    if (b.bad || b.d > 60) return false;
    if (!alive(b.o) || !alive(b.text)) { LB.scan = 0; return false; }
    try {
        if (!b.root) { b.root = skRoot(tr(b.o), [0, 0, 0], b.font); return true; }
        if (b.paint) { b.paint = false; b.rowsKey = ""; lbPlate(b); return true; }
        if (b.job) {
            if (b.job.i < b.job.n) { lbRow(b, b.job.i++); return true; }
            lbDraw(b); b.job = null; b.next = now + 500;
            skHide(b.text, true); skHide(b.btn, true);
            return true;
        }
        if (b.drawn && (b.d > 20 || now < b.next)) return false;
        b.drawn = true; b.job = { i: 0, n: Number(b.o.field("lines").value.method("get_Count").invoke()), rows: [] };
        for (var k in b.rows) if (!alive(b.rows[k].L)) { b.rows[k].refs.forEach(refFree); delete b.rows[k]; }   // players who left
    } catch (e) { b.bad = true; log("leaderboard: the game's own stays: " + e); lbOff(b); }
    return true;
}
function lbStep(now) {
    if (!p.lbOn) { if (LB.list.length) lbClear(); return; }
    if (now >= LB.at) {
        LB.at = now + 250;
        var look = LB_LOOK.map(function (k) { return String(p[k]); }).join("|");
        if (look !== LB.look) { LB.look = look; lbButtonLook(); LB.list.forEach(function (b) { b.paint = true; b.drawn = false; }); }
        if (now >= LB.scan) { LB.scan = now + 2000; lbFind(); }
        var head = pos3(G.head);
        LB.list.forEach(function (b) { b.d = len3(sub3(b.at, head)); });
    }
    for (var i = 0; i < LB.list.length; i++) if (lbWork(LB.list[i], now)) return;
}

// ---- scoreboard info: tags after each name on every scoreboard line (local only). fps / flags come from the Player
// Inspector, which runs while this is on
var BI = { at: 0, set: {}, fonts: {}, fontFail: {} };
var BOARD_FONT_RX = { Thin: /thin|light/i, Condensed: /condensed|narrow/i, Mono: /mono|courier/i };
function boardFontGet(name) {
    if (!BOARD_FONT_RX[name] || BI.fontFail[name]) return null;
    var c = BI.fonts[name];
    if (c && alive(c.target)) return c.target;
    try {
        var F = tryClass(["UnityEngine.Font"], [img("UnityEngine.TextRenderingModule"), core()]);
        if (!F) throw new Error("no Font class");
        var names = F.method("GetOSInstalledFontNames").invoke(), pick = null;
        for (var i = 0; names && i < names.length && !pick; i++) { var n = str(names.get(i)); if (BOARD_FONT_RX[name].test(n) && !/italic/i.test(n)) pick = n; }
        if (!pick) throw new Error("no " + name + " font on this headset");
        var m = F.methods.filter(function (x) { return x.name === "CreateDynamicFontFromOSFont" && x.parameterCount === 2 && x.parameters[0].type.name === "System.String"; })[0];
        var font = m.invoke(Il2Cpp.string(pick), 32);
        if (!alive(font)) throw new Error("font create failed");
        BI.fonts[name] = font.ref(false);
        log("board font " + name + " = " + pick);
        return font;
    } catch (e) { BI.fontFail[name] = true; log("board font " + name + ": " + e.message); notify("Name Font " + name + ": " + e.message, 4, "error", "Scoreboard"); return null; }
}
// UI.Text only; TMP lines just get the tag size
function boardStyle(t, e) {
    var g = function (n) { return t.method(n).invoke(); }, s = function (n, v) { t.method(n).invoke(v); };
    if (!e.orig) { var f0 = g("get_font"); e.orig = { font: alive(f0) ? f0.ref(false) : null, size: g("get_fontSize"), fit: g("get_resizeTextForBestFit"), min: g("get_resizeTextMinSize"), max: g("get_resizeTextMaxSize") }; }
    var o = e.orig, f = boardFontGet(p.boardFont) || (o.font && o.font.target);
    if (alive(f)) s("set_font", f);
    s("set_resizeTextForBestFit", p.boardFit || o.fit);
    s("set_resizeTextMinSize", p.boardFit ? Math.max(1, Math.round(o.size * 0.4)) : o.min);
    s("set_resizeTextMaxSize", p.boardFit ? o.size : o.max);
}
function boardBtns(o, e) {
    if (!e.btns) {
        e.btns = [];
        ["muteButton", "reportButton", "speakerIcon"].forEach(function (n) {
            var b = opt(function () { return fieldOf(o, [n]); }, null);
            if (!alive(b)) return;
            var t = tr(b);
            e.btns.push({ t: t.ref(false), s: X(t.method("get_localScale").invoke()) });
        });
    }
    e.btns.forEach(function (b) { var t = b.t.target; if (alive(t)) t.method("set_localScale").invoke(mul3(b.s, p.boardBtnSize)); });
}
// master fight tracker for the board: samples who's master every 100 ms; a player who gains master 3+ times in 30 s
// is running always master / master spam and gets a mark (master leaving hands it over once, that never counts)
var MW = { at: 0, last: -1, gains: {} };
function masterWatch(now) {
    if (!p.boardInfo || !p.boardMaster || !inRoom()) { MW.last = -1; return; }
    if (now - MW.at < 100) return; MW.at = now;
    var mc = opt(function () { return Number(room().method("get_MasterClientId").invoke()); }, -1);
    if (mc > 0 && MW.last > 0 && mc !== MW.last) (MW.gains[mc] = MW.gains[mc] || []).push(now);
    MW.last = mc;
}
function masterFighter(a, now) { var g = MW.gains[a]; if (!g) return false; MW.gains[a] = g = g.filter(function (x) { return now - x < 30000; }); return g.length >= 3; }
function boardStep(now) {
    if (!p.boardInfo) { if (Object.keys(BI.set).length) boardOff(); return; }
    if (now - BI.at < 500 || !sbfSetup()) return;
    BI.at = now;
    var me = opt(function () { return actor(localP()); }, -2), objs = findAll(SBF.k), style = p.boardFont + "|" + p.boardFit;
    for (var i = 0; objs && i < objs.length; i++) safe("board line", function () {
        var o = new Il2Cpp.Object(objs.get(i).handle), pl = fieldOf(o, ["linePlayer"]), t = fieldOf(o, ["playerName"]);
        if (!alive(pl) || !alive(t) || !hasM(t.class, "set_text")) return;
        var key = t.handle.toString(), e = BI.set[key];
        if (!e) e = BI.set[key] = { ref: t.ref(false), pl: pl.ref(false), orig: null, style: "" };
        else { try { e.pl.free(); } catch (er) {} e.pl = pl.ref(false); }
        var isUI = hasM(t.class, "set_resizeTextForBestFit");
        if (isUI && e.style !== style) { boardStyle(t, e); e.style = style; }
        if (e.btnS !== p.boardBtnSize) { boardBtns(o, e); e.btnS = p.boardBtnSize; }
        var a = actor(pl), base = pname(pl), st = ins.by[a], tags = [];
        if (p.boardIt && opt(function () { return isTagged(pl); }, false)) tags.push("<color=#ff5a5a>IT</color>");
        if (p.boardMaster && opt(function () { return !!pl.method("get_IsMasterClient").invoke(); }, false)) tags.push("<color=#ffe45c>M</color>");
        if (p.boardMaster && masterFighter(a, now)) tags.push("<color=#ff9a3c>M-FIGHT</color>");
        var fps = a === me ? CP.fps : st ? st.fps : null;
        if (p.boardFps && fps !== null && fps !== undefined) tags.push(Math.round(fps) + "fps");
        if (p.boardFlags && st && st.flags.length) tags.push("<color=#ff7ac8>!" + st.flags.length + " " + String(st.flags[0][0]).slice(0, 18) + "</color>");
        var sz = isUI ? "<size=" + Math.max(1, Math.round((e.orig ? e.orig.size : opt(function () { return t.method("get_fontSize").invoke(); }, 20)) * p.boardTagSize)) + ">" : "<size=" + Math.round(p.boardTagSize * 100) + "%>";
        var txt = tags.length ? base + " " + sz + tags.join(" ") + "</size>" : base;
        if (str(t.method("get_text").invoke()) !== txt) t.method("set_text").invoke(Il2Cpp.string(txt));
    });
}
function boardOff() {
    for (var k in BI.set) {
        var e = BI.set[k];
        try {
            var t = e.ref.target, pl = e.pl.target;
            if (alive(t) && alive(pl)) t.method("set_text").invoke(Il2Cpp.string(pname(pl)));
            if (alive(t) && e.orig) {
                var of = e.orig.font && e.orig.font.target;
                if (alive(of)) t.method("set_font").invoke(of);
                t.method("set_resizeTextForBestFit").invoke(e.orig.fit);
                t.method("set_resizeTextMinSize").invoke(e.orig.min);
                t.method("set_resizeTextMaxSize").invoke(e.orig.max);
            }
        } catch (er) {}
        (e.btns || []).forEach(function (b) { try { var bt = b.t.target; if (alive(bt)) bt.method("set_localScale").invoke(b.s); b.t.free(); } catch (er) {} });
        try { e.ref.free(); e.pl.free(); if (e.orig && e.orig.font) e.orig.font.free(); } catch (er) {}
    }
    BI.set = {};
}

// every 30 s while the plugin's frame cost is noticeable: average ms per frame, player count and the heaviest steps
var perfLogAt = 0;
function perfLogStep() {
    var now = Date.now(); if (now - perfLogAt < 30000 || perfHist.length < 60) return;
    perfLogAt = now;
    var avg = perfHist.reduce(function (a, b) { return a + b; }, 0) / perfHist.length;
    if (avg < 2) return;
    var top = Object.keys(perf).filter(function (k) { return k !== "perf log"; }).sort(function (a, b) { return perf[b].avg - perf[a].avg; }).slice(0, 8);
    log("perf: " + avg.toFixed(1) + " ms/frame, " + opt(function () { return rigsNow().list.length; }, "?") + " other rigs; " + top.map(function (k) { return k + " " + perf[k].avg.toFixed(1) + " (max " + perf[k].max + ")"; }).join(", "));
}
// GorillaComputer.OnReturnCurrentVersion on a server version mismatch calls GeneralFailureMessage, which (WrongVersion()
// inlined, so no hook point) sets PNC wrongVersion + currentState = WrongVersion; that state's handler drops every join event
var verDiag = { hooked: false, last: "", at: 0 };
// shortcut: diagnostics for the unfinished bypass (logs gate/auth calls + state changes), drop once joins work
function verDiagStep(c) {
    if (!verDiag.hooked) {
        verDiag.hooked = true;
        var at = function (klass, name, argc) {
            var m = klass && findM(klass, name, argc);
            if (!m) { log("version gate: no " + name + " to watch"); return; }
            var prev = "";
            Interceptor.attach(m.virtualAddress, function (args) {
                // ProcessState also runs from FixedUpdate: only log when (event, state) changes
                var msg = name + (name === "ProcessState" ? " event " + args[1].toInt32() : "") + " called (pnc " + verDiag.last + ")";
                if (msg !== prev) { prev = msg; log("version gate: " + msg); }
            });
        };
        at(C.Computer, "GeneralFailureMessage", 1);
        at(C.Computer, "OnReturnCurrentVersion", 1);
        var pfa = tryClass(["GorillaNetworking.PlayFabAuthenticator", "PlayFabAuthenticator"]);
        at(pfa, "RequestPhotonToken", 1);
        at(pfa, "AuthenticateWithPhoton", 1);
        at(pfa, "OnPlayFabError", 1);
        var od = findM(C.PNC, "OnDisconnected", 1);
        if (od) Interceptor.attach(od.virtualAddress, function (args) { log("version gate: photon disconnected, cause " + args[1].toInt32()); });
        at(C.PNC, "ProcessState", 1);
    }
    var cur = opt(function () { return c.field("currentState").value + "/" + c.field("wrongVersion").value; }, "?") + " photon " + netState();
    if (cur !== verDiag.last) { log("version gate: pnc state/wrongVersion " + cur); verDiag.last = cur; }
}
function verGateStep() {
    var now = Date.now();
    if (!p.verBypass || !C.PNC || now - verDiag.at < 100) return;
    verDiag.at = now;
    var c = staticInstance(C.PNC); if (!alive(c)) return;
    verDiagStep(c);
    var st = opt(function () { return c.field("currentState").value; }, null);
    // enum fields read back as their name here, not the number: ConnectionState 1 = WrongVersion
    if (String(st) !== "WrongVersion" && Number(st) !== 1) return;
    opt(function () { c.field("wrongVersion").value = false; });
    // the gate usually fires before AuthenticateWithPhoton's ProcessState(Initialize), and WrongVersion's handler
    // swallowed that event, so Photon never starts: go back to Initialization (0) and replay it once auth values exist
    // bridge throws "expected a pointer" writing a number into this enum field: write the int raw
    c.handle.add(c.field("currentState").offset).writeS32(0);
    var auth = opt(function () { return pn("get_AuthValues"); }, null);
    if (alive(auth)) {
        try {
            // enum parameter hits the same bridge write error: call ProcessState(this, Initialize = 0, method) natively
            var ps = findM(C.PNC, "ProcessState", 1);
            new NativeFunction(ps.virtualAddress, "void", ["pointer", "int", "pointer"], BOT_NF)(c.handle, 0, ps.handle);
            log("version gate: cleared, replayed Photon connect");
        }
        catch (e) { log("version gate: cleared, connect replay failed: " + e); }
    } else log("version gate: cleared, waiting for the game's Photon login");
}
onFrame(function () {
    perfHist.push(perfTick); perfTick = 0; if (perfHist.length > 120) perfHist.shift();
    safe("perf log", perfLogStep);
    safe("playfab", pfTick);
    safe("mothership", msTick);
    safe("version gate", verGateStep);
    if (!init()) return;
    if (BOT.list.length || BOT.pending) safe("bots", botsTick);
    safe("tracker", function () { trkTick(Date.now()); });
    safe("scoreboard fix", sbfStep);
    safe("quiet logs", quietLogsStep);
    if (!alive(G.player) || !alive(G.tagger)) { G.ok = false; G.reloaded = true; return; }
    var now = Date.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    var rk = roomKey();
    if (G.reloaded) { G.reloaded = false; onRoomChange(now); safe("scene reset", sceneReset); }
    if (rk !== trans.key) { var first = trans.key === null; trans.key = rk; if (!first) onRoomChange(now); }
    // Photon's connection state (leaving / connecting / joining / joined): any change pauses everything for a moment,
    // since the game is tearing down and spawning rigs, views and maps then
    if (now - trans.stAt > 200) {
        trans.stAt = now;
        // the getter hands back an enum wrapper: compare it as text (Number() of it is NaN, which never equals itself
        // and kept the plugin paused forever in v2.6)
        var st = opt(function () { return String(pn("get_NetworkClientState")); }, "?");
        // only joining / being in a room pauses: out of a room Photon can cycle states for ages (reconnects, lobby)
        if (st !== trans.st) { if (trans.st !== undefined && (rk !== "none" || /join/i.test(st))) trans.quietUntil = Math.max(trans.quietUntil, now + 3000); trans.st = st; }
    }
    if (now < trans.quietUntil) {
        // the native filter counts until this resets it: without it the whole pause counted as one second and blocked normal players
        if (FB.dlg) safe("flood block", function () { fbNativeSync(now); });
        // own-body movement is safe while the room tears down / spawns; network and scene scans wait
        if (rk === "none") { safe("extras any", function () { extrasAnyStep(now, dt); }); safe("move+", function () { moveExtraStep(dt); }); safe("move", function () { movementStep(dt); }); }
        safe("silhouettes", ghostsHide); return;
    }
    safe("auto rejoin", function () { rejoinStep(now); });
    safe("lobby hop", function () { hopStep(now); });
    // not fully in a room (lobby, leaving, joining): only local stuff runs. Network spam during a join was the
    // second-join freeze (projectile spam kept firing at a game manager that was being torn down)
    safe("extras any", function () { extrasAnyStep(now, dt); });
    safe("echo back", echoBack);
    safe("materials", function () { matStep(now); });
    safe("size", function () { sizeStep(now); });
    safe("holdables", function () { hkStep(now); });
    safe("void save", function () { voidStep(now); });
    safe("surface boost", function () { surfStep(now); });
    safe("computer", function () { compStep(now, dt); });
    safe("menu users", function () { hereStep(now); });
    safe("event listener", function () { evStep(now); });
    safe("shirts", function () { gshStep(now); });
    safe("board", function () { boardStep(now); });
    safe("leaderboards", function () { lbStep(now); });
    safe("watch hud", function () { watchStep(now); });
    // local only (own rig / map / cosmetics): run in the lobby too, no room needed
    safe("flood block", function () { fbStep(now); });
    safe("rigmods", function () { rigModStep(now); });
    safe("below", belowStep);
    safe("tryon", function () { tryOnStep(now); });
    safe("keepunl", function () { keepUnlockedStep(now); });
    safe("audio fix", function () { audioStep(now); });
    safe("season", function () { ssApply(false); });
    safe("snowballs", function () { snowStep(now); });
    safe("sky", function () { skyStep(now); });
    safe("all maps", function () { allMapsStep(now); });
    safe("collider view", function () { colStep(now); });
    safe("wireframe", function () { wireStep(now); });
    safe("heat map", function () { heatStep(now); });
    if (rk === "none") {
        safe("move+", function () { moveExtraStep(dt); });
        safe("move", function () { movementStep(dt); });
        gx.rigPrev = null;
        safe("silhouettes", function () { ghostStep(now); });
        return;
    }
    safe("info", function () { infoStep(now); });
    safe("talk card", function () { cardTalkStep(now); });
    safe("gorillanot", function () { gnStep(now); });
    if (p.repLog) safe("report log", repHook);
    safe("record", function () { recTick(now); });
    safe("extras room", function () { extrasRoomStep(now, dt); });
    safe("tagqueue", tagQueueStep);
    safe("spam", function () { spamStep(now); });
    safe("gun", function () { gunStep(now); });
    safe("tag gun", function () { tagGunStep(now, gun.lock); });
    safe("proj", function () { projStep(now); });
    safe("modes", function () { modesStep(now); });
    safe("tracers", tracerStep);
    safe("name cycle", function () { nameStep(now); });
    safe("rename all", function () { renameAllStep(now); });
    safe("angel", function () { angelStep(now); });
    safe("echo", function () { echoStep(now); });
    safe("drift", function () { driftStep(now); });
    safe("dead stays", function () { deadStep(now); });
    safe("master watch", function () { masterWatch(now); });
    safe("always master", function () { alwaysMasterStep(now); });
    safe("shield", function () { shieldStep(now); });
    safe("protection", function () { guardStep(now); });
    safe("lag detector", function () { lagDetStep(now); });
    safe("move+", function () { moveExtraStep(dt); });
    safe("move", function () { movementStep(dt); });
    safe("silhouettes", function () { ghostStep(now); });
    if (now - afkAt > 5000) { afkAt = now; afkStep(); }
});

// the cleanup below switches settings off to undo them: remember yours, or turning the plugin off / reloading it wipes them
var keepSet = {};
onDisable(function () { for (var k in p) keepSet[k] = p[k]; });
onDisable(function () {
    try { replayStop("plugin off"); } catch (e) {}
    try { botsStop("plugin off"); } catch (e) {}
    try { if (TRK.b) botStop(TRK.b, "off"); } catch (e) {}
    try { REC.on = false; recFree(); } catch (e) {}
    try { sbfOff(); } catch (e) {}
    try { if (QL.applied) { p.quietLogs = false; quietLogsStep(); } } catch (e) {}
    try { guardOff(); } catch (e) {}
    try { lagDetOff(); } catch (e) {}
    try { evOff(); } catch (e) {}
    try { gshClear(); } catch (e) {}
    try { fbOff(); } catch (e) {}
    try { unpark(); } catch (e) {}
    try { p.tracers = false; tracerStep(); } catch (e) {}
    try { espClear(); heatOff(); colOff(); wireOff(); if (TRK.iv) { clearInterval(TRK.iv); TRK.iv = null; } } catch (e) {}
    try { pvFree(); } catch (e) {}
    try { if (G.ok) { p.nameCycle = false; nameStep(Date.now()); } } catch (e) {}
    try { if (G.ok) { p.bigTryOn = false; tryOnStep(Date.now()); } } catch (e) {}
    try { if (G.ok) { p.headMod = "Off"; p.noHands = false; rigModStep(Date.now()); if (rg.below) modRigs().forEach(function (r) { r.method("set_enabled").invoke(true); }); } } catch (e) {}
    try { gunPlatsClear(); } catch (e) {}
    try { pearlKill(); } catch (e) {}
    try { ghostsClear(); } catch (e) {}
    try { if (G.ok) extrasOff(); } catch (e) {}
    if (!G.ok) return;
    try { if (SZ.on) sizeOff(); } catch (e) {}
    try { voidOff(); surfOff(); compOff(false); boardOff(); } catch (e) {}
    try { lbClear(); } catch (e) {}
    try { if (mv.platL) C.UObject.method("Destroy", 1).invoke(mv.platL); if (mv.platR) C.UObject.method("Destroy", 1).invoke(mv.platR); } catch (e) {}
    try { if (mv.clip) setColliders(true); } catch (e) {}
    try { if (mv.rigOff) modRigs().forEach(function (r) { r.method("set_enabled").invoke(true); }); } catch (e) {}
    try { if (mv.speed) { G.player.field("maxJumpSpeed").value = G.base.maxJump; G.player.field("jumpMultiplier").value = G.base.jump; } } catch (e) {}
    try { if (mv.armNow !== 1) armsTo(1); } catch (e) {}
    try { if (mv.tagReach) { if (G.base.tagDist !== null) G.tagger.field("maxTagDistance").value = G.base.tagDist; if (G.base.tagCool !== null) G.tagger.field("tagCooldown").value = G.base.tagCool; } } catch (e) {}
});

onDisable(function () { for (var k in keepSet) p[k] = keepSet[k]; });

function rpcHas(klass, name) { return klass && hasM(klass, name) ? name : null; }
var plPick = { a: -1, r: { v: 0 } };
plugin.topBar(function (ui) {
    if (!G.ok || !inRoom()) return;
    if (ui.button("Disconnect##gtc_dc")) run(photonDisconnect);
});
function rigTree(ui, pick, roots) {
    var hit = ui.objectTree("Players##rigtree", roots, pick);
    if (!hit) { ui.textDisabled("open a player, then pick an object, component or value"); return; }
    var shown = !!hit.object.method("get_activeSelf").invoke();
    ui.text(hit.field ? hit.component.class.name + "." + hit.field : hit.name);
    if (ui.button(shown ? "Hide For Me##rigtree" : "Show##rigtree")) hit.object.method("SetActive").invoke(!shown);
    if (hit.component && !hit.field && hit.component.tryMethod("get_enabled", 0)) {
        var on = !!hit.component.method("get_enabled", 0).invoke();
        ui.sameLine(); if (ui.button(on ? "Turn Component Off##rigtree" : "Turn Component On##rigtree")) hit.component.method("set_enabled", 1).invoke(!on);
    }
    ui.sameLine(); if (ui.button("Copy Name##rigtree")) { ui.setClipboard(pick.v); notify("copied"); }
}
// live tree of everyone in the room: rigs, their components, the values inside them, child objects
var rigPick = { v: "" };
function playerTree(ui) {
    if (!G.ok || !ui.objectTree || !ui.collapsingHeader("Player Components", false)) return;
    rigTree(ui, rigPick, function () {
        var out = [{ label: "You", object: G.offRig }], names = {};
        info.players.forEach(function (e) { names[e.a] = e.name; });
        rigsNow().list.forEach(function (x) { out.push({ label: names[x.actor] || "player " + x.actor, object: x.rig }); });
        return out;
    });
}

tab(function (ui) {
    if (G.ok) hereAsk(ui);
    playerTree(ui);
    if (G.ok && p.shOn && ui.listBox && ui.chips && ui.collapsingHeader("Shirts", false)) gshDraw(ui);
    if (G.ok && p.modCheck && ui.collapsingHeader("Mod Checker", true)) mcDraw(ui);
    ui.separator();
    ui.text("PLAYERS");
    if (!info.players.length) ui.textDisabled(inRoom() ? "nobody else here" : "join a room to see players");
    // one list with everyone (their in-game colour as the avatar), actions below for the picked player
    if (info.players.length && ui.listBox) {
        var pi = info.players.map(function (e) { return e.a; }).indexOf(plPick.a);
        plPick.r.v = pi < 0 ? 0 : pi;
        ui.listBox("Players##gtc_pl", plPick.r, info.players.map(function (e) {
            var tags = [e.tagged ? "IT" : "", e.master ? "master" : "", mh.muted[e.a] ? "muted" : "", mh.hidden[e.a] ? "hidden" : "", stk.actor === e.a ? "stalking" : ""].filter(Boolean);
            return { label: e.name, sub: "#" + e.a + (tags.length ? "   " + tags.join(", ") : ""), color: e.col ? [e.col[0], e.col[1], e.col[2], 1] : undefined };
        }), { rows: Math.min(6, info.players.length) });
        plPick.a = (info.players[plPick.r.v] || info.players[0]).a;
        if (p.plPreview && ui.image && Date.now() - PV.meAt > 400) {   // one picture at a time: the open shirts page has it
            PV.want = Date.now();
            if (PV.a !== plPick.a) { PV.a = plPick.a; PV.at = 0; }
            if (PV.at && PV.rt && alive(PV.rt)) ui.image(PV.rt, 150, 150); else ui.textDisabled("preview loading...");
        }
    }
    info.players.forEach(function (e) { var s1 = ins.by[e.a]; if (s1 && s1.uid) pubSeen(s1.uid, e.name); });
    info.players.forEach(function (e) {
        if (ui.listBox && e.a !== plPick.a) return;
        if (!ui.listBox) ui.text((e.tagged ? "[IT] " : "") + (e.master ? "[M] " : "") + e.name + "  #" + e.a);
        var id = "##" + e.a;
        if (p.inspect) {
            var s0 = ins.by[e.a];
            ui.textDisabled(insLine(e) + (s0 && s0.uid ? "   id " + s0.uid.slice(0, 16) : ""));
            if (s0 && s0.fing) ui.textDisabled("  " + fingerStr(s0.fing));
            if (s0 && s0.props.length) ui.textDisabled("  props: " + s0.props.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ").slice(0, 120));
            if (s0 && s0.flags.length) ui.textDisabled("  " + s0.flags.map(function (f) { return f[0]; }).join("; "));
            var pu = s0 && s0.uid ? PUB.by[s0.uid] : null;
            if (pu && pu.names.length > 1) ui.textDisabled("  names seen: " + pu.names.join(", ").slice(0, 120));
            if (pu && pu.pf) ui.textDisabled("  playfab name: " + (pu.pf.name || "(none)") + (pu.pf.made ? "   account made " + pu.pf.made : ""));
            if (pu && pu.fit) ui.textDisabled("  wearing: " + (pu.fit.join(", ") || "nothing").slice(0, 140));
            if (pu && pu.msg) ui.textDisabled("  " + pu.msg);
            if (ui.button("Mod Check" + id)) run(function () { notify(modReport(e).join("\n"), 8, "info", "Mod Check"); });
            ui.sameLine(); if (ui.button("Public Info" + id)) run(function () { pubLookup(e, (ins.by[e.a] || {}).uid || opt(function () { return str(e.pl.method("get_UserId").invoke()); }, "")); });
            if (isMaster() && mgr() && fieldOf(mgr(), ["currentTarget"])) { ui.sameLine(); if (ui.button("Make My Target" + id)) run(function () { huntSetTarget(e.pl); }); }
        }
        if (ui.copyText) ui.copyText("User ID" + id, opt(function () { return str(e.pl.method("get_UserId").invoke()); }, ""));
        if (ui.button("Tag" + id)) run(function () { if (isMaster()) masterTag(e.pl); else tagStart([e.pl]); });
        ui.sameLine(); if (ui.button("Vibrate" + id)) run(function () { vibrate(e.pl); });
        ui.sameLine(); if (ui.button("Slow" + id)) run(function () { slow(e.pl); });
        ui.sameLine(); if (ui.button("Mat" + id)) run(function () { setMat(e.pl, p.matIdx); });
        ui.sameLine(); if (ui.button("TP" + id)) run(function () { var r = rigOf(e.pl); if (!r) throw new Error("no rig"); teleportHeadTo(add3(rigBody(r), [0, 0.5, 0])); });
        ui.sameLine(); if (ui.button("Give Master" + id)) run(function () { setMaster(e.pl); });
        ui.sameLine(); if (ui.button("Track" + id)) run(function () { trkAdd(opt(function () { return str(e.pl.method("get_UserId").invoke()); }, ""), e.name); });
        if (!ui.copyText) { ui.sameLine(); if (ui.button("ID" + id)) run(function () { var uid = opt(function () { return str(e.pl.method("get_UserId").invoke()); }, "?"); console.log("[id] " + e.name + "  actor " + e.a + "  user " + uid); notify(e.name + ": " + uid, 6, "info", "Player ID"); }); }
        if (isMaster()) { ui.sameLine(); if (ui.button("Untag" + id)) run(function () { untag(e.pl); }); }
        if (ui.button("Orbit" + id)) run(function () { rideStart(e.pl, "Orbit"); });
        ui.sameLine(); if (ui.button("Ride" + id)) run(function () { rideStart(e.pl, "Ride"); });
        ui.sameLine(); if (ui.button("Copy" + id)) run(function () { rideStart(e.pl, "Copy"); });
        if (isMaster()) { ui.sameLine(); if (ui.button("Try Kick" + id)) run(function () { kick(e.pl); }); }
        ui.sameLine(); if (ui.button("Rename" + id)) run(function () { renamePlayer(e.pl, p.forceName); });
        if (isMaster()) { ui.sameLine(); if (ui.button("Remove Rig" + id)) run(function () { removeRig(e.pl); }); }
        if (ui.button((ang.actor === e.a ? "Stop Angel" : "Angel") + id)) run(function () { if (ang.actor === e.a) angelStop(); else angelStart(e.pl); });
        ui.sameLine(); if (ui.button((echo.actor === e.a ? "Stop Echo" : "Echo") + id)) run(function () { if (echo.actor === e.a) echoStop(); else echoStart(e.pl); });
        ui.sameLine(); if (ui.button((drift[e.a] ? "Stop Drift" : "Drift") + id)) run(function () { if (drift[e.a]) delete drift[e.a]; else driftStart(e.pl); });
        if (ui.button((stk.actor === e.a ? "Unstalk" : "Stalk") + id)) run(function () { if (stk.actor === e.a) stk.actor = -1; else { stk.actor = e.a; stk.name = e.name; notify("stalking " + e.name, 3, "info", "Stalk"); } });
        ui.sameLine(); if (ui.button("Steal Name" + id)) run(function () { stealName(e.pl); });
        ui.sameLine(); if (ui.button("Steal Colour" + id)) run(function () { stealColor(e.pl); });
        ui.sameLine(); if (ui.button("Copy Fit" + id)) run(function () { copyFit(e.pl); });
        if (BOT.list.length) { ui.sameLine(); if (ui.button("Bots Wear" + id)) run(function () { botsWear(fitOfRig(rigOf(e.pl)), pname(e.pl) + "'s fit"); }); }
        ui.sameLine(); if (ui.button((mh.muted[e.a] ? "Unmute" : "Mute") + id)) run(function () { if (mh.muted[e.a]) delete mh.muted[e.a]; else mh.muted[e.a] = 1; mh.at = 0; });
        ui.sameLine(); if (ui.button((mh.hidden[e.a] ? "Unhide" : "Hide") + id)) run(function () { if (mh.hidden[e.a]) delete mh.hidden[e.a]; else mh.hidden[e.a] = 1; mh.at = 0; });
    });
    if (p.repLog && (REP.list.length || REP.err)) {
        ui.separator();
        ui.text("REPORT LOG" + (REP.err ? "   " + REP.err : ""));
        REP.list.slice(0, 10).forEach(function (r) {
            var t = ("0" + r.at.getHours()).slice(-2) + ":" + ("0" + r.at.getMinutes()).slice(-2) + ":" + ("0" + r.at.getSeconds()).slice(-2);
            ui.text((r.me ? "[YOU] " : "") + t + "  " + r.reason + "  ->  " + (r.nick || "?"));
        });
        if (REP.list.length && ui.button("Clear##gtc_rep")) REP.list = [];
    }
    if (rbz.scanning || Object.keys(rbz.map).length) {
        ui.separator();
        var rl = Object.keys(rbz.map).map(function (k) { return rbz.map[k]; }).sort(function (x, y) { return y.n - x.n; });
        ui.text("PUBLIC ROOMS (" + rl.length + ")" + (rbz.scanning && !rbz.updates ? "  waiting for the list..." : ""));
        if (rbz.scanning && rbz.updates && !rl.length) ui.textDisabled("the lobby is empty: this copy may put rooms in a named lobby");
        rl.slice(0, 25).forEach(function (r0, i) {
            ui.text(r0.name + "   " + r0.n + "/" + r0.max + (r0.mode ? "   " + r0.mode : "") + (r0.open ? "" : "   LOCKED"));
            if (r0.open && r0.n < r0.max) { ui.sameLine(); if (ui.button("Join##rb" + i)) run(function () { joinCode(r0.name); }); }
        });
    }
    if (hist.list.length) {
        ui.separator();
        ui.text("ROOM HISTORY");
        hist.list.forEach(function (h, i) {
            var t = ("0" + h.at.getHours()).slice(-2) + ":" + ("0" + h.at.getMinutes()).slice(-2);
            ui.text(h.code + "   " + t + "   up to " + h.max + " players" + (h.code === trans.key ? "   (here)" : ""));
            if (h.code !== trans.key) { ui.sameLine(); if (ui.button("Join##hist" + i)) run(function () { joinCode(h.code); }); }
        });
    }
    ui.separator();
    ui.text("STATUS");
    if (ui.copyText && trans.key && trans.key !== "none") ui.copyText("Room code##gtc_room", trans.key);
    if (G.ok && p.menuSee) ui.text("menu users: " + hereState(Date.now()));
    if (G.ok && EV.err) ui.text("shirts of others, unknown events: unavailable (" + EV.err.slice(0, 80) + ")");
    if (srv.rows.length) {
        ui.separator();
        ui.text("SERVER INFO  (" + srv.rows.length + " values" + (p.srvScanUrls ? ", " + srv.urls + " url" + (srv.urls === 1 ? "" : "s") : "") + ")");
        if (ui.setClipboard && ui.button("Copy All (" + p.srvFmt + ")##gtc_srvall")) run(function () { var ok = ui.setClipboard(srvFormat(srv.rows, p.srvFmt)); notify(ok ? "copied " + srv.rows.length + " values (" + p.srvFmt + ")" : "clipboard blocked in this copy (see console)", 3, ok ? "success" : "warning", "Server Info"); });
        srv.rows.forEach(function (r, i) {
            if (r[3] === "sec") { ui.textDisabled(r[0]); return; }
            var lab = (i > 0 && srv.rows[i - 1][3] !== "sec" && srv.rows[i - 1][0] === r[0]) ? "" : r[0];
            var shown = (r[1] ? r[1].slice(0, 44) + (r[1].length > 44 ? "..." : "") : "(none)") + (r[2] ? "  " + r[2] : "");
            if (ui.copyText) ui.copyText(lab + (lab ? ": " : "  ") + shown + "##srv" + i, r[1] || "");
            else ui.text(lab + (lab ? ": " : "  ") + shown);
        });
    }
    if (p.pfLogin || pfs.msg) ui.text("playfab: " + (pfs.msg || (pfs.hooked ? "waiting for login" : "PlayFab not loaded yet")) + (pfs.redirected ? "   redirected " + pfs.redirected + "x" : "") + (pfs.hookErr ? "   hook error: " + pfs.hookErr.slice(0, 60) : ""));
    if (p.msLogin || mss.msg) ui.text("mothership: " + (mss.msg || (mss.hooked ? "waiting for login" : "Mothership not loaded yet")) + (mss.redirected ? "   redirected " + mss.redirected + "x" : "") + (mss.hookErr ? "   hook error: " + mss.hookErr.slice(0, 60) : ""));
    if (ui.copyText) ui.copyText("My user ID##gtc_me", opt(function () { return str(pn("get_LocalPlayer").method("get_UserId").invoke()); }, ""));
    if (pfs.uid) ui.text("photon user id: set " + pfs.uid + ", room sees " + opt(function () { return str(pn("get_LocalPlayer").method("get_UserId").invoke()); }, "(not connected)"));
    if (BOT.list.length || BOT.pending) { ui.text("bots: " + BOT.list.length + (BOT.pending ? " (+" + BOT.pending + " waiting)" : "") + "   " + BOT.msg); BOT.list.forEach(function (b) { ui.text("  " + botName(b) + ": " + b.msg); }); }
    if (p.trackOn || trkIds().length) {
        ui.separator(); ui.text("TRACKER  " + (TRK.b ? TRK.b.msg : p.trackOn ? "starting..." : "off") + (TRK.msg ? "   " + TRK.msg : ""));
        trkIds().forEach(function (uid, i) {
            var r0 = TRK.res[uid], nm = (TRK.names && TRK.names[uid]) || uid;
            if (ui.copyText) ui.copyText(nm + " (" + (!r0 ? "?" : r0.room ? "in " + r0.room : r0.online ? "online" : "offline") + ")##trk" + i, uid);
            else ui.text(nm + "   " + (!r0 ? "?" : r0.room ? "in " + r0.room : r0.online ? "online (not in a room)" : "offline"));
            if (r0 && r0.room && r0.room !== trans.key) { ui.sameLine(); if (ui.button("Join##trk" + i)) run(function () { joinCode(r0.room); }); }
        });
    }
    if (REC.on || REC.frames.length || RP.on) {
        var ra = {}; REC.frames.forEach(function (f) { ra[f.actor] = 1; });
        ui.text("replay: " + (RP.on ? "playing " + RP.msg + ", " + Math.min(100, Math.round((Date.now() - RP.start) / Math.max(1, RP.t1 - RP.t0) * 100)) + "%" : REC.on ? "recording" : "recorded") +
            "   " + REC.frames.length + " updates from " + Object.keys(ra).length + " player(s)" + (REC.frames.length ? ", " + ((REC.frames[REC.frames.length - 1].at - REC.frames[0].at) / 1000).toFixed(0) + " s" : ""));
    }
    if (p.sbFix && (SBF.on || SBF.failed)) ui.text("scoreboard fix: " + (SBF.on ? Object.keys(SBF.off).length + " broken line(s) paused (" + SBF.skipped + " so far)" : "unavailable (" + (SBF.err || "?").slice(0, 60) + ")"));
    if (!G.ok) { ui.text("waiting: " + (G.initErr || "starting")); return; }
    info.lines.forEach(function (l) { ui.text(l); });
    var m = mgr();
    var rpcs = [rpcHas(m && m.class, "ReportTagRPC"), rpcHas(m && m.class, "SetTaggedTime"), rpcHas(m && m.class, "SetSlowedTime"),
        matRpc() && "ChangeMaterial", rpcHas(C.VRRig, "InitializeNoobMaterial"), rpcHas(C.VRRig, "PlayHandTap")].filter(Boolean);
    var slowSteps = Object.keys(perf).map(function (k) { return [k, perf[k]]; }).filter(function (x) { return x[1].max >= 3; }).sort(function (a, b) { return b[1].max - a[1].max; }).slice(0, 4);
    ui.text("slowest steps (last 5 s): " + (slowSteps.length ? slowSteps.map(function (x) { return x[0] + " " + x[1].max + "ms (avg " + x[1].avg.toFixed(1) + ")"; }).join(", ") : "all under 3 ms"));
    var blocked = Object.keys(pg.blockUntil).filter(function (k) { return pg.blockUntil[k] > Date.now(); }).map(nameOfActor);
    if (Date.now() < trans.quietUntil) ui.text("room changing: plugin paused");
    else if (trans.key === "none") ui.text("not in a room: movement / visual / map mods run, network mods wait until you join");
    ui.text("protection: " + (pg.on ? (Date.now() < pg.graceUntil ? "on (join grace)" : "on") : (pg.failed ? "unavailable" : "off")) + "   events dropped " + pg.dropped + (pg.evErr ? "   game OnEvent errors " + pg.evErr : "") + (blocked.length ? "   blocking " + blocked.join(", ") : ""));
    if (p.rigShield || p.punish !== "Off") ui.text("shield: " + (SH.err ? "unavailable (" + SH.err.slice(0, 80) + ")" : SH.hook ? "on" : "off") + "   rig destroys blocked " + SH.rigHits + "   punished " + SH.punished);
    if (p.alwaysMaster) ui.text("always master: " + (isMaster() ? "you are master" : "taking it back") + "   got it " + am.wins + "x, lost it " + am.lost + "x, " + am.tries + " requests");
    ui.text("copy era: " + G.era + "   materials: " + matCount() + "   RPCs sent: " + rpcCount);
    ui.text("RPCs this copy has: " + (rpcs.join(", ") || "none found yet (join a room)"));
    if (tq.list.length) ui.text("tagging " + (tq.i + 1) + "/" + tq.list.length);
    if (pf.list.length || p.prefabName) ui.text("prefab: " + opt(prefabName, "?") + "  (" + pf.list.length + " scanned, " + pf.alive.length + " alive)");
    if (proj.sent) ui.text("projectiles sent: " + proj.sent + "   last: " + proj.lastName + " " + ((Date.now() - proj.lastAt) / 1000).toFixed(1) + " s ago");
    if (proj.list) ui.text("projectile: " + (proj.list.length ? (p.projRainbow ? "random" : proj.list[Math.min(p.projIdx, proj.list.length - 1)].name) + "  (" + proj.list.length + " in pool)" : "no pool in this copy"));
    if (m && hasM(m.class, "GetTargetOf")) ui.text("hunt target: " + info.huntT + "   hunted by: " + info.huntH);
    var keys = Object.keys(seenErr);
    if (keys.length) { ui.text("errors (first of each):"); keys.slice(0, 8).forEach(function (k) { ui.text(" " + k + ": " + String(seenErr[k]).slice(0, 80)); }); }
    else ui.text("errors: none so far");
});

log("gtag copies plugin v3.28 loaded");

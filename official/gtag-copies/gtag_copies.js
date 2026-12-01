// gtag_copies.js - plugin for Gorilla Tag copies (fan games built on an old Gorilla Tag build with their own
// Photon app id) for the universal menu (v3.2). Checked against com.PEPSI (obfuscated late-2022 base) and
// com.MobyStudios.StarSeedTag 1.1.43 (plain 2023 base with Hunt / Paintbrawl / CTF / Ball modes), both Unity 2021.3.33.
// game: com.PEPSI, beetlemods.somerandomgameidk, com.Leo.Agora, ORIGINAL.GTAG, com.MobyStudios.StarSeedTag, com.karma.funmonkehorror, com.jukeboystudios.bananataggersv1, com.ProjectApexv5.ProjectApexv5, nkhhi.gorillatag, com.antifridaroot.antiverityroot, com.HyperGamesLLC.HypersGTH, com.BBLDestroyer77.DiddybludHorrorV2, com.ZoomTagge.ZoomTaggers, com.LuckTaggers.Tricksy, com.sillygames.gorillaroomremastered, com.blitz.tag, com.Milk.CCL.IresTag, com.prismtag
//
// Loads in every game, but stays idle unless it finds Gorilla Tag's own classes (GorillaTagger + a
// GorillaLocomotion player). Everything is looked up by name the first time it is used, so one file works on
// copies built from different Gorilla Tag years: the Status block at the bottom shows what this copy has
// (tag manager, which RPCs exist, PUN or NetworkSystem era) and what a feature fell back to.
//
// Inputs: [G] = right grip, [G + T] = aim with right grip and fire with right trigger.
//
// What is in here:
//   PlayFab    LoginWithCustomID on startup (device id or custom text), swaps the game's own PlayFab login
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
//              lock doors, drum + instrument spam, hunt: make someone your target (master), player inspector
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
// Left out on purpose: crash all / crash player, lag all (lobby DoS), kick (CloseConnection) and anything
// that writes real currency. The spam features have a rate floor so Photon doesn't drop YOUR connection for
// flooding (it disconnects the sender, not the room).

var input = ui.input;
var X = ui.read3;
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y"];
// ID gun picks: the select below renders this array by reference, so entries pushed later show up in it
var IDG_OPTS = ["None"];
var IDG = { map: {}, prevT: false, lock: null };
var GUN_COL_OPTS = ["White", "Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Pink", "Black", "Rainbow", "Custom"];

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
    { type: "bool", key: "alwaysMaster", label: "Always Master", default: false, desc: "takes master back whenever someone else gets it. if another player runs the same thing you'll trade it back and forth" },
    { type: "int", key: "masterMs", label: "Always Master Check (ms)", min: 300, max: 3000, default: 500, desc: "how often it checks. 300 ms floor so Photon doesn't drop you for flooding" },
    { type: "button", label: "Lock / Unlock Room (master)", onClick: function () { run(function () { roomToggle("IsOpen"); }); } },
    { type: "button", label: "Hide / Show Room (master)", onClick: function () { run(function () { roomToggle("IsVisible"); }); } },
    { type: "int", key: "maxPlayers", label: "Max Players", min: 1, max: 255, default: 10 },
    { type: "button", label: "Set Max Players (master)", onClick: function () { run(setMaxPlayers); } },
    { type: "select", key: "modeSel", label: "Game Mode", options: ["Infection", "Hunt", "Battle"], default: "Infection" },
    { type: "button", label: "Switch Game Mode (master)", onClick: function () { run(switchMode); }, desc: "swaps the room's game manager. copies that never had a mode won't have its prefab" },
    { type: "bool", key: "antiAfk", label: "Anti AFK Kick", default: true },
    { type: "label", label: "Region" },
    { type: "select", key: "region", label: "Region", options: ["us", "usw", "eu", "asia", "jp", "au", "sa", "kr", "in"], default: "us" },
    { type: "button", label: "Connect To Region", onClick: function () { run(connectRegion); } },

    { type: "label", label: "Account / Name", section: true },
    { type: "label", label: "PlayFab Login" },
    { type: "bool", key: "pfLogin", label: "Login With Custom ID On Startup", default: true, desc: "logs into the copy's PlayFab with LoginWithCustomID (CreateAccount on). the game's own PlayFab login (Oculus / Steam / device) is swapped for it. if the game already logged in before the menu loaded, Photon is disconnected and the session switched to the custom id (the game's own login handler reconnects it)" },
    { type: "select", key: "pfIdMode", label: "Custom ID", options: ["Device ID", "Custom"], default: "Device ID", desc: "device id = PlayFab's device id for this headset (same account every launch). custom = the text below" },
    { type: "text", key: "pfCustomId", label: "Custom ID Text", default: "" },
    { type: "button", label: "Login With Custom ID Now", onClick: function () { run(function () { pfLoginNow(true); }); }, desc: "logs in again with the custom id, disconnecting Photon first so the game reconnects with the new account" },
    { type: "label", label: "Nickname" },
    { type: "text", key: "nick", label: "Nickname", default: "" },
    { type: "button", label: "Set Nickname", onClick: function () { run(function () { setNick(p.nick); }); } },
    { type: "bool", key: "nameCycle", label: "Rapid Name Changer", default: false, desc: "changes your Photon nickname on a timer, everyone sees it on the board and above your head. your old name comes back when you turn it off" },
    { type: "select", key: "nameMode", label: "Name Mode", options: ["List", "Random List", "Scroll Text", "Random Letters"], default: "List" },
    { type: "text", key: "nameList", label: "Names (comma separated)", default: "MONKE,GORILLA,BANANA,PEPSI,STARSEED" },
    { type: "text", key: "scrollText", label: "Scroll Text", default: "HELLO FROM THE MENU " },
    { type: "int", key: "nameMs", label: "Name Interval (ms)", min: 200, max: 3000, default: 333, desc: "200 ms floor so Photon doesn't drop you for flooding" },
    { type: "label", label: "Cosmetics (CosmeticX)" },
    { type: "button", label: "Unlock All Cosmetics", onClick: function () { run(function () { cosUnlockAll(false); }); } },
    { type: "bool", key: "keepUnlocked", label: "Keep Unlocked", default: false, desc: "re-unlocks every 5 s if the game reloads your inventory (it does on joins)" },
    { type: "bool", key: "bigTryOn", label: "Huge Try-On Room", default: false, desc: "blows the try-on area up so it covers the whole map and keeps you counted as inside it" },
    { type: "float", key: "tryOnScale", label: "Try-On Room Size", min: 10, max: 5000, default: 2000, decimals: 0 },
    { type: "label", label: "FPS Spoofer" },
    { type: "bool", key: "fpsSpoof", label: "FPS Spoofer", default: false, desc: "overwrites the FPS this copy sends about you: an fps field on your rig (name tag) and / or an fps key in your player properties. the Status block shows which one it found" },
    { type: "int", key: "fpsFake", label: "Fake FPS", min: 1, max: 999, default: 120 },
    { type: "bool", key: "fpsJitter", label: "Make It Look Real", default: true, desc: "wobbles the number a little (plus or minus 2) like a real frame counter" },
    { type: "button", label: "FPS Finder (stand still 2 s)", onClick: function () { run(fpsFind); }, desc: "scans your rig's scripts for the number that tracks your real FPS and every text that says fps (the one above heads). the spoofer then writes what it found. results show in the Status block" },
    { type: "text", key: "fpsKey", label: "Prop Key (blank = auto)", default: "", desc: "auto uses any of your properties with fps in the name. type a key to force it (it gets added if the game never set one)" },

    { type: "label", label: "Tag", section: true },
    { type: "button", label: "Tag All", onClick: function () { run(function () { tagAllStart(false); }); } },
    { type: "bool", key: "spamTag", label: "Spam Tag", default: false, desc: "keeps tagging everyone who isn't tagged. as master it also untags + retags so the tag keeps flashing" },
    { type: "bool", key: "tagAura", label: "Tag Aura", default: false, desc: "tags anyone who gets within the aura range" },
    { type: "float", key: "auraRange", label: "Aura Range", min: 1, max: 15, default: 4, decimals: 1 },
    { type: "button", label: "Tag Self", onClick: function () { run(tagSelf); } },
    { type: "button", label: "Untag Self (master)", onClick: function () { run(function () { untag(localP()); }); } },
    { type: "button", label: "Untag All (master)", onClick: function () { run(untagAll); } },
    { type: "bool", key: "noTagFreeze", label: "No Tag Freeze", default: false },
    { type: "bool", key: "tagReach", label: "Tag Reach", default: false, desc: "raises your own max tag distance and drops the tag cooldown" },
    { type: "float", key: "tagReachDist", label: "Tag Reach Distance", min: 0.2, max: 10, default: 3, decimals: 1 },
    { type: "bool", key: "neverIt", label: "Never It (master)", default: false, desc: "the moment you get tagged you're taken back off the tagged list (in classic tag the 'it' goes to someone random, in hunt you come back alive)" },
    { type: "button", label: "End Infection (master)", onClick: function () { run(endInfection); } },
    { type: "bool", key: "tagAlarm", label: "Tagger Alarm", default: false, desc: "buzzes your hand and warns you when someone who is it gets close" },
    { type: "float", key: "alarmDist", label: "Alarm Distance (m)", min: 2, max: 20, default: 7, decimals: 0 },
    { type: "label", label: "Hunt Mode" },
    { type: "button", label: "Tag My Target", onClick: function () { run(tagMyTarget); } },
    { type: "bool", key: "autoTarget", label: "Auto Tag Target", default: false, desc: "keeps tagging your hunt target (teleports your rig to them for a moment)" },
    { type: "label", label: "Paintbrawl / Battle Mode" },
    { type: "button", label: "Pop All Balloons (master)", onClick: function () { run(function () { battleLivesAll(0); }); } },
    { type: "button", label: "Revive All (master)", onClick: function () { run(function () { battleLivesAll(3); }); } },
    { type: "bool", key: "infLives", label: "Infinite Lives (master)", default: false },
    { type: "button", label: "Slingshot Hit All", onClick: function () { run(function () { everyone(battleHit); }); } },
    { type: "bool", key: "hitSpam", label: "Slingshot Hit Spam (all)", default: false, desc: "reports a slingshot hit on everyone. the master still runs its own hit cooldown" },

    { type: "label", label: "Players (everyone sees)", section: true },
    { type: "label", label: "Vibrate / Slow" },
    { type: "button", label: "Vibrate All", onClick: function () { run(function () { everyone(vibrate); }); } },
    { type: "bool", key: "vibSpam", label: "Vibrate Spam (all)", default: false },
    { type: "button", label: "Slow All", onClick: function () { run(function () { everyone(slow); }); } },
    { type: "bool", key: "slowSpam", label: "Slow Spam (all)", default: false },
    { type: "label", label: "Material" },
    { type: "int", key: "matIdx", label: "Material", min: 0, max: 40, default: 1, desc: "index into the rig's material list (0 is your normal color). the Status block shows how many this copy has" },
    { type: "button", label: "Set My Material", onClick: function () { run(function () { setMatSelf(p.matIdx); }); } },
    { type: "select", key: "matSpam", label: "Mat Spam (self)", options: ["Off", "Cycle", "Random", "Strobe"], default: "Off" },
    { type: "button", label: "Mat All", onClick: function () { run(function () { everyone(function (pl) { setMatOther(pl, p.matIdx); }); }); } },
    { type: "bool", key: "matAllSpam", label: "Mat Spam All", default: false, desc: "random material on everyone. needs master or a copy without the sender check" },
    { type: "bool", key: "infMatSpam", label: "Infection Mat Spam (master)", default: false, desc: "flips everyone between tagged and not tagged, everyone flashes lava color" },
    { type: "label", label: "Sound" },
    { type: "bool", key: "tapSpam", label: "Hand Tap Spam", default: false, desc: "sends the game's hand tap sound to everyone" },
    { type: "int", key: "tapIdx", label: "Tap Sound", min: 0, max: 120, default: 1 },
    { type: "bool", key: "tapRandom", label: "Random Tap Sound", default: false },
    { type: "bool", key: "tagSndSpam", label: "Tag Sound Spam (master)", default: false },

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
    { type: "bool", key: "masterGun", label: "Give Master Gun", default: false, desc: "asks Photon to make them master (works when you're master)" },
    { type: "bool", key: "untagGun", label: "Untag Gun (master)", default: false },
    { type: "bool", key: "huntGun", label: "Hunt Target Gun (master)", default: false, desc: "hunt mode: makes them your target" },
    { type: "bool", key: "projGun", label: "Projectile Gun", default: false, desc: "shoots the projectile picked in Projectiles at the locked player (or where you aim), every Projectile Delay" },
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
    { type: "button", label: "Use Picked ID As Custom ID", onClick: function () { run(function () { var e = idgSel(); p.pfCustomId = e.uid; p.pfIdMode = "Custom"; notify("Custom ID set to " + e.name + "'s id (press Login With Custom ID Now to use it). this is a new account of your own, not theirs", 6, "info", "Picked ID"); }); } },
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
    { type: "bool", key: "prefabGun", label: "Prefab Gun [G + T]", default: false, desc: "PhotonNetwork.Instantiate at the gun dot, everyone sees it. capped, the oldest is destroyed first" },
    { type: "label", label: "Fire Rate" },
    { type: "int", key: "spamMs", label: "Spam Interval (ms)", min: 100, max: 2000, default: 250, desc: "100 ms floor: faster than that and Photon kicks YOU for flooding" },

    { type: "label", label: "Gun Look", section: true },
    { type: "label", label: "Colour" },
    { type: "select", key: "gunCol", label: "Aim Colour", options: GUN_COL_OPTS, default: "White", desc: "the line while it isn't on a target. Custom = the Aim R / G / B sliders" },
    { type: "select", key: "gunLockCol", label: "Locked Colour", options: GUN_COL_OPTS, default: "Green", desc: "grip alone over a player shows it dimmed (a suggestion). hold trigger and it locks on at full colour: the line stays on that player wherever you aim until you let go of trigger" },
    { type: "float", key: "gunR", label: "Aim R (Custom)", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "gunG", label: "Aim G (Custom)", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "gunB", label: "Aim B (Custom)", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "gunLR", label: "Locked R (Custom)", min: 0, max: 1, default: 0.2, decimals: 2 },
    { type: "float", key: "gunLG", label: "Locked G (Custom)", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "gunLB", label: "Locked B (Custom)", min: 0, max: 1, default: 0.3, decimals: 2 },
    { type: "float", key: "gunAlpha", label: "Opacity", min: 0.1, max: 1, default: 1, decimals: 2 },
    { type: "label", label: "Line" },
    { type: "float", key: "gunWidth", label: "Line Width", min: 0.002, max: 0.08, default: 0.012, decimals: 3 },
    { type: "float", key: "gunTaper", label: "Taper (thin tip)", min: 0, max: 1, default: 0, decimals: 2 },
    { type: "bool", key: "gunLockThick", label: "Thicker When Locked", default: false },
    { type: "select", key: "gunPattern", label: "Line Pattern", options: ["Solid", "Dashed", "Dotted", "Dash Dot", "Beads", "Pulse", "Fade", "Gradient", "Strobe"], default: "Solid", desc: "Dashed / Dotted / Dash Dot / Beads tile along the line (Pattern Repeat, Pattern Flow). Pulse breathes the width, Fade goes see-through at your hand, Gradient runs aim colour -> locked colour. some copies only have a plain shader that draws every pattern solid" },
    { type: "float", key: "gunPatScale", label: "Pattern Repeat (per m)", min: 0.5, max: 40, default: 6, decimals: 1 },
    { type: "float", key: "gunFlow", label: "Pattern Flow Speed", min: -10, max: 10, default: 2, decimals: 1, desc: "dashes march toward the tip (negative: back to your hand). 0 = still" },
    { type: "label", label: "Line Shape (math)" },
    { type: "select", key: "gunCurve", label: "Line Shape (math)", options: ["Straight", "Bend", "Sine Wave", "Spiral", "Zigzag", "Lightning", "Pulse Wave", "Heartbeat"], default: "Straight", desc: "Bend = quadratic bezier: leaves your hand straight and curves into the target (pair with End Smoothing). Sine Wave = sin, Spiral = helix (cos + sin), Zigzag = triangle wave, Lightning = random jitter, Pulse Wave = a gaussian bump running to the tip, Heartbeat = an ECG blip. waves are pinned to 0 at both ends" },
    { type: "int", key: "gunPoints", label: "Line Points", min: 3, max: 64, default: 24, desc: "how smooth curved shapes are. more = smoother, a little more work per frame" },
    { type: "float", key: "gunAmp", label: "Wave Size (m)", min: 0, max: 0.5, default: 0.05, decimals: 3 },
    { type: "float", key: "gunFreq", label: "Waves Per Metre", min: 0.1, max: 20, default: 2, decimals: 1 },
    { type: "float", key: "gunWaveSpeed", label: "Wave Speed", min: 0, max: 30, default: 6, decimals: 1 },
    { type: "float", key: "gunBend", label: "Bend Strength", min: 0, max: 1.5, default: 0.6, decimals: 2, desc: "Bend shape: how far along your aim the curve's control point sits (times the line length)" },
    { type: "float", key: "gunSmooth", label: "End Smoothing", min: 0, max: 0.95, default: 0, decimals: 2, desc: "the tip trails behind where you aim instead of snapping. 0 = instant" },
    { type: "label", label: "End Dot / Aim" },
    { type: "select", key: "gunDotShape", label: "End Dot", options: ["Sphere", "Cube", "Capsule", "Cylinder", "None"], default: "Sphere" },
    { type: "float", key: "gunDotSize", label: "End Dot Size", min: 0.01, max: 0.5, default: 0.1, decimals: 2 },
    { type: "bool", key: "gunDotPulse", label: "Pulse Dot When Locked", default: true },
    { type: "float", key: "gunLockDist", label: "Lock Radius (m)", min: 0.3, max: 4, default: 1.2, decimals: 1, desc: "how close the aim point has to land to a player for the line to snap onto them" },
    { type: "float", key: "gunRange", label: "Max Range (m)", min: 5, max: 512, default: 512, decimals: 0 },
    { type: "label", label: "Vibration / Sound" },
    { type: "bool", key: "gunHaptic", label: "Vibrate On Lock / Fire", default: true, desc: "a light buzz when the line snaps onto a target, a stronger one when the gun fires (right controller)" },
    { type: "float", key: "gunHapStr", label: "Vibration Strength", min: 0.05, max: 1, default: 0.4, decimals: 2 },
    { type: "bool", key: "gunHapAim", label: "Buzz While Aiming", default: false, desc: "a soft constant rumble while the gun is out, stronger when locked" },
    { type: "bool", key: "gunSound", label: "Gun Sounds (only you hear)", default: false, desc: "plays the game's hand-tap sounds on your own offline rig: nothing goes over the network" },
    { type: "int", key: "gunSndLock", label: "Lock Sound (tap index)", min: 0, max: 100, default: 8, desc: "index into this copy's hand-tap sounds (surfaces: grass, wood, metal...). the count differs per copy" },
    { type: "int", key: "gunSndFire", label: "Fire Sound (tap index)", min: 0, max: 100, default: 2 },
    { type: "float", key: "gunSndVol", label: "Sound Volume", min: 0, max: 1, default: 0.5, decimals: 2 },
    { type: "button", label: "Test Gun Feedback", onClick: function () { run(function () { gunBuzz(p.gunHapStr, 0.07); var w = p.gunSound; p.gunSound = true; gun.sndAt = 0; gunSnd(p.gunSndFire); p.gunSound = w; }); }, desc: "buzz + fire sound once (sound plays even with Gun Sounds off)" },
    { type: "button", label: "Reset Gun Look", onClick: function () { DEFS.forEach(function (d) { if (d.key && d.key.indexOf("gun") === 0 && d.default !== undefined) p[d.key] = d.default; }); } },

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
    { type: "bool", key: "throwSelf", label: "Throw Self [G release]", default: false, desc: "swing a hand while gripping and let go: you fly the way the hand was moving" },
    { type: "float", key: "throwMult", label: "Throw Strength", min: 1, max: 6, default: 2.5, decimals: 1 },
    { type: "bool", key: "bounce", label: "Super Bounce", default: false, desc: "every surface your hand hits throws you away from it" },
    { type: "float", key: "bouncePow", label: "Bounce Power", min: 2, max: 25, default: 8, decimals: 0 },
    { type: "label", label: "Climbing / Body" },
    { type: "bool", key: "longArms", label: "Long Arms", default: false },
    { type: "float", key: "armSize", label: "Arm Size", min: 1, max: 3, default: 1.3, decimals: 2 },
    { type: "bool", key: "platforms", label: "Platforms [G]", default: false },
    { type: "bool", key: "wallWalk", label: "Wall Walk (Spider Monke)", default: false, desc: "gravity pulls you into whatever wall your hand is touching" },
    { type: "bool", key: "wallGrip", label: "Wall Walk Only While Gripping", default: true },
    { type: "float", key: "wallPull", label: "Wall Pull", min: 4, max: 30, default: 12, decimals: 0 },
    { type: "select", key: "slip", label: "Surfaces", options: ["Off", "No Slip", "Ice Everywhere"], default: "Off" },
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

    { type: "label", label: "My Rig", section: true },
    { type: "label", label: "Ghost / Invis" },
    { type: "bool", key: "ghost", label: "Ghost (A toggles)", default: false, desc: "your rig freezes where it is for everyone else" },
    { type: "bool", key: "invis", label: "Invis (B toggles)", default: false, desc: "parks your rig far under the map for everyone else" },
    { type: "bool", key: "below", label: "Below Players", default: false, desc: "your rig sits under the map for everyone while you play normally" },
    { type: "label", label: "Look (everyone sees)" },
    { type: "float", key: "colR", label: "Red", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "colG", label: "Green", min: 0, max: 1, default: 0.4, decimals: 2 },
    { type: "float", key: "colB", label: "Blue", min: 0, max: 1, default: 0.8, decimals: 2 },
    { type: "button", label: "Set Color", onClick: function () { run(function () { setColor(p.colR, p.colG, p.colB); }); } },
    { type: "bool", key: "rgb", label: "RGB Monke", default: false },
    { type: "bool", key: "strobe", label: "Strobe Color", default: false },
    { type: "select", key: "headMod", label: "Head", options: ["Off", "Spin X", "Spin Y", "Spin Z", "Upside Down", "Backwards", "Sideways", "Broken Neck", "Spaz"], default: "Off", desc: "networked: everyone sees your head do it" },
    { type: "bool", key: "noHands", label: "No Hands", default: false },
    { type: "select", key: "bodyMod", label: "Body (everyone sees)", options: ["Off", "Helicopter", "Upside Down", "Lay Down", "Backwards"], default: "Off", desc: "your networked body spins / flips. your hands and head still move" },
    { type: "bool", key: "spaz", label: "Spaz Hands", default: false, desc: "your hands jitter around for everyone" },
    { type: "float", key: "spazAmt", label: "Spaz Amount", min: 0.05, max: 1, default: 0.25, decimals: 2 },
    { type: "bool", key: "fakeLag", label: "Fake Lag", default: false, desc: "your rig freezes for everyone, then jumps to where you are. off while ghost / invis / ride / anti tag use your rig" },
    { type: "int", key: "lagMs", label: "Fake Lag Freeze (ms)", min: 150, max: 2000, default: 600 },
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
    { type: "bool", key: "ghostReal", label: "Where My Rig Really Is", default: true, desc: "when a rig mod moved or turned your networked rig (rig gun, orbit / ride / copy, follow gun, anti tag, body mods): a copy where everyone else sees you" },
    { type: "bool", key: "ghostHome", label: "My Normal Spot When Rig Is Away", default: true, desc: "when your own rig is frozen somewhere else (ghost, invis, below players, tag gun parking): a copy where your rig would normally be" },
    { type: "bool", key: "ghostGun", label: "Rig Gun Preview", default: true, desc: "while aiming the rig gun: a copy where your body will land if you fire" },
    { type: "float", key: "ghostAlpha", label: "Silhouette Opacity", min: 0.05, max: 0.8, default: 0.25, decimals: 2 },
    { type: "select", key: "ghostColReal", label: "Real Rig Colour", options: GUN_COL_OPTS, default: "Cyan", desc: "Custom = the gun's Aim R / G / B" },
    { type: "select", key: "ghostColHome", label: "Normal Spot Colour", options: GUN_COL_OPTS, default: "White" },
    { type: "select", key: "ghostColGun", label: "Rig Gun Preview Colour", options: GUN_COL_OPTS, default: "Purple" },
    { type: "button", label: "Retry Silhouettes", onClick: function () { run(function () { ghostsClear(); gs.ok = true; }); }, desc: "if they turned themselves off after an error" },

    { type: "label", label: "World", section: true },
    { type: "label", label: "Doors / Music" },
    { type: "button", label: "Open All Doors", onClick: function () { run(function () { doorSet(true, false); }); } },
    { type: "button", label: "Close All Doors", onClick: function () { run(function () { doorSet(false, false); }); } },
    { type: "select", key: "doorLock", label: "Door Lock", options: ["Off", "Keep Open", "Keep Shut"], default: "Off", desc: "re-sends the door state every second. reliable as master" },
    { type: "bool", key: "drumSpam", label: "Drum Spam", default: false, desc: "sends the drum set RPC (everyone hears it from you)" },
    { type: "int", key: "drumIdx", label: "Drum", min: 0, max: 20, default: 0 },
    { type: "bool", key: "drumRandom", label: "Random Drum", default: true },
    { type: "bool", key: "instSpam", label: "Instrument Spam", default: false, desc: "random notes on the game's self-only instruments, sent to everyone" },
    { type: "int", key: "instIdx", label: "Instrument", min: 0, max: 20, default: 0 },
    { type: "label", label: "Projectiles (copies with ObjectPools, ~2023)" },
    { type: "int", key: "projIdx", label: "Projectile", min: 0, max: 60, default: 0, desc: "pick from the game's own projectile pool, the Status block shows the name" },
    { type: "bool", key: "projSpam", label: "Projectile Spam [G]", default: false, desc: "right grip fires the chosen projectile out of your right hand (sent like your slingshot). others see it most reliably while you have a slingshot equipped and the interval is 250 ms or slower" },
    { type: "float", key: "projSpeed", label: "Projectile Speed", min: 2, max: 60, default: 20, decimals: 0 },
    { type: "int", key: "projDelay", label: "Projectile Delay (ms)", min: 50, max: 2000, default: 250, desc: "time between shots for spam and rain" },
    { type: "bool", key: "projFeedback", label: "Shot Feedback", default: true, desc: "buzzes your right controller on every shot (where the game has it) and shows a 'sent' count so you know it fired" },
    { type: "bool", key: "projRain", label: "Projectile Rain (all)", default: false, desc: "drops the chosen projectile on every player" },
    { type: "bool", key: "projRainbow", label: "Random Projectile", default: false, desc: "picks a random projectile from the pool every shot" },
    { type: "label", label: "Network Prefabs" },
    { type: "button", label: "Scan Photon Prefabs", onClick: function () { run(prefabScan); } },
    { type: "int", key: "prefabIdx", label: "Prefab", min: 0, max: 80, default: 0, desc: "from the scan (the Status block shows the name). a typed name below wins" },
    { type: "text", key: "prefabName", label: "Prefab Name", default: "" },
    { type: "int", key: "prefabCap", label: "Max Alive Prefabs", min: 1, max: 30, default: 10 },
    { type: "button", label: "Destroy My Prefabs", onClick: function () { run(prefabClear); } },
    { type: "label", label: "Rig Clones / NPCs" },
    { type: "button", label: "Spawn Clone Rig", onClick: function () { run(cloneSpawn); } },
    { type: "button", label: "Record Movement (for clone replay)", onClick: function () { run(recStart); } },
    { type: "int", key: "recSecs", label: "Record Length (s)", min: 3, max: 15, default: 10 },
    { type: "select", key: "cloneMode", label: "Clone Does", options: ["Copy Me", "Statue", "Replay Recording"], default: "Copy Me", desc: "Copy Me = moves its head and hands like you, standing where it spawned. Statue = frozen in the pose you had" },
    { type: "int", key: "cloneCap", label: "Max Clones", min: 1, max: 1, default: 1, desc: "1 for now: a second clone froze PEPSI in testing" },
    { type: "button", label: "Destroy My Clones", onClick: function () { run(cloneClear); } },
    { type: "button", label: "Spawn NPC (AI prefab)", onClick: function () { run(npcSpawn); } },
    { type: "int", key: "npcIdx", label: "NPC", min: 0, max: 20, default: 0, desc: "from the AI-looking prefabs the game has loaded (status shows the name). as master it spawns as a room object so the AI runs" },
    { type: "button", label: "Destroy My NPCs", onClick: function () { run(npcClear); } },

    { type: "label", label: "Visuals (only you)", section: true },
    { type: "bool", key: "chams", label: "Chams / IT ESP", default: false, desc: "players glow through walls: red = it, green = safe" },
    { type: "bool", key: "skeleton", label: "Skeleton ESP", default: false, desc: "lines between every player's hands, body and head (red = it)" },
    { type: "bool", key: "nameTags", label: "Better Name Tags", default: false, desc: "[IT] / [M] and red text on the name above each player" },
    { type: "bool", key: "tracers", label: "Tracers", default: false, desc: "lines from your right hand to every player (only you see them, red = tagged)" },
    { type: "bool", key: "fullBright", label: "Full Bright / No Fog", default: false },
    { type: "select", key: "sky", label: "Sky", options: ["Off", "Black", "White", "Red", "Pink", "Blue", "Green", "Purple"], default: "Off" },

    { type: "label", label: "Info / Tracking", section: true },
    { type: "label", label: "Player Inspector / Mod Check" },
    { type: "bool", key: "inspect", label: "Player Inspector", default: true, desc: "shows ping (estimate), update rate, user id and a mod check under each player in the player list" },
    { type: "bool", key: "modAlert", label: "Alert When Someone Looks Modded", default: true },
    { type: "float", key: "modSpeed", label: "Speed Flag (m/s)", min: 8, max: 40, default: 14, decimals: 0, desc: "average body speed over a second above this, three times in a row = speed / fly flag" },
    { type: "float", key: "armMax", label: "Long Arms Flag (m)", min: 1, max: 3, default: 1.35, decimals: 2, desc: "head to hand distance (scaled by their size) above this, held for a second = long arms flag" },
    { type: "button", label: "Mod Check Report (log)", onClick: function () { run(modReportAll); } },
    { type: "label", label: "Player Tracker" },
    { type: "bool", key: "trackOn", label: "Player Tracker", default: false, desc: "a scout client (custom id + _scout, one more Photon connection) asks Photon's FindFriends where the user ids below are: online or not and which room, private rooms included" },
    { type: "text", key: "trackIds", label: "User IDs (comma separated)", default: "", desc: "the id the ID button in the player list shows, or press Track on a player" },
    { type: "int", key: "trackSec", label: "Check Every (s)", min: 5, max: 120, default: 20 },
    { type: "bool", key: "trackAuto", label: "Auto Join Them", default: false, desc: "joins a tracked player's room when they show up in one (at most every 20 s)" },
    { type: "button", label: "Check Now", onClick: function () { TRK.askAt = 0; } },
    { type: "label", label: "Alerts / Muting" },
    { type: "bool", key: "joinAlerts", label: "Join / Leave Alerts", default: false },
    { type: "bool", key: "muteAll", label: "Mute All Players", default: false, desc: "only on your end. Mute in the player list mutes one person" },

    { type: "label", label: "Bots", section: true },
    { type: "label", label: "Spawn" },
    { type: "text", key: "botName", label: "Bot Name", default: "BOT" },
    { type: "int", key: "botCount", label: "Bot Count", min: 1, max: 50, default: 1, desc: "each bot is its own PlayFab account (custom id + _bot, _bot2, ...) and takes a player slot: capped by the room's free slots. every bot is also a connection on the copy's Photon app: small copies on Photon's free plan allow about 20 online in the WHOLE game, and going over locks everyone out" },
    { type: "bool", key: "botRaise", label: "Raise Room Limit For Bots (master)", default: false, desc: "when you're master and the room is full, raises its max players so the next bot fits (up to 255). without master, bots stop at the room's limit" },
    { type: "button", label: "Spawn Bots", onClick: function () { run(botsSpawn); }, desc: "adds bots until there are Bot Count of them: each logs into PlayFab with its own custom id, joins your room, spawns a rig and moves in the formation" },
    { type: "button", label: "Remove Bots", onClick: function () { run(function () { botsStop("removed"); }); } },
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
    { type: "float", key: "botR", label: "Bot Red", min: 0, max: 1, default: 0.2, decimals: 2 },
    { type: "float", key: "botG", label: "Bot Green", min: 0, max: 1, default: 0.6, decimals: 2 },
    { type: "float", key: "botB", label: "Bot Blue", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "button", label: "Set Bot Colour", onClick: function () { run(function () { botsColor([p.botR, p.botG, p.botB]); }); }, desc: "each bot walks to the colour stump, sends the colour through the game's own RPC, then goes back to the formation" },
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
    { type: "label", label: "Protection" },
    { type: "bool", key: "rpcGuard", label: "RPC Flood Guard", default: true, desc: "drops a player's RPCs / game events past the limit each second (sound spam, vibrate spam, lag RPCs)" },
    { type: "int", key: "rpcMax", label: "Max RPCs Per Second Per Player", min: 10, max: 400, default: 60 },
    { type: "bool", key: "rigGuard", label: "Rig Flood Guard", default: true, desc: "drops a player's rig sync events past the limit (freeze / lag all spams these). normal players send about 10 to 30 a second" },
    { type: "int", key: "rigMax", label: "Max Rig Updates Per Second Per Player", min: 30, max: 400, default: 90 },
    { type: "bool", key: "spawnGuard", label: "Spawn Flood Guard", default: true, desc: "drops network spawns / destroys past 30 a second from one player (prefab spam lag). off for 15 s after joining a room so the join burst always goes through" },
    { type: "bool", key: "autoBlock", label: "Auto Block Flooders", default: true, desc: "a player who floods 3 seconds in a row gets all their events ignored for 15 seconds (room joins / leaves still go through)" },
    { type: "label", label: "Low Memory / Performance" },
    { type: "bool", key: "perfOn", label: "Low Memory Mode", default: true, desc: "turns the game's own graphics down so it uses far less RAM and runs smoother. the first apply hitches once while textures reload" },
    { type: "select", key: "texLimit", label: "Texture Quality", options: ["Full", "Half", "Quarter"], default: "Half", desc: "half = about a quarter of the texture memory" },
    { type: "float", key: "renderScale", label: "Render Resolution", min: 0.5, max: 1.0, default: 0.8, decimals: 2 },
    { type: "bool", key: "noShadows", label: "No Shadows", default: true },
    { type: "bool", key: "noMsaa", label: "No Anti-Aliasing", default: true, desc: "MSAA eye buffers are big on Quest" },
    { type: "float", key: "lodBias", label: "Detail Distance (LOD bias)", min: 0.2, max: 2.0, default: 0.6, decimals: 1 },
    { type: "select", key: "refresh", label: "Refresh Rate", options: ["Game", "72", "80", "90"], default: "72" },
    { type: "select", key: "ffr", label: "Foveated Rendering", options: ["Game", "Off", "Low", "Medium", "High", "High Top"], default: "High" },
    { type: "select", key: "fps", label: "FPS Cap", options: ["Off", "90", "72", "60", "45"], default: "Off" },
    { type: "bool", key: "freeOnRoom", label: "Free Memory On Room Change", default: true, desc: "unloads assets nothing uses anymore + runs the garbage collector a few seconds after every room change" },
    { type: "button", label: "Free Memory Now", onClick: function () { run(function () { freeMemory(true); }); } },
    { type: "label", label: "Game Fixes" },
    { type: "bool", key: "sbFix", label: "Scoreboard Error Fix", default: true, desc: "PEPSI's scoreboard lines threw an error every frame for every player without a rig (bots, extra players): ~125 logged exceptions a second. pauses those lines until their player has a rig" },
    { type: "bool", key: "quietLogs", label: "Mute Game Logs", default: false, desc: "turns off Unity's logger: no more logcat spam from the game (makes logcat useless for debugging the game while on)" },
];
var p = props(DEFS);

// ------------------------------------------------------------------------------------------
// basics
// ------------------------------------------------------------------------------------------
var G = { ok: false, initErr: "", notGT: false };
var seenErr = {};
function run(fn) { mainThread(function () { try { fn(); } catch (e) { log("error: " + e); notify(String(e).slice(0, 120), 4, "error", "GT Copy"); } }); }
var perf = {};
function safe(name, fn) {
    var t0 = Date.now();
    try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } }
    var dt = Date.now() - t0, pr = perf[name] || (perf[name] = { avg: 0, max: 0, at: 0 });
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
function alive(o) { return o && !(o.isNull && o.isNull()); }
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
    if (c && (c.v ? now - c.t < 2000 : now - c.t < 3000)) return c.v;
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
function findM(klass, name, count) {
    for (var k = klass; k; k = k.parent) {
        var ms = k.methods;
        for (var i = 0; i < ms.length; i++) if (ms[i].name === name && (count === undefined || ms[i].parameterCount === count)) return ms[i];
    }
    return null;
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
function rigBody(r) { var b = fieldOf(r, ["bodyTransform"]); return alive(b) ? X(b.method("get_position").invoke()) : pos3(r); }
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
    if (now - mgrCache.t < 1000) return mgrCache.m;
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
function setMatSelf(i) {
    var did = false;
    if (hasM(G.offRig.class, "ChangeMaterialLocal")) { safe("matlocal", function () { call(G.offRig, "ChangeMaterialLocal", [i]); }); did = true; }
    if (C.VRRig && hasM(C.VRRig, "ChangeMaterial") && myNetRig()) { rpc(myView(), "ChangeMaterial", RT.All, [{ i: i }]); did = true; }
    if (!did) {
        G.offRig.field("setMatIndex").value = i;
        if (!G.matWarned) { G.matWarned = true; notify("this copy has no material RPC: your material only changes on your screen (as master, use Infection Mat Spam)", 6, "warning", "GT Copy"); }
    }
}
function setMatOther(pl, i) {
    if (!C.VRRig || !hasM(C.VRRig, "ChangeMaterial")) throw new Error("this copy has no ChangeMaterial RPC (use Infection Mat Spam as master)");
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    rpc(viewOf(r), "ChangeMaterial", RT.All, [{ i: i }]);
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
    return p.projRainbow ? l[Math.floor(Math.random() * l.length)] : l[Math.min(p.projIdx, l.length - 1)];
}
function launchProj(from, velv) {
    var a = projArgs(from, velv);
    rpc(mgrView(), "LaunchSlingshotProjectile", RT.All, a.args);
    proj.sent = (proj.sent || 0) + 1; proj.lastName = a.name; proj.lastAt = Date.now();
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
        safe("projectile spam", function () { var d = fwd(G.rightHand); launchProj(add3(pos3(G.rightHand), mul3(d, 0.2)), mul3(d, p.projSpeed)); });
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
var bt = { hit: 0, lives: 0, target: 0 };
function modesStep(now) {
    var ms = Math.max(100, p.spamMs);
    if (p.infLives && isMaster() && now - bt.lives > 500) { bt.lives = now; safe("infinite lives", function () { battleLives(localP(), 3); }); }
    if (p.hitSpam && now - bt.hit > ms) { bt.hit = now; safe("hit spam", function () { everyone(battleHit); }); }
    if (p.autoTarget && !tq.list.length && now - bt.target > 1000) { bt.target = now; safe("auto target", tagMyTarget); }
}

// ------------------------------------------------------------------------------------------
// PeakPriv ports: photon prefabs, rig mods, anti moderator, region, fps, movement+
// ------------------------------------------------------------------------------------------
var pf = { list: [], alive: [], last: 0 };
function prefabScan() {
    var names = {};
    safe("prefab pool", function () {
        var pool = pn("get_PrefabPool");
        var cache = fieldOf(pool, ["ResourceCache"]);
        var ents = fieldOf(cache, ["_entries", "entries"]);
        for (var i = 0; ents && i < ents.length; i++) { var e = ents.get(i); if (Number(e.field("hashCode").value) >= 0) names[str(e.field("key").value)] = 1; }
    });
    safe("prefab views", function () {
        var arr = C.UObject.method("FindObjectsOfType", 1).invoke(C.PView.type.object);
        for (var i = 0; i < arr.length; i++) { var n = str(arr.get(i).method("get_gameObject").invoke().method("get_name").invoke()).replace(/\(Clone\)$/, "").trim(); if (n) names[n] = 1; }
    });
    pf.list = Object.keys(names).sort();
    pf.list.forEach(function (n) { console.log("[prefab] " + n); });
    notify(pf.list.length + " prefabs found, names printed to the terminal", 4, "info", "Prefabs");
}
function prefabName() { var t = String(p.prefabName || "").trim(); if (t) return t; if (!pf.list.length) throw new Error("scan or type a prefab name first"); return pf.list[Math.min(p.prefabIdx, pf.list.length - 1)]; }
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

// ---- rig clones: a second "Gorilla Player Networked" owned by you. The game's own VRRig script on it would copy
// your body every frame (so it would sit inside you) and may grab GorillaTagger.myVRRig, so: myVRRig is put back,
// the clone's VRRig is switched off after it starts, and the plugin poses it itself. PUN still serialises a
// disabled observed component, so everyone sees where it is put
var cl = { list: [], npcs: [], prefab: null, mine: null, fixUntil: 0, told: {}, getComp: null };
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
    log("clone: rig prefab is '" + name + "' (" + (byRig ? "has a VRRig" : byName ? "by name" : "guessed from your rig") + ", " + es.length + " cached prefabs)");
    return (cl.prefab = name);
}
function lookAt(f) { return X4(core().class("UnityEngine.Quaternion").method("LookRotation", 1).invoke(f)); }
function X4(q) { return [q.field("x").value, q.field("y").value, q.field("z").value, q.field("w").value]; }
function cloneSpawn() {
    if (!inRoom()) throw new Error("join a room first");
    cl.list = cl.list.filter(function (c) { return alive(c.go) && opt(function () { return !c.go.method("get_gameObject").invoke().isNull(); }, true); });
    if (cl.list.length >= p.cloneCap) throw new Error("already " + cl.list.length + " clones (Max Clones)");
    var name = rigPrefabName();
    var mine = myNetRig(); if (mine) cl.mine = mine;
    var f = fwd(G.head); f[1] = 0; var l = len3(f) || 1; f = mul3(f, 1 / l);
    var at = add3(rigBody(G.offRig), mul3(f, 1.6 + cl.list.length * 0.9));
    var rot = opt(function () { return lookAt(mul3(f, -1)); }, [0, 0, 0, 1]);
    var go = pnSpawn(name, at, rot, false);
    var rig = opt(function () { return goComp(go, C.VRRig); }, null);
    cl.list.push({ go: go, rig: rig, at: at, rot: rot, born: Date.now(), off: false });
    cl.fixUntil = Date.now() + 4000;
    var after = myNetRig();
    log("clone: spawned #" + cl.list.length + " at " + at.map(function (v) { return v.toFixed(1); }).join(",") + ", VRRig " + (rig ? "found" : "MISSING") +
        ", myVRRig " + (after && mine && after.handle.equals(mine.handle) ? "unchanged" : "CHANGED (will restore)"));
    notify("clone " + cl.list.length + "/" + p.cloneCap + " spawned", 3, "success", "Clones");
}
function cloneClear() {
    var n = 0;
    while (cl.list.length) { var c = cl.list.shift(); safe("clone destroy", function () { pnDestroyGO().invoke(c.go); n++; }); }
    if (n) notify("destroyed " + n + " clone(s)", 3, "info", "Clones");
}
var MAPS = ["head", "leftHand", "rightHand"];
function cloneStep(now) {
    if (!cl.list.length) return;
    // keep the game pointed at your real networked rig (a new rig's Start can take over myVRRig)
    if (cl.mine && alive(cl.mine)) {
        var cur = myNetRig();
        if (!cur || !cur.handle.equals(cl.mine.handle)) {
            safe("clone restore myVRRig", function () { G.tagger.field("myVRRig").value = cl.mine; });
            if (!cl.told.restore) { cl.told.restore = 1; log("clone: the clone took over myVRRig, put your real rig back"); }
        }
    }
    cl.list = cl.list.filter(function (c) { return alive(c.go) && opt(function () { return !!c.go.method("get_activeInHierarchy").invoke(); }, false); });
    cl.list.forEach(function (c) {
        if (!c.rig) return;
        // let Start() run (PUN / rig setup), then take over
        if (!c.off && now - c.born > 600) { safe("clone disable rig", function () { c.rig.method("set_enabled").invoke(false); }); c.off = true; }
        if (!c.off) return;
        var t = tr(c.rig);
        t.method("set_position").invoke(c.at);
        t.method("set_rotation").invoke(c.rot);
        if (p.cloneMode === "Replay Recording" && recd.frames.length > 1 && !recd.on) { safe("clone replay", function () { replayOn(c, now); }); return; }
        if (p.cloneMode === "Copy Me") safe("clone copy", function () {
            MAPS.forEach(function (n) {
                var src = G.offRig.field(n).value.field("rigTarget").value, dst = c.rig.field(n).value.field("rigTarget").value;
                dst.method("set_localPosition").invoke(src.method("get_localPosition").invoke());
                dst.method("set_localRotation").invoke(src.method("get_localRotation").invoke());
            });
        });
    });
}
function npcNames() {
    var rigName = opt(rigPrefabName, "");
    return opt(poolEntries, []).map(function (e) { return e.key; }).filter(function (k) { return k && k !== rigName && /ai\b|ai_|monk|ghost|enemy|bot|lava|roam/i.test(k) && !/manager|counter|target/i.test(k); }).sort();
}
function npcSpawn() {
    if (!inRoom()) throw new Error("join a room first");
    var ns = npcNames();
    if (!ns.length) throw new Error("no AI prefabs loaded in this map (try another map, or Scan Photon Prefabs and send me the log)");
    var name = ns[Math.min(p.npcIdx, ns.length - 1)];
    cl.npcs = cl.npcs.filter(function (o) { return alive(o); });
    if (cl.npcs.length >= 5) throw new Error("already 5 NPCs");
    var f = fwd(G.head); f[1] = 0; f = mul3(f, 1 / (len3(f) || 1));
    var go = pnSpawn(name, add3(rigBody(G.offRig), mul3(f, 2.5)), null, isMaster());
    cl.npcs.push(go);
    log("npc: spawned '" + name + "' (" + (isMaster() ? "room object" : "player object") + "), choices: " + ns.join(" | "));
    notify("spawned " + name, 3, "success", "NPC");
}
function npcClear() { while (cl.npcs.length) { var o = cl.npcs.shift(); safe("npc destroy", function () { pnDestroyGO().invoke(o); }); } }

var rg = { headWas: null, handsWas: null, strobe: 0, strobeOn: false, tr: {}, cp: null, prevA: false, prevX: false, prevY: false, modAt: 0, fps: "Off" };
function headOffs() { return modRigs().map(function (r) { return r.field("head").value.field("trackingRotationOffset").value; }); }
function setV(v, x, y, z) { v.field("x").value = x; v.field("y").value = y; v.field("z").value = z; }
function rigModStep(now) {
    var hs = opt(headOffs, []);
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
    var hrs = modRigs();
    if (p.noHands) {
        if (!rg.handsWas) rg.handsWas = hrs.map(function (r) { return hands.map(function (n) { return X(r.field(n).value.field("trackingPositionOffset").value); }); });
        hrs.forEach(function (r) { hands.forEach(function (n) { r.field(n).value.field("trackingPositionOffset").value.field("y").value = 999; }); });
    } else if (rg.handsWas) {
        hrs.forEach(function (r, ri) { var ws = rg.handsWas[ri] || rg.handsWas[0]; hands.forEach(function (n, i) { setV(r.field(n).value.field("trackingPositionOffset").value, ws[i][0], ws[i][1], ws[i][2]); }); });
        rg.handsWas = null;
    }
    if (p.strobe && now - rg.strobe > Math.max(200, p.spamMs)) { rg.strobe = now; rg.strobeOn = !rg.strobeOn; var c = rg.strobeOn ? 1 : 0; safe("strobe", function () { setColor(c, c, c); }); }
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
            if (!o) {
                var go = C.GameObject.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_tracer"));
                var lr = go.method("AddComponent", 1).invoke(tryClass(["UnityEngine.LineRenderer"], [core()]).type.object);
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
// Starseed strips Application.set_targetFrameRate from metadata: fall back to the engine's internal call
function setTargetFps(v) {
    var A = core().class("UnityEngine.Application");
    if (hasM(A, "set_targetFrameRate")) { A.method("set_targetFrameRate").invoke(v); return; }
    var f = icall("UnityEngine.Application::set_targetFrameRate", "void", ["int"]);
    if (!f) throw new Error("no set_targetFrameRate in this copy");
    f(v);
}
function fpsStep() {
    if (p.fps === rg.fps) return;
    rg.fps = p.fps;
    setTargetFps(p.fps === "Off" ? -1 : parseInt(p.fps, 10));
}
function moveExtraStep(dt) {
    if (p.lowGrav) G.rb.method("AddForce", 2).invoke([0, 6.5, 0], 5);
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
function tryOnStep(now) {
    if (p.bigTryOn) {
        if (!cosx.trig.length && now - cosx.at > 3000) {
            cosx.at = now;
            var K = tryClass(["CosmeticBoundaryTrigger"]);
            var arr = K ? opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(K.type.object); }, null) : null;
            for (var i = 0; arr && i < arr.length; i++) { var t = tr(arr.get(i)); cosx.trig.push({ t: t, s: X(t.method("get_localScale").invoke()) }); }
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
// low memory / performance. Unity's QualitySettings setters are stripped from some copies' metadata, so they are
// called through the engine's internal calls (il2cpp_resolve_icall), and refresh rate / foveation go straight
// to libOVRPlugin's exports (works even where the OVR C# classes are obfuscated)
// ------------------------------------------------------------------------------------------
var icalls = {};
function icall(name, ret, args) {
    var key = name + "|" + ret + "|" + args.join(",");
    if (icalls[key] !== undefined) return icalls[key];
    var fn = null;
    try {
        var ra = Il2Cpp.module.findExportByName("il2cpp_resolve_icall");
        if (!ra) throw new Error("no il2cpp_resolve_icall");
        var res = new NativeFunction(ra, "pointer", ["pointer"]);
        var ptr = res(Memory.allocUtf8String(name));
        if (!ptr.isNull()) fn = new NativeFunction(ptr, ret, args);
    } catch (e) { log("icall " + name + ": " + e); }
    return (icalls[key] = fn);
}
function ovrp(name, ret, args) {
    var key = "ovrp|" + name;
    if (icalls[key] !== undefined) return icalls[key];
    var fn = null;
    try {
        var mod = Process.findModuleByName("libOVRPlugin.so");
        var a = mod ? mod.findExportByName(name) : null;
        if (a) fn = new NativeFunction(a, ret, args);
    } catch (e) { log("ovrp " + name + ": " + e); }
    return (icalls[key] = fn);
}
function qset(prop, type, v) { var f = icall("UnityEngine.QualitySettings::set_" + prop, "void", [type]); if (!f) throw new Error("no QualitySettings." + prop); f(v); }
function qget(prop, type) { var f = icall("UnityEngine.QualitySettings::get_" + prop, type, []); return f ? f() : null; }
var perf2 = { applied: "", orig: null, at: 0, freeAt: 0, freed: 0, last: "" };
function perfWant() {
    if (!p.perfOn) return "off";
    return [p.texLimit, p.renderScale, p.noShadows, p.noMsaa, p.lodBias, p.refresh, p.ffr].join("|");
}
function perfSaveOrig() {
    if (perf2.orig) return;
    perf2.orig = {
        tex: opt(function () { return qget("masterTextureLimit", "int"); }, 0),
        shadows: opt(function () { return qget("shadows", "int"); }, null),
        shadowDist: opt(function () { return qget("shadowDistance", "float"); }, null),
        aa: opt(function () { return qget("antiAliasing", "int"); }, null),
        lod: opt(function () { return qget("lodBias", "float"); }, null),
        lights: opt(function () { return qget("pixelLightCount", "int"); }, null),
        scale: opt(function () { return Number(tryClass(["UnityEngine.XR.XRSettings"], [img("UnityEngine.VRModule"), img("UnityEngine.XRModule")]).method("get_eyeTextureResolutionScale").invoke()); }, 1),
        ffr: opt(function () { var b = Memory.alloc(4); ovrp("ovrp_GetTiledMultiResLevel", "int", ["pointer"])(b); return b.readS32(); }, null),
    };
}
function setRenderScale(v) {
    var XS = tryClass(["UnityEngine.XR.XRSettings"], [img("UnityEngine.VRModule"), img("UnityEngine.XRModule")]);
    if (XS && hasM(XS, "set_eyeTextureResolutionScale")) { XS.method("set_eyeTextureResolutionScale").invoke(v); return; }
    var f = icall("UnityEngine.XR.XRSettings::set_eyeTextureResolutionScale", "void", ["float"]); if (f) f(v);
}
function perfApply() {
    var want = perfWant();
    if (want === perf2.applied) return;
    perfSaveOrig();
    var o = perf2.orig, done = [];
    if (want === "off") {
        safe("perf restore", function () {
            if (o.tex !== null) qset("masterTextureLimit", "int", o.tex);
            if (o.shadows !== null) qset("shadows", "int", o.shadows);
            if (o.shadowDist !== null) qset("shadowDistance", "float", o.shadowDist);
            if (o.aa !== null) qset("antiAliasing", "int", o.aa);
            if (o.lod !== null) qset("lodBias", "float", o.lod);
            if (o.lights !== null) qset("pixelLightCount", "int", o.lights);
            setRenderScale(o.scale || 1);
            if (o.ffr !== null) { var f = ovrp("ovrp_SetTiledMultiResLevel", "int", ["int"]); if (f) f(o.ffr); }
        });
        perf2.applied = want; perf2.last = "restored the game's settings"; return;
    }
    safe("perf textures", function () { qset("masterTextureLimit", "int", p.texLimit === "Quarter" ? 2 : p.texLimit === "Half" ? 1 : 0); done.push("textures " + p.texLimit); });
    safe("perf scale", function () { setRenderScale(p.renderScale); done.push("scale " + p.renderScale); });
    safe("perf shadows", function () {
        if (p.noShadows) { qset("shadows", "int", 0); qset("shadowDistance", "float", 0); qset("pixelLightCount", "int", 0); done.push("no shadows"); }
        else if (o.shadows !== null) { qset("shadows", "int", o.shadows); if (o.shadowDist !== null) qset("shadowDistance", "float", o.shadowDist); if (o.lights !== null) qset("pixelLightCount", "int", o.lights); }
    });
    safe("perf msaa", function () { if (p.noMsaa) { qset("antiAliasing", "int", 0); done.push("no MSAA"); } else if (o.aa !== null) qset("antiAliasing", "int", o.aa); });
    safe("perf lod", function () { qset("lodBias", "float", p.lodBias); done.push("lod " + p.lodBias); });
    safe("perf refresh", function () {
        if (p.refresh === "Game") return;
        var f = ovrp("ovrp_SetSystemDisplayFrequency", "int", ["float"]); if (!f) throw new Error("no ovrp_SetSystemDisplayFrequency");
        f(parseFloat(p.refresh)); done.push(p.refresh + " Hz");
    });
    safe("perf ffr", function () {
        if (p.ffr === "Game") return;
        var lv = { "Off": 0, "Low": 1, "Medium": 2, "High": 3, "High Top": 4 }[p.ffr];
        var f = ovrp("ovrp_SetTiledMultiResLevel", "int", ["int"]); if (!f) throw new Error("no ovrp_SetTiledMultiResLevel");
        f(lv); done.push("FFR " + p.ffr);
    });
    perf2.applied = want; perf2.last = done.join(", ");
    log("low memory mode: " + perf2.last);
}
function freeMemory(manual) {
    var t0 = Date.now();
    var R = core().class("UnityEngine.Resources");
    if (hasM(R, "UnloadUnusedAssets")) R.method("UnloadUnusedAssets").invoke();
    else { var f = icall("UnityEngine.Resources::UnloadUnusedAssets", "pointer", []); if (f) f(); }
    safe("gc", function () { Il2Cpp.corlib.class("System.GC").method("Collect", 0).invoke(); });
    perf2.freed++;
    if (manual) notify("freed unused memory (" + (Date.now() - t0) + " ms)", 3, "success", "Low Memory");
}
function perfStep(now) {
    if (now - perf2.at > 1000) { perf2.at = now; perfApply(); }
    if (perf2.freeAt && now >= perf2.freeAt) { perf2.freeAt = 0; safe("free memory", function () { freeMemory(false); }); }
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
        // v3.8.2: enter-only hook. replacing OnEvent (v3.8) or attaching an onLeave (v3.8.1, to put the code back) both
        // leave a Frida frame under OnEvent, and an exception in it (a modder's malformed event) can't unwind through
        // that frame: the game aborts with "uncaught Il2CppExceptionWrapper". a dropped event just gets its code set to
        // 0 (PUN ignores it); PUN writes Code again for every event it reads, so it never needs putting back
        pg.listener = Interceptor.attach(addr, {
            onEnter: function (args) {
                var ev = st ? args[0] : args[1];
                try { if (check(ev)) ev.add(offCode).writeU8(0); } catch (e) {}
            },
        });
        pg.on = true; pg.addr = addr;
        log("protection: watching PhotonNetwork.OnEvent (code@" + offCode + " sender@" + offSender + ")");
    } catch (e) { pg.failed = true; log("protection unavailable: " + e); }
}
function guardOff() { if (pg.on) { try { if (pg.listener) pg.listener.detach(); Interceptor.flush(); } catch (e) {} pg.listener = null; pg.on = false; pg.addr = null; } }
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
var am = { at: 0, tries: 0, wins: 0, lost: 0, was: false };
function alwaysMasterStep(now) {
    if (!p.alwaysMaster || !inRoom()) { am.was = false; return; }
    var me = isMaster();
    if (me) { if (!am.was) am.wins++; am.was = true; return; }
    if (am.was) { am.lost++; am.was = false; }
    if (now - am.at < Math.max(300, p.masterMs)) return;
    am.at = now; am.tries++;
    pn("SetMasterClient", [localP()]);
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
    safe("huntinfo", function () { var t = huntTarget(), h = huntHunter(); info.huntT = t ? pname(t) : "none"; info.huntH = h ? pname(h) : "none"; });
    if (!proj.list) safe("projload", projLoad);
    info.players = others().map(function (pl) { return { pl: pl, a: actor(pl), name: pname(pl), master: opt(function () { return !!pl.method("get_IsMasterClient").invoke(); }, false), tagged: isTagged(pl) }; });
}

// ------------------------------------------------------------------------------------------
// guns (aim line from the right hand). every gun (tag / vibrate / slow / mat / teleport / prefab / rig / ID / grab /
// grapple) draws through gunDraw: one line + end dot, the aim colour while aiming, the lock colour once it snaps
// onto a target. the Gun Look settings shape it (colours, width, pattern, curve maths, end dot, buzz + sounds)
// ------------------------------------------------------------------------------------------
var gun = { line: null, dot: null, last: 0, lineMat: null, dotMat: null, dotRend: null, dotShape: "", tex: null, texKey: "",
    shown: false, drew: false, wasLocked: false, end: null, at: 0, n: 0, wKey: "", cKey: "", vKey: "", dKey: "", jit: null, jitAt: 0, buzzAt: 0, sndAt: 0 };
var matCache = {};
function gunMat(c) {
    var key = c.join(",");
    var m0 = matCache[key];
    if (m0 && alive(m0)) return m0;
    return (matCache[key] = gunMatNew(c));
}
function gunMatNew(c) {
    // GUI/Text Shader draws on top of everything; stripped from some builds, so try other always-included unlit ones
    var S = core().class("UnityEngine.Shader"), sh = null;
    ["GUI/Text Shader", "Sprites/Default", "Unlit/Color", "Universal Render Pipeline/Unlit", "Hidden/Internal-Colored", "Standard"].some(function (n) {
        var x = opt(function () { return S.method("Find").invoke(Il2Cpp.string(n)); }, null);
        if (alive(x)) { sh = x; return true; } return false;
    });
    if (!sh) throw new Error("no usable shader for the gun line");
    var M = core().class("UnityEngine.Material"), m = M.alloc(), ctor = null;
    M.methods.forEach(function (x) { if (!ctor && x.name === ".ctor" && x.parameterCount === 1 && x.parameters[0].type.name === "UnityEngine.Shader") ctor = x; });
    ctor.bind(m).invoke(sh);
    m.method("set_color").invoke(c);
    return m;
}
var GUN_PRIM = { Sphere: 0, Capsule: 1, Cylinder: 2, Cube: 3 };
function gunDotNew() {
    var dot = C.GameObject.method("CreatePrimitive").invoke(GUN_PRIM[p.gunDotShape] !== undefined ? GUN_PRIM[p.gunDotShape] : 0);
    safe("dotcol", function () { C.UObject.method("Destroy", 1).invoke(dot.method("GetComponent", 1).invoke(physics().class("UnityEngine.Collider").type.object)); });
    if (!alive(gun.dotMat)) gun.dotMat = gunMatNew([1, 1, 1, 1]);
    gun.dotRend = dot.method("GetComponent", 1).invoke(core().class("UnityEngine.Renderer").type.object);
    gun.dotRend.method("set_material").invoke(gun.dotMat);
    safe("dot shadows", function () { gun.dotRend.method("set_shadowCastingMode").invoke(0); gun.dotRend.method("set_receiveShadows").invoke(false); });
    safe("dontdestroy", function () { C.UObject.method("DontDestroyOnLoad").invoke(dot); });
    gun.dotShape = p.gunDotShape; gun.dKey = ""; gun.cKey = "";
    return dot;
}
function gunObjs() {
    // scene change destroyed them
    if (gun.line && (!alive(gun.line.go) || !alive(gun.dot) || !alive(gun.line.lr) || !alive(gun.lineMat) || !alive(gun.dotMat))) gunClear();
    if (gun.line && gun.dotShape !== p.gunDotShape) {
        safe("dot reshape", function () { C.UObject.method("Destroy", 1).invoke(gun.dot); });
        gun.dot = gunDotNew(); gun.dot.method("SetActive").invoke(gun.shown && p.gunDotShape !== "None");
    }
    if (gun.line) return;
    var go = C.GameObject.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_gun_line"));
    var LR = tryClass(["UnityEngine.LineRenderer"], [core()]);
    var lr = go.method("AddComponent", 1).invoke(LR.type.object);
    safe("gun line setup", function () { lr.method("set_useWorldSpace").invoke(true); lr.method("set_numCapVertices").invoke(4); lr.method("set_numCornerVertices").invoke(2); });
    safe("gun line shadows", function () { lr.method("set_shadowCastingMode").invoke(0); lr.method("set_receiveShadows").invoke(false); });
    safe("gun line tile", function () { lr.method("set_textureMode").invoke(1); }); // Tile: the pattern repeats per metre
    gun.lineMat = gunMatNew([1, 1, 1, 1]);
    lr.method("set_material").invoke(gun.lineMat);
    safe("dontdestroy", function () { C.UObject.method("DontDestroyOnLoad").invoke(go); });
    gun.line = { go: go, lr: lr }; gun.n = 0; gun.wKey = gun.cKey = gun.vKey = gun.texKey = "";
    gun.dot = gunDotNew();
    gun.shown = true; gunShow(false);
}
function gunShow(on) {
    if (!gun.line) { gun.shown = false; return; }
    if (on === gun.shown) return;
    gun.shown = on;
    safe("gun show", function () { gun.line.go.method("SetActive").invoke(on); gun.dot.method("SetActive").invoke(on && p.gunDotShape !== "None"); });
}
function gunClear() {
    try { if (gun.line) { C.UObject.method("Destroy", 1).invoke(gun.line.go); C.UObject.method("Destroy", 1).invoke(gun.dot); } } catch (e) {}
    [gun.lineMat, gun.dotMat, gun.tex].forEach(function (o) { try { if (alive(o)) C.UObject.method("Destroy", 1).invoke(o); } catch (e) {} });
    gun.line = gun.dot = gun.lineMat = gun.dotMat = gun.tex = gun.dotRend = null; gun.shown = false; gun.end = null;
}
// end of frame: hide the line when no gun drew it this frame
function gunEnd() { if (!gun.drew && gun.shown) { gunShow(false); gun.wasLocked = gun.wasSugg = false; } gun.drew = false; }

// pattern: a 16 px alpha mask tiled along the line (GUI/Text + Sprites shaders read it; Unlit/Color draws solid)
var GUN_MASK = {
    Dashed: function (i) { return i < 10; },
    Dotted: function (i) { return i % 8 < 3; },
    "Dash Dot": function (i) { return i < 8 || (i >= 11 && i < 13); },
    Beads: function (i) { var x = (i % 8) - 3.5; return Math.max(0, 1 - Math.abs(x) / 4); }
};
function gunTex() {
    var pat = GUN_MASK[p.gunPattern] ? p.gunPattern : "Solid";
    if (gun.texKey === pat && (pat === "Solid" || alive(gun.tex))) return;
    gun.texKey = pat;
    if (pat === "Solid") { safe("gun tex off", function () { gun.lineMat.method("set_mainTexture").invoke(NULL); }); return; }
    if (!alive(gun.tex)) {
        var T = core().class("UnityEngine.Texture2D"), t = T.alloc();
        t.method(".ctor", 2).invoke(16, 1);
        safe("gun tex wrap", function () { t.method("set_wrapMode").invoke(0); t.method("set_filterMode").invoke(0); });
        gun.tex = t;
    }
    var f = GUN_MASK[pat];
    for (var i = 0; i < 16; i++) { var a = f(i); gun.tex.method("SetPixel", 3).invoke(i, 0, [1, 1, 1, a === true ? 1 : a === false ? 0 : a]); }
    gun.tex.method("Apply", 0).invoke();
    gun.lineMat.method("set_mainTexture").invoke(gun.tex);
}
var GUN_COLS = { White: [1, 1, 1], Red: [1, 0.2, 0.2], Orange: [1, 0.55, 0.1], Yellow: [1, 0.95, 0.2], Green: [0.2, 1, 0.3],
    Cyan: [0.2, 0.95, 1], Blue: [0.25, 0.45, 1], Purple: [0.65, 0.3, 1], Pink: [1, 0.4, 0.8], Black: [0.05, 0.05, 0.05] };
function gunCol(name, rgb, t) {
    if (name === "Rainbow") return hsv((t * 0.5) % 1);
    if (name === "Custom") return rgb;
    return GUN_COLS[name] || [1, 1, 1];
}
function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function unit3(v) { var l = len3(v); return l > 1e-5 ? mul3(v, 1 / l) : [0, 0, 1]; }
function tri(x) { x = x - Math.floor(x); return 4 * Math.abs(x - 0.5) - 1; } // triangle wave, period 1, -1..1

// the line's points: the shape maths. f runs 0 (hand) to 1 (tip); env pins both ends so waves start + end on the line
function gunPoints(from, to, aimDir, t, now) {
    var d = sub3(to, from), L = len3(d), dir = unit3(d), shape = p.gunCurve;
    var n = shape === "Straight" ? 2 : Math.max(3, p.gunPoints);
    var up = Math.abs(dir[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    var r = unit3(cross3(dir, up)), u = cross3(r, dir);
    var A = p.gunAmp, cyc = p.gunFreq * L, ph = t * p.gunWaveSpeed;
    var ctrl = add3(from, mul3(aimDir, L * p.gunBend)); // bend: leaves the hand straight, curves into the target
    if (shape === "Lightning" && (!gun.jit || gun.jit.length !== n * 2 || now - gun.jitAt > 70)) {
        gun.jitAt = now; gun.jit = [];
        for (var k = 0; k < n * 2; k++) gun.jit.push(Math.random() * 2 - 1);
    }
    var pts = [];
    for (var i = 0; i < n; i++) {
        var f = i / (n - 1), env = Math.sin(Math.PI * f), base, off = 0, off2 = 0;
        if (shape === "Bend") { var g = 1 - f; base = add3(add3(mul3(from, g * g), mul3(ctrl, 2 * g * f)), mul3(to, f * f)); }
        else base = add3(from, mul3(d, f));
        switch (shape) {
            case "Sine Wave": off = Math.sin(2 * Math.PI * cyc * f - ph) * env; break;
            case "Spiral": var th = 2 * Math.PI * cyc * f - ph; off = Math.cos(th) * env; off2 = Math.sin(th) * env; break;
            case "Zigzag": off = tri(cyc * f - ph / (2 * Math.PI)) * env; break;
            case "Lightning": off = gun.jit[i * 2] * env; off2 = gun.jit[i * 2 + 1] * env; break;
            case "Pulse Wave": var c0 = (ph / (2 * Math.PI)) % 1, x = (f - c0) * 8; off = Math.exp(-x * x) * env * 1.5; break;
            case "Heartbeat": var hb = (t * p.gunWaveSpeed * 0.25) % 1, y = (f - hb) * 14; off = (Math.exp(-y * y) - 0.5 * Math.exp(-(y - 1.2) * (y - 1.2))) * env * 1.5; break;
        }
        pts.push(add3(base, add3(mul3(u, off * A), mul3(r, off2 * A))));
    }
    return pts;
}

// draw the gun line from the hand to `to`. state: 0 / false = aiming, 1 = suggestion (over a target, trigger not held:
// locked colour but dimmed, no pulse), 2 / true = locked (full locked colour, dot pulse, lock buzz + sound)
function gunDraw(from, to, state, now) {
    var locked = state === true || state === 2, sugg = state === 1;
    gunObjs();
    gun.drew = true;
    if (!gun.shown) gun.end = null; // reappearing: the smoothed tip starts at the aim point, not where it was
    var t = now / 1000, dt = gun.at ? Math.min(0.1, (now - gun.at) / 1000) : 0.016; gun.at = now;
    // end smoothing: the tip trails the aim point (frame-rate independent)
    if (!gun.end || p.gunSmooth <= 0) gun.end = to;
    else { var k = 1 - Math.pow(p.gunSmooth, dt * 60); gun.end = add3(gun.end, mul3(sub3(to, gun.end), k)); }
    var end = gun.end, lr = gun.line.lr;
    var pts = gunPoints(from, end, fwd(G.rightHand), t, now);
    if (gun.n !== pts.length) { lr.method("set_positionCount").invoke(pts.length); gun.n = pts.length; }
    for (var i = 0; i < pts.length; i++) lr.method("SetPosition").invoke(i, pts[i]);

    // width (pulse breathes it), taper thins the tip
    var w = p.gunWidth * (p.gunPattern === "Pulse" ? 0.75 + 0.5 * (0.5 + 0.5 * Math.sin(t * 8)) : 1) * (locked && p.gunLockThick ? 1.6 : 1);
    var wk = w.toFixed(4) + "/" + p.gunTaper;
    if (gun.wKey !== wk) { gun.wKey = wk; lr.method("set_startWidth").invoke(w); lr.method("set_endWidth").invoke(w * (1 - p.gunTaper * 0.95)); }

    // colour
    var cAim = gunCol(p.gunCol, [p.gunR, p.gunG, p.gunB], t), cLock = gunCol(p.gunLockCol, [p.gunLR, p.gunLG, p.gunLB], t);
    var c = locked || sugg ? cLock : cAim, grad = p.gunPattern === "Gradient";
    var a = p.gunAlpha * (sugg ? 0.45 : 1);
    if (p.gunPattern === "Strobe") a *= Math.floor(t * 14) % 2 ? 1 : 0.15;
    var col = grad ? [1, 1, 1, a] : [c[0], c[1], c[2], a], ck = col.map(function (x) { return x.toFixed(2); }).join(",") + "|" + c.map(function (x) { return x.toFixed(2); }).join(",");
    if (gun.cKey !== ck) { gun.cKey = ck; gun.lineMat.method("set_color").invoke(col); gun.dotMat.method("set_color").invoke([c[0], c[1], c[2], Math.max(a, 0.6)]); }
    // vertex colours (times the material colour): Fade goes see-through at the hand, Gradient runs aim colour at the
    // hand -> lock colour at the tip (locked: lock colour all the way)
    var vs = [1, 1, 1, 1], ve = [1, 1, 1, 1];
    if (p.gunPattern === "Fade") vs = [1, 1, 1, 0.05];
    if (grad) { var g0 = locked ? cLock : cAim; vs = [g0[0], g0[1], g0[2], 1]; ve = [cLock[0], cLock[1], cLock[2], 1]; }
    var vk = vs.concat(ve).map(function (x) { return x.toFixed(2); }).join(",");
    if (gun.vKey !== vk) { gun.vKey = vk; safe("gun vcol", function () { lr.method("set_startColor").invoke(vs); lr.method("set_endColor").invoke(ve); }); }

    // pattern texture + flow
    gunTex();
    if (gun.texKey !== "Solid") safe("gun flow", function () {
        gun.lineMat.method("set_mainTextureScale").invoke([p.gunPatScale, 1]);
        gun.lineMat.method("set_mainTextureOffset").invoke([-((t * p.gunFlow) % 1), 0]);
    });

    // end dot
    if (p.gunDotShape !== "None") {
        var s = p.gunDotSize * (locked && p.gunDotPulse ? 1 + 0.3 * Math.sin(t * 12) : 1);
        tr(gun.dot).method("set_position").invoke(end);
        var dk = s.toFixed(3);
        if (gun.dKey !== dk) { gun.dKey = dk; tr(gun.dot).method("set_localScale").invoke([s, s, s]); }
    }
    gunShow(true);

    // feedback
    if (locked && !gun.wasLocked) { gunBuzz(p.gunHapStr * 0.6, 0.04); gunSnd(p.gunSndLock); }
    if (sugg && !gun.wasSugg) gunBuzz(p.gunHapStr * 0.2, 0.02);
    if (p.gunHapAim && now - gun.buzzAt > 120) { gun.buzzAt = now; gunBuzz(p.gunHapStr * (locked ? 0.3 : 0.12), 0.02); }
    gun.wasLocked = locked; gun.wasSugg = sugg;
}
// a gun did something (shot, tag, grab, hook): stronger buzz + the fire sound
function gunFired() { gunBuzz(p.gunHapStr, 0.07); gunSnd(p.gunSndFire); }
function gunBuzz(amp, dur) {
    if (!p.gunHaptic || amp <= 0 || !hasM(G.tagger.class, "StartVibration")) return;
    safe("gun buzz", function () { call(G.tagger, "StartVibration", [false, Math.min(1, amp), dur]); });
}
// the game's hand-tap sounds played on your own (offline) rig: only you hear them, nothing goes over the network
function gunSnd(idx) {
    var now = Date.now();
    if (!p.gunSound || now - gun.sndAt < 60 || !alive(G.offRig) || !hasM(G.offRig.class, "PlayHandTapLocal")) return;
    gun.sndAt = now;
    safe("gun sound", function () { call(G.offRig, "PlayHandTapLocal", [idx, false, p.gunSndVol]); });
}

function aimRay() {
    var start = pos3(G.rightHand), dir = fwd(G.rightHand);
    var hits = physics().class("UnityEngine.Physics").method("RaycastAll", 4).invoke(add3(start, mul3(dir, 0.25)), dir, p.gunRange, -129);
    var best = null, bd = Infinity;
    for (var i = 0; hits && i < hits.length; i++) { var pt = X(hits.get(i).method("get_point").invoke()), d = len3(sub3(pt, start)); if (d > 0.01 && d < bd) { bd = d; best = pt; } }
    return { from: start, to: best || add3(start, mul3(dir, Math.min(30, p.gunRange))) };
}
function nearestRig(p3, maxD) {
    var best = null, bd = maxD;
    rigsNow().list.forEach(function (e) { var d = len3(sub3(rigBody(e.rig), p3)); if (d < bd) { bd = d; best = e.rig; } });
    return best;
}
// the guns that aim at players (grab + grapple draw their own line when none of these are on)
function playerGunOn() {
    return p.tagGun || p.vibGun || p.slowGun || p.matGun || p.teleGun || p.prefabGun || p.rigGun || p.idGun ||
        p.followGun || p.copyGun || p.masterGun || p.untagGun || p.huntGun || p.muteGun || p.hideGun || p.inspectGun ||
        p.trackGun || p.botWearGun || p.projGun || p.launchGun || p.platGun;
}
// one gun action: errors (needs master, not in this copy...) show as a notification instead of vanishing into the log
function gunDo(name, fn) { try { fn(); return true; } catch (e) { notify(String(e && e.message || e).slice(0, 120), 3, "warning", name); return false; } }
// v3.12 guns
var gx = { plats: [], prevT: false, rideBy: false, projAt: 0, rigPrev: null };
function gunPlat(at) {
    var go = C.GameObject.method("CreatePrimitive").invoke(3);
    tr(go).method("set_localScale").invoke([p.platGunSize, 0.04, p.platGunSize]);
    setPos(go, at);
    safe("plat col", function () { var c = gunCol(p.gunLockCol, [p.gunLR, p.gunLG, p.gunLB], Date.now() / 1000); go.method("GetComponent", 1).invoke(core().class("UnityEngine.Renderer").type.object).method("set_material").invoke(gunMat([c[0], c[1], c[2], 1])); });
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
    if (p.untagGun) did = gunDo("Untag Gun", function () { untag(pl); }) || did;
    if (p.huntGun) did = gunDo("Hunt Target Gun", function () { huntSetTarget(pl); notify(name + " is your target", 2, "success", "Hunt Target Gun"); }) || did;
    if (p.muteGun) { if (mh.muted[a0]) delete mh.muted[a0]; else mh.muted[a0] = 1; mh.at = 0; notify((mh.muted[a0] ? "muted " : "unmuted ") + name, 2, "info", "Mute Gun"); did = true; }
    if (p.hideGun) { if (mh.hidden[a0]) delete mh.hidden[a0]; else mh.hidden[a0] = 1; mh.at = 0; notify((mh.hidden[a0] ? "hid " : "unhid ") + name, 2, "info", "Hide Gun"); did = true; }
    if (p.inspectGun) did = gunDo("Inspect Gun", function () { notify(modReport({ pl: pl, a: a0, name: name }).join("\n"), 8, "info", "Inspect Gun"); }) || did;
    if (p.trackGun) did = gunDo("Track Gun", function () { var uid = opt(function () { return str(pl.method("get_UserId").invoke()); }, ""); if (!uid) throw new Error(name + " has no user id in this room"); trkAdd(uid, name); }) || did;
    if (p.botWearGun) did = gunDo("Bots Wear Gun", function () { if (!BOT.list.length) throw new Error("no bots spawned"); botsWear(fitOfRig(rigOf(pl)), name + "'s fit"); }) || did;
    return did;
}
function gunRideEnd() {
    if (!gx.rideBy) return;
    gx.rideBy = false;
    if (p.followMode === "Stalk" || stk.actor >= 0) stk.actor = -1;
    if (rd.mode) rideStop();
}
// sticky lock: grip alone only suggests the player under the aim (locked colour, dimmed). holding trigger locks onto
// them and the line stays on that player wherever you point until trigger is let go (or they leave)
function gunLockValid(r) {
    if (!alive(r)) return false;
    var k = r.handle.toString();
    return rigsNow().list.some(function (e) { return e.rig.handle.toString() === k; });
}
function gunStep(now) {
    if (!playerGunOn() || !input.grip(1)) { IDG.prevT = false; gx.prevT = false; gx.rigPrev = null; gun.lockRig = null; gunRideEnd(); return; }
    var a = aimRay();
    var trig = input.trigger(1) >= 0.6;
    if (!trig || (gun.lockRig && !gunLockValid(gun.lockRig))) gun.lockRig = null;
    var hit = gun.lockRig || nearestRig(a.to, p.gunLockDist);
    var newLock = false;
    if (trig && hit && !gun.lockRig) { gun.lockRig = hit; newLock = true; }
    var locked = !!gun.lockRig;
    var to = hit ? rigBody(hit) : a.to;
    gunDraw(a.from, to, locked ? 2 : hit ? 1 : 0, now);
    gx.rigPrev = p.rigGun ? add3(locked ? to : a.to, [0, 0.45, 0]) : null;
    // the ID gun grabs once per lock (or tells you it missed on a trigger pull at nothing)
    if (p.idGun && (newLock || (trig && !IDG.prevT && !hit))) { safe("id gun", function () { idgGrab(hit); }); if (hit) gunFired(); }
    IDG.prevT = trig;
    var lpl = locked ? playerOfRig(gun.lockRig) : null;
    if (newLock && lpl && gunOnLock(lpl)) gunFired();
    // follow gun: orbit / ride / copy / stalk the locked player for as long as the lock holds
    if (p.followGun && lpl) {
        var la = actor(lpl);
        if (p.followMode === "Stalk") { if (stk.actor !== la) { stk.actor = la; stk.name = pname(lpl); } }
        else if (rd.mode !== p.followMode || rd.actor !== la) rideStart(lpl, p.followMode);
        gx.rideBy = true;
    } else gunRideEnd();
    var edge = trig && !gx.prevT; gx.prevT = trig;
    if (edge && p.platGun) { gunPlat(add3(a.to, [0, 0.02, 0])); gunFired(); }
    if (edge && p.launchGun) { setVel(mul3(norm3(sub3(locked ? to : a.to, pos3(G.body))), p.launchPow)); gunFired(); }
    if (trig && p.projGun && now - gx.projAt >= Math.max(p.spamMs, p.projDelay)) {
        gx.projAt = now;
        var from = add3(pos3(G.rightHand), mul3(fwd(G.rightHand), 0.2)), aimAt = locked ? add3(to, [0, 0.2, 0]) : a.to;
        if (gunDo("Projectile Gun", function () { launchProj(from, mul3(norm3(sub3(aimAt, from)), p.projSpeed)); })) gunFired();
    }
    if (!trig || now - gun.last < p.spamMs) return;
    gun.last = now;
    var fired = false, at = locked ? to : a.to;
    if (p.teleGun) { teleportHeadTo(add3(at, [0, 1.6, 0])); fired = true; }
    if (p.rigGun) { rgun.at = add3(at, [0, 0.45, 0]); fired = true; }
    if (p.prefabGun) { safe("prefab gun", function () { prefabSpawn(add3(at, [0, 0.3, 0])); }); fired = true; }
    var pl = lpl;
    if (pl) {
        if (p.tagGun && !isTagged(pl) && !tq.list.length) { if (isMaster()) safe("tag gun", function () { masterTag(pl); }); else tagStart([pl]); fired = true; }
        if (p.vibGun) { safe("vib gun", function () { vibrate(pl); }); fired = true; }
        if (p.slowGun) { safe("slow gun", function () { slow(pl); }); fired = true; }
        if (p.matGun) { safe("mat gun", function () { setMatOther(pl, Math.floor(Math.random() * Math.max(1, matCount()))); }); fired = true; }
    }
    if (fired) gunFired();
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
var mv = { speed: false, arms: false, clip: false, platL: null, platR: null, ghost: false, invis: false, prevA: false, prevB: false, tagReach: false };
function setColliders(on) {
    var Col = physics().class("UnityEngine.Collider");
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(Col.type.object);
    for (var i = 0; i < arr.length; i++) safe("col", function () { arr.get(i).method("set_enabled").invoke(on); });
}
function makePlat(hand) {
    var go = C.GameObject.method("CreatePrimitive").invoke(3);
    tr(go).method("set_localScale").invoke([0.28, 0.02, 0.28]);
    var at = pos3(hand);
    setPos(go, [at[0], at[1] - 0.08, at[2]]);
    return go;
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
    if (p.longArms) { tr(G.player).method("set_localScale").invoke(mul3(G.base.scale, p.armSize)); mv.arms = true; }
    else if (mv.arms) { tr(G.player).method("set_localScale").invoke(G.base.scale); mv.arms = false; }
    // platforms
    if (p.platforms) {
        if (input.grip(0)) { if (!mv.platL) mv.platL = makePlat(G.leftHand); } else if (mv.platL) { C.UObject.method("Destroy", 1).invoke(mv.platL); mv.platL = null; }
        if (input.grip(1) && !playerGunOn() && !p.grabGun && !p.grapple) { if (!mv.platR) mv.platR = makePlat(G.rightHand); } else if (mv.platR) { C.UObject.method("Destroy", 1).invoke(mv.platR); mv.platR = null; }
    }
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
var sp = { tag: 0, vib: 0, slow: 0, mat: 0, matAll: 0, inf: 0, infOn: false, rgb: 0, tap: 0, tagSnd: 0, matI: 0, aura: 0 };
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
    if (p.vibSpam && due("vib", now, ms)) safe("vib spam", function () { everyone(vibrate); });
    if (p.slowSpam && due("slow", now, ms)) safe("slow spam", function () { everyone(slow); });
    if (p.matSpam !== "Off" && due("mat", now, ms)) safe("mat spam", function () {
        var n = Math.max(2, matCount());
        if (p.matSpam === "Cycle") sp.matI = (sp.matI + 1) % n;
        else if (p.matSpam === "Random") sp.matI = Math.floor(Math.random() * n);
        else sp.matI = sp.matI ? 0 : Math.max(1, p.matIdx);
        setMatSelf(sp.matI);
    });
    if (p.matAllSpam && due("matAll", now, ms)) safe("mat all spam", function () { var n = Math.max(2, matCount()); everyone(function (pl) { setMatOther(pl, Math.floor(Math.random() * n)); }); });
    if (p.infMatSpam && isMaster() && due("inf", now, ms)) safe("infection mat spam", function () {
        sp.infOn = !sp.infOn;
        if (sp.infOn) others().forEach(function (pl) { masterTag(pl); }); else untagAll();
    });
    if (p.rgb && due("rgb", now, Math.max(ms, 200))) safe("rgb", function () { var c = hsv((now / 3000) % 1); setColor(c[0], c[1], c[2]); });
    if (p.tapSpam && due("tap", now, ms)) safe("tap spam", function () { tapSound(p.tapRandom ? Math.floor(Math.random() * 100) : p.tapIdx); });
    if (p.tagSndSpam && due("tagSnd", now, ms)) safe("tag sound spam", function () { tagSound(Math.floor(Math.random() * 10)); });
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
function onRoomChange(now) {
    trans.changes++; trans.quietUntil = now + 4000; pg.graceUntil = now + 15000;
    if (p.freeOnRoom) perf2.freeAt = now + 6000;
    safe("transition", function () {
        try { unpark(); } catch (e) {}
        tq.list = []; tq.i = 0;
        siCache = {}; mgrCache.t = 0; mgrCache.m = null;
        rigMap.at = 0; rigMap.list = []; rigMap.byActor = {};
        info.players = []; info.at = 0;
        proj.list = null; proj.at = 0; proj.rq = [];
        cl.list = []; cl.npcs = []; cl.prefab = null; cl.mine = null; pf.alive = [];
        at.on = false; at.rig = null; rd.mode = ""; rd.rig = null; rgun.at = null; rgun.rig = null; bt2.rig = null; ch.saved = {}; nt.set = {}; own.by = ""; own.rig = null;
        grab.obj = null; grab.view = null; dr.list = null; ins.by = {}; ins.master = -1;
        colJob = null; for (var skk in sk.map) { try { C.UObject.method("Destroy", 1).invoke(sk.map[skk].go); } catch (e) {} } sk.map = {}; rbz.scanning = false;
        stk.actor = -1; b2.lag.frozen = false; b2.seen = null; mh.offRend = {}; mh.mutedSrc = {};
        try { var sv = b2.spazSaved; for (var spk in sv) if (sv[spk].r.handle.equals(G.offRig.handle)) setV(sv[spk].r.field(sv[spk].n).value.field("trackingPositionOffset").value, sv[spk].v[0], sv[spk].v[1], sv[spk].v[2]); } catch (e) {}
        b2.spazSaved = {}; b2.spazOn = false;
        try { p.tracers && Object.keys(rg.tr).forEach(function (k) { try { C.UObject.method("Destroy", 1).invoke(rg.tr[k].go); } catch (e) {} delete rg.tr[k]; }); } catch (e) {}
        gunShow(false);
        pg.cnt = {}; pg.floodSec = {}; pg.blockUntil = {};
        // the offline rig survives the room change: put it back before forgetting the saved values
        try { if (rg.headWas) { var w = rg.headWas[0]; setV(G.offRig.field("head").value.field("trackingRotationOffset").value, w[0], w[1], w[2]); } } catch (e) {}
        try { if (rg.handsWas) ["leftHand", "rightHand"].forEach(function (n, i) { var w2 = rg.handsWas[0][i]; setV(G.offRig.field(n).value.field("trackingPositionOffset").value, w2[0], w2[1], w2[2]); }); } catch (e) {}
        try { if (rg.below || mv.rigOff) G.offRig.method("set_enabled").invoke(true); } catch (e) {}
        mv.rigOff = false; rg.below = false; rg.headWas = null; rg.handsWas = null;
    });
    log("room change (" + trans.key + "): caches cleared, paused 4 s");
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
//   real = where your networked rig actually is when a rig mod moved / turned it (rig gun, orbit / ride, anti tag, body)
//   home = where your rig would normally be (your head) while your own rig is frozen away (ghost, invis, below, tag park)
//   gun  = rig gun preview: where your body lands if you fire now
// each copy is a second SkinnedMeshRenderer on your rig's own mesh, skinned to a mirror of its bones that copies
// their pose every frame (old copies strip SkinnedMeshRenderer.BakeMesh, so no baking). a pivot transform moves it
var gs = { src: null, srcFor: "", g: {}, awaySince: 0, ok: true, poseAt: 0, pose: null };
function Q4(v) { return [v.field("x").value, v.field("y").value, v.field("z").value, v.field("w").value]; }
function qMul(a, b) {
    return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
        a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
function qConj(a) { return [-a[0], -a[1], -a[2], a[3]]; }
function qYaw(deg) { var h = deg * Math.PI / 360; return [0, Math.sin(h), 0, Math.cos(h)]; }
function yawOf(f) { return Math.atan2(f[0], f[2]) * 180 / Math.PI; }
// your rig's skin: mesh, bones, each bone's parent (index in the bone list, -1 = a root bone)
function ghostSrc() {
    var k = G.offRig.handle.toString();
    if (gs.src && gs.srcFor === k && alive(gs.src.smr) && alive(gs.src.mesh)) return gs.src;
    gs.src = null; gs.srcFor = k;
    var S = core().class("UnityEngine.SkinnedMeshRenderer");
    var smr = fieldOf(G.offRig, ["mainSkin"]);
    if (!alive(smr)) smr = opt(function () { return G.offRig.method("GetComponentInChildren", 1).invoke(S.type.object); }, null);
    if (!alive(smr)) throw new Error("your rig has no skinned mesh to copy");
    var mesh = smr.method("get_sharedMesh").invoke(), arr = smr.method("get_bones").invoke();
    if (!alive(mesh) || !arr || !arr.length) throw new Error("your rig's skin has no mesh / bones");
    var bones = [], byH = {};
    for (var i = 0; i < arr.length; i++) { var b = arr.get(i); bones.push(b); if (alive(b)) byH[b.handle.toString()] = i; }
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
    function mk(name) { var o = GO.alloc(); o.method(".ctor", 1).invoke(Il2Cpp.string(name)); return o; }
    var pv = mk("gtc_ghost_" + kind), ptr = tr(pv);
    var mir = src.bones.map(function (b, i) { return tr(mk("gtc_ghost_" + kind + "_b" + i)); });
    mir.forEach(function (m, i) {
        m.method("SetParent", 2).invoke(src.par[i] >= 0 ? mir[src.par[i]] : ptr, false);
        if (src.par[i] >= 0 && alive(src.bones[i])) safe("ghost bone scale", function () { m.method("set_localScale").invoke(src.bones[i].method("get_localScale").invoke()); });
    });
    var sk = mk("gtc_ghost_" + kind + "_skin");
    tr(sk).method("SetParent", 2).invoke(ptr, false);
    var smr = sk.method("AddComponent", 1).invoke(core().class("UnityEngine.SkinnedMeshRenderer").type.object);
    smr.method("set_sharedMesh").invoke(src.mesh);
    smr.method("set_bones").invoke(Il2Cpp.array(T, mir));
    smr.method("set_rootBone").invoke(mir[src.rootIdx]);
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
    var c = gunCol(colName, [p.gunR, p.gunG, p.gunB], now / 1000), col = [c[0], c[1], c[2], p.ghostAlpha];
    var ck = col.map(function (x) { return x.toFixed(2); }).join(",");
    if (g.ck !== ck) { g.ck = ck; g.mat.method("set_color").invoke(col); }
    g.ptr.method("set_position").invoke(srcPt); g.ptr.method("set_rotation").invoke([0, 0, 0, 1]);
    for (var i = 0; i < pose.length; i++) {
        var ps = pose[i], m = g.mir[i]; if (!ps) continue;
        if (ps.w) { m.method("set_position").invoke(ps.p); m.method("set_rotation").invoke(ps.r); m.method("set_localScale").invoke(ps.s); }
        else { m.method("set_localPosition").invoke(ps.p); m.method("set_localRotation").invoke(ps.r); }
    }
    g.ptr.method("set_rotation").invoke(q); g.ptr.method("set_position").invoke(dst);
    ghostShow(g, true);
}
function ghostStep(now) {
    if (!p.rigGhost || !gs.ok) { ghostsHide(); return; }
    var want = {};
    // real: your networked rig is somewhere / turned some way your own rig isn't
    var net = netRigOnly();
    if (p.ghostReal && net && !net.method("get_enabled").invoke()) {
        var np = pos3(net), op = pos3(G.offRig), nq = Q4(tr(net).method("get_rotation").invoke()), oq = Q4(tr(G.offRig).method("get_rotation").invoke());
        var dq = qMul(nq, qConj(oq)), ang = 2 * Math.acos(Math.min(1, Math.abs(dq[3]))) * 180 / Math.PI;
        if (len3(sub3(np, op)) > 0.4 || ang > 20) want.real = { src: op, dst: np, q: dq, col: p.ghostColReal };
    }
    // home: your own rig is frozen away from your head
    if (p.ghostHome) {
        var ht = G.offRig.field("head").value.field("rigTarget").value, hp = X(ht.method("get_position").invoke()), me = pos3(G.head);
        var away = len3(sub3(hp, me)) > 0.6;
        if (!away) gs.awaySince = 0; else if (!gs.awaySince) gs.awaySince = now;
        if (away && now - gs.awaySince > 250) want.home = { src: hp, dst: me, q: qYaw(yawOf(fwd(G.head)) - yawOf(X(ht.method("get_forward").invoke()))), col: p.ghostColHome };
    } else gs.awaySince = 0;
    // gun: rig gun preview while aiming it
    if (p.ghostGun && p.rigGun && gx.rigPrev) want.gun = { src: pos3(G.offRig), dst: gx.rigPrev, q: [0, 0, 0, 1], col: p.ghostColGun };
    var kinds = Object.keys(want);
    for (var k in gs.g) if (!want[k]) ghostShow(gs.g[k], false);
    if (!kinds.length) return;
    try {
        var sk = ghostSrc();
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

// ---- movement recorder (replayed by clones)
var recd = { frames: [], on: false, t0: 0, idx: 0 };
function recStart() { recd.frames = []; recd.on = true; recd.t0 = Date.now(); notify("recording " + p.recSecs + " s, move around", 3, "info", "Recorder"); }
function recStep(now) {
    if (!recd.on) return;
    var f = { t: now - recd.t0, body: pos3(G.offRig), rot: X4(tr(G.offRig).method("get_rotation").invoke()), m: [] };
    MAPS.forEach(function (n) { var t = G.offRig.field(n).value.field("rigTarget").value; f.m.push([X(t.method("get_localPosition").invoke()), X4(t.method("get_localRotation").invoke())]); });
    recd.frames.push(f);
    if (f.t >= p.recSecs * 1000 || recd.frames.length > 1400) { recd.on = false; notify("recorded " + recd.frames.length + " frames. set Clone Does to Replay Recording", 4, "success", "Recorder"); }
}
function replayOn(c, now) {
    var fr = recd.frames, dur = fr[fr.length - 1].t || 1, t = (now - c.born) % dur;
    var i = c.ri || 0; if (fr[i].t > t) i = 0;
    while (i < fr.length - 1 && fr[i + 1].t <= t) i++;
    c.ri = i;
    var f = fr[i], base = fr[0].body, x = tr(c.rig);
    x.method("set_position").invoke(add3(c.at, sub3(f.body, base)));
    x.method("set_rotation").invoke(f.rot);
    MAPS.forEach(function (n, k) { var d = c.rig.field(n).value.field("rigTarget").value; d.method("set_localPosition").invoke(f.m[k][0]); d.method("set_localRotation").invoke(f.m[k][1]); });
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
    if (hop.phase === "out") { var c = portal(p.mapSel); teleportHeadTo(add3(c, [0, 12, 0])); hop.phase = "in"; hop.at = now + 400; return; }
    if (hop.phase === "in") { markIntent(); teleportHeadTo(portal(p.mapSel)); hop.phase = "joining"; hop.since = now; hop.at = now + 1000; return; }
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
function switchMode() {
    if (!isMaster()) throw new Error("needs master");
    var pre = { Infection: "Gorilla Tag Manager", Hunt: "Gorilla Hunt Manager", Battle: "Gorilla Battle Manager" }[p.modeSel];
    var m = mgr();
    if (m) safe("old manager", function () { pnDestroyGO().invoke(m.method("get_gameObject").invoke()); });
    mgrCache.t = 0;
    pnSpawn("GorillaPrefabs/" + pre, [0, 0, 0], null, true);
    safe("mode prop", function () {
        var cur = getRoomProp("gameMode"), tok = { Infection: "INFECTION", Hunt: "HUNT", Battle: "BATTLE" }[p.modeSel];
        if (cur) setRoomProp("gameMode", /INFECTION|HUNT|BATTLE|CASUAL|DEFAULT/.test(cur) ? cur.replace(/INFECTION|HUNT|BATTLE|CASUAL|DEFAULT/, tok) : cur + tok);
    });
    notify("game mode: " + p.modeSel, 3, "success", "Room");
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
    var c = !!input.stickClick(1);
    if (p.superJump && c && !mx.prevJump) { var v = X(G.rb.method("get_velocity").invoke()); G.rb.method("set_velocity").invoke([v[0], p.superJumpPow, v[2]]); }
    mx.prevJump = c;
}

// ---- visuals
var SKY = { Black: [0, 0, 0, 1], White: [1, 1, 1, 1], Red: [0.7, 0.05, 0.05, 1], Pink: [1, 0.45, 0.75, 1], Blue: [0.1, 0.35, 1, 1], Green: [0.1, 0.7, 0.25, 1], Purple: [0.45, 0.15, 0.85, 1] };
var vis = { bright: false, saved: null, sky: "Off", skySaved: null };
function visualStep() {
    var RS = core().class("UnityEngine.RenderSettings");
    if (p.fullBright !== vis.bright) {
        if (p.fullBright) {
            vis.saved = { fog: RS.method("get_fog").invoke(), mode: RS.method("get_ambientMode").invoke(), light: C4(RS.method("get_ambientLight").invoke()) };
            RS.method("set_fog").invoke(false); RS.method("set_ambientMode").invoke(3); RS.method("set_ambientLight").invoke([1, 1, 1, 1]);
        } else if (vis.saved) { RS.method("set_fog").invoke(vis.saved.fog); RS.method("set_ambientMode").invoke(vis.saved.mode); RS.method("set_ambientLight").invoke(vis.saved.light); }
        vis.bright = p.fullBright;
    }
    if (p.sky !== vis.sky) {
        var cam = core().class("UnityEngine.Camera").method("get_main").invoke();
        if (!alive(cam)) return;
        if (!vis.skySaved) vis.skySaved = { flags: cam.method("get_clearFlags").invoke(), bg: C4(cam.method("get_backgroundColor").invoke()), box: RS.method("get_skybox").invoke() };
        if (p.sky === "Off") { cam.method("set_clearFlags").invoke(vis.skySaved.flags); cam.method("set_backgroundColor").invoke(vis.skySaved.bg); RS.method("set_skybox").invoke(vis.skySaved.box); vis.skySaved = null; }
        else { RS.method("set_skybox").invoke(NULL); cam.method("set_clearFlags").invoke(2); cam.method("set_backgroundColor").invoke(SKY[p.sky]); }
        vis.sky = p.sky;
    }
}
var ch = { on: false, at: 0, saved: {} };
var CH_IT = [1, 0.15, 0.15, 0.55], CH_SAFE = [0.2, 1, 0.35, 0.55];
function chamsStep(now) {
    if (!p.chams) { if (ch.on) chamsOff(); return; }
    if (now - ch.at < 400) return; ch.at = now; ch.on = true;
    var mIt = gunMat(CH_IT), mSafe = gunMat(CH_SAFE), seen = {};
    var tagged = {}; info.players.forEach(function (e) { tagged[e.a] = e.tagged; });
    rigsNow().list.forEach(function (e) {
        var skin = fieldOf(e.rig, ["mainSkin"]); if (!alive(skin)) return;
        var k = e.rig.handle.toString(); seen[k] = 1;
        var want = tagged[e.actor] ? mIt : mSafe, cur = skin.method("get_sharedMaterial").invoke();
        var ours = alive(cur) && (cur.handle.equals(mIt.handle) || cur.handle.equals(mSafe.handle));
        if (!ch.saved[k] || (alive(cur) && !ours)) ch.saved[k] = { skin: skin, orig: cur };
        if (!alive(cur) || !cur.handle.equals(want.handle)) skin.method("set_sharedMaterial").invoke(want);
    });
    for (var k in ch.saved) if (!seen[k]) delete ch.saved[k];
}
function chamsOff() { for (var k in ch.saved) { var s0 = ch.saved[k]; safe("chams off", function () { if (alive(s0.orig)) s0.skin.method("set_sharedMaterial").invoke(s0.orig); }); } ch.saved = {}; ch.on = false; }
var nt = { on: false, at: 0, set: {} };
function nameTagStep(now) {
    if (!p.nameTags) { if (nt.on) nameTagsOff(); return; }
    if (now - nt.at < 500) return; nt.at = now; nt.on = true;
    info.players.forEach(function (e) {
        var r = rigOf(e.pl); if (!r) return;
        var t = fieldOf(r, ["playerText"]); if (!alive(t)) return;
        var k = r.handle.toString();
        if (!nt.set[k]) nt.set[k] = { t: t, orig: str(t.method("get_text").invoke()), col: C4(t.method("get_color").invoke()) };
        t.method("set_text").invoke(Il2Cpp.string((e.tagged ? "[IT] " : "") + (e.master ? "[M] " : "") + e.name));
        t.method("set_color").invoke(e.tagged ? [1, 0.3, 0.3, 1] : [1, 1, 1, 1]);
    });
}
function nameTagsOff() { for (var k in nt.set) { var s0 = nt.set[k]; safe("tags off", function () { s0.t.method("set_text").invoke(Il2Cpp.string(s0.orig)); s0.t.method("set_color").invoke(s0.col); }); } nt.set = {}; nt.on = false; }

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
    if (b2.hook && !b2.hooked) gunFired();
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
    var c = !!input.stickClick(0), grounded = touching(0) || touching(1);
    if (grounded) b2.airUsed = 0;
    if (p.airJump !== "Off" && c && !b2.jump && !grounded && (p.airJump === "Infinite" || b2.airUsed < 1)) {
        var v = vel(); setVel([v[0], p.airJumpPow, v[2]]); b2.airUsed++;
    }
    b2.jump = c;
}
function throwStep(now) {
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
    var r = rigOf(pl); if (!r) throw new Error("no rig for " + pname(pl));
    var items = r.field("cosmeticSet").value.field("items").value, names = [];
    for (var i = 0; i < items.length; i++) names.push(str(items.get(i).field("itemName").value) || "null");
    if (!C.VRRig || !hasM(C.VRRig, "UpdateCosmetics")) throw new Error("no UpdateCosmetics RPC in this copy");
    var arr = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), names.map(function (n) { return Il2Cpp.string(n); }));
    rpc(myView(), "UpdateCosmetics", RT.All, [arr]);
    notify("wearing " + pname(pl) + "'s fit (" + names.filter(function (n) { return n !== "null"; }).length + " items). others only see what your account owns", 5, "info", "Players");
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
            compsIn(e.rig, AK).forEach(function (s) { s.method("set_mute").invoke(mute); });
            if (mute) { mh.mutedSrc[e.actor] = 1; seenA[e.actor] = 1; } else delete mh.mutedSrc[e.actor];
        }
        if (hide) {
            var list = mh.offRend[e.actor] || [];
            compsIn(e.rig, RK).forEach(function (rd0) { if (rd0.method("get_enabled").invoke()) { rd0.method("set_enabled").invoke(false); list.push(rd0); } });
            mh.offRend[e.actor] = list; seenR[e.actor] = 1;
        } else if (mh.offRend[e.actor]) {
            mh.offRend[e.actor].forEach(function (rd1) { safe("unhide", function () { if (alive(rd1)) rd1.method("set_enabled").invoke(true); }); });
            delete mh.offRend[e.actor];
        }
    });
    for (var a in mh.offRend) if (!seenR[a]) delete mh.offRend[a];
    for (var b in mh.mutedSrc) if (!seenA[b]) delete mh.mutedSrc[b];
}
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
// plugin parks your networked rig in that capsule for ~1.6 s, sends the colour, then lets the rig go back
var colJob = null;
function capsuleCenter() {
    var c = staticInstance(C.Computer); if (!c) return null;
    var fc = fieldOf(c, ["friendJoinCollider"]); if (!alive(fc)) return null;
    var cap = opt(function () { return fc.field("thisCapsule").value; }, null);
    if (alive(cap)) { var b = opt(function () { return X(cap.method("get_bounds").invoke().method("get_center").invoke()); }, null); if (b && len3(b) > 0.01) return b; }
    return pos3(fc);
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
function setColor(r, g, b) {
    colorLocal(r, g, b);
    safe("colorprefs", function () {
        var PP = core().class("UnityEngine.PlayerPrefs");
        PP.method("SetFloat").invoke(Il2Cpp.string("redValue"), r); PP.method("SetFloat").invoke(Il2Cpp.string("greenValue"), g); PP.method("SetFloat").invoke(Il2Cpp.string("blueValue"), b);
        PP.method("Save").invoke();
    });
    if (!C.VRRig || !hasM(C.VRRig, "InitializeNoobMaterial") || !netRigOnly()) return;
    if (rigBusy()) { colorRpc([r, g, b]); notify("ghost / invis is holding your rig: colour sent without the stump trick, others may not see it", 5, "warning", "Colour"); return; }
    // rainbow / strobe call this over and over: keep the rig at the stump and just send each new colour
    if (colJob) { colJob.rgb = [r, g, b]; if (colJob.phase === "hold") { colorRpc(colJob.rgb); colJob.at = Date.now() + 900; } return; }
    colJob = { rgb: [r, g, b], c: null, phase: "", at: 0 };
}
function colorStep(now) {
    if (!colJob) return;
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
    Interceptor.attach(m.virtualAddress, { onEnter: function (args) { try { readRooms(new Il2Cpp.Object(args[1])); } catch (e) { log("room list: " + e); } } });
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
            if (!o) {
                var go = C.GameObject.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gtc_skel"));
                var lr = go.method("AddComponent", 1).invoke(tryClass(["UnityEngine.LineRenderer"], [core()]).type.object);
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
            if (C.VRRig && alive(go.method("GetComponentInParent", 1).invoke(C.VRRig.type.object))) return;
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
        var g = RG ? opt(function () { return go.method("GetComponentInParent", 1).invoke(RG.type.object); }, null) : null;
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
        if (r.off < Math.max(0.5, r.t * 0.06) && r.t < Math.min(60, p.gunRange) && r.t < bt) { bt = r.t; grab.aim = e; }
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
            gunFired();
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

// ---- doors (GTDoor.ChangeDoorState: Closed 0, Open 3. the enum goes over the wire as its Int32 value)
var dr = { list: null, at: 0, lock: 0 };
function doorList() {
    var now = Date.now();
    if (dr.list && now - dr.at < 5000) return dr.list;
    dr.at = now; dr.list = [];
    var K = tryClass(["GTDoor"]); if (!K) return dr.list;
    var arr = C.UObject.method("FindObjectsOfType", 1).invoke(K.type.object);
    for (var i = 0; arr && i < arr.length; i++) dr.list.push(arr.get(i));
    return dr.list;
}
function doorSet(open, quiet) {
    var ds = doorList();
    if (!ds.length) throw new Error(tryClass(["GTDoor"]) ? "no doors loaded on this map" : "this copy has no GTDoor");
    var sent = 0;
    ds.forEach(function (d) {
        safe("door state", function () { if (isMaster()) d.field("currentState").value = open ? 4 : 1; });
        safe("door rpc", function () { rpc(viewOf(d), "ChangeDoorState", RT.All, [{ i: open ? 3 : 0 }]); sent++; });
    });
    if (!quiet) notify((open ? "opened " : "closed ") + sent + " door(s)" + (isMaster() ? "" : " (not master: may be ignored)"), 2, "info", "Doors");
}
function doorStep(now) {
    if (p.doorLock === "Off" || now - dr.lock < 1000) return;
    dr.lock = now;
    doorSet(p.doorLock === "Keep Open", true);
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
var ins = { at: 0, slowAt: 0, by: {}, master: -1, alerted: {}, fpsField: undefined, room: "" };
function insEntry(a) {
    return ins.by[a] || (ins.by[a] = { last: 0, lat: [], upd: 0, hz: 0, hzAt: Date.now(), pos: [], mAt: 0, spdHits: 0, spd: 0, armHits: 0, reach: 0, flags: [], score: 0, keys: [], uid: "", masterSteal: 0, fps: null, ping: null,
        fing: null, gunT: 0, gunHits: 0, frozenSince: 0, lastHead: null, floatT: 0, floatHits: 0, tps: [], upside: 0, headOff: 0, gapT: [], names: [], cols: [], lastName: "", lastCol: "", props: [] });
}
function rigSentTime(r) {
    var l = fieldOf(r, ["velocityHistoryList"]); if (!alive(l)) return null;
    var n = Number(l.method("get_Count").invoke()); if (!n) return null;
    var a = Number(l.method("get_Item").invoke(0).field("time").value);
    var b = n > 1 ? Number(l.method("get_Item").invoke(n - 1).field("time").value) : a;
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
var MOD_KEY = /mod|menu|cheat|hack|client|inject|frida|cosmet|steal|ii'?s|exploit/i;
function inspectStep(now) {
    if (!p.inspect) return;
    if (trans.key !== ins.room) { ins.room = trans.key; ins.by = {}; ins.master = -1; ins.alerted = {}; }
    if (now - ins.at < 100) return;
    ins.at = now;
    var pnt = opt(function () { return Number(pn("get_Time")); }, null);
    rigsNow().list.forEach(function (e) {
        if (e.actor < 0) return;
        var s = insEntry(e.actor);
        var t = opt(function () { return rigSentTime(e.rig); }, null);
        if (t && t !== s.last) { if (s.last) { s.upd++; if (t - s.last > 0.8) s.gapT.push(now); } s.last = t; if (pnt !== null) { var lat = pnt - t; if (lat > -0.5 && lat < 5) s.lat.push([now, lat]); } }
        if (now - s.hzAt >= 2000) { s.hz = s.upd * 1000 / (now - s.hzAt); s.upd = 0; s.hzAt = now; s.lat = s.lat.filter(function (x) { return now - x[0] < 6000; }); }
        if (now - s.mAt < 250) return;
        s.mAt = now;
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
    });
    if (now - ins.slowAt < 1000) return;
    ins.slowAt = now;
    var myA = opt(function () { return actor(localP()); }, -1), myPing = opt(function () { return Number(pn("GetPing")); }, 0);
    var here = {}; here[myA] = 1; info.players.forEach(function (e) { here[e.a] = 1; });
    var cur = opt(function () { return actor(pn("get_MasterClient")); }, -1);
    if (ins.master >= 0 && cur >= 0 && cur !== ins.master && here[ins.master] && cur !== myA) insEntry(cur).masterSteal++;
    if (cur >= 0) ins.master = cur;
    info.players.forEach(function (e) {
        var s = insEntry(e.a), F = [];
        if (!s.uid) s.uid = opt(function () { return str(e.pl.method("get_UserId").invoke()); }, "");
        if (s.lat.length) { var mn = Math.min.apply(null, s.lat.map(function (x) { return x[1]; })); s.ping = Math.max(0, Math.round(mn * 2000 - myPing)); }
        s.props = opt(function () { return propList(e.pl); }, s.props);
        s.keys = s.props.map(function (kv) { return kv[0]; });
        if (!fpsFieldName()) { var fk = s.props.filter(function (kv) { return /fps|frame/i.test(kv[0]); })[0]; if (fk && !isNaN(Number(fk[1]))) s.fps = Number(fk[1]); }
        if (s.masterSteal) F.push(["took master " + s.masterSteal + "x while the old master was still here", 2]);
        if (s.spdHits >= 3) F.push(["speed / fly (" + s.spd.toFixed(1) + " m/s)", 2]);
        if (s.armHits >= 4) F.push(["long arms (" + s.reach.toFixed(2) + " m reach)", 2]);
        if (pg.blockUntil[e.a] > now || pg.floodSec[e.a] >= 1) F.push(["flooding RPCs / events", 2]);
        var badKeys = s.keys.filter(function (k) { return MOD_KEY.test(k); });
        if (badKeys.length) F.push(["mod property: " + badKeys.join(", "), 2]);
        else if (s.keys.filter(function (k) { return !/fps|frame/i.test(k); }).length) F.push(["custom properties: " + s.keys.slice(0, 4).join(", "), 0.5]);
        if (e.name !== cleanName(e.name)) F.push(["name the game can't set (" + e.name + ")", 1]);
        moreFlags(e, s, now, F);
        var r = rigOf(e.pl);
        if (r) {
            var col = opt(function () { return [Number(r.field("red").value), Number(r.field("green").value), Number(r.field("blue").value)]; }, null);
            if (col) {
                if (col.some(function (v) { return v < -0.01 || v > 1.01; })) F.push(["colour outside 0-1", 2]);
                else if (col.some(function (v) { return Math.abs(v * 9 - Math.round(v * 9)) > 0.02; })) F.push(["colour not on the 0-9 sliders", 0.5]);
            }
        }
        s.flags = F; s.score = F.reduce(function (a, f) { return a + f[1]; }, 0);
        if (p.modAlert && s.score >= 2 && !ins.alerted[e.a]) { ins.alerted[e.a] = 1; notify(e.name + " looks modded: " + F.filter(function (f) { return f[1] >= 1; }).map(function (f) { return f[0]; }).join("; "), 6, "warning", "Mod Check"); }
    });
}
// ---- FPS spoofer: rig field (what name tags read on other screens) every frame, player property when the game
// changes it (or every 3 s at most, so it never floods)
var fsp = { at: 0, propAt: 0, key: "", found: "", type: "" };
function fpsNow() { var v = p.fpsFake; if (p.fpsJitter) v += Math.round((Math.random() * 4) - 2); return Math.max(1, v); }
function boxLike(old, v) {
    var cn = alive(old) ? old.class.name : "Int32";
    if (cn === "String") return Il2Cpp.string(String(v));
    if (cn === "Single") return boxPrim("System.Single", v);
    if (cn === "Double") return boxPrim("System.Double", v);
    if (cn === "Byte") return boxPrim("System.Byte", Math.min(255, v));
    if (cn === "Int16") return boxPrim("System.Int16", v);
    return boxPrim("System.Int32", v);
}
function setPlayerProp(key, val) {
    var HK = tryClass(["ExitGames.Client.Photon.Hashtable"], [img("Photon3Unity3D")]);
    if (!HK) throw new Error("no Photon Hashtable");
    var h = HK.alloc(); findM(HK, ".ctor", 0).bind(h).invoke();
    findM(HK, "set_Item", 2).bind(h).invoke(Il2Cpp.string(key), val);
    var me = localP(), m = findM(me.class, "SetCustomProperties"); var args = [h]; for (var i = 1; i < m.parameterCount; i++) args.push(NULL);
    m.bind(me).invoke.apply(m.bind(me), args);
}
function myPropRaw(key) {
    var h = localP().method("get_CustomProperties").invoke(); if (!alive(h)) return null;
    var m = findM(h.class, "ContainsKey", 1);
    if (m && !m.bind(h).invoke(Il2Cpp.string(key))) return null;
    return opt(function () { return findM(h.class, "get_Item", 1).bind(h).invoke(Il2Cpp.string(key)); }, null);
}
// ---- FPS finder: numeric fields on your rig's own scripts (Assembly-CSharp only) sampled twice, kept if they sit
// near your real FPS. plus every text in the scene that mentions fps, with the object it's on
var NUMT = /^System\.(Int32|Single|Double|Int16|UInt16|Byte)$/;
function realFps() { return opt(function () { var d = Number(core().class("UnityEngine.Time").method("get_unscaledDeltaTime").invoke()); return d > 0 ? 1 / d : 0; }, 0); }
function rigScripts() {
    var out = [], MB = core().class("UnityEngine.MonoBehaviour");
    modRigs().forEach(function (r) {
        var arr = opt(function () { return r.method("GetComponentsInChildren", 2).invoke(MB.type.object, true); }, null)
            || opt(function () { return r.method("GetComponentsInChildren", 1).invoke(MB.type.object); }, null);
        for (var i = 0; arr && i < arr.length && out.length < 300; i++) { var c = arr.get(i); if (alive(c) && /Assembly-CSharp/.test(opt(function () { return c.class.image.name; }, ""))) out.push(c); }
    });
    return out;
}
function numFields(c) {
    var out = [];
    for (var k = c.class; k && k.name !== "MonoBehaviour"; k = k.parent) k.fields.forEach(function (f) { if (!f.isStatic && !f.isLiteral && NUMT.test(f.type.name)) out.push(f.name); });
    return out;
}
function sampleFields(list) { return list.map(function (e) { return opt(function () { return Number(e.c.field(e.f).value); }, NaN); }); }
function fpsTexts() {
    var out = [];
    [["UnityEngine.UI.Text", "UnityEngine.UI"], ["TMPro.TMP_Text", "Unity.TextMeshPro"], ["UnityEngine.TextMesh", "UnityEngine.TextRenderingModule"]].forEach(function (t) {
        var K = tryClass([t[0]], [img(t[1])]); if (!K) return;
        var arr = opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(K.type.object); }, null);
        for (var i = 0; arr && i < arr.length; i++) {
            var o = arr.get(i), txt = opt(function () { return str(o.method("get_text").invoke()); }, "");
            if (/fps/i.test(txt)) out.push({ o: o, text: txt.replace(/\s+/g, " ").slice(0, 50), go: opt(function () { return str(o.method("get_gameObject").invoke().method("get_name").invoke()); }, "?") });
        }
    });
    return out;
}
// every Assembly-CSharp class whose name, fields or methods mention fps / framerate (works with the bridge even on
// copies that hide the assembly list from dumpers)
function fpsCodeSearch() {
    var RX = /fps|framerate|frame_rate|framecount/i, out = [], n = 0;
    var im = cs(); if (!im) return ["code search: no Assembly-CSharp"];
    im.classes.forEach(function (k) {
        if (n >= 14) return;
        var hitF = [], hitM = [];
        try { k.fields.forEach(function (f) { if (RX.test(f.name)) hitF.push(f.name + ":" + f.type.name.replace(/^System\./, "") + (f.isStatic ? "(s)" : "")); }); } catch (e) {}
        try { k.methods.forEach(function (m) { if (RX.test(m.name)) hitM.push(m.name + "/" + m.parameterCount); }); } catch (e) {}
        if (RX.test(k.name) || hitF.length || hitM.length) {
            n++;
            out.push("code " + k.name + (k.parent ? " : " + k.parent.name : "") + (hitF.length ? "  fields " + hitF.slice(0, 4).join(", ") : "") + (hitM.length ? "  methods " + hitM.slice(0, 4).join(", ") : ""));
            if (RX.test(k.name)) {
                var rpcs = [];
                try { k.methods.forEach(function (m) { if (!/^(get_|set_|\.c)/.test(m.name)) rpcs.push(m.name + "/" + m.parameterCount); }); } catch (e) {}
                out.push("   its methods: " + rpcs.slice(0, 10).join(", "));
                var flds = [];
                try { k.fields.forEach(function (f) { if (!f.isStatic) flds.push(f.name + ":" + f.type.name.replace(/^(System|UnityEngine|TMPro)\./, "")); }); } catch (e) {}
                out.push("   its fields: " + flds.slice(0, 10).join(", "));
            }
        }
    });
    if (!out.length) out.push("code search: no class mentions fps (the label is probably built from frame timing on each player's own screen)");
    return out;
}
function fpsFind() {
    if (!inRoom()) throw new Error("join a room first (your networked rig only exists in a room)");
    var comps = rigScripts(), list = [];
    comps.forEach(function (c) { numFields(c).forEach(function (f) { list.push({ c: c, f: f, cls: c.class.name }); }); });
    var a = sampleFields(list), fa = realFps(), mid = null, fm = 0;
    setTimeout(function () { mainThread(function () { try { mid = sampleFields(list); fm = realFps(); } catch (e) {} }); }, 1000);
    fsp.diag = ["scanning " + list.length + " numbers on " + comps.length + " rig scripts..."];
    notify("FPS finder: stand still, sampling...", 2, "info", "FPS");
    setTimeout(function () {
        mainThread(function () {
            try {
                var b = sampleFields(list), fb = realFps(), fr = (fa + fb) / 2, hits = [];
                var BAD = /index|idx|count|num|id$|^id|state|slot|layer|mask|seed|hash|type|mode|max|min|cost|level|size|length/i;
                list.forEach(function (e, i) {
                    var va = a[i], vb = b[i], vm = mid ? mid[i] : va;
                    if (!(va >= 5 && va <= 1000 && vb >= 5 && vb <= 1000)) return;
                    var named = /fps|frame|deltatime/i.test(e.f);
                    if (!named && BAD.test(e.f)) return;
                    var near = Math.abs((va + vm + vb) / 3 - fr) / Math.max(1, fr);
                    var moves = va !== vb || va !== vm;
                    // unnamed: has to move between samples like a real counter, and stay close to your fps
                    if (named ? near < 3 : (moves && near < 0.25)) hits.push({ e: e, va: va, vb: vb, score: near - (named ? 1 : 0) });
                });
                hits.sort(function (x, y) { return x.score - y.score; });
                var texts = fpsTexts();
                fpsRestore();
                fsp.cands = hits.slice(0, 6).map(function (h) { return h.e; });
                fsp.diag = ["real fps now ~" + Math.round(fr)];
                hits.slice(0, 6).forEach(function (h, i) { fsp.diag.push((i ? "  " : "* ") + h.e.cls + "." + h.e.f + " = " + h.va.toFixed(1) + " -> " + h.vb.toFixed(1)); });
                if (!hits.length) fsp.diag.push("no rig number follows your fps: it isn't stored on your rig (prop / RPC / computed by others)");
                safe("fps code search", function () { fpsCodeSearch().forEach(function (l) { fsp.diag.push(l); }); });
                texts.slice(0, 6).forEach(function (t) { fsp.diag.push("text on " + t.go + ": \"" + t.text + "\""); });
                if (!texts.length) fsp.diag.push("no text in the scene says fps right now");
                var props = opt(function () { return propList(localP()); }, []);
                fsp.diag.push("your props: " + (props.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ") || "none"));
                fsp.diag.forEach(function (l) { log("[fps finder] " + l); });
                notify(hits.length ? "found " + hits.length + " fps candidate(s), spoofer will use " + hits[0].e.cls + "." + hits[0].e.f : "no fps number on your rig, see Status", 5, hits.length ? "success" : "warning", "FPS");
            } catch (err) { fsp.diag = ["finder failed: " + err]; log("fps finder: " + err); }
        });
    }, 2000);
}

// UnityTag: FPSBoard (vs) and the name tags (bjc / NameTagManagers) both read the player property "fps" that every
// client sets for itself. own that key: the hook swaps the value whenever the game sends your real fps
function fpsKeyName() {
    var key = String(p.fpsKey || "").trim();
    if (key) return key;
    var hit = opt(function () { return propList(localP()).filter(function (kv) { return /fps|frame/i.test(kv[0]); })[0]; }, null);
    return hit ? hit[0] : "fps";
}
function fpsHook() {
    if (fsp.hooked || fsp.hookFailed) return;
    try {
        var m = findM(localP().class, "SetCustomProperties");
        if (!m) throw new Error("no Player.SetCustomProperties");
        Interceptor.attach(m.virtualAddress, {
            onEnter: function (args) {
                if (!p.fpsSpoof) return;
                try {
                    var self = new Il2Cpp.Object(args[0]);
                    if (actor(self) !== fsp.me) return;
                    var h = new Il2Cpp.Object(args[1]); if (!alive(h)) return;
                    var key = Il2Cpp.string(fsp.key || "fps");
                    if (!findM(h.class, "ContainsKey", 1).bind(h).invoke(key)) return;
                    var old = findM(h.class, "get_Item", 1).bind(h).invoke(key);
                    findM(h.class, "set_Item", 2).bind(h).invoke(key, boxLike(old, fsp.v || fpsNow()));
                    fsp.swapped = (fsp.swapped || 0) + 1;
                } catch (e) {}
            }
        });
        fsp.hooked = true; log("fps spoof: hooked Player.SetCustomProperties");
    } catch (e) { fsp.hookFailed = true; log("fps spoof hook failed: " + e); }
}
// UnityTag's FPS board measures your fps in Update and hands it as an int to one method (bmtu in this build) that
// stores it for your own row and publishes the "fps" prop. hook every 1-int method on the board class, and once one
// is seen getting your real fps (twice), swap its argument for the fake value from then on
function boardClass() {
    var K = tryClass(["vs"]);
    if (K && opt(function () { return !!K.field("boardText"); }, false)) return K;
    var hit = null, im = cs();
    if (im) im.classes.forEach(function (k) { if (!hit && opt(function () { return !!k.field("boardText") && !!k.field("greenAtOrAbove"); }, false)) hit = k; });
    return hit;
}
function boardHook() {
    if (fsp.boardHooked || fsp.boardFailed) return;
    try {
        var K = boardClass(); if (!K) { fsp.boardFailed = true; return; }
        var n = 0;
        K.methods.forEach(function (m) {
            if (m.isStatic || m.parameterCount !== 1 || m.parameters[0].type.name !== "System.Int32") return;
            var st = { seen: 0, carrier: false, name: m.name };
            Interceptor.attach(m.virtualAddress, {
                onEnter: function (args) {
                    try {
                        var v = args[1].toInt32();
                        if (!st.carrier) {
                            var rf = fsp.real || 0;
                            if (rf > 5 && Math.abs(v - rf) / rf < 0.3) { if (++st.seen >= 2) { st.carrier = true; fsp.carrier = K.name + "." + st.name; log("fps spoof: board fps method is " + fsp.carrier); } }
                            return;
                        }
                        fsp.realBoard = v;
                        if (p.fpsSpoof) { args[1] = ptr(Math.round(fsp.v || fpsNow())); fsp.boardSwaps = (fsp.boardSwaps || 0) + 1; }
                    } catch (e) {}
                }
            });
            n++;
        });
        fsp.boardHooked = true; log("fps spoof: watching " + n + " int method(s) on " + K.name);
    } catch (e) { fsp.boardFailed = true; log("fps spoof board hook failed: " + e); }
}
function fpsRestore() {
    (fsp.cands || []).forEach(function (ce) { if (ce.orig !== undefined) safe("fps restore", function () { if (alive(ce.c)) ce.c.field(ce.f).value = ce.orig; }); ce.orig = undefined; });
}
function fpsSpoofStep(now) {
    if (now - (fsp.realAt || 0) >= 250) { fsp.realAt = now; var rf = realFps(); if (rf > 0) fsp.real = fsp.real ? fsp.real * 0.7 + rf * 0.3 : rf; }
    if (!fsp.boardHooked && !fsp.boardFailed && inRoom()) boardHook();
    if (!p.fpsSpoof) { fsp.found = ""; fpsRestore(); return; }
    var v = null, found = [];
    if (fsp.cands && fsp.cands.length) {
        if (now - fsp.at >= 250 || fsp.v === undefined) { fsp.at = now; fsp.v = fpsNow(); }
        var ce = fsp.cands[0];
        safe("fps cand", function () {
            if (!alive(ce.c)) { fsp.cands = null; return; }
            if (ce.orig === undefined) ce.orig = Number(ce.c.field(ce.f).value);
            var ft = ce.c.class.field(ce.f).type.name; ce.c.field(ce.f).value = /Int|Byte/.test(ft) ? Math.round(fsp.v) : fsp.v;
        });
        found.push("found " + ce.cls + "." + ce.f);
    }
    var ff = fpsFieldName();
    if (ff) {
        var ft = opt(function () { return C.VRRig.field(ff).type.name; }, "System.Int32");
        if (now - fsp.at >= 250 || fsp.v === undefined) { fsp.at = now; fsp.v = fpsNow(); }
        v = fsp.v;
        modRigs().forEach(function (r) { safe("fps field", function () { r.field(ff).value = ft.indexOf("Int") >= 0 ? Math.round(v) : v; }); });
        found.push("rig field " + ff);
    }
    if (inRoom() && now - fsp.propAt >= 500) {
        fsp.propAt = now;
        fsp.me = opt(function () { return actor(localP()); }, -1); fsp.key = fpsKeyName();
        boardHook();
        if (fsp.v === undefined || now - fsp.at >= 250) { fsp.at = now; fsp.v = fpsNow(); }
        safe("fps prop", function () {
            var key = fpsKeyName();
            fpsHook();
            found.push("prop " + key + (fsp.hooked ? " (hooked: the game's own fps sends get the fake value)" : ""));
            var old = myPropRaw(key), cur = alive(old) ? Number(str(old.method("ToString").invoke())) : NaN;
            var want = fsp.v || fpsNow();
            // only send when the game overwrote ours (or every 3 s to keep the jitter moving)
            if (cur !== want && (Math.abs(cur - p.fpsFake) > 3 || isNaN(cur) || now - (fsp.sentAt || 0) > 3000) && now - (fsp.sentAt || 0) > 1000) {
                setPlayerProp(key, boxLike(old, want)); fsp.sentAt = now; fsp.v = want;
            }
        });
        fsp.found = found.length ? found.join(" + ") : "nothing: this copy doesn't send an FPS I can find (type a prop key to add one)";
        if (fsp.found !== fsp.toldFound) { fsp.toldFound = fsp.found; log("fps spoof: " + fsp.found); }
    }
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
    if (s.gunHits >= 2) F.push(["gun pose: grip + trigger aimed at players from far away " + s.gunHits + "x", 1]);
    if (s.frozenSince && now - s.frozenSince > 4000) F.push(["rig frozen perfectly still for " + Math.round((now - s.frozenSince) / 1000) + " s (ghost / freeze)", 1]);
    if (s.floatHits >= 3) F.push(["hovering with nothing under them (fly / platforms)", 1.5]);
    var tp = recent(s.tps, now, 60000); if (tp >= 3) F.push(["teleported " + tp + "x in a minute", 1]);
    if (s.upside >= 8) F.push(["head upside down (head mod)", 2]);
    if (s.headOff >= 4) F.push(["head far from the body (head / body mod)", 1.5]);
    var gp = recent(s.gapT, now, 20000); if (gp >= 3 && (s.ping === null || s.ping < 200)) F.push(["rig freezes then jumps " + gp + "x (fake lag)", 1]);
    if (e.name !== s.lastName) { if (s.lastName) s.names.push(now); s.lastName = e.name; }
    var nn = recent(s.names, now, 30000); if (nn >= 3) F.push(["name changed " + nn + "x in 30 s (name changer)", 2]);
    var r = rigOf(e.pl);
    var ck = r ? opt(function () { return [r.field("red").value, r.field("green").value, r.field("blue").value].map(function (v) { return Number(v).toFixed(2); }).join(","); }, "") : "";
    if (ck && ck !== s.lastCol) { if (s.lastCol) s.cols.push(now); s.lastCol = ck; }
    var cc = recent(s.cols, now, 30000); if (cc >= 4) F.push(["colour changed " + cc + "x in 30 s (RGB / strobe)", 1.5]);
    var hzs = Object.keys(ins.by).map(function (k) { return ins.by[k].hz; }).filter(function (h) { return h > 0; }).sort(function (a, b) { return a - b; });
    var med = hzs.length >= 3 ? hzs[Math.floor(hzs.length / 2)] : 0;
    if (med > 0 && s.hz > med * 1.8 && s.hz > 15) F.push(["sends rig updates " + (s.hz / med).toFixed(1) + "x faster than everyone else", 1]);
    var badVals = s.props.filter(function (kv) { return MOD_KEY.test(kv[1]); });
    if (badVals.length) F.push(["property value looks like a menu: " + badVals.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ").slice(0, 80), 2]);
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
    safe("jetpack", function () { jetpackStep(dt); });
    safe("air jump", airJumpStep);
    safe("throw", function () { throwStep(now); });
    safe("air freeze", airFreezeStep);
    safe("bounce", bounceStep);
    safe("stick fly", function () { stickFlyStep(dt); });
    safe("wall walk", wallWalkStep);
    safe("surfaces", slipStep);
    safe("super jump", superJumpStep);
    safe("visuals", visualStep);
    safe("recorder", function () { recStep(now); });
    safe("auto rejoin", function () { rejoinStep(now); });
    safe("lobby hop", function () { hopStep(now); });
}
function extrasRoomStep(now, dt) {
    safe("anti tag", function () { antiTagStep(now); });
    safe("ride", function () { rideStep(dt); });
    safe("rig gun", rigGunStep);
    safe("body", function () { bodyStep(dt); });
    safe("chams", function () { chamsStep(now); });
    safe("name tags", function () { nameTagStep(now); });
    safe("tag alarm", function () { tagAlarmStep(now); });
    safe("fake lag", function () { fakeLagStep(now); });
    safe("stalk", function () { stalkStep(now); });
    safe("spaz", spazStep);
    safe("mute hide", function () { muteHideStep(now); });
    safe("alerts", alertsStep);
    safe("colour", function () { colorStep(now); });
    safe("skeleton", skeletonStep);
    safe("never it", function () { neverItStep(now); });
    safe("grab gun", function () { grabStep(now); });
    safe("doors", function () { doorStep(now); });
    safe("music spam", function () { musicStep(now); });
    safe("inspector", function () { inspectStep(now); });
    safe("fps spoof", function () { fpsSpoofStep(now); });
}
function extrasOff() {
    rigFree(own.by); at.on = false; rd.mode = ""; rgun.at = null; hop.on = false; rj.pending = false;
    safe("chams off", chamsOff); safe("tags off", nameTagsOff);
    stk.actor = -1; b2.hook = null; b2.lag.frozen = false;
    colJob = null; p.skeleton = false; safe("skeleton off", skeletonStep); safe("lobby", roomScanStop);
    safe("spaz off", spazOff); safe("mute off", muteHideOff);
    if (b2.froze) safe("gravity", function () { G.rb.method("set_useGravity").invoke(true); }); b2.froze = false;
    p.slip = "Off"; safe("surfaces off", slipStep);
    p.fullBright = false; p.sky = "Off"; safe("visuals off", visualStep);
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
var pfs = { hooked: false, hookErr: "", redirected: 0, startAt: Date.now(), nextAt: 0, tried: false, busy: false, msg: "", id: "", pid: "" };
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
function pfRequest(from, idOverride) {
    var k = tryClass(["PlayFab.ClientModels.LoginWithCustomIDRequest"], [pfImg()]);
    if (!k) throw new Error("no LoginWithCustomIDRequest in this copy");
    var req = k.new();
    var id = idOverride || pfCustomId();
    req.field("CustomId").value = Il2Cpp.string(id);
    pfSetTrue(req, "CreateAccount");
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
        if (m.name === "LoginWithCustomID") {
            try {
                Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
                    try {
                        if (!p.pfLogin) return;
                        var req = new Il2Cpp.Object(args[0]), id = pfCustomId();
                        req.field("CustomId").value = Il2Cpp.string(id); pfSetTrue(req, "CreateAccount");
                        if (pfs.id !== id || !pfs.tried) log("playfab: game called LoginWithCustomID, custom id set to " + id);
                        pfs.id = id; pfs.tried = true;
                    } catch (e) { pfs.msg = "custom id swap failed: " + e; }
                } });
                done.push(m.name);
            } catch (e) { pfs.hookErr = m.name + ": " + e; }
            return;
        }
        var name = m.name;
        try {
            m.implementation = function (request, ok, bad, customData, headers) {
                try {
                    if (p.pfLogin) {
                        pfs.redirected++; pfs.tried = true;
                        pfs.msg = name + " -> LoginWithCustomID";
                        log("playfab: game called " + name + ", logging in with custom id instead");
                        api.method("LoginWithCustomID", 5).invoke(pfRequest(request), ok, bad, customData, headers);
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
}
// the authenticator's own method that takes the LoginResult (RequestPhotonToken on StarSeed-era copies)
function pfGameHandler(auth) {
    var best = null, score = -1;
    auth.class.methods.forEach(function (m) {
        if (m.isStatic || m.parameterCount !== 1) return;
        var t = m.parameters[0].type.name;
        if (!/(^|\.)LoginResult$/.test(t)) return;
        var s = /photon/i.test(m.name) ? 3 : /success|onlogin|loggedin/i.test(m.name) ? 2 : /login/i.test(m.name) ? 1 : 0;
        if (s > score) { score = s; best = m; }
    });
    return best;
}
function pfLoginNow(force) {
    var api = pfApi();
    if (!api) throw new Error("no PlayFabClientAPI in this copy");
    if (p.pfLogin) pfInstallHooks();
    if (pfs.busy) throw new Error("a login is already running");
    var lw = api.method("LoginWithCustomID", 5);
    var auth = staticInstance(pfAuthClass());
    var handler = alive(auth) ? pfGameHandler(auth) : null;
    if (force && C.PN && opt(function () { return !!pn("get_IsConnected"); }, false)) { try { markIntent(); pn("Disconnect", []); } catch (e) {} }
    var okD = Il2Cpp.delegate(lw.parameters[1].type.class, function (result) {
        pfs.busy = false;
        try {
            pfs.pid = opt(function () { return str(result.field("PlayFabId").value); }, "");
            var isNew = opt(function () { return !!result.field("NewlyCreated").value; }, false);
            pfs.msg = "logged in as " + (pfs.pid || "?") + (isNew ? " (new account)" : "");
            log("playfab: " + pfs.msg + " with custom id " + pfs.id);
            notify(pfs.msg, 4, "success", "PlayFab");
            if (handler) { handler.bind(auth).invoke(result); pfs.msg += ", passed to " + handler.name; log("playfab: login result passed to " + handler.name); }
            else pfs.msg += " (no game login handler found: Photon may not connect)";
        } catch (e) { pfs.msg = "logged in, game handler failed: " + e; log("playfab: " + pfs.msg); }
    });
    var badD = Il2Cpp.delegate(lw.parameters[2].type.class, function (err) {
        pfs.busy = false;
        try { pfs.msg = "login failed: " + pfErrText(err).slice(0, 160); log("playfab: " + pfs.msg); notify(pfs.msg, 6, "error", "PlayFab"); } catch (e) {}
    });
    pfs.busy = true; pfs.tried = true;
    pfs.msg = "logging in...";
    log("playfab: LoginWithCustomID (" + p.pfIdMode + ")" + (force ? " after disconnecting Photon" : "") + ", game handler: " + (handler ? handler.name : alive(auth) ? "none found" : "no PlayFabAuthenticator"));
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
    if (!was) log("playfab: not logged in " + Math.round((now - pfs.startAt) / 1000) + " s after load, logging in");
    if (was) log("playfab: game already logged in with its own login, switching to custom id");
    pfLoginNow(was);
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
function botsReady() { return BOT.list.filter(function (b) { return b.cli && !b.stage && b.actor > 0; }); }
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
    var b = { i: i, cli: null, ref: null, api: null, apiRef: null, pid: "", token: "", stage: "login", at: 0, actor: -1, map: {}, last: 0, sent: 0, msg: "",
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
        for (var k = 0; k < 8 && fx.send(); k++);
        if (now - (b.dispAt || 0) >= BOT_DISPATCH_MS) { b.dispAt = now; for (var k2 = 0; k2 < 200 && fx.disp(); k2++); }
        if (!b.cli || now - (b.chkAt || 0) < 500) return;
        b.chkAt = now;
        if (!fx.conn()) { botStop(b, "disconnected (" + botWhy(c) + ")"); return; }
        if (b.scout) { trkScoutStep(b, now); return; }
        if (!fx.inRoom()) botStop(b, "dropped from the room (" + botWhy(c) + ")");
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
        try { botSpawn(b); } catch (e) { botStop(b, "rig spawn failed: " + e); return; }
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
        var usePath = path && !pin, wait = usePath ? p.botDelay * (s + 1) : 0, todo = [];
        for (var i = 0; i < BOT.q.length; i++) { var e = BOT.q[i]; if (e.seq > b.last && now - e.at >= wait) todo.push(e); }
        if (!todo.length) return;
        if (!usePath) todo = [todo[todo.length - 1]];
        var off = usePath ? null : pin ? botPinOff(pin) : botOffset(now, s, rd.length);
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
    Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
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
    } });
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
    if (!b.ids || !b.ids.length) throw new Error("bot has no rig yet");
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
var SBF = { on: false, failed: false, skipped: 0, k: null, oP: 0, oR: 0, oC: 0, at: 0, off: {} };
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
    if (!p.sbFix) { if (Object.keys(SBF.off).length) sbfRestore(); return; }
    if (now - SBF.at < 250 || !sbfSetup()) return;
    SBF.at = now;
    var objs = opt(function () { return C.UObject.method("FindObjectsOfType", 1).invoke(SBF.k.type.object); }, null);
    for (var i = 0; objs && i < objs.length; i++) {
        var o = new Il2Cpp.Object(objs.get(i).handle), key = o.handle.toString();
        var ok = sbfLineOk(o), off = !!SBF.off[key];
        if (!ok && !off) { if (opt(function () { return !!o.method("get_enabled").invoke(); }, false)) { o.method("set_enabled").invoke(false); SBF.off[key] = o.ref(false); SBF.skipped++; } }
        else if (ok && off) { o.method("set_enabled").invoke(true); try { SBF.off[key].free(); } catch (e) {} delete SBF.off[key]; }
    }
}
// FindObjectsOfType skips disabled components, so the disabled lines are remembered (GC handles) to turn back on
function sbfRestore() { for (var k in SBF.off) { try { var o = SBF.off[k].target; if (alive(o)) o.method("set_enabled").invoke(true); SBF.off[k].free(); } catch (e) {} } SBF.off = {}; }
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
    Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
        try {
            if (!TRK.b || !TRK.b.cli || !args[0].equals(TRK.b.cli.handle)) return;
            var resp = new Il2Cpp.Object(args[1]);
            if ((Number(resp.field("OperationCode").value) & 0xff) !== 222) return;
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
            TRK.msg = "checked " + TRK.asked.length + " id(s) at " + new Date(now).toTimeString().slice(0, 8);
        } catch (e) { TRK.msg = "reading FindFriends failed: " + e; }
    } });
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
    m.bind(b.cli).invoke(Il2Cpp.array(S, ids.map(function (x) { return Il2Cpp.string(x); })), NULL);
}
function trkTick(now) {
    if (!p.trackOn) { if (TRK.b) botStop(TRK.b, "off"); return; }
    if (TRK.join) {
        var j = TRK.join; TRK.join = null; TRK.joinedAt = now;
        if (j.room !== trans.key) { log("tracker: joining " + j.who + " in " + j.room); notify("joining " + j.who + " in " + j.room, 4, "info", "Tracker"); safe("tracker join", function () { joinCode(j.room); }); }
    }
    if (TRK.b) { try { botStep(TRK.b, now); } catch (e) { botStop(TRK.b, "tick: " + e); } return; }
    if (now < TRK.retryAt || !trkIds().length) return;
    if (!/Joined|ConnectedToMaster|JoinedLobby/.test(netState())) return;   // let the game's own connection come up first
    TRK.retryAt = now + 30000;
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
    Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
        try {
            if (!REC.on || !args[0].equals(BOT.mainH)) return;
            var code = args[1].add(oCode).readU8();
            if (code !== 201 && code !== 206) return;
            var ev = new Il2Cpp.Object(args[1]), who = Number(ev.method("get_Sender").invoke());
            if (who <= 0 || REC.bots[who]) return;
            recPush(who, code, recCopy(ev.method("get_CustomData").invoke()));
        } catch (e) { if (!seenErr["rec copy"]) { seenErr["rec copy"] = String(e); log("replay: recording failed: " + e); } }
    } });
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

onFrame(function () {
    safe("playfab", pfTick);
    if (!init()) return;
    if (BOT.list.length || BOT.pending) safe("bots", botsTick);
    safe("tracker", function () { trkTick(Date.now()); });
    safe("scoreboard fix", sbfStep);
    safe("quiet logs", quietLogsStep);
    if (!alive(G.player) || !alive(G.tagger)) { G.ok = false; return; }
    var now = Date.now(), dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
    var rk = roomKey();
    if (rk !== trans.key) { var first = trans.key === null; trans.key = rk; if (!first) onRoomChange(now); }
    // Photon's connection state (leaving / connecting / joining / joined): any change pauses everything for a moment,
    // since the game is tearing down and spawning rigs, views and maps then
    if (now - trans.stAt > 200) {
        trans.stAt = now;
        // the getter hands back an enum wrapper: compare it as text (Number() of it is NaN, which never equals itself
        // and kept the plugin paused forever in v2.6)
        var st = opt(function () { return String(pn("get_NetworkClientState")); }, "?");
        if (st !== trans.st) { if (trans.st !== undefined) trans.quietUntil = Math.max(trans.quietUntil, now + 3000); trans.st = st; }
    }
    if (now < trans.quietUntil) { safe("gun end", gunEnd); safe("silhouettes", ghostsHide); return; }
    // not fully in a room (lobby, leaving, joining): only local stuff runs. Network spam during a join was the
    // second-join freeze (projectile spam kept firing at a game manager that was being torn down)
    safe("extras any", function () { extrasAnyStep(now, dt); });
    if (rk === "none") {
        safe("fps", fpsStep);
        safe("perf", function () { perfStep(now); });
        safe("move+", function () { moveExtraStep(dt); });
        safe("move", function () { movementStep(dt); });
        safe("gun end", gunEnd);
        gx.rigPrev = null;
        safe("silhouettes", function () { ghostStep(now); });
        return;
    }
    safe("info", function () { infoStep(now); });
    safe("gorillanot", function () { gnStep(now); });
    safe("record", function () { recTick(now); });
    safe("clones", function () { cloneStep(now); });
    safe("extras room", function () { extrasRoomStep(now, dt); });
    safe("tagqueue", tagQueueStep);
    safe("spam", function () { spamStep(now); });
    safe("gun", function () { gunStep(now); });
    safe("proj", function () { projStep(now); });
    safe("modes", function () { modesStep(now); });
    safe("rigmods", function () { rigModStep(now); });
    safe("below", belowStep);
    safe("tracers", tracerStep);
    safe("fps", fpsStep);
    safe("tryon", function () { tryOnStep(now); });
    safe("keepunl", function () { keepUnlockedStep(now); });
    safe("name cycle", function () { nameStep(now); });
    safe("always master", function () { alwaysMasterStep(now); });
    safe("protection", function () { guardStep(now); });
    safe("perf", function () { perfStep(now); });
    safe("move+", function () { moveExtraStep(dt); });
    safe("move", function () { movementStep(dt); });
    safe("gun end", gunEnd);
    safe("silhouettes", function () { ghostStep(now); });
    if (now - afkAt > 5000) { afkAt = now; afkStep(); }
});

onDisable(function () {
    try { replayStop("plugin off"); } catch (e) {}
    try { botsStop("plugin off"); } catch (e) {}
    try { if (TRK.b) botStop(TRK.b, "off"); } catch (e) {}
    try { REC.on = false; recFree(); } catch (e) {}
    try { sbfOff(); } catch (e) {}
    try { if (QL.applied) { p.quietLogs = false; quietLogsStep(); } } catch (e) {}
    try { guardOff(); } catch (e) {}
    try { fpsRestore(); } catch (e) {}
    try { if (G.ok && perf2.orig) { p.perfOn = false; perfApply(); } } catch (e) {}
    try { unpark(); } catch (e) {}
    try { p.tracers = false; tracerStep(); } catch (e) {}
    try { if (G.ok) { p.nameCycle = false; nameStep(Date.now()); } } catch (e) {}
    try { if (G.ok) { p.bigTryOn = false; tryOnStep(Date.now()); } } catch (e) {}
    try { if (p.fps !== "Off") setTargetFps(-1); } catch (e) {}
    try { if (G.ok) { p.headMod = "Off"; p.noHands = false; rigModStep(Date.now()); if (rg.below) modRigs().forEach(function (r) { r.method("set_enabled").invoke(true); }); } } catch (e) {}
    try { gunClear(); } catch (e) {}
    try { gunPlatsClear(); } catch (e) {}
    try { ghostsClear(); } catch (e) {}
    try { if (G.ok && inRoom()) { cloneClear(); npcClear(); } } catch (e) {}
    try { if (G.ok) extrasOff(); } catch (e) {}
    if (!G.ok) return;
    try { if (mv.platL) C.UObject.method("Destroy", 1).invoke(mv.platL); if (mv.platR) C.UObject.method("Destroy", 1).invoke(mv.platR); } catch (e) {}
    try { if (mv.clip) setColliders(true); } catch (e) {}
    try { if (mv.rigOff) modRigs().forEach(function (r) { r.method("set_enabled").invoke(true); }); } catch (e) {}
    try { if (mv.speed) { G.player.field("maxJumpSpeed").value = G.base.maxJump; G.player.field("jumpMultiplier").value = G.base.jump; } } catch (e) {}
    try { if (mv.arms) tr(G.player).method("set_localScale").invoke(G.base.scale); } catch (e) {}
    try { if (mv.tagReach) { if (G.base.tagDist !== null) G.tagger.field("maxTagDistance").value = G.base.tagDist; if (G.base.tagCool !== null) G.tagger.field("tagCooldown").value = G.base.tagCool; } } catch (e) {}
});

function rpcHas(klass, name) { return klass && hasM(klass, name) ? name : null; }
plugin.topBar(function (ui) {
    if (!G.ok || !inRoom()) return;
    if (ui.button("Disconnect##gtc_dc")) run(photonDisconnect);
});
tab(function (ui) {
    ui.separator();
    ui.text("PLAYERS");
    if (!info.players.length) ui.textDisabled(inRoom() ? "nobody else here" : "join a room to see players");
    info.players.forEach(function (e) {
        ui.text((e.tagged ? "[IT] " : "") + (e.master ? "[M] " : "") + e.name + "  #" + e.a);
        var id = "##" + e.a;
        if (p.inspect) {
            var s0 = ins.by[e.a];
            ui.textDisabled(insLine(e) + (s0 && s0.uid ? "   id " + s0.uid.slice(0, 16) : ""));
            if (s0 && s0.fing) ui.textDisabled("  " + fingerStr(s0.fing));
            if (s0 && s0.props.length) ui.textDisabled("  props: " + s0.props.map(function (kv) { return kv[0] + "=" + kv[1]; }).join(", ").slice(0, 120));
            if (s0 && s0.flags.length) ui.textDisabled("  " + s0.flags.map(function (f) { return f[0]; }).join("; "));
            if (ui.button("Mod Check" + id)) run(function () { notify(modReport(e).join("\n"), 8, "info", "Mod Check"); });
            if (isMaster() && mgr() && fieldOf(mgr(), ["currentTarget"])) { ui.sameLine(); if (ui.button("Make My Target" + id)) run(function () { huntSetTarget(e.pl); }); }
        }
        if (ui.button("Tag" + id)) run(function () { if (isMaster()) masterTag(e.pl); else tagStart([e.pl]); });
        ui.sameLine(); if (ui.button("Vibrate" + id)) run(function () { vibrate(e.pl); });
        ui.sameLine(); if (ui.button("Slow" + id)) run(function () { slow(e.pl); });
        ui.sameLine(); if (ui.button("Mat" + id)) run(function () { setMatOther(e.pl, p.matIdx); });
        ui.sameLine(); if (ui.button("TP" + id)) run(function () { var r = rigOf(e.pl); if (!r) throw new Error("no rig"); teleportHeadTo(add3(rigBody(r), [0, 0.5, 0])); });
        ui.sameLine(); if (ui.button("Give Master" + id)) run(function () { setMaster(e.pl); });
        ui.sameLine(); if (ui.button("Track" + id)) run(function () { trkAdd(opt(function () { return str(e.pl.method("get_UserId").invoke()); }, ""), e.name); });
        ui.sameLine(); if (ui.button("ID" + id)) run(function () { var uid = opt(function () { return str(e.pl.method("get_UserId").invoke()); }, "?"); console.log("[id] " + e.name + "  actor " + e.a + "  user " + uid); notify(e.name + ": " + uid, 6, "info", "Player ID"); });
        if (isMaster()) { ui.sameLine(); if (ui.button("Untag" + id)) run(function () { untag(e.pl); }); }
        if (ui.button("Orbit" + id)) run(function () { rideStart(e.pl, "Orbit"); });
        ui.sameLine(); if (ui.button("Ride" + id)) run(function () { rideStart(e.pl, "Ride"); });
        ui.sameLine(); if (ui.button("Copy" + id)) run(function () { rideStart(e.pl, "Copy"); });
        if (isMaster()) { ui.sameLine(); if (ui.button("Try Kick" + id)) run(function () { kick(e.pl); }); }
        if (ui.button((stk.actor === e.a ? "Unstalk" : "Stalk") + id)) run(function () { if (stk.actor === e.a) stk.actor = -1; else { stk.actor = e.a; stk.name = e.name; notify("stalking " + e.name, 3, "info", "Stalk"); } });
        ui.sameLine(); if (ui.button("Steal Name" + id)) run(function () { stealName(e.pl); });
        ui.sameLine(); if (ui.button("Steal Colour" + id)) run(function () { stealColor(e.pl); });
        ui.sameLine(); if (ui.button("Copy Fit" + id)) run(function () { copyFit(e.pl); });
        if (BOT.list.length) { ui.sameLine(); if (ui.button("Bots Wear" + id)) run(function () { botsWear(fitOfRig(rigOf(e.pl)), pname(e.pl) + "'s fit"); }); }
        ui.sameLine(); if (ui.button((mh.muted[e.a] ? "Unmute" : "Mute") + id)) run(function () { if (mh.muted[e.a]) delete mh.muted[e.a]; else mh.muted[e.a] = 1; mh.at = 0; });
        ui.sameLine(); if (ui.button((mh.hidden[e.a] ? "Unhide" : "Hide") + id)) run(function () { if (mh.hidden[e.a]) delete mh.hidden[e.a]; else mh.hidden[e.a] = 1; mh.at = 0; });
    });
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
    if (p.pfLogin || pfs.msg) ui.text("playfab: " + (pfs.msg || (pfs.hooked ? "waiting for login" : "PlayFab not loaded yet")) + (pfs.redirected ? "   redirected " + pfs.redirected + "x" : "") + (pfs.hookErr ? "   hook error: " + pfs.hookErr.slice(0, 60) : ""));
    if (BOT.list.length || BOT.pending) { ui.text("bots: " + BOT.list.length + (BOT.pending ? " (+" + BOT.pending + " waiting)" : "") + "   " + BOT.msg); BOT.list.forEach(function (b) { ui.text("  " + botName(b) + ": " + b.msg); }); }
    if (p.trackOn || trkIds().length) {
        ui.separator(); ui.text("TRACKER  " + (TRK.b ? TRK.b.msg : p.trackOn ? "starting..." : "off") + (TRK.msg ? "   " + TRK.msg : ""));
        trkIds().forEach(function (uid, i) {
            var r0 = TRK.res[uid], nm = (TRK.names && TRK.names[uid]) || uid;
            ui.text(nm + "   " + (!r0 ? "?" : r0.room ? "in " + r0.room : r0.online ? "online (not in a room)" : "offline"));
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
        rpcHas(C.VRRig, "ChangeMaterial"), rpcHas(C.VRRig, "InitializeNoobMaterial"), rpcHas(C.VRRig, "PlayHandTap")].filter(Boolean);
    var slowSteps = Object.keys(perf).map(function (k) { return [k, perf[k]]; }).filter(function (x) { return x[1].max >= 3; }).sort(function (a, b) { return b[1].max - a[1].max; }).slice(0, 4);
    ui.text("slowest steps (last 5 s): " + (slowSteps.length ? slowSteps.map(function (x) { return x[0] + " " + x[1].max + "ms (avg " + x[1].avg.toFixed(1) + ")"; }).join(", ") : "all under 3 ms"));
    var blocked = Object.keys(pg.blockUntil).filter(function (k) { return pg.blockUntil[k] > Date.now(); }).map(nameOfActor);
    if (Date.now() < trans.quietUntil) ui.text("room changing: plugin paused");
    else if (trans.key === "none") ui.text("not in a room: network mods wait until you join");
    ui.text("low memory: " + (perf2.last || "not applied yet") + (perf2.freed ? "   memory freed " + perf2.freed + "x" : ""));
    ui.text("protection: " + (pg.on ? (Date.now() < pg.graceUntil ? "on (join grace)" : "on") : (pg.failed ? "unavailable" : "off")) + "   events dropped " + pg.dropped + (pg.evErr ? "   game OnEvent errors " + pg.evErr : "") + (blocked.length ? "   blocking " + blocked.join(", ") : ""));
    if (p.fpsSpoof) ui.text("fps spoof (" + p.fpsFake + "): " + (fsp.found || "looking...") + (fsp.swapped ? "   swapped " + fsp.swapped + " game sends" : ""));
    if (p.fpsSpoof || fsp.carrier) ui.text("fps board: " + (fsp.carrier ? fsp.carrier + " (real " + (fsp.realBoard || "?") + ", replaced " + (fsp.boardSwaps || 0) + "x)" : (fsp.boardHooked ? "watching for the fps method..." : fsp.boardFailed ? "no fps board in this copy" : "not hooked yet")));
    if (fsp.diag) fsp.diag.forEach(function (l) { ui.text("fps finder: " + l); });
    if (p.alwaysMaster) ui.text("always master: " + (isMaster() ? "you are master" : "taking it back") + "   got it " + am.wins + "x, lost it " + am.lost + "x, " + am.tries + " requests");
    ui.text("copy era: " + G.era + "   materials: " + matCount() + "   RPCs sent: " + rpcCount);
    ui.text("RPCs this copy has: " + (rpcs.join(", ") || "none found yet (join a room)"));
    if (tq.list.length) ui.text("tagging " + (tq.i + 1) + "/" + tq.list.length);
    if (cl.list.length || cl.npcs.length || cl.prefab) ui.text("clones: " + cl.list.length + "/" + p.cloneCap + "  NPCs: " + cl.npcs.length + (cl.prefab ? "  rig prefab: " + cl.prefab : ""));
    if (pf.list.length || p.prefabName) ui.text("prefab: " + opt(prefabName, "?") + "  (" + pf.list.length + " scanned, " + pf.alive.length + " alive)");
    if (proj.sent) ui.text("projectiles sent: " + proj.sent + "   last: " + proj.lastName + " " + ((Date.now() - proj.lastAt) / 1000).toFixed(1) + " s ago");
    if (proj.list) ui.text("projectile: " + (proj.list.length ? (p.projRainbow ? "random" : proj.list[Math.min(p.projIdx, proj.list.length - 1)].name) + "  (" + proj.list.length + " in pool)" : "no pool in this copy"));
    if (m && hasM(m.class, "GetTargetOf")) ui.text("hunt target: " + info.huntT + "   hunted by: " + info.huntH);
    var keys = Object.keys(seenErr);
    if (keys.length) { ui.text("errors (first of each):"); keys.slice(0, 8).forEach(function (k) { ui.text(" " + k + ": " + String(seenErr[k]).slice(0, 80)); }); }
    else ui.text("errors: none so far");
});

log("gtag copies plugin v3.9 loaded");

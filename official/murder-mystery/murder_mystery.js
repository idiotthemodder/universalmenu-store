// game: com.armoredpigstudios.murdermystery
// murder_mystery.js - Murder Mystery (Armored Pig Studios) plugin for the universal menu (v1.2).
// Built against version 16 (Unity 6000.6.7f1, metadata v108 so Cpp2IL can't read it). Runtime dump:
// Dumps/com.armoredpigstudios.murdermystery_16_dump.cs. Same framework as Buddy Beatdown (Normcore,
// PlayerMultiplayer, VRRigidBodyLocomotion, NetworkPlayer), so the hook / ESP / fly helpers come from 0_buddy_engine.js.
//
// How the game works (checked live): the round lives in MMRoundSync's MMRoundModel and every player's record in
// MMParticipantModel. Both are UNOWNED Normcore models (owner -1), so any client can write them: roles
// (murdererId / sheriffId / gunHolderId), alive, wins, kills, names, round state and the phase timer. The host
// (MMHostModel.hostClientID) runs MMGameManager.HostTick: role picks, map pick, round end checks. Kills are an
// MMEventsSync.Send(Kill, target, ...) event that every client reads.
//
//   Status     phase, time left, host, murderer / sheriff / gun holder names, alive count (top of the page)
//   ESP        role-colored boxes / tracers / name tags (murderer red, sheriff blue, innocent green, dead grey),
//              dropped gun marker, bots, role reveal notification at the start of each round
//   Host       become host (takes MMHostModel ownership), keep host, give host to a player, exile a player
//              (the game has NO kick / ban / vote kick, so exile keeps them dead + roleless every round while
//              you're host), force next map, start bots round
//   Round      skip phase, end round (innocents / murderer win), +60 s, freeze timer, short rounds
//   Roles      make me murderer / sheriff / innocent, make a picked player the murderer, give me the gun
//   Kill       kill player, kill everyone else, kill murderer / sheriff, kill all bots, kill aura,
//              gun [G + T] with modes: kill / exile / make murderer / give host
//   Survival   god mode (Die / KilledByBot dropped, alive flag kept on), revive me / everyone (experimental)
//   Weapons    no gun cooldown, long gun range, gun aim assist, knife homing, fast knife return, big hit radius
//   Board      set my wins (room board + MM_WINS save) and kills, set a player's / everyone's wins and kills,
//              arcade high scores (ducks, pinball, hoops, climb, moles, hockey)
//   Cosmetics  equip any knife / gun / hat you own (others see knife + gun skins and hats through your participant
//              model), arm a role token. Paid-store unlocks are NOT in this plugin.
//   Identity   rename me / a player / everyone, set color
//   Movement   fly, hover, speed, noclip, teleport to player / gun / murderer, save + load position
//
//   v1.1 (buddy-style): launch player / everyone + vacuum (the game's push event), bring / throw away the gun,
//              clone rigs (NetworkBeater copies in formations, custom names), rooms (private code, exact name,
//              quickmatch), mute / unmute everyone, kill feed, rig the map vote, bots can't shoot / freeze bots,
//              role chams, lock scores, rainbow color, no jump cooldown, grab anything + long reach
//              (the only networked prefab is the player avatar, so there is no prop spawner)
//   v1.2:      frame a player (everyone sees them holding a knife), hidden weapons, fake gunshots / knife throws +
//              gunshot spam, everyone's skins, push perk for everyone, rainbow everyone, results screen names, swap
//              map now, restart round, always murderer / sheriff, auto kill everyone, auto grab the gun, protect a
//              player, win farm, arcade kick / claim, no death screen, super bounce pads, super hearing, no safe zone.
//              Clone formations Mic Bars / Mic Ring: clones bounce to your mic (FFT of the voice frame, cava style).
//              Kills now borrow the gun for 1.5 s when you're not murderer / gun holder, because victims ignore kill
//              events from anyone else ("Ignored a {0} kill from client {1}")
//
// Left out: crash / lag anything, cloud-save writes and paid-store unlocks.

var X = ui.read3;
var STATES = ["Waiting", "Intermission", "Loading", "Reveal", "Playing", "RoundOver"];
var ROLES = ["None", "Innocent", "Sheriff", "Murderer"];
var GAMES = ["Ducks", "Pinball", "Hoops", "Climb", "Moles", "Hockey"];
var BEST_SET = ["set_bestDucks", "set_bestPinball", "set_bestHoops", "set_bestClimb", "set_bestMoles", "set_bestHockey"];
var EV_KILL = 0, W_KNIFE = 1, W_GUN = 2;
var PAL = { murderer: [1, 0.15, 0.15], sheriff: [0.25, 0.5, 1], innocent: [0.3, 1, 0.4], dead: [0.5, 0.5, 0.5], gun: [1, 0.85, 0.2], bot: [1, 0.55, 0.15] };
var COLORS = ["Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Purple", "Pink", "White", "Black"];

// lists the dropdowns read live (mutated in place)
var PL_NAMES = ["(nobody yet)"], PL_IDS = [-1];
var MAP_NAMES = ["(random)"], MAP_IDX = [-1];
var KNIFE_NAMES = ["(open the game first)"], GUN_NAMES = ["(open the game first)"], HAT_NAMES = ["(open the game first)"];

var p = props([
    { type: "label", label: "ESP" },
    { type: "bool", key: "espBox", label: "Role ESP Boxes", default: false, desc: "murderer red, sheriff blue, innocent green, through walls" },
    { type: "bool", key: "espTracers", label: "Role Tracers", default: false },
    { type: "bool", key: "espTags", label: "Name + Role Tags", default: false },
    { type: "bool", key: "espDead", label: "Show Dead Players", default: false },
    { type: "bool", key: "espGun", label: "Dropped Gun ESP", default: false },
    { type: "bool", key: "espBots", label: "Bot ESP", default: false },
    { type: "bool", key: "roleNotify", label: "Tell Me The Murderer + Sheriff", default: true, desc: "notification when roles are picked" },

    { type: "label", label: "Host" },
    { type: "button", label: "Become Host", onClick: function () { act("Become host", becomeHost); }, desc: "takes the host model and sets you as host, so the round logic runs on your headset" },
    { type: "bool", key: "keepHost", label: "Keep Host", default: false, desc: "takes host back every 2 s if someone else gets it" },
    { type: "button", label: "Give Host To Player", onClick: function () { act("Set host", function () { setHost(pick()); }); }, desc: "the Player picked under Roles becomes host" },
    { type: "button", label: "Exile Player (host)", onClick: function () { act("Exile", function () { exile(pick()); }); }, desc: "the game has no kick, so this keeps them dead and out of every round while you're host" },
    { type: "button", label: "Unexile Everyone", onClick: function () { EXILED = {}; notify("Exile list cleared"); } },
    { type: "select", key: "forceMap", label: "Force Next Map", options: MAP_NAMES, default: MAP_NAMES[0], desc: "host only, the map vote is ignored" },
    { type: "int", key: "botsLevel", label: "Bots Level", min: 0, max: 9, default: 0 },
    { type: "button", label: "Start Bots Round (host)", onClick: function () { act("Bots round", startBots); } },

    { type: "label", label: "Round" },
    { type: "button", label: "Skip Phase", onClick: function () { act("Skip phase", skipPhase); }, desc: "ends the current phase timer (intermission, reveal, round, results)" },
    { type: "button", label: "End Round: Innocents Win", onClick: function () { act("End round", function () { endRound(1); }); } },
    { type: "button", label: "End Round: Murderer Wins", onClick: function () { act("End round", function () { endRound(2); }); } },
    { type: "button", label: "Add 60 Seconds", onClick: function () { act("Add time", function () { addTime(60); }); } },
    { type: "bool", key: "freezeTimer", label: "Freeze Timer", default: false, desc: "the phase never runs out" },
    { type: "bool", key: "shortRounds", label: "Short Phases (host)", default: false, desc: "intermission 5 s, reveal 2 s, round 60 s, results 4 s" },

    { type: "label", label: "Roles" },
    { type: "button", label: "Make Me Murderer", onClick: function () { act("Role", function () { setRole("me", 3); }); } },
    { type: "button", label: "Make Me Sheriff", onClick: function () { act("Role", function () { setRole("me", 2); }); } },
    { type: "button", label: "Make Me Innocent", onClick: function () { act("Role", function () { setRole("me", 1); }); } },
    { type: "button", label: "Give Me The Gun", onClick: function () { act("Gun", giveGun); } },
    { type: "select", key: "target", label: "Player", options: PL_NAMES, default: PL_NAMES[0], desc: "list refreshes every second" },
    { type: "button", label: "Make Player Murderer", onClick: function () { act("Role", function () { setRole(pick(), 3); }); } },
    { type: "button", label: "Make Player Sheriff", onClick: function () { act("Role", function () { setRole(pick(), 2); }); } },

    { type: "label", label: "Kill" },
    { type: "button", label: "Kill Player", onClick: function () { act("Kill", function () { var id = pick(); killId(id); notify("Killed " + nameOf(id)); }); } },
    { type: "button", label: "Kill Everyone Else", onClick: function () { act("Kill all", killAll); } },
    { type: "button", label: "Kill The Murderer", onClick: function () { act("Kill", function () { killId(model().method("get_murdererId").invoke()); }); } },
    { type: "button", label: "Kill The Sheriff", onClick: function () { act("Kill", function () { killId(model().method("get_sheriffId").invoke()); }); } },
    { type: "button", label: "Kill All Bots", onClick: function () { act("Kill bots", killBots); } },
    { type: "bool", key: "killAura", label: "Kill Aura", default: false, desc: "kills anyone alive near you while a round is playing" },
    { type: "float", key: "auraRange", label: "Aura Range (m)", min: 1, max: 15, default: 3, decimals: 1 },
    { type: "bool", key: "killGun", label: "Gun [G + T]", default: false, desc: "hold right grip, aim with your right hand, pull right trigger" },
    { type: "select", key: "gunMode", label: "Gun Mode", options: ["Kill", "Exile (host)", "Make Murderer", "Give Host"], default: "Kill" },

    { type: "label", label: "Survival" },
    { type: "bool", key: "god", label: "God Mode", default: false, desc: "deaths are dropped on your side and your alive flag stays on for the host" },
    { type: "button", label: "Revive Me", onClick: function () { act("Revive", function () { revive(me()); }); }, desc: "experimental" },
    { type: "button", label: "Revive Everyone", onClick: function () { act("Revive", function () { parts().forEach(function (x) { revive(x.id); }); }); }, desc: "experimental" },

    { type: "label", label: "Weapons" },
    { type: "bool", key: "noGunCd", label: "No Gun Cooldown", default: false },
    { type: "bool", key: "gunRange", label: "Long Gun Range + Aim Assist", default: false },
    { type: "bool", key: "knifeHoming", label: "Knife Homing + Fast Return", default: false, desc: "thrown knife steers into players and comes back right away" },
    { type: "bool", key: "bigHits", label: "Big Knife Hit Radius", default: false },
    { type: "bool", key: "superPush", label: "Super Push", default: false, desc: "push perk sends people flying (needs the push perk)" },

    { type: "label", label: "Leaderboard" },
    { type: "int", key: "wins", label: "Wins", min: 0, max: 99999, default: 999 },
    { type: "int", key: "kills", label: "Kills", min: 0, max: 9999, default: 99 },
    { type: "button", label: "Set My Wins + Kills", onClick: function () { act("Board", function () { setStats(me(), true); }); }, desc: "room board, and wins are saved in MM_WINS so they stick" },
    { type: "button", label: "Set Player's Wins + Kills", onClick: function () { act("Board", function () { setStats(pick(), false); }); } },
    { type: "button", label: "Set Everyone's Wins + Kills", onClick: function () { act("Board", function () { parts().forEach(function (x) { setStats(x.id, x.id === me()); }); }); } },
    { type: "int", key: "arcade", label: "Arcade Score", min: 1, max: 999999, default: 99999, desc: "climb is a time, so it gets 1 second instead" },
    { type: "button", label: "Set All Arcade High Scores", onClick: function () { act("Arcade", setArcade); } },

    { type: "label", label: "Cosmetics" },
    { type: "select", key: "knife", label: "Knife Skin", options: KNIFE_NAMES, default: KNIFE_NAMES[0] },
    { type: "button", label: "Equip Knife", onClick: function () { act("Equip", function () { equip("EquipKnife", KNIFE_NAMES.indexOf(p.knife)); }); } },
    { type: "select", key: "gun", label: "Gun Skin", options: GUN_NAMES, default: GUN_NAMES[0] },
    { type: "button", label: "Equip Gun", onClick: function () { act("Equip", function () { equip("EquipGun", GUN_NAMES.indexOf(p.gun)); }); } },
    { type: "select", key: "hat", label: "Hat / Costume", options: HAT_NAMES, default: HAT_NAMES[0] },
    { type: "button", label: "Equip Hat", onClick: function () { act("Equip", function () { equip("EquipHat", Il2Cpp.string(p.hat)); }); } },
    { type: "select", key: "tokenRole", label: "Role Token", options: ["Murderer", "Sheriff"], default: "Murderer" },
    { type: "button", label: "Arm Role Token", onClick: function () { act("Token", armToken); }, desc: "asks for that role next round (uses one of your role tokens)" },

    { type: "label", label: "Identity" },
    { type: "text", key: "newName", label: "Name", default: "" },
    { type: "button", label: "Rename Me", onClick: function () { act("Rename", function () { rename(me()); }); } },
    { type: "button", label: "Rename Player", onClick: function () { act("Rename", function () { rename(pick()); }); } },
    { type: "button", label: "Rename Everyone", onClick: function () { act("Rename", function () { parts().forEach(function (x) { rename(x.id); }); }); } },
    { type: "select", key: "color", label: "Color", options: COLORS, default: "Red" },
    { type: "button", label: "Set My Color", onClick: function () { act("Color", function () { part(me()).method("set_color").invoke(COLORS.indexOf(p.color)); }); } },

    { type: "label", label: "Launch + Vacuum (the game's own push event)" },
    { type: "float", key: "launchForce", label: "Launch Force", min: 1, max: 50, default: 15, decimals: 1 },
    { type: "button", label: "Launch Player", onClick: function () { act("Launch", function () { launchId(pick(), true); notify("Launched " + nameOf(pick())); }); } },
    { type: "button", label: "Launch Everyone", onClick: function () { act("Launch", launchAll); } },
    { type: "bool", key: "vacuum", label: "Vacuum Players", default: false, desc: "keeps pushing everyone towards you" },
    { type: "bool", key: "launchLoop", label: "Launch Everyone Every 2 s", default: false },

    { type: "label", label: "Gun Trolls" },
    { type: "button", label: "Bring The Gun To Me", onClick: function () { act("Gun", function () { moveGun(myFeet()); notify("Gun dropped at your feet"); }); }, desc: "takes it from whoever holds it and drops it at your feet" },
    { type: "button", label: "Throw The Gun Away", onClick: function () { act("Gun", function () { var f = myFeet(); moveGun([f[0] + 400, f[1] - 300, f[2] + 400]); notify("Gun is gone"); }); }, desc: "drops it far out of the map" },

    { type: "label", label: "Clone Rigs (copies of your networked avatar, EXPERIMENTAL)" },
    { type: "int", key: "cloneCount", label: "Clones", min: 1, max: 10, default: 4 },
    { type: "select", key: "cloneMode", label: "Formation", options: ["Ring", "Orbit", "Line Behind", "Wall", "Tower", "Swarm", "Mic Bars", "Mic Ring"], default: "Ring", desc: "Mic Bars / Mic Ring: clones bounce to your mic like cava (low notes left, high notes right)" },
    { type: "float", key: "cloneRadius", label: "Clone Spacing (m)", min: 0.5, max: 6, default: 1.5, decimals: 1 },
    { type: "float", key: "micHeight", label: "Mic Bounce Height (m)", min: 0.5, max: 6, default: 2.5, decimals: 1 },
    { type: "float", key: "micGain", label: "Mic Sensitivity", min: 0.2, max: 5, default: 1.5, decimals: 1, desc: "auto-levels too, this just pushes it" },
    { type: "float", key: "micFall", label: "Mic Fall Speed", min: 1, max: 20, default: 6, decimals: 0 },
    { type: "float", key: "cloneSpin", label: "Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "text", key: "cloneNames", label: "Clone Names (comma separated)", default: "" },
    { type: "bool", key: "cloneFollow", label: "Clones Follow Me", default: true },
    { type: "button", label: "Spawn Clones", onClick: function () { act("Clones", cloneSpawn); }, desc: "everyone sees them. other players' games may pick a clone as 'you', so use them in the lobby" },
    { type: "button", label: "Remove Clones", onClick: function () { act("Clones", clonesClear); } },

    { type: "label", label: "Rooms" },
    { type: "text", key: "roomCode", label: "Private Code / Room Name", default: "" },
    { type: "button", label: "Join Private Code", onClick: function () { act("Join", function () { joinCode(false); }); } },
    { type: "button", label: "Join Room By Exact Name", onClick: function () { act("Join", function () { joinCode(true); }); } },
    { type: "button", label: "Back To Quickmatch", onClick: function () { act("Join", function () { inst("MMConnectionManager").method("JoinQuickmatch").invoke(); notify("Joining quickmatch"); }); } },
    { type: "button", label: "Mute Everyone", onClick: function () { act("Mute", function () { player().method("MuteAllPlayers").invoke(); notify("Muted everyone"); }); } },
    { type: "button", label: "Unmute Everyone", onClick: function () { act("Mute", function () { player().method("UnmuteAllPlayers").invoke(); notify("Unmuted everyone"); }); } },
    { type: "bool", key: "killFeed", label: "Kill Feed", default: true, desc: "a notification for every kill and gun shot" },

    { type: "label", label: "Map Vote" },
    { type: "select", key: "voteMap", label: "Map", options: MAP_NAMES, default: MAP_NAMES[0] },
    { type: "button", label: "Rig The Vote", onClick: function () { act("Vote", rigVote); }, desc: "votes for the map and makes every player's vote match. only maps on the current ballot count" },

    { type: "label", label: "Bots" },
    { type: "bool", key: "botsNoShoot", label: "Bots Can't Shoot", default: false },
    { type: "bool", key: "botsFreeze", label: "Freeze Bots", default: false },

    { type: "label", label: "Extras" },
    { type: "bool", key: "chams", label: "Role Chams", default: false, desc: "colors every player's body by role, through walls" },
    { type: "bool", key: "lockScores", label: "Lock My Wins + Kills", default: false, desc: "keeps the Leaderboard numbers on you" },
    { type: "bool", key: "rainbow", label: "Rainbow Color", default: false },
    { type: "bool", key: "noJumpCd", label: "No Jump Cooldown", default: false },
    { type: "bool", key: "grabAny", label: "Grab Anything + Long Reach", default: false, desc: "hands grab on every layer, 3 m reach" },
    { type: "label", label: "Trolls (everyone sees these)" },
    { type: "button", label: "Frame Player (knife in their hand)", onClick: function () { act("Frame", function () { frame(pick()); }); }, desc: "everyone sees the picked player holding a knife" },
    { type: "bool", key: "keepFrame", label: "Keep Framing Player", default: false, desc: "keeps the knife in their hand" },
    { type: "bool", key: "hiddenKnife", label: "Hidden Weapons", default: false, desc: "nobody sees the knife or gun in your hands" },
    { type: "button", label: "Fake Gunshot At Player", onClick: function () { act("Shot", function () { fakeEvent(1, pick()); }); }, desc: "gunshot sound + tracer from you to them, nobody gets hurt" },
    { type: "button", label: "Fake Knife Throw At Player", onClick: function () { act("Throw", function () { fakeEvent(2, pick()); }); } },
    { type: "bool", key: "shotSpam", label: "Gunshot Spam (1 per s)", default: false, desc: "fake shots at random players" },
    { type: "select", key: "allKnife", label: "Everyone's Knife Skin", options: KNIFE_NAMES, default: KNIFE_NAMES[0] },
    { type: "select", key: "allGun", label: "Everyone's Gun Skin", options: GUN_NAMES, default: GUN_NAMES[0] },
    { type: "button", label: "Give Everyone These Skins", onClick: function () { act("Skins", giveSkins); } },
    { type: "button", label: "Give Everyone The Push Perk", onClick: function () { act("Push perk", function () { var n = 0; parts().forEach(function (x) { x.m.method("set_canPush").invoke(true); n++; }); notify("Push perk on for " + n); }); } },
    { type: "bool", key: "rainbowAll", label: "Rainbow Everyone", default: false },
    { type: "text", key: "resultName", label: "Results Screen Name", default: "" },
    { type: "button", label: "Put Name On Results Screen", onClick: function () { act("Results", setResultNames); }, desc: "the murderer / sheriff / hero names on the round results" },
    { type: "button", label: "Swap Map Now", onClick: function () { act("Map", swapMap); }, desc: "uses the Force Next Map pick. everyone's game loads that map" },
    { type: "button", label: "Restart Round (host)", onClick: function () { act("Restart", function () { needHost(); if (!GM().method("BeginLoading").invoke(now())) throw new Error("the game said no"); notify("New round loading"); }); }, desc: "new roles, new map" },

    { type: "label", label: "Auto" },
    { type: "select", key: "alwaysRole", label: "Always Be", options: ["Off", "Murderer", "Sheriff"], default: "Off", desc: "takes the role every round when roles are picked" },
    { type: "bool", key: "autoKill", label: "Auto Kill Everyone", default: false, desc: "kills everyone else a few seconds into every round" },
    { type: "int", key: "autoKillDelay", label: "Auto Kill After (s)", min: 1, max: 120, default: 10 },
    { type: "bool", key: "gunMagnet", label: "Auto Grab The Gun", default: false, desc: "the dropped gun becomes yours the moment it hits the floor" },
    { type: "bool", key: "protect", label: "Protect Player", default: false, desc: "keeps the picked player alive" },
    { type: "bool", key: "winFarm", label: "Win Farm", default: false, desc: "+1 win (saved) every time a round ends" },

    { type: "label", label: "Arcade" },
    { type: "button", label: "Kick Everyone Off The Arcades", onClick: function () { act("Arcade", function () { arcadeSet(-1); }); } },
    { type: "button", label: "Claim Every Arcade Machine", onClick: function () { act("Arcade", function () { arcadeSet(me()); }); } },

    { type: "label", label: "World (only you)" },
    { type: "bool", key: "noDeathScreen", label: "No Death Screen", default: false, desc: "skips the grey death view" },
    { type: "bool", key: "superBounce", label: "Super Bounce Pads", default: false },
    { type: "bool", key: "superHearing", label: "Super Hearing", default: false, desc: "hear footsteps from 5x further" },
    { type: "bool", key: "noSafeZone", label: "No Safe Zone (experimental)", default: false, desc: "the lobby safe zone stops counting on your side" },
    { type: "label", label: "Movement" },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "left stick moves where you look, right stick up / down" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 30, default: 8, decimals: 1 },
    { type: "bool", key: "hover", label: "Hover", default: false },
    { type: "bool", key: "noclip", label: "Noclip", default: false, desc: "use with fly" },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", key: "speedMul", label: "Speed Multiplier", min: 1, max: 5, default: 1.8, decimals: 2 },
    { type: "button", label: "Teleport To Player", onClick: function () { act("Teleport", function () { tpToId(pick()); }); } },
    { type: "button", label: "Teleport To Murderer", onClick: function () { act("Teleport", function () { tpToId(model().method("get_murdererId").invoke()); }); } },
    { type: "button", label: "Teleport To Dropped Gun", onClick: function () { act("Teleport", tpGun); } },
    { type: "button", label: "Save Position", onClick: function () { act("Save", function () { saved = X(cls("MMLocalPlayer").method("get_FeetPosition").invoke()); notify("Saved"); }); } },
    { type: "button", label: "Load Position", onClick: function () { act("Load", function () { if (!saved) throw new Error("save a position first"); tp(saved); }); } },
]);

// ------------------------------------------------------------------------------------------
// basics (uAlive / hook pattern from 0_buddy_engine.js)
// ------------------------------------------------------------------------------------------
var _img = null, _cls = {}, _core = null;
function img() { return _img || (_img = Il2Cpp.domain.assembly("Assembly-CSharp").image); }
function cls(n) { return _cls[n] || (_cls[n] = img().class(n)); }
function core() { return _core || (_core = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image); }
function uAlive(o) { try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); } catch (e) { return false; } }
function objOk(o) { try { return !!o && !o.isNull(); } catch (e) { return false; } }
function inst(n) { var o = cls(n).method("get_Instance").invoke(); return uAlive(o) ? o : null; }
function GM() { var g = inst("MMGameManager"); if (!g) throw new Error("not in the game yet"); return g; }
function RS() { var r = inst("MMRoundSync"); if (!r || !r.method("get_HasModel").invoke()) throw new Error("not connected to a room yet"); return r; }
function model() { return RS().method("get_Model").invoke(); }
function me() { return Number(cls("MMLocalPlayer").method("get_ClientID").invoke()); }
function now() { return Number(GM().method("get_RoomTime").invoke()); }
function cstr(s) { try { return objOk(s) ? String(s.content) : ""; } catch (e) { return ""; } }
function v3(a) { return ui.vec3(a[0], a[1], a[2]); }
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function len(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function norm(a) { var l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function act(what, fn) { try { fn(); } catch (e) { notify(what + " failed: " + (e && e.message || e)); log(what + " failed: " + e); } }
var errs = {};
function fail(k, e) { if (!errs[k]) { errs[k] = 1; log(k + ": " + e); } }
function safe(k, fn) { try { fn(); } catch (e) { fail(k, e); } }

// ------------------------------------------------------------------------------------------
// participants
// ------------------------------------------------------------------------------------------
var GE = "System.Collections.Generic.IEnumerable<System.Collections.Generic.KeyValuePair<System.UInt32,MMParticipantModel>>.GetEnumerator";
var CUR = "System.Collections.Generic.IEnumerator<System.Collections.Generic.KeyValuePair<System.UInt32,MMParticipantModel>>.get_Current";
var PC = { at: 0, list: [] };
function readParts() {
    var out = [], it = RS().method("get_Participants").invoke().method(GE).invoke(), n = 0;
    while (it.method("MoveNext").invoke() && n++ < 64) {
        var kv = it.method(CUR).invoke(), pm = kv.field("value").value;
        if (!objOk(pm)) continue;
        out.push({ id: Number(kv.field("key").value), m: pm, name: cstr(pm.method("get_displayName").invoke()) || "?", alive: !!pm.method("get_alive").invoke() });
    }
    return out;
}
function parts() { var t = Date.now(); if (t - PC.at > 1000) { PC.at = t; PC.list = readParts(); } return PC.list; }
function part(id) { var pm = RS().method("GetParticipant").invoke(id); if (!objOk(pm)) throw new Error("no record for player " + id); return pm; }
function nameOf(id) { for (var i = 0; i < PC.list.length; i++) if (PC.list[i].id === id) return PC.list[i].name; return "player " + id; }
function pick() { var i = PL_NAMES.indexOf(p.target), id = i >= 0 ? PL_IDS[i] : -1; if (id < 0) throw new Error("pick a player first"); return id; }
function refreshLists() {
    var list = parts(), mid = me();
    var names = [], ids = [];
    list.forEach(function (x) { if (x.id !== mid) { names.push(x.name + " #" + x.id); ids.push(x.id); } });
    if (!names.length) { names.push("(nobody yet)"); ids.push(-1); }
    var cur = p.target;
    PL_NAMES.length = 0; PL_IDS.length = 0;
    names.forEach(function (n, i) { PL_NAMES.push(n); PL_IDS.push(ids[i]); });
    if (PL_NAMES.indexOf(cur) < 0) p.target = PL_NAMES[0];
}
function roleOf(id, m) {
    if (id === Number(m.method("get_murdererId").invoke())) return "murderer";
    if (id === Number(m.method("get_sheriffId").invoke())) return "sheriff";
    return "innocent";
}
function headOf(id) {
    var av = GM().method("GetAvatar").invoke(id);
    if (!uAlive(av)) return null;
    var h = av.method("get_head").invoke();
    return uAlive(h) ? X(h.method("get_position").invoke()) : null;
}

// static lists: maps, skins, hats (once the game is up)
var listsDone = false;
function fillStatic() {
    if (listsDone) return;
    var cfg = GM().field("config").value, maps = cfg.field("maps").value, n = maps.method("get_Count").invoke();
    MAP_NAMES.length = 1; MAP_IDX.length = 1;
    for (var i = 0; i < n; i++) {
        var d = maps.method("get_Item").invoke(i);
        if (!objOk(d)) continue;
        MAP_NAMES.push(cstr(d.field("displayName").value) || ("map " + i)); MAP_IDX.push(i);
    }
    var cat = cls("MMStore").method("get_Catalog").invoke();
    if (!objOk(cat)) return;
    var fill = function (arr, list, nameField) {
        arr.length = 0;
        var c = list.method("get_Count").invoke();
        for (var j = 0; j < c; j++) { var it = list.method("get_Item").invoke(j); arr.push(nameField ? (cstr(it.field(nameField).value) || ("#" + j)) : cstr(it)); }
        if (!arr.length) arr.push("(none)");
    };
    fill(KNIFE_NAMES, cat.field("knifeSkins").value, "displayName");
    fill(GUN_NAMES, cat.field("gunSkins").value, "displayName");
    var st = inst("MMStore");
    if (st) fill(HAT_NAMES, st.method("AllHats").invoke(), null);
    p.knife = KNIFE_NAMES[0]; p.gun = GUN_NAMES[0]; p.hat = HAT_NAMES[0]; p.allKnife = KNIFE_NAMES[KNIFE_NAMES.length - 1]; p.allGun = GUN_NAMES[GUN_NAMES.length - 1];
    listsDone = true;
    log("lists: " + (MAP_NAMES.length - 1) + " maps, " + KNIFE_NAMES.length + " knives, " + GUN_NAMES.length + " guns, " + HAT_NAMES.length + " hats");
}

// ------------------------------------------------------------------------------------------
// hooks: only installed while their feature is on, reverted the moment it's off (buddy REPL pattern)
// ------------------------------------------------------------------------------------------
var REPL = [], replAt = 0;
function replace(clsName, mName, argc, make, need) {
    var m = null;
    try { m = argc === undefined ? cls(clsName).method(mName) : cls(clsName).method(mName, argc); } catch (e) { log("missing " + clsName + "." + mName); return; }
    REPL.push({ m: m, name: clsName + "." + mName, make: make, need: need, on: false });
}
function replSync(force) {
    var t = Date.now();
    if (!force && t - replAt < 250) return;
    replAt = t;
    REPL.forEach(function (r) {
        var want = false;
        try { want = !!r.need(); } catch (e) { }
        if (want && !r.on) { try { r.m.implementation = r.make(r.m); r.on = true; log("hook on: " + r.name); } catch (e) { fail("hook " + r.name, e); } }
        else if (!want && r.on) { try { r.m.revert(); } catch (e) { } r.on = false; log("hook off: " + r.name); }
    });
}
function replOff() { REPL.forEach(function (r) { if (r.on) { try { r.m.revert(); } catch (e) { } r.on = false; } }); }
function always(v) { return function () { return function () { return v; }; }; }
function nothing() { return function () { return function () { }; }; }
// god mode
var G = function () { return p.god; };
replace("MMGameManager", "Die", undefined, nothing(), G);
replace("MMGameManager", "KilledByBot", undefined, nothing(), G);
replace("MMGameManager", "OnLocalDied", undefined, nothing(), G);
replace("MMLocalPlayer", "get_GodMode", undefined, always(true), G);
// forced map (host)
replace("MMGameManager", "PickMap", undefined, function () { return function () { return MAP_IDX[MAP_NAMES.indexOf(p.forceMap)]; }; },
    function () { return MAP_NAMES.indexOf(p.forceMap) > 0; });

// ------------------------------------------------------------------------------------------
// host + round
// ------------------------------------------------------------------------------------------
function becomeHost() {
    var ha = inst("MMHostAuthority");
    if (!ha) throw new Error("no host authority yet");
    var hm = ha.method("get_model").invoke();
    hm.method("RequestOwnership", 1).invoke(false);
    hm.method("set_hostClientID").invoke(me());
    notify("You are host");
}
function setHost(id) {
    var ha = inst("MMHostAuthority");
    if (!ha) throw new Error("no host authority yet");
    var hm = ha.method("get_model").invoke();
    p.keepHost = false;
    hm.method("set_hostClientID").invoke(id);
    try { hm.method("SetOwnership", 2).invoke(id, false); } catch (e) { }
    notify(nameOf(id) + " is host now");
}
// exile: no kick exists in this game. while you're host, exiled players are taken out of the round and kept dead
var EXILED = {}, exileAt = 0;
function exile(id) {
    if (id === me()) throw new Error("that's you");
    needHost();
    EXILED[id] = nameOf(id);
    exileStep(true);
    notify("Exiled " + EXILED[id]);
}
function exileStep(force) {
    if (!Object.keys(EXILED).length || !isHost()) return;
    if (!force && Date.now() - exileAt < 500) return;
    exileAt = Date.now();
    var m = model(), st = Number(m.method("get_state").invoke());
    parts().forEach(function (x) {
        if (!EXILED[x.id]) return;
        if (Number(m.method("get_murdererId").invoke()) === x.id || Number(m.method("get_sheriffId").invoke()) === x.id) {
            var pool = parts().filter(function (y) { return !EXILED[y.id] && y.alive && y.id !== x.id; });
            if (pool.length) setRole(pool[Math.floor(Math.random() * pool.length)].id, Number(m.method("get_murdererId").invoke()) === x.id ? 3 : 2);
        }
        if ((st === 3 || st === 4) && x.alive) safe("exile kill", function () { killId(x.id); });
    });
}
function isHost() { try { return !!GM().method("get_IsHost").invoke(); } catch (e) { return false; } }
function needHost() { if (!isHost()) throw new Error("you need to be host (press Become Host)"); }
function skipPhase() { model().method("set_phaseEndTime").invoke(now()); notify("Phase skipped"); }
function addTime(s) { var m = model(); m.method("set_phaseEndTime").invoke(Number(m.method("get_phaseEndTime").invoke()) + s); notify("+" + s + " s"); }
function endRound(winner) {
    var m = model(), t = now(), mid = Number(m.method("get_murdererId").invoke());
    var reason = winner === 1 ? 1 : 3, hero = winner === 1 ? me() : -1;
    if (isHost()) {
        GM().method("EndRound").invoke(m, t, winner, reason, hero);
    } else {
        // not host: write the result straight into the shared round model, the host's clients show it
        m.method("set_winner").invoke(winner); m.method("set_endReason").invoke(reason); m.method("set_heroId").invoke(hero);
        if (hero >= 0) m.method("set_heroName").invoke(Il2Cpp.string(nameOf(hero) === "player " + hero ? "" : nameOf(hero)));
        m.method("set_murdererName").invoke(Il2Cpp.string(nameOf(mid)));
        m.method("set_resultRoundId").invoke(m.method("get_roundId").invoke()); m.method("set_resultMapIndex").invoke(m.method("get_mapIndex").invoke());
        m.method("set_phaseStartTime").invoke(t); m.method("set_phaseEndTime").invoke(t + 8);
        m.method("set_state").invoke(5);
    }
    notify(winner === 1 ? "Innocents win" : "Murderer wins");
}
function startBots() {
    needHost();
    if (!GM().method("BeginBotsRound").invoke(now(), p.botsLevel)) throw new Error("the game said no (a round is running?)");
    notify("Bots round started");
}
var timerFreeze = null, shortOrig = null;
function timerStep() {
    var m = model();
    if (p.freezeTimer) {
        var t = now(), end = Number(m.method("get_phaseEndTime").invoke());
        if (!timerFreeze || timerFreeze.round !== Number(m.method("get_roundId").invoke()) || timerFreeze.state !== Number(m.method("get_state").invoke()))
            timerFreeze = { left: Math.max(5, end - t), round: Number(m.method("get_roundId").invoke()), state: Number(m.method("get_state").invoke()) };
        if (end - t < timerFreeze.left - 1) m.method("set_phaseEndTime").invoke(t + timerFreeze.left);
    } else timerFreeze = null;
    var cfg = GM().field("config").value;
    var F = ["intermissionDuration", "revealDuration", "roundDuration", "roundOverDuration"], V = [5, 2, 60, 4];
    if (p.shortRounds && !shortOrig) { shortOrig = F.map(function (f) { return Number(cfg.field(f).value); }); F.forEach(function (f, i) { cfg.field(f).value = V[i]; }); }
    else if (!p.shortRounds && shortOrig) { F.forEach(function (f, i) { cfg.field(f).value = shortOrig[i]; }); shortOrig = null; }
}
var hostAt = 0;
function hostStep() { if (!p.keepHost) return; var t = Date.now(); if (t - hostAt < 2000) return; hostAt = t; if (!isHost()) safe("keep host", becomeHost); }

// ------------------------------------------------------------------------------------------
// roles
// ------------------------------------------------------------------------------------------
function setRole(who, role) {
    var id = who === "me" ? me() : who, m = model();
    var mid = Number(m.method("get_murdererId").invoke()), sid = Number(m.method("get_sheriffId").invoke());
    if (role === 3) {
        if (sid === id) m.method("set_sheriffId").invoke(mid);
        m.method("set_murdererId").invoke(id);
        m.method("set_murdererName").invoke(Il2Cpp.string(nameOf(id)));
    } else if (role === 2) {
        if (mid === id) m.method("set_murdererId").invoke(sid);
        m.method("set_sheriffId").invoke(id);
        m.method("set_sheriffName").invoke(Il2Cpp.string(nameOf(id)));
        m.method("set_gunHolderId").invoke(id); m.method("set_gunDropped").invoke(false);
    } else {
        var others = parts().filter(function (x) { return x.id !== id && x.alive; });
        if (mid === id) m.method("set_murdererId").invoke(others.length ? others[0].id : -1);
        if (sid === id) m.method("set_sheriffId").invoke(others.length > 1 ? others[1].id : -1);
    }
    notify((who === "me" ? "You are " : nameOf(id) + " is ") + ROLES[role]);
}
function giveGun() { var m = model(); m.method("set_gunHolderId").invoke(me()); m.method("set_gunDropped").invoke(false); notify("Gun is yours"); }

// ------------------------------------------------------------------------------------------
// kills: the game's own kill event (what every client reads) + the shared alive flag the host counts
// ------------------------------------------------------------------------------------------
function killId(id) {
    id = Number(id);
    if (id < 0) throw new Error("nobody has that role right now");
    var gm = GM(), m = model(), mid = me();
    var pos = headOf(id) || [0, 0, 0], from = headOf(mid) || pos;
    var dir = norm(sub(pos, from)), w = Number(m.method("get_murdererId").invoke()) === mid ? W_KNIFE : W_GUN;
    // victims drop a kill event unless it comes from the murderer (knife) or the gun holder (gun): "[MM] Ignored a
    // {0} kill from client {1} (murderer {2}, gun {3})". so if we're neither, we hold the gun for a moment
    if (w === W_GUN && Number(m.method("get_gunHolderId").invoke()) !== mid) borrowGun(m, mid);
    var ev = inst("MMEventsSync");
    if (ev) safe("kill event", function () { ev.method("Send").invoke(EV_KILL, id, v3(pos), v3(dir), gm.method("get_RoundId").invoke(), w); });
    var pm = RS().method("GetParticipant").invoke(id);
    if (objOk(pm)) {
        pm.method("set_killedBy").invoke(mid); pm.method("set_killedWith").invoke(w);
        pm.method("set_deathPosition").invoke(v3(pos)); pm.method("set_alive").invoke(false);
    }
    safe("my kills", function () { var mp = part(mid); mp.method("set_kills").invoke(Number(mp.method("get_kills").invoke()) + 1); });
    PC.at = 0;
}
var gunLoan = null;
function borrowGun(m, mid) {
    if (!gunLoan) gunLoan = { holder: Number(m.method("get_gunHolderId").invoke()), dropped: !!m.method("get_gunDropped").invoke() };
    m.method("set_gunHolderId").invoke(mid);
    gunLoan.until = Date.now() + 1500;
}
function gunLoanStep() {
    if (!gunLoan || Date.now() < gunLoan.until) return;
    var g = gunLoan; gunLoan = null;
    safe("gun loan", function () { var m = model(); if (Number(m.method("get_gunHolderId").invoke()) === me()) { m.method("set_gunHolderId").invoke(g.holder); m.method("set_gunDropped").invoke(g.dropped); } });
}
function killAll() {
    var n = 0, mid = me();
    parts().forEach(function (x) { if (x.id !== mid && x.alive) { try { killId(x.id); n++; } catch (e) { fail("kill " + x.id, e); } } });
    try { n += killBots(true); } catch (e) { }
    notify("Killed " + n);
}
function killBots(quiet) {
    var bm = inst("MMBotsMode"), n = 0;
    if (!bm) { if (!quiet) notify("No bots here"); return 0; }
    var bots = bm.method("get_Bots").invoke(), c = bots.method("get_Count").invoke();
    for (var i = 0; i < c; i++) {
        var b = bots.method("get_Item").invoke(i);
        if (!uAlive(b) || !b.method("get_Alive").invoke()) continue;
        var bp = X(b.method("get_transform").invoke().method("get_position").invoke());
        bm.method("Kill").invoke(b.method("get_Id").invoke(), v3([bp[0], bp[1] + 1.2, bp[2]]), v3([0, 0, 1])); n++;
    }
    if (!quiet) notify("Killed " + n + " bot(s)");
    return n;
}
var auraAt = 0, gunPrev = false;
function playing() { try { return Number(GM().method("get_State").invoke()) === 4; } catch (e) { return false; } }
function killStep() {
    if (!(p.killAura || p.killGun)) return;
    if (!playing() && !(p.killGun && p.gunMode !== "Kill")) return;
    var mid = me(), myHead = headOf(mid);
    if (!myHead) return;
    if (p.killAura && playing() && Date.now() - auraAt > 300) {
        auraAt = Date.now();
        parts().forEach(function (x) { if (x.id === mid || !x.alive) return; var h = headOf(x.id); if (h && len(sub(h, myHead)) < p.auraRange) safe("aura", function () { killId(x.id); notify("Aura killed " + x.name); }); });
    }
    if (p.killGun) {
        var fire = ui.input.grip(1) && ui.input.trigger(1) > 0.6;
        if (fire && !gunPrev) {
            var rt = ui.rig.right();
            if (rt) {
                var o = X(rt.method("get_position").invoke()), f = norm(X(rt.method("get_forward").invoke())), best = null, bestA = 0.97;
                parts().forEach(function (x) {
                    if (x.id === mid || !x.alive) return;
                    var h = headOf(x.id); if (!h) return;
                    var d = norm(sub([h[0], h[1] - 0.4, h[2]], o)), dot = d[0] * f[0] + d[1] * f[1] + d[2] * f[2];
                    if (dot > bestA) { bestA = dot; best = x; }
                });
                if (best) safe("gun", function () {
                    if (p.gunMode === "Exile (host)") exile(best.id);
                    else if (p.gunMode === "Make Murderer") setRole(best.id, 3);
                    else if (p.gunMode === "Give Host") setHost(best.id);
                    else { killId(best.id); notify("Shot " + best.name); }
                });
            }
        }
        gunPrev = fire;
    }
}

// ------------------------------------------------------------------------------------------
// survival
// ------------------------------------------------------------------------------------------
var godAt = 0;
function godStep() {
    if (!p.god || Date.now() - godAt < 500) return;
    godAt = Date.now();
    var pm = RS().method("GetParticipant").invoke(me());
    if (objOk(pm) && !pm.method("get_alive").invoke() && Number(pm.method("get_roundId").invoke()) === Number(GM().method("get_RoundId").invoke())) pm.method("set_alive").invoke(true);
}
function revive(id) { var pm = part(id); pm.method("set_alive").invoke(true); pm.method("set_killedBy").invoke(-1); PC.at = 0; }

// ------------------------------------------------------------------------------------------
// weapons: MMGameConfig / MMStoreCatalog numbers, originals put back when off
// ------------------------------------------------------------------------------------------
var TUNE = [
    { key: "noGunCd", obj: "cfg", f: { gunCooldown: 0.05 } },
    { key: "gunRange", obj: "cfg", f: { gunRange: 500, gunAimAssist: 25 } },
    { key: "knifeHoming", obj: "cfg", f: { knifeHoming: 40, knifeHomingMaxTurn: 2000, knifeHomingCone: 90, knifeReturnTime: 0.05, knifeAimAssistAngle: 45, knifeAimAssistRange: 60 } },
    { key: "bigHits", obj: "cfg", f: { knifeHitRadius: 1.5 } },
    { key: "superPush", obj: "cat", f: { pushSpeed: 30, pushLift: 12, pushHandSpeed: 0.3, pushCooldown: 0.1 } },
];
function tuneStep() {
    var cfg = GM().field("config").value, cat = cls("MMStore").method("get_Catalog").invoke();
    TUNE.forEach(function (t) {
        var o = t.obj === "cfg" ? cfg : cat;
        if (!objOk(o)) return;
        if (p[t.key] && !t.orig) { t.orig = {}; for (var k in t.f) { t.orig[k] = Number(o.field(k).value); o.field(k).value = t.f[k]; } }
        else if (!p[t.key] && t.orig) { for (var k2 in t.orig) o.field(k2).value = t.orig[k2]; t.orig = null; }
    });
}
function tuneOff() { try { p.noGunCd = p.gunRange = p.knifeHoming = p.bigHits = p.superPush = false; tuneStep(); } catch (e) { } }

// ------------------------------------------------------------------------------------------
// leaderboard
// ------------------------------------------------------------------------------------------
function setStats(id, mine) {
    var pm = part(id);
    pm.method("set_wins").invoke(p.wins); pm.method("set_kills").invoke(p.kills);
    if (mine) {
        var PP = core().class("UnityEngine.PlayerPrefs");
        PP.method("SetInt").invoke(cls("MMGameManager").field("WinsKey").value, p.wins);
        PP.method("Save").invoke();
    }
    notify((mine ? "Your" : nameOf(id) + "'s") + " wins " + p.wins + ", kills " + p.kills);
}
function setArcade() {
    var A = cls("MMArcadeScores"), pm = part(me());
    GAMES.forEach(function (g, i) {
        var v = g === "Climb" ? 1000 : p.arcade;
        safe("arcade " + g, function () { A.method("Submit").invoke(i, v); });
        safe("arcade board " + g, function () { pm.method(BEST_SET[i]).invoke(v); });
    });
    safe("arcade publish", function () { A.method("Publish").invoke(); });
    notify("Arcade high scores set");
}

// ------------------------------------------------------------------------------------------
// unlock / equip
// ------------------------------------------------------------------------------------------
function equip(name, arg) {
    var st = inst("MMStore");
    if (!st) throw new Error("store not ready");
    if (typeof arg === "number" && arg < 0) throw new Error("pick one first");
    var ok = st.method(name).invoke(arg);
    notify(ok ? "Equipped" : "The game refused (not owned?)");
}
function armToken() {
    var st = inst("MMStore");
    if (!st) throw new Error("store not ready");
    var ok = st.method("ArmToken").invoke(p.tokenRole === "Murderer" ? 3 : 2);
    notify(ok ? p.tokenRole + " token armed for next round" : "The game refused (no role tokens?)");
}

// ------------------------------------------------------------------------------------------
// identity
// ------------------------------------------------------------------------------------------
function rename(id) {
    var n = String(p.newName || "").trim();
    if (!n) throw new Error("type a name first");
    part(id).method("set_displayName").invoke(Il2Cpp.string(n));
    PC.at = 0;
    notify("Renamed " + (id === me() ? "you" : nameOf(id)) + " to " + n);
}

// ------------------------------------------------------------------------------------------
// movement (buddy fly / hover / speed on the same PlayerMultiplayer + VRRigidBodyLocomotion)
// ------------------------------------------------------------------------------------------
var saved = null, flyState = null, speedOrig = null, clipOrig = null;
function player() { var pl = cls("MMLocalPlayer").method("get_Player").invoke(); return uAlive(pl) ? pl : null; }
function dz(v) { return Math.abs(v) < 0.12 ? 0 : v; }
function moveStep() {
    var pl = player();
    if (!pl) return;
    var rb = pl.field("playerRigidBody").value, loco = pl.field("movementController").value, hasLoco = uAlive(loco);
    if (!uAlive(rb)) return;
    var want = p.fly || p.hover;
    if (want && !flyState) {
        flyState = { grav: !!rb.method("get_useGravity").invoke(), pid: hasLoco ? !!loco.field("PIDDisabled").value : false };
        rb.method("set_useGravity").invoke(false);
        if (hasLoco) loco.field("PIDDisabled").value = true;
    } else if (!want && flyState) {
        rb.method("set_useGravity").invoke(flyState.grav);
        rb.method("set_linearVelocity").invoke(v3([0, 0, 0]));
        if (hasLoco) loco.field("PIDDisabled").value = flyState.pid;
        flyState = null;
    }
    if (p.fly) {
        var head = ui.rig.head();
        if (head) {
            var f = X(head.method("get_forward").invoke()), r = X(head.method("get_right").invoke());
            var l = ui.input.stick(0), rs = ui.input.stick(1), lx = dz(l[0]), ly = dz(l[1]), up = dz(rs[1]), s = p.flySpeed;
            rb.method("set_linearVelocity").invoke(v3([(f[0] * ly + r[0] * lx) * s, (f[1] * ly + r[1] * lx + up) * s, (f[2] * ly + r[2] * lx) * s]));
        }
    } else if (p.hover) rb.method("set_linearVelocity").invoke(v3([0, 0, 0]));
    if (hasLoco) {
        if (p.speed) { if (speedOrig === null) speedOrig = Number(loco.field("moveSpeed").value); loco.field("moveSpeed").value = speedOrig * p.speedMul; }
        else if (speedOrig !== null) { loco.field("moveSpeed").value = speedOrig; speedOrig = null; }
        var col = loco.field("playerCollider").value;
        if (uAlive(col)) {
            if (p.noclip && clipOrig === null) { clipOrig = !!col.method("get_enabled").invoke(); col.method("set_enabled").invoke(false); }
            else if (!p.noclip && clipOrig !== null) { col.method("set_enabled").invoke(clipOrig); clipOrig = null; }
        }
    }
}
function moveOff() { p.fly = p.hover = p.speed = p.noclip = false; try { moveStep(); } catch (e) { } }
function tp(pos) { cls("MMLocalPlayer").method("Teleport").invoke(v3(pos)); }
function tpToId(id) { var h = headOf(Number(id)); if (!h) throw new Error("can't see that player"); tp([h[0] + 0.8, h[1] - 1.5, h[2]]); notify("Teleported to " + nameOf(Number(id))); }
function tpGun() { var m = model(); if (!m.method("get_gunDropped").invoke()) throw new Error("the gun isn't on the floor"); tp(X(m.method("get_gunDropPosition").invoke())); notify("Teleported to the gun"); }

// ------------------------------------------------------------------------------------------
// ESP: LineRenderer boxes / tracers + TextMeshPro tags, drawn through walls
// (buddy pins every object + the position arrays, see 0_buddy_engine.js pin())
// ------------------------------------------------------------------------------------------
var gfx = null, pins = [];
function pin(o) { pins.push(new Il2Cpp.Object(o.handle).ref(true)); return o; }
function methodWith(c, name, count, firstType) {
    var ms = c.methods;
    for (var i = 0; i < ms.length; i++) { var m = ms[i]; if (m.name !== name || m.parameterCount !== count) continue; if (firstType && (!m.parameters[0] || m.parameters[0].type.name !== firstType)) continue; return m; }
    return null;
}
function colorMat(c) {
    var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader");
    var names = ["Universal Render Pipeline/Unlit", "Sprites/Default", "Hidden/Internal-Colored"];
    var setF = methodWith(Mat, "SetFloat", 2, "System.String"), setI = methodWith(Mat, "SetInt", 2, "System.String"), setC = methodWith(Mat, "SetColor", 2, "System.String");
    var flag = function (m, n, v) { try { setF.bind(m).invoke(Il2Cpp.string(n), v); } catch (e) { } try { setI.bind(m).invoke(Il2Cpp.string(n), v); } catch (e) { } };
    for (var i = 0; i < names.length; i++) {
        try {
            var sh = Sh.method("Find").invoke(Il2Cpp.string(names[i]));
            if (!objOk(sh)) continue;
            var m = Mat.alloc();
            methodWith(Mat, ".ctor", 1, "UnityEngine.Shader").bind(m).invoke(sh);
            if (i === 0) { flag(m, "_Surface", 1); flag(m, "_Blend", 0); try { methodWith(Mat, "EnableKeyword", 1, "System.String").bind(m).invoke(Il2Cpp.string("_SURFACE_TYPE_TRANSPARENT")); } catch (e) { } }
            flag(m, "_SrcBlend", 5); flag(m, "_DstBlend", 10); flag(m, "_ZWrite", 0); flag(m, "_ZTest", 8); flag(m, "_Cull", 0);
            var col = [c[0], c[1], c[2], 0.9];
            try { m.method("set_color").invoke(col); } catch (e) { }
            try { setC.bind(m).invoke(Il2Cpp.string("_BaseColor"), col); } catch (e) { }
            try { m.method("set_renderQueue").invoke(4000); } catch (e) { }
            try { m.method("set_hideFlags").invoke(61); } catch (e) { }
            return pin(m);
        } catch (e) { }
    }
    return null;
}
function gfxInit() {
    if (gfx !== null) return gfx;
    gfx = false;
    try {
        var g = { GO: core().class("UnityEngine.GameObject"), V3: core().class("UnityEngine.Vector3"), LR: core().class("UnityEngine.LineRenderer"), mats: {} };
        try { g.TMP = Il2Cpp.domain.assembly("Unity.TextMeshPro").image.class("TMPro.TextMeshPro"); } catch (e) { g.TMP = null; }
        for (var k in PAL) g.mats[k] = colorMat(PAL[k]);
        if (!g.mats.murderer) throw new Error("no usable shader");
        gfx = g;
        log("esp ready");
    } catch (e) { gfx = false; log("esp unavailable: " + e); notify("ESP unavailable: " + e); }
    return gfx;
}
function newGO(name) { var go = pin(gfx.GO.alloc()); methodWith(gfx.GO, ".ctor", 1, "System.String").bind(go).invoke(Il2Cpp.string(name)); return go; }
function addComp(go, c) { return go.method("AddComponent", 1).invoke(c.type.object); }
function mkLine(n) {
    var go = newGO("mm_esp"), lr = addComp(go, gfx.LR);
    lr.method("set_useWorldSpace").invoke(true); lr.method("set_positionCount").invoke(n);
    lr.method("set_startWidth").invoke(0.012); lr.method("set_endWidth").invoke(0.012);
    return { go: go, lr: lr, arr: pin(Il2Cpp.array(gfx.V3, n)), n: n, on: true, mat: null, setPos: lr.method("SetPositions") };
}
function setPts(l, pts) {
    var base = l.arr.handle.add(0x20);
    for (var i = 0; i < pts.length && i < l.n; i++) { var q = base.add(i * 12); q.writeFloat(pts[i][0]); q.add(4).writeFloat(pts[i][1]); q.add(8).writeFloat(pts[i][2]); }
    l.setPos.invoke(l.arr);
}
var tagFont = null;
function mkTag() {
    var go = newGO("mm_tag"), t = addComp(go, gfx.TMP);
    if (!tagFont) { try { var arr = core().class("UnityEngine.Object").method("FindObjectsOfType", 1).invoke(Il2Cpp.domain.assembly("Unity.TextMeshPro").image.class("TMPro.TMP_Text").type.object); for (var i = 0; i < arr.length && !tagFont; i++) { var f = arr.get(i).method("get_font").invoke(); if (objOk(f)) tagFont = pin(f); } } catch (e) { } }
    if (tagFont) t.method("set_font").invoke(tagFont);
    t.method("set_alignment").invoke(514);
    try { t.method("set_richText").invoke(true); } catch (e) { }
    try { var fm = t.method("get_fontMaterial").invoke(); ["unity_GUIZTestMode", "_ZTestMode"].forEach(function (n) { try { methodWith(fm.class, "SetInt", 2, "System.String").bind(fm).invoke(Il2Cpp.string(n), 8); } catch (e) { } }); fm.method("set_renderQueue").invoke(4000); } catch (e) { }
    return { go: go, tmp: t, txt: "", on: true };
}
function Pool(make) { return { make: make, items: {}, used: {} }; }
function setOn(o, on) { if (o.on !== on) { o.go.method("SetActive").invoke(on); o.on = on; } }
function poolGet(pool, key) {
    pool.used[key] = 1;
    var o = pool.items[key];
    if (!o || !uAlive(o.go)) o = pool.items[key] = pool.make();
    setOn(o, true);
    return o;
}
function poolEnd(pool) { for (var k in pool.items) { if (pool.used[k]) continue; var o = pool.items[k]; if (!uAlive(o.go)) { delete pool.items[k]; continue; } setOn(o, false); } pool.used = {}; }
function poolClear(pool) { for (var k in pool.items) { try { if (uAlive(pool.items[k].go)) core().class("UnityEngine.Object").method("Destroy", 1).invoke(pool.items[k].go); } catch (e) { } } pool.items = {}; pool.used = {}; }
var pools = { box: Pool(function () { return mkLine(5); }), line: Pool(function () { return mkLine(2); }), tag: Pool(function () { return mkTag(); }) };
function lineMat(l, kind) { if (l.mat !== kind) { l.lr.method("set_sharedMaterial").invoke(gfx.mats[kind]); l.mat = kind; } }
function boxPts(head, eye) {
    var d = norm([eye[0] - head[0], 0.0001, eye[2] - head[2]]), r = [d[2] * 0.28, 0, -d[0] * 0.28];
    var top = head[1] + 0.2, bot = head[1] - 1.6;
    return [[head[0] - r[0], top, head[2] - r[2]], [head[0] + r[0], top, head[2] + r[2]], [head[0] + r[0], bot, head[2] + r[2]], [head[0] - r[0], bot, head[2] - r[2]], [head[0] - r[0], top, head[2] - r[2]]];
}
function draw(key, kind, head, eye, hand, label) {
    if (p.espBox) { var b = poolGet(pools.box, key); lineMat(b, kind); setPts(b, boxPts(head, eye)); }
    if (p.espTracers && hand) { var l = poolGet(pools.line, key); lineMat(l, kind); setPts(l, [hand, [head[0], head[1] - 0.4, head[2]]]); }
    if (p.espTags && gfx.TMP && label) {
        var t = poolGet(pools.tag, key), tt = t.go.method("get_transform").invoke(), at = [head[0], head[1] + 0.45, head[2]], d = len(sub(at, eye));
        tt.method("set_position").invoke(v3(at));
        tt.method("set_rotation").invoke(core().class("UnityEngine.Quaternion").method("LookRotation", 1).invoke(v3(sub(at, eye))));
        var c = PAL[kind], hex = "#" + c.map(function (x) { return ("0" + Math.round(x * 255).toString(16)).slice(-2); }).join("");
        var txt = "<color=" + hex + ">" + label + "</color>\n" + d.toFixed(0) + "m";
        if (t.txt !== txt) { t.tmp.method("set_text").invoke(Il2Cpp.string(txt)); t.txt = txt; }
        t.tmp.method("set_fontSize").invoke(Math.max(0.8, Math.min(5, d * 0.06)));
    }
}
function espStep() {
    var want = (p.espBox || p.espTracers || p.espTags) || p.espGun || p.espBots;
    if (want && gfxInit()) {
        var h = ui.rig.head(), rh = ui.rig.right();
        if (h) {
            var eye = X(h.method("get_position").invoke()), hand = rh ? X(rh.method("get_position").invoke()) : null;
            var m = model(), mid = me();
            if (p.espBox || p.espTracers || p.espTags) parts().forEach(function (x) {
                if (x.id === mid || (!x.alive && !p.espDead)) return;
                var hp = headOf(x.id); if (!hp) return;
                var kind = x.alive ? roleOf(x.id, m) : "dead";
                draw("p" + x.id, kind, hp, eye, hand, x.name + (kind === "innocent" ? "" : " [" + kind.toUpperCase() + "]"));
            });
            if (p.espGun && m.method("get_gunDropped").invoke()) {
                var gp = X(m.method("get_gunDropPosition").invoke());
                draw("gun", "gun", [gp[0], gp[1] + 1.6, gp[2]], eye, hand, "GUN");
            }
            if (p.espBots) { var bm = inst("MMBotsMode"); if (bm) { var bots = bm.method("get_Bots").invoke(), c = bots.method("get_Count").invoke(); for (var i = 0; i < c; i++) { var b = bots.method("get_Item").invoke(i); if (!uAlive(b) || !b.method("get_Alive").invoke()) continue; var bp = X(b.method("get_transform").invoke().method("get_position").invoke()); draw("b" + i, b.method("get_Armed").invoke() ? "sheriff" : "bot", [bp[0], bp[1] + 1.7, bp[2]], eye, hand, "BOT " + cstr(b.method("get_ColourName").invoke())); } } }
        }
    }
    poolEnd(pools.box); poolEnd(pools.line); poolEnd(pools.tag);
}

// ------------------------------------------------------------------------------------------
// v1.1: buddy-style extras
// ------------------------------------------------------------------------------------------
var EV_PUSH = 4;
function nrsCls(n) { return Il2Cpp.domain.assembly("Normal.Realtime.Shared").image.class(n); }
function nrCls(n) { return Il2Cpp.domain.assembly("Normal.Realtime").image.class(n); }
function myFeet() { return X(cls("MMLocalPlayer").method("get_FeetPosition").invoke()); }
function every(k, ms) { var t = Date.now(); if (t - (every[k] || 0) < ms) return false; every[k] = t; return true; }

// launch / vacuum: MMEventsSync.Send(Push, target, point, vector) is what a real shove sends, the victim's own MMPush
// applies it. vector is the push direction * strength (same as a real hand shove's velocity)
function launchId(id, up, toward) {
    var mid = me(), h = headOf(id), myH = headOf(mid);
    if (!h || !myH) throw new Error("can't see that player");
    var d = toward ? norm(sub(myH, h)) : norm(sub(h, myH)), f = p.launchForce;
    var vec = [d[0] * f, (up ? 0.8 : 0.15) * f, d[2] * f];
    inst("MMEventsSync").method("Send").invoke(EV_PUSH, id, v3(h), v3(vec), GM().method("get_RoundId").invoke(), 0);
}
function launchAll() { var n = 0, mid = me(); parts().forEach(function (x) { if (x.id !== mid) { try { launchId(x.id, true); n++; } catch (e) { } } }); notify("Launched " + n); }
function launchStep() {
    if (p.launchLoop && every("launchLoop", 2000)) safe("launch loop", function () { var mid = me(); parts().forEach(function (x) { if (x.id !== mid) try { launchId(x.id, true); } catch (e) { } }); });
    if (p.vacuum && every("vacuum", 400)) safe("vacuum", function () {
        var mid = me(), myH = headOf(mid);
        parts().forEach(function (x) { if (x.id === mid) return; var h = headOf(x.id); if (h && myH && len(sub(h, myH)) > 2) try { launchId(x.id, false, true); } catch (e) { } });
    });
}

// gun trolls: the dropped gun is just three fields on the shared round model
function moveGun(pos) {
    var m = model();
    m.method("set_gunHolderId").invoke(-1);
    m.method("set_gunDropPosition").invoke(v3(pos));
    m.method("set_gunDropTime").invoke(now());
    m.method("set_gunDropped").invoke(true);
}

// rooms
function joinCode(raw) {
    var code = String(p.roomCode || "").trim();
    if (!code) throw new Error("type a code first");
    var CM = cls("MMConnectionManager"), name = raw ? code : cstr(CM.method("PrivateRoomName").invoke(GM().field("config").value, Il2Cpp.string(code)));
    CM.method("SwitchRoom").invoke(Il2Cpp.string(name));
    notify("Joining " + name);
}
function roomName() { try { return cstr(inst("MMConnectionManager").field("_roomName").value); } catch (e) { return "?"; } }

// kill feed: passive hook on MMGameManager.OnEvent(MMEventModel). fields read straight from the model
var feedHook = null, feedQ = [];
function feedSync() {
    if (p.killFeed && !feedHook) {
        try {
            feedHook = Interceptor.attach(cls("MMGameManager").method("OnEvent").virtualAddress, { onEnter: function (args) {
                try {
                    var e = args[1]; if (e.isNull()) return;
                    var t = e.add(0xd4).readS32();
                    if (t === EV_KILL || t === 1) feedQ.push({ t: t, src: e.add(0xd8).readS32(), dst: e.add(0xdc).readS32(), w: e.add(0x104).readS32() });
                } catch (er) { }
            } });
        } catch (e) { fail("kill feed hook", e); p.killFeed = false; }
    } else if (!p.killFeed && feedHook) { try { feedHook.detach(); } catch (e) { } feedHook = null; }
    while (feedQ.length) {
        var k = feedQ.shift(), mid = me(), a = k.src === mid ? "You" : nameOf(k.src), b = k.dst === mid ? "you" : nameOf(k.dst);
        if (k.t === EV_KILL) notify(a + (k.w === W_GUN ? " shot " : " knifed ") + b);
        else notify(a + " fired the gun");
    }
}

// rig the vote: our own VoteForMap, then every (unowned) participant gets the same vote + vote round
function rigVote() {
    var i = MAP_NAMES.indexOf(p.voteMap), idx = i > 0 ? MAP_IDX[i] : -1;
    if (idx < 0) throw new Error("pick a map");
    var gm = GM();
    if (!gm.method("get_VotingOpen").invoke()) throw new Error("voting isn't open right now");
    if (!gm.method("OnBallot").invoke(idx)) throw new Error(p.voteMap + " isn't on this ballot");
    gm.method("VoteForMap").invoke(idx);
    var mine = part(me()), v = mine.method("get_vote").invoke(), vr = mine.method("get_voteRound").invoke(), n = 0;
    parts().forEach(function (x) { try { x.m.method("set_vote").invoke(v); x.m.method("set_voteRound").invoke(vr); n++; } catch (e) { } });
    notify("Rigged " + n + " votes for " + p.voteMap);
}

// bots
replace("MMBot", "Fire", undefined, nothing(), function () { return p.botsNoShoot; });
replace("MMBot", "Update", undefined, nothing(), function () { return p.botsFreeze; });

// extras
function extrasStep() {
    if (p.lockScores && every("lock", 2000)) safe("lock scores", function () { var pm = part(me()); if (pm.method("get_wins").invoke() !== p.wins || pm.method("get_kills").invoke() !== p.kills) { pm.method("set_wins").invoke(p.wins); pm.method("set_kills").invoke(p.kills); } });
    if (p.rainbow && every("rainbow", 350)) safe("rainbow", function () { var pm = part(me()); pm.method("set_color").invoke((Number(pm.method("get_color").invoke()) + 1) % 10); });
}
var jumpOrig = null, handOrig = null;
function playerTuneStep() {
    var pl = player(); if (!pl) return;
    var loco = pl.field("movementController").value;
    if (uAlive(loco)) {
        if (p.noJumpCd) { if (jumpOrig === null) jumpOrig = Number(loco.field("jumpCooldown").value); loco.field("jumpCooldown").value = 0; loco.field("nextJumpAt").value = 0; }
        else if (jumpOrig !== null) { loco.field("jumpCooldown").value = jumpOrig; jumpOrig = null; }
    }
    var hands = [pl.field("leftHand").value, pl.field("rightHand").value].filter(uAlive);
    var mask = function (h, f) { return h.handle.add(h.class.field(f).offset); };
    if (p.grabAny && !handOrig) {
        handOrig = hands.map(function (h) { var o = { h: h, d: Number(h.field("maxGrabDistance").value) }; ["grabableMask", "ragdollMask"].forEach(function (f) { o[f] = mask(h, f).readS32(); mask(h, f).writeS32(-1); }); h.field("maxGrabDistance").value = 3; return o; });
    } else if (!p.grabAny && handOrig) {
        handOrig.forEach(function (o) { if (!uAlive(o.h)) return; ["grabableMask", "ragdollMask"].forEach(function (f) { mask(o.h, f).writeS32(o[f]); }); o.h.field("maxGrabDistance").value = o.d; });
        handOrig = null;
    }
}
function playerTuneOff() { p.noJumpCd = p.grabAny = false; try { playerTuneStep(); } catch (e) { } }

// role chams: every renderer under a player's avatar gets the role color (buddy setChams), originals put back
var chamSet = {};
function chamsStep() {
    if (!every("chams", 500) && p.chams) return;
    var seen = {};
    if (p.chams && gfxInit()) {
        var m = model(), mid = me(), Rend = core().class("UnityEngine.Renderer"), Mat = core().class("UnityEngine.Material");
        parts().forEach(function (x) {
            if (x.id === mid) return;
            var av = GM().method("GetAvatar").invoke(x.id); if (!uAlive(av)) return;
            var kind = x.alive ? roleOf(x.id, m) : "dead", key = String(x.id);
            seen[key] = 1;
            var c = chamSet[key];
            if (c && (c.kind !== kind || !uAlive(c.av) || !c.av.handle.equals(av.handle))) { chamRestore(c); c = null; delete chamSet[key]; }
            if (c) return;
            c = chamSet[key] = { av: av, kind: kind, list: [] };
            var arr = av.method("GetComponentsInChildren", 2).invoke(Rend.type.object, true);
            for (var i = 0; arr && !arr.isNull() && i < arr.length; i++) {
                var r = arr.get(i); if (!uAlive(r)) continue;
                var orig = r.method("get_sharedMaterials").invoke(); if (!objOk(orig) || !orig.length) continue;
                var keep = []; for (var j = 0; j < orig.length; j++) keep.push(orig.get(j));
                var sn = ""; try { sn = cstr(keep[0].method("get_shader").invoke().method("get_name").invoke()); } catch (e) { }
                if (sn.indexOf("TextMeshPro") >= 0 || sn.indexOf("UI/") === 0 || sn.indexOf("Particles") >= 0) continue;
                var na = Il2Cpp.array(Mat, keep.length); for (var k = 0; k < keep.length; k++) na.set(k, gfx.mats[kind]);
                r.method("set_sharedMaterials").invoke(na);
                c.list.push({ r: r, mats: keep });
            }
        });
    }
    for (var key2 in chamSet) if (!seen[key2]) { chamRestore(chamSet[key2]); delete chamSet[key2]; }
}
function chamRestore(c) {
    var Mat = core().class("UnityEngine.Material");
    c.list.forEach(function (e) { try { if (!uAlive(e.r)) return; var na = Il2Cpp.array(Mat, e.mats.length); for (var k = 0; k < e.mats.length; k++) na.set(k, e.mats[k]); e.r.method("set_sharedMaterials").invoke(na); } catch (er) { } });
}
function chamsOff() { for (var k in chamSet) chamRestore(chamSet[k]); chamSet = {}; }

// clone rigs: Realtime.Instantiate("NetworkBeater") owned by us, fed head / hands from our own nodes (buddy cloneSpawn).
// the avatar manager makes the newest avatar "local", so ours is handed back after every spawn
var clones = { list: [], job: null };
function cloneSpawn() {
    if (clones.job) throw new Error("already spawning");
    var mgr = Il2Cpp.gc.choose(nrsCls("Normal.Realtime.RealtimeAvatarManager")).filter(uAlive)[0];
    if (!mgr) throw new Error("not in a room yet");
    var pl = player(); if (!pl) throw new Error("no player yet");
    var AV = nrsCls("Normal.Realtime.RealtimeAvatar"), LP = AV.nestedClasses.filter(function (k) { return k.name === "LocalPlayer"; })[0];
    if (!LP) throw new Error("RealtimeAvatar.LocalPlayer not found");
    clones.job = { mgr: mgr, AV: AV, LP: LP, pl: pl, name: cstr(mgr.method("get_localAvatarPrefab").invoke().method("get_name").invoke()),
        rt: GM().field("realtime").value, keepAv: mgr.method("get_localAvatar").invoke(), keepNP: pl.field("networkPlayer").value, me: me(), at: 0 };
    notify("Spawning " + Math.max(0, p.cloneCount - clones.list.length) + " clone(s)...");
}
function cloneRestore(j) {
    try { if (uAlive(j.keepNP)) j.pl.field("networkPlayer").value = j.keepNP; } catch (e) { }
    try { if (uAlive(j.keepAv)) { j.mgr.method("set_localAvatar").invoke(j.keepAv); j.mgr.method("get_avatars").invoke().method("set_Item").invoke(j.me, j.keepAv); } } catch (e) { }
}
function stripVoice(go) {
    var UO = core().class("UnityEngine.Object");
    [nrsCls("Normal.Realtime.RealtimeAvatarVoice"), cls("NetworkVoiceManager")].forEach(function (k) {
        try { var arr = go.method("GetComponentsInChildren", 2).invoke(k.type.object, true); for (var i = 0; arr && !arr.isNull() && i < arr.length; i++) UO.method("DestroyImmediate", 1).invoke(arr.get(i)); } catch (e) { }
    });
}
function cloneName(i) { var ns = String(p.cloneNames || "").split(",").map(function (s) { return s.trim(); }).filter(Boolean); return ns.length ? ns[i % ns.length] : ""; }
function cloneJobStep() {
    var j = clones.job; if (!j) return;
    if (Date.now() - j.at < 200) return;    // one per few frames, a fault mid-batch damaged the main thread in buddy
    j.at = Date.now();
    if (clones.list.length >= p.cloneCount) { clones.job = null; cloneRestore(j); notify(clones.list.length + " clone(s) up"); return; }
    var go = null, nodes = [], st = "instantiate";
    try {
        var c = myFeet(), i = clones.list.length, a = i / p.cloneCount * Math.PI * 2, pos = [c[0] + Math.cos(a) * p.cloneRadius, c[1], c[2] + Math.sin(a) * p.cloneRadius];
        var q = core().class("UnityEngine.Quaternion").method("get_identity").invoke();
        go = nrCls("Normal.Realtime.Realtime").method("Instantiate", 7).overload("System.String", "UnityEngine.Vector3", "UnityEngine.Quaternion", "System.Boolean", "System.Boolean", "System.Boolean", "Normal.Realtime.Realtime")
            .invoke(Il2Cpp.string(j.name), v3(pos), q, true, true, true, j.rt);
        if (!uAlive(go)) throw new Error("Instantiate returned nothing");
        st = "voice"; stripVoice(go);
        st = "restore"; cloneRestore(j);
        st = "nodes";
        var GO = core().class("UnityEngine.GameObject");
        for (var k = 0; k < 4; k++) { var n = GO.alloc(); n.method(".ctor", 1).invoke(Il2Cpp.string("mm_clone" + i + "_" + k)); nodes.push(n.method("get_transform").invoke()); }
        var lp = j.LP.new();
        ["root", "head", "leftHand", "rightHand"].forEach(function (f, k2) { lp.field(f).value = nodes[k2]; });
        var av = go.method("GetComponent", 1).invoke(j.AV.type.object);
        if (!uAlive(av)) throw new Error("no RealtimeAvatar on the clone");
        av.method("SetLocalPlayer").invoke(lp);
        var cl = { go: go, nodes: nodes, born: Date.now(), named: false, idx: i };
        clones.list.push(cl);
    } catch (e) {
        log("clones: spawn failed at " + st + ": " + e);
        try { if (uAlive(go)) nrCls("Normal.Realtime.Realtime").method("Destroy", 1).overload("UnityEngine.GameObject").invoke(go); } catch (er) { }
        clones.job = null; cloneRestore(j);
        notify("Clone spawn stopped (" + st + "): " + e);
    }
}
function cloneNameStep(cl) {
    if (cl.named || Date.now() - cl.born < 800) return;
    cl.named = true;
    var n = cloneName(cl.idx); if (!n) return;
    try {
        var np = cl.go.method("GetComponentInChildren", 2).overload("System.Type", "System.Boolean").invoke(cls("NetworkPlayer").type.object, true);
        if (!uAlive(np)) return;
        var m = np.method("get_model").invoke(); if (objOk(m)) m.method("set_playerName").invoke(Il2Cpp.string(n));
        try { np.method("SetPlayerName").invoke(Il2Cpp.string(n)); } catch (e) { }
    } catch (e) { fail("clone name", e); }
}
// mic visualizer: the local RealtimeAvatarVoice copies every mic frame it sends into _microphoneFrameData (float[],
// 0x90; _microphoneFrameSize 0x88, _microphoneSampleRate 0x80). that's what other players hear, so soundboard audio
// routed into the mic shows up too. we FFT the newest frame and split it into one log-spaced band per clone (cava
// style: auto-level against a slowly falling peak, instant rise, gravity fall)
var mic = { voice: null, look: 0, bars: [], peak: 0.05, re: new Float64Array(1024), im: new Float64Array(1024) };
function micVoice() {
    if (mic.voice && uAlive(mic.voice)) return mic.voice;
    if (Date.now() - mic.look < 2000) return null;
    mic.look = Date.now(); mic.voice = null;
    Il2Cpp.gc.choose(nrsCls("Normal.Realtime.RealtimeAvatarVoice")).filter(uAlive).forEach(function (v) {
        if (mic.voice) return;
        try { if (v.method("get__hasMicrophone").invoke()) mic.voice = v; } catch (e) { }
    });
    return mic.voice;
}
function fft(re, im, n) {
    for (var i = 1, j = 0; i < n; i++) { var b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) {
        var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (var i2 = 0; i2 < n; i2 += len) {
            var cr = 1, ci = 0;
            for (var k = 0; k < len / 2; k++) {
                var a = i2 + k, c = a + len / 2, xr = re[c] * cr - im[c] * ci, xi = re[c] * ci + im[c] * cr;
                re[c] = re[a] - xr; im[c] = im[a] - xi; re[a] += xr; im[a] += xi;
                var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
            }
        }
    }
}
function micBands(nb, dt) {
    var v = micVoice(), raw = [];
    for (var b = 0; b < nb; b++) raw.push(0);
    if (v) {
        var arr = v.handle.add(0x90).readPointer(), size = v.handle.add(0x88).readS32(), rate = v.handle.add(0x80).readS32() || 48000;
        if (!arr.isNull() && size > 0) {
            var len = Math.min(size, arr.add(0x18).readS32(), 1024), N = 1;
            while (N < len) N <<= 1;
            var f = new Float32Array(arr.add(0x20).readByteArray(len * 4)), re = mic.re, im = mic.im;
            for (var i = 0; i < N; i++) { re[i] = i < len ? f[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / (len - 1))) : 0; im[i] = 0; }
            fft(re, im, N);
            // log bands from 50 Hz to 10 kHz
            var lo = 50, hi = Math.min(10000, rate / 2), hz = rate / N;
            for (var b2 = 0; b2 < nb; b2++) {
                var f0 = lo * Math.pow(hi / lo, b2 / nb), f1 = lo * Math.pow(hi / lo, (b2 + 1) / nb);
                var k0 = Math.max(1, Math.floor(f0 / hz)), k1 = Math.max(k0 + 1, Math.ceil(f1 / hz)), e = 0;
                for (var k = k0; k < k1 && k < N / 2; k++) e = Math.max(e, Math.sqrt(re[k] * re[k] + im[k] * im[k]));
                raw[b2] = e * (1 + b2 / nb * 2);   // tilt up the highs a bit, like cava's eq
            }
        } else {
            // no frame (gated / muted): just bounce everything off the voice level
            var vol = Number(v.method("get_voiceVolume").invoke());
            for (var b3 = 0; b3 < nb; b3++) raw[b3] = vol * (0.6 + 0.4 * Math.sin(Date.now() / 120 + b3));
        }
    }
    var top = 0; raw.forEach(function (x) { top = Math.max(top, x); });
    mic.peak = Math.max(top, mic.peak * Math.pow(0.5, dt / 2), 0.02);   // peak halves every 2 s of quiet
    while (mic.bars.length < nb) mic.bars.push(0);
    for (var b4 = 0; b4 < nb; b4++) {
        var want = Math.min(1, raw[b4] / mic.peak * p.micGain * 0.8);
        if (top < 0.002) want = 0;   // silence floor
        mic.bars[b4] = want > mic.bars[b4] ? want : Math.max(want, mic.bars[b4] - p.micFall * dt * 0.25);
    }
    return mic.bars;
}
function cloneStep() {
    if (!clones.list.length) return;
    clones.list = clones.list.filter(function (cl) { return uAlive(cl.go); });
    clones.list.forEach(cloneNameStep);
    var micMode = p.cloneMode === "Mic Bars" || p.cloneMode === "Mic Ring";
    if ((!p.cloneFollow && !micMode) || !every("cloneMove", 33)) return;
    var h = ui.rig.head(), l = ui.rig.left(), r = ui.rig.right();
    if (!h) return;
    var P = [myFeet(), X(h.method("get_position").invoke()), l ? X(l.method("get_position").invoke()) : null, r ? X(r.method("get_position").invoke()) : null];
    var Q = [h.method("get_rotation").invoke(), h.method("get_rotation").invoke(), l ? l.method("get_rotation").invoke() : null, r ? r.method("get_rotation").invoke() : null];
    var f = X(h.method("get_forward").invoke()); f[1] = 0; f = norm(f); var rt = [f[2], 0, -f[0]], n = clones.list.length, t = Date.now() / 1000, R = p.cloneRadius;
    var bars = null, lift = 0;
    if (micMode) { var dt = Math.min(0.2, (Date.now() - (mic.last || Date.now())) / 1000) || 0.033; mic.last = Date.now(); bars = micBands(n, dt); }
    clones.list.forEach(function (cl, s) {
        var o, m = p.cloneMode;
        if (bars) {
            lift = bars[s] * p.micHeight;
            if (m === "Mic Bars") { var w2 = (s - (n - 1) / 2) * R * 0.6; o = [f[0] * 2.5 + rt[0] * w2, lift, f[2] * 2.5 + rt[2] * w2]; }
            else { var a2 = s / n * Math.PI * 2; o = [Math.cos(a2) * R, lift, Math.sin(a2) * R]; }
        }
        else if (m === "Line Behind") o = [-f[0] * (s + 1) * R * 0.6, 0, -f[2] * (s + 1) * R * 0.6];
        else if (m === "Wall") { var w = (s - (n - 1) / 2) * R * 0.6; o = [rt[0] * w, 0, rt[2] * w]; }
        else if (m === "Tower") o = [0, (s + 1) * 1.7, 0];
        else {
            var a = s / n * Math.PI * 2, rr = R;
            if (m === "Orbit") a += t * p.cloneSpin * Math.PI / 180;
            if (m === "Swarm") { a += Math.sin(t * 1.1 + s * 1.7) * 0.6; rr = R * (0.7 + 0.3 * Math.sin(t * 1.4 + s * 2.3)); }
            o = [Math.cos(a) * rr, m === "Swarm" ? 0.3 * Math.sin(t * 2 + s) : 0, Math.sin(a) * rr];
        }
        for (var k = 0; k < 4; k++) {
            if (!P[k]) continue;
            var up = bars && k >= 2 ? lift * 0.35 : 0;   // hands throw up a little extra on the beat
            cl.nodes[k].method("set_position").invoke(v3([P[k][0] + o[0], P[k][1] + o[1] + up, P[k][2] + o[2]]));
            cl.nodes[k].method("set_rotation").invoke(Q[k]);
        }
    });
}
function clonesClear() {
    var R = nrCls("Normal.Realtime.Realtime"), UO = core().class("UnityEngine.Object"), n = 0;
    clones.job = null;
    clones.list.forEach(function (cl) {
        try { if (uAlive(cl.go)) { R.method("Destroy", 1).overload("UnityEngine.GameObject").invoke(cl.go); n++; } } catch (e) { }
        cl.nodes.forEach(function (t) { try { if (uAlive(t)) UO.method("Destroy", 1).invoke(t.method("get_gameObject").invoke()); } catch (e) { } });
    });
    clones.list = [];
    notify("Removed " + n + " clone(s)");
}

// ------------------------------------------------------------------------------------------
// v1.2
// ------------------------------------------------------------------------------------------
// held weapons: MMParticipantModel.heldLeft / heldRight hold an MMWeaponKind (0 none, 1 knife, 2 gun), written by
// MMWeaponRig.PublishHeld only when it changes. Other players' MMHeldVisuals draw the weapon from these
function frame(id) { var pm = part(id); pm.method("set_heldRight").invoke(W_KNIFE); framed = id; notify(nameOf(id) + " is holding a knife"); }
var framed = -1;
replace("MMWeaponRig", "PublishHeld", undefined, nothing(), function () { return p.hiddenKnife; });
function heldStep() {
    if (!every("held", 500)) return;
    if (p.keepFrame && framed >= 0) safe("frame", function () { var pm = part(framed); if (Number(pm.method("get_heldRight").invoke()) !== W_KNIFE) pm.method("set_heldRight").invoke(W_KNIFE); });
    if (p.hiddenKnife) safe("hidden", function () { var pm = part(me()); if (Number(pm.method("get_heldLeft").invoke())) pm.method("set_heldLeft").invoke(0); if (Number(pm.method("get_heldRight").invoke())) pm.method("set_heldRight").invoke(0); });
}
// fake shots / throws: Shot (1) and KnifeThrow (2) events only draw the tracer / flying knife and play the sound
function fakeEvent(type, id) {
    var h = headOf(id), my = headOf(me());
    if (!h || !my) throw new Error("can't see that player");
    var from = type === 1 ? my : [my[0], my[1] - 0.3, my[2]], d = norm(sub(h, from));
    inst("MMEventsSync").method("Send").invoke(type, id, v3(from), v3(type === 1 ? [h[0], h[1] - 0.3, h[2]] : [d[0] * 12, d[1] * 12 + 2, d[2] * 12]), GM().method("get_RoundId").invoke(), type === 1 ? W_GUN : W_KNIFE);
}
function giveSkins() {
    var k = KNIFE_NAMES.indexOf(p.allKnife), g = GUN_NAMES.indexOf(p.allGun), n = 0;
    parts().forEach(function (x) { try { if (k >= 0) x.m.method("set_knifeSkin").invoke(k); if (g >= 0) x.m.method("set_gunSkin").invoke(g); n++; } catch (e) { } });
    notify("Skins set for " + n + " players");
}
function setResultNames() {
    var n = String(p.resultName || "").trim(); if (!n) throw new Error("type a name first");
    var m = model(), S = Il2Cpp.string(n);
    m.method("set_murdererName").invoke(S); m.method("set_sheriffName").invoke(S); m.method("set_heroName").invoke(S);
    notify("Results names set to " + n);
}
function swapMap() {
    var i = MAP_NAMES.indexOf(p.forceMap); if (i <= 0) throw new Error("pick a map in Force Next Map first");
    var m = model(); m.method("set_mapIndex").invoke(MAP_IDX[i]); m.method("set_resultMapIndex").invoke(MAP_IDX[i]);
    notify("Swapping to " + p.forceMap);
}
var lastRound = -1, lastState = -1, playingSince = 0, autoKilled = -1, roleTaken = "";
function autoStep() {
    var m = model(), st = Number(m.method("get_state").invoke()), rid = Number(m.method("get_roundId").invoke()), mid = me();
    if (st !== lastState) {
        if (st === 4) playingSince = Date.now();
        if (st === 5 && lastState !== -1 && p.winFarm) safe("win farm", function () { var pm = part(mid), w = Number(pm.method("get_wins").invoke()) + 1; pm.method("set_wins").invoke(w); var PP = core().class("UnityEngine.PlayerPrefs"); PP.method("SetInt").invoke(cls("MMGameManager").field("WinsKey").value, w); PP.method("Save").invoke(); });
        lastState = st;
    }
    if (p.alwaysRole !== "Off" && (st === 3 || st === 4)) {
        var want = p.alwaysRole === "Murderer" ? 3 : 2, key = rid + ":" + want;
        var has = want === 3 ? Number(m.method("get_murdererId").invoke()) === mid : Number(m.method("get_sheriffId").invoke()) === mid;
        if (!has && roleTaken !== key) { roleTaken = key; safe("always role", function () { setRole("me", want); }); }
    }
    if (p.autoKill && st === 4 && autoKilled !== rid && Date.now() - playingSince > p.autoKillDelay * 1000) { autoKilled = rid; safe("auto kill", killAll); }
    if (p.gunMagnet && st === 4 && m.method("get_gunDropped").invoke() && every("magnet", 300)) safe("magnet", giveGun);
    if (p.protect && every("protect", 300)) safe("protect", function () { var id = pick(), pm = part(id); if (!pm.method("get_alive").invoke()) { pm.method("set_alive").invoke(true); pm.method("set_killedBy").invoke(-1); } });
}
function rainbowAllStep() {
    if (!p.rainbowAll || !every("rainbowAll", 500)) return;
    var t = Math.floor(Date.now() / 500);
    parts().forEach(function (x, i) { try { x.m.method("set_color").invoke((t + i) % 10); } catch (e) { } });
}
var shotAt = 0;
function shotSpamStep() {
    if (!p.shotSpam || !every("shotSpam", 1000)) return;
    var others = parts().filter(function (x) { return x.id !== me(); });
    if (others.length) safe("shot spam", function () { fakeEvent(1, others[Math.floor(Math.random() * others.length)].id); });
}
// arcade: every machine's MMMachineModel.player is who's playing it
function arcadeSet(id) {
    var n = 0;
    Il2Cpp.gc.choose(cls("MMMachineSync")).filter(uAlive).forEach(function (s) { try { var m = s.method("get_Model").invoke(); if (!objOk(m)) return; m.method("set_player").invoke(id); m.method("set_since").invoke(now()); n++; } catch (e) { } });
    notify((id < 0 ? "Freed " : "Claimed ") + n + " arcade machine(s)");
}
// local world tweaks
replace("MMDeathView", "Begin", undefined, always(0), function () { return p.noDeathScreen; });
replace("LevelSafeZone", "IsInSafeZone", undefined, always(false), function () { return p.noSafeZone; });
var bounceOrig = {}, hearOrig = null;
function worldStep() {
    if (!every("world", 1000)) return;
    Il2Cpp.gc.choose(cls("MMBouncePad")).filter(uAlive).forEach(function (b) {
        var k = b.handle.toString();
        if (p.superBounce && bounceOrig[k] === undefined) { bounceOrig[k] = Number(b.field("launchSpeed").value); b.field("launchSpeed").value = bounceOrig[k] * 4; }
        else if (!p.superBounce && bounceOrig[k] !== undefined) { b.field("launchSpeed").value = bounceOrig[k]; delete bounceOrig[k]; }
    });
    var fs = cls("MMFootsteps").field("_instance").value;
    if (uAlive(fs)) {
        if (p.superHearing && !hearOrig) { hearOrig = { max: Number(fs.field("maxDistance").value), min: Number(fs.field("minDistance").value), vol: Number(fs.field("volume").value) }; fs.field("maxDistance").value = hearOrig.max * 5; fs.field("minDistance").value = hearOrig.min * 3; fs.field("volume").value = Math.max(1, hearOrig.vol); }
        else if (!p.superHearing && hearOrig) { fs.field("maxDistance").value = hearOrig.max; fs.field("minDistance").value = hearOrig.min; fs.field("volume").value = hearOrig.vol; hearOrig = null; }
    }
}
function worldOff() { p.superBounce = p.superHearing = false; every.world = 0; try { worldStep(); } catch (e) { } }

// role reveal notification
var seenRoles = "";
function roleNotifyStep() {
    if (!p.roleNotify) return;
    var m = model(), st = Number(m.method("get_state").invoke());
    if (st !== 3 && st !== 4) return;
    var key = m.method("get_roundId").invoke() + ":" + m.method("get_murdererId").invoke() + ":" + m.method("get_sheriffId").invoke();
    if (key === seenRoles) return;
    seenRoles = key;
    var mid = Number(m.method("get_murdererId").invoke()), sid = Number(m.method("get_sheriffId").invoke());
    notify("Murderer: " + (mid === me() ? "YOU" : nameOf(mid)) + "  |  Sheriff: " + (sid === me() ? "YOU" : nameOf(sid)));
}

// ------------------------------------------------------------------------------------------
// main loop
// ------------------------------------------------------------------------------------------
var listAt = 0, ready = false;
onFrame(function () {
    var gm = inst("MMGameManager");
    var rs = gm ? inst("MMRoundSync") : null;
    ready = !!(gm && rs && rs.method("get_HasModel").invoke() && gm.method("get_Connected").invoke());
    replSync();
    safe("move", moveStep);
    if (!ready) return;
    safe("lists", fillStatic);
    if (Date.now() - listAt > 1000) { listAt = Date.now(); safe("players", refreshLists); }
    safe("host", hostStep);
    safe("timer", timerStep);
    safe("tune", tuneStep);
    safe("god", godStep);
    safe("kill", killStep);
    safe("exile", function () { exileStep(false); });
    safe("roles", roleNotifyStep);
    safe("esp", espStep);
    safe("launch", launchStep);
    safe("feed", feedSync);
    safe("extras", extrasStep);
    safe("player tune", playerTuneStep);
    safe("chams", chamsStep);
    safe("clone spawn", cloneJobStep);
    safe("clones", cloneStep);
    safe("gun loan", gunLoanStep);
    safe("held", heldStep);
    safe("auto", autoStep);
    safe("rainbow all", rainbowAllStep);
    safe("shot spam", shotSpamStep);
    safe("world", worldStep);
});

tab(function (u) {
    u.separator();
    u.text("STATUS");
    if (!ready) { u.text("waiting for the game / a room..."); return; }
    try {
        var gm = GM(), m = model(), mid = me();
        var st = Number(gm.method("get_State").invoke()), left = Number(gm.method("get_PhaseTimeRemaining").invoke());
        var ha = inst("MMHostAuthority"), hid = ha ? Number(ha.method("get_HostClientID").invoke()) : -1;
        var alive = parts().filter(function (x) { return x.alive; }).length;
        u.text((STATES[st] || st) + "  |  " + Math.max(0, left).toFixed(0) + " s left  |  round " + gm.method("get_RoundId").invoke());
        u.text("you: #" + mid + " " + ROLES[Number(gm.method("get_LocalRole").invoke())] + (isHost() ? "  (HOST)" : "  |  host: " + nameOf(hid)));
        var mu = Number(m.method("get_murdererId").invoke()), sh = Number(m.method("get_sheriffId").invoke()), gh = Number(m.method("get_gunHolderId").invoke());
        u.textColored([1, 0.35, 0.35, 1], "murderer: " + (mu < 0 ? "-" : mu === mid ? "YOU" : nameOf(mu)));
        u.textColored([0.45, 0.65, 1, 1], "sheriff: " + (sh < 0 ? "-" : sh === mid ? "YOU" : nameOf(sh)) + "  |  gun: " + (m.method("get_gunDropped").invoke() ? "on the floor" : gh < 0 ? "-" : gh === mid ? "YOU" : nameOf(gh)));
        u.text("players: " + PC.list.length + "  |  alive: " + alive + "  |  clones: " + clones.list.length);
        u.textDisabled("room: " + roomName());
    } catch (e) { u.text("status: " + e); }
});

onDisable(function () {
    tuneOff();
    moveOff();
    p.freezeTimer = false; p.shortRounds = false; try { timerStep(); } catch (e) { }
    playerTuneOff();
    worldOff();
    chamsOff();
    try { clonesClear(); } catch (e) { }
    if (feedHook) { try { feedHook.detach(); } catch (e) { } feedHook = null; }
    replOff();
    poolClear(pools.box); poolClear(pools.line); poolClear(pools.tag);
    pins.forEach(function (h) { try { h.free(); } catch (e) { } });
    pins = [];
});

log("murder mystery plugin loaded");

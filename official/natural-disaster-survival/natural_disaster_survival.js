// game: com.armoredpigstudios.naturaldisastersurvival
// natural_disaster_survival.js - Natural Disaster Survival (Armored Pig Studios) plugin for the universal menu (v1.0).
// Original idea + first version by juniorg (nds_mods_plugin.js), rebuilt against the v19 runtime dump
// (Dumps/com.armoredpigstudios.naturaldisastersurvival_19_dump.cs, metadata v108 so Cpp2IL can't read it).
// Same framework as Murder Mystery / Buddy Beatdown (Normcore, PlayerMultiplayer, VRRigidBodyLocomotion), so the
// hook + movement helpers follow murder_mystery.js.
//
// How the game works: NDSLocalPlayer is all static (health, Damage, Kill, Teleport, SetCollider, get_GodMode).
// The round lives in NDSRoundSync's NDSRoundModel, every player in an NDSParticipantModel (wins, alive, perks,
// arcade bests). The host (NDSHostModel.hostClientID) runs NDSGameManager.HostTick: map + disaster picks.
// The store (NDSStore) keeps picks / stacks / apples in a static _stash saved to PlayerPrefs, ownership in _owned.
//
//   Status     phase, time left, map, disaster(s), host, players alive, health graph, copy round info
//   Survival   god mode (the game's own GodMode flag + Damage / Kill / ImpactDamage dropped), heal, anti knockback
//              (no push / fling / pull / carry / stun / capture), revive me (experimental)
//   Movement   fly, hover, speed, jump boost, noclip (the game's SetCollider), teleport to player, save + load position
//   Host       become host, skip phase, +60 s, force map, force disaster
//   Store      give picks / stacks / apples, infinite picks / stacks / apples, unlock all powerups (Ultimate)
//   Stats      set wins (room board + saved wins), arcade best scores, rename me
//   Players    pick one or Everyone: fling, pull to me, zap, explode, snowball, punch (+ loop), and their scoreboard
//              record (wins, dead / alive, perks, infect, rename). Uses NDSPlayerEventsSync.Send, the game's own channel.
//   Powerups   stronger push / taser / death explosion / snowballs, no cooldowns, infinite snowballs + apples, give me perks
//   World      blast where I look / at a player (NDSDestructionSync, host only), stop the disaster on your headset
//   Disasters  spawn any disaster / weather event on your headset (or all at once), force second disaster, always double
//   Extra      revive everyone, no fall / drown damage, hazards miss, no off map kill, never infected, give all passes,
//              free purchases, wear any hat, keep wins / arcade bests (me or everyone), auto host, disaster start action,
//              solo start, round times, teleport spawn / lobby / up, gorilla toggle, visuals (death / hurt / underwater / weather)
//   Passes     keep all passes across restarts, give everyone passes (kept per round), hat on everyone, rename everyone (kept)
//   Bots       fake players on the room scoreboard (Normcore, so no Photon / Fusion style bot clients: no avatar)
//
// Left out: crash / lag anything, ESP.

var X = ui.read3;
var STATES = ["Waiting", "Intermission", "Loading Map", "Pre Disaster", "Disaster", "Round Over"];
var ARCADE = ["Ducks", "Hoops", "Moles", "Hockey", "Punch"];
var GIVE = ["Picks", "Stacks", "Apples"];
var GIVE_ITEM = ["Pick", "Stack", "Apple"];

// lists the dropdowns read live (mutated in place)
var PL_NAMES = ["(nobody yet)"], PL_IDS = [-1];
var MAP_NAMES = ["(random)"], DIS_NAMES = ["(random)"];
var HATS = ["None", "PaperBag", "Cap", "Chef", "Flamingo", "Hood", "Horns", "Fedora", "Mitre", "Crown", "Shaman", "Nightcap"];

var p = props([
    { type: "label", label: "Survival", section: true, open: true },
    { type: "bool", key: "god", label: "God Mode", default: false, desc: "game's GodMode flag on, damage / kill / impact damage dropped" },
    { type: "bool", key: "noKnock", label: "Anti Knockback", default: false, desc: "no push, fling, wind pull, carry, stun or capture" },
    { type: "button", label: "Heal To Full", onClick: function () { act("Heal", function () { LP().method("Heal").invoke(1000); notify("Healed"); }); } },
    { type: "button", label: "Revive Me (experimental)", onClick: function () { act("Revive", reviveMe); } },
    { type: "button", label: "Revive Everyone (experimental)", onClick: function () { act("Revive", reviveAll); }, desc: "everyone back to alive on the room board" },
    { type: "bool", key: "envSafe", label: "No Fall / Crush / Drown Damage", default: false, desc: "works without God Mode" },
    { type: "bool", key: "hazardsMiss", label: "Hazards Pass Through You", default: false, desc: "meteors, debris, kaiju bits don't count you as hit" },
    { type: "bool", key: "noOffMap", label: "No Off Map Kill", default: false, desc: "leave the map without getting sent back / killed" },
    { type: "bool", key: "noInfect", label: "Never Infected", default: false },
    { type: "button", label: "Infect Me", onClick: function () { act("Infect", function () { GM().method("SetLocalInfected").invoke(true); notify("Infected"); }); } },
    { type: "button", label: "Clear Flood (just you)", onClick: function () { act("Flood", function () { cls("NDSWaterVolume").method("ClearFlood").invoke(); notify("Flood cleared"); }); } },

    { type: "label", label: "Movement", section: true },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "left stick moves where you look, right stick up / down" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 40, default: 10, decimals: 0 },
    { type: "bool", key: "hover", label: "Hover", default: false, desc: "freeze in the air" },
    { type: "bool", key: "speed", label: "Speed", default: false },
    { type: "float", key: "speedMul", label: "Speed Multiplier", min: 1, max: 10, default: 2, decimals: 1, style: "drag", step: 0.05 },
    { type: "bool", key: "jump", label: "Jump Boost", default: false },
    { type: "float", key: "jumpMul", label: "Jump Multiplier", min: 1, max: 6, default: 2, decimals: 1, style: "drag", step: 0.05 },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "turn on Fly too or you fall through the floor" },
    { type: "button", label: "Teleport To Spawn", onClick: function () { act("Teleport", function () { var m = cls("NDSMap").method("get_Current").invoke(); if (!uAlive(m)) throw new Error("not on a map"); tp(X(m.method("GetSpawnPosition").invoke(me(), Number(model().method("get_seed").invoke())))); }); } },
    { type: "button", label: "Teleport To Lobby", onClick: function () { act("Teleport", function () { tp(X(LP().method("GetLobbySpawnPosition").invoke(GM().method("get_LobbyScene").invoke()))); }); } },
    { type: "button", label: "Teleport Up 20 m", onClick: function () { act("Teleport", function () { var f = X(LP().method("get_FeetPosition").invoke()); tp([f[0], f[1] + 20, f[2]]); }); } },
    { type: "button", label: "Toggle Gorilla / Joystick Movement", onClick: function () { act("Movement", function () { var M = cls("NDSMovementMode"), g = !M.method("get_Gorilla").invoke(); M.method("Set").invoke(g); notify(g ? "Gorilla movement" : "Joystick movement"); }); } },
    { type: "button", label: "Save Position", onClick: function () { act("Save", function () { saved = X(LP().method("get_FeetPosition").invoke()); notify("Position saved"); }); } },
    { type: "button", label: "Load Position", onClick: function () { act("Load", function () { if (!saved) throw new Error("save a position first"); tp(saved); }); } },

    { type: "label", label: "Players", section: true, open: true },
    { type: "select", key: "target", label: "Player", options: PL_NAMES, default: PL_NAMES[0], desc: "list refreshes every second" },
    { type: "bool", key: "allTargets", label: "Everyone", default: false, desc: "the buttons below hit every player instead of the picked one" },
    { type: "copy", key: "targetInfo", label: "Picked Player", get: function () { var i = PL_NAMES.indexOf(p.target); return i >= 0 && PL_IDS[i] >= 0 ? PL_NAMES[i] : ""; } },
    { type: "button", label: "Teleport To Player", onClick: function () { act("Teleport", function () { tpToId(pick()); }); } },
    { type: "label", label: "Trolls (experimental: network events, their game decides)" },
    { type: "float", key: "flingForce", label: "Fling Force", min: 1, max: 100, default: 25, decimals: 0, style: "drag", step: 0.5 },
    { type: "button", label: "Fling Up", onClick: function () { act("Fling", function () { hit("fling"); }); } },
    { type: "button", label: "Pull To Me", onClick: function () { act("Pull", function () { hit("pull"); }); } },
    { type: "button", label: "Zap (Stun)", onClick: function () { act("Zap", function () { hit("zap"); }); } },
    { type: "button", label: "Explode On Them", onClick: function () { act("Explode", function () { hit("boom"); }); } },
    { type: "button", label: "Snowball Hit", onClick: function () { act("Snowball", function () { hit("snow"); }); } },
    { type: "button", label: "Punch", onClick: function () { act("Punch", function () { hit("punch"); }); } },
    { type: "select", key: "loopWhat", label: "Loop", options: ["Off", "Fling Up", "Pull To Me", "Zap", "Explode", "Snowball"], default: "Off", desc: "repeats on the picked player / everyone" },
    { type: "int", key: "loopMs", label: "Loop Every (ms)", min: 100, max: 5000, default: 500, style: "drag", step: 10 },
    { type: "label", label: "Their Scoreboard Record (experimental)" },
    { type: "button", label: "Set Their Wins", onClick: function () { act("Wins", function () { board(function (pm) { pm.method("set_wins").invoke(p.wins); }, "wins " + p.wins); }); }, desc: "uses the Wins value in Stats" },
    { type: "button", label: "Mark Dead", onClick: function () { act("Dead", function () { board(function (pm) { pm.method("set_alive").invoke(false); pm.method("set_diedAt").invoke(now()); }, "marked dead"); }); } },
    { type: "button", label: "Mark Alive", onClick: function () { act("Alive", function () { board(function (pm) { pm.method("set_alive").invoke(true); }, "marked alive"); }); } },
    { type: "button", label: "Give Them Perks", onClick: function () { act("Perks", function () { board(perks, "perks given"); }); }, desc: "push, taser, death explosion, balloon, snowball gun this round" },
    { type: "button", label: "Infect Them", onClick: function () { act("Infect", function () { board(function (pm) { pm.method("set_infectedRound").invoke(round()); }, "infected"); }); } },
    { type: "button", label: "Rename Them", onClick: function () { act("Rename", function () { if (!p.newName) throw new Error("type a name in Stats first"); board(function (pm) { pm.method("set_displayName").invoke(Il2Cpp.string(p.newName)); }, "renamed"); }); }, desc: "uses the Name box in Stats" },

    { type: "label", label: "Powerups", section: true },
    { type: "bool", key: "powers", label: "Super Powerups", default: false, desc: "push, taser, death explosion, snowballs all stronger + longer reach" },
    { type: "float", key: "powerMul", label: "Power", min: 1, max: 20, default: 3, decimals: 1, style: "drag", step: 0.05 },
    { type: "bool", key: "noCool", label: "No Cooldowns", default: false, desc: "push, taser, apple, snowball gun" },
    { type: "bool", key: "infAmmo", label: "Infinite Snowballs + Apples", default: false },
    { type: "button", label: "Give Me Perks", onClick: function () { act("Perks", function () { perks(myPart()); notify("Perks on for this round"); }); }, desc: "push, taser, death explosion, balloon, snowball gun this round" },

    { type: "label", label: "Disasters / Weather", section: true },
    { type: "select", key: "spawnDis", label: "Disaster", options: DIS_NAMES, default: DIS_NAMES[0], desc: "every disaster + weather event in the game" },
    { type: "float", key: "spawnDur", label: "Lasts (s)", min: 10, max: 600, default: 90, decimals: 0, style: "drag", step: 1 },
    { type: "button", label: "Spawn Now (just you)", onClick: function () { act("Spawn", spawnDisaster); }, desc: "runs it on your headset, stacks with what's running; host also breaks the map for everyone" },
    { type: "button", label: "Spawn All At Once (just you)", onClick: function () { act("Spawn", function () { for (var i = 1; i < DIS_NAMES.length; i++) spawnDisaster(i); }); }, desc: "chaos, heavy" },
    { type: "button", label: "Remove Spawned", onClick: function () { act("Remove", clearSpawned); } },
    { type: "select", key: "forceDis2", label: "Force Second Disaster", options: DIS_NAMES, default: DIS_NAMES[0], desc: "host only, comes in shortly after the first" },
    { type: "bool", key: "alwaysCombo", label: "Always Double Disaster", default: false, desc: "host only" },

    { type: "label", label: "World", section: true },
    { type: "float", key: "blastRadius", label: "Blast Radius", min: 1, max: 60, default: 8, decimals: 0 },
    { type: "float", key: "blastForce", label: "Blast Force", min: 1, max: 200, default: 40, decimals: 0 },
    { type: "button", label: "Blast Where I Look", onClick: function () { act("Blast", function () { var h = ui.rig.head(), o = X(h.method("get_position").invoke()), f = X(h.method("get_forward").invoke()); blast([o[0] + f[0] * 6, o[1] + f[1] * 6, o[2] + f[2] * 6]); }); }, desc: "breaks the map for everyone (host only)" },
    { type: "button", label: "Blast Player", onClick: function () { act("Blast", function () { targets().forEach(function (id) { blast(headOf(id)); }); }); }, desc: "host only, uses Player / Everyone" },
    { type: "button", label: "Stop Disaster (just you)", onClick: function () { act("Stop", function () { var d = cls("NDSDisaster").method("get_Primary").invoke(); if (!uAlive(d)) throw new Error("no disaster running"); d.method("End").invoke(); notify("Disaster stopped on your headset"); }); } },

    { type: "label", label: "Host / Round", section: true },
    { type: "button", label: "Become Host", onClick: function () { act("Become host", becomeHost); }, desc: "map + disaster picks run on your headset" },
    { type: "button", label: "Skip Phase", onClick: function () { act("Skip phase", function () { model().method("set_phaseEndTime").invoke(now()); notify("Phase skipped"); }); } },
    { type: "button", label: "Add 60 Seconds", onClick: function () { act("Add time", function () { var m = model(); m.method("set_phaseEndTime").invoke(Number(m.method("get_phaseEndTime").invoke()) + 60); notify("+60 s"); }); } },
    { type: "bool", key: "autoHost", label: "Auto Host", default: false, desc: "takes host back every few seconds so forced picks + blasts always work" },
    { type: "select", key: "onStart", label: "When The Disaster Starts", options: ["Nothing", "Fling Everyone", "Zap Everyone", "Explode Everyone", "Pull Everyone To Me"], default: "Nothing" },
    { type: "bool", key: "soloStart", label: "Start Rounds Alone", default: false, desc: "host only, no minimum players" },
    { type: "bool", key: "roundTime", label: "Change Round Times", default: false, desc: "host only" },
    { type: "float", key: "roundMul", label: "Round Time Multiplier", min: 0.1, max: 10, default: 2, decimals: 2, style: "drag", step: 0.01 },
    { type: "select", key: "forceMap", label: "Force Next Map", options: MAP_NAMES, default: MAP_NAMES[0], desc: "host only" },
    { type: "select", key: "forceDis", label: "Force Next Disaster", options: DIS_NAMES, default: DIS_NAMES[0], desc: "host only, the map has to allow it" },

    { type: "label", label: "Store", section: true },
    { type: "select", key: "giveWhat", label: "Item", options: GIVE, default: GIVE[0], style: "radio" },
    { type: "int", key: "giveAmount", label: "Amount", min: 1, max: 99999, default: 999, style: "input", step: 100 },
    { type: "button", label: "Give", onClick: function () { act("Give", give); }, desc: "saved on this headset" },
    { type: "bool", key: "infinite", label: "Infinite Picks / Stacks / Apples", default: false, desc: "using one doesn't take it away" },
    { type: "bool", key: "unlockAll", label: "Unlock All Powerups", default: false, desc: "balloon, push, snowball gun, taser, death explosion, hats" },
    { type: "button", label: "Give All Passes (saved)", onClick: function () { act("Passes", givePasses); }, desc: "Ultimate + every powerup + every hat owned for good on this headset" },
    { type: "bool", key: "keepPasses", label: "Keep All Passes", default: false, desc: "stays on after restarts: re-adds + saves them if the store refresh takes them away" },
    { type: "button", label: "Give Everyone Passes", onClick: function () { act("Passes", passesAll); }, desc: "push, taser, death explosion, balloon, snowball gun for everyone this round (room board) + your hat on them" },
    { type: "bool", key: "keepPassesAll", label: "Keep Everyone's Passes", default: false, desc: "re-gives them every round (experimental)" },
    { type: "bool", key: "freeStore", label: "Free Purchases", default: false, desc: "the game's own test-purchase path: buying in the store completes without paying" },
    { type: "select", key: "hat", label: "Hat", options: HATS, default: HATS[0] },
    { type: "button", label: "Hat On Everyone", onClick: function () { act("Hat", function () { notify("Hat on " + hatAll() + " players"); }); }, desc: "experimental: their game may put their own hat back" },
    { type: "button", label: "Wear Hat", onClick: function () { act("Hat", function () { var H = cls("NDSHats"); if (p.hat === "None") H.method("TakeOff").invoke(); else H.method("Wear").invoke(item("Hat" + p.hat)); notify("Hat: " + p.hat); }); } },

    { type: "label", label: "Stats", section: true },
    { type: "int", key: "wins", label: "Wins", min: 0, max: 2147483647, default: 999, style: "drag", step: 25, desc: "drag, or Max for the biggest number the game holds" },
    { type: "button", label: "Max", onClick: function () { p.wins = 2147483647; } },
    { type: "button", label: "Set My Wins", onClick: function () { act("Wins", setWins); }, desc: "room board + saved wins" },
    { type: "bool", key: "keepWins", label: "Keep My Wins", default: false, desc: "saved + re-applied every second, stays on after restarts" },
    { type: "bool", key: "keepWinsAll", label: "Keep Everyone's Wins", default: false, desc: "room board, re-applies every second (experimental)" },
    { type: "button", label: "Give Everyone Wins", onClick: function () { act("Wins", winsAll); }, desc: "room board only (experimental), their saved wins stay" },
    { type: "select", key: "arcade", label: "Arcade Game", options: ARCADE, default: ARCADE[0] },
    { type: "int", key: "arcadeScore", label: "Best Score", min: 0, max: 999999, default: 9999, style: "input", step: 100 },
    { type: "button", label: "Set Best Score", onClick: function () { act("Score", function () { setBest(p.arcade); notify(p.arcade + " best: " + p.arcadeScore + " (saved)"); }); } },
    { type: "button", label: "Set All Best Scores", onClick: function () { act("Score", function () { ARCADE.forEach(setBest); notify("All arcade bests: " + p.arcadeScore + " (saved)"); }); } },
    { type: "bool", key: "keepArcade", label: "Keep My Best Scores", default: false, desc: "all 5 games, saved to the game's score file + shown even after restarts" },
    { type: "bool", key: "keepArcadeAll", label: "Keep Everyone's Best Scores", default: false, desc: "room board (experimental)" },
    { type: "text", key: "newName", label: "Name", default: "" },
    { type: "button", label: "Rename Me (saved)", onClick: function () { act("Rename", renameMe); }, desc: "board + name tag + saved name, any length / characters" },
    { type: "button", label: "Rename Everyone", onClick: function () { act("Rename", function () { notify("Renamed " + renameAll() + " players"); }); }, desc: "board + name tags (experimental)" },
    { type: "bool", key: "nameNumbers", label: "Number Them (Name 1, Name 2...)", default: false },
    { type: "bool", key: "keepNameAll", label: "Keep Everyone Renamed", default: false, desc: "re-applies every second (experimental)" },

    { type: "label", label: "Bots", section: true },
    { type: "int", key: "botCount", label: "How Many", min: 1, max: 20, default: 5, style: "input", step: 1 },
    { type: "text", key: "botName", label: "Bot Name", default: "Bot" },
    { type: "int", key: "botWins", label: "Bot Wins", min: 0, max: 999999, default: 0, style: "input", step: 10 },
    { type: "button", label: "Add Bots", onClick: function () { act("Bots", addBots); }, desc: "fake players on the room scoreboard (no avatar), everyone sees them" },
    { type: "button", label: "Remove Bots", onClick: function () { act("Bots", removeBots); } },

    { type: "label", label: "Visuals", section: true },
    { type: "bool", key: "noDeathFx", label: "No Death Greyscale", default: false },
    { type: "bool", key: "noHurtFx", label: "No Damage Flash", default: false },
    { type: "bool", key: "noUnderwater", label: "No Underwater Fog", default: false },
    { type: "bool", key: "clearSky", label: "Clear Weather", default: false, desc: "disaster fog / darkness stops updating" },
    { type: "button", label: "Toggle Name Tags", onClick: function () { act("Tags", function () { var T = cls("NDSNameTags"), on = !T.method("get_Shown").invoke(); T.method("Set").invoke(on); notify("Name tags " + (on ? "on" : "off")); }); } },

    { type: "label", label: "Info", section: true },
    { type: "copy", key: "allNames", label: "All Players", get: function () { return PC.list.map(function (x) { return x.name + " #" + x.id + (x.alive ? "" : " (dead)"); }).join(", "); } },
    { type: "plot", label: "Health", get: function () { return HP; }, min: 0, max: 100, height: 50 },
    { type: "copy", key: "roundInfo", label: "Round Info", get: function () { return statusLine(); } },
]);

// ------------------------------------------------------------------------------------------
// basics
// ------------------------------------------------------------------------------------------
var _img = null, _cls = {};
function img() { return _img || (_img = Il2Cpp.domain.assembly("Assembly-CSharp").image); }
function cls(n) { return _cls[n] || (_cls[n] = img().class(n)); }
function uAlive(o) { try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); } catch (e) { return false; } }
function objOk(o) { try { return !!o && !o.isNull(); } catch (e) { return false; } }
function inst(n) { var o = cls(n).method("get_Instance").invoke(); return uAlive(o) ? o : null; }
function LP() { return cls("NDSLocalPlayer"); }
function GM() { var g = inst("NDSGameManager"); if (!g) throw new Error("not in the game yet"); return g; }
function RS() { var r = inst("NDSRoundSync"); if (!r || !r.method("get_HasModel").invoke()) throw new Error("not connected to a room yet"); return r; }
function model() { return RS().method("get_Model").invoke(); }
function me() { return Number(LP().method("get_ClientID").invoke()); }
function now() { return Number(GM().method("get_RoomTime").invoke()); }
function cstr(s) { try { return objOk(s) ? String(s.content) : ""; } catch (e) { return ""; } }
function v3(a) { return ui.vec3(a[0], a[1], a[2]); }
function act(what, fn) { try { fn(); } catch (e) { notify(what + " failed: " + (e && e.message || e)); log(what + " failed: " + e); } }
var errs = {};
function safe(k, fn) { try { fn(); } catch (e) { if (!errs[k]) { errs[k] = 1; log(k + ": " + e); } } }
// enums come back from the bridge as a number or a boxed value type (value__)
function ev(v) { if (typeof v === "number") return v; try { return Number(v.field("value__").value); } catch (e) { return Number(v); } }
function item(n) { return cls("NDSStoreItem").field(n).value; }

// ------------------------------------------------------------------------------------------
// participants
// ------------------------------------------------------------------------------------------
var GE = "System.Collections.Generic.IEnumerable<System.Collections.Generic.KeyValuePair<System.UInt32,NDSParticipantModel>>.GetEnumerator";
var CUR = "System.Collections.Generic.IEnumerator<System.Collections.Generic.KeyValuePair<System.UInt32,NDSParticipantModel>>.get_Current";
var PC = { at: 0, list: [] };
function parts() {
    if (Date.now() - PC.at < 1000) return PC.list;
    PC.at = Date.now();
    var out = [], it = RS().method("get_Participants").invoke().method(GE).invoke(), n = 0;
    while (it.method("MoveNext").invoke() && n++ < 64) {
        var kv = it.method(CUR).invoke(), pm = kv.field("value").value;
        if (!objOk(pm)) continue;
        out.push({ id: Number(kv.field("key").value), m: pm, name: cstr(pm.method("get_displayName").invoke()) || "?", alive: !!pm.method("get_alive").invoke() });
    }
    return (PC.list = out);
}
function myPart() { var pm = RS().method("GetParticipant").invoke(me()); if (!objOk(pm)) throw new Error("you have no player record yet (join a round)"); return pm; }
function nameOf(id) { for (var i = 0; i < PC.list.length; i++) if (PC.list[i].id === id) return PC.list[i].name; return "player " + id; }
function pick() { var i = PL_NAMES.indexOf(p.target), id = i >= 0 ? PL_IDS[i] : -1; if (id < 0) throw new Error("pick a player first"); return id; }
function refreshPlayers() {
    var mid = me(), names = [], ids = [];
    parts().forEach(function (x) { if (x.id !== mid) { names.push(x.name + " #" + x.id); ids.push(x.id); } });
    if (!names.length) { names.push("(nobody yet)"); ids.push(-1); }
    var cur = p.target;
    PL_NAMES.length = 0; PL_IDS.length = 0;
    names.forEach(function (n, i) { PL_NAMES.push(n); PL_IDS.push(ids[i]); });
    if (PL_NAMES.indexOf(cur) < 0) p.target = PL_NAMES[0];
}
var listsDone = false;
function fillStatic() {
    if (listsDone) return;
    var cfg = GM().field("config").value;
    var fill = function (arr, list) {
        arr.length = 1;
        var n = list.method("get_Count").invoke();
        for (var i = 0; i < n; i++) { var d = list.method("get_Item").invoke(i); arr.push(objOk(d) ? (cstr(d.field("displayName").value) || ("#" + i)) : ("#" + i)); }
    };
    fill(MAP_NAMES, cfg.field("maps").value);
    fill(DIS_NAMES, cfg.field("disasters").value);
    listsDone = true;
    log("lists: " + (MAP_NAMES.length - 1) + " maps, " + (DIS_NAMES.length - 1) + " disasters");
}

// ------------------------------------------------------------------------------------------
// hooks: only installed while their feature is on, reverted the moment it's off
// ------------------------------------------------------------------------------------------
var REPL = [], replAt = 0;
function replace(clsName, mName, argc, make, need) {
    var m = null;
    try {
        if (typeof argc === "string") m = cls(clsName).methods.filter(function (x) { return x.name === mName && x.parameterCount > 0 && x.parameters[0].type.name.indexOf(argc) >= 0; })[0];
        else m = argc === undefined ? cls(clsName).method(mName) : cls(clsName).method(mName, argc);
        if (!m) throw 0;
    } catch (e) { log("missing " + clsName + "." + mName); return; }
    REPL.push({ m: m, name: clsName + "." + mName + (argc === undefined ? "" : "/" + argc), make: make, need: need, on: false });
}
function replSync() {
    if (Date.now() - replAt < 250) return;
    replAt = Date.now();
    REPL.forEach(function (r) {
        var want = false;
        try { want = !!r.need(); } catch (e) { }
        if (want && !r.on) { try { r.m.implementation = r.make(r.m); r.on = true; } catch (e) { safe("hook " + r.name, function () { throw e; }); } }
        else if (!want && r.on) { try { r.m.revert(); } catch (e) { } r.on = false; }
    });
}
function replOff() { REPL.forEach(function (r) { if (r.on) { try { r.m.revert(); } catch (e) { } r.on = false; } }); }
function always(v) { return function () { return function () { return v; }; }; }
function nothing() { return function () { return function () { }; }; }

var G = function () { return p.god; };
replace("NDSLocalPlayer", "get_GodMode", undefined, always(true), G);
replace("NDSLocalPlayer", "Damage", 2, nothing(), G);
replace("NDSLocalPlayer", "Damage", 3, nothing(), G);
replace("NDSLocalPlayer", "Damage", 4, nothing(), G);
replace("NDSLocalPlayer", "Kill", 0, nothing(), G);
replace("NDSLocalPlayer", "ImpactDamage", 2, always(0), G);
replace("NDSGameManager", "OnLocalDied", 1, nothing(), G);

var K = function () { return p.noKnock; };
["Push", "Fling", "Pull", "Carry", "Stun"].forEach(function (n) { replace("NDSLocalPlayer", n, undefined, nothing(), K); });
replace("NDSLocalPlayer", "Capture", 2, always(false), K);

replace("NDSEnvironment", "Hurt", 4, nothing(), function () { return p.envSafe; });
replace("NDSHazardBody", "IsLocalPlayer", 1, always(false), function () { return p.hazardsMiss; });
replace("NDSGameManager", "CheckOffMap", 1, nothing(), function () { return p.noOffMap; });
replace("NDSGameManager", "SetLocalInfected", 1, function (m) { return function (on) { if (!on) m.invoke(false); }; }, function () { return p.noInfect; });
replace("NDSDeathView", "Look", 4, nothing(), function () { return p.noDeathFx; });
replace("NDSDamageFeedback", "OnHurt", 4, nothing(), function () { return p.noHurtFx; });
replace("NDSDamageFeedback", "Buzz", 2, nothing(), function () { return p.noHurtFx; });
replace("NDSUnderwaterView", "LateUpdate", 0, nothing(), function () { return p.noUnderwater; });
replace("NDSDisaster", "ApplyWeather", 0, nothing(), function () { return p.clearSky; });
replace("NDSDisaster", "UpdatePrecipitation", 0, nothing(), function () { return p.clearSky; });
replace("NDSArcadeScores", "Personal", 1, function (m) { return function (g) { return Math.max(Number(m.invoke(g)), p.arcadeScore); }; }, function () { return p.keepArcade; });
replace("NDSStore", "get_TestPurchases", 0, always(true), function () { return p.freeStore; });
replace("NDSHats", "IsUnlocked", "Hat", always(true), function () { return p.unlockAll; });
replace("NDSHats", "IsUnlocked", "NDSStoreItem", always(true), function () { return p.unlockAll; });
replace("NDSHats", "MayWear", 1, always(true), function () { return p.unlockAll; });
// second disaster (host): return the index and write the out delay
replace("NDSGameManager", "PickSecondDisaster", 3, function () { return function (map, first, delay) { try { delay.value = 8; } catch (e) { } return DIS_NAMES.indexOf(p.forceDis2) - 1; }; },
    function () { return DIS_NAMES.indexOf(p.forceDis2) > 0; });

// forced map / disaster (host): the picker returns the index into config.maps / config.disasters
replace("NDSGameManager", "PickMap", 2, function () { return function () { return MAP_NAMES.indexOf(p.forceMap) - 1; }; },
    function () { return MAP_NAMES.indexOf(p.forceMap) > 0; });
replace("NDSGameManager", "PickDisaster", 2, function () { return function () { return DIS_NAMES.indexOf(p.forceDis) - 1; }; },
    function () { return DIS_NAMES.indexOf(p.forceDis) > 0; });

// store: Owns -> every powerup; Count / Use / UseApple -> consumables never run out
var CONSUM = null;
function consum() { return CONSUM || (CONSUM = GIVE_ITEM.map(function (n) { return ev(item(n)); })); }
replace("NDSStore", "Owns", 1, always(true), function () { return p.unlockAll; });
replace("NDSStore", "Count", 1, function (m) { return function (it) { return consum().indexOf(ev(it)) >= 0 ? 99 : m.invoke(it); }; }, function () { return p.infinite; });
replace("NDSStore", "Use", 1, function (m) { return function (it) { return consum().indexOf(ev(it)) >= 0 ? true : m.invoke(it); }; }, function () { return p.infinite; });
replace("NDSStore", "UseApple", 0, always(true), function () { return p.infinite; });

// ------------------------------------------------------------------------------------------
// actions
// ------------------------------------------------------------------------------------------
function give() {
    var S = cls("NDSStore");
    S.method("Add").invoke(item(GIVE_ITEM[GIVE.indexOf(p.giveWhat)]), p.giveAmount);
    S.method("SaveLocal").invoke();
    notify("+" + p.giveAmount + " " + p.giveWhat);
}
function setWins(quiet) {
    var key = cls("NDSGameManager").field("WinsKey").value;
    var PP = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.PlayerPrefs");
    PP.method("SetInt").invoke(key, p.wins);
    PP.method("Save").invoke();
    try { myPart().method("set_wins").invoke(p.wins); } catch (e) { if (quiet !== true) notify("Saved wins: " + p.wins + " (room board updates in a round)"); return; }
    if (quiet !== true) notify("Wins: " + p.wins);
}
function winsAll() {
    PC.at = 0;
    var n = 0;
    parts().forEach(function (x) { try { x.m.method("set_wins").invoke(p.wins); n++; } catch (e) { } });
    notify("Wins " + p.wins + " for " + n + " players");
}
function reviveAll() {
    PC.at = 0;
    var n = 0;
    parts().forEach(function (x) { try { x.m.method("set_alive").invoke(true); n++; } catch (e) { } });
    try { LP().method("Heal").invoke(1000); } catch (e) { }
    notify("Revived " + n + " players (board)");
}
function setBest(game) {
    var A = cls("NDSArcadeScores"), g = cls("NDSArcadeGame").field(game).value;
    try { var PP = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.PlayerPrefs");
        PP.method("SetInt").invoke(A.method("Key").invoke(g), p.arcadeScore); PP.method("Save").invoke(); } catch (e) { log("save " + game + ": " + e); }
    try { A.method("Submit").invoke(g, p.arcadeScore); } catch (e) { log("submit " + game + ": " + e); }
    try { myPart().method("set_best" + game).invoke(p.arcadeScore); } catch (e) { }
}
// names: NDSParticipantModel.displayName (board) + PlayerBase.playerName (name tag); saved name = PlayerPrefs[NDSAppearanceStation.NamedKey]
function eachAvatar(fn) {
    var list = cls("NetworkPlayer").field("allPlayersInternal").value, c = Number(list.method("get_Count").invoke()), n = 0;
    for (var i = 0; i < c; i++) { try { if (fn(list.method("get_Item").invoke(i).method("get_model").invoke(), i) !== false) n++; } catch (e) { } }
    return n;
}
function renameMe() {
    if (!p.newName) throw new Error("type a name first");
    var nm = Il2Cpp.string(p.newName);
    try { myPart().method("set_displayName").invoke(nm); } catch (e) { }
    eachAvatar(function (m) { if (!m.method("get_isOwnedLocallySelf").invoke()) return false; m.method("set_playerName").invoke(nm); });
    var PP = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.PlayerPrefs");
    PP.method("SetString").invoke(cls("NDSAppearanceStation").field("NamedKey").value, nm); PP.method("Save").invoke();
    notify("Name: " + p.newName + " (saved)");
}
function nameFor(i) { return Il2Cpp.string(p.nameNumbers ? p.newName + " " + (i + 1) : p.newName); }
function renameAll() {
    if (!p.newName) throw new Error("type a name first");
    PC.at = 0;
    var n = 0;
    parts().forEach(function (x, i) { try { x.m.method("set_displayName").invoke(nameFor(i)); n++; } catch (e) { } });
    eachAvatar(function (m, i) { m.method("set_playerName").invoke(nameFor(i)); });
    return n;
}
var nameAt = 0;
function nameStep() { if (p.keepNameAll && p.newName && Date.now() - nameAt > 1000) { nameAt = Date.now(); renameAll(); } }
function passNames() { return ["Ultimate", "Balloon", "Push", "DeathExplosion", "SnowballGun", "Taser"].concat(HATS.slice(1).map(function (h) { return "Hat" + h; })); }
var passAt = 0, passRound = -1;
function passStep() {
    if (Date.now() - passAt < 3000) return;
    passAt = Date.now();
    if (p.keepPasses) {
        var S = cls("NDSStore"), owned = S.field("_owned").value, added = 0;
        passNames().forEach(function (nm) { try { if (owned.method("Add").invoke(item(nm))) added++; } catch (e) { } });
        if (added) { S.method("SaveLocal").invoke(); try { var ch = S.field("Changed").value; if (objOk(ch)) ch.method("Invoke").invoke(); } catch (e) { } }
    }
    if (p.keepPassesAll) { var r = round(); if (r !== passRound) { passRound = r; try { passesAll(true); } catch (e) { } } }
}
// perks on every participant (round-scoped in the game) + the selected hat on every avatar
function passesAll(quiet) {
    PC.at = 0;
    var n = 0;
    parts().forEach(function (x) { try { perks(x.m); n++; } catch (e) { } });
    var h = p.hat !== "None" ? hatAll() : 0;
    if (quiet !== true) notify("Passes for " + n + " players" + (h ? ", hat on " + h : ""));
}
function hatAll() {
    if (p.hat === "None") throw new Error("pick a hat first");
    var prefab = cls("NDSHats").method("PrefabFor").invoke(item("Hat" + p.hat));
    return eachAvatar(function (m) { m.method("set_hat").invoke(prefab); });
}
function givePasses() {
    var S = cls("NDSStore"), owned = S.field("_owned").value, n = 0;
    passNames().forEach(function (nm) { try { owned.method("Add").invoke(item(nm)); n++; } catch (e) { log("pass " + nm + ": " + e); } });
    ["Balloon", "Push", "DeathExplosion", "SnowballGun", "Taser"].forEach(function (nm) { try { S.method("SetEnabled").invoke(item(nm), true); } catch (e) { } });
    S.method("SaveLocal").invoke();
    try { var ch = S.field("Changed").value; if (objOk(ch)) ch.method("Invoke").invoke(); } catch (e) { }
    notify("Passes given: " + n + " (saved)");
}
// persistent scores: re-applied every second while on
var keepAt = 0;
function keepStep() {
    if (Date.now() - keepAt < 1000) return;
    keepAt = Date.now();
    if (p.keepWins) { try { var pm = myPart(); if (Number(pm.method("get_wins").invoke()) !== p.wins) setWins(true); } catch (e) { } }
    if (p.keepWinsAll || p.keepArcadeAll) { PC.at = 0; parts().forEach(function (x) {
        try { if (p.keepWinsAll && Number(x.m.method("get_wins").invoke()) !== p.wins) x.m.method("set_wins").invoke(p.wins); } catch (e) { }
        if (p.keepArcadeAll) ARCADE.forEach(function (g) { try { if (Number(x.m.method("get_best" + g).invoke()) !== p.arcadeScore) x.m.method("set_best" + g).invoke(p.arcadeScore); } catch (e) { } });
    }); }
    if (p.keepArcade && !p.keepArcadeAll) { try { var me2 = myPart(); ARCADE.forEach(function (g) { if (Number(me2.method("get_best" + g).invoke()) !== p.arcadeScore) setBest(g); }); } catch (e) { } }
}
// auto host + round start action
var hostAt = 0, lastState = -1;
var ONSTART = { "Fling Everyone": "fling", "Zap Everyone": "zap", "Explode Everyone": "boom", "Pull Everyone To Me": "pull" };
function hostStep() {
    var gm = GM();
    if (p.autoHost && Date.now() - hostAt > 3000) { hostAt = Date.now(); if (!gm.method("get_IsHost").invoke()) { try { becomeHost(true); } catch (e) { } } }
    var st = ev(gm.method("get_State").invoke());
    if (st !== lastState) {
        if (st === 4 && lastState !== -1 && ONSTART[p.onStart]) { var all = p.allTargets; p.allTargets = true; try { hit(ONSTART[p.onStart], true); } catch (e) { } p.allTargets = all; }
        lastState = st;
    }
}
// local disaster spawner: build a context like the game does and run the disaster prefab on this headset
var SPAWNED = [];
function spawnDisaster(idx) {
    var i = typeof idx === "number" ? idx : DIS_NAMES.indexOf(p.spawnDis);
    if (i < 1) throw new Error("pick a disaster first");
    var gm = GM(), cfg = gm.field("config").value, def = cfg.method("GetDisaster").invoke(i - 1);
    var map = cls("NDSMap").method("get_Current").invoke();
    if (!uAlive(map)) throw new Error("be on a map (not the lobby)");
    var prefab = def.field("prefab").value;
    if (!uAlive(prefab)) throw new Error("that disaster has no prefab");
    var ctx = cls("NDSDisasterContext").new();
    ctx.field("Definition").value = def; ctx.field("Map").value = map; ctx.field("Config").value = cfg;
    ctx.field("RoundId").value = round(); ctx.field("Seed").value = Math.floor(Math.random() * 1e9);
    ctx.field("StartTime").value = now(); ctx.field("Duration").value = p.spawnDur; ctx.field("Secondary").value = true;
    var O = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Object");
    var inst2 = O.methods.filter(function (m) { return m.name === "Instantiate" && !m.isGeneric && m.parameterCount === 2 && m.parameters[1].type.name === "UnityEngine.Transform"; })[0];
    var d = inst2.invoke(prefab, gm.field("disasterParent").value);
    d.method("Begin").invoke(ctx);
    SPAWNED.push(d);
    notify("Spawned " + DIS_NAMES[i]);
}
function clearSpawned() {
    var O = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Object"), n = 0;
    SPAWNED.forEach(function (d) { if (!uAlive(d)) return; try { d.method("End").invoke(); } catch (e) { } try { O.method("Destroy", 1).invoke(d.method("get_gameObject").invoke()); n++; } catch (e) { } });
    SPAWNED = [];
    notify("Removed " + n);
}
function reviveMe() {
    var pm = myPart();
    pm.method("set_alive").invoke(true);
    LP().method("Heal").invoke(1000);
    notify("Revived (others may still see you dead)");
}
// bots: extra NDSParticipantModel records under unused client ids, synced through the room's participants dictionary
var BOTS = [], BOT_BASE = 9000;
function addBots() {
    var rs = RS(), used = {};
    parts().forEach(function (x) { used[x.id] = 1; });
    var made = 0;
    for (var id = BOT_BASE; made < p.botCount && id < BOT_BASE + 500; id++) {
        if (used[id] || BOTS.indexOf(id) >= 0) continue;
        var nm = (p.botName || "Bot") + " " + (BOTS.length + 1);
        var pm = rs.method("GetOrCreateLocalParticipant").invoke(id, Il2Cpp.string(nm), p.botWins);
        if (!objOk(pm)) break;
        pm.method("set_roundId").invoke(Number(GM().method("get_RoundId").invoke()));
        pm.method("set_alive").invoke(true);
        BOTS.push(id); made++;
    }
    PC.at = 0;
    notify("Added " + made + " bots");
}
function removeBots() {
    var rs = RS(), n = BOTS.length;
    BOTS.forEach(function (id) { try { rs.method("RemoveParticipant").invoke(id); } catch (e) { } });
    BOTS = []; PC.at = 0;
    notify("Removed " + n + " bots");
}

function becomeHost() {
    var ha = inst("NDSHostAuthority");
    if (!ha) throw new Error("no host authority yet");
    var quiet = arguments[0] === true;
    var hm = ha.method("get_model").invoke();
    hm.method("RequestOwnership", 1).invoke(false);
    hm.method("set_hostClientID").invoke(me());
    if (!quiet) notify("You are host");
}

// ------------------------------------------------------------------------------------------
// movement (murder_mystery.js fly / hover / speed on PlayerMultiplayer + VRRigidBodyLocomotion)
// ------------------------------------------------------------------------------------------
var saved = null, flyState = null, speedOrig = null, jumpOrig = null, clipOn = false;
function player() { var pl = LP().method("get_Player").invoke(); return uAlive(pl) ? pl : null; }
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
        if (p.jump) {
            if (jumpOrig === null) jumpOrig = { b: Number(loco.field("gorillaJumpBoost").value), m: Number(loco.field("gorillaJumpMax").value), u: Number(loco.field("gorillaJumpMaxUp").value) };
            loco.field("gorillaJumpBoost").value = jumpOrig.b * p.jumpMul;
            loco.field("gorillaJumpMax").value = jumpOrig.m * p.jumpMul;
            loco.field("gorillaJumpMaxUp").value = jumpOrig.u * p.jumpMul;
        } else if (jumpOrig !== null) {
            loco.field("gorillaJumpBoost").value = jumpOrig.b; loco.field("gorillaJumpMax").value = jumpOrig.m; loco.field("gorillaJumpMaxUp").value = jumpOrig.u;
            jumpOrig = null;
        }
    }
    if (!!p.noclip !== clipOn) { clipOn = !!p.noclip; LP().method("SetCollider").invoke(!clipOn); }
}
function moveOff() { p.fly = p.hover = p.speed = p.jump = p.noclip = false; try { moveStep(); } catch (e) { } }
function tp(pos) { LP().method("Teleport").invoke(v3(pos)); }
function headOf(id) {
    var av = GM().method("GetAvatar").invoke(id);
    var h = uAlive(av) ? av.method("get_head").invoke() : null;
    if (!uAlive(h)) throw new Error("can't see " + nameOf(id));
    return X(h.method("get_position").invoke());
}
function tpToId(id) {
    var pos = headOf(id);
    tp([pos[0] + 0.8, pos[1] - 1.5, pos[2]]);
    notify("Teleported to " + nameOf(id));
}

// ------------------------------------------------------------------------------------------
// other players
// ------------------------------------------------------------------------------------------
function round() { return Number(GM().method("get_RoundId").invoke()); }
function targets() {
    if (!p.allTargets) return [pick()];
    var mid = me(), out = parts().filter(function (x) { return x.id !== mid && BOTS.indexOf(x.id) < 0; }).map(function (x) { return x.id; });
    if (!out.length) throw new Error("nobody else in the room");
    return out;
}
// NDSPlayerEventsSync.Send(type, target, position, vector, roundId): the same channel the game's push / taser / snowball use
function evt(type, id, pos, vec) {
    var s = inst("NDSPlayerEventsSync");
    if (!s) throw new Error("no event sync yet");
    return !!s.method("Send").invoke(cls("NDSPlayerEventType").field(type).value, id, v3(pos), v3(vec), round());
}
function hitOne(kind, id) {
    var pos = headOf(id), F = p.flingForce;
    if (kind === "fling") return evt("Push", id, pos, [Math.random() * 4 - 2, F, Math.random() * 4 - 2]);
    if (kind === "pull") { var m = X(LP().method("get_HeadPosition").invoke()), d = [m[0] - pos[0], m[1] - pos[1], m[2] - pos[2]], l = Math.hypot(d[0], d[1], d[2]) || 1;
        return evt("Push", id, pos, [d[0] / l * F, d[1] / l * F + 3, d[2] / l * F]); }
    if (kind === "zap") return evt("Zap", id, pos, [0, 0, 0]);
    if (kind === "boom") return evt("DeathExplosion", id, pos, [0, 1, 0]);
    if (kind === "snow") return evt("SnowballHit", id, pos, [0, F * 0.3, 0]);
    if (kind === "punch") return evt("Punch", id, pos, [0, F * 0.3, F * 0.3]);
}
function hit(kind, quiet) {
    var ids = targets(), n = 0;
    ids.forEach(function (id) { try { if (hitOne(kind, id) !== false) n++; } catch (e) { if (!quiet) log(kind + " " + id + ": " + e); } });
    if (!quiet) notify(kind + ": sent to " + n + "/" + ids.length);
}
var LOOP = { "Fling Up": "fling", "Pull To Me": "pull", "Zap": "zap", "Explode": "boom", "Snowball": "snow" }, loopAt = 0;
function loopStep() {
    var k = LOOP[p.loopWhat];
    if (!k || Date.now() - loopAt < Math.max(100, p.loopMs)) return;
    loopAt = Date.now();
    hit(k, true);
}
function board(fn, what) {
    PC.at = 0;
    var ids = targets(), n = 0;
    ids.forEach(function (id) { var pm = RS().method("GetParticipant").invoke(id); if (objOk(pm)) { fn(pm); n++; } });
    notify(what + " (" + n + "/" + ids.length + ")");
}
function perks(pm) {
    var r = round();
    pm.method("set_canPush").invoke(true);
    pm.method("set_canTase").invoke(true);
    pm.method("set_deathExplosion").invoke(true);
    pm.method("set_balloonRound").invoke(r);
    pm.method("set_snowballRound").invoke(r);
}
function blast(pos) {
    var d = inst("NDSDestructionSync");
    if (!d) throw new Error("no destruction sync on this map");
    if (!d.method("get_CanSend").invoke()) throw new Error("host only (Become Host first)");
    d.method("SendExplosion").invoke(round(), v3(pos), p.blastRadius, p.blastForce, v3([0, 1, 0]));
    notify("Boom");
}

// ------------------------------------------------------------------------------------------
// powerups: NDSItems / NDSSnowballs tunables, originals restored when off (per instance, new scene = fresh values)
// ------------------------------------------------------------------------------------------
var PW = function () { return p.powers; }, NC = function () { return p.noCool; }, IA = function () { return p.infAmmo; };
var mul = function (o) { return o * p.powerMul; }, zero = function () { return 0; }, lots = function () { return 999; };
var CFG = function () { var g = inst("NDSGameManager"); return g ? g.field("config").value : null; };
var ENV = function () { var e = cls("NDSEnvironment"), o = null; try { o = Il2Cpp.gc.choose(e)[0] || null; } catch (x) { } return o; };
var envObj = null, envAt = 0;
function envInst() { if (Date.now() - envAt > 5000 || (envObj && !uAlive(envObj))) { envAt = Date.now(); envObj = ENV(); } return envObj; }
var ES = function () { return p.envSafe; }, RT = function () { return p.roundTime; }, rmul = function (o) { return o * p.roundMul; };
var TUNES = [
    ["NDSItems", "pushStrength", PW, mul], ["NDSItems", "pushLift", PW, mul], ["NDSItems", "pushReach", PW, mul],
    ["NDSItems", "zapRange", PW, mul], ["NDSItems", "zapStun", PW, mul], ["NDSItems", "zapAim", PW, mul],
    ["NDSItems", "explosionRadius", PW, mul], ["NDSItems", "explosionForce", PW, mul], ["NDSItems", "explosionKnock", PW, mul],
    ["NDSSnowballs", "knock", PW, mul], ["NDSSnowballs", "lift", PW, mul], ["NDSSnowballs", "radius", PW, mul],
    ["NDSItems", "pushCooldown", NC, zero], ["NDSItems", "zapCooldown", NC, zero], ["NDSItems", "appleCooldown", NC, zero], ["NDSSnowballs", "cooldown", NC, zero],
    ["NDSItems", "applesPerRound", IA, lots], ["NDSSnowballs", "shotsPerRound", IA, lots],
    [envInst, "airSeconds", ES, function () { return 99999; }, "env"], [envInst, "drownDamagePerSecond", ES, zero, "env"],
    [CFG, "minPlayers", function () { return p.soloStart; }, function () { return 1; }, "cfg"],
    [CFG, "comboChance", function () { return p.alwaysCombo; }, function () { return 1; }, "cfg"],
    [CFG, "roundDuration", RT, rmul, "cfg"], [CFG, "intermissionDuration", RT, rmul, "cfg"], [CFG, "preDisasterDuration", RT, rmul, "cfg"],
].map(function (t) { return { c: t[0], f: t[1], on: t[2], v: t[3], k: t[4] || t[0], orig: null, h: null }; });
var tuneAt = 0;
function tuneStep() {
    if (Date.now() - tuneAt < 300) return;
    tuneAt = Date.now();
    var objs = {};
    TUNES.forEach(function (t) {
        var o = objs[t.k] !== undefined ? objs[t.k] : (objs[t.k] = (typeof t.c === "function" ? t.c() : inst(t.c)));
        if (!o) { t.orig = null; return; }
        if (t.h && !t.h.equals(o.handle)) t.orig = null;   // scene reloaded: new object, old original is meaningless
        var fl = o.field(t.f), want = false;
        try { want = !!t.on(); } catch (e) { }
        if (want) { if (t.orig === null) { t.orig = Number(fl.value); t.h = o.handle; } fl.value = t.v(t.orig); }
        else if (t.orig !== null) { fl.value = t.orig; t.orig = null; }
    });
    if (p.infAmmo && objs.NDSSnowballs && Number(objs.NDSSnowballs.field("_left").value) < 50) objs.NDSSnowballs.field("_left").value = 99;
    if (p.infAmmo && objs.NDSItems) objs.NDSItems.field("_applesEaten").value = 0;
}
function tuneOff() { p.powers = p.noCool = p.infAmmo = p.envSafe = p.soloStart = p.alwaysCombo = p.roundTime = false; tuneAt = 0; try { tuneStep(); } catch (e) { } }

// ------------------------------------------------------------------------------------------
// status
// ------------------------------------------------------------------------------------------
var HP = [], hpAt = 0, ready = false;
function hpStep() {
    if (Date.now() - hpAt < 250) return;
    hpAt = Date.now();
    HP.push(Number(LP().method("get_Health").invoke()));
    if (HP.length > 120) HP.shift();
}
function defName(d) { return objOk(d) ? cstr(d.field("displayName").value) : "-"; }
function statusLine() {
    if (!ready) return "not in a room";
    var gm = GM(), st = ev(gm.method("get_State").invoke());
    var dis = defName(gm.method("get_CurrentDisaster").invoke()), dis2 = gm.method("get_CurrentSecondDisaster").invoke();
    return (STATES[st] || st) + " | " + Math.max(0, Number(gm.method("get_PhaseTimeRemaining").invoke())).toFixed(0) + " s | map " + defName(gm.method("get_CurrentMap").invoke()) +
        " | " + dis + (objOk(dis2) ? " + " + defName(dis2) : "") + " | round " + gm.method("get_RoundId").invoke();
}

var listAt = 0;
onFrame(function () {
    var gm = inst("NDSGameManager"), rs = gm ? inst("NDSRoundSync") : null;
    ready = !!(gm && rs && rs.method("get_HasModel").invoke() && gm.method("get_Connected").invoke());
    replSync();
    safe("move", moveStep);
    safe("hp", hpStep);
    safe("powerups", tuneStep);
    if (!ready) return;
    safe("loop", loopStep);
    safe("keep", keepStep);
    safe("pass", passStep);
    safe("names", nameStep);
    safe("host", hostStep);
    safe("lists", fillStatic);
    if (Date.now() - listAt > 1000) { listAt = Date.now(); safe("players", refreshPlayers); }
});

tab(function (u) {
    u.separator();
    u.text("STATUS");
    if (!ready) { u.text("waiting for the game / a room..."); return; }
    try {
        var gm = GM(), ha = inst("NDSHostAuthority"), hid = ha ? Number(ha.method("get_HostClientID").invoke()) : -1;
        var alive = parts().filter(function (x) { return x.alive; }).length;
        u.text(statusLine());
        u.text("you: #" + me() + "  |  health " + Number(LP().method("get_Health").invoke()).toFixed(0) + (gm.method("get_IsHost").invoke() ? "  (HOST)" : "  |  host: " + nameOf(hid)));
        u.text("players: " + PC.list.length + "  |  alive: " + alive + "  |  picks " + cls("NDSStore").method("get_Picks").invoke() + "  stacks " + cls("NDSStore").method("get_Stacks").invoke());
    } catch (e) { u.text("status: " + e); }
});

onDisable(function () {
    moveOff();
    replOff();
    tuneOff();
    if (SPAWNED.length) try { clearSpawned(); } catch (e) { }
    if (BOTS.length) try { removeBots(); } catch (e) { }
});

log("natural disaster survival plugin loaded");

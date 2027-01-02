// game: com.larptastic.OGScaryBaboon
"use strict";
/*
 * scary_baboon.js v1.6 - Scary Baboon plugin for the universal menu.
 * Checked against Dumps/baboon/out.cs (1.8.5) with tests/scary_baboon.mjs. Untested on device.
 *
 *   Survive   God Mode: no damage + no death (HealthSystem, BaboonHealthController, DeathController,
 *             JumpscareController.OnPlayerDied, KillTP, EliminateManager, kill volumes), Heal, No Jumpscare
 *   Spawn     NetworkedObjectPool.InstantiateObject: J0ker client presets (guns, effects, sounds, monsters,
 *             rigs) or any ID from the game's spawn pool (searchable), button or hold A; spawner no-cooldown
 *   Rooms     Open Staff (hides the "Mod" blocker, from J0ker client), secret doors/rooms, toggle all doors
 *   Player    platforms (grips), noclip, ghost (stop syncing your rig), nickname, color + RGB (PlayerAvatarAppearance)
 *   v1.4     monsters: freeze, ignore me, bring, force state (dance/stun/slip/zap/trap), kill boss;
 *            survive: extra lives, pet protection, safe zone, health pack, respawn, anti slow;
 *            movement: size, gravity, teleport gun, checkpoint, wall walk, turn speed, fling;
 *            ESP: monsters, players, collectibles, ore, secret areas, glass bridge; RLGL light readout;
 *            world: full bright, flashlight boost; fun: spawn gun, rain items, item magnet
 *   v1.5     networked size: game's own scaler (LocomotionScaleController.SetCurrentScale, what grow/shrink items use),
 *            RPC_SetArmScale to everyone (BaboonPlayerEffectController), and your NetworkPlayer root scale
 *   v1.6     fixed for game 1.8.5, everything goes back when switched off, survives map changes, far less work per frame.
 *            New: monster warning, stick walk, objectives + items ESP, names, lines, head light, teleport to objective
 * Not ported from the J0ker client: Crash All, Destroy All, Rig Spam (they wreck other people's game).
 *   Movement  speed / jump / arm length (GorillaLocomotion.Player fields), Fly (right trigger)
 *   Teleport  up (unstuck), to nearest monster
 *   Info      nearest monster distance in the tab
 */

var input = ui.input;

// prefab IDs used by the J0ker client (scarybaboonmod.ts), may be renamed in newer builds - check the pool list
var PRESETS = ["SMGCommon", "ShotgunCommon", "ScarCommon", "GrenadeLauncherCommon", "PistolCommon", "SniperCommon",
    "Flare", "Lighting", "BigExplosion", "Confetti", "AMacrena", "Fein", "ladyhear", "TylerTheCreator", "TectAudio",
    "Splash", "ImBoutaBombThisPlane", "monsters/BigLarry", "monsters/MeatMan", "RagdollV2", "BaboonFighterNetwork",
    "BaboonMiner", "BaboonFling"];

var p = props([
    { type: "label", label: "Survive" },
    { type: "bool", key: "god", label: "God Mode", default: false, desc: "no damage and no death: blocks kills, kill teleports, eliminations and kill zones" },
    { type: "button", label: "Heal", onClick: function () { run(heal); } },
    { type: "bool", key: "noScare", label: "No Jumpscare", default: false, desc: "skips the jumpscare screen (visual only)" },

    { type: "bool", key: "extraLives", label: "Infinite Extra Lives", default: false, desc: "keeps the extra-life and pet-protection flags on. dying still uses up real ones you have" },
    { type: "bool", key: "safeZone", label: "Always In Safe Zone", default: false, desc: "game treats you as inside a safe zone (no damage, AI won't target)" },
    { type: "bool", key: "hpPack", label: "No Health Pack Cooldown", default: false },
    { type: "button", label: "Use Health Pack", onClick: function () { run(useHealthPack); } },
    { type: "button", label: "Respawn", onClick: function () { run(function () { C.Respawn.method("TP", 0).invoke(); }); } },
    { type: "bool", key: "antiSlow", label: "Anti Slow / Anti Stun", default: false, desc: "no slowdowns, and your hands never get locked" },

    { type: "label", label: "Monsters (most need master)" },
    { type: "bool", key: "freezeMon", label: "Freeze Monsters", default: false, desc: "stops monster AI, only works when you're host" },
    { type: "bool", key: "ignoreMe", label: "Monsters Ignore Me", default: false, desc: "monsters don't pick you as a target. the newer ones only listen when you're host" },
    { type: "button", label: "Bring Monsters To Me", onClick: function () { run(bringMonsters); } },
    { type: "select", key: "monState", label: "Force State", options: ["DanceSpazState", "StunnedState", "SlipState", "ZappedState", "TrappedState", "KnockbackState", "ReturnHomeState"], default: "DanceSpazState" },
    { type: "button", label: "Force State On All Monsters", onClick: function () { run(forceMonState); } },
    { type: "button", label: "Kill Boss", onClick: function () { run(killBoss); } },

    { type: "bool", key: "warn", label: "Monster Warning", default: false, desc: "pops up a message when a monster gets close" },
    { type: "float", key: "warnDist", label: "Warning Distance (m)", min: 5, max: 60, default: 20, decimals: 0 },

    { type: "label", label: "Movement" },
    { type: "bool", key: "speedOn", label: "Speed Boost", default: false },
    { type: "float", key: "speedMul", label: "Speed Multiplier", min: 1, max: 5, default: 1.6, decimals: 1 },
    { type: "bool", key: "jumpOn", label: "Super Jump", default: false },
    { type: "float", key: "jumpMul", label: "Jump Multiplier", min: 1, max: 6, default: 2, decimals: 1 },
    { type: "bool", key: "armsOn", label: "Long Arms", default: false },
    { type: "float", key: "armsMul", label: "Arm Multiplier", min: 1, max: 3, default: 1.5, decimals: 1 },
    { type: "bool", key: "fly", label: "Fly (hold right trigger)", default: false },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 2, max: 30, default: 10, decimals: 0 },
    { type: "bool", key: "stick", label: "Stick Walk", default: false, desc: "left stick walks you around" },
    { type: "float", key: "stickSpeed", label: "Stick Walk Speed", min: 1, max: 15, default: 5, decimals: 0 },

    { type: "bool", key: "sizeOn", label: "Size Changer", default: false },
    { type: "float", key: "size", label: "Size", min: 0.2, max: 5, default: 1, decimals: 2 },
    { type: "bool", key: "sizeNet", label: "Networked Size", default: true, desc: "goes through the game's grow/shrink system + arm scale RPC so others see it" },
    { type: "bool", key: "gravOn", label: "Custom Gravity", default: false },
    { type: "float", key: "grav", label: "Gravity (1 = normal)", min: 0, max: 1, default: 0.3, decimals: 2 },
    { type: "bool", key: "tpGun", label: "Teleport Gun", default: false, desc: "hold right grip to aim, pull right trigger to teleport" },
    { type: "button", label: "Save Checkpoint", onClick: function () { run(function () { checkpoint = myPos(); notify(checkpoint ? "Checkpoint saved" : "No position"); }); } },
    { type: "button", label: "Load Checkpoint", onClick: function () { run(function () { if (checkpoint) tp(checkpoint); else notify("No checkpoint"); }); } },
    { type: "bool", key: "wallWalk", label: "Wall Walk", default: false, desc: "touching a wall with a hand sticks you to it" },
    { type: "float", key: "turnSpeed", label: "Turn Speed (deg/s)", min: 30, max: 720, default: 180, decimals: 0 },
    { type: "button", label: "Apply Turn Speed", onClick: function () { run(setTurn); } },
    { type: "float", key: "flingPow", label: "Fling Power", min: 5, max: 60, default: 20, decimals: 0 },
    { type: "button", label: "Fling Me", onClick: function () { run(flingSelf); } },
    { type: "bool", key: "plats", label: "Platforms (grips)", default: false, desc: "hold a grip to stand on a platform under that hand" },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "turns off map mesh colliders, use with Fly" },

    { type: "label", label: "Spawn" },
    { type: "select", key: "spawnSrc", label: "Source", options: ["Preset", "Pool list"], default: "Preset", desc: "everyone in the room sees what you spawn" },
    { type: "select", key: "preset", label: "Preset", options: PRESETS, default: PRESETS[0] },
    { type: "text", key: "search", label: "Pool search", default: "", desc: "filters the pool list (e.g. gun, monster, sound)" },
    { type: "int", key: "spawnIdx", label: "Pool item #", min: 0, max: 400, default: 0, desc: "the tab shows the name for this number" },
    { type: "button", label: "Refresh Pool List", onClick: function () { run(refreshKeys); } },
    { type: "int", key: "spawnCount", label: "Amount", min: 1, max: 10, default: 1 },
    { type: "button", label: "Spawn At Right Hand", onClick: function () { run(spawnItem); } },
    { type: "bool", key: "spawnGun", label: "Spawn Gun", default: false, desc: "hold right grip to aim, pull right trigger to spawn there" },
    { type: "button", label: "Rain Items", onClick: function () { run(rainItems); } },
    { type: "bool", key: "magnet", label: "Item Magnet", default: false, desc: "pulls grabbable items within 8m to your right hand" },
    { type: "bool", key: "holdSpawn", label: "Hold A To Spawn", default: false, desc: "spawns the selected item every 0.3s while A is held" },
    { type: "bool", key: "noSpawnCd", label: "No Spawner Cooldown", default: false, desc: "map item spawners refill instantly" },

    { type: "label", label: "ESP (through walls)" },
    { type: "bool", key: "espMon", label: "Monsters", default: false },
    { type: "bool", key: "espPlr", label: "Players", default: false },
    { type: "bool", key: "espCol", label: "Collectibles / Eggs", default: false },
    { type: "bool", key: "espOre", label: "Ore", default: false },
    { type: "bool", key: "espSecret", label: "Secret Areas", default: false },
    { type: "bool", key: "glassEsp", label: "Glass Bridge (green safe / red breaks)", default: false },
    { type: "bool", key: "espGoal", label: "Objectives", default: false, desc: "what the map still wants from you: keys, cranks, levers" },
    { type: "bool", key: "espItem", label: "Items", default: false, desc: "things you can grab within 40m" },
    { type: "bool", key: "espNames", label: "Names And Distance", default: false, desc: "text above everything the switches here show" },
    { type: "bool", key: "espLine", label: "Lines", default: false, desc: "a line from you to everything the switches here show" },
    { type: "button", label: "Teleport To Nearest Objective", onClick: function () { run(tpGoal); } },
    { type: "button", label: "Teleport To Nearest Secret Area", onClick: function () { run(tpSecret); } },

    { type: "label", label: "World" },
    { type: "bool", key: "bright", label: "Full Bright / No Fog", default: false, desc: "also fixes Lights Out" },
    { type: "bool", key: "flash", label: "Flashlight Boost", default: false },
    { type: "bool", key: "headLight", label: "Head Light", default: false, desc: "a light on your head, only you see it" },
    { type: "float", key: "headPow", label: "Head Light Power", min: 0.5, max: 10, default: 3, decimals: 1 },

    { type: "label", label: "Rooms / Doors" },
    { type: "button", label: "Open Staff", onClick: function () { run(openStaff); } },
    { type: "button", label: "Open Secret Doors", onClick: function () { run(openSecretDoors); } },
    { type: "button", label: "Reveal Secret Rooms", onClick: function () { run(revealRooms); } },
    { type: "button", label: "Toggle All Doors", onClick: function () { run(toggleDoors); } },

    { type: "label", label: "Player" },
    { type: "button", label: "Set Master", onClick: function () { run(setMaster); } },
    { type: "bool", key: "ghost", label: "Ghost Monkey", default: false, desc: "stops syncing your rig, others see you frozen" },
    { type: "text", key: "nick", label: "Name", default: "J0kerModZ" },
    { type: "button", label: "Set Name", onClick: function () { run(setName); } },
    { type: "float", key: "colR", label: "Color R", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "colG", label: "Color G", min: 0, max: 1, default: 0.5, decimals: 2 },
    { type: "float", key: "colB", label: "Color B", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "button", label: "Apply Color", onClick: function () { run(function () { setColor(p.colR, p.colG, p.colB); }); } },
    { type: "bool", key: "rgb", label: "RGB", default: false, desc: "cycles your color. others see a new one every 5 seconds, that's the game's own limit" },

    { type: "label", label: "Teleport" },
    { type: "button", label: "Teleport Up (unstuck)", onClick: function () { run(function () { var q = myPos(); if (q) tp([q[0], q[1] + 4, q[2]]); }); } },
    { type: "button", label: "Teleport To Nearest Monster", onClick: function () { run(tpMonster); } },
]);

var C = {}, ready = false, missed = [], keys = [], findAllM = null;

// ---------------------------------------------------------------- helpers
function run(fn) { try { fn(); } catch (e) { log("error: " + e); notify("Failed, see log"); } }
function safe(fn) { try { return fn(); } catch (e) { return null; } }
function nn(o) { return !!o && !o.isNull(); }
// a destroyed Unity object isn't null for C#, only its native pointer is gone
function alive(o) { return nn(o) && !o.field("m_CachedPtr").value.isNull(); }
// C# can't see what JS keeps, so anything kept longer than one call gets a handle
function hold(o) { return o.ref(false); }
function drop(h) { try { h.free(); } catch (e) { } }
function idOf(o) { return o.handle.toString(); }
function str(s) { return nn(s) ? s.content || "" : ""; }
function nameOf(o) { return str(o.method("get_name", 0).invoke()).replace(/\(Clone\)/g, "").trim(); }
function num(e) { return typeof e === "object" ? e.field("value__").value : e; }       // enums come back boxed
function findClassAny(name) {
    var a = Il2Cpp.domain.assemblies;
    for (var i = 0; i < a.length; i++) { try { var c = a[i].image.tryClass(name); if (c) return c; } catch (e) { } }
    return null;
}
function bindTo(m, o) { return typeof m.bind === "function" ? m.bind(o) : m.withHolder(o); }
function wrap(m, before) {
    return function () {
        try { var r = before(this, arguments); if (r) return r.value; } catch (e) { }
        var b = m.isStatic ? m : bindTo(m, this);
        return b.invoke.apply(b, arguments);
    };
}
function hook(cls, name, argc, before) {
    var m = cls ? cls.tryMethod(name, argc) : null;
    if (!m) { missed.push((cls ? cls.name : "?") + "." + name); return; }
    m.implementation = wrap(m, before);
}
function hookAll(cls, name, before) {
    if (!cls) { missed.push("?." + name); return; }
    var n = 0;
    cls.methods.forEach(function (m) {
        if (m.name !== name) return;
        n++;
        m.implementation = wrap(m, before);
    });
    if (!n) missed.push(cls.name + "." + name);
}
// for what the game calls every frame: the hook is only in while its switch is on
var gates = [];
function gated(key, cls, name, argc, before) {
    var m = cls ? cls.tryMethod(name, argc) : null;
    if (!m) { missed.push((cls ? cls.name : "?") + "." + name); return; }
    gates.push({ key: key, m: m, before: before, on: false });
}
function gateStep() {
    gates.forEach(function (g) {
        var want = !!p[g.key]; if (want === g.on) return;
        g.on = want;
        try { if (want) g.m.implementation = wrap(g.m, g.before); else g.m.revert(); } catch (e) { log("hook " + g.m.name + ": " + e); }
    });
}
function allOf(cls) {
    var out = []; if (!cls) return out;
    if (findAllM) { try { var a = findAllM.invoke(cls.type.object); for (var i = 0; i < a.length; i++) { var o = a.get(i); if (alive(o)) out.push(o); } return out; } catch (e) { } }
    try { Il2Cpp.gc.choose(cls).forEach(function (o) { if (alive(o)) out.push(o); }); } catch (e) { }
    return out;
}
// lists of { o: object, t: its transform, name } that are looked up again after ms
var lists = {};
function item(o, name, t) { return { o: o, t: t || o.method("get_transform", 0).invoke(), name: name || "" }; }
function live(x) { return alive(x.o) && alive(x.t); }
function cached(key, ms, make) {
    var l = lists[key], now = Date.now();
    if (l && now - l.at < ms) return l.v.filter(live);
    var v = safe(make) || [], hs = [];
    v.forEach(function (x) { hs.push(hold(x.o), hold(x.t)); });
    if (l) l.hs.forEach(drop);
    lists[key] = { at: now, v: v, hs: hs };
    return v;
}
function vec3(x, y, z) { var b = Memory.alloc(12); b.writeFloat(x); b.add(4).writeFloat(y); b.add(8).writeFloat(z); return new Il2Cpp.ValueType(b, C.Vec3.type); }
function readV3(v) { return [v.handle.readFloat(), v.handle.add(4).readFloat(), v.handle.add(8).readFloat()]; }
function rgba(v) { return readV3(v).concat(v.handle.add(12).readFloat()); }
function posOf(t) { try { return readV3(t.method("get_position", 0).invoke()); } catch (e) { return null; } }
function dist(a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return Math.sqrt(x * x + y * y + z * z); }

function player() {
    try { var pl = C.Player.method("get_Instance").invoke(); if (alive(pl)) return pl; } catch (e) { }
    return null;
}
function rb() { var pl = player(); if (!pl) return null; var r = pl.field("playerRigidBody").value; return alive(r) ? r : null; }
function myPos() { var r = rb(); return r ? readV3(r.method("get_position", 0).invoke()) : null; }
function camT() { var c = C.Camera.method("get_main", 0).invoke(); return alive(c) ? c.method("get_transform", 0).invoke() : null; }
function tp(pos) {
    var pl = player(); if (!pl) { notify("Player not found"); return; }
    var v = vec3(pos[0], pos[1], pos[2]);
    try { pl.method("get_transform", 0).invoke().method("set_position", 1).invoke(v); } catch (e) { }
    var r = rb(); if (r) { r.method("set_position", 1).invoke(v); r.method("set_velocity", 1).invoke(vec3(0, 0, 0)); }
    safe(function () { pl.method("ResetLocomotionTracking", 0).invoke(); });     // or your hands drag you back to the old spot
}
function bhcMine(b) { try { var hs = b.field("healthSystem").value; return !nn(hs) || isMine(hs); } catch (e) { return true; } }
function isMine(hs) { try { return !!hs.method("get_IsObjectMine", 0).invoke(); } catch (e) { return false; } }
function nearest(list) {
    var me = myPos(), best = null; if (!me) return null;
    list.forEach(function (x) { var q = posOf(x.t); if (!q) return; var d = dist(me, q); if (!best || d < best.d) best = { pos: q, d: d, name: x.name }; });
    return best;
}

// ---------------------------------------------------------------- features
function heal() {
    var hs = myHS();
    if (hs) hs.method("ResetHealth", 0).invoke();
    notify(hs ? "Healed" : "Your health not found");
}

// the game's own MonsterContainer only lists what was there when the map loaded
function monsters() {
    return cached("mon", 1000, function () {
        var out = [], seen = {};
        function put(o, name) { var x = item(o, name), k = idOf(x.t); if (!seen[k]) { seen[k] = 1; out.push(x); } }
        safe(function () { eachList(C.CupidAI.method("get_ActiveInstances", 0).invoke(), function (a) { if (!alive(a)) return; var id = a.method("get_Identity", 0).invoke(); put(a, (alive(id) && str(id.method("get_DisplayName", 0).invoke())) || nameOf(a)); }); });
        safe(function () { allOf(C.Hub).concat(allOf(C.BossCtl)).forEach(function (a) { put(a, nameOf(a)); }); });
        return out;
    });
}
function players() {
    return cached("plr", 1000, function () {
        var out = [];
        eachList(C.NetPlayer.field("NetworkPlayers").value, function (n) {
            if (!alive(n)) return;
            var pv = n.method("get_photonView", 0).invoke(); if (!alive(pv) || pv.method("get_IsMine", 0).invoke()) return;
            var head = n.field("head").value, who = pv.method("get_Owner", 0).invoke(), mc = comp(n, C.MonPlr);
            var x = item(n, nn(who) ? str(who.method("get_NickName", 0).invoke()) : "", alive(head) ? head : null);
            x.bad = !!mc && !!mc.method("get_IsMonster", 0).invoke();
            out.push(x);
        });
        return out;
    });
}
function nearestMonster() { return nearest(monsters()); }
function tpMonster() { var m = nearestMonster(); if (!m) { notify("No monsters found"); return; } tp([m.pos[0] + 3, m.pos[1] + 1, m.pos[2]]); }
var warned = { t: 0, near: false };
function warnStep(now) {
    if (!p.warn) { warned.near = false; return; }
    if (now - warned.t < 300) return; warned.t = now;
    var m = nearest(monsters().concat(players().filter(function (x) { return x.bad; }))), far = Number(p.warnDist);
    if (m && m.d < far) { if (!warned.near) notify((m.name || "Monster") + " is close, " + m.d.toFixed(0) + " m"); warned.near = true; }
    else if (!m || m.d > far * 1.3) warned.near = false;       // a bit further out, so it doesn't repeat at the edge
}

// ---- spawn (NetworkedObjectPool is the game's IPunPrefabPool, its entries are every spawnable ID)
function refreshKeys() {
    keys = [];
    var pool = C.Pool.method("get_Instance").invoke();
    if (!nn(pool)) { notify("Spawn pool not ready (join a room)"); return; }
    var list = pool.method("get_SpawnEntries", 0).invoke(), n = list.method("get_Count", 0).invoke(), seen = {};
    for (var i = 0; i < n; i++) {
        try { var id = list.method("get_Item", 1).invoke(i).method("get_ID", 0).invoke().content; if (id && !seen[id]) { seen[id] = 1; keys.push(id); } } catch (e) { }
    }
    keys.sort();
    log("pool: " + keys.join(", "));
    notify(keys.length + " spawnable IDs");
}
function filtered() {
    var q = String(p.search || "").toLowerCase();
    return q ? keys.filter(function (k) { return k.toLowerCase().indexOf(q) >= 0; }) : keys;
}
function currentItem() {
    if (p.spawnSrc === "Preset") return p.preset;
    if (!keys.length) refreshKeys();
    return filtered()[p.spawnIdx] || null;
}
function spawnAt(name, pos) {
    var rot = C.Quat.method("get_identity", 0).invoke();
    var m = C.Pool.tryMethod("InstantiateObject", 4);
    var go = m ? m.invoke(Il2Cpp.string(name), pos, rot, false)
               : C.Photon.method("Instantiate", 5).invoke(Il2Cpp.string(name), pos, rot, 0, NULL);
    return nn(go);
}
function handSpot(i) {
    var hand = player().field("rightHandTransform").value;
    var h = posOf(hand), f = readV3(hand.method("get_forward", 0).invoke());
    return vec3(h[0] + f[0] * 0.4, h[1] + 0.1 + i * 0.25, h[2] + f[2] * 0.4);
}
function spawnItem() {
    var name = currentItem(); if (!name) { notify("Nothing selected"); return; }
    if (!player()) return;
    var ok = 0;
    for (var i = 0; i < p.spawnCount; i++) if (spawnAt(name, handSpot(i))) ok++;
    notify(ok ? "Spawned " + name + (ok > 1 ? " x" + ok : "") : "Spawn failed: " + name + " (check the pool list)");
}
function spawnCdStep() {
    allOf(C.GrabSp).forEach(function (o) { try { o.field("alreadySpawned").value = false; o.field("canSpawn").value = true; } catch (e) { } });
    allOf(C.PickSp).forEach(function (o) { try { o.field("_nextSpawnTime").value = 0; } catch (e) { } });
}

// ---- player
var staff = null;       // the blocker we hid, goes back in onDisable
function openStaff() {
    var go = C.GO.method("Find", 1).invoke(Il2Cpp.string("Mod"));
    if (!alive(go)) { notify("Staff blocker not found on this map"); return; }
    if (staff) drop(staff.h);
    staff = { go: go, h: hold(go) };
    go.method("SetActive", 1).invoke(false); notify("Staff room opened (local)");
}
function isMaster() { try { return !!C.Photon.method("get_IsMasterClient", 0).invoke(); } catch (e) { return false; } }
function setMaster() {
    if (isMaster()) { notify("Already master"); return; }
    var ok = C.Photon.method("SetMasterClient", 1).invoke(C.Photon.method("get_LocalPlayer", 0).invoke());
    notify(ok ? "Master requested" : "Set Master refused");
}
function setName() {
    C.Photon.method("set_NickName", 1).invoke(Il2Cpp.string(String(p.nick)));
    var np = localNetPlayer(); if (np) np.method("RefreshNameText", 0).invoke();      // or the tags keep the old name
    notify("Name set");
}
// your own rig's colors: SetColor is what the color buttons in the game call (saves it, 5 s cooldown)
function myLook() {
    var m = C.Players.method("get_Instance").invoke(), l = alive(m) ? m.method("get_LocalPlayer", 0).invoke() : null;
    var a = alive(l) ? l.method("get_AvatarAppearance", 0).invoke() : null;
    return alive(a) ? a : null;
}
function setColor(r, g, b) {
    var a = myLook(); if (!a) { notify("Your rig not found"); return; }
    if (rgb.was) { rgb.was = [Number(r), Number(g), Number(b), 1]; notify("Color set, shows when RGB is off"); return; }
    if (!a.method("get_CanChangeColor", 0).invoke()) { notify("The game only allows a new color every 5 seconds"); return; }
    a.method("SetColor", 1).invoke(mkColor(Number(r), Number(g), Number(b), 1)); notify("Color sent");
}
var rgb = { t: 0, sent: 0, h: 0, was: null };
function paintMe(a, c, send) {
    var col = mkColor(c[0], c[1], c[2], 1);
    a.method("ApplyColor", 1).invoke(col);                     // only on your side, and not saved
    if (!send || !C.Photon.method("get_IsConnectedAndReady", 0).invoke()) return;
    var au = C.Auth.method("get_Instance", 0).invoke();        // the game doesn't let restricted accounts change color
    if (alive(au) && !au.method("get_IsRestricted", 0).invoke()) C.Look.method("PublishColorToPhoton", 1).invoke(col);
}
function rgbStep(now) {
    if (!p.rgb && !rgb.was) return;
    if (p.rgb && now - rgb.t < 250) return;
    rgb.t = now;
    var a = myLook(); if (!a) { if (!p.rgb) rgb.was = null; return; }
    if (!p.rgb) { var back = rgb.was; rgb.was = null; paintMe(a, back, true); return; }
    if (!rgb.was) rgb.was = rgba(a.method("get_PlayerColor", 0).invoke());
    rgb.h = (rgb.h + 0.04) % 1;
    var send = now - rgb.sent >= 5000; if (send) rgb.sent = now;
    paintMe(a, hsv(rgb.h), send);
}
function localNetPlayer() { try { var sp = C.NPS.field("Instance").value; if (!alive(sp)) return null; var np = sp.method("get_LocalPlayer", 0).invoke(); return alive(np) ? np : null; } catch (e) { return null; } }

var plat = [null, null], ghost = { t: 0, id: "" }, holdT = 0;
function layerOf(m) { for (var i = 0; i < 32; i++) if (m >>> i & 1) return i; return 0; }     // the first layer your hands can touch
function platStep() {
    for (var s = 0; s < 2; s++) {
        var held = !!p.plats && !!input.grip(s);
        if (held && !plat[s]) {
            var pl = player(), h = posOf(pl.field(s ? "rightHandTransform" : "leftHandTransform").value);
            var b = plat[s] = mkBox([0.6, 0.4, 1], true);
            b.go.method("set_layer", 1).invoke(layerOf(pl.field("locomotionEnabledLayers").value.field("m_Mask").value));
            place(b, [h[0], h[1] - 0.06, h[2]], [0.3, 0.025, 0.3]);
        } else if (plat[s] && (!held || !alive(plat[s].go))) { toss(plat[s]); plat[s] = null; }       // gone with the old map: a new one next frame
    }
}
function destroy(o) { try { if (alive(o)) C.UObj.method("Destroy", 1).invoke(o); } catch (e) { } }

// noclip: map meshes that were on, by id. the count and the first one tell when a map came or went
var nc = null, ncT = 0;
function noclipStep(now) {
    if (!p.noclip) {
        if (nc) { Object.keys(nc.m).forEach(function (k) { var x = nc.m[k]; safe(function () { if (alive(x.c)) x.c.method("set_enabled", 1).invoke(true); }); drop(x.h); }); nc = null; }
        return;
    }
    if (nc && now - ncT < 2000) return; ncT = now;
    var a = findAllM.invoke(C.MeshCol.type.object), first = a.length ? idOf(a.get(0)) : "";
    if (nc && a.length === nc.n && first === nc.first) return;
    nc = nc || { m: {} }; nc.n = a.length; nc.first = first;
    for (var i = 0; i < a.length; i++) {
        var c = a.get(i), k = idOf(c); if (nc.m[k] && alive(nc.m[k].c)) continue;
        if (!c.method("get_enabled", 0).invoke()) continue;
        if (nc.m[k]) drop(nc.m[k].h);
        nc.m[k] = { c: c, h: hold(c) }; c.method("set_enabled", 1).invoke(false);
    }
}
// a new room gives you a new rig, so look at which one is off
function ghostStep(now) {
    if (!p.ghost && !ghost.id) return;
    if (p.ghost && now - ghost.t < 500) return; ghost.t = now;
    var np = localNetPlayer(), id = np ? idOf(np) : "";
    if (p.ghost) { if (np && id !== ghost.id) { np.method("set_enabled", 1).invoke(false); ghost.id = id; } }
    else { if (np && id === ghost.id) np.method("set_enabled", 1).invoke(true); ghost.id = ""; }
}
function hsv(h) { var i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f; switch (i % 6) { case 0: return [1, f, 0]; case 1: return [q, 1, 0]; case 2: return [0, 1, f]; case 3: return [0, q, 1]; case 4: return [f, 0, 1]; default: return [1, 0, q]; } }

// ---- rooms / doors
function openSecretDoors() {
    var d = allOf(C.SecDoor); d.forEach(function (o) { try { o.method("SetOpen", 2).invoke(true, false); } catch (e) { } });
    notify(d.length + " secret doors opened (local)");
}
function revealRooms() {
    var r = allOf(C.SecRoom); r.forEach(function (o) { try { o.method("SetContentActive", 1).invoke(true); } catch (e) { } });
    notify(r.length + " secret rooms revealed (local)");
}
function toggleDoors() {
    var d = allOf(C.Door); d.forEach(function (o) { try { o.method("ToggleDoor", 0).invoke(); } catch (e) { } });
    notify(d.length + " doors toggled");
}

// speed / jump / arms: times whatever the game has right now. when the game writes its own number that is the new normal, 1 puts it back
var loco = {}, locoKey = "";
function scale(o, name, mul) {
    var f = o.field(name), now = f.value, w = loco[name];
    if (!w) { if (mul === 1) return; w = loco[name] = { base: now }; }
    else if (now !== w.wrote) w.base = now;
    var v = w.base * mul;
    if (now !== v) f.value = v;
    if (mul === 1) delete loco[name]; else w.wrote = f.value;
}
function applyLoco(pl) {
    var key = idOf(pl); if (key !== locoKey) { locoKey = key; loco = {}; }
    scale(pl, "jumpMultiplier", p.jumpOn ? Number(p.jumpMul) : 1);
    scale(pl, "maxJumpSpeed", p.jumpOn ? Number(p.jumpMul) : 1);
    scale(pl, "maxArmLength", p.armsOn ? Number(p.armsMul) : 1);
    scale(pl, "movementSpeedMultiplier", p.speedOn ? Number(p.speedMul) : 1);
}
var turnWas = null;
function writeTurn(pl, a, b) { pl.method("SetTurnSpeed", 1).invoke(a); pl.method("SetSmoothTurnMaxSpeed", 1).invoke(b); }
function setTurn() {
    var pl = player(); if (!pl) { notify("Player not found"); return; }
    if (!turnWas || turnWas.id !== idOf(pl)) turnWas = { id: idOf(pl), a: pl.field("turnSpeed").value, b: pl.field("smoothTurnMaxSpeed").value };
    writeTurn(pl, Number(p.turnSpeed), Number(p.turnSpeed)); notify("Turn speed set");
}

function menuPauses() { return typeof globalThis.__imguiMovementPaused === "function" && globalThis.__imguiMovementPaused(); }
function menuOpen() { return typeof globalThis.__imguiOpen === "function" && globalThis.__imguiOpen(); }
function flyStep() {
    if (!(input.trigger(1) > 0.6)) return;
    var r = rb(), cam = camT(); if (!r || !cam) return;
    var f = readV3(cam.method("get_forward", 0).invoke()), s = Number(p.flySpeed);
    r.method("set_velocity", 1).invoke(vec3(f[0] * s, f[1] * s, f[2] * s));
}
// left stick, turned to where you look: [x, z] for a speed
function walkDir(st, f, s) {
    var l = Math.sqrt(f[0] * f[0] + f[2] * f[2]) || 1, x = f[0] / l, z = f[2] / l;
    return [(x * st[1] + z * st[0]) * s, (z * st[1] - x * st[0]) * s];
}
function stickStep() {
    var st = input.stick(0); if (!st || Math.abs(st[0]) + Math.abs(st[1]) < 0.2) return;
    var r = rb(), cam = camT(); if (!r || !cam) return;
    var d = walkDir(st, readV3(cam.method("get_forward", 0).invoke()), Number(p.stickSpeed));
    r.method("set_velocity", 1).invoke(vec3(d[0], readV3(r.method("get_velocity", 0).invoke())[1], d[1]));
}

// ---------------------------------------------------------------- v1.4 features
var checkpoint = null, frozen = {}, lightOrig = null, flashOrig = {}, gunDot = null, gunHeld = false, glassOrig = {};

function pickM(cls, name, types) {
    if (!cls) return null;
    var ms = cls.methods;
    for (var i = 0; i < ms.length; i++) {
        var m = ms[i]; if (m.name !== name || m.parameterCount !== types.length) continue;
        var ok = true; for (var j = 0; j < types.length; j++) if (m.parameters[j].type.name !== types[j]) { ok = false; break; }
        if (ok) return m;
    }
    return null;
}
function mkColor(r, g, b, a) { var x = Memory.alloc(16); x.writeFloat(r); x.add(4).writeFloat(g); x.add(8).writeFloat(b); x.add(12).writeFloat(a); return new Il2Cpp.ValueType(x, C.Color.type); }
function comp(o, cls) { try { var c = bindTo(C.childM, o).invoke(cls.type.object); return alive(c) ? c : null; } catch (e) { return null; } }
function eachList(list, fn) { if (!nn(list)) return; var n = list.method("get_Count", 0).invoke(); for (var i = 0; i < n; i++) { var o = list.method("get_Item", 1).invoke(i); if (nn(o)) fn(o); } }
function localTarget() { try { var t = C.Tracker.method("get_Instance").invoke(); if (!alive(t)) return null; var lt = t.method("get_LocalTargetablePlayer", 0).invoke(); return alive(lt) ? lt : null; } catch (e) { return null; } }
function myHS() {
    var lt = localTarget(), h = lt ? lt.field("healthSystem").value : null;
    if (alive(h)) return h;
    return allOf(C.Health).filter(isMine)[0] || null;
}

// ---- survive
var surv = { t: 0, life: false, zone: false, zoneWas: false };
function survStep(now) {
    var life = !!p.extraLives, zone = !!p.safeZone, flip = life !== surv.life || zone !== surv.zone;
    if (!flip && !life && !zone && !p.hpPack) return;
    if (now - surv.t < (flip ? 250 : 1000)) return; surv.t = now;
    var hs = myHS(); if (!hs) return;
    if (life || surv.life) {
        var st = life ? null : C.Stats.method("get_Instance").invoke();            // off: back to what you really have
        hs.method("SetHasExtraLives", 1).invoke(life || (alive(st) && !!st.method("HasExtraLives", 0).invoke()));
        hs.method("SetHasPetProtection", 1).invoke(life || (alive(st) && !!st.method("HasPetProtection", 0).invoke()));
    }
    // shortcut: a real safe zone you walked into while this was on counts again once you step out and back in, track SetInSafeZone if that matters
    var inside = !!hs.field("inSafeZone").value;
    if (zone) { if (!surv.zone) surv.zoneWas = inside; if (!inside) { surv.zoneWas = false; hs.method("SetInSafeZone", 1).invoke(true); } }
    else if (surv.zone && !surv.zoneWas && inside) hs.method("SetInSafeZone", 1).invoke(false);
    surv.life = life; surv.zone = zone;
    if (p.hpPack) packReady(hs);
}
function packReady(hs) { hs.field("canUseHealthPack").value = true; var cd = hs.field("healthPackCooldown").value; if (nn(cd)) cd.method("StopCooldown", 0).invoke(); }
function useHealthPack() { var hs = myHS(); if (!hs) { notify("Your health not found"); return; } packReady(hs); notify(hs.method("UseHealthPack", 0).invoke() ? "Health pack used" : "Health pack refused, maybe you're at full health"); }

// ---- monsters
// older monsters ask BaboonAITargetablePlayer, the newer ones (CupidAI) go through AIPerceptionSubject and never look at the first
var ign = { t: 0, on: false, subs: {} };
function ownSubject(s) {
    if (num(s.field("_subjectType").value) !== 0) return false;                     // 0 = Player
    var pv = bindTo(C.parentM, s).invoke(C.PView.type.object);
    return !alive(pv) || !!pv.method("get_IsMine", 0).invoke();
}
function ignoreStep(now) {
    if (!p.ignoreMe && !ign.on) return;
    if (p.ignoreMe && now - ign.t < 1000) return;
    ign.t = now; ign.on = !!p.ignoreMe;
    var lt = localTarget(); if (lt) lt.field("isVisible").value = !ign.on;
    if (ign.on) eachList(C.SubReg.field("Subjects").value, function (s) {
        if (!alive(s)) return; var k = idOf(s); if (ign.subs[k] && alive(ign.subs[k].s)) return;
        if (!s.field("_canBeTargeted").value || !ownSubject(s)) return;
        ign.subs[k] = { s: s, h: hold(s) }; s.field("_canBeTargeted").value = false;
    });
    else { Object.keys(ign.subs).forEach(function (k) { var x = ign.subs[k]; if (alive(x.s)) x.s.field("_canBeTargeted").value = true; drop(x.h); }); ign.subs = {}; }
}
function setFreeze(on) {
    if (on) monsters().forEach(function (x) {
        var a = comp(x.t, C.Agent); if (!a) return;
        safe(function () {
            if (!a.method("get_isOnNavMesh", 0).invoke()) return;
            var k = idOf(a); if (!frozen[k]) frozen[k] = { a: a, h: hold(a), was: !!a.method("get_isStopped", 0).invoke() };
            a.method("set_isStopped", 1).invoke(true);
        });
    });
    else { Object.keys(frozen).forEach(function (k) { var x = frozen[k]; safe(function () { if (alive(x.a) && x.a.method("get_isOnNavMesh", 0).invoke()) x.a.method("set_isStopped", 1).invoke(x.was); }); drop(x.h); }); frozen = {}; }
}
function bringMonsters() {
    var me = myPos(); if (!me) return;
    var n = 0;
    monsters().forEach(function (x, i) {
        var ang = i * 1.3, v = vec3(me[0] + Math.cos(ang) * 4, me[1], me[2] + Math.sin(ang) * 4);
        var a = comp(x.t, C.Agent);
        try { if (a) a.method("Warp", 1).invoke(v); else x.t.method("set_position", 1).invoke(v); n++; } catch (e) { }
    });
    notify(n + " monsters brought");
}
function forceMonState() {
    var cls = findClassAny(p.monState); if (!cls) { notify("State class missing"); return; }
    var st = null; Il2Cpp.gc.choose(cls).forEach(function (o) { if (!st && alive(o)) st = o; });
    if (!st) { notify(p.monState + " not loaded on this map"); return; }
    var list = C.CupidAI.method("get_ActiveInstances", 0).invoke(), n = 0;
    eachList(list, function (ai) { try { ai.method("ForceState", 1).invoke(st); n++; } catch (e) { } });
    notify(p.monState + " forced on " + n);
}
function killBoss() { var n = 0; Il2Cpp.gc.choose(C.Boss).forEach(function (b) { try { b.method("ForceSetCurrent", 1).invoke(0); n++; } catch (e) { } }); notify(n ? "Boss health set to 0" : "No boss found"); }

// ---- movement
var size = { on: false, v: 0, t: 0, again: 0, sent: 0, root: null };
function boxFloat(v) { var b = Memory.alloc(4); b.writeFloat(v); return new Il2Cpp.ValueType(b, C.Single.type).box(); }
function one(key, find) { var x = cached(key, 5000, function () { return find().slice(0, 1).map(function (o) { return item(o); }); })[0]; return x ? x.o : null; }
function myFx() { return one("fx", function () { return allOf(C.Fx).filter(function (o) { return !!safe(function () { return o.method("get_photonView", 0).invoke().method("get_IsMine", 0).invoke(); }); }); }); }
function myLsc() { return one("lsc", function () { return allOf(C.LSC); }); }
function armRpc(v) {
    var fx = myFx(); if (!fx) return false;
    var pv = fx.method("get_photonView", 0).invoke();
    if (v === null) pv.method("RPC", 3).invoke(Il2Cpp.string("RPC_ResetArmScale"), 0, Il2Cpp.array(C.Obj, []));
    else pv.method("RPC", 3).invoke(Il2Cpp.string("RPC_SetArmScale"), 0, Il2Cpp.array(C.Obj, [boxFloat(v), boxFloat(99999)]));
    return true;
}
function setRoot(v) {
    var np = localNetPlayer(), r = np ? np.field("root").value : null; if (!alive(r)) return;
    var k = idOf(r);
    if (v === null) { if (size.root && size.root.id === k) r.method("set_localScale", 1).invoke(vec3(size.root.s[0], size.root.s[1], size.root.s[2])); size.root = null; return; }
    if (!size.root || size.root.id !== k) { size.root = { id: k, s: readV3(r.method("get_localScale", 0).invoke()) }; size.sent = 0; }      // new room, new rig
    r.method("set_localScale", 1).invoke(vec3(v, v, v));
}
// SetCurrentScale is what the grow / shrink items use. a plain SetScale gets undone by it on the next frame
function sizeStep(now) {
    if (!p.sizeOn && !size.on) return;
    if (p.sizeOn && now - size.t < 500) return; size.t = now;
    var v = Number(p.size), net = !!p.sizeOn && !!p.sizeNet, lsc = myLsc();
    size.on = !!p.sizeOn;
    if (!size.on) { size.v = 0; if (lsc) lsc.method("ResetScale", 0).invoke(); }
    else if (lsc && (Math.abs(size.v - v) > 0.01 || now - size.again > 5000)) { lsc.method("SetCurrentScale", 2).invoke(v, 99999); size.v = v; size.again = now; }
    if (net) { setRoot(v); if (Math.abs(size.sent - v) > 0.01 && armRpc(v)) size.sent = v; }
    else { if (size.root) setRoot(null); if (size.sent) { size.sent = 0; armRpc(null); } }
}
function gravStep() {
    var r = rb(); if (!r) return;
    var dt = C.Time.method("get_deltaTime", 0).invoke(), v = readV3(r.method("get_velocity", 0).invoke());
    r.method("set_velocity", 1).invoke(vec3(v[0], v[1] + (1 - Number(p.grav)) * 9.81 * dt, v[2]));
}
function wallStep() {
    var pl = player(), r = rb(); if (!r) return;
    for (var s = 0; s < 2; s++) {
        if (!pl.method("IsHandTouching", 1).invoke(s === 0)) continue;
        var h = posOf(pl.field(s ? "rightHandTransform" : "leftHandTransform").value), me = myPos();
        var dt = C.Time.method("get_deltaTime", 0).invoke(), v = readV3(r.method("get_velocity", 0).invoke());
        var dx = h[0] - me[0], dy = h[1] - me[1], dz = h[2] - me[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
        r.method("set_velocity", 1).invoke(vec3(v[0] + dx / l * 9.81 * dt, v[1] + 9.81 * dt + dy / l * 9.81 * dt, v[2] + dz / l * 9.81 * dt));
        return;
    }
}
function flingSelf() {
    var r = rb(), cam = C.Camera.method("get_main", 0).invoke(); if (!r || !nn(cam)) return;
    var f = readV3(cam.method("get_transform", 0).invoke().method("get_forward", 0).invoke()), k = Number(p.flingPow);
    r.method("set_velocity", 1).invoke(vec3(f[0] * k, f[1] * k + 4, f[2] * k));
}

// ---- gun pointer (teleport gun / spawn gun)
function gunHit() {
    var hand = player().field("rightHandTransform").value;
    var o = posOf(hand), d = readV3(hand.method("get_forward", 0).invoke());
    var hits = C.rayAll.invoke(vec3(o[0] + d[0] * 0.25, o[1] + d[1] * 0.25, o[2] + d[2] * 0.25), vec3(d[0], d[1], d[2]), 300, -1);
    var best = null, bd = 1e9;
    for (var i = 0; i < hits.length; i++) {
        var h = hits.get(i);
        try { var col = h.method("get_collider", 0).invoke(); if (!nn(col) || col.method("get_isTrigger", 0).invoke()) continue; } catch (e) { continue; }
        var dd = h.method("get_distance", 0).invoke(); if (dd < bd) { bd = dd; best = readV3(h.method("get_point", 0).invoke()); }
    }
    return best;
}
function rainItems() {
    var nm = currentItem(), me = myPos(); if (!nm || !me) { notify("Nothing selected"); return; }
    var n = Math.max(4, p.spawnCount * 4), ok = 0;
    for (var i = 0; i < n; i++) { var a = i / n * Math.PI * 2; if (spawnAt(nm, vec3(me[0] + Math.cos(a) * 3, me[1] + 4, me[2] + Math.sin(a) * 3))) ok++; }
    notify("Rained " + ok + "x " + nm);
}
function gunStep() {
    var trig = input.trigger(1) > 0.6 && !menuOpen(), pt = (p.tpGun || p.spawnGun) && input.grip(1) ? gunHit() : null;
    if (pt) {
        if (!gunDot || !alive(gunDot.go)) { if (gunDot) toss(gunDot); gunDot = mkBox([1, 1, 1]); }
        place(gunDot, pt, [0.15, 0.15, 0.15]); show(gunDot, true);
        if (trig && !gunHeld) {
            if (p.tpGun) tp([pt[0], pt[1] + 1.2, pt[2]]);
            else { var nm = currentItem(); if (nm) spawnAt(nm, vec3(pt[0], pt[1] + 0.3, pt[2])); }
        }
    } else if (gunDot && alive(gunDot.go)) show(gunDot, false);
    gunHeld = trig;
}
function grabs() { return cached("grab", 2000, function () { return allOf(C.Grab).slice(0, 300).map(function (g) { return item(g, p.espNames ? nameOf(g) : ""); }); }); }
function magnetStep() {
    var h = posOf(player().field("rightHandTransform").value);
    grabs().forEach(function (g) {
        try {
            var q = posOf(g.t); if (!q || dist(q, h) > 8 || dist(q, h) < 0.4 || g.o.method("get_IsBeingHeld", 0).invoke()) return;
            g.t.method("set_position", 1).invoke(vec3(h[0] + (q[0] - h[0]) * 0.8, h[1] + (q[1] - h[1]) * 0.8, h[2] + (q[2] - h[2]) * 0.8));
        } catch (e) { }
    });
}

// ---- things we draw. a scene change destroys them, so they are made again when their native side is gone
var mats = {}, drawn = {}, used = {};
function mat(c, solid) {
    var key = c.join() + (solid ? "s" : ""); if (alive(mats[key])) return mats[key];
    var names = ["Hidden/Internal-Colored", "Sprites/Default", "GUI/Text Shader"];
    for (var i = 0; i < names.length; i++) {
        try {
            var sh = C.Shader.method("Find", 1).invoke(Il2Cpp.string(names[i])); if (!alive(sh)) continue;
            var m = C.Mat.alloc(); bindTo(C.matCtor, m).invoke(sh); hold(m);
            // through walls for ESP (ZTest Always, see-through), a normal solid surface for platforms
            if (i === 0) [["_ZTest", solid ? 4 : 8], ["_ZWrite", solid ? 1 : 0], ["_Cull", 0], ["_SrcBlend", solid ? 1 : 5], ["_DstBlend", solid ? 0 : 10]].forEach(function (kv) { try { bindTo(C.setInt, m).invoke(Il2Cpp.string(kv[0]), kv[1]); } catch (e) { } });
            m.method("set_color", 1).invoke(mkColor(c[0], c[1], c[2], solid ? 1 : 0.55));
            m.method("set_renderQueue", 1).invoke(solid ? 2000 : 4000);
            m.method("set_hideFlags", 1).invoke(32);              // or Unity unloads it with the next scene
            return (mats[key] = m);
        } catch (e) { }
    }
    return null;
}
function made(go, extra) { var t = go.method("get_transform", 0).invoke(); return { go: go, t: t, x: extra, on: true, txt: null, hs: [hold(go), hold(t)] }; }
function mkBox(c, solid) {
    var b = made(C.GO.method("CreatePrimitive", 1).invoke(3));
    if (!solid) destroy(comp(b.t, C.Collider));
    var m = mat(c, solid), r = comp(b.t, C.Renderer);
    if (m && r) r.method("set_sharedMaterial", 1).invoke(m);
    return b;
}
var font = null;
function mkText() {
    var go = C.GO.alloc(); bindTo(C.goCtor, go).invoke(Il2Cpp.string("tag"));
    var t = bindTo(C.addComp, go).invoke(C.TMP.type.object);
    if (!alive(font)) { var np = localNetPlayer(), nt = np ? np.field("nameText").value : null; font = alive(nt) ? nt.method("get_font", 0).invoke() : null; if (alive(font)) hold(font); }
    if (alive(font)) t.method("set_font", 1).invoke(font);
    t.method("set_alignment", 1).invoke(514);                      // centered
    t.method("set_enableWordWrapping", 1).invoke(false);
    t.method("set_fontSize", 1).invoke(1.6);
    safe(function () { var fm = t.method("get_fontMaterial", 0).invoke(); bindTo(C.setInt, fm).invoke(Il2Cpp.string("unity_GUIZTestMode"), 8); fm.method("set_renderQueue", 1).invoke(4000); });
    var b = made(go, t); b.hs.push(hold(t));
    return b;
}
function show(b, on) { if (b.on !== on) { b.go.method("SetActive", 1).invoke(on); b.on = on; } }
function place(b, q, s, dir) {
    b.t.method("set_position", 1).invoke(vec3(q[0], q[1], q[2]));
    if (dir) b.t.method("set_rotation", 1).invoke(C.Quat.method("LookRotation", 1).invoke(vec3(dir[0], dir[1], dir[2])));
    if (s) b.t.method("set_localScale", 1).invoke(vec3(s[0], s[1], s[2]));
}
function toss(b) { destroy(b.go); b.hs.forEach(drop); }
function draw(key, make, a) {
    var b = drawn[key];
    if (!b || !alive(b.go)) { if (b) b.hs.forEach(drop); b = drawn[key] = make(a); }
    used[key] = 1; show(b, true);
    return b;
}
function drawEnd() { Object.keys(drawn).forEach(function (k) { if (!used[k] && alive(drawn[k].go)) show(drawn[k], false); }); used = {}; }
function drawClear() { Object.keys(drawn).forEach(function (k) { toss(drawn[k]); }); drawn = {}; used = {}; }

// ---- ESP
function found(classes, keep) { var out = []; classes.forEach(function (c) { allOf(c).forEach(function (o) { if (safe(function () { return keep(o); })) out.push(item(o, p.espNames ? nameOf(o) : "")); }); }); return out; }
function goals() {
    return cached("goal", 2000, function () {
        var out = [];
        allOf(C.Goal).forEach(function (g) {
            if (g.field("isCompleted").value || !(g.field("isCurrentObjective").value || g.field("dontUseOrdering").value)) return;
            var n = out.length;
            eachList(g.field("baseObjectiveSystems").value, function (i) { if (alive(i) && !i.field("isCompleted").value) out.push(item(i, nameOf(i))); });
            if (out.length === n) out.push(item(g, nameOf(g)));
        });
        allOf(C.GoalKey).forEach(function (k) {
            var g = k.field("keyLevelObjective").value;
            if (!k.field("alreadyPlacedInSlot").value && alive(g) && !g.field("isCompleted").value) out.push(item(k, nameOf(k)));
        });
        return out;
    });
}
function secrets() { return cached("espSecret", 2000, function () { return found([C.SecretTrig], function () { return true; }); }); }
var ESP_CATS = [
    { key: "espMon", col: [1, 0.15, 0.15], size: [0.9, 1.8], far: 250, list: monsters },
    { key: "espPlr", col: [0.2, 0.85, 1], size: [0.6, 1.4], dy: -1.2, far: 250, list: players },          // their spot is the head
    { key: "espCol", col: [1, 0.9, 0.1], size: [0.35, 0.35], far: 250, list: function () { return cached("espCol", 2000, function () { return found([C.HuntCol, C.Egg], function (o) { return !o.field("isCollected").value; }).concat(found([C.CoopCol], function (o) { return !o.field("_collected").value; })); }); } },
    { key: "espOre", col: [1, 0.55, 0.1], size: [0.5, 0.5], far: 250, list: function () { return cached("espOre", 2000, function () { return found([C.Ore], function (o) { return !o.method("get_IsOreDestroyed", 0).invoke(); }); }); } },
    { key: "espSecret", col: [0.7, 0.3, 1], size: [1.2, 2], far: 250, list: secrets },
    { key: "espGoal", col: [0.2, 1, 0.4], size: [0.4, 0.4], far: 1000, list: goals },
    { key: "espItem", col: [1, 1, 1], size: [0.15, 0.15], far: 40, list: grabs },
];
var espOn = false;
function espStep() {
    var on = ESP_CATS.filter(function (c) { return p[c.key]; });
    if (!on.length) { if (espOn) { drawClear(); espOn = false; } return; }
    var me = myPos(); if (!me) return;
    var cam = camT(), eye = (cam && posOf(cam)) || me, from = [me[0], me[1] - 0.3, me[2]];
    espOn = true;
    on.forEach(function (c) {
        var n = 0;
        c.list().forEach(function (x) {
            var q = n < 40 ? posOf(x.t) : null, d = q ? dist(q, me) : 1e9; if (d > c.far) return;
            var k = c.key + (x.bad ? "!" : "") + n++, col = x.bad ? [1, 0.15, 0.15] : c.col, y = q[1] + (c.dy || 0);
            place(draw(k, mkBox, col), [q[0], y + c.size[1] * 0.5, q[2]], [c.size[0], c.size[1], c.size[0]]);
            if (p.espNames) {
                var b = draw("n" + c.key + n, mkText), txt = (x.name ? x.name + "\n" : "") + d.toFixed(0) + " m", at = [q[0], y + c.size[1] + 0.35, q[2]], s = Math.max(0.5, Math.min(6, d / 5));       // readable from far away
                if (b.txt !== txt) { b.x.method("set_text", 1).invoke(Il2Cpp.string(txt)); b.txt = txt; }
                place(b, at, [s, s, s], [at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]]);
            }
            if (p.espLine && d > 0.5) {
                var to = [q[0], y + c.size[1] * 0.5, q[2]], v = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
                place(draw("l" + k, mkBox, col), [from[0] + v[0] / 2, from[1] + v[1] / 2, from[2] + v[2] / 2], [0.012, 0.012, dist(to, from)], v);
            }
        });
    });
    drawEnd();
}
function tpSecret() { var b = nearest(secrets()); if (!b) { notify("No secret areas on this map"); return; } tp([b.pos[0], b.pos[1] + 0.5, b.pos[2]]); }
function tpGoal() { var b = nearest(goals()); if (!b) { notify("Nothing left to do on this map"); return; } tp([b.pos[0], b.pos[1] + 1, b.pos[2]]); notify(b.name || "Teleported"); }

// ---- squid game
function glassStep() {
    if (!p.glassEsp) { Object.keys(glassOrig).forEach(function (k) { var x = glassOrig[k]; safe(function () { if (alive(x.m)) x.m.method("set_color", 1).invoke(mkColor(x.c[0], x.c[1], x.c[2], x.c[3])); }); drop(x.h); }); glassOrig = {}; return; }
    allOf(C.GlassSeg).forEach(function (sg) {
        try {
            var cur = sg.field("stateMachine").value.method("get_CurrentState", 0).invoke();
            var safeOne = nn(cur) && cur.handle.equals(sg.field("nonBreakableState").value.handle);
            var bad = nn(cur) && cur.handle.equals(sg.field("breakableState").value.handle);
            if (!safeOne && !bad) return;
            var r = comp(sg.field("gfx").value.method("get_transform", 0).invoke(), C.Renderer); if (!r) return;
            var m = r.method("get_material", 0).invoke(), k = idOf(m);
            if (!glassOrig[k]) glassOrig[k] = { m: m, h: hold(m), c: rgba(m.method("get_color", 0).invoke()) };
            m.method("set_color", 1).invoke(safeOne ? mkColor(0.1, 1, 0.2, 1) : mkColor(1, 0.1, 0.1, 1));
        } catch (e) { }
    });
}
function rlglText() {
    var txt = null;
    try {
        eachList(C.RLGL.field("All").value, function (c) {
            if (txt) return;
            var cur = c.field("stateMachine").value.method("get_CurrentState", 0).invoke(); if (!nn(cur)) return;
            if (cur.handle.equals(c.field("redLightState").value.handle)) txt = "RED LIGHT - don't move";
            else if (cur.handle.equals(c.field("greenLightState").value.handle)) txt = "green light - go";
        });
    } catch (e) { }
    return txt;
}


// ---- world
// each number on its own: when the game or a new map writes something else, that is what goes back later
var BRIGHT = { fog: false, ambientMode: 3, ambientLight: [1, 1, 1, 1], ambientIntensity: 1.5 };
function same(a, b) { return typeof b === "object" ? b.every(function (x, i) { return Math.abs(x - a[i]) < 0.01; }) : a === b; }
function light(k, v) {
    if (v === undefined) { var r = C.RS.method("get_" + k, 0).invoke(); return k === "ambientLight" ? rgba(r) : num(r); }
    C.RS.method("set_" + k, 1).invoke(k === "ambientLight" ? mkColor(v[0], v[1], v[2], v[3]) : v);
}
function setBright(on) {
    var was = lightOrig || {};
    Object.keys(BRIGHT).forEach(function (k) {
        var now = light(k);
        if (on) { if (!same(now, BRIGHT[k])) { was[k] = now; light(k, BRIGHT[k]); } }
        else if (k in was && same(now, BRIGHT[k])) light(k, was[k]);
    });
    lightOrig = on ? was : null;
}
function flashStep(on) {
    if (on) allOf(C.Flash).forEach(function (fb) {
        try {
            var l = fb.field("spotLight").value; if (!alive(l)) return;
            var k = idOf(l);
            if (!flashOrig[k]) flashOrig[k] = { l: l, h: hold(l), r: l.method("get_range", 0).invoke(), i: l.method("get_intensity", 0).invoke(), a: l.method("get_spotAngle", 0).invoke() };
            l.method("set_range", 1).invoke(80); l.method("set_intensity", 1).invoke(flashOrig[k].i * 3); l.method("set_spotAngle", 1).invoke(90);
        } catch (e) { }
    });
    else { Object.keys(flashOrig).forEach(function (k) { var o = flashOrig[k]; try { if (alive(o.l)) { o.l.method("set_range", 1).invoke(o.r); o.l.method("set_intensity", 1).invoke(o.i); o.l.method("set_spotAngle", 1).invoke(o.a); } } catch (e) { } drop(o.h); }); flashOrig = {}; }
}
var lamp = null, lampT = 0;
function lampStep(now) {
    if (!p.headLight) { if (lamp) { toss(lamp); lamp = null; } return; }
    if (now - lampT < 500) return; lampT = now;
    var cam = camT(); if (!cam) return;
    if (!lamp || !alive(lamp.go)) {
        if (lamp) lamp.hs.forEach(drop);
        var go = C.GO.alloc(); bindTo(C.goCtor, go).invoke(Il2Cpp.string("lamp"));
        var l = bindTo(C.addComp, go).invoke(C.Light.type.object);
        lamp = made(go, l); lamp.hs.push(hold(l));
        l.method("set_type", 1).invoke(0); l.method("set_range", 1).invoke(40); l.method("set_spotAngle", 1).invoke(90);       // 0 = spot
        safe(function () { C.Flash.method("HardenLight", 1).invoke(l); });           // the game does this to its own flashlights
    }
    if (lamp.cam !== idOf(cam)) { lamp.t.method("SetParent", 2).invoke(cam, false); lamp.cam = idOf(cam); }
    lamp.x.method("set_intensity", 1).invoke(Number(p.headPow));
}

// per-frame driver. every step puts its own things back when its switch goes off, one failing never stops the rest
var st = { freezeT: 0, freezeOn: false, brightT: 0, brightOn: false, flashT: 0, flashOn: false, glassT: 0, glassOn: false, magT: 0, espT: 0, cdT: 0 }, failed = {};
function step(name, fn) { try { fn(); } catch (e) { if (!failed[name]) { failed[name] = 1; log(name + ": " + e); } } }
// on: again every ms. off: once
function timed(name, want, now, ms, fn) {
    if (!want && !st[name + "On"]) return;
    if (want && st[name + "On"] && now - st[name + "T"] < ms) return;
    st[name + "T"] = now; st[name + "On"] = want;
    fn(want);
}
function steps(now) {
    step("noclip", function () { noclipStep(now); });
    step("ghost", function () { ghostStep(now); });
    step("rgb", function () { rgbStep(now); });
    step("survive", function () { survStep(now); });
    step("ignore", function () { ignoreStep(now); });
    step("size", function () { sizeStep(now); });
    step("platforms", platStep);
    step("freeze", function () { timed("freeze", !!p.freezeMon, now, 2000, setFreeze); });        // again for new ones
    step("bright", function () { timed("bright", !!p.bright, now, 2000, setBright); });
    step("flashlight", function () { timed("flash", !!p.flash, now, 1000, flashStep); });
    step("glass", function () { timed("glass", !!p.glassEsp, now, 500, glassStep); });
    step("head light", function () { lampStep(now); });
    step("esp", function () { if (now - st.espT > 100) { st.espT = now; espStep(); } });
}

// ---------------------------------------------------------------- hooks
function install() {
    var SKIP = { value: undefined };
    hook(C.Health, "TakeDamage", 2, function (self) { if (p.god && isMine(self)) return SKIP; });
    hook(C.Health, "TakeDamageRPC", 2, function (self) { if (p.god && isMine(self)) return SKIP; });
    hook(C.Health, "OnHealthDepleted", 1, function (self) { if (p.god && isMine(self)) return SKIP; });
    // no death: every kill path for the local player
    var GOD = function () { if (p.god) return SKIP; };
    hook(C.BHC, "HandleDeath", 1, function (self) { if (p.god && bhcMine(self)) return SKIP; });
    hook(C.BHC, "OnKilled", 0, function (self) { if (p.god && bhcMine(self)) return SKIP; });
    hook(C.DeathCtl, "OnPlayerDied", 4, GOD);
    hookAll(C.Scare, "OnPlayerDied", GOD);
    hook(C.KillTP, "Teleport", 4, GOD);
    ["EliminatePlayer", "ForceEliminate", "LightOutEliminate", "ConfirmEliminate"].forEach(function (n) { hookAll(C.Elim, n, GOD); });
    hook(C.RoomDeath, "PlayDeath", 0, GOD);          // both kinds of kill volume end up here

    hook(C.Scare, "PlayJumpscareSFX", 1, function () { if (p.noScare) return SKIP; });
    hook(C.Scare, "PlayJumpscare", 0, function () { if (p.noScare) return SKIP; });
    hook(C.Scare, "ShowJumpscareInPlace", 2, function () { if (p.noScare) return SKIP; });
    hook(C.Player, "SlowDownPlayer", 1, function () { if (p.antiSlow) return SKIP; });
    hook(C.Player, "TemporarilyDisableMotionWithHand", 1, function () { if (p.antiSlow) return SKIP; });
    gated("freezeMon", C.CupidAI, "Update", 0, function () { return SKIP; });
    gated("freezeMon", C.Targeting, "Update", 0, function () { return SKIP; });
    gated("ignoreMe", C.Targetable, "GetIsTargetable", 2, function (self) { var lt = localTarget(); if (lt && lt.handle.equals(self.handle)) return { value: false }; });
}

onFrame(function () {
    if (!ready) return;
    gateStep();
    var pl = player(); if (!pl) return;
    var now = Date.now();
    step("speed", function () { if (p.speedOn || p.jumpOn || p.armsOn || Object.keys(loco).length) applyLoco(pl); });
    if (!menuPauses()) {
        step("fly", function () { if (p.fly) flyStep(); });
        step("stick walk", function () { if (p.stick) stickStep(); });
    }
    step("gravity", function () { if (p.gravOn) gravStep(); });
    step("wall walk", function () { if (p.wallWalk) wallStep(); });
    step("gun", function () { if (p.tpGun || p.spawnGun || gunDot) gunStep(); });
    step("magnet", function () { if (p.magnet && now - st.magT > 100) { st.magT = now; magnetStep(); } });
    step("spawn", function () { if (p.holdSpawn && input.primary(1) && now - holdT > 300) { holdT = now; var nm = currentItem(); if (nm) spawnAt(nm, handSpot(0)); } });
    step("spawners", function () { if (p.noSpawnCd && now - st.cdT > 1000) { st.cdT = now; spawnCdStep(); } });
    step("warning", function () { warnStep(now); });
    steps(now);
});

var infoT = 0, info = [];
tab(function (u) {
    if (missed.length) u.text("not hooked: " + missed.join(", "));
    var now = Date.now();
    if (ready && now - infoT > 500) {
        infoT = now;
        var m = safe(nearestMonster), rl = rlglText();
        info = [m ? "nearest monster: " + (m.name ? m.name + ", " : "") + m.d.toFixed(1) + " m" : "no monsters nearby"];
        if (rl) info.push(rl);
        info.push(isMaster() ? "you are master" : "not master");
    }
    info.forEach(function (t) { u.text(t); });
    if (p.spawnSrc === "Preset") u.text("spawning preset: " + p.preset);
    else { var fl = filtered(); u.text(keys.length ? "pool item #" + p.spawnIdx + ": " + (fl[p.spawnIdx] || "none") + "  (" + fl.length + " match)" : "pool list empty, press Refresh Pool List"); }
});

onDisable(function () {
    Object.keys(p).forEach(function (k) { if (typeof p[k] === "boolean" && k !== "sizeNet") p[k] = false; });
    if (!ready) return;
    gateStep();
    var pl = player();
    surv.t = 0;
    steps(Date.now());                                // every switch is off now, so this puts everything back
    step("speed", function () { if (pl) applyLoco(pl); });
    step("turn", function () { if (pl && turnWas && turnWas.id === idOf(pl)) writeTurn(pl, turnWas.a, turnWas.b); });
    step("staff", function () { if (staff) { if (alive(staff.go)) staff.go.method("SetActive", 1).invoke(true); drop(staff.h); } });
    step("drawings", function () { drawClear(); if (gunDot) toss(gunDot); });
    Object.keys(lists).forEach(function (k) { lists[k].hs.forEach(drop); }); lists = {};
});

Il2Cpp.perform(function () {
    try {
        var img = Il2Cpp.domain.tryAssembly("Assembly-CSharp").image;
        C.Player = img.tryClass("GorillaLocomotion.Player");
        C.Health = img.tryClass("ScaryBaboon.Combat.HealthSystem");
        C.Scare = img.tryClass("JumpscareController");
        C.BHC = img.tryClass("ScaryBaboon.Combat.BaboonHealthController");
        C.DeathCtl = img.tryClass("Monkey.Combat.DeathController");
        C.KillTP = img.tryClass("KillTP");
        C.Elim = img.tryClass("EliminateManager");
        C.RoomDeath = img.tryClass("ScaryBaboon.Combat.RoomPlayDeath");
        C.Stats = img.tryClass("ScaryBaboon.Combat.Player.PlayerStats");
        C.Pool = img.tryClass("NetworkedObjectPool");
        C.Players = img.tryClass("ScaryBaboon.Player.BaboonPlayersManager");
        C.Look = img.tryClass("ScaryBaboon.Player.PlayerAvatarAppearance");
        C.MonPlr = img.tryClass("ScaryBaboon.Player.BaboonMonsterPlayerController");
        C.Auth = img.tryClass("MonkeyX.Authentication.AuthenticationService");
        C.Hub = img.tryClass("Monkey.AI.AIReferenceHub");
        C.BossCtl = img.tryClass("ScaryBaboon.Features2_0.Bosses.BossController");
        C.SubReg = img.tryClass("ScaryBaboon.AI.AIPerceptionRegistry");
        C.Goal = img.tryClass("Monkey.Levels.Objectives.BaseLevelObjective");
        C.GoalKey = img.tryClass("Monkey.Levels.Objectives.GrabbableKeyItem");
        C.NPS = img.tryClass("NetworkPlayerSpawner");
        C.Photon = findClassAny("Photon.Pun.PhotonNetwork");
        C.PView = findClassAny("Photon.Pun.PhotonView");
        C.TMP = findClassAny("TMPro.TextMeshPro");
        C.Light = findClassAny("UnityEngine.Light");
        C.GO = findClassAny("UnityEngine.GameObject");
        C.goCtor = pickM(C.GO, ".ctor", ["System.String"]);
        C.addComp = pickM(C.GO, "AddComponent", ["System.Type"]);
        C.UObj = findClassAny("UnityEngine.Object");
        C.MeshCol = findClassAny("UnityEngine.MeshCollider");
        C.Respawn = img.tryClass("RespawnController");
        C.CupidAI = img.tryClass("CupidAI");
        C.Targeting = img.tryClass("Monkey.AI.AITargetingController");
        C.Targetable = img.tryClass("ScaryBaboon.Combat.BaboonAITargetablePlayer");
        C.Tracker = img.tryClass("BaboonAITargetablePlayerTracker");
        C.Boss = img.tryClass("ScaryBaboon.Features2_0.Bosses.BossHealth");
        C.NetPlayer = img.tryClass("NetworkPlayer");
        C.HuntCol = img.tryClass("ScaryBaboon.GameModes.ScavengerHunt.ScavengerHuntCollectible");
        C.CoopCol = img.tryClass("ScaryBaboon.Features2_0.Events.ScavengerHuntCoopCollectible");
        C.Egg = img.tryClass("EggCollectible");
        C.Ore = img.tryClass("ScaryBaboon.ResourceExtractionSystem.Mining.MiningOre");
        C.SecretTrig = img.tryClass("BaseSecretAreaTrigger");
        C.GlassSeg = img.tryClass("GlassBridge.GlassBridgeSegment");
        C.RLGL = img.tryClass("RedLightGreenLight.RedLightGreenLightController");
        C.Flash = img.tryClass("ScaryBaboon.Combat.Weapons.Behaviors.FlashlightBehavior");
        C.Grab = findClassAny("HurricaneVR.Framework.Core.HVRGrabbable");
        C.Agent = findClassAny("UnityEngine.AI.NavMeshAgent");
        C.RS = findClassAny("UnityEngine.RenderSettings");
        C.Time = findClassAny("UnityEngine.Time");
        C.Color = findClassAny("UnityEngine.Color");
        C.Shader = findClassAny("UnityEngine.Shader");
        C.Mat = findClassAny("UnityEngine.Material");
        C.Renderer = findClassAny("UnityEngine.Renderer");
        C.Collider = findClassAny("UnityEngine.Collider");
        C.matCtor = pickM(C.Mat, ".ctor", ["UnityEngine.Shader"]);
        C.setInt = pickM(C.Mat, "SetInt", ["System.String", "System.Int32"]);
        C.childM = pickM(findClassAny("UnityEngine.Component"), "GetComponentInChildren", ["System.Type"]);
        C.parentM = pickM(findClassAny("UnityEngine.Component"), "GetComponentInParent", ["System.Type"]);
        C.rayAll = pickM(findClassAny("UnityEngine.Physics"), "RaycastAll", ["UnityEngine.Vector3", "UnityEngine.Vector3", "System.Single", "System.Int32"]);
        C.LSC = img.tryClass("ScaryBaboon.Player.LocomotionScaleController");
        C.Fx = img.tryClass("ScaryBaboon.Player.Effects.BaboonPlayerEffectController");
        C.Single = Il2Cpp.corlib.class("System.Single");
        C.Obj = Il2Cpp.corlib.class("System.Object");
        C.GrabSp = img.tryClass("ScaryBaboon.Mechanisms.Spawner.GrabbableItemSpawner");
        C.PickSp = img.tryClass("ScaryBaboon.Features2_0.Shared.Spawning.NetworkedPickupSpawner");
        C.SecDoor = img.tryClass("ScaryBaboon.Features2_0.SecretRooms.SecretDoorMechanism");
        C.SecRoom = img.tryClass("ScaryBaboon.Features2_0.SecretRooms.SecretRoomController");
        C.Door = img.tryClass("ScaryBaboon.Mechanisms.Door.BaseDoorController");
        C.Quat = findClassAny("UnityEngine.Quaternion");
        var UO = findClassAny("UnityEngine.Object");
        if (UO) UO.methods.forEach(function (m) { if (!findAllM && m.name === "FindObjectsOfType" && m.isStatic && m.parameterCount === 1 && m.parameters[0].type.name === "System.Type") findAllM = m; });
        C.Vec3 = findClassAny("UnityEngine.Vector3");
        C.Camera = findClassAny("UnityEngine.Camera");
        if (!C.Player) { log("scary_baboon: GorillaLocomotion.Player missing, wrong game/build?"); return; }
        install();
        ready = true;
        log("scary_baboon loaded" + (missed.length ? ", missed: " + missed.join(", ") : ""));
    } catch (e) { log("scary_baboon init error: " + e); }
});

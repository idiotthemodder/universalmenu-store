// gtag_horror.js - horror mods for Gorilla Tag horror copies (fan games built on old Gorilla Tag with a monster
// that chases you) for the universal menu (v1.0). Checked against com.HyperGamesLLC.HypersGTH 2.1.1 (monster
// scripts EnemyManager / NavMeshEnemyManager / MonsterAiByOxg / GorillaEnemyAI, JumpscareManager, LocalFogVolume).
// game: com.HyperGamesLLC.HypersGTH, com.Leo.Agora, com.karma.funmonkehorror, com.BBLDestroyer77.DiddybludHorrorV2, com.givemecredslikeagoodboy.yooahhbettagivemecreds, com.TrashGames.gtaghorror
//
// Loads in every game, but stays idle unless it finds Gorilla Tag's own classes (GorillaTagger + a GorillaLocomotion
// player). Monsters are not looked up by one game's class name: it takes every MonoBehaviour in Assembly-CSharp
// whose name sounds like a monster (monster / enemy / ghost / killer / stalker / nextbot / creature...), plus every
// NavMeshAgent in the scene. Jumpscares are found the same way (jumpscare / scare / kill zone / death trigger).
// So one file works on HypersGTH, Fun Monke Horror, Diddyblud Horror and other horror copies, and the Status block
// at the bottom shows what this copy has.
//
// Movement, tag, room and Full Bright live in gtag_copies.js (GT Copy tab), which loads next to this one.
//
// What is in here:
//   Monsters   ESP boxes / tracers / name + distance tags through walls, chasing highlight, hand radar,
//              proximity alert
//   Survive    can't be caught (local: the monster's touch / trigger does nothing to you), no jumpscares
//              (local), block "quit game" (horror copies that close the game on a jumpscare), auto escape
//              (teleports you to your safe spot when a monster gets close), safe spot set / go
//   Host       monster speed (frozen / slow / fast), monster ignores players (detection range 0), bring
//              monsters to me, send monsters away. Monsters are networked: these only stick as master client
//   Gun        monster gun [G + T]: grab, freeze / unfreeze, send away, teleport to it, hide (local),
//              destroy (master), spawn. Spawn monsters: networked (PhotonNetwork.Instantiate) or a local copy, capped
//   World      flashlight (local spotlight on your head), no fog (also turns off the copy's fog volume scripts)
//
// Left out on purpose: crash / lag / kick players and anything with currency. Spawning is capped (Max Spawned).

var input = ui.input;
var X = ui.read3;
var PAL = { "Red": [1, 0.2, 0.2], "Orange": [1, 0.55, 0.15], "Yellow": [1, 0.9, 0.3], "Green": [0.35, 1, 0.45], "Cyan": [0.3, 0.85, 1], "Purple": [0.7, 0.45, 1], "Pink": [1, 0.45, 0.8], "White": [0.95, 0.95, 0.95] };
var PAL_NAMES = Object.keys(PAL);

// short selects become radio rows, small int ranges become - / + steppers (menus before v1.12 ignore style)
function autoStyle(defs) {
    defs.forEach(function (d) {
        if (!d || d.style) return;
        if (d.type === "select" && d.options && d.options.length >= 2 && d.options.length <= 4 && d.options.join("").length <= 24) d.style = "radio";
        else if (d.type === "int" && d.max - d.min <= 64) d.style = "input";
    });
    return defs;
}
var p = props(autoStyle([
    { type: "label", label: "Monster ESP" },
    { type: "bool", key: "esp", label: "Monster ESP", default: true, desc: "boxes on every monster, through walls" },
    { type: "bool", key: "tracers", label: "Monster Tracers", default: false },
    { type: "bool", key: "tags", label: "Monster Name + Distance", default: true },
    { type: "select", key: "color", label: "Monster Color", options: PAL_NAMES, default: "Red" },
    { type: "select", key: "chaseColor", label: "Chasing You Color", options: PAL_NAMES, default: "Yellow", desc: "a monster that is getting closer to you turns this color" },
    { type: "float", key: "alpha", label: "ESP Opacity", min: 0.05, max: 0.8, default: 0.3, decimals: 2 },
    { type: "bool", key: "radar", label: "Hand Radar", default: true, desc: "nearest monster + distance on your left hand" },
    { type: "bool", key: "alert", label: "Proximity Alert", default: true, desc: "pops a warning when a monster gets within the range" },
    { type: "float", key: "alertRange", label: "Alert Range (m)", min: 3, max: 40, default: 12, decimals: 0 },

    { type: "label", label: "Survive" },
    { type: "bool", key: "noCatch", label: "Can't Be Caught (local)", default: false, desc: "the monster's touch / trigger scripts do nothing. it still chases you, it just can't kill, jumpscare or teleport you. only affects you" },
    { type: "bool", key: "noScare", label: "No Jumpscares (local)", default: false, desc: "jumpscare scripts don't fire, and any jumpscare image / sound that still shows is hidden" },
    { type: "bool", key: "noQuit", label: "Block Quit Game", default: true, desc: "some horror copies close the whole game when you get jumpscared. this stops the game from quitting itself" },
    { type: "bool", key: "autoEscape", label: "Auto Escape", default: false, desc: "when a monster gets within the range you get teleported to your safe spot (or straight up if none is set)" },
    { type: "float", key: "escapeRange", label: "Escape Range (m)", min: 1, max: 15, default: 4, decimals: 1 },
    { type: "button", label: "Set Safe Spot Here", onClick: function () { run(setSafeSpot); } },
    { type: "button", label: "Go To Safe Spot", onClick: function () { run(function () { goSafe("button"); }); } },

    { type: "label", label: "Host (master client)" },
    { type: "select", key: "monSpeed", label: "Monster Speed", options: ["Normal", "Frozen", "Slow", "Fast", "Super Fast"], default: "Normal", desc: "changes every speed value on the monster scripts + its NavMeshAgent. as non-master only your copy changes and the owner keeps moving it" },
    { type: "bool", key: "monBlind", label: "Monster Ignores Players", default: false, desc: "detection / chase range set to 0" },
    { type: "button", label: "Bring Monsters To Me", onClick: function () { run(function () { moveMonsters("me"); }); } },
    { type: "button", label: "Send Monsters Away", onClick: function () { run(function () { moveMonsters("away"); }); } },

    { type: "label", label: "Monster Gun [G + T]" },
    { type: "bool", key: "monGun", label: "Monster Gun", default: false, desc: "hold right grip to aim (it locks onto the monster nearest your aim line), pull the trigger to use it" },
    { type: "select", key: "gunMode", label: "Gun Mode", options: ["Grab", "Freeze / Unfreeze", "Send Away", "Teleport To It", "Hide (local)", "Destroy (master)", "Spawn Monster"], default: "Grab",
      desc: "grab: hold trigger and the monster follows your aim. spawn: drops the picked monster type at the gun dot. moving / freezing only sticks as master" },
    { type: "button", label: "Unhide Hidden Monsters", onClick: function () { run(unhideAll); } },

    { type: "label", label: "Spawn Monsters" },
    { type: "int", key: "spawnIdx", label: "Monster Type", min: 0, max: 20, default: 0, desc: "which monster to spawn. the Status block shows the list (every monster this copy has had in the scene)" },
    { type: "select", key: "spawnHow", label: "Spawn As", options: ["Networked (everyone)", "Local only"], default: "Networked (everyone)",
      desc: "networked = PhotonNetwork.Instantiate, everyone sees it and it runs its AI (only works when the monster is a Photon prefab). local = a copy only you see, without its network parts (it may stand still)" },
    { type: "int", key: "spawnCap", label: "Max Spawned", min: 1, max: 10, default: 3, desc: "past this the oldest one you spawned is removed" },
    { type: "button", label: "Spawn In Front Of Me", onClick: function () { run(function () { spawnMon(add3(pos3(G.head), add3(mul3(flatLook(), 4), [0, -1.2, 0]))); }); } },
    { type: "button", label: "Remove My Spawned Monsters", onClick: function () { run(clearSpawned); } },

    { type: "label", label: "World" },
    { type: "bool", key: "flash", label: "Flashlight", default: false, desc: "a spotlight on your head, only you see it" },
    { type: "float", key: "flashRange", label: "Flashlight Range", min: 5, max: 80, default: 30, decimals: 0 },
    { type: "float", key: "flashPower", label: "Flashlight Brightness", min: 0.5, max: 8, default: 2.5, decimals: 1 },
    { type: "float", key: "flashAngle", label: "Flashlight Width", min: 20, max: 120, default: 60, decimals: 0 },
    { type: "bool", key: "noFog", label: "No Fog", default: false, desc: "turns fog off and disables the copy's own fog volume scripts that keep turning it back on" },
    { type: "button", label: "Rescan Monsters", onClick: function () { run(function () { S.scanned = false; scanClasses(); refresh(true); notify(mons.length + " monster(s) found", 3, "info", "Horror"); }); } },
]));

// ------------------------------------------------------------------------------------------
// basics
// ------------------------------------------------------------------------------------------
var G = { ok: false, notGT: false, initErr: "" };
var seenErr = {};
function safe(name, fn) { try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } } }
function run(fn) { mainThread(function () { try { fn(); } catch (e) { log("error: " + e); notify(String(e).slice(0, 120), 4, "error", "Horror"); } }); }
function opt(fn, fb) { try { var v = fn(); return (v === undefined || v === null) ? fb : v; } catch (e) { return fb; } }
function img(name) { try { return Il2Cpp.domain.assembly(name).image; } catch (e) { return null; } }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function alive(o) { try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); } catch (e) { return false; } }
function str(v) { try { if (!v || (v.isNull && v.isNull())) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function tr(o) { return o.method("get_transform").invoke(); }
function pos3(o) { return X(tr(o).method("get_position").invoke()); }
function setPos(o, v) { tr(o).method("set_position").invoke(v); }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function same(a, b) { try { return !!a && !!b && a.handle.equals(b.handle); } catch (e) { return false; } }
function col(name, a) { var c = PAL[name] || PAL.White; return [c[0], c[1], c[2], a]; }
function tryClass(names, image) {
    image = image || cs();
    for (var i = 0; i < names.length; i++) { try { var c = image.class(names[i]); if (c) return c; } catch (e) {} }
    return null;
}
function findM(klass, name, count) {
    for (var k = klass; k; k = k.parent) {
        var ms = k.methods;
        for (var i = 0; i < ms.length; i++) if (ms[i].name === name && (count === undefined || ms[i].parameterCount === count)) return ms[i];
    }
    return null;
}
function fieldOf(o, names) { for (var i = 0; i < names.length; i++) { try { var v = o.field(names[i]).value; if (v !== undefined && v !== null) return v; } catch (e) {} } return null; }
function isMono(k) { for (var c = k.parent; c; c = c.parent) if (c.name === "MonoBehaviour") return true; return false; }
function goOf(comp) { return comp.method("get_gameObject").invoke(); }
function goName(go) { return opt(function () { return str(go.method("get_name").invoke()); }, "?"); }
function activeGO(go) { return opt(function () { return !!go.method("get_activeInHierarchy").invoke(); }, false); }

var findTypeM = null;
function isTypeArg(ps) { return ps[0].type.name === "System.Type"; }
function findObjs(klass) {
    var out = [];
    if (!findTypeM) findTypeM = pickM(null, C.UObject, "FindObjectsOfType", 1, isTypeArg);
    var arr = opt(function () { return findTypeM.invoke(klass.type.object); }, null);
    for (var i = 0; arr && i < arr.length; i++) { var o = arr.get(i); if (o && !o.isNull()) out.push(new Il2Cpp.Object(o.handle)); }
    return out;
}
function getComp(go, klass) {
    return opt(function () { var r = pickM(go, C.GameObject, "GetComponent", 1, isTypeArg).invoke(klass.type.object); return r && !r.isNull() ? new Il2Cpp.Object(r.handle) : null; }, null);
}
function pickM(obj, klass, name, count, ok) {
    var ms = [];
    for (var k = klass; k; k = k.parent) ms = ms.concat(k.methods);
    for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.name !== name || m.parameterCount !== count || m.isGeneric || (ok && !ok(m.parameters))) continue;
        return m.isStatic ? m : m.bind(obj);
    }
    throw new Error(name + "/" + count + " overload not found");
}
function newGO(name) {
    var go = C.GameObject.alloc();
    pickM(go, C.GameObject, ".ctor", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name));
    return go;
}
function addComp(go, klass) { return pickM(go, C.GameObject, "AddComponent", 1, isTypeArg).invoke(klass.type.object); }
function destroyNow(go) { try { if (go && !go.isNull()) C.UObject.method("Destroy", 1).invoke(go); } catch (e) {} }
function setActive(go, on) { go.method("SetActive", 1).invoke(on); }
function lookRot(dir) { return C.Quaternion.method("LookRotation", 1).invoke(dir); }

// ------------------------------------------------------------------------------------------
// init: Gorilla Tag's local player + the horror classes
// ------------------------------------------------------------------------------------------
var C = {};
function staticInstance(klass) {
    var ms = ["get_Instance", "get_instance"];
    for (var i = 0; i < ms.length; i++) { try { var v = klass.method(ms[i]).invoke(); if (alive(v)) return v; } catch (e) {} }
    var fs = ["Instance", "instance", "_instance", "<Instance>k__BackingField"];
    for (var j = 0; j < fs.length; j++) { try { var f = klass.field(fs[j]).value; if (alive(f)) return f; } catch (e) {} }
    // obfuscated copies rename the singleton field: take a static field typed as this class
    var hit = null;
    klass.fields.forEach(function (fd) { if (!hit && fd.isStatic && !fd.isLiteral && fd.type.name === klass.type.name) { try { var v = fd.value; if (alive(v)) hit = v; } catch (e) {} } });
    if (hit) return hit;
    var all = findObjs(klass);
    return all.length ? all[0] : null;
}
function init() {
    if (G.ok && alive(G.player) && alive(G.tagger)) return true;
    if (G.notGT) return false;
    G.ok = false;
    try {
        if (!cs()) { G.initErr = "no Assembly-CSharp yet"; return false; }
        if (!C.Player) {
            C.Tagger = tryClass(["GorillaTagger"]);
            C.Player = tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"]);
            if (!C.Tagger || !C.Player) { G.notGT = true; G.initErr = "not a Gorilla Tag copy, staying idle"; log(G.initErr); return false; }
            C.UObject = core().class("UnityEngine.Object");
            C.GameObject = core().class("UnityEngine.GameObject");
            C.Quaternion = core().class("UnityEngine.Quaternion");
            C.Renderer = core().class("UnityEngine.Renderer");
            C.Behaviour = core().class("UnityEngine.Behaviour");
            C.Light = core().class("UnityEngine.Light");
            C.RS = core().class("UnityEngine.RenderSettings");
            C.Camera = core().class("UnityEngine.Camera");
            C.Collider = opt(function () { return img("UnityEngine.PhysicsModule").class("UnityEngine.Collider"); }, null);
            C.Rigidbody = opt(function () { return img("UnityEngine.PhysicsModule").class("UnityEngine.Rigidbody"); }, null);
            C.Agent = opt(function () { return img("UnityEngine.AIModule").class("UnityEngine.AI.NavMeshAgent"); }, null);
            C.Audio = opt(function () { return img("UnityEngine.AudioModule").class("UnityEngine.AudioSource"); }, null);
            C.PN = opt(function () { return img("PhotonUnityNetworking").class("Photon.Pun.PhotonNetwork"); }, null);
            C.PView = opt(function () { return img("PhotonUnityNetworking").class("Photon.Pun.PhotonView"); }, null);
            C.Component = core().class("UnityEngine.Component");
            C.Physics = opt(function () { return img("UnityEngine.PhysicsModule").class("UnityEngine.Physics"); }, null);
        }
        G.player = staticInstance(C.Player);
        G.tagger = staticInstance(C.Tagger);
        if (!alive(G.player) || !alive(G.tagger)) { G.initErr = "game not ready yet (player or tagger is null)"; return false; }
        G.head = fieldOf(G.tagger, ["headCollider"]) || fieldOf(G.player, ["headCollider"]);
        G.lh = fieldOf(G.tagger, ["leftHandTransform"]) || fieldOf(G.player, ["leftHandTransform", "leftControllerTransform"]);
        G.rh = fieldOf(G.tagger, ["rightHandTransform"]) || fieldOf(G.player, ["rightHandTransform", "rightControllerTransform"]);
        G.rb = fieldOf(G.player, ["playerRigidBody", "playerRigidbody", "<playerRigidBody>k__BackingField"]);
        if (!alive(G.rb)) { G.rb = null; G.player.class.fields.forEach(function (f) { if (!G.rb && !f.isStatic && f.type.name === "UnityEngine.Rigidbody") G.rb = G.player.field(f.name).value; }); }
        if (!alive(G.head) || !alive(G.rb)) { G.initErr = "missing head collider or rigidbody"; return false; }
        scanClasses();
        if (!S.spawn) S.spawn = pos3(G.head);
        G.ok = true; G.initErr = "";
        log("init ok: " + S.monCls.length + " monster script(s), " + S.scareCls.length + " jumpscare script(s), " + S.fogCls.length + " fog script(s)" + (C.Agent ? ", NavMesh on" : ""));
    } catch (e) {
        var msg = String(e);
        if (G.initErr !== msg) { G.initErr = msg; log("init failed: " + msg); }
        return false;
    }
    return true;
}

// class scan: once per load. Known names first (so the Status block can say which ones this copy has), then
// anything in Assembly-CSharp that sounds like a monster / jumpscare / fog script.
var KNOWN_MON = ["EnemyManager", "NavMeshEnemyManager", "MonsterAiByOxg", "GorillaEnemyAI", "MonsterAI", "MonsterAi", "Monster",
    "EnemyAI", "EnemyAi", "Enemy", "AIMonster", "MonkeAI", "MonsterController", "EnemyController", "ChaseAI", "GhostAI", "KillerAI",
    "Nextbot", "NextBot", "NextbotAI", "StalkerAI", "AIChase", "ZombieAI", "MonsterFollow", "MonsterChase"];
var RX_MON = /(monst|enemy|ghost|killer|stalker|chaser|nextbot|creature|demon|zombie|skinwalk|lucy|beast)/i;
var RX_MON_AI = /(^AI[A-Z_]|^Ai[A-Z]|[a-z]AI$|[a-z]Ai$)/; // case-sensitive: MonkeAI, AIChase, not "Air" / "Hawaii"
var RX_MON_NOT = /(spawner|button|menu|text|computer|count|trigger ?box|ui$|^ui|sound|audio|music|cosmetic|hunt(computer|manager)|gamemanager|tagmanager|light|teleportaim|mat$|board|sign|kill ?zone|death|scare)/i;
var RX_SCARE = /(jump ?scare|^scare|scare(r|trigger|manager)|kill ?zone|death ?(zone|trigger|box)|kill ?(trigger|box|player)|caught|catch ?player)/i;
var RX_FOG = /fog/i;
var S = { scanned: false, monCls: [], scareCls: [], fogCls: [], spawn: null, safe: null, types: [], tmpl: {} };
function cleanName(n) { return String(n).replace(/\(Clone\)/g, "").replace(/\s+\(\d+\)$/, "").trim(); }
function scanClasses() {
    if (S.scanned) return;
    S.scanned = true; S.monCls = []; S.scareCls = []; S.fogCls = [];
    var seen = {};
    function addTo(list, k) { var h = k.handle.toString(); if (seen[h + list.tag]) return; seen[h + list.tag] = 1; list.push(k); }
    S.monCls.tag = "m"; S.scareCls.tag = "s"; S.fogCls.tag = "f";
    KNOWN_MON.forEach(function (n) { var k = tryClass([n]); if (k && isMono(k)) addTo(S.monCls, k); });
    cs().classes.forEach(function (k) {
        var n = k.name;
        if (n.indexOf("<") >= 0 || k.isEnum || k.namespace && /^(Photon|ExitGames|TMPro|Oculus|OVR|Unity|Valve|Steam|Viveport|Meta|GorillaNetworking)/.test(k.namespace)) return;
        if (!isMono(k)) return;
        if (RX_SCARE.test(n)) { addTo(S.scareCls, k); return; }
        if (RX_FOG.test(n)) { addTo(S.fogCls, k); return; }
        if ((RX_MON.test(n) || RX_MON_AI.test(n)) && !RX_MON_NOT.test(n)) addTo(S.monCls, k);
    });
}

// ------------------------------------------------------------------------------------------
// monster list: one entry per GameObject, refreshed every 1.5 s, positions every frame
// ------------------------------------------------------------------------------------------
var mons = [], monAt = 0;
function myRigGO() { return opt(function () { return goOf(G.player); }, null); }
function refresh(force) {
    var t = Date.now();
    if (!force && t - monAt < 1500) return;
    monAt = t;
    var byGo = {}, out = [];
    function take(comp, klass) {
        var go = opt(function () { return goOf(comp); }, null);
        if (!alive(go) || !activeGO(go)) return;
        var k = go.handle.toString();
        var e = byGo[k];
        if (!e) {
            var old = null;
            for (var i = 0; i < mons.length; i++) if (mons[i].key === k) { old = mons[i]; break; }
            e = byGo[k] = { key: k, go: go, comps: [], name: goName(go), last: old ? old.last : null, chase: old ? old.chase : false, near: old ? old.near : false };
            out.push(e);
        }
        e.comps.push({ c: comp, k: klass });
    }
    S.monCls.forEach(function (k) { findObjs(k).forEach(function (c) { take(c, k); }); });
    if (C.Agent) findObjs(C.Agent).forEach(function (a) { take(a, C.Agent); });
    // never count ourselves (some copies put a NavMeshAgent or "Enemy" script on player rigs)
    var me = myRigGO();
    mons = out.filter(function (e) { return !(me && same(e.go, me)) && e.name.indexOf("VRRig") < 0 && e.name.indexOf("Gorilla Player") < 0; });
    mons.forEach(function (e) {
        e.agent = findAgent(e);
        var n = cleanName(e.name);
        if (S.types.indexOf(n) < 0) S.types.push(n);
        S.tmpl[n] = e.go;
    });
}
function findAgent(e) {
    for (var i = 0; i < e.comps.length; i++) if (C.Agent && e.comps[i].k === C.Agent) return e.comps[i].c;
    return C.Agent ? getComp(e.go, C.Agent) : null;
}
var near = { d: Infinity, e: null };
function monUpdate(dt) {
    refresh(false);
    var head = pos3(G.head);
    near = { d: Infinity, e: null };
    mons.forEach(function (e) {
        if (!alive(e.go)) { e.pos = null; return; }
        e.pos = opt(function () { return pos3(e.go); }, null);
        if (!e.pos) return;
        e.dist = len3(sub3(e.pos, head));
        // chasing = got at least 0.4 m/s closer over the last half second
        var t = Date.now();
        if (!e.last || t - e.last.t > 500) {
            if (e.last) e.chase = (e.last.d - e.dist) / ((t - e.last.t) / 1000) > 0.4 && e.dist < 60;
            e.last = { t: t, d: e.dist };
        }
        if (e.dist < near.d) near = { d: e.dist, e: e };
    });
}

// ------------------------------------------------------------------------------------------
// visuals: materials, boxes, lines, text tags (same approach as big_scary.js)
// ------------------------------------------------------------------------------------------
function setMatNum(m, Mat, name, val) {
    try { pickM(m, Mat, "SetFloat", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val); } catch (e) {}
    try { pickM(m, Mat, "SetInt", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val); } catch (e) {}
}
function colorMat(c) {
    var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader");
    var names = ["Universal Render Pipeline/Unlit", "Hidden/Internal-Colored", "Sprites/Default", "Unlit/Color"];
    for (var i = 0; i < names.length; i++) {
        try {
            var sh = Sh.method("Find").invoke(Il2Cpp.string(names[i]));
            if (!sh || sh.isNull()) continue;
            var m = Mat.alloc();
            pickM(m, Mat, ".ctor", 1, function (ps) { return ps[0].type.name === "UnityEngine.Shader"; }).invoke(sh);
            if (names[i].indexOf("Universal") === 0) {
                setMatNum(m, Mat, "_Surface", 1); setMatNum(m, Mat, "_Blend", 0);
                try { pickM(m, Mat, "EnableKeyword", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_SURFACE_TYPE_TRANSPARENT")); } catch (e) {}
            }
            [["_SrcBlend", 5], ["_DstBlend", 10], ["_ZWrite", 0], ["_ZTest", 8], ["_Cull", 0]].forEach(function (kv) { setMatNum(m, Mat, kv[0], kv[1]); });
            try { m.method("set_color").invoke(c); } catch (e) {}
            try { pickM(m, Mat, "SetColor", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_BaseColor"), c); } catch (e) {}
            try { m.method("set_renderQueue").invoke(4000); } catch (e) {}
            return m;
        } catch (e) {}
    }
    return null;
}
function mkVis() {
    var go = C.GameObject.method("CreatePrimitive").invoke(3);
    try { if (C.Collider) { var c = getComp(go, C.Collider); if (c) C.UObject.method("Destroy", 1).invoke(c); } } catch (e) {}
    return { go: go, mat: null };
}
function visMat(o, mat) {
    if (mat && o.mat !== mat) { try { getComp(o.go, C.Renderer).method("set_sharedMaterial").invoke(mat); o.mat = mat; } catch (e) {} }
}
function setLine(l, from, to, w) {
    var d = sub3(to, from), len = len3(d), t = tr(l.go);
    t.method("set_position").invoke(add3(from, mul3(d, 0.5)));
    if (len > 0.01) t.method("set_rotation").invoke(lookRot(d));
    t.method("set_localScale").invoke([w, w, len]);
}
var mats = {}, matKey = "";
function espMats() {
    var key = [p.color, p.chaseColor, p.alpha].join("|");
    if (key === matKey && mats.box) return mats;
    matKey = key;
    mats = { box: colorMat(col(p.color, p.alpha)), chase: colorMat(col(p.chaseColor, Math.min(0.9, p.alpha + 0.15))),
        line: colorMat(col(p.color, 0.85)), chaseLine: colorMat(col(p.chaseColor, 0.9)) };
    return mats;
}
var tmpCls = null, tagFont = null;
function tmpClass() { if (!tmpCls) tmpCls = img("Unity.TextMeshPro").class("TMPro.TextMeshPro"); return tmpCls; }
function findFont() {
    if (tagFont) return tagFont;
    try {
        var texts = findObjs(img("Unity.TextMeshPro").class("TMPro.TMP_Text"));
        for (var i = 0; i < texts.length && !tagFont; i++) { var f = texts[i].method("get_font").invoke(); if (f && !f.isNull()) tagFont = f; }
    } catch (e) {}
    return tagFont;
}
function mkTag() {
    var go = newGO("HorrorTag");
    var tmp = new Il2Cpp.Object(addComp(go, tmpClass()).handle);
    var f = findFont();
    if (f) tmp.method("set_font").invoke(f);
    tmp.method("set_alignment").invoke(514);
    try { tmp.method("set_richText").invoke(true); } catch (e) {}
    try { tmp.method("set_enableWordWrapping").invoke(false); } catch (e) {}
    try {
        var fm = tmp.method("get_fontMaterial").invoke(), Mat = core().class("UnityEngine.Material");
        ["unity_GUIZTestMode", "_ZTestMode", "_ZTest"].forEach(function (n) { setMatNum(fm, Mat, n, 8); });
        try { fm.method("set_renderQueue").invoke(4000); } catch (e) {}
    } catch (e) {}
    return { go: go, tmp: tmp, txt: "", size: -1 };
}
function setTag(t, at, txt, size, headPos) {
    var tt = tr(t.go);
    tt.method("set_position").invoke(at);
    tt.method("set_rotation").invoke(lookRot(sub3(at, headPos)));
    if (t.txt !== txt) { t.tmp.method("set_text").invoke(Il2Cpp.string(txt)); t.txt = txt; }
    if (t.size !== size) { t.tmp.method("set_fontSize").invoke(size); t.size = size; }
}
function Pool(make) { return { make: make, items: {}, used: {} }; }
function poolGet(pool, key) {
    pool.used[key] = 1;
    var o = pool.items[key];
    if (!o || !alive(o.go)) { o = pool.items[key] = pool.make(); o.shown = false; }
    if (!o.shown) { setActive(o.go, true); o.shown = true; }
    return o;
}
function poolEnd(pool) {
    for (var k in pool.items) {
        if (pool.used[k]) continue;
        var o = pool.items[k];
        if (!alive(o.go)) { delete pool.items[k]; continue; }
        if (o.shown) { try { setActive(o.go, false); } catch (e) {} o.shown = false; }
    }
    pool.used = {};
}
function poolClear(pool) { for (var k in pool.items) destroyNow(pool.items[k].go); pool.items = {}; pool.used = {}; }
var pools = { box: Pool(mkVis), line: Pool(mkVis), tag: Pool(mkTag) };

// rough monster size from its renderers (cached per monster), so the box fits big and small monsters
function monSize(e) {
    if (e.size) return e.size;
    e.size = [1, 2, 1];
    try {
        var rs = pickM(e.go, C.GameObject, "GetComponentsInChildren", 1, isTypeArg).invoke(C.Renderer.type.object), best = null;
        for (var i = 0; rs && i < rs.length; i++) {
            var b = rs.get(i).method("get_bounds").invoke(), s = X(b.method("get_size").invoke());
            if (!best || s[0] * s[1] * s[2] > best[0] * best[1] * best[2]) best = s;
        }
        if (best && best[1] > 0.2 && best[1] < 30) e.size = [Math.max(0.4, best[0]), best[1], Math.max(0.4, best[2])];
    } catch (err) {}
    return e.size;
}
function espStep() {
    var any = p.esp || p.tracers || p.tags;
    if (any && mons.length) {
        var M = espMats(), head = pos3(G.head), hand = opt(function () { return pos3(G.lh); }, head);
        mons.forEach(function (e) {
            if (!e.pos) return;
            var sz = monSize(e), mid = add3(e.pos, [0, sz[1] / 2, 0]);
            if (p.esp) {
                var b = poolGet(pools.box, e.key);
                visMat(b, e.chase ? M.chase : M.box);
                var bt = tr(b.go);
                bt.method("set_position").invoke(mid);
                bt.method("set_rotation").invoke(lookRot([head[0] - mid[0], 0.0001, head[2] - mid[2]]));
                bt.method("set_localScale").invoke([Math.max(sz[0], sz[2]), sz[1], 0.05]);
            }
            if (p.tracers) { var l = poolGet(pools.line, e.key); visMat(l, e.chase ? M.chaseLine : M.line); setLine(l, hand, mid, 0.008); }
            if (p.tags) {
                var txt = e.name.replace(/\(Clone\)/g, "").trim() + "\n" + e.dist.toFixed(0) + "m" + (e.chase ? "  <color=#ffdd33>CHASING</color>" : "");
                setTag(poolGet(pools.tag, e.key), add3(e.pos, [0, sz[1] + 0.4, 0]), txt, Math.max(0.8, Math.min(6, e.dist * 0.06)), head);
            }
        });
    }
    poolEnd(pools.box); poolEnd(pools.line); poolEnd(pools.tag);
}
var radar = { tag: null };
function radarStep() {
    if (!p.radar || !alive(G.lh)) { if (radar.tag && alive(radar.tag.go)) setActive(radar.tag.go, false); return; }
    if (!radar.tag || !alive(radar.tag.go)) radar.tag = mkTag();
    setActive(radar.tag.go, true);
    var head = pos3(G.head), at = add3(pos3(G.lh), [0, 0.12, 0]);
    var txt = !mons.length ? "no monsters" : near.e ? ((near.d < p.alertRange ? "<color=#ff4444>" : "") + near.e.name.replace(/\(Clone\)/g, "").trim() + " " + near.d.toFixed(1) + "m" + (near.d < p.alertRange ? "</color>" : "") + (near.e.chase ? "\n<color=#ffdd33>chasing</color>" : "") + "\n" + mons.length + " monster" + (mons.length === 1 ? "" : "s")) : "";
    setTag(radar.tag, at, txt, 0.35, head);
}
function alertStep() {
    if (!p.alert) return;
    mons.forEach(function (e) {
        if (!e.pos) return;
        var inR = e.dist < p.alertRange;
        if (inR && !e.near) notify(e.name.replace(/\(Clone\)/g, "").trim() + " is " + e.dist.toFixed(0) + " m away" + (e.chase ? " and chasing you" : ""), 3, "warning", "Monster");
        // small hysteresis so it doesn't pop again for someone hovering at the edge
        e.near = inR || (e.near && e.dist < p.alertRange + 3);
    });
}

// ------------------------------------------------------------------------------------------
// survive: local hooks on the monster / jumpscare scripts' touch callbacks, block Application.Quit
// ------------------------------------------------------------------------------------------
var TOUCH = [["OnTriggerEnter", 1], ["OnTriggerStay", 1], ["OnCollisionEnter", 1], ["OnCollisionStay", 1]];
var hooks = { mon: 0, scare: 0, quit: false, done: {} };
// the callback only gets skipped when the thing touching it is us: our body / hands / head. Other players'
// rigs still trigger it as normal, so the monster keeps working for them
function isMine(arg) {
    try {
        if (!arg || arg.isNull()) return false;
        var o = new Il2Cpp.Object(arg.handle);
        var go = opt(function () { return goOf(o); }, null);
        if (!alive(go)) go = opt(function () { return goOf(o.method("get_collider").invoke()); }, null);
        if (!alive(go)) return false;
        var root = opt(function () { return goOf(tr(go).method("get_root").invoke()); }, null);
        var myRoot = opt(function () { return goOf(tr(G.player).method("get_root").invoke()); }, null);
        return !!(root && myRoot && same(root, myRoot));
    } catch (e) { return false; }
}
function hookTouch(klass, flag) {
    var n = 0;
    TOUCH.forEach(function (t) {
        var m = null;
        klass.methods.forEach(function (x) { if (!m && x.name === t[0] && x.parameterCount === t[1]) m = x; });
        if (!m) return;
        var key = klass.handle.toString() + t[0];
        if (hooks.done[key]) { n++; return; }
        try {
            var name = t[0];
            m.implementation = function (arg) {
                if (p[flag] && isMine(arg)) return;
                return this.method(name, 1).invoke(arg);
            };
            hooks.done[key] = 1; n++;
        } catch (e) { log("hook " + klass.name + "." + t[0] + ": " + e); }
    });
    return n;
}
function hookStep() {
    if (!S.monCls.length && !S.scareCls.length) return; // not a horror copy: never hook anything
    if (p.noCatch && !hooks.mon) { S.monCls.forEach(function (k) { hooks.mon += hookTouch(k, "noCatch"); }); if (!hooks.mon) hooks.mon = -1; log("can't be caught: " + Math.max(0, hooks.mon) + " callback(s) hooked"); }
    if (p.noScare && !hooks.scare) { S.scareCls.forEach(function (k) { hooks.scare += hookTouch(k, "noScare"); }); if (!hooks.scare) hooks.scare = -1; log("no jumpscares: " + Math.max(0, hooks.scare) + " callback(s) hooked"); }
    if (p.noQuit && !hooks.quit) {
        hooks.quit = true;
        try {
            var App = core().class("UnityEngine.Application");
            App.methods.forEach(function (m) {
                if (m.name !== "Quit") return;
                var c = m.parameterCount;
                m.implementation = function (code) {
                    if (p.noQuit) { notify("the game tried to quit itself, blocked", 3, "warning", "Horror"); log("blocked Application.Quit"); return; }
                    return c ? App.method("Quit", 1).invoke(code) : App.method("Quit", 0).invoke();
                };
            });
        } catch (e) { log("quit hook: " + e); }
    }
}
// jumpscare scripts often show a GameObject (a face on your camera) and play a sound from Update or a coroutine,
// not only from the touch callbacks. While No Jumpscares is on those are kept hidden / silent, and their
// quit / teleport / freeze switches turned off (put back when it's turned off).
var scare = { at: 0, list: [], saved: {} };
function scareStep() {
    var t = Date.now();
    if (!S.scareCls.length) return;
    if (t - scare.at > 1000) {
        scare.at = t; scare.list = [];
        S.scareCls.forEach(function (k) { findObjs(k).forEach(function (c) { scare.list.push(c); }); });
    }
    scare.list.forEach(function (c) {
        if (!alive(c)) return;
        c.class.fields.forEach(function (f) {
            if (f.isStatic) return;
            var tn = f.type.name, key = c.handle.toString() + f.name;
            if (tn === "System.Boolean" && /quit|teleport|tp$|freeze|ragdoll/i.test(f.name)) {
                if (p.noScare) { if (!(key in scare.saved)) scare.saved[key] = { c: c, f: f.name, v: c.field(f.name).value }; c.field(f.name).value = false; }
            } else if (p.noScare && tn === "UnityEngine.GameObject" && /scare|face|image|screen|ragdoll/i.test(f.name)) {
                var go = opt(function () { return c.field(f.name).value; }, null);
                if (alive(go) && opt(function () { return go.method("get_activeSelf").invoke(); }, false)) setActive(go, false);
            } else if (p.noScare && tn === "UnityEngine.AudioSource") {
                var a = opt(function () { return c.field(f.name).value; }, null);
                if (alive(a) && opt(function () { return a.method("get_isPlaying").invoke(); }, false)) a.method("Stop").invoke();
            }
        });
    });
    if (!p.noScare) {
        for (var k in scare.saved) { var s = scare.saved[k]; try { if (alive(s.c)) s.c.field(s.f).value = s.v; } catch (e) {} }
        scare.saved = {};
    }
}

// a teleport that sticks: GT moves the body by how far the hands travelled since last frame, so the saved last
// hand / head positions move with you (same as gtag_copies.js teleportHeadTo)
function shiftField(o, names, d) {
    for (var i = 0; i < names.length; i++) {
        try { var v = o.field(names[i]).value, c = X(v); v.field("x").value = c[0] + d[0]; v.field("y").value = c[1] + d[1]; v.field("z").value = c[2] + d[2]; return; } catch (e) {}
    }
}
function teleportHeadTo(target) {
    var d = sub3(target, pos3(G.head)), np = add3(pos3(G.player), d);
    [["lastHeadPosition"], ["lastLeftHandPosition", "dfzb"], ["lastRightHandPosition", "dfzc"]].forEach(function (ns) { shiftField(G.player, ns, d); });
    try { G.rb.method("set_position").invoke(np); } catch (e) {}
    setPos(G.player, np);
    G.rb.method("set_velocity").invoke([0, 0, 0]);
}
function setSafeSpot() { S.safe = pos3(G.head); notify("safe spot saved", 2, "info", "Horror"); }
var esc = { at: 0 };
function goSafe(why) {
    var to = S.safe || S.spawn;
    if (!to) to = add3(pos3(G.head), [0, 25, 0]);
    // if the monster is camping the safe spot, go up from it instead
    if (near.e && near.e.pos && len3(sub3(near.e.pos, to)) < p.escapeRange + 2) to = add3(to, [0, 20, 0]);
    teleportHeadTo(to);
    if (why !== "button") notify("escaped from " + (near.e ? near.e.name.replace(/\(Clone\)/g, "").trim() : "monster"), 2, "info", "Horror");
}
function escapeStep() {
    if (!p.autoEscape || !near.e || near.d > p.escapeRange) return;
    var t = Date.now();
    if (t - esc.at < 2500) return;
    esc.at = t;
    goSafe("auto");
}

// ------------------------------------------------------------------------------------------
// host: monster speed / blind / move. Speed + range values are found by field name on each monster script
// ------------------------------------------------------------------------------------------
var SPEED_MUL = { "Normal": 1, "Frozen": 0, "Slow": 0.35, "Fast": 2, "Super Fast": 4 };
var host = { at: 0, saved: {}, applied: "Normal|false" };
function isMaster() { return opt(function () { return !!C.PN.method("get_IsMasterClient").invoke(); }, false); }
function inRoom() { return opt(function () { return !!C.PN.method("get_InRoom").invoke(); }, false); }
function floatFields(c, rx, notRx) {
    var out = [];
    for (var k = c.class; k && k.name !== "MonoBehaviour"; k = k.parent) {
        k.fields.forEach(function (f) { if (!f.isStatic && f.type.name === "System.Single" && rx.test(f.name) && !(notRx && notRx.test(f.name))) out.push(f.name); });
    }
    return out;
}
function saveSet(obj, field, v) {
    var key = obj.handle.toString() + "|" + field;
    if (!(key in host.saved)) host.saved[key] = { o: obj, f: field, v: obj.field(field).value };
    obj.field(field).value = v(host.saved[key].v);
}
function hostStep() {
    var want = p.monSpeed + "|" + p.monBlind, t = Date.now();
    if (want === "Normal|false") {
        if (host.applied !== want) {
            for (var k in host.saved) { var s = host.saved[k]; try { if (s.agent) { if (alive(s.agent)) s.agent.method("set_speed").invoke(s.v); } else if (alive(s.o)) s.o.field(s.f).value = s.v; } catch (e) {} }
            mons.forEach(function (e) { try { if (alive(e.agent)) { e.agent.method("set_isStopped").invoke(false); } } catch (er) {} });
            host.saved = {}; host.applied = want;
        }
        return;
    }
    if (host.applied === want && t - host.at < 500) return;
    host.at = t; host.applied = want;
    var mul = SPEED_MUL[p.monSpeed];
    mons.forEach(function (e) {
        e.comps.forEach(function (cc) {
            var c = cc.c;
            if (C.Agent && cc.k === C.Agent) return; // agent speed is a property, done below
            floatFields(c, /speed/i, /rotat|turn|anim|lerp/i).forEach(function (f) { saveSet(c, f, function (v) { return v * mul; }); });
            if (p.monBlind) floatFields(c, /(detect|chase|chanse|sight|vision|view|aggro|follow).*(range|dist|radius)|^(range|radius)$/i).forEach(function (f) { saveSet(c, f, function () { return 0; }); });
        });
        if (alive(e.agent)) {
            try {
                var key = e.agent.handle.toString() + "|agentSpeed";
                if (!(key in host.saved)) host.saved[key] = { agent: e.agent, v: e.agent.method("get_speed").invoke() };
                e.agent.method("set_speed").invoke(host.saved[key].v * mul);
                e.agent.method("set_isStopped").invoke(mul === 0);
            } catch (er) {}
        }
    });
}
// the NavMeshAgent speed isn't a field, so it's put back by its own entry
var restoreAgents = function () {
    for (var k in host.saved) { var s = host.saved[k]; if (s.agent) { try { if (alive(s.agent)) s.agent.method("set_speed").invoke(s.v); } catch (e) {} } }
};
function moveMon(e, to) {
    var warped = false;
    if (alive(e.agent)) { try { warped = !!e.agent.method("Warp", 1).invoke(to); } catch (er) {} }
    if (!warped) {
        setPos(e.go, to);
        var rb = C.Rigidbody ? getComp(e.go, C.Rigidbody) : null;
        if (rb) { try { rb.method("set_position").invoke(to); rb.method("set_velocity").invoke([0, 0, 0]); } catch (er) {} }
    }
}
function flatLook() {
    var look = X(tr(G.head).method("get_forward").invoke()), l = len3([look[0], 0, look[2]]);
    return l > 0.01 ? [look[0] / l, 0, look[2] / l] : [0, 0, 1];
}
function moveMonsters(where) {
    refresh(true);
    if (!mons.length) throw new Error("no monsters found");
    if (inRoom() && !isMaster()) notify("you're not master: only your copy moves, the owner will move it back", 4, "warning", "Horror");
    var head = pos3(G.head), look = X(tr(G.head).method("get_forward").invoke());
    var flat = len3([look[0], 0, look[2]]) > 0.01 ? mul3([look[0], 0, look[2]], 1 / len3([look[0], 0, look[2]])) : [0, 0, 1];
    mons.forEach(function (e, i) {
        var to = where === "me" ? add3(head, add3(mul3(flat, 3 + i), [0, -1.2, 0])) : add3(S.spawn || head, [((i % 3) - 1) * 4, -400, 0]);
        if (where === "away") to = [head[0] + 300 + i * 5, head[1] - 400, head[2]];
        moveMon(e, to);
    });
    notify(mons.length + " monster(s) " + (where === "me" ? "brought to you" : "sent away"), 3, "info", "Horror");
}

// ------------------------------------------------------------------------------------------
// monster gun: a line from the right hand that locks onto the monster nearest the aim line
// ------------------------------------------------------------------------------------------
var mg = { line: null, dot: null, trig: false, grab: null, grabDist: 0, hidden: [], mat: null };
function gunObjs() {
    if (mg.line && alive(mg.line.go)) return;
    var go = newGO("HorrorGunLine");
    var LR = core().class("UnityEngine.LineRenderer");
    var lr = new Il2Cpp.Object(addComp(go, LR).handle);
    lr.method("set_startWidth").invoke(0.012); lr.method("set_endWidth").invoke(0.012);
    mg.mat = colorMat([1, 0.25, 0.25, 0.9]);
    if (mg.mat) lr.method("set_material").invoke(mg.mat);
    var dot = mkVis();
    tr(dot.go).method("set_localScale").invoke([0.12, 0.12, 0.12]);
    visMat(dot, mg.mat);
    mg.line = { go: go, lr: lr }; mg.dot = dot.go;
}
function gunShow(on) { if (mg.line && alive(mg.line.go)) { setActive(mg.line.go, on); setActive(mg.dot, on); } }
function gunClear() { if (mg.line) { destroyNow(mg.line.go); destroyNow(mg.dot); } mg.line = mg.dot = null; }
function rayPoint(from, dir) {
    var best = null;
    if (!C.Physics) return null;
    try {
        var hits = pickM(null, C.Physics, "RaycastAll", 4, function (ps) { return /Vector3$/.test(ps[0].type.name) && /Vector3$/.test(ps[1].type.name); }).invoke(add3(from, mul3(dir, 0.2)), dir, 300.0, -129);
        var bd = Infinity;
        for (var i = 0; hits && i < hits.length; i++) {
            var pt = X(hits.get(i).method("get_point").invoke()), d = len3(sub3(pt, from));
            if (d > 0.05 && d < bd) { bd = d; best = pt; }
        }
    } catch (e) {}
    return best;
}
// lock-on: monster whose middle is closest to the aim line (within ~2 m, or a bit more far away)
function aimMon(from, dir) {
    var best = null, bs = Infinity;
    mons.forEach(function (e) {
        if (!e.pos) return;
        var mid = add3(e.pos, [0, monSize(e)[1] / 2, 0]), v = sub3(mid, from);
        var along = v[0] * dir[0] + v[1] * dir[1] + v[2] * dir[2];
        if (along < 0.5 || along > 250) return;
        var off = len3(sub3(v, mul3(dir, along)));
        if (off > Math.max(2, along * 0.06)) return;
        if (off < bs) { bs = off; best = { e: e, at: mid, along: along }; }
    });
    return best;
}
// per-monster freeze, same field rules as the host speed tool, saved on the monster entry
function freezeMon(e, on) {
    if (on) {
        e.frz = e.frz || {};
        e.comps.forEach(function (cc) {
            if (C.Agent && cc.k === C.Agent) return;
            floatFields(cc.c, /speed/i, /rotat|turn|anim|lerp/i).forEach(function (f) {
                var key = cc.c.handle.toString() + "|" + f;
                if (!(key in e.frz)) e.frz[key] = { o: cc.c, f: f, v: cc.c.field(f).value };
                cc.c.field(f).value = 0;
            });
        });
        if (alive(e.agent)) { try { if (!("agent" in e.frz)) e.frz.agent = { a: e.agent, v: e.agent.method("get_speed").invoke() }; e.agent.method("set_speed").invoke(0); e.agent.method("set_isStopped").invoke(true); } catch (er) {} }
        e.frozen = true;
    } else {
        for (var k in e.frz || {}) {
            var s = e.frz[k];
            try { if (s.a) { if (alive(s.a)) { s.a.method("set_speed").invoke(s.v); s.a.method("set_isStopped").invoke(false); } } else if (alive(s.o)) s.o.field(s.f).value = s.v; } catch (er) {}
        }
        e.frz = {}; e.frozen = false;
    }
}
// frozen state lives on the entry; refresh() builds new entries, so carry it over by key
var frozenKeys = {};
function frozenStep() {
    mons.forEach(function (e) { if (frozenKeys[e.key] && !e.frozen) { e.frz = frozenKeys[e.key].frz; freezeMon(e, true); frozenKeys[e.key] = e; } });
}
function unhideAll() {
    var n = 0;
    mg.hidden.forEach(function (go) { try { if (alive(go)) { setActive(go, true); n++; } } catch (e) {} });
    mg.hidden = [];
    refresh(true);
    notify(n + " monster(s) back", 2, "info", "Horror");
}
function pnDestroy(go) {
    var m = null;
    C.PN.methods.forEach(function (x) { if (!m && x.name === "Destroy" && x.parameterCount === 1 && x.parameters[0].type.name === "UnityEngine.GameObject") m = x; });
    if (!m) throw new Error("PhotonNetwork.Destroy(GameObject) not found");
    m.invoke(go);
}
function monGunStep() {
    var on = p.monGun && input.grip(1) && alive(G.rh);
    if (!on) { gunShow(false); mg.grab = null; mg.trig = false; return; }
    gunObjs();
    var from = pos3(G.rh), dir = X(tr(G.rh).method("get_forward").invoke());
    var lock = p.gunMode === "Spawn Monster" ? null : aimMon(from, dir);
    var wall = rayPoint(from, dir);
    var to = mg.grab ? add3(from, mul3(dir, mg.grabDist)) : lock ? lock.at : (wall || add3(from, mul3(dir, 30)));
    mg.line.lr.method("SetPosition").invoke(0, from); mg.line.lr.method("SetPosition").invoke(1, to);
    tr(mg.dot).method("set_position").invoke(to);
    gunShow(true);
    var trig = input.trigger(1) > 0.6, press = trig && !mg.trig;
    mg.trig = trig;
    if (p.gunMode === "Grab") {
        if (!trig) { mg.grab = null; return; }
        if (press && lock) { mg.grab = lock.e; mg.grabDist = lock.along; }
        if (mg.grab && alive(mg.grab.go)) moveMon(mg.grab, sub3(to, [0, monSize(mg.grab)[1] / 2, 0]));
        return;
    }
    if (!press) return;
    if (p.gunMode === "Spawn Monster") { spawnMon(wall || to); return; }
    if (!lock) { notify("no monster on your aim line", 2, "warning", "Horror"); return; }
    var e = lock.e, nm = cleanName(e.name);
    switch (p.gunMode) {
        case "Freeze / Unfreeze":
            if (frozenKeys[e.key]) { freezeMon(e, false); delete frozenKeys[e.key]; notify(nm + " unfrozen", 2, "info", "Horror"); }
            else { freezeMon(e, true); frozenKeys[e.key] = e; notify(nm + " frozen", 2, "info", "Horror"); }
            break;
        case "Send Away":
            moveMon(e, [e.pos[0] + 300, e.pos[1] - 400, e.pos[2]]);
            notify(nm + " sent away", 2, "info", "Horror");
            break;
        case "Teleport To It":
            teleportHeadTo(add3(e.pos, add3(mul3(dir, -2.5), [0, 1.6, 0])));
            break;
        case "Hide (local)":
            setActive(e.go, false); mg.hidden.push(e.go); refresh(true);
            notify(nm + " hidden (only for you)", 2, "info", "Horror");
            break;
        case "Destroy (master)":
            if (inRoom() && !isMaster()) throw new Error("only the master client can destroy a networked monster");
            if (C.PView && getComp(e.go, C.PView)) pnDestroy(e.go); else destroyNow(e.go);
            refresh(true);
            notify(nm + " destroyed", 2, "info", "Horror");
            break;
    }
}

// ------------------------------------------------------------------------------------------
// spawn monsters: PhotonNetwork.Instantiate by prefab name (the monster's object name), or a local copy
// ------------------------------------------------------------------------------------------
var spawned = [];
function pnSpawnM(room) {
    var want = room ? "InstantiateRoomObject" : "Instantiate", hit = null;
    C.PN.methods.forEach(function (m) {
        if (hit || m.name !== want || !m.isStatic || m.parameterCount < 3) return;
        var ps = m.parameters;
        if (ps[0].type.name === "System.String" && /Vector3$/.test(ps[1].type.name) && /Quaternion$/.test(ps[2].type.name)) hit = m;
    });
    return hit;
}
function spawnType() {
    if (!S.types.length) throw new Error("no monster seen yet, nothing to copy");
    return S.types[Math.min(p.spawnIdx, S.types.length - 1)];
}
function spawnMon(at) {
    var name = spawnType(), rot = lookRot(flatLook()), go = null, how = "";
    if (p.spawnHow.indexOf("Networked") === 0) {
        if (!C.PN || !inRoom()) throw new Error("join a room first to spawn networked (or pick Local only)");
        var m = (isMaster() && pnSpawnM(true)) || pnSpawnM(false);
        if (!m) throw new Error("PhotonNetwork.Instantiate not found");
        var args = [Il2Cpp.string(name), at, rot];
        for (var i = 3; i < m.parameterCount; i++) args.push(m.parameters[i].type.name === "System.Byte" ? 0 : ptr(0));
        try { go = m.invoke.apply(m, args); } catch (e) { go = null; }
        if (!alive(go)) throw new Error("'" + name + "' isn't a Photon prefab in this copy, so it can't be spawned for everyone. use Spawn As: Local only");
        how = "net";
    } else {
        var tmpl = S.tmpl[name];
        if (!alive(tmpl)) throw new Error("no live '" + name + "' left to copy");
        // copy it while the original is switched off, so the copy's scripts (and its PhotonView, which would
        // clash with the original's view id) don't wake up before their network parts are stripped
        var was = activeGO(tmpl);
        if (was) setActive(tmpl, false);
        try {
            go = pickM(null, C.UObject, "Instantiate", 3, function (ps) { return ps[0].type.name === "UnityEngine.Object" && /Vector3$/.test(ps[1].type.name); }).invoke(tmpl, at, rot);
            go = new Il2Cpp.Object(go.handle);
            var comps = pickM(go, C.GameObject, "GetComponentsInChildren", 2, function (ps) { return isTypeArg(ps) && ps[1].type.name === "System.Boolean"; }).invoke(C.Component.type.object, true);
            var dImm = pickM(null, C.UObject, "DestroyImmediate", 1);
            for (var j = comps.length - 1; j >= 0; j--) {
                var c = comps.get(j), ns = opt(function () { return c.class.namespace; }, "");
                if (/^Photon/.test(ns)) { try { dImm.invoke(c); } catch (er) {} }
            }
        } finally { if (was) setActive(tmpl, true); }
        setActive(go, true);
        how = "local";
    }
    spawned.push({ go: go, how: how });
    while (spawned.length > p.spawnCap) removeSpawned(spawned.shift());
    refresh(true);
    notify(name + " spawned" + (how === "local" ? " (only you see it)" : ""), 2, "info", "Horror");
}
function removeSpawned(s) {
    try { if (!alive(s.go)) return; if (s.how === "net") pnDestroy(s.go); else destroyNow(s.go); } catch (e) { log("remove spawned: " + e); }
}
function clearSpawned() {
    var n = spawned.length;
    while (spawned.length) removeSpawned(spawned.shift());
    refresh(true);
    notify(n + " spawned monster(s) removed", 2, "info", "Horror");
}

// ------------------------------------------------------------------------------------------
// world: flashlight + no fog
// ------------------------------------------------------------------------------------------
var fl = { go: null, light: null, key: "" };
function flashStep() {
    if (!p.flash) { if (fl.go && alive(fl.go)) { destroyNow(fl.go); } fl.go = null; fl.light = null; return; }
    var cam = opt(function () { return C.Camera.method("get_main").invoke(); }, null);
    var parent = alive(cam) ? tr(cam) : tr(G.head);
    if (!fl.go || !alive(fl.go)) {
        fl.go = newGO("HorrorFlashlight");
        fl.light = new Il2Cpp.Object(addComp(fl.go, C.Light).handle);
        fl.light.method("set_type").invoke(0); // spot
        try { fl.light.method("set_shadows").invoke(0); } catch (e) {}
        fl.light.method("set_color").invoke([1, 0.96, 0.85, 1]);
        tr(fl.go).method("SetParent", 2).invoke(parent, false);
        tr(fl.go).method("set_localPosition").invoke([0, 0, 0.1]);
        fl.key = "";
    }
    var key = [p.flashRange, p.flashPower, p.flashAngle].join("|");
    if (key !== fl.key) {
        fl.key = key;
        fl.light.method("set_range").invoke(p.flashRange);
        fl.light.method("set_intensity").invoke(p.flashPower);
        fl.light.method("set_spotAngle").invoke(p.flashAngle);
    }
}
var fog = { on: false, saved: null, comps: [], at: 0 };
function fogStep() {
    if (p.noFog) {
        if (!fog.on) { fog.saved = { fog: C.RS.method("get_fog").invoke() }; fog.on = true; }
        var t = Date.now();
        if (t - fog.at > 1000) {
            fog.at = t;
            S.fogCls.forEach(function (k) {
                findObjs(k).forEach(function (c) {
                    if (!opt(function () { return c.method("get_enabled").invoke(); }, false)) return;
                    c.method("set_enabled").invoke(false);
                    fog.comps.push(c);
                });
            });
        }
        if (C.RS.method("get_fog").invoke()) C.RS.method("set_fog").invoke(false);
    } else if (fog.on) {
        fog.comps.forEach(function (c) { try { if (alive(c)) c.method("set_enabled").invoke(true); } catch (e) {} });
        fog.comps = [];
        try { C.RS.method("set_fog").invoke(fog.saved.fog); } catch (e) {}
        fog.on = false;
    }
}

// ------------------------------------------------------------------------------------------
// main loop
// ------------------------------------------------------------------------------------------
var last = Date.now();
onFrame(function () {
    var t = Date.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (!init()) return;
    safe("monsters", function () { monUpdate(dt); });
    safe("esp", espStep);
    safe("radar", radarStep);
    safe("alert", alertStep);
    safe("hooks", hookStep);
    safe("scare", scareStep);
    safe("escape", escapeStep);
    safe("host", hostStep);
    safe("frozen", frozenStep);
    safe("monster gun", monGunStep);
    safe("flashlight", flashStep);
    safe("fog", fogStep);
});

// the cleanup below switches settings off to undo them: remember yours, or turning the plugin off / reloading it wipes them
var keepSet = {};
onDisable(function () { for (var k in p) keepSet[k] = p[k]; });
onDisable(function () {
    try { for (var k in pools) poolClear(pools[k]); } catch (e) {}
    try { if (radar.tag) destroyNow(radar.tag.go); radar.tag = null; } catch (e) {}
    try { gunClear(); } catch (e) {}
    try { mons.forEach(function (e) { if (e.frozen) freezeMon(e, false); }); frozenKeys = {}; } catch (e) {}
    try { unhideAll(); } catch (e) {}
    try { while (spawned.length) removeSpawned(spawned.shift()); } catch (e) {}
    try { p.flash = false; flashStep(); } catch (e) {}
    try { p.noFog = false; fogStep(); } catch (e) {}
    try { p.noScare = false; scareStep(); } catch (e) {}
    try { restoreAgents(); p.monSpeed = "Normal"; p.monBlind = false; hostStep(); } catch (e) {}
    // the touch / quit hooks stay installed but check their switch, and the switches are off now
    p.noCatch = false; p.noQuit = false;
});
onDisable(function () { for (var k in keepSet) p[k] = keepSet[k]; });

tab(function (ui) {
    ui.separator();
    ui.text("STATUS");
    if (G.initErr) { ui.text("waiting: " + G.initErr); return; }
    if (!G.ok) return;
    ui.text("monster scripts: " + (S.monCls.length ? S.monCls.map(function (k) { return k.name; }).join(", ") : "none") + (C.Agent ? "  (+ NavMeshAgents)" : ""));
    ui.text("jumpscare scripts: " + (S.scareCls.length ? S.scareCls.map(function (k) { return k.name; }).join(", ") : "none"));
    if (S.fogCls.length) ui.text("fog scripts: " + S.fogCls.map(function (k) { return k.name; }).join(", "));
    ui.text("monsters now: " + mons.length + (near.e ? "  |  nearest " + near.e.name + " " + near.d.toFixed(1) + " m" : ""));
    if (S.types.length) ui.text("spawn types: " + S.types.map(function (n, i) { return (i === Math.min(p.spawnIdx, S.types.length - 1) ? "> " : "") + i + " " + n; }).join(", "));
    if (spawned.length) ui.text("you spawned " + spawned.length + " / " + p.spawnCap);
    if (inRoom()) ui.text(isMaster() ? "you are master: host tools stick" : "not master: host tools only change your copy");
    if (hooks.mon > 0 || hooks.scare > 0) ui.text("hooked: " + Math.max(0, hooks.mon) + " monster + " + Math.max(0, hooks.scare) + " jumpscare callback(s)");
    if (p.noCatch && hooks.mon < 0) ui.text("can't be caught: this copy's monster has no touch callbacks to block");
});

// herophoiba.js - com.smartmelon.herophoiba plugin for the universal menu.
// game: com.smartmelon.herophoiba
// No dump was available when this was built. Everything game-specific is found at runtime by
// scanning class/field names and verifying by type, the same way the Big Scary port found its
// scrambled fields — not by hardcoded offsets. Exact names that couldn't be inferred are marked
// // FILL: with the grep to run against an Il2CppDumper dump.cs once you have one.
//
// Recipe to get a dump: pull lib/arm64-v8a/libil2cpp.so + assets/bin/Data/Managed/Metadata/
// global-metadata.dat from the APK, run Il2CppDumper against the pair, grep dump.cs for the
// class names noted below.
//
// What is in here:
//   Movement   speed, fly, noclip, gravity presets, platforms, teleport gun, dash, no tag freeze
//   Cosmetics  auto-detects the unlock/inventory controller, unlocks everything it finds
//   Monsters   ESP (auto-discovered monster classes) + Become Monster via MonsterPlayer
//   Players    ESP, tracers, name tags (auto-discovered player class)
//   You        set name
//
// Left out vs the Big Scary source this is ported from: combat/ammo/aim-assist (no "Gun" class
// confirmed to exist here), host tools, RGB color (no confirmed color-set call for this game).

var input = ui.input;
var X = ui.read3;
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y", "Right Grip", "Left Grip"];
var PAL = { "Red": [1, 0.25, 0.25], "Orange": [1, 0.6, 0.2], "Yellow": [1, 0.9, 0.3], "Green": [0.35, 1, 0.45], "Cyan": [0.3, 0.85, 1], "Purple": [0.7, 0.45, 1], "Pink": [1, 0.45, 0.8], "White": [0.95, 0.95, 0.95] };
var PAL_NAMES = Object.keys(PAL);

var p = props([
    { type: "label", label: "Movement" },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", key: "speedMul", label: "Speed Multiplier", min: 1, max: 6, default: 1.5, decimals: 2 },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "hold the button to fly where you look" },
    { type: "select", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 2, max: 40, default: 12, decimals: 1 },
    { type: "bool", key: "noclip", label: "Noclip", default: false },
    { type: "select", key: "noclipBtn", label: "Noclip Button", options: BTNS, default: "Right Trigger" },
    { type: "select", key: "gravity", label: "Gravity", options: ["Normal", "Low", "Moon", "Zero", "High", "Reverse"], default: "Normal" },
    { type: "bool", key: "tpGun", label: "Teleport Gun [G + T]", default: false },
    { type: "bool", key: "dash", label: "Dash [A]", default: false },
    { type: "float", key: "dashForce", label: "Dash Force", min: 4, max: 30, default: 12, decimals: 0 },
    { type: "bool", key: "noFreeze", label: "No Tag Freeze", default: false },

    { type: "label", label: "Cosmetics" },
    { type: "button", label: "Unlock All Cosmetics", onClick: function () { try { unlockAllCosmetics(); } catch (e) { notify("Unlock failed: " + e); } } },
    { type: "button", label: "Rescan Cosmetics Controller", onClick: function () { cosmState.klass = null; cosmState.inst = null; try { unlockAllCosmetics(); } catch (e) { notify("Rescan failed: " + e); } } },

    { type: "label", label: "Monsters" },
    { type: "bool", key: "botEsp", label: "Monster ESP", default: false },
    { type: "bool", key: "botTracers", label: "Monster Tracers", default: false },
    { type: "bool", key: "botTags", label: "Monster Name + Distance", default: false },
    { type: "select", key: "botColor", label: "Monster Color", options: PAL_NAMES, default: "Red" },
    { type: "float", key: "espAlpha", label: "ESP Opacity", min: 0.05, max: 0.8, default: 0.3, decimals: 2 },

    { type: "label", label: "Become Monster (MonsterPlayer)" },
    { type: "float", key: "monsterIndex", label: "Monster Index", min: 0, max: 31, default: 0, decimals: 0, desc: "which entry in MonsterPlayer's type list to become" },
    { type: "button", label: "Become Monster", onClick: function () { try { becomeMonster(p.monsterIndex | 0); } catch (e) { notify("Become failed: " + e); } } },
    { type: "button", label: "Revert To Human", onClick: function () { try { revertHuman(); } catch (e) { notify("Revert failed: " + e); } } },

    { type: "label", label: "Players" },
    { type: "bool", key: "plEsp", label: "Player ESP", default: false },
    { type: "bool", key: "plTracers", label: "Player Tracers", default: false },
    { type: "bool", key: "plTags", label: "Player Name Tags", default: false },
    { type: "select", key: "plColor", label: "Player Color", options: PAL_NAMES, default: "Cyan" },

    { type: "label", label: "You" },
    { type: "text", key: "newName", label: "New Name", default: "" },
    { type: "button", label: "Apply Name", onClick: function () { try { applyName(); } catch (e) { notify("Name failed: " + e); } } },
]);

// ------------------------------------------------------------------------------------------
// core helpers (engine-generic — unchanged from the Big Scary harness)
// ------------------------------------------------------------------------------------------
var G = {};
var seenErr = {};
function safe(name, fn) { try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } } }
function img(name) { return Il2Cpp.domain.assembly(name).image; }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function physics() { return img("UnityEngine.PhysicsModule"); }
function opt(fn, fallback) { try { var v = fn(); return (v === undefined || v === null) ? fallback : v; } catch (e) { return fallback; } }
function alive(o) { try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); } catch (e) { return false; } }
function tr(o) { return o.method("get_transform").invoke(); }
function pos3(o) { return X(tr(o).method("get_position").invoke()); }
function fwdOf(o) { return X(tr(o).method("get_forward").invoke()); }
function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
function mul3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function same(a, b) { try { return !!a && !!b && !a.isNull() && !b.isNull() && a.handle.equals(b.handle); } catch (e) { return false; } }
function cstr(v) { try { if (!v || (v.isNull && v.isNull())) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function col(name, a) { var c = PAL[name] || PAL.White; return [c[0], c[1], c[2], a]; }
function now() { return Date.now(); }

function pickM(obj, klass, name, count, ok) {
    try { var m = obj.method(name, count); if (!ok || ok(m.parameters)) return m; } catch (e) {}
    var ms = klass.methods;
    for (var i = 0; i < ms.length; i++) {
        var m2 = ms[i];
        if (m2.name !== name || m2.parameterCount !== count) continue;
        if (ok && !ok(m2.parameters)) continue;
        if (m2.isStatic) return m2;
        if (typeof m2.bind === "function") return m2.bind(obj);
    }
    throw new Error(name + "/" + count + " overload not found");
}
function getComp(go, klass) {
    var tries = [
        function () { var m = go.method("GetComponent", 1); if (m.parameters[0].type.name !== "System.Type") throw 0; return m.invoke(klass.type.object); },
        function () { return go.method("GetComponent", 0).inflate(klass).invoke(); },
    ];
    for (var i = 0; i < tries.length; i++) { try { var r = tries[i](); if (r && !r.isNull()) return r; } catch (e) {} }
    return null;
}
function addComp(go, klass) {
    var tries = [
        function () { var m = go.method("AddComponent", 1); if (m.parameters[0].type.name !== "System.Type") throw 0; return m.invoke(klass.type.object); },
        function () { return go.method("AddComponent", 0).inflate(klass).invoke(); },
    ];
    for (var i = 0; i < tries.length; i++) { try { var r = tries[i](); if (r && !r.isNull()) return r; } catch (e) {} }
    throw new Error("AddComponent " + klass.name + " failed");
}
function findObjs(klass) {
    var arr = null;
    try { arr = pickM(G.UObject, G.UObject, "FindObjectsOfType", 1, function (ps) { return ps[0].type.name === "System.Type"; }).invoke(klass.type.object); } catch (e) {}
    if (!arr) { try { arr = G.UObject.method("FindObjectsOfType").inflate(klass).invoke(); } catch (e) {} }
    var out = [];
    for (var i = 0; arr && i < arr.length; i++) { var o = arr.get(i); if (o && !o.isNull()) out.push(new Il2Cpp.Object(o.handle)); }
    return out;
}
function newGO(name) {
    var go = G.GameObject.alloc();
    pickM(go, G.GameObject, ".ctor", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name));
    return go;
}
function destroyNow(go) { try { if (go && !go.isNull()) G.UObject.method("Destroy", 1).invoke(go); } catch (e) {} }
function setActive(go, on) { go.method("SetActive", 1).invoke(on); }
function lookRot(dir) { return G.Quaternion.method("LookRotation", 1).invoke(dir); }

function btnHeld(name) {
    switch (name) {
        case "Right Trigger": return input.trigger(1) > 0.6;
        case "Left Trigger": return input.trigger(0) > 0.6;
        case "A": return !!input.primary(1);
        case "B": return !!input.secondary(1);
        case "X": return !!input.primary(0);
        case "Y": return !!input.secondary(0);
        case "Right Grip": return !!input.grip(1);
        case "Left Grip": return !!input.grip(0);
    }
    return false;
}

// ------------------------------------------------------------------------------------------
// NEW generic discovery helpers — these replace hardcoded game-specific class names
// everywhere in this port, since no dump was available to pull real names from.
// ------------------------------------------------------------------------------------------

// all classes in an image whose name contains `substr`, case-insensitive
function classesByNameContains(image, substr) {
    var out = [], s = substr.toLowerCase();
    var list = opt(function () { return image.classes; }, []);
    for (var i = 0; i < list.length; i++) {
        var c = list[i];
        if (String(c.name).toLowerCase().indexOf(s) >= 0) out.push(c);
    }
    return out;
}

// classic C# singleton pattern first (public static T Instance/instance of the class's own type),
// falls back to the first live scene instance of the type.
function findInstance(klass) {
    try {
        var fs = klass.fields;
        for (var i = 0; i < fs.length; i++) {
            if (!fs[i].isStatic) continue;
            if (fs[i].type.name !== klass.name) continue;
            var v = opt(function () { return fs[i].value; }, null);
            if (alive(v)) return v;
        }
    } catch (e) {}
    var all = findObjs(klass);
    return all.length ? all[0] : null;
}

// find the first method on `klass` whose name matches (case-insensitive) one of `names` and
// whose parameter count is `count`. Used for every "I know the class but not the exact verb" spot.
function pickMethodByNames(klass, names, count) {
    var ms = klass.methods;
    for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.parameterCount !== count) continue;
        for (var j = 0; j < names.length; j++) {
            if (m.name.toLowerCase() === names[j].toLowerCase()) return m;
        }
    }
    return null;
}

// find the first field on `klass` whose name matches one of the regexes and whose type name
// contains `typeHint` (e.g. "List", "Boolean"). Used for the cosmetics heuristic below.
function pickFieldByPattern(klass, patterns, typeHint) {
    var fs = klass.fields;
    for (var i = 0; i < fs.length; i++) {
        var f = fs[i];
        if (f.isStatic) continue;
        if (typeHint && String(f.type.name).indexOf(typeHint) < 0) continue;
        for (var j = 0; j < patterns.length; j++) {
            if (patterns[j].test(f.name)) return f;
        }
    }
    return null;
}

// ------------------------------------------------------------------------------------------
// visuals (engine-generic, unchanged)
// ------------------------------------------------------------------------------------------
function setMatInt(m, Mat, name, val) { pickM(m, Mat, "SetInt", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val); }
function setMatFloat(m, Mat, name, val) { pickM(m, Mat, "SetFloat", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val); }
function matFlag(m, Mat, name, val) { try { setMatFloat(m, Mat, name, val); } catch (e) {} try { setMatInt(m, Mat, name, val); } catch (e) {} }
function colorMat(c, overlay) {
    var Mat = core().class("UnityEngine.Material"), Sh = core().class("UnityEngine.Shader");
    var names = overlay
        ? ["Universal Render Pipeline/Unlit", "Sprites/Default", "Hidden/Internal-Colored", "GUI/Text Shader"]
        : ["Universal Render Pipeline/Unlit", "Unlit/Color", "Sprites/Default", "Hidden/Internal-Colored"];
    for (var i = 0; i < names.length; i++) {
        try {
            var sh = Sh.method("Find").invoke(Il2Cpp.string(names[i]));
            if (!sh || sh.isNull()) continue;
            var m = Mat.alloc();
            pickM(m, Mat, ".ctor", 1, function (ps) { return ps[0].type.name === "UnityEngine.Shader"; }).invoke(sh);
            var urp = names[i].indexOf("Universal") === 0;
            if (overlay && urp) {
                matFlag(m, Mat, "_Surface", 1); matFlag(m, Mat, "_Blend", 0);
                matFlag(m, Mat, "_SrcBlend", 5); matFlag(m, Mat, "_DstBlend", 10);
                matFlag(m, Mat, "_ZWrite", 0); matFlag(m, Mat, "_ZTest", 8); matFlag(m, Mat, "_Cull", 0);
                try { pickM(m, Mat, "EnableKeyword", 1, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_SURFACE_TYPE_TRANSPARENT")); } catch (e) {}
            } else if (overlay && names[i] !== "GUI/Text Shader") {
                [["_ZTest", 8], ["_ZWrite", 0], ["_Cull", 0], ["_SrcBlend", 5], ["_DstBlend", 10]].forEach(function (kv) { try { setMatInt(m, Mat, kv[0], kv[1]); } catch (e) {} });
            }
            try { m.method("set_color").invoke(c); } catch (e) {}
            try { pickM(m, Mat, "SetColor", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string("_BaseColor"), c); } catch (e) {}
            if (overlay) { try { m.method("set_renderQueue").invoke(4000); } catch (e) {} }
            return m;
        } catch (e) {}
    }
    return null;
}
function mkVis(mat, kind) {
    var go = G.GameObject.method("CreatePrimitive").invoke(kind);
    try { var c = getComp(go, G.Collider); if (c) G.UObject.method("Destroy", 1).invoke(c); } catch (e) {}
    if (mat) { try { getComp(go, G.Renderer).method("set_sharedMaterial").invoke(mat); } catch (e) {} }
    return { go: go, mat: mat };
}
function visMat(o, mat) { if (mat && o.mat !== mat) { try { getComp(o.go, G.Renderer).method("set_sharedMaterial").invoke(mat); o.mat = mat; } catch (e) {} } }
function setLine(l, from, to, w) {
    var d = sub3(to, from), len = len3(d), t = tr(l.go);
    t.method("set_position").invoke(add3(from, mul3(d, 0.5)));
    if (len > 0.01) t.method("set_rotation").invoke(lookRot(d));
    t.method("set_localScale").invoke([w || 0.01, w || 0.01, len]);
}
var mats = {}, matKey = "";
function espMats() {
    var key = [p.botColor, p.plColor, p.espAlpha].join("|");
    if (key === matKey && mats.bot) return mats;
    matKey = key;
    mats = {
        bot: colorMat(col(p.botColor, p.espAlpha), true),
        botLine: colorMat(col(p.botColor, 0.85), true),
        pl: colorMat(col(p.plColor, p.espAlpha), true),
        plLine: colorMat(col(p.plColor, 0.85), true),
    };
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
    var go = newGO("HPTag");
    var tmp = addComp(go, tmpClass());
    var f = findFont();
    if (f) tmp.method("set_font").invoke(f);
    tmp.method("set_alignment").invoke(514);
    try { tmp.method("set_richText").invoke(true); } catch (e) {}
    try { tmp.method("set_enableWordWrapping").invoke(false); } catch (e) {}
    try {
        var fm = tmp.method("get_fontMaterial").invoke(), Mat = core().class("UnityEngine.Material");
        ["unity_GUIZTestMode", "_ZTestMode", "_ZTest"].forEach(function (n) { try { setMatInt(fm, Mat, n, 8); } catch (e) {} });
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
var pools = {
    botBox: Pool(function () { return mkVis(null, 3); }),
    botLine: Pool(function () { return mkVis(null, 3); }),
    botTag: Pool(mkTag),
    plBox: Pool(function () { return mkVis(null, 3); }),
    plLine: Pool(function () { return mkVis(null, 3); }),
    plTag: Pool(mkTag),
};

// ------------------------------------------------------------------------------------------
// init: local player + locomotion.
// FILL: GorillaLocomotion.Player is assumed because it's the near-universal movement base for
// Quest monkey/chase-style games. If herophoiba doesn't use it, grep dump.cs for a class with a
// UnityEngine.Rigidbody field plus "maxJumpSpeed"/"jumpMultiplier" floats and swap the name below.
// ------------------------------------------------------------------------------------------
function findLocalPlayer() {
    var fs = G.PL.fields;
    for (var i = 0; i < fs.length; i++) {
        if (!fs[i].isStatic || fs[i].type.name !== "GorillaLocomotion.Player") continue;
        var v = opt(function () { return fs[i].value; }, null);
        if (alive(v)) return v;
    }
    var all = findObjs(G.PL);
    return all.length ? all[0] : null;
}
function init() {
    if (G.ok && alive(G.player)) return true;
    G.ok = false;
    try {
        if (!G.Vector3) {
            G.Vector3 = core().class("UnityEngine.Vector3");
            G.Quaternion = core().class("UnityEngine.Quaternion");
            G.GameObject = core().class("UnityEngine.GameObject");
            G.Renderer = core().class("UnityEngine.Renderer");
            G.UObject = core().class("UnityEngine.Object");
            G.Collider = physics().class("UnityEngine.Collider");
            G.PL = cs().class("GorillaLocomotion.Player"); // FILL: confirm against dump.cs
            G.rbField = G.PL.fields.filter(function (f) { return !f.isStatic && f.type.name === "UnityEngine.Rigidbody"; })[0];
            if (!G.rbField) throw new Error("no Rigidbody field on GorillaLocomotion.Player — class name assumption is wrong, see FILL note");
        }
        var pl = findLocalPlayer();
        if (!alive(pl)) { G.initErr = "no local player yet (still loading?)"; return false; }
        G.player = pl;
        G.rb = pl.field(G.rbField.name).value;
        G.head = opt(function () { return pl.field("headCollider").value; }, null);
        G.body = opt(function () { return pl.field("bodyCollider").value; }, null);
        G.rh = opt(function () { return pl.field("rightHandTransform").value; }, null);
        G.base = { maxJump: pl.field("maxJumpSpeed").value, jump: pl.field("jumpMultiplier").value };
        G.ok = true; G.initErr = "";
        noclipOn = false; speedWas = false;
        log("init ok");
    } catch (e) {
        var msg = String(e);
        if (G.initErr !== msg) { G.initErr = msg; log("init failed: " + msg); }
        return false;
    }
    return true;
}

// ------------------------------------------------------------------------------------------
// movement (unchanged mechanics, same as Big Scary)
// ------------------------------------------------------------------------------------------
var speedWas = false;
function speedStep() {
    if (p.speed) {
        G.player.field("maxJumpSpeed").value = G.base.maxJump * p.speedMul;
        speedWas = true;
    } else if (speedWas) {
        G.player.field("maxJumpSpeed").value = G.base.maxJump;
        speedWas = false;
    }
}
function flyStep(dt) {
    if (!p.fly || !btnHeld(p.flyBtn) || !G.head) return;
    var dir = fwdOf(G.head);
    G.rb.method("set_velocity").invoke(mul3(dir, p.flySpeed));
}
var noclipOn = false, noclipSaved = null;
function noclipSet(on) {
    var off = G.PL.field("locomotionEnabledLayers").offset, h = G.player.handle.add(off);
    if (on) {
        noclipSaved = { mask: h.readS32() };
        h.writeS32(0);
        try { if (G.head) G.head.method("set_enabled").invoke(false); } catch (e) {}
        try { if (G.body) G.body.method("set_enabled").invoke(false); } catch (e) {}
    } else if (noclipSaved) {
        h.writeS32(noclipSaved.mask);
        try { if (G.head) G.head.method("set_enabled").invoke(true); } catch (e) {}
        try { if (G.body) G.body.method("set_enabled").invoke(true); } catch (e) {}
        noclipSaved = null;
    }
    noclipOn = on;
}
function noclipStep() { var want = p.noclip && btnHeld(p.noclipBtn); if (want !== noclipOn) noclipSet(want); }
var GRAV = { "Low": 4.5, "Moon": 8.2, "Zero": 9.81, "High": -9.81, "Reverse": 19.6 };
function gravityStep() { var g = GRAV[p.gravity]; if (g) G.rb.method("AddForce", 2).invoke([0, g, 0], 5); }
function rayHit(origin, dir, dist, maskOverride) {
    var P = physics().class("UnityEngine.Physics");
    var mask = maskOverride || opt(function () { return G.player.handle.add(G.PL.field("locomotionEnabledLayers").offset).readS32(); }, -5) || -5;
    if (!G.rayAll) G.rayAll = P.method("RaycastAll", 4).overload("UnityEngine.Vector3", "UnityEngine.Vector3", "System.Single", "System.Int32");
    var hits = G.rayAll.invoke(origin, dir, dist, mask), best = null;
    for (var i = 0; hits && i < hits.length; i++) {
        var h = hits.get(i), d = Number(h.method("get_distance").invoke());
        if (!best || d < best.dist) best = { point: X(h.method("get_point").invoke()), normal: X(h.method("get_normal").invoke()), dist: d };
    }
    return best;
}
var gun = { line: null, dot: null, prevTrig: false };
function gunHide() { if (gun.line) setActive(gun.line.go, false); if (gun.dot) setActive(gun.dot.go, false); }
function teleportTo(target) {
    tr(G.player).method("set_position").invoke(target);
    try { G.rb.method("set_position").invoke(target); G.rb.method("set_velocity").invoke([0, 0, 0]); } catch (e) {}
}
function tpGunStep() {
    if (!p.tpGun || !input.grip(1) || !G.rh) { gunHide(); gun.prevTrig = false; return; }
    var from = pos3(G.rh), dir = fwdOf(G.rh);
    var hit = rayHit(add3(from, mul3(dir, 0.1)), dir, 200);
    if (!hit) { gunHide(); return; }
    if (!gun.line) gun.line = mkVis(colorMat([0.7, 0.45, 1, 0.8], true), 3);
    if (!gun.dot) gun.dot = mkVis(colorMat([0.7, 0.45, 1, 0.9], true), 0);
    setLine(gun.line, from, hit.point, 0.008);
    var dt = tr(gun.dot.go);
    dt.method("set_position").invoke(hit.point);
    dt.method("set_localScale").invoke([0.15, 0.15, 0.15]);
    setActive(gun.line.go, true); setActive(gun.dot.go, true);
    var trig = input.trigger(1) > 0.6;
    if (trig && !gun.prevTrig) teleportTo(add3(hit.point, add3(mul3(hit.normal, 0.4), [0, 0.9, 0])));
    gun.prevTrig = trig;
}
function gunClear() { if (gun.line) destroyNow(gun.line.go); if (gun.dot) destroyNow(gun.dot.go); gun.line = gun.dot = null; }
var dashPrev = false;
function dashStep() {
    var a = !!input.primary(1);
    if (p.dash && a && !dashPrev) G.rb.method("AddForce", 2).invoke(mul3(fwdOf(G.head || G.player), p.dashForce), 2);
    dashPrev = a;
}
function noFreezeStep() { if (p.noFreeze && opt(function () { return G.player.field("disableMovement").value; }, false)) G.player.field("disableMovement").value = false; }

// ------------------------------------------------------------------------------------------
// Cosmetics — auto-discovered unlock controller.
// FILL: this is a heuristic, not a confirmed class. Run it once, check the log line it prints
// (class name + field names it touched), then if it's wrong or partial: grep dump.cs for
// "Cosmetic" / "Skin" / "Unlock", find the real inventory class, and replace cosmState.klass
// below with cs().class("ExactName") directly — much more reliable than the heuristic.
// ------------------------------------------------------------------------------------------
var cosmState = { klass: null, inst: null };
function findCosmeticsClass() {
    if (cosmState.klass) return cosmState.klass;
    var cands = classesByNameContains(cs(), "Cosmetic")
        .concat(classesByNameContains(cs(), "Skin"))
        .concat(classesByNameContains(cs(), "Unlock"))
        .concat(classesByNameContains(cs(), "Inventory"));
    for (var i = 0; i < cands.length; i++) {
        var inst = findInstance(cands[i]);
        if (inst) { cosmState.klass = cands[i]; cosmState.inst = inst; return cands[i]; }
    }
    return null;
}
function unlockAllCosmetics() {
    var klass = findCosmeticsClass();
    if (!klass) { notify("No cosmetics/unlock controller found — see FILL note in source"); return; }
    var inst = cosmState.inst;
    var touched = [];

    // boolean "unlock everything" switches — common pattern: unlockAll / hasAllItems / allUnlocked
    var boolField = pickFieldByPattern(klass, [/unlock.?all/i, /all.?unlock/i, /has.?all/i], "Boolean");
    if (boolField) { inst.field(boolField.name).value = true; touched.push(boolField.name + "=true"); }

    // owned-vs-all list pairs — common pattern: ownedItems/unlockedItems vs allItems/catalogItems
    var ownedField = pickFieldByPattern(klass, [/owned/i, /unlocked/i, /have/i, /purchased/i], "List");
    var allField = pickFieldByPattern(klass, [/^all/i, /catalog/i, /available/i, /definitions/i], "List");
    if (ownedField && allField) {
        try {
            var owned = inst.field(ownedField.name).value;
            var allItems = inst.field(allField.name).value;
            var n = allItems.method("get_Count").invoke();
            for (var i = 0; i < n; i++) {
                var item = allItems.method("get_Item").invoke(i);
                try { owned.method("Add", 1).invoke(item); } catch (e) {}
            }
            touched.push(ownedField.name + " += " + n + " from " + allField.name);
        } catch (e) { log("cosmetics list copy failed: " + e); }
    }

    if (!touched.length) {
        notify("Found " + klass.name + " but no recognizable unlock fields — grep dump.cs for it manually");
        return;
    }
    notify("Cosmetics: touched " + touched.length + " field(s) on " + klass.name);
    log("cosmetics unlock on " + klass.name + ": " + touched.join(", "));
}

// ------------------------------------------------------------------------------------------
// Monsters — ESP via auto-discovered "Monster"-named classes, scanned dynamically since the
// exact AI class names are unknown here.
// ------------------------------------------------------------------------------------------
var monSrcClasses = null;
function monsterClasses() {
    if (!monSrcClasses) monSrcClasses = classesByNameContains(cs(), "Monster");
    return monSrcClasses;
}
var mons = [], monScanAt = 0;
function prettyName(o) {
    var cn = opt(function () { return o.class.name; }, "Monster");
    return cn.replace(/(Behaviour|Behavior|Monster)+$/g, "").replace(/([a-z])([A-Z])/g, "$1 $2").trim() || "Monster";
}
function monScan() {
    var t = now();
    if (t - monScanAt < 700) return;
    monScanAt = t;
    var seen = {}, out = [];
    monsterClasses().forEach(function (k) {
        findObjs(k).forEach(function (o) {
            var key = o.handle.toString();
            if (seen[key]) return;
            seen[key] = 1;
            out.push({ o: o, key: key, name: prettyName(o) });
        });
    });
    mons = out;
}
function monsWanted() { return p.botEsp || p.botTracers || p.botTags; }
function monUpdate() {
    if (!monsWanted() || !G.head) { mons = []; return; }
    monScan();
    var head = pos3(G.head);
    mons = mons.filter(function (m) { return alive(m.o); });
    mons.forEach(function (m) {
        m.pos = opt(function () { return pos3(m.o); }, null);
        m.dist = m.pos ? len3(sub3(m.pos, head)) : Infinity;
    });
}
function monEspStep() {
    if (!G.head) return;
    var M = (p.botEsp || p.botTracers) ? espMats() : null;
    var head = pos3(G.head), hand = (p.botTracers && G.rh) ? pos3(G.rh) : null;
    mons.forEach(function (m) {
        if (!m.pos) return;
        var center = add3(m.pos, [0, 1.1, 0]);
        if (p.botEsp) {
            var box = poolGet(pools.botBox, m.key);
            visMat(box, M.bot);
            var bt = tr(box.go);
            bt.method("set_position").invoke(center);
            bt.method("set_rotation").invoke(lookRot([head[0] - center[0], 0.0001, head[2] - center[2]]));
            bt.method("set_localScale").invoke([1.2, 2.2, 0.05]);
        }
        if (p.botTracers && hand) { var l = poolGet(pools.botLine, m.key); visMat(l, M.botLine); setLine(l, hand, center, 0.01); }
        if (p.botTags) setTag(poolGet(pools.botTag, m.key), add3(m.pos, [0, 2.6, 0]), m.name + "\n" + m.dist.toFixed(0) + "m", Math.max(1.5, Math.min(8, m.dist * 0.09)), head);
    });
    poolEnd(pools.botBox); poolEnd(pools.botLine); poolEnd(pools.botTag);
}

// ------------------------------------------------------------------------------------------
// Become Monster via MonsterPlayer.
// Class name taken as given — treated as confirmed, not a heuristic guess. The exact swap/revert
// method name is NOT known, so this probes a list of common verbs by name + param count.
// FILL: if none of the probed names match, grep dump.cs for "class MonsterPlayer" and read the
// method list directly, then hardcode mth_become / mth_revert below instead of probing.
// ------------------------------------------------------------------------------------------
var mpState = { klass: null, inst: null, becomeM: null, revertM: null };
function monsterPlayer() {
    if (!mpState.klass) {
        mpState.klass = opt(function () { return cs().class("MonsterPlayer"); }, null);
        if (!mpState.klass) { notify("MonsterPlayer class not found — confirm exact name from dump"); return null; }
    }
    if (!alive(mpState.inst)) mpState.inst = findInstance(mpState.klass);
    if (!alive(mpState.inst)) { notify("MonsterPlayer found but no live instance yet"); return null; }
    if (!mpState.becomeM) {
        mpState.becomeM = pickMethodByNames(mpState.klass,
            ["BecomeMonster", "SetMonster", "BecomeMonsterType", "SwitchToMonster", "Possess", "SpawnAsMonster", "SetMonsterIndex", "ChangeMonster"], 1);
    }
    if (!mpState.revertM) {
        mpState.revertM = pickMethodByNames(mpState.klass,
            ["BecomeHuman", "RevertToHuman", "BecomePlayer", "Unpossess", "ReturnToHuman", "SetHuman"], 0);
    }
    return mpState;
}
function becomeMonster(index) {
    var mp = monsterPlayer();
    if (!mp) return;
    if (!mp.becomeM) { notify("No become-monster method matched on MonsterPlayer — see FILL note"); return; }
    try {
        // try int param first, fall back to casting via Il2Cpp's numeric wrapper if the param is an enum
        mp.becomeM.invoke.call(mp.becomeM.bind ? mp.becomeM.bind(mp.inst) : mp.becomeM, index);
        notify("Became monster index " + index);
    } catch (e) {
        try { mp.inst.method(mp.becomeM.name, 1).invoke(index); notify("Became monster index " + index); }
        catch (e2) { notify("Become invoke failed: " + e2); }
    }
}
function revertHuman() {
    var mp = monsterPlayer();
    if (!mp) return;
    if (!mp.revertM) { notify("No revert method matched on MonsterPlayer — see FILL note"); return; }
    try { mp.inst.method(mp.revertM.name, 0).invoke(); notify("Reverted to human"); }
    catch (e) { notify("Revert invoke failed: " + e); }
}

// ------------------------------------------------------------------------------------------
// Players — auto-discovered player class (looks for a "Player"-named class with a PhotonView field)
// ------------------------------------------------------------------------------------------
var plClassCache = null;
function playerClass() {
    if (plClassCache) return plClassCache;
    var cands = classesByNameContains(cs(), "Player").concat(classesByNameContains(cs(), "VRPlayer"));
    for (var i = 0; i < cands.length; i++) {
        var hasPV = cands[i].fields.some(function (f) { return !f.isStatic && f.type.name === "Photon.Pun.PhotonView"; });
        if (hasPV) { plClassCache = cands[i]; break; }
    }
    return plClassCache;
}
var plList = { list: [], at: 0 };
function playerEspStep() {
    if (!G.head) return;
    var want = p.plEsp || p.plTracers || p.plTags;
    var klass = want ? playerClass() : null;
    if (klass) {
        var t = now();
        if (t - plList.at > 1000) { plList.at = t; plList.list = findObjs(klass); }
        var M = espMats(), head = pos3(G.head), hand = G.rh ? pos3(G.rh) : null;
        plList.list.forEach(function (pl) {
            if (!alive(pl) || same(pl, G.player)) return;
            var ht = opt(function () { return tr(pl); }, null);
            if (!ht) return;
            var hp = X(ht.method("get_position").invoke()), k = pl.handle.toString();
            if (p.plEsp) {
                var box = poolGet(pools.plBox, k);
                visMat(box, M.pl);
                var bt = tr(box.go);
                bt.method("set_position").invoke(add3(hp, [0, 0.9, 0]));
                bt.method("set_rotation").invoke(lookRot([head[0] - hp[0], 0.0001, head[2] - hp[2]]));
                bt.method("set_localScale").invoke([0.45, 1.8, 0.05]);
            }
            if (p.plTracers && hand) { var l = poolGet(pools.plLine, k); visMat(l, M.plLine); setLine(l, hand, hp, 0.007); }
            if (p.plTags) {
                var d = len3(sub3(hp, head));
                setTag(poolGet(pools.plTag, k), add3(hp, [0, 2.1, 0]), "player\n" + d.toFixed(0) + "m", Math.max(0.8, Math.min(5, d * 0.06)), head);
            }
        });
    }
    poolEnd(pools.plBox); poolEnd(pools.plLine); poolEnd(pools.plTag);
}

// ------------------------------------------------------------------------------------------
// You: name via PhotonNetwork nickname (near-universal Photon call, should work regardless of
// this game's own wrapper around it)
// ------------------------------------------------------------------------------------------
function photon() { return img("PhotonUnityNetworking").class("Photon.Pun.PhotonNetwork"); }
function applyName() {
    var n = String(p.newName || "").trim();
    if (!n) { notify("Type a name first"); return; }
    photon().method("set_NickName", 1).invoke(Il2Cpp.string(n));
    notify("Name set to " + n);
}

// ------------------------------------------------------------------------------------------
// main loop
// ------------------------------------------------------------------------------------------
var last = Date.now();
onFrame(function () {
    var t = Date.now(), dt = Math.min(0.1, (t - last) / 1000); last = t;
    if (!init()) return;
    safe("speed", speedStep);
    safe("fly", function () { flyStep(dt); });
    safe("noclip", noclipStep);
    safe("gravity", gravityStep);
    safe("tpgun", tpGunStep);
    safe("dash", dashStep);
    safe("nofreeze", noFreezeStep);
    safe("monsters", monUpdate);
    safe("monesp", monEspStep);
    safe("players", playerEspStep);
});

onDisable(function () {
    try { for (var k in pools) poolClear(pools[k]); } catch (e) {}
    try { gunClear(); } catch (e) {}
    if (!G.ok || !alive(G.player)) return;
    try { if (noclipOn) noclipSet(false); } catch (e) {}
    try { if (speedWas) G.player.field("maxJumpSpeed").value = G.base.maxJump; } catch (e) {}
});

tab(function (ui) {
    ui.separator();
    ui.text("STATUS");
    if (G.initErr) ui.text("waiting: " + G.initErr);
    ui.text("monsters tracked: " + mons.length + "  (classes scanned: " + (monSrcClasses ? monSrcClasses.length : "?") + ")");
    ui.text("cosmetics controller: " + (cosmState.klass ? cosmState.klass.name : "not scanned yet — click Unlock All Cosmetics"));
    ui.text("MonsterPlayer: " + (mpState.klass ? (mpState.becomeM ? "ready (" + mpState.becomeM.name + ")" : "found, no become-method matched") : "not probed yet — click Become Monster"));
});
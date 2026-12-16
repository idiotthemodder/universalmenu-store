// game: com.shiftworksvr.monkrot
// monkrot.js - Monk Rot (ShiftWorks VR) plugin for the universal menu (v0.1).
// Built blind against 0.7.2 (Unity 6, metadata v108: no Cpp2IL; names from Dumps/monkrot/monkrot_types.txt, made
// by slicing the metadata string pool). Many MonkRot methods are obfuscated (oNNNN), so everything here goes by
// readable names and checks field types at runtime. Use "Dump Classes" (Dev) once in game for the next pass.
//
// Netcode: Photon Fusion + custom "ShiftShack" auth (Photon.VR.Replicator: Banned / BlockedReason / joinfail).
// Ban risk: libshiftrot.so does attestation (shift_attest) + root (shift_singularity_proc) checks. Use an alt.
//
//   Status     ban / block reason / join failure straight from the Replicator, round + my role
//   Movement   speed, fly, noclip, gravity, platforms, dash, long arms (GorillaLocomotion.Player, GT style)
//   ESP        players + monster(s) boxes / tracers / name tags (monster = roundmanager Monster / Monster2)
//   Monster    monsterkit speed + reach multipliers, no stun, punch escape boost (ScriptableObject floats)
//   Grab       grabfeelsettings radius / reach speed / throw power, easy escape (grabescape punch thresholds)
//   Event      gift ESP (giftlink, gold via giftrules.goldid); disguise reveal on tags (disguiselook wearer/target)
//   QoL        + no scream fx, ghost fly speed, short death screen, blackout vision (RenderSettings ambient/fog while dark), no limb loss (armrip tear distance)
//   Network    hide/hush own nametag (ownertag), force vote (RoundPlayer.set_vote), lag-all gore spam, remote arm rip (sigs via Dump Classes)
//   Cosmetic   + name/skin spoof (RoundPlayer set_skinname/set_skincolour); Owner    + owner gun (ownergun.set_wanted/walls); QoL + no ragdoll (monkeyrig)
//   Owner      force OwnerAccess.isowner / testbuild (unlocks the dev owner menu + owner gun if client-side)
//   Shop       dev catalog + canbuy (experimental)
//   Dev        dump MonkRot / Photon.VR / GorillaLocomotion classes to persistentDataPath/monkrot_dump.txt

var input = ui.input;
var X = ui.read3;
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y", "Right Grip", "Left Grip"];
var PAL = { "Red": [1, 0.25, 0.25], "Orange": [1, 0.6, 0.2], "Yellow": [1, 0.9, 0.3], "Green": [0.35, 1, 0.45], "Cyan": [0.3, 0.85, 1], "Purple": [0.7, 0.45, 1], "Pink": [1, 0.45, 0.8], "White": [0.95, 0.95, 0.95] };
var PAL_NAMES = Object.keys(PAL);

var p = props([
    { type: "label", label: "Movement" },
    { type: "bool", key: "speed", label: "Speed Boost", default: false },
    { type: "float", key: "speedMul", label: "Speed Multiplier", min: 1, max: 6, default: 1.5, decimals: 2 },
    { type: "float", key: "jumpMul", label: "Jump Multiplier", min: 1, max: 3, default: 1.2, decimals: 2 },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "hold the button to fly where you look" },
    { type: "select", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 2, max: 40, default: 12, decimals: 1 },
    { type: "bool", key: "noclip", label: "Noclip", default: false, desc: "hold the button to pass through walls" },
    { type: "select", key: "noclipBtn", label: "Noclip Button", options: BTNS, default: "Right Trigger" },
    { type: "select", key: "gravity", label: "Gravity", options: ["Normal", "Low", "Moon", "Zero", "High", "Reverse"], default: "Normal" },
    { type: "bool", key: "platforms", label: "Platforms [grips]", default: false },
    { type: "bool", key: "dash", label: "Dash [A]", default: false },
    { type: "float", key: "dashForce", label: "Dash Force", min: 4, max: 30, default: 12, decimals: 0 },
    { type: "bool", key: "noFreeze", label: "No Movement Lock", default: false, desc: "keeps disableMovement off" },

    { type: "label", label: "ESP" },
    { type: "bool", key: "esp", label: "Player + Monster ESP", default: false },
    { type: "bool", key: "tracers", label: "Tracers", default: false },
    { type: "bool", key: "tags", label: "Name + Distance Tags", default: false },
    { type: "select", key: "monColor", label: "Monster Color", options: PAL_NAMES, default: "Red" },
    { type: "select", key: "plColor", label: "Player Color", options: PAL_NAMES, default: "Cyan" },
    { type: "bool", key: "disguiseReveal", label: "Disguise Reveal", default: false, desc: "tags show who a disguised monster is wearing (needs tags)" },
    { type: "bool", key: "giftEsp", label: "Gift ESP", default: false, desc: "boxes + tags on event gifts (gold in yellow)" },
    { type: "button", label: "Spam Gifts (Rainbow)", onClick: function () { try { spamGifts(); } catch (e) { notify("Gift spawn failed: " + e); } } },
    { type: "float", key: "espAlpha", label: "ESP Opacity", min: 0.05, max: 0.8, default: 0.3, decimals: 2 },

    { type: "label", label: "Monster (when you are the monster)" },
    { type: "float", key: "monSpeed", label: "Monster Speed x", min: 1, max: 4, default: 1, decimals: 2, desc: "monsterkit.monsterspeed" },
    { type: "float", key: "monReach", label: "Monster Reach x", min: 1, max: 4, default: 1, decimals: 2, desc: "monsterkit.monsterreach" },
    { type: "float", key: "survReach", label: "Survivor Reach x", min: 1, max: 4, default: 1, decimals: 2, desc: "monsterkit.survivorreach" },
    { type: "bool", key: "noStun", label: "No Stun / Dizzy", default: false, desc: "zeros stunsettings" },
    { type: "bool", key: "punchBoost", label: "Big Escape Punch Boost", default: false, desc: "escapepunchsettings speed boost x3" },

    { type: "label", label: "Grab / Escape" },
    { type: "float", key: "grabRadius", label: "Grab Radius x", min: 1, max: 4, default: 1, decimals: 2, desc: "grabfeelsettings.handgrabradius" },
    { type: "float", key: "grabSpeed", label: "Reach Grab Speed x", min: 1, max: 4, default: 1, decimals: 2, desc: "grabfeelsettings.reachgrabmaxspeed" },
    { type: "float", key: "throwMul", label: "Throw Power x", min: 1, max: 4, default: 1, decimals: 2, desc: "throwspeedmultiplier + throwmaxspeed" },
    { type: "bool", key: "easyEscape", label: "Easy Escape", default: false, desc: "weaker punches count (grabescape thresholds x0.25); the monster's client still judges it" },

    { type: "label", label: "Cosmetic (networked - everyone sees/hears)" },
    { type: "select", key: "furColor", label: "Fur Color", options: ["(keep)"].concat(PAL_NAMES), default: "(keep)" },
    { type: "bool", key: "rgb", label: "RGB Fur", default: false, desc: "cycles your fur color" },
    { type: "select", key: "voiceFx", label: "Voice FX", options: ["(keep)", "Off", "Monster", "Squeak"], default: "(keep)" },
    { type: "text", key: "spoofName", label: "Spoof Name", default: "", desc: "name everyone sees; rich text tags ok; blank = keep" },
    { type: "color", key: "spoofColor", default: [0.3, 0.85, 1, 1], desc: "skin colour everyone sees" },
    { type: "bool", key: "keepSpoof", label: "Keep Spoof Applied", default: false, desc: "re-applies name/skin every 1s (respawn resets it)" },
    { type: "button", label: "Apply Name / Skin", onClick: function () { try { applySpoof(false); } catch (e) { notify("Spoof failed: " + e); } } },

    { type: "label", label: "Survival / QoL" },
    { type: "button", label: "Heal Broken Limbs", onClick: function () { try { healLimbs(); } catch (e) { notify("Heal failed: " + e); } } },
    { type: "bool", key: "autoHeal", label: "Auto Heal Limbs", default: false, desc: "clears BrokenBones every frame" },
    { type: "bool", key: "brighter", label: "Brighter Lights", default: false, desc: "raises headlights intensity on the dark floors" },
    { type: "float", key: "brightMul", label: "Brightness x", min: 1, max: 8, default: 3, decimals: 1 },
    { type: "bool", key: "blackVision", label: "Blackout Vision", default: false, desc: "flat bright ambient + no fog while the lights are out (local only)" },
    { type: "bool", key: "noLimbLoss", label: "No Limb Loss", default: false, desc: "armrip tear distance maxed + reattach allowed (experimental)" },
    { type: "bool", key: "noRagdoll", label: "No Ragdoll / Instant Getup", default: false, desc: "forces monkeyrig.ragdolled false (local)" },
    { type: "button", label: "Revive", onClick: function () { try { revive(false); } catch (e) { notify("Revive failed: " + e); } } },
    { type: "bool", key: "invincible", label: "Invincible", default: false, desc: "clears DiedInRound/StunState/Pain + heals every frame, auto-revives if you still die; the host can still re-kill you" },
    { type: "bool", key: "calmDread", label: "Calm Dread FX", default: false, desc: "neutralizes dreadsettings horror audio/screen pulsing" },
    { type: "bool", key: "noHurtFx", label: "No Hurt Screen", default: false, desc: "drops the wound vignette/tunnel overlay" },
    { type: "bool", key: "lessGore", label: "Less Gore", default: false, desc: "goresettings low-gore caps (experimental)" },
    { type: "bool", key: "noScream", label: "No Scream FX", default: false, desc: "drops the scream lens warp, red tint and heartbeat buzz" },
    { type: "float", key: "ghostSpeed", label: "Ghost Fly Speed x", min: 1, max: 5, default: 1, decimals: 1, desc: "ghostsettings.flyspeed (while dead)" },
    { type: "bool", key: "fastRespawn", label: "Short Death Screen", default: false, desc: "deathscreen black/revive time x0.1 (round may still hold you)" },
    { type: "bool", key: "infFlash", label: "Infinite Flashlight", default: false, desc: "flashlight.canuse true + no battery" },

    { type: "label", label: "Networked (alt account - everyone sees; ban risk)" },
    { type: "bool", key: "hideName", label: "Hide My Nametag", default: false, desc: "ownertag.sethidden (owner feature; may need owner access)" },
    { type: "bool", key: "hushName", label: "Hush My Voice Line", default: false, desc: "ownertag.sethush" },
    { type: "select", key: "voteOpt", label: "Vote Option", options: ["1", "2", "3", "4"], default: "1" },
    { type: "button", label: "Force Vote", onClick: function () { try { castVote(); } catch (e) { notify("Vote failed: " + e); } } },
    { type: "bool", key: "lagAll", label: "Lag All (gore spam)", default: false, desc: "re-sends RPC_DeathFx to every player; lag tool, keep the interval high" },
    { type: "float", key: "lagEvery", label: "Lag Interval (ms)", min: 60, max: 1000, default: 250, decimals: 0 },
    { type: "bool", key: "armRip", label: "Remote Arm Rip [monster]", default: false, desc: "pulls on nearby survivors' arms (armrip; range-limited)" },
    { type: "float", key: "ripReach", label: "Rip Reach (m)", min: 1, max: 8, default: 3, decimals: 1 },

    { type: "label", label: "Owner / Shop (experimental)" },
    { type: "bool", key: "owner", label: "Force Owner Access", default: false, desc: "OwnerAccess.isowner + testbuild return true" },
    { type: "bool", key: "allCosmetics", label: "Unlock All Cosmetics", default: false, desc: "shopstore.owns returns true: wear any shop bundle (CosmeticIds is networked, others likely see it)" },
    { type: "bool", key: "devShop", label: "Dev Shop", default: false, desc: "shopcatalog.devbuild + shopstore.canbuy return true" },
    { type: "bool", key: "ownerGun", label: "Owner Gun [needs owner]", default: false, desc: "ownergun.set_wanted; aim + shoot by hand. server rejects non-owners" },
    { type: "bool", key: "gunWalls", label: "Gun Through Walls", default: false, desc: "ownergun.walls" },

    { type: "label", label: "Dev" },
    { type: "button", label: "Dump Classes", onClick: function () { try { dumpClasses(); } catch (e) { notify("Dump failed: " + e); } } },
]);

var G = {};
var seenErr = {};
function safe(name, fn) { try { fn(); } catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + ": " + e); } } }
function img(name) { return Il2Cpp.domain.assembly(name).image; }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function physics() { return img("UnityEngine.PhysicsModule"); }
function opt(fn, fallback) { try { var v = fn(); return (v === undefined || v === null) ? fallback : v; } catch (e) { return fallback; } }
function alive(o) {
    try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); } catch (e) { return false; }
}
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
// FindObjectsOfType only works on UnityEngine.Object subclasses; on a plain System.Object (e.g. grabfeelsettings)
// it returns junk handles that fault on every field read (access violation 0x18) and stall the main thread.
var unityObjCache = {};
function isUnityObj(klass) {
    var key = klass.type.name, c = unityObjCache[key];
    if (c !== undefined) return c;
    c = false;
    for (var k = klass; k; k = opt(function () { return k.parent; }, null)) { if (k.type.name === "UnityEngine.Object") { c = true; break; } }
    return (unityObjCache[key] = c);
}
function findObjs(klass) {
    if (!isUnityObj(klass)) return [];
    var arr = null;
    try { arr = pickM(G.UObject, G.UObject, "FindObjectsOfType", 1, function (ps) { return ps[0].type.name === "System.Type"; }).invoke(klass.type.object); } catch (e) {}
    if (!arr) { try { arr = G.UObject.method("FindObjectsOfType").inflate(klass).invoke(); } catch (e) {} }
    var out = [];
    for (var i = 0; arr && i < arr.length; i++) { var o = arr.get(i); if (o && !o.isNull() && alive(o)) out.push(new Il2Cpp.Object(o.handle)); }
    return out;
}
function listItems(list) {
    var out = [];
    if (!list || list.isNull()) return out;
    var n = list.method("get_Count").invoke();
    for (var i = 0; i < n; i++) { var o = list.method("get_Item").invoke(i); if (o && !o.isNull()) out.push(o); }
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
function now() { return Date.now(); }
function gameTime() { return G.Time.method("get_time").invoke(); }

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
        case "Left Stick Click": return !!input.stickClick(0);
        case "Right Stick Click": return !!input.stickClick(1);
    }
    return false;
}


// visuals: materials, boxes, lines, text tags
// ------------------------------------------------------------------------------------------
function setMatInt(m, Mat, name, val) {
    pickM(m, Mat, "SetInt", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val);
}
function setMatFloat(m, Mat, name, val) {
    pickM(m, Mat, "SetFloat", 2, function (ps) { return ps[0].type.name === "System.String"; }).invoke(Il2Cpp.string(name), val);
}
function matFlag(m, Mat, name, val) { try { setMatFloat(m, Mat, name, val); } catch (e) {} try { setMatInt(m, Mat, name, val); } catch (e) {} }
// see-through (overlay) or normal unlit material in a color.
// This game is URP: the old built-in "Hidden/Internal-Colored" shader shows up magenta/purple and renders
// wrong per eye in VR. URP/Unlit is the correct one, set up as a transparent, draw-through material.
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
                // make URP/Unlit transparent + see-through, the way URP's own material inspector does it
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
function visMat(o, mat) {
    if (mat && o.mat !== mat) { try { getComp(o.go, G.Renderer).method("set_sharedMaterial").invoke(mat); o.mat = mat; } catch (e) {} }
}
function setLine(l, from, to, w) {
    var d = sub3(to, from), len = len3(d), t = tr(l.go);
    t.method("set_position").invoke(add3(from, mul3(d, 0.5)));
    if (len > 0.01) t.method("set_rotation").invoke(lookRot(d));
    t.method("set_localScale").invoke([w || 0.01, w || 0.01, len]);
}


// TextMeshPro tags drawn on top of walls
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
    var go = newGO("GNTag");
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

// one pool per kind, keyed by object handle; anything not drawn this frame is hidden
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
function poolClear(pool) {
    for (var k in pool.items) destroyNow(pool.items[k].go);
    pool.items = {}; pool.used = {};
}

// ------------------------------------------------------------------------------------------
// init: the local GorillaLocomotion.Player. Its Instance getter and rigidbody field are scrambled, so
// the player comes from a static field of its own type (or FindObjectsOfType) and the rigidbody from
// the one instance field typed UnityEngine.Rigidbody.
// ------------------------------------------------------------------------------------------
var pools = {
    box: Pool(function () { return mkVis(null, 3); }),
    line: Pool(function () { return mkVis(null, 3); }),
    tag: Pool(mkTag),
};
var mats = {}, matKey = "";
function espMats() {
    var key = [p.monColor, p.plColor, p.espAlpha].join("|");
    if (key === matKey && mats.mon) return mats;
    matKey = key;
    mats = {
        mon: colorMat(col(p.monColor, p.espAlpha), true), monLine: colorMat(col(p.monColor, 0.85), true),
        pl: colorMat(col(p.plColor, p.espAlpha), true), plLine: colorMat(col(p.plColor, 0.85), true),
        gift: colorMat(col("Green", p.espAlpha), true), gold: colorMat(col("Yellow", p.espAlpha), true),
    };
    return mats;
}

// ------------------------------------------------------------------------------------------
// init: local GorillaLocomotion.Player (static field of its own type, else FindObjectsOfType)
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
function fieldOr(o, names) { for (var i = 0; i < names.length; i++) { try { return o.field(names[i]).value; } catch (e) {} } return null; }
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
            G.Time = core().class("UnityEngine.Time");
            G.Collider = physics().class("UnityEngine.Collider");
            G.PL = cs().class("GorillaLocomotion.Player");
            G.rbField = G.PL.fields.filter(function (f) { return !f.isStatic && f.type.name === "UnityEngine.Rigidbody"; })[0];
            if (!G.rbField) throw new Error("no Rigidbody field on GorillaLocomotion.Player");
        }
        var pl = findLocalPlayer();
        if (!alive(pl)) { G.initErr = "no local player yet (still loading?)"; return false; }
        G.player = pl;
        G.rb = pl.field(G.rbField.name).value;
        G.head = fieldOr(pl, ["headcollider", "headCollider"]);
        G.body = fieldOr(pl, ["bodycollider", "bodyCollider"]);
        G.lh = fieldOr(pl, ["leftController", "leftHandTransform", "leftControllerTransform"]);
        G.rh = fieldOr(pl, ["rightController", "rightHandTransform", "rightControllerTransform"]);
        var has = function (n) { return G.PL.fields.some(function (f) { return f.name === n; }); };
        G.jumpF = has("maxjumpspeed") ? "maxjumpspeed" : "maxJumpSpeed";
        G.jumpMulF = has("jumpmultiplier") ? "jumpmultiplier" : "jumpMultiplier";
        G.moveF = has("disablemovement") ? "disablemovement" : "disableMovement";
        G.base = { maxJump: fieldOr(pl, [G.jumpF]), jump: fieldOr(pl, [G.jumpMulF]) };
        G.ok = true; G.initErr = "";
        noclipOn = false; speedWas = false;
        log("init ok (max jump " + G.base.maxJump + ", jump x" + G.base.jump + ")");
    } catch (e) {
        var msg = String(e);
        if (G.initErr !== msg) { G.initErr = msg; log("init failed: " + msg); }
        return false;
    }
    return true;
}

// ------------------------------------------------------------------------------------------
// movement (same model as big_scary: GT locomotion)
// ------------------------------------------------------------------------------------------
var speedWas = false;
function speedStep() {
    if (G.base.maxJump === null) return;
    if (p.speed) {
        G.player.field(G.jumpF).value = G.base.maxJump * p.speedMul;
        G.player.field(G.jumpMulF).value = G.base.jump * p.jumpMul;
        speedWas = true;
    } else if (speedWas) {
        G.player.field(G.jumpF).value = G.base.maxJump;
        G.player.field(G.jumpMulF).value = G.base.jump;
        speedWas = false;
    }
}
function flyStep() {
    if (!p.fly || !btnHeld(p.flyBtn) || !G.head) return;
    G.rb.method("set_velocity").invoke(mul3(fwdOf(G.head), p.flySpeed));
}
var noclipOn = false, noclipSaved = null;
function noclipSet(on) {
    var off = G.PL.field("locomotionEnabledLayers").offset, h = G.player.handle.add(off);
    if (on) { noclipSaved = h.readS32(); h.writeS32(0); }
    else if (noclipSaved !== null) { h.writeS32(noclipSaved); noclipSaved = null; }
    [G.head, G.body].forEach(function (c) { try { if (c) c.method("set_enabled").invoke(!on); } catch (e) {} });
    noclipOn = on;
}
function noclipStep() { var want = p.noclip && btnHeld(p.noclipBtn); if (want !== noclipOn) noclipSet(want); }
var GRAV = { "Low": 4.5, "Moon": 8.2, "Zero": 9.81, "High": -9.81, "Reverse": 19.6 };
function gravityStep() { var g = GRAV[p.gravity]; if (g) G.rb.method("AddForce", 2).invoke([0, g, 0], 5); }
var platL = null, platR = null, platMat = null;
function makePlat(hand) {
    var go = G.GameObject.method("CreatePrimitive").invoke(3), t = tr(go);
    t.method("set_position").invoke(add3(pos3(hand), [0, -0.06, 0]));
    t.method("set_rotation").invoke(tr(hand).method("get_rotation").invoke());
    t.method("set_localScale").invoke([0.3, 0.025, 0.3]);
    if (!platMat) platMat = colorMat(col("Purple", 1), false);
    try { if (platMat) getComp(go, G.Renderer).method("set_sharedMaterial").invoke(platMat); } catch (e) {}
    return go;
}
function platformStep() {
    if (!G.lh || !G.rh) return;
    if (p.platforms && input.grip(0)) { if (!platL) platL = makePlat(G.lh); } else if (platL) { destroyNow(platL); platL = null; }
    if (p.platforms && input.grip(1)) { if (!platR) platR = makePlat(G.rh); } else if (platR) { destroyNow(platR); platR = null; }
}
var dashPrev = false;
function dashStep() {
    var a = !!input.primary(1);
    if (p.dash && a && !dashPrev && G.head) G.rb.method("AddForce", 2).invoke(mul3(fwdOf(G.head), p.dashForce), 2);
    dashPrev = a;
}
function noFreezeStep() { if (p.noFreeze) { try { if (G.player.field(G.moveF).value) G.player.field(G.moveF).value = false; } catch (e) {} } }

// ------------------------------------------------------------------------------------------
// round / players
// ------------------------------------------------------------------------------------------
function mr(name) { return cs().class("MonkRot." + name); }
var R = { at: 0, mgr: null, players: [], rep: null, gifts: [], disg: {} };
function prefInt(v) {
    if (v === null || v === undefined) return null;
    if (typeof v === "number") return v;
    try { return v.handle.readS32(); } catch (e) {}
    return null;
}
function playerRef(pl) { return opt(function () { return prefInt(pl.method("get_Object").invoke().method("get_InputAuthority").invoke()); }, null); }
function isMine(pl) { return opt(function () { return !!pl.method("get_HasInputAuthority").invoke(); }, false); }
function plName(pl) { return opt(function () { return cstr(pl.method("get_Username").invoke()); }, "") || "?"; }
function needScene() { return p.esp || p.tracers || p.tags || p.giftEsp; }
function fm(o, name) { try { return o.field(name).value; } catch (e) {} return o.method(name, 0).invoke(); }
// wearer playerref -> target playerref (both read as field or getter; scrambled ones just fail)
function disguiseMap() {
    var out = {};
    opt(function () { return findObjs(mr("disguiselook")); }, []).forEach(function (d) {
        var w = opt(function () { return prefInt(fm(d, "wearerid")); }, null), t = opt(function () { return prefInt(fm(d, "targetid")); }, null);
        if (w !== null && t !== null && w >= 0 && t >= 0 && w !== t) out[w] = t;
    });
    return out;
}
function isGold(g) {
    if (G.goldId === undefined) G.goldId = opt(function () { var r = findAssets(mr("giftrules"))[0]; return r ? Number(r.field("goldid").value) : null; }, null);
    if (G.goldId === null) return false;
    return opt(function () { return Number(g.method("get_color").invoke()) === G.goldId; }, false);
}
function spamGifts() {
    var hands = findObjs(mr("gifthands"))[0];
    if (!alive(hands)) { notify("Gift hands not ready"); return; }
    var me = playerRef(findObjs(cs().class("Photon.VR.Player.PhotonVRPlayer")).filter(isMine)[0]);
    if (me === null || me < 0) { notify("Local player reference unavailable"); return; }
    var spawn = hands.method("spawn", 3), made = 0;
    // Small bounded batch; rotate through the game's red/gold IDs for a rainbow-like spread.
    var rules = findAssets(mr("giftrules"))[0];
    var colors = [];
    try { colors.push(Number(rules.field("redid").value)); } catch (e) {}
    try { colors.push(Number(rules.field("goldid").value)); } catch (e) {}
    if (!colors.length || colors.some(function (v) { return !isFinite(v) || v < 0 || v > 255; })) colors = [0, 1];
    for (var i = 0; i < 12; i++) if (spawn.invoke(me, colors[i % colors.length], false)) made++;
    notify("Requested " + made + " gifts");
}
function refresh() {
    var t = now();
    if (t - R.at < 1000) return;
    R.at = t;
    // Replicator holds the ban/join status for the tab; cheap, found once. roundmanager only when ESP needs it.
    if (!alive(R.rep)) R.rep = opt(function () { var a = findObjs(cs().class("Photon.VR.Replicator")); return a[0] || null; }, null);
    if (!needScene()) { R.players = []; return; }   // idle: no per-second FindObjectsOfType scan (stalls the Unity main thread)
    R.players = opt(function () { return findObjs(cs().class("Photon.VR.Player.PhotonVRPlayer")); }, []);
    R.gifts = p.giftEsp ? opt(function () { return findObjs(mr("giftlink")); }, []) : [];
    R.disg = p.tags && p.disguiseReveal ? disguiseMap() : {};
    if (!alive(R.mgr)) R.mgr = opt(function () { var a = findObjs(mr("roundmanager")); return a[0] || null; }, null);
}
function monsterRefs() {
    var out = [];
    if (!alive(R.mgr)) return out;
    ["get_Monster", "get_Monster2"].forEach(function (m) { var v = opt(function () { return prefInt(R.mgr.method(m).invoke()); }, null); if (v !== null && v >= 0) out.push(v); });
    return out;
}
function headOf(pl) { return opt(function () { return X(pl.method("get_HeadPosition").invoke()); }, null) || pos3(pl); }

// ------------------------------------------------------------------------------------------
// networked actions. RPC/arm-rip parameter types aren't in the dump, so fillArg supplies an arg
// per known param type and tryInvoke skips (and logs once) any overload with a type it can't fill.
// Native faults come back as JS exceptions (bridge runs exceptions:'propagate'), so a wrong call
// throws into opt()/safe() instead of killing the game; run "Dump Classes" to get the real sigs.
// ------------------------------------------------------------------------------------------
function fillArg(ptype, ctx) {
    var n = ptype.name;
    if (n === "System.Boolean") return true;
    if (n === "System.Single" || n === "System.Double") return 0.0;
    if (n === "System.Int32" || n === "System.UInt32" || n === "System.Byte") return ctx.int != null ? ctx.int : 0;
    if (n === "UnityEngine.Vector3") return ctx.pos || [0, 0, 0];
    if (n === "System.String") return Il2Cpp.string("");
    if (opt(function () { return ptype.class.isEnum; }, false)) return ctx.int != null ? ctx.int : 0;
    return undefined;   // object/struct (e.g. Fusion PlayerRef): can't fabricate blind
}
function tryInvoke(obj, cls, name, ctx) {
    var ms = cls.methods.filter(function (m) { return m.name === name; });
    for (var i = 0; i < ms.length; i++) {
        var m = ms[i], args = [], ok = true;
        for (var j = 0; j < m.parameters.length; j++) { var a = fillArg(m.parameters[j].type, ctx); if (a === undefined) { ok = false; break; } args.push(a); }
        if (!ok) continue;
        try { var bound = m.isStatic ? m : m.bind(obj); bound.invoke.apply(bound, args); return true; }
        catch (e) { if (!seenErr[name]) { seenErr[name] = String(e); log(name + " invoke: " + e); } }
    }
    if (!seenErr["sig_" + name]) { seenErr["sig_" + name] = 1; ms.forEach(function (m) { log("needs sig: " + name + "(" + m.parameters.map(function (q) { return q.type.name; }).join(", ") + ")"); }); }
    return false;
}
function localRP() {
    if (alive(G.rp)) return G.rp;
    G.rp = opt(function () {
        var a = findObjs(mr("RoundPlayer"));
        for (var i = 0; i < a.length; i++) { if (opt((function (o) { return function () { return !!o.method("get_HasInputAuthority").invoke(); }; })(a[i]), false)) return a[i]; }
        return null;
    }, null);
    return alive(G.rp) ? G.rp : null;
}
function castVote() {
    var rp = localRP();
    if (!rp) { notify("No local RoundPlayer (in a round?)"); return; }
    var idx = parseInt(p.voteOpt, 10) - 1;
    var done = false;
    ["set_vote"].forEach(function (nm) { if (done) return; try { rp.method(nm, 1).invoke(idx); done = true; } catch (e) {} });
    notify(done ? "Voted option " + p.voteOpt : "set_vote not found (re-dump)");
}
function amMonster() { return opt(function () { return !!(rsGet("get_iskiller") || rsGet("IsMonster")); }, false); }
function netStep() {
    if (p.hideName || p.hushName || G.netWas) {
        var ot = oneOf("ownertag");
        if (ot) {
            ["set_hidden", "sethidden"].forEach(function (nm) { try { ot.method(nm, 1).invoke(!!p.hideName); } catch (e) {} });
            ["set_hush", "sethush"].forEach(function (nm) { try { ot.method(nm, 1).invoke(!!p.hushName); } catch (e) {} });
        }
        G.netWas = p.hideName || p.hushName;
    }
    if (p.lagAll && now() - (G.lagAt || 0) >= p.lagEvery) { G.lagAt = now(); lagAll(); }
    if (p.armRip && amMonster() && G.head) {
        var AR = mr("armrip"), here = pos3(G.head);
        findObjs(AR).forEach(function (a) {
            var d = opt(function () { return len3(sub3(pos3(a), here)); }, 1e9);
            if (d > p.ripReach) return;
            if (!tryInvoke(a, AR, "remoteforce", {})) tryInvoke(a, AR, "remotegrab", {});
        });
    }
}

// Fusion's weaver-generated RPC_DeathFx(Byte, Vector3, Vector3, Single, Fusion.RpcInfo) takes RpcInfo = default;
// the send branch ignores it, so a zeroed struct fills the arg slot and the call broadcasts. RpcInfo lives in a
// Fusion assembly (not in the MonkRot dump), so find it by name across images.
function rpcInfoClass() {
    if (G.rpcInfo !== undefined) return G.rpcInfo;
    G.rpcInfo = null;
    var asms = Il2Cpp.domain.assemblies;
    for (var i = 0; i < asms.length; i++) { var k = opt((function (a) { return function () { return a.image.class("Fusion.RpcInfo"); }; })(asms[i]), null); if (k) { G.rpcInfo = k; break; } }
    return G.rpcInfo;
}
function zeroStruct(klass) {
    var size = klass.instanceSize - Il2Cpp.Object.headerSize;   // il2cpp value-type size excludes the object header
    if (!(size > 0) || size > 1024) size = 64;
    var mem = Memory.alloc(size); mem.writeByteArray(new Array(size).fill(0));
    return new Il2Cpp.ValueType(mem, klass.type);
}
function deathFxMethod() {
    if (G.dfx !== undefined) return G.dfx;
    G.dfx = mr("RoundPlayer").methods.filter(function (m) { return m.name === "RPC_DeathFx" && m.parameterCount === 5; })[0] || null;
    return G.dfx;
}
function lagAll() {
    var m = deathFxMethod(); if (!m) return;
    var ic = rpcInfoClass();
    if (!ic) { if (!seenErr.rpcinfo) { seenErr.rpcinfo = 1; log("Fusion.RpcInfo class not found"); } return; }
    var info = G.rpcInfoVal || (G.rpcInfoVal = zeroStruct(ic));
    var here = G.head ? pos3(G.head) : [0, 0, 0];
    findObjs(mr("RoundPlayer")).forEach(function (rp) {
        try { m.bind(rp).invoke(0, here, here, 50.0, info); }
        catch (e) { if (!seenErr.dfx) { seenErr.dfx = String(e); log("DeathFx send: " + e); } }
    });
}

// local monkeyrig = the one worn by the local player (get_wornbylocal)
function localRig() {
    if (alive(G.rig)) return G.rig;
    G.rig = opt(function () {
        var a = findObjs(mr("monkeyrig"));
        for (var i = 0; i < a.length; i++) { if (opt((function (o) { return function () { return !!o.method("get_wornbylocal").invoke(); }; })(a[i]), false)) return a[i]; }
        return null;
    }, null);
    return alive(G.rig) ? G.rig : null;
}
function noRagdollStep() {
    if (!p.noRagdoll && !p.invincible) return;
    var rig = localRig(); if (!rig) return;
    try { rig.method("set_ragdolled", 1).invoke(false); } catch (e) {}
}
// best-effort local invincibility: zero the networked death/stun/pain ints on the local RoundPlayer and
// keep healing. these have input authority so they stick locally; a host-authoritative kill can still override.
// revive: the game's own local respawn (tear.respawnlocal, a debug static), then drop the death screen and the
// networked death flags. best-effort: the round/host may still count you as dead.
function revive(quiet) {
    var did = [];
    try { mr("tear").method("respawnlocal").invoke(); did.push("respawn"); } catch (e) { if (!quiet) log("respawnlocal: " + e); }
    try { mr("deathscreen").method("release").invoke(); did.push("screen"); } catch (e) {}
    var rp = localRP();
    if (rp) ["set_DiedInRound", "set_StunState", "set_Pain"].forEach(function (nm) { try { rp.method(nm, 1).invoke(0); } catch (e) {} });
    try { var bb = brokenBones(); if (bb) { bb.method("set_LocalMask").invoke(0); bb.method("SetNetworkMask", 1).invoke(0); } } catch (e) {}
    // releasing the death screen sends you down the ghost path: block becomeghost for a few s and undo any ghost already set
    ghostBlockUntil = now() + 4000; ghostBlockStep();
    unghost();
    if (!quiet) notify(did.length ? "Revived (" + did.join(" + ") + ")" : "Revive methods not found");
}
function unghost() {
    findObjs(mr("roundghost")).forEach(function (g) { try { if (g.method("get_ison").invoke()) g.method("setghost", 1).invoke(false); } catch (e) {} });
}
// ghostreset.becomeghost (static void) is what turns a dead player into a ghost; no-op it while invincible or right after a revive
var ghostBlockUntil = 0, ghostBlocked = false;
function ghostBlockStep() {
    var want = !!p.invincible || now() < ghostBlockUntil;
    if (want === ghostBlocked) return;
    try {
        var m = mr("ghostreset").method("becomeghost", 0);
        if (want) m.implementation = function () {}; else m.revert();
        ghostBlocked = want;
    } catch (e) { if (!seenErr.ghostblock) { seenErr.ghostblock = String(e); log("becomeghost hook: " + e); } ghostBlocked = want; }
}
// invincible: no-op every path that kills the LOCAL player. gorelinks.local* and tear.local* are the local
// player's own death triggers (statics -> false). tear's instance tears pass isowned=true for your own body.
// RoundPlayer.writedeath is skipped only on your own RoundPlayer. remote players are untouched.
var KILL_HOOKS = [
    { cls: "gorelinks", name: "localtearapart", n: 1 }, { cls: "gorelinks", name: "localsmashhead", n: 3 },
    { cls: "gorelinks", name: "localbrokendeath", n: 4 },
    { cls: "tear", name: "localriphead", n: 1 }, { cls: "tear", name: "localfinishhead", n: 0 }, { cls: "tear", name: "localtearapart", n: 1 },
    { cls: "tear", name: "localsmashhead", n: 3 },
    // roulette: tear.localshoot is the headshot on yourself; roulette.o7689 (scrambled, 0.7.3) is its caller with the same (seed, dir) shape
    { cls: "tear", name: "localshoot", n: 2 }, { cls: "roulette", name: "o7689", n: 2 },
    { cls: "tear", name: "shoot", n: 4, owned: true }, { cls: "tear", name: "brokendeath", n: 6, owned: true },
    { cls: "tear", name: "tearapart", n: 3, owned: true }, { cls: "tear", name: "beginheadtear", n: 3, owned: true },
    { cls: "tear", name: "beginwaisttear", n: 3, owned: true }, { cls: "tear", name: "smashhead", n: 5, owned: true },
    { cls: "RoundPlayer", name: "writedeath", n: 0, mine: true },
    // delayed death: the networked tear state (packed phase) arrives later and writes the dead phase onto your body
    { cls: "tear", name: "SetNetworkState", n: 2, skip: function (self, a) { return isLocalTear(self) && tearStatic("IsDeadState", a[0]); } },
    { cls: "tear", name: "set_Phase", n: 1, skip: function (self, a) { return isLocalTear(self) && tearStatic("IsDeadPhase", a[0]); } },
    { cls: "tear", name: "setstunstate", n: 2, skip: function (self, a) { return isLocalTear(self) && tearStatic("IsDeadState", a[0]); } },
    { cls: "gorelinks", name: "setstunstate", n: 3, skip: function (self, a) { return isLocalTear(a[0]) && tearStatic("IsDeadState", a[1]); } },
    // scrambled inner gore calls (0.7.3 names) that take isowned first: head-tear helper + the two shot workers
    { cls: "tear", name: "o2288", n: 2, owned: true }, { cls: "tear", name: "o2204", n: 4, owned: true }, { cls: "tear", name: "o2212", n: 5, owned: true },
    // stun (stundead), limb loss, neck stretch grab: lead-ins to the gore deaths
    { cls: "tear", name: "localbeginstun", n: 2 }, { cls: "gorelinks", name: "localbeginstun", n: 2 },
    { cls: "MonkeyGore", name: "locallost", n: 1 }, { cls: "stretch", name: "localbegin", n: 4 },
    // broken hands (roulette / falls) come first, then brokendeath: stop the break itself
    { cls: "BrokenBones", name: "breaklocal", n: 1 },
    // the round (host) marks you out and flips the ghost on directly via roundghost.setghost(true), skipping becomeghost
    { cls: "roundghost", name: "setghost", n: 1, skip: function (self, a) { return !!a[0]; } },
    // roulette, master-client only (roundrules runs on the room master): nobody can aim the gun at you,
    // and a pull aimed at you always clicks (empty chamber = miss)
    { cls: "roundrules", name: "accepttarget", n: 6, ret: false, skip: function (self, a) { var hit = a[3] === myId(); if (hit) missed(); return hit; } },
    { cls: "roundrules", name: "acceptpull", n: 8, skip: function (self, a) { pullAtMe = a[6] === myId(); return false; } },
    { cls: "roundrules", name: "fires", n: 4, ret: false, skip: function () { if (!pullAtMe) return false; pullAtMe = false; missed(); return true; } },
    { cls: "BrokenBones", name: "set_LocalMask", n: 1, skip: function (self, a) { return a[0] !== 0; } },
    // every mode (roulette, breaking point / firing squad, potato, monster) ends in the death screen; zombie mode infects instead
    { cls: "deathscreen", name: "begin", n: 2, skip: function () { return true; } },
    { cls: "RoundState", name: "iszombie", n: 1, ret: false, skip: function (self, a) { return a[0] === opt(function () { return mr("RoundState").field("localid").value; }, -1); } },
];
var pullAtMe = false, missedAt = 0;
function myId() { return opt(function () { return mr("RoundState").field("localid").value; }, -1); }
function missed() { if (now() - missedAt > 1500) { missedAt = now(); notify("Missed!"); } }
function isLocalTear(t) { try { return same(t, mr("tear").method("get_localtear").invoke()); } catch (e) { return false; } }
function tearStatic(name, v) { try { return !!mr("tear").method(name, 1).invoke(v); } catch (e) { return false; } }
var blockLogAt = {};
function noteBlock(name) { var t = now(); if (!blockLogAt[name] || t - blockLogAt[name] > 2000) { blockLogAt[name] = t; log("invincible blocked " + name); } }
var killBlocked = false;
function killBlockStep() {
    var want = !!p.invincible;
    if (want === killBlocked) return;
    killBlocked = want;
    KILL_HOOKS.forEach(function (h) {
        try {
            var m = mr(h.cls).method(h.name, h.n);
            if (!want) { m.revert(); return; }
            if (h.skip) m.implementation = function () {
                var a = Array.prototype.slice.call(arguments);
                if (h.skip(this, a)) { noteBlock(h.cls + "." + h.name); return h.ret; }
                var mm = m.isStatic ? m : this.method(h.name, h.n); return mm.invoke.apply(mm, a);
            };
            else if (h.owned) m.implementation = function () {
                if (arguments[0]) { noteBlock(h.cls + "." + h.name); return false; }
                var mm = this.method(h.name, h.n); return mm.invoke.apply(mm, Array.prototype.slice.call(arguments));
            };
            else if (h.mine) m.implementation = function () {
                if (same(this, localRP())) { noteBlock("RoundPlayer.writedeath"); return; }
                this.method(h.name, h.n).invoke();
            };
            else m.implementation = function () { noteBlock(h.cls + "." + h.name); return false; };
        } catch (e) { log("kill hook " + h.cls + "." + h.name + ": " + e); }
    });
}
// diag: log every change of the local death-related state so a death that slips through shows its path in run.log
var deathWatchPrev = "";
function deathWatchStep() {
    if (!p.invincible) return;
    var rp = localRP(), RS = opt(function () { return mr("RoundState"); }, null);
    var st = {
        localdead: opt(function () { return !!mr("tear").method("get_localdead").invoke(); }, "?"),
        phase: opt(function () { return mr("tear").method("get_localphase").invoke(); }, "?"),
        dscreen: opt(function () { return !!mr("deathscreen").method("get_dead").invoke(); }, "?"),
        spectating: opt(function () { return !!mr("deathscreen").method("get_spectating").invoke(); }, "?"),
        ghost: opt(function () { return findObjs(mr("roundghost")).some(function (g) { return !!g.method("get_ison").invoke(); }); }, "?"),
        died: rp ? opt(function () { return rp.method("get_DiedInRound").invoke(); }, "?") : "norp",
        stun: rp ? opt(function () { return rp.method("get_StunState").invoke(); }, "?") : "norp",
        round: RS ? opt(function () { return RS.field("round").value; }, "?") : "?",
        rphase: RS ? opt(function () { return String(RS.field("phase").value); }, "?") : "?",
        victim: RS ? opt(function () { return RS.field("victim").value; }, "?") : "?",
        me: RS ? opt(function () { return RS.field("localid").value; }, "?") : "?",
    };
    var line = JSON.stringify(st);
    if (line !== deathWatchPrev) { deathWatchPrev = line; log("deathwatch " + line); }
}
var lastAutoRevive = 0;
function invincibleStep() {
    if (!p.invincible) return;
    if (opt(function () { return !!mr("tear").method("get_localdead").invoke(); }, false) && now() - lastAutoRevive > 1500) { lastAutoRevive = now(); revive(true); }
    if (now() - lastAutoRevive < 5000) unghost();
    var rp = localRP();
    if (rp) ["set_DiedInRound", "set_StunState", "set_Pain"].forEach(function (nm) { try { rp.method(nm, 1).invoke(0); } catch (e) {} });
    try { var mg = cs().class("MonkRot.MonkeyGore"); mg.method("set_localtearing", 1).invoke(false); } catch (e) {}
    try { var bb = brokenBones(); if (bb && opt(function () { return bb.method("get_LocalMask").invoke(); }, 0)) healLimbs(); } catch (e) {}
}
// name + skin colour are networked properties on the local RoundPlayer; respawn resets them, so re-apply if Keep is on
function applySpoof(continuous) {
    var rp = localRP(); if (!rp) { if (!continuous) notify("No local RoundPlayer (in a round?)"); return; }
    if (p.spoofName !== "") { try { rp.method("set_skinname", 1).invoke(Il2Cpp.string(p.spoofName)); } catch (e) {} }
    try { rp.method("set_skincolour", 1).invoke(p.spoofColor); } catch (e) {}
    if (!continuous) notify("Spoof applied");
}
function spoofStep() { if (p.keepSpoof && now() - (G.spoofAt || 0) > 1000) { G.spoofAt = now(); applySpoof(true); } }
var ownerGunWas = false;
function ownerGunStep() {
    if (p.ownerGun) {
        var og = oneOf("ownergun");
        if (og) { try { og.method("set_wanted", 1).invoke(true); } catch (e) {} try { og.method("set_walls", 1).invoke(!!p.gunWalls); } catch (e) {} }
        ownerGunWas = true;
    } else if (ownerGunWas) {
        var og2 = oneOf("ownergun"); if (og2) { try { og2.method("set_wanted", 1).invoke(false); } catch (e) {} }
        ownerGunWas = false;
    }
}

function espStep() {
    if (!needScene()) { for (var k in pools) poolEnd(pools[k]); return; }
    var m = espMats(), mons = monsterRefs(), me = G.head ? pos3(G.head) : null, names = {};
    R.players.forEach(function (q) { var r = playerRef(q); if (r !== null) names[r] = plName(q); });
    for (var i = 0; i < R.players.length; i++) {
        var pl = R.players[i];
        if (!alive(pl) || isMine(pl)) continue;
        var key = pl.handle.toString(), hp = headOf(pl), isMon = mons.indexOf(playerRef(pl)) >= 0;
        if (!p.esp && !p.tracers && !p.tags) continue;
        if (p.esp) {
            var b = poolGet(pools.box, key); visMat(b, isMon ? m.mon : m.pl);
            var t = tr(b.go); t.method("set_position").invoke(add3(hp, [0, -0.35, 0])); t.method("set_localScale").invoke(isMon ? [0.8, 1.2, 0.8] : [0.5, 0.9, 0.5]);
        }
        if (p.tracers && G.rh) { var l = poolGet(pools.line, key); visMat(l, isMon ? m.monLine : m.plLine); setLine(l, pos3(G.rh), hp, 0.008); }
        if (p.tags && me) {
            var tg = poolGet(pools.tag, key), d = len3(sub3(hp, me));
            var as = R.disg[playerRef(pl)], dis = as !== undefined ? "<color=orange>as " + (names[as] || "#" + as) + "</color> " : "";
            setTag(tg, add3(hp, [0, 0.45, 0]), (isMon ? "<color=red>MONSTER</color> " : "") + plName(pl) + " " + dis + d.toFixed(0) + "m", 1.2 + d * 0.05, me);
        }
    }
    for (var j = 0; p.giftEsp && j < R.gifts.length; j++) {
        var g = R.gifts[j];
        if (!alive(g)) continue;
        var gk = "g" + g.handle, gp = pos3(g), gold = isGold(g);
        var gb = poolGet(pools.box, gk); visMat(gb, gold ? m.gold : m.gift);
        var gt = tr(gb.go); gt.method("set_position").invoke(gp); gt.method("set_localScale").invoke([0.35, 0.35, 0.35]);
        if (me) { var gd = len3(sub3(gp, me)); setTag(poolGet(pools.tag, gk), add3(gp, [0, 0.35, 0]), (gold ? "<color=yellow>GOLD GIFT</color> " : "Gift ") + gd.toFixed(0) + "m", 1 + gd * 0.04, me); }
    }
    for (var k2 in pools) poolEnd(pools[k2]);
}

// ------------------------------------------------------------------------------------------
// ScriptableObject tuning: float fields only, originals restored when the slider goes back to 1 / off
// ------------------------------------------------------------------------------------------
function findAssets(klass) {
    if (!isUnityObj(klass)) return [];
    var Res = core().class("UnityEngine.Resources"), arr = null;
    try { arr = pickM(Res, Res, "FindObjectsOfTypeAll", 1, function (ps) { return ps[0].type.name === "System.Type"; }).invoke(klass.type.object); } catch (e) {}
    var out = [];
    for (var i = 0; arr && i < arr.length; i++) { var o = arr.get(i); if (o && !o.isNull() && alive(o)) out.push(new Il2Cpp.Object(o.handle)); }
    return out;
}
var tuned = {};   // "cls.field" -> { objs: [[obj, orig]], cur }
function tune(cls, field, mul) {
    var key = cls + "." + field, t = tuned[key];
    if (!t) {
        if (mul === 1) return;
        var objs = findAssets(mr(cls)).concat(findObjs(mr(cls))), keep = [];
        objs.forEach(function (o) { try { var f = o.field(field); if (f.type.name === "System.Single") keep.push([o, f.value]); else log(key + " is " + f.type.name + ", not a float"); } catch (e) {} });
        if (!keep.length) { tuned[key] = { objs: [], cur: mul }; log(key + ": nothing found"); return; }
        t = tuned[key] = { objs: keep, cur: 1 };
    }
    if (t.cur === mul) return;
    t.objs = t.objs.filter(function (e) { return alive(e[0]); });   // drop dead objects so we never fault on them again
    if (!t.objs.length) { delete tuned[key]; return; }               // all gone (scene change): re-scan next call
    t.objs.forEach(function (e) { try { e[0].field(field).value = e[1] * mul; } catch (x) {} });
    t.cur = mul;
}
function monsterStep() {
    tune("monsterkit", "monsterspeed", p.monSpeed);
    tune("monsterkit", "monsterreach", p.monReach);
    tune("monsterkit", "survivorreach", p.survReach);
    ["dizzy", "duoseconds", "duodizzy"].forEach(function (f) { tune("stunsettings", f, p.noStun ? 0 : 1); });
    tune("escapepunchsettings", "speedboostmultiplier", p.punchBoost ? 3 : 1);
    tune("escapepunchsettings", "speedboostseconds", p.punchBoost ? 3 : 1);
}

// per-player components are recreated every round, so rescan (3s) instead of tune()'s one-time cache.
// vals: field -> value, or function(original) -> value. Originals restored when the toggle goes off.
var live = {};
function liveSet(cls, want, vals) {
    var L = live[cls] || (live[cls] = { at: 0, orig: {}, on: false });
    if (!want && !L.on) return;
    if (want && now() - L.at < 3000) return;
    L.at = now();
    findObjs(mr(cls)).forEach(function (o) {
        for (var f in vals) {
            try {
                var cur = o.field(f).value;
                if (!(f in L.orig)) L.orig[f] = cur;
                var v = want ? (typeof vals[f] === "function" ? vals[f](L.orig[f]) : vals[f]) : L.orig[f];
                if (typeof v === typeof cur && v !== cur) o.field(f).value = v;
            } catch (e) {}
        }
    });
    L.on = want;
}
// grabfeelsettings is a plain System.Object (not FindObjectsOfType-able); it comes from monsterhands.get_grabfeel()
// (static) or monsterkit.grabfeel. Tune it directly with its own base/restore map.
var gfOrig = {}, gfCur = {};
function grabFeelObj() {
    if (alive(G.gf)) return G.gf;
    G.gf = opt(function () { return mr("monsterhands").method("get_grabfeel", 0).invoke(); }, null);
    if (!alive(G.gf)) G.gf = opt(function () { var mk = findAssets(mr("monsterkit"))[0]; return mk ? mk.field("grabfeel").value : null; }, null);
    return alive(G.gf) ? G.gf : null;
}
function tuneGrab(field, mul) {
    if (mul === 1 && !(field in gfOrig)) return;
    var gf = grabFeelObj(); if (!gf) return;
    if (!(field in gfOrig)) { try { gfOrig[field] = gf.field(field).value; } catch (e) { return; } }
    if (gfCur[field] === mul) return;
    try { gf.field(field).value = gfOrig[field] * mul; gfCur[field] = mul; } catch (e) {}
}
function grabStep() {
    tuneGrab("handgrabradius", p.grabRadius);
    tuneGrab("reachgrabmaxspeed", p.grabSpeed);
    tuneGrab("throwspeedmultiplier", p.throwMul);
    tuneGrab("throwmaxspeed", p.throwMul);
    liveSet("grabescape", p.easyEscape, { notespeed: function (o) { return o * 0.25; }, spikespeed: function (o) { return o * 0.25; } });
    liveSet("armrip", p.noLimbLoss, { teardistance: 1e4, remoteteardistance: 1e4, allowreattach: true, reattachreach: function (o) { return o * 4; } });
}

// blackout vision: while RoundState says dark (or facilitypower.Dark), force flat ambient + no fog; restore after
var blk = { at: 0, dark: false, saved: null };
function rsGet(name) {
    var m = mr("RoundState").method(name, 0);
    if (m.isStatic) return m.invoke();
    var o = oneOf("RoundState"); return o ? o.method(name, 0).invoke() : false;
}
function isDark() {
    var rs = opt(function () { return rsGet("get_isblackout") && rsGet("get_blackdark"); }, false);
    if (rs) return true;
    var fp = oneOf("facilitypower");
    return !!(fp && opt(function () { return fp.method("get_Dark").invoke(); }, false));
}
function blackoutStep() {
    var RS = core().class("UnityEngine.RenderSettings");
    if (p.blackVision && now() - blk.at > 500) { blk.at = now(); blk.dark = isDark(); }
    var want = p.blackVision && blk.dark;
    if (want) {
        if (!blk.saved) blk.saved = {
            mode: RS.method("get_ambientMode").invoke(), light: RS.method("get_ambientLight").invoke(),
            inten: RS.method("get_ambientIntensity").invoke(), fog: RS.method("get_fog").invoke(),
        };
        // game may rewrite these per frame, so keep writing while dark
        RS.method("set_ambientMode").invoke(3);   // Flat
        RS.method("set_ambientLight").invoke([0.6, 0.6, 0.6, 1]);
        RS.method("set_ambientIntensity").invoke(1);
        RS.method("set_fog").invoke(false);
    } else if (blk.saved) blackoutRestore();
}
function blackoutRestore() {
    var RS = core().class("UnityEngine.RenderSettings"), s = blk.saved;
    blk.saved = null;
    if (!s) return;
    RS.method("set_ambientMode").invoke(s.mode);
    RS.method("set_ambientLight").invoke(s.light);
    RS.method("set_ambientIntensity").invoke(s.inten);
    RS.method("set_fog").invoke(s.fog);
}

// ------------------------------------------------------------------------------------------
// survival / qol: one cached live instance per class; floats reuse tune() (base * mul, restored at 1)
// ------------------------------------------------------------------------------------------
var oneCache = {};
function oneOf(cls) {
    var c = oneCache[cls];
    if (alive(c)) return c;
    c = oneCache[cls] = opt(function () { var a = findObjs(mr(cls)); return a[0] || null; }, null);
    return alive(c) ? c : null;
}
function brokenBones() { return oneOf("BrokenBones"); }
function healLimbs() {
    var bb = brokenBones();
    if (!bb) { notify("No BrokenBones found (are you in a round?)"); return; }
    var done = false;
    try { bb.method("set_LocalMask").invoke(0); done = true; } catch (e) {}
    try { bb.method("SetNetworkMask", 1).invoke(0); done = true; } catch (e) {}
    if (!done) { try { bb.method("debugheal").invoke(); done = true; } catch (e) {} }
    notify(done ? "Limbs healed" : "heal methods not found (re-dump 0.7.3)");
}
function autoHealStep() {
    if (!p.autoHeal) return;
    var bb = brokenBones(); if (!bb) return;
    if (opt(function () { return bb.method("get_LocalMask").invoke(); }, 0)) healLimbs();
}
// networked cosmetics: the PhotonVR manager class is name-scrambled, so find it by its methods
function managerCls() {
    if (G.mgrCls !== undefined) return G.mgrCls;
    G.mgrCls = null;
    var cls = cs().classes;
    for (var i = 0; i < cls.length; i++) {
        var ns = cls[i].methods, hasCol = false, hasName = false;
        for (var j = 0; j < ns.length; j++) { if (ns[j].name === "SetColour") hasCol = true; if (ns[j].name === "SetUsername") hasName = true; }
        if (hasCol && hasName) { G.mgrCls = cls[i]; log("manager class: " + cls[i].type.name); break; }
    }
    return G.mgrCls;
}
function manager() {
    var k = managerCls(); if (!k) return null;
    var fs = k.fields;
    for (var i = 0; i < fs.length; i++) { if (fs[i].isStatic && fs[i].type.name === k.type.name) { var v = opt(function () { return fs[i].value; }, null); if (alive(v)) return v; } }
    var a = findObjs(k); return a[0] || null;
}
function applyColor(rgb) {
    var m = manager(); if (!m) { log("color: no manager"); return false; }
    var c = [rgb[0], rgb[1], rgb[2], 1];
    try { pickM(m, managerCls(), "SetColour", 1, function (ps) { return ps[0].type.name === "UnityEngine.Color"; }).invoke(c); return true; }
    catch (e) { try { m.method("SetColour", 1).invoke(c); return true; } catch (x) { log("color: " + x); return false; } }
}
var colorWas = "";
function colorStep() {
    if (p.rgb) {
        var t = (now() % 3000) / 3000, h = t * 6, x = 1 - Math.abs(h % 2 - 1);
        var c = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
        if (now() - (G.rgbAt || 0) > 150) { applyColor(c); G.rgbAt = now(); }
        colorWas = "rgb";
    } else if (p.furColor !== "(keep)" && p.furColor !== colorWas) {
        if (applyColor(PAL[p.furColor])) colorWas = p.furColor;
    } else if (p.furColor === "(keep)") colorWas = "";
}
var voiceMap = { "Off": 0, "Monster": 1, "Squeak": 2 }, voiceWas = "";
function voiceStep() {
    if (p.voiceFx === "(keep)" || p.voiceFx === voiceWas) { if (p.voiceFx === "(keep)") voiceWas = ""; return; }
    var vf = oneOf("voicefx"); if (!vf) { log("voicefx: not found"); return; }
    var val = voiceMap[p.voiceFx];
    var done = false;
    ["setmode", "set_mode"].forEach(function (nm) { if (done) return; try { vf.method(nm, 1).invoke(val); done = true; } catch (e) {} });
    if (done) { voiceWas = p.voiceFx; notify("Voice: " + p.voiceFx); } else log("voicefx: setmode not found");
}
function qolStep() {
    var b = p.brighter ? p.brightMul : 1;
    ["intensity", "reallightintensity", "darkambient", "mallambient"].forEach(function (f) { tune("headlights", f, b); });
    var dz = p.calmDread ? 0 : 1;
    ["tunnellow", "tunnelhigh", "aberrationlow", "aberrationbeat", "lensgrow", "volumelow", "volumehigh", "dub", "dubdecay"].forEach(function (f) { tune("dreadsettings", f, dz); });
    var gz = p.lessGore ? 0 : 1;
    ["lowvignette", "lowtunnel"].forEach(function (f) { tune("goresettings", f, gz); });
    if (p.noHurtFx) { var h = oneOf("hurtscreen"); if (h) ["heartlevel", "tunnel", "overlay", "flashalpha", "impactaberration"].forEach(function (f) { try { h.field(f).value = 0; } catch (e) {} }); }
    if (p.noScream) {
        try { mr("screamlens").method("set_lensamount", 1).invoke(0); } catch (e) {}   // static
        var sf = oneOf("screamfear"); if (sf) { try { sf.method("set_tinting").invoke(false); } catch (e) {} }
    }
    ["lensfloor", "farfloor", "beatbuzz"].forEach(function (f) { tune("screamsettings", f, p.noScream ? 0 : 1); });
    tune("ghostsettings", "flyspeed", p.ghostSpeed);
    liveSet("deathscreen", p.fastRespawn, { blackseconds: function (o) { return o * 0.1; }, reviveseconds: function (o) { return o * 0.1; } });
    if (p.infFlash) { var fl = oneOf("flashlight"); if (fl) { try { fl.field("nolife").value = true; } catch (e) {} } }
}

// ------------------------------------------------------------------------------------------
// bool hooks, only installed while their toggle is on
// ------------------------------------------------------------------------------------------
var HOOKS = [
    { key: "owner", cls: "OwnerAccess", names: ["isowner", "get_testbuild", "decide"] },
    { key: "devShop", cls: "shopcatalog", names: ["get_devbuild"] },
    { key: "devShop", cls: "shopstore", names: ["get_canbuy"] },
    { key: "infFlash", cls: "flashlight", names: ["get_canuse"] },
    { key: "allCosmetics", cls: "shopstore", names: ["owns"] },
];
var hookOn = {};
function hookStep() {
    HOOKS.forEach(function (h) {
        var id = h.cls + ":" + h.names.join(","), want = !!p[h.key];
        if (want === !!hookOn[id]) return;
        var ms = opt(function () { return mr(h.cls).methods.filter(function (m) { return h.names.indexOf(m.name) >= 0 && m.returnType.name === "System.Boolean"; }); }, []);
        ms.forEach(function (m) {
            try { if (want) m.implementation = function () { return true; }; else m.revert(); } catch (e) { log("hook " + m.name + ": " + e); }
        });
        if (want && !ms.length) log(id + ": no bool methods found");
        hookOn[id] = want;
    });
}

// ------------------------------------------------------------------------------------------
// dev: dump only the game's own namespaces to a file (fast, no streaming)
// ------------------------------------------------------------------------------------------
function dumpClasses() {
    var out = [], n = 0, re = /^(MonkRot|Photon\.VR|GorillaLocomotion)/;
    cs().classes.forEach(function (k) {
        if (!re.test(k.namespace || "")) return;
        n++;
        out.push("class " + k.type.name + (k.parent ? " : " + k.parent.type.name : "") + " {");
        k.fields.forEach(function (f) { try { out.push("    " + (f.isStatic ? "static " : "") + f.type.name + " " + f.name + ";" + (f.isStatic ? "" : " // 0x" + f.offset.toString(16))); } catch (e) {} });
        k.methods.forEach(function (m) { try { out.push("    " + (m.isStatic ? "static " : "") + m.returnType.name + " " + m.name + "(" + m.parameters.map(function (q) { return q.type.name + " " + q.name; }).join(", ") + ");"); } catch (e) {} });
        out.push("}");
    });
    // Android dataPath is the read-only APK path, so writes there vanish; persistentDataPath is /sdcard-visible
    var base = cstr(core().class("UnityEngine.Application").method("get_persistentDataPath", 0).invoke());
    var path = base + "/monkrot_dump.txt";
    var f = new File(path, "w"); f.write(out.join("\n")); f.close();
    notify("Dumped " + n + " classes -> " + path); log("dump: " + path);
}

// ------------------------------------------------------------------------------------------
// main loop
// ------------------------------------------------------------------------------------------
onFrame(function () {
    safe("refresh", refresh);
    safe("hooks", hookStep);
    if (!init()) return;
    safe("speed", speedStep);
    safe("fly", flyStep);
    safe("noclip", noclipStep);
    safe("gravity", gravityStep);
    safe("platforms", platformStep);
    safe("dash", dashStep);
    safe("nofreeze", noFreezeStep);
    safe("esp", espStep);
    safe("monster", monsterStep);
    safe("grab", grabStep);
    safe("blackout", blackoutStep);
    safe("net", netStep);
    safe("noragdoll", noRagdollStep);
    safe("invincible", invincibleStep);
    safe("ghostblock", ghostBlockStep);
    safe("killblock", killBlockStep);
    safe("deathwatch", deathWatchStep);
    safe("spoof", spoofStep);
    safe("ownergun", ownerGunStep);
    safe("qol", qolStep);
    safe("autoheal", autoHealStep);
    safe("color", colorStep);
    safe("voice", voiceStep);
});

onDisable(function () {
    try { for (var k in pools) poolClear(pools[k]); } catch (e) {}
    try { destroyNow(platL); destroyNow(platR); platL = platR = null; } catch (e) {}
    try { for (var key in tuned) tuned[key].objs.forEach(function (e) { if (alive(e[0])) e[0].field(key.split(".")[1]).value = e[1]; }); } catch (e) {}
    try { var gf = grabFeelObj(); if (gf) for (var gk in gfOrig) { try { gf.field(gk).value = gfOrig[gk]; } catch (e) {} } } catch (e) {}
    try { liveSet("grabescape", false, live.grabescape ? live.grabescape.orig : {}); liveSet("armrip", false, live.armrip ? live.armrip.orig : {}); liveSet("deathscreen", false, live.deathscreen ? live.deathscreen.orig : {}); } catch (e) {}
    try { blackoutRestore(); } catch (e) {}
    try { if (ownerGunWas) { var og = oneOf("ownergun"); if (og) og.method("set_wanted", 1).invoke(false); } } catch (e) {}
    try { if (G.netWas) { var ot = oneOf("ownertag"); if (ot) { ["set_hidden", "sethidden"].forEach(function (nm) { try { ot.method(nm, 1).invoke(false); } catch (e) {} }); ["set_hush", "sethush"].forEach(function (nm) { try { ot.method(nm, 1).invoke(false); } catch (e) {} }); } } } catch (e) {}
    if (!G.ok || !alive(G.player)) return;
    try { if (noclipOn) noclipSet(false); } catch (e) {}
    try { if (speedWas) { G.player.field(G.jumpF).value = G.base.maxJump; G.player.field(G.jumpMulF).value = G.base.jump; } } catch (e) {}
});

tab(function (u) {
    u.separator();
    u.text("STATUS");
    if (G.initErr) u.text("waiting: " + G.initErr);
    if (alive(R.rep)) {
        u.text("Banned: " + opt(function () { return R.rep.method("get_Banned").invoke(); }, "?"));
        u.text("Blocked reason: " + (opt(function () { return cstr(R.rep.method("get_BlockedReason").invoke()); }, "") || "-"));
        u.text("Join fail: " + opt(function () { var v = R.rep.method("get_joinfail").invoke(); return cstr(v) || String(v); }, "-"));
    } else u.text("Replicator not found yet");
    u.text("players: " + R.players.length + "  |  monsters: " + monsterRefs().join(", "));
});

log("monkrot plugin loaded");

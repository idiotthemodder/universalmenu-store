// game: com.armoredpigstudios.naturaldisastersurvival
// nds_mods_plugin.js - Natural Disaster Survival plugin for the universal menu.
// Drop it in Mods/imgui_plugins and let vrfrida.py push it. The "// game:" line above is what makes it
// load only for this game, so it no longer runs inside Buddy Beatdown, Animal Rails, etc.
// Same style as the other plugins: own props(), shared ui.input for controllers, everything is put back
// when the plugin is turned off.
"use strict";

var p = props([
    { type: "label", label: "Natural Disaster Survival" },
    { type: "label", label: "Store / Stats" },
    { type: "button", label: "Give 9999 Picks", onClick: function () { giveItem("Pick", "picks"); } },
    { type: "button", label: "Give 9999 Stacks", onClick: function () { giveItem("Stack", "stacks"); } },
    { type: "button", label: "Fake Stats (999 wins)", onClick: function () { fakeStats(); } },
    { type: "button", label: "Unlock Powerups (temp)", onClick: function () { unlockPowerups(); } },
    { type: "label", label: "Combat" },
    { type: "bool", key: "god", label: "God Mode", default: false, desc: "blocks Damage / ImpactDamage / Kill on NDSLocalPlayer" },
    { type: "label", label: "Movement" },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "hold right B to fly where you look" },
    { type: "float", key: "flySpeed", label: "Fly speed", min: 1, max: 40, default: 12, decimals: 0 },
    { type: "bool", key: "speedOn", label: "Speed Mod", default: false, desc: "VRRigidBodyLocomotion.moveSpeed" },
    { type: "float", key: "speedValue", label: "Move speed", min: 1, max: 300, default: 12, decimals: 0 },
    { type: "bool", key: "noclip", label: "No Clip", default: false, desc: "turns off the player's colliders" }
]);

var input = ui.input;

// ---------------------------------------------------------------- store / stats (buttons)
function giveItem(enumField, what) {
    try {
        Il2Cpp.perform(function () {
            var img = Il2Cpp.domain.assembly("Assembly-CSharp").image;
            var stash = img.class("NDSStore").field("_stash").value;
            var item = img.class("NDSStoreItem").field(enumField).value;
            stash.method("set_Item").invoke(item, 99999);
        });
        notify("9999 " + what);
    } catch (e) { notify(what + " fail: " + e); }
}

function fakeStats() {
    try {
        Il2Cpp.perform(function () {
            var mgr = Il2Cpp.domain.assembly("Assembly-CSharp").image.class("NDSGameManager");
            var instance = mgr.field("<Instance>k__BackingField").value;
            var realtime = instance.field("realtime").value;
            var clientID = realtime.method("get_clientID").invoke();
            var roundSync = instance.field("roundSync").value;
            var participant = roundSync.method("GetOrCreateLocalParticipant").invoke(clientID, Il2Cpp.string(""), 999);
            participant.method("set_wins").invoke(999);
        });
        notify("fake stats 999 wins");
    } catch (e) { notify("fake stats fail: " + e); }
}

var powerupsUnlocked = false;
function unlockPowerups() {
    try {
        Il2Cpp.perform(function () {
            var storeCls = Il2Cpp.domain.assembly("Assembly-CSharp").image.class("NDSStore");
            storeCls.method("Owns").implementation = function (item) { return true; };
        });
        powerupsUnlocked = true;
        notify("powerups unlocked");
    } catch (e) { notify("unlock fail: " + e); }
}

// ---------------------------------------------------------------- helpers
var asm = null, kc = {};
function K(name) {
    try {
        if (kc[name]) return kc[name];
        if (!asm) asm = Il2Cpp.domain.assembly("Assembly-CSharp").image;
        var k = asm.tryClass(name);
        if (k) kc[name] = k;
        return k;
    } catch (e) { return null; }
}
function KA(name) {
    try {
        if (kc[name]) return kc[name];
        var all = Il2Cpp.domain.assemblies;
        for (var i = 0; i < all.length; i++) {
            try { var k = all[i].image.tryClass(name); if (k) { kc[name] = k; return k; } } catch (e) {}
        }
    } catch (e) {}
    return null;
}
function alive(o) { try { return !!o && !o.handle.isNull(); } catch (e) { return false; } }

var errSeen = {};
function logOnce(key, e) {
    if (errSeen[key]) return;
    errSeen[key] = true;
    log("nds " + key + ": " + e);
}

// one cached heap scan, shared by speed / fly / noclip, refreshed every 2 s instead of every frame
var locos = [], nextLoco = 0;
function getLocos(now) {
    if (now < nextLoco) return locos;
    nextLoco = now + 2000;
    try {
        var k = K("VRRigidBodyLocomotion");
        locos = k ? Il2Cpp.gc.choose(k).filter(alive) : [];
    } catch (e) { logOnce("locomotion scan", e); locos = []; }
    return locos;
}

// ---------------------------------------------------------------- god mode
var godReplaced = [];
var godOn = false;

function findMethod(cls, name, argc) {
    try { return cls.method(name, argc); } catch (e) {}
    try {
        var ms = cls.methods;
        for (var i = 0; i < ms.length; i++) {
            if (ms[i].name === name && ms[i].parameterCount === argc) return ms[i];
        }
    } catch (e) {}
    return null;
}

function clearGod() {
    for (var i = 0; i < godReplaced.length; i++) {
        try { Interceptor.revert(godReplaced[i]); } catch (e) {}
    }
    godReplaced.length = 0;
}

function applyGod() {
    if (godReplaced.length) return;
    var lp = K("NDSLocalPlayer");
    if (!lp) { logOnce("god", "NDSLocalPlayer not found"); return; }
    var specs = [["Damage", 2], ["Damage", 3], ["Damage", 4], ["ImpactDamage", 2], ["Kill", 0]];
    try {
        var ms = lp.methods;
        for (var i = 0; i < ms.length; i++) {
            if (ms[i].name !== "ImpactDamage") continue;
            var argc = ms[i].parameterCount, has = false;
            for (var s = 0; s < specs.length; s++) if (specs[s][0] === "ImpactDamage" && specs[s][1] === argc) has = true;
            if (!has) specs.push(["ImpactDamage", argc]);
        }
    } catch (e) {}
    specs.forEach(function (spec) {
        try {
            var m = findMethod(lp, spec[0], spec[1]);
            if (!m || !m.virtualAddress || m.virtualAddress.isNull()) return;
            var addr = m.virtualAddress;
            for (var r = 0; r < godReplaced.length; r++) if (godReplaced[r].equals(addr)) return;
            var argTypes = [];
            for (var a = 0; a < 1 + spec[1]; a++) argTypes.push("pointer");
            Interceptor.replace(addr, new NativeCallback(function () { return; }, "void", argTypes));
            godReplaced.push(addr);
        } catch (e) { logOnce("god hook " + spec[0], e); }
    });
}

// ---------------------------------------------------------------- speed (remembers the game's own value)
var origSpeed = {}, speedApplied = false;
function speedTick(now) {
    var list = getLocos(now);
    if (p.speedOn) {
        var v = Number(p.speedValue) || 12;
        list.forEach(function (o) {
            try {
                var key = String(o.handle);
                if (origSpeed[key] === undefined) origSpeed[key] = { o: o, v: o.field("moveSpeed").value };
                o.field("moveSpeed").value = v;
            } catch (e) { logOnce("speed", e); }
        });
        speedApplied = true;
    } else if (speedApplied) {
        restoreSpeed();
    }
}
function restoreSpeed() {
    Object.keys(origSpeed).forEach(function (k) {
        try { origSpeed[k].o.field("moveSpeed").value = origSpeed[k].v; } catch (e) {}
    });
    origSpeed = {};
    speedApplied = false;
}

// ---------------------------------------------------------------- noclip
function setNoclip(on, now) {
    try {
        var Col = KA("UnityEngine.Collider");
        if (!Col) { logOnce("noclip", "Collider class not found"); return; }
        var targets = [];
        var lp = K("NDSLocalPlayer");
        if (lp) Il2Cpp.gc.choose(lp).forEach(function (o) { if (alive(o)) targets.push(o); });
        getLocos(0).forEach(function (o) { targets.push(o); });
        targets.forEach(function (t) {
            try {
                var go = t.method("get_gameObject", 0).invoke();
                if (!alive(go)) return;
                var cols = go.method("GetComponentsInChildren", 1).inflate(Col).invoke(true);
                if (!cols) return;
                for (var c = 0; c < cols.length; c++) {
                    var col = cols.get(c);
                    if (alive(col)) col.method("set_enabled", 1).invoke(!on);
                }
            } catch (e) { logOnce("noclip target", e); }
        });
    } catch (e) { logOnce("noclip", e); }
}

// ---------------------------------------------------------------- fly (right B)
function flyTick(now) {
    if (!p.fly || !input.secondary(1)) return;
    try {
        var head = ui.rig.head();
        if (!head) return;
        var fwd = ui.read3(head.method("get_forward", 0).invoke());
        var step = (Number(p.flySpeed) || 12) * 0.02;
        getLocos(now).forEach(function (o) {
            try {
                var tr = o.method("get_transform", 0).invoke();
                var pos = ui.read3(tr.method("get_position", 0).invoke());
                tr.method("set_position", 1).invoke([pos[0] + fwd[0] * step, pos[1] + fwd[1] * step, pos[2] + fwd[2] * step]);
            } catch (e) { logOnce("fly", e); }
        });
    } catch (e) { logOnce("fly", e); }
}

// ---------------------------------------------------------------- main loop
var noclipOn = false;
onFrame(function () {
    var now = Date.now();
    if (!!p.god !== godOn) {
        godOn = !!p.god;
        try { if (godOn) applyGod(); else clearGod(); } catch (e) { logOnce("god", e); }
    }
    if (!!p.noclip !== noclipOn) {
        noclipOn = !!p.noclip;
        setNoclip(noclipOn, now);
    }
    speedTick(now);
    flyTick(now);
});

onDisable(function () {
    try { clearGod(); } catch (e) {}
    try { if (noclipOn) setNoclip(false, 0); } catch (e) {}
    try { restoreSpeed(); } catch (e) {}
    godOn = false;
    noclipOn = false;
});

log("nds mods loaded");

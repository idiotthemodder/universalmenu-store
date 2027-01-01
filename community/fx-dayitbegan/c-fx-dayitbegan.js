// game: com.jittles.thedayitbegan
// fx_dayitbegan.js - F-X MODDING for The Day It Began (com.jittles.thedayitbegan)
//
// God mode (no damage, no death), infinite ammo, anti-tamper kill, hide the
// "copy of the game was changed" warning. Every keyword list and class filter
// is ported 1:1 from the working UniversalClient warfx module for this exact
// game (proven on device), rebuilt on the vrfrida plugin API.
//
// How it works: the game's il2cpp methods are matched by name (same lists the
// C++ module used) and their implementation is replaced with a neutral one -
// void methods do nothing, value methods return 0 / false / null. The menu
// tracks every hook and puts it back on disable; this file also restores
// everything itself, so off means the game is 100% stock again.
//
// Crash-safety: every risky step runs inside try/catch, il2cpp work runs in
// small slices on the il2cpp thread, and nothing heavy runs per frame.

var p = props([
    { type: "label", label: "F-X MODDING - The Day It Began", section: true, open: true },
    { type: "bool", key: "god", label: "God Mode (no damage, no death)", default: true,
      desc: "player/health damage + death methods do nothing" },
    { type: "bool", key: "ammo", label: "Infinite Ammo", default: true,
      desc: "ammo/weapon consume methods do nothing" },
    { type: "bool", key: "antitamper", label: "Kill Anti-Tamper", default: true,
      desc: "Jittles.Security + IntegrityReport verdicts become 'not changed'" },
    { type: "bool", key: "hidewarn", label: "Hide 'game was changed' warning", default: true,
      desc: "blanks the tamper message in memory" },
    { type: "button", label: "Re-apply now", onClick: function () { applyAll(true); } },
    { type: "button", label: "Show status", onClick: function () { notify(statusLine(), 5, "info", "F-X"); } },
]);

// ---- proven keyword lists (warfx, same game) -------------------------------
var DMG_KEYS = ["takedamage", "applydamage", "takedmg", "losehealth", "decreasehealth",
    "subhealth", "gethit", "onhit", "hitby", "takedam", "inflict", "dealdeal", "damage",
    "handlehit", "takedamageon", "applyhit", "hitplayer", "playerhit", "oncollisiondamage"];
var DEATH_KEYS = ["die", "ondie", "ondeath", "death", "kill", "onkilled", "setdead", "dead", "onplayerdeath"];
var AMMO_KEYS = ["decreaseammo", "useammo", "consteammo", "removeammo", "subtractammo",
    "spendammo", "usebullet", "consumebullet", "usemagazine", "ammodecrease", "reduceammo",
    "lowerammo", "takeammo", "takebullets", "shootammo", "fireammo"];
var NEG_KEYS = ["changed", "modif", "tamper", "hacked", "pirat", "bad", "invalid", "fail",
    "detect", "found", "violat", "illegal", "corrupt", "mismatch", "cheat", "block", "deny",
    "reject", "ban", "drift", "stale", "wrong", "missing", "problem", "threat", "abuse"];
var SEC_CLASSES = ["apkseal", "buildintegrity", "integrityreport", "integrityevidence",
    "guardlibrary", "integrityrules"];
var SEC_METHODS = ["integrityreport", "integritycheck", "apkseal", "checkseal", "verifyseal",
    "isseal", "buildintegrity", "integrityevidence", "guardlibrary"];
var ZAP_PATTERNS = ["copy of the game was changed", "Install the original to play online"];

// ---- state ----------------------------------------------------------------
var S = {
    ready: false,
    errors: {},
    counts: { god: 0, ammo: 0, anti: 0, zap: 0 },
    hookedBy: {},                       // addr string -> true (dedupe, shared stubs never double-patched)
    hooks: { god: [], ammo: [], anti: [] },   // { m, orig } for explicit restore
    zapped: [],                         // { addr, bytes } original bytes of blanked strings
    scanned: { classes: 0, methods: 0 },
    scanning: false,
};
var applied = { god: false, ammo: false, anti: false, zap: false };

// ---- small helpers --------------------------------------------------------
function safe(name, fn) {
    try { fn(); } catch (e) {
        if (!S.errors[name]) { S.errors[name] = String(e); log(name + ": " + e); }
    }
}
function lower(s) { return String(s || "").toLowerCase(); }
function has(hay, needle) { return hay.indexOf(needle) >= 0; }
function negName(m) {
    for (var i = 0; i < NEG_KEYS.length; i++) if (has(m, NEG_KEYS[i])) return true;
    return false;
}
function playerish(cls) { return /(player|local|hero|soldier|character|rig|avatar|human|owner|commando|marine)/.test(cls); }
function healthish(cls) { return /(health|damageable|lif)/.test(cls); }
function ammooish(cls) { return /(ammo|weapon|gun|magazine|bullet|shoot|rifle|pistol)/.test(cls); }
function isSecurityClass(ns, cn) {
    var full = lower(ns) + "." + lower(cn);
    if (has(full, "jittles.security")) return true;
    var c = lower(cn);
    for (var i = 0; i < SEC_CLASSES.length; i++) if (has(c, SEC_CLASSES[i])) return true;
    return false;
}
function isSecurityMethod(mn) {
    for (var i = 0; i < SEC_METHODS.length; i++) if (has(mn, SEC_METHODS[i])) return true;
    return false;
}
function statusLine() {
    return "god " + S.counts.god + ", ammo " + S.counts.ammo + ", anti-tamper " + S.counts.anti +
           ", strings zapped " + S.counts.zap + " (" + S.scanned.classes + " classes scanned)";
}

// ---- the neutral implementations ------------------------------------------
// same contract as the C++ stubs: void -> nothing, value -> 0 / 0.0 / null.
// security bools follow the game's own "not changed" convention:
// NEG-named check -> false, positive-named check -> true.
function neutralFor(method, neg) {
    var rt = "System.Void";
    try { if (method.returnType) rt = String(method.returnType.name); } catch (e) {}
    if (rt === "System.Void") return { fn: function () {}, what: "ret (no-op)" };
    if (rt === "System.Boolean") return neg
        ? { fn: function () { return false; }, what: "false (not changed)" }
        : { fn: function () { return true; }, what: "true (not changed)" };
    if (rt === "System.Single" || rt === "System.Double")
        return { fn: function () { return 0.0; }, what: "0.0" };
    if (/Byte|Int|UInt|Char/.test(rt))
        return { fn: function () { return 0; }, what: "0" };
    return { fn: function () { return null; }, what: "null" };
}
// the plain (god / ammo) neutral: bool -> false, numbers -> 0, objects -> null
function plainNeutralFor(method) {
    var rt = "System.Void";
    try { if (method.returnType) rt = String(method.returnType.name); } catch (e) {}
    if (rt === "System.Void") return { fn: function () {}, what: "ret (no-op)" };
    if (rt === "System.Boolean") return { fn: function () { return false; }, what: "false" };
    if (rt === "System.Single" || rt === "System.Double")
        return { fn: function () { return 0.0; }, what: "0.0" };
    if (/Byte|Int|UInt|Char/.test(rt))
        return { fn: function () { return 0; }, what: "0" };
    return { fn: function () { return null; }, what: "null" };
}

// ---- hook / restore ------------------------------------------------------
function hookMethod(feature, m, neutral, label) {
    var addr = null;
    try { addr = m.virtualAddress; } catch (e) { return false; }
    if (!addr || addr.isNull && addr.isNull()) return false;
    var key = String(addr);
    if (S.hookedBy[key]) return false;               // shared stub: never double-patch
    var orig = null;
    try { orig = m.implementation; } catch (e) {}
    try {
        m.implementation = neutral.fn;
        S.hookedBy[key] = true;
        S.hooks[feature].push({ m: m, orig: orig });
        S.counts[feature]++;
        log("hook [" + feature + "] " + label + " -> " + neutral.what);
        return true;
    } catch (e) {
        safe("hook " + label, function () { throw e; });
        return false;
    }
}
function restoreFeature(feature) {
    var list = S.hooks[feature];
    for (var i = 0; i < list.length; i++) {
        (function (h) {
            safe("restore " + feature, function () {
                if (h.orig) h.m.implementation = h.orig;
            });
            try { delete S.hookedBy[String(h.m.virtualAddress)]; } catch (e) {}
        })(list[i]);
    }
    S.hooks[feature] = [];
    S.counts[feature] = 0;
    applied[feature === "god" ? "god" : feature === "ammo" ? "ammo" : "anti"] = false;
}

// ---- the scan (sliced, il2cpp thread) -------------------------------------
function classify(cls, mn, ns, cn) {
    // returns "god" | "ammo" | "anti" | null, following warfx scoping rules
    if (isSecurityClass(ns, cn) || isSecurityMethod(mn)) return "anti";
    var ammoMatch = false, dmgMatch = false, deathMatch = false;
    for (var i = 0; i < AMMO_KEYS.length; i++) if (has(mn, AMMO_KEYS[i])) { ammoMatch = true; break; }
    if (!ammoMatch) for (var j = 0; j < DMG_KEYS.length; j++) if (has(mn, DMG_KEYS[j])) { dmgMatch = true; break; }
    if (!dmgMatch && !ammoMatch) for (var k = 0; k < DEATH_KEYS.length; k++) if (has(mn, DEATH_KEYS[k])) { deathMatch = true; break; }
    if (ammoMatch) return ammooish(cls) ? "ammo" : null;          // ammo: weapon classes only, never health
    if (dmgMatch || deathMatch) return (playerish(cls) || healthish(cls)) ? "god" : null;
    return null;
}

function scanSlice(step, done) {
    // one work slice, runs INSIDE Il2Cpp.perform (see startScan)
    var t0 = Date.now();
    var asms = step.asms;
    while (Date.now() - t0 < 40) {
        if (!step.classes) {
            if (step.ai >= asms.length) { done(); return; }
            var a = asms[step.ai];
            try { step.classes = Array.from(a.image.classes); } catch (e) { step.classes = []; }
            step.ci = 0;
            continue;
        }
        if (step.ci >= step.classes.length) { step.classes = null; step.ai++; continue; }
        var k = step.classes[step.ci++];
        var cn, ns;
        try { cn = k.name; ns = k.namespace || ""; } catch (e) { continue; }
        if (!cn) continue;
        S.scanned.classes++;
        var cls = lower(ns) + "." + lower(cn);
        var methods;
        try { methods = Array.from(k.methods); } catch (e) { continue; }
        for (var mi = 0; mi < methods.length; mi++) {
            var m = methods[mi];
            var mn;
            try { mn = lower(m.name); } catch (e) { continue; }
            if (!mn || has(mn, "gethashcode") || has(mn, "hashcode")) continue;
            S.scanned.methods++;
            var feat = classify(cls, mn, lower(ns), cn);
            if (!feat) continue;
            if (feat === "god" && !p.god) continue;
            if (feat === "ammo" && !p.ammo) continue;
            if (feat === "anti" && !p.antitamper) continue;
            if (feat === "god" || feat === "ammo") {
                hookMethod(feat, m, plainNeutralFor(m), cls + "::" + mn);
            } else {
                // security: NEG-aware verdicts; only void/bool/int returns are touched,
                // anything else is LEFT ALONE (never break the game) - exact warfx rule
                var rt = "System.Void";
                try { if (m.returnType) rt = String(m.returnType.name); } catch (e) {}
                if (rt !== "System.Void" && rt !== "System.Boolean" && !/Byte|Int|UInt|Char/.test(rt)) {
                    continue;   // object/float/unknown return on a security method: leave it alone
                }
                hookMethod("anti", m, neutralFor(m, negName(mn)), cls + "::" + mn);
            }
        }
    }
    if (step.ai >= asms.length && !step.classes) { done(); return; }
    setTimeout(function () { Il2Cpp.perform(function () { scanSlice(step, done); }); }, 15);
}

function startScan(onDone) {
    if (S.scanning) return;
    S.scanning = true;
    S.scanned = { classes: 0, methods: 0 };
    var step = { asms: null, ai: 0, classes: null, ci: 0 };
    try {
        step.asms = Array.from(Il2Cpp.domain.assemblies);
    } catch (e) {
        safe("list assemblies", function () { throw e; });
        S.scanning = false;
        return;
    }
    setTimeout(function () {
        Il2Cpp.perform(function () {
            scanSlice(step, function () {
                S.scanning = false;
                applied.god = p.god; applied.ammo = p.ammo; applied.anti = p.antitamper;
                log("scan done: " + statusLine());
                if (onDone) onDone();
            });
        });
    }, 15);
}

// ---- hide the tamper warning message --------------------------------------
// Frida scan patterns are SPACED HEX bytes - "63 6f 70 79 ...", never raw text
function hexBytes(s, utf16) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        out.push(("0" + (c & 0xff).toString(16)).slice(-2));
        if (utf16) out.push(("0" + ((c >> 8) & 0xff).toString(16)).slice(-2));
    }
    return out.join(" ");
}
function zapSweep() {
    var hits = 0;
    safe("zap sweep", function () {
        var ranges = [];
        try { ranges = Process.enumerateRanges("rw-"); } catch (e) { ranges = []; }
        for (var r = 0; r < ranges.length; r++) {
            var rg = ranges[r];
            if (!rg || !rg.base || !rg.size || rg.size > 512 * 1024 * 1024) continue;
            for (var k = 0; k < ZAP_PATTERNS.length; k++) {
                var pat = ZAP_PATTERNS[k];
                // [hex pattern, byte length in memory]
                var needles = [[hexBytes(pat, false), pat.length],
                               [hexBytes(pat, true), pat.length * 2]];
                for (var n = 0; n < needles.length; n++) {
                    var found;
                    try { found = Memory.scanSync(rg.base, rg.size, needles[n][0]); } catch (e) { continue; }
                    for (var f = 0; f < found.length; f++) {
                        (function (hit, nlen) {
                            safe("zap write", function () {
                                var addr = hit.address;
                                var orig = addr.readByteArray(nlen);
                                var blank = [];
                                for (var b = 0; b < nlen; b++) blank.push(0x20);
                                addr.writeByteArray(blank);
                                S.zapped.push({ addr: addr, bytes: orig });
                                S.counts.zap++;
                                hits++;
                            });
                        })(found[f], needles[n][1]);
                    }
                }
            }
        }
    });
    if (hits) log("zap: blanked " + hits + " warning string(s)");
}
function zapRestore() {
    for (var i = 0; i < S.zapped.length; i++) {
        (function (z) {
            safe("zap restore", function () { z.addr.writeByteArray(new Uint8Array(z.bytes)); });
        })(S.zapped[i]);
    }
    S.zapped = [];
    S.counts.zap = 0;
    applied.zap = false;
}

// ---- orchestration --------------------------------------------------------
function applyAll(fromButton) {
    if (!S.ready) {
        log("il2cpp not ready yet - will retry");
        return;
    }
    if (p.hidewarn) { zapSweep(); applied.zap = true; }
    if (p.god || p.ammo || p.antitamper) {
        startScan(function () {
            if (fromButton) notify("applied: " + statusLine(), 4, "success", "F-X");
        });
    } else if (fromButton) {
        notify("nothing enabled", 3, "warning", "F-X");
    }
}

function watchToggles() {
    // cheap flag compare each frame; reacts when the menu switches something
    if (!S.ready) return;
    safe("toggles", function () {
        if (applied.god && !p.god) restoreFeature("god");
        if (applied.ammo && !p.ammo) restoreFeature("ammo");
        if (applied.anti && !p.antitamper) restoreFeature("anti");
        if (applied.zap && !p.hidewarn) zapRestore();
        if (!applied.god && p.god && !S.scanning) applyAll(false);
        else if (!applied.ammo && p.ammo && !S.scanning) applyAll(false);
        else if (!applied.anti && p.antitamper && !S.scanning) applyAll(false);
        else if (!applied.zap && p.hidewarn) { zapSweep(); applied.zap = true; }
    });
}
onFrame(watchToggles);

// ---- status page ----------------------------------------------------------
tab(function (ui) {
    ui.textColored([0.659, 0.333, 0.969, 1], "F-X MODDING - The Day It Began");
    ui.textDisabled(statusLine());
    ui.textDisabled("hooked implementations: " + (S.hooks.god.length + S.hooks.ammo.length + S.hooks.anti.length) +
                    " | errors: " + Object.keys(S.errors).length);
    if (ui.button("Re-apply all now")) applyAll(true);
    ui.sameLine();
    if (ui.button("Status toast")) notify(statusLine(), 5, "info", "F-X");
    var ek = Object.keys(S.errors);
    if (ek.length) {
        ui.separator();
        ui.textColored([1, 0.55, 0.3, 1], "first errors:");
        for (var i = 0; i < ek.length && i < 6; i++) ui.textDisabled(ek[i] + ": " + S.errors[ek[i]]);
    }
});

// ---- cleanup (runtime also reverts hooks; this is belt and braces) --------
onDisable(function () {
    restoreFeature("god");
    restoreFeature("ammo");
    restoreFeature("anti");
    zapRestore();
    log("fx_dayitbegan: everything restored");
});

// ---- boot: wait for il2cpp, then apply ------------------------------------
var bootTries = 0;
var bootTimer = setInterval(function () {
    safe("boot", function () {
        if (S.ready) { clearInterval(bootTimer); return; }
        var ok = false;
        try { ok = !!(Il2Cpp && Il2Cpp.domain && Array.from(Il2Cpp.domain.assemblies).length); } catch (e) { ok = false; }
        if (!ok) {
            bootTries++;
            if (bootTries > 20) { clearInterval(bootTimer); log("il2cpp never became ready - plugin idle"); }
            return;
        }
        S.ready = true;
        clearInterval(bootTimer);
        log("il2cpp ready - applying");
        applyAll(false);
    });
}, 1500);
log("fx_dayitbegan loaded - waiting for il2cpp");

// game: com.Enver.BrickTag2
// brick_tag.js - Brick Tag 2 (0.0.15, Unity 6, Photon Fusion + PlayFab). Not a Gorilla Tag copy, so gtag_copies stays idle here.
// Rides the game's own systems: its mod menus (fly, speed, platforms, rocket, teleport, punch, grab...), its
// dev unlock switch (DevUnlockService, a stub that always says off in release builds) and its mod blockers.
// Everything is a local hook: nothing is bought, no Bricks are spent.

var p = props([
    { type: "label", label: "Unlocks" },
    { type: "bool", key: "unlock", label: "Unlock All Mod Menus + Cosmetics", default: false, desc: "the game's own dev unlock: every wrist mod menu and every cosmetic. local, nothing bought" },
    { type: "bool", key: "dev", label: "Developer Access", default: false, desc: "IsDeveloper = true, shows the game's dev tools tab" },
    { type: "label", label: "Mods" },
    { type: "bool", key: "anywhere", label: "Mods Anywhere", default: false, desc: "game mods work in any lobby, near computers and at spawn" },
    { type: "bool", key: "nopause", label: "Mods While Knocked / Monster", default: false, desc: "mods keep running while knocked down or in a monster role" },
    { type: "label", label: "Tag" },
    { type: "bool", key: "nofreeze", label: "No Tag Freeze", default: false, desc: "skip the freeze after you get tagged" },
    { type: "label", label: "Name" },
    { type: "text", key: "name", label: "Name (max 32)", default: "" },
    { type: "button", label: "Set Name (this lobby, no filter)", onClick: function () { setName(p.name); } },
    { type: "button", label: "Set Name (saved, game's filter)", onClick: function () { saveName(p.name); } },
    { type: "label", label: "Color" },
    { type: "bool", key: "rgb", label: "RGB", default: false, desc: "rainbow body colour, everyone sees it" },
    { type: "float", key: "rgbSpeed", label: "RGB speed (cycles per sec)", min: 0.02, max: 2, default: 0.25, decimals: 2 },
    { type: "int", key: "rgbInterval", label: "Send color every (ms)", min: 50, max: 2000, default: 150 },
    { type: "float", key: "hue", label: "Hue", min: 0, max: 1, default: 0.5, decimals: 2 },
    { type: "float", key: "sat", label: "Saturation", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "float", key: "val", label: "Brightness", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "button", label: "Apply Color", onClick: function () { setColor(hsv(p.hue, p.sat, p.val)); } },
    { type: "button", label: "Random Color", onClick: function () { setColor(hsv(Math.random(), 1, 1)); } },
    { type: "label", label: "Projectiles" },
    { type: "bool", key: "gunSpam", label: "Tennis Ball Gun Spam [T]", default: false, desc: "hold the tennis ball gun, hold right trigger. other players' rate limit may drop some" },
    { type: "bool", key: "bowSpam", label: "Bow Spam [T]", default: false, desc: "hold the bow, hold right trigger: charged arrows" },
    { type: "int", key: "spamMs", label: "Spam every (ms)", min: 10, max: 1000, default: 50 },
    { type: "bool", key: "throwMods", label: "Throwable Mods", default: false, desc: "no water balloon / snowball cooldown, 50 balls each, instant snowball growth" },
    { type: "float", key: "throwMul", label: "Throw power", min: 1, max: 10, default: 3, decimals: 1 },
]);

var input = ui.input;
var _cls = {};
function cls(n) { return _cls[n] || (_cls[n] = Il2Cpp.domain.assembly("Assembly-CSharp").image.class(n)); }

// tiny getters (DevUnlockService.get_IsOn, IsDeveloper, IsPaused...) get inlined into their callers, so hooking
// them does nothing. hook the bigger methods that fill the state instead, or write the fields.
function fire(o, field) { try { var d = o.field(field).value; if (d && !d.isNull()) d.method("Invoke").invoke(); } catch (e) { } }
function allMenus() {
    var out = [];
    try { Il2Cpp.gc.choose(cls("BrickTag.Mods.ModsConfig")).some(function (c) { var l = c.field("_menus").value; if (l && !l.isNull()) { out = l; return true; } }); } catch (e) { log("menus: " + e); }
    return out;
}
// ModMenuOwnership.Rebuild normally fills _owned from the inventory: fill it with every menu instead
function ownAll() {
    var menus = allMenus();
    if (!menus.handle) { log("ModsConfig not found yet"); return; }
    var owned = this.field("_owned").value;
    owned.method("Clear").invoke();
    owned.method("AddRange").invoke(menus);
    fire(this, "Changed");
}
// DeveloperAccess.Recheck normally looks for a dev pass in the inventory; IsDeveloper = _ownedPass != null
function beDev() { this.field("_ownedPass").value = Il2Cpp.string("dev"); fire(this, "Changed"); }

// [toggle key, class, method, value returned or implementation (undefined = no-op)]
var HOOKS = [
    ["unlock", "BrickTag.Mods.ModMenuOwnership", "Rebuild", ownAll],
    ["unlock", "BrickTag.Mods.ModMenuOwnership", "Refresh", ownAll],
    ["unlock", "BrickTag.Mods.ModMenuOwnership", "Owns", true],
    ["unlock", "BrickTag.Mods.ModMenuOwnership", "get_IsKnown", true],
    ["unlock", "BrickTag.ModMenus.Shop.ModMenuMarket", "Owns", true],
    ["unlock", "BrickTag.Cosmetics.CosmeticAccess", "get_HasUnlockAll", true],
    ["unlock", "BrickTag.Cosmetics.CosmeticAccess", "CanEquip", true],
    ["dev", "BrickTag.DevTools.DeveloperAccess", "Recheck", beDev],
    ["anywhere", "BrickTag.Mods.ModAvailability", "Blocker", 0],
    ["anywhere", "BrickTag.Mods.ModAvailability", "get_AllowsMods", true],
    ["nofreeze", "BrickTag.GameModes.TagFreezeApplier", "Freeze", undefined],
];

// after hooking, make the live objects re-run what we hooked
var REFRESH = {
    unlock: [["BrickTag.Mods.ModMenuOwnership", "Rebuild"], ["BrickTag.Cosmetics.CosmeticAccess", "RaiseChanged"]],
    dev: [["BrickTag.DevTools.DeveloperAccess", "Recheck"]],
};
var UNDO = { dev: function () { each("BrickTag.DevTools.DeveloperAccess", function (o) { o.field("_ownedPass").value = new Il2Cpp.Object(NULL); o.method("Recheck").invoke(); }); } };
function each(n, fn) { try { Il2Cpp.gc.choose(cls(n)).forEach(function (o) { try { fn(o); } catch (e) { log(n + ": " + e); } }); } catch (e) { log(n + ": " + e); } }

var state = {};
function setHooks(key, want) {
    HOOKS.forEach(function (h) {
        if (h[0] !== key) return;
        try {
            var m = cls(h[1]).method(h[2]);
            if (want) { var v = h[3]; m.implementation = typeof v === "function" ? v : function () { return v; }; }
            else m.revert();
        } catch (e) { log("hook " + h[1] + "." + h[2] + ": " + e); }
    });
    state[key] = want;
    if (!want && UNDO[key]) UNDO[key]();
    (REFRESH[key] || []).forEach(function (r) { each(r[0], function (o) { o.method(r[1]).invoke(); }); });
}

// ModService.IsPaused / IsSuspendedByRole backing fields, written every frame (their getters are inlined)
var svc = [], svcAt = 0;
function unpause() {
    if (Date.now() - svcAt > 5000) { svcAt = Date.now(); try { svc = Il2Cpp.gc.choose(cls("BrickTag.Mods.ModService")); } catch (e) { svc = []; } }
    svc.forEach(function (o) { try { o.field("<IsPaused>k__BackingField").value = false; o.field("<IsSuspendedByRole>k__BackingField").value = false; } catch (e) { svcAt = 0; } });
}

// ---------------------------------------------------------------- name / color / projectiles
var _any = {};
function anyCls(n) {
    if (_any[n]) return _any[n];
    var all = Il2Cpp.domain.assemblies;
    for (var i = 0; i < all.length; i++) { try { var k = all[i].image.tryClass(n); if (k) return (_any[n] = k); } catch (e) { } }
    return null;
}
function mine(o) {
    try { return !!(o.method("get_HasStateAuthority").invoke() || o.method("get_HasInputAuthority").invoke()); } catch (e) { return false; }
}
// your own spawned NetworkBehaviour of a class, re-found every 5 s
var _own = {};
function own(n) {
    var c = _own[n], now = Date.now();
    if (c && now - c.at < 5000) return c.o;
    var found = null;
    try { var k = anyCls(n); if (k) Il2Cpp.gc.choose(k).some(function (o) { return mine(o) && (found = o); }); } catch (e) { log("find " + n + ": " + e); }
    _own[n] = { o: found, at: now };
    return found;
}

function setName(n) {
    n = String(n || "").slice(0, 32);
    if (!n) { notify("type a name first"); return; }
    var u = own("MonkeyX.Networking.Player.Customization.Username.NetworkPlayerUsername");
    if (!u) { notify("join a lobby first"); return; }
    try { u.method("SetUsername").invoke(Il2Cpp.string(n)); notify("Name: " + n); }
    catch (e) { log("set name: " + e); notify("name failed, see log"); }
}
function saveName(n) {
    var m = null;
    try { Il2Cpp.gc.choose(anyCls("MonkeyX.Networking.Player.Customization.Username.UsernameManager")).some(function (o) { return (m = o); }); } catch (e) { }
    if (!m || !n) { notify(m ? "type a name first" : "username manager not ready"); return; }
    try { m.method("SetUsername").invoke(Il2Cpp.string(String(n))); notify("Saving name: " + n); }
    catch (e) { log("save name: " + e); notify("save failed, see log"); }
}

function hsv(h, s, v) { return anyCls("UnityEngine.Color").method("HSVToRGB", 3).invoke(h, s, v); }
function setColor(c, quiet) {
    var nc = own("MonkeyX.Networking.Player.Customization.PlayerColor.NetworkPlayerColor");
    if (!nc) { if (!quiet) notify("join a lobby first"); return false; }
    try { nc.method("set_PlayerColor").invoke(c); try { nc.method("RefreshColor").invoke(); } catch (e) { } return true; } catch (e) { log("set color: " + e); _own["MonkeyX.Networking.Player.Customization.PlayerColor.NetworkPlayerColor"] = null; return false; }
}

function spam(cls, fire) {
    var h = own(cls);
    if (!h) return;
    try { fire(h); } catch (e) { log(cls + " fire: " + e); _own[cls] = null; }
}
function fwd(t) { return { pos: t.method("get_position").invoke(), dir: t.method("get_forward").invoke() }; }

var throwOrig = null;
function setThrowMods(want) {
    var F = { _bucketCooldownSeconds: 0, _snowCooldownSeconds: 0, _maxBallsPerPlayer: 50, _snowballGrowCooldownSeconds: 0, _snowballGrowSeconds: 0.01 };
    try {
        Il2Cpp.gc.choose(cls("BrickTag.Throwables.ThrowablesConfig")).forEach(function (c) {
            if (want) {
                if (!throwOrig) { throwOrig = {}; Object.keys(F).concat(["_throwVelocityMultiplier", "_strongThrowVelocityMultiplier", "_maxReleaseSpeed"]).forEach(function (k) { throwOrig[k] = c.field(k).value; }); }
                Object.keys(F).forEach(function (k) { c.field(k).value = F[k]; });
                var m = p.throwMul || 3;
                c.field("_throwVelocityMultiplier").value = throwOrig._throwVelocityMultiplier * m;
                c.field("_strongThrowVelocityMultiplier").value = throwOrig._strongThrowVelocityMultiplier * m;
                c.field("_maxReleaseSpeed").value = throwOrig._maxReleaseSpeed * m;
            } else if (throwOrig) Object.keys(throwOrig).forEach(function (k) { c.field(k).value = throwOrig[k]; });
        });
    } catch (e) { log("throw mods: " + e); }
    if (!want) throwOrig = null;
}

var lastShot = 0, lastRgb = 0, rgbHue = 0, throwOn = false, throwMulOn = 0;
onFrame(function () {
    var now = Date.now();
    if (p.rgb && now - lastRgb >= (p.rgbInterval || 150)) {
        rgbHue = (rgbHue + (p.rgbSpeed || 0.25) * (now - (lastRgb || now)) / 1000) % 1;
        lastRgb = now;
        setColor(hsv(rgbHue, p.sat, p.val), true);
    }
    if ((p.gunSpam || p.bowSpam) && input.trigger(1) > 0.6 && now - lastShot >= (p.spamMs || 50)) {
        lastShot = now;
        if (p.gunSpam) spam("BrickTag.Cosmetics.Holdables.TennisBallGunHoldable", function (g) {
            var a = fwd(g.field("_muzzle").value); g.method("RPC_Fire").invoke(a.pos, a.dir);
        });
        if (p.bowSpam) spam("BrickTag.Cosmetics.Holdables.BowHoldable", function (b) {
            var a = fwd(b.field("_arrowSpawn").value);
            b.method("RPC_Shoot").invoke(a.pos, a.dir, 1.0, anyCls("Fusion.NetworkBool").method("op_Implicit").overload("System.Boolean").invoke(true));
        });
    }
    if (!!p.throwMods !== throwOn || (throwOn && p.throwMul !== throwMulOn)) {
        if (throwOn) setThrowMods(false);
        throwOn = !!p.throwMods; throwMulOn = p.throwMul;
        if (throwOn) setThrowMods(true);
    }

    if (p.nopause) unpause();
    ["unlock", "dev", "anywhere", "nofreeze"].forEach(function (k) {
        if (!!p[k] !== !!state[k]) setHooks(k, !!p[k]);
    });
});
onDisable(function () { if (throwOn) setThrowMods(false); Object.keys(state).forEach(function (k) { if (state[k]) setHooks(k, false); }); });

// game: com.Enver.BrickTag2
// brick_tag.js - Brick Tag 2 (0.0.19, Unity 6, Photon Fusion + PlayFab). Not a Gorilla Tag copy, so gtag_copies stays idle here.
// Rides the game's own systems: its mod menus (fly, speed, platforms, rocket, teleport, punch, grab...) and its mod blockers.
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

// since 0.0.19 most class / method / field names are scrambled, and every update scrambles them again. the types in
// fields and parameters keep working, so the classes are found by what they hold.
var MENU = "BrickTag.Mods.ModMenuDefinition", MENUS = "System.Collections.Generic.List<" + MENU + ">";
function has(k, type) { return k.fields.some(function (f) { return !f.isStatic && f.type.name === type; }); }
var PASS = "System.Boolean,System.Collections.Generic.IReadOnlyList<System.String>,System.Func<System.String,System.Boolean>";
function params(m) { return m.parameters.map(function (a) { return a.type.name; }).join(); }
var SHAPES = {
    // which mod menus you own: the list + the config it is filled from
    owned: ["BrickTag.Mods", function (k) { return has(k, MENUS) && has(k, "BrickTag.Mods.ModsConfig"); }],
    // says what blocks a mod menu here (wrong lobby, near a computer, near spawn)
    blocker: ["BrickTag.Mods", function (k) { return has(k, "BrickTag.Mods.ModsConfig") && has(k, "BrickTag.GameModes.RoomMode"); }],
    // runs the mods, its two auto property bools are paused / suspended by role
    service: ["BrickTag.Mods", function (k) { return has(k, "System.Collections.Generic.List<BrickTag.Mods.ModEffect>"); }],
    // which cosmetics you may wear: a plain class around inventory + roles
    access: ["BrickTag.Cosmetics", function (k) { return k.parent.name === "Object" && has(k, "System.Action") && !has(k, "BrickTag.Cosmetics.CosmeticsConfig") && k.fields.some(function (f) { return f.type.name.indexOf("MonkeyX.Roles.") === 0; }); }],
    // developer = holds the name of the dev pass you own
    dev: ["BrickTag.DevTools", function (k) { return k.parent.name === "Object" && has(k, "BrickTag.DevTools.DevToolsConfig") && has(k, "System.String"); }],
};
var _shape = {};
function shape(key) {
    if (_shape[key]) return _shape[key];
    var s = SHAPES[key], hit = Il2Cpp.domain.assembly("Assembly-CSharp").image.classes.filter(function (k) {
        return k.namespace === s[0] && !k.isInterface && !k.isEnum && !k.isValueType && s[1](k);
    });
    if (hit.length !== 1) throw new Error(key + ": " + hit.length + " classes look right, expected 1 (game updated?)");
    return (_shape[key] = hit[0]);
}
// live objects of a found class, looked up again every 5 s
var _live = {};
function live(key) {
    var c = _live[key], now = Date.now();
    if (!c || now - c.at > 5000) c = _live[key] = { at: now, list: Il2Cpp.gc.choose(shape(key)) };
    return c.list;
}
function field(o, type) { return o.field(o.class.fields.filter(function (f) { return !f.isStatic && f.type.name === type; })[0].name); }
function changed(o) { try { var d = field(o, "System.Action").value; if (d && !d.isNull()) d.method("Invoke").invoke(); } catch (e) { log("changed: " + e); } }

// [toggle key, class, return type, parameters, makes the value to return]. the game rebuilds its owned menus / dev pass
// through these after every inventory change, so what they say sticks
function yes() { return true; }
var HOOKS = [
    ["unlock", "owned", "System.Boolean", MENU, yes],
    ["unlock", "owned", "System.Boolean", "", yes],
    ["unlock", "access", "System.Boolean", "System.String", yes],
    ["unlock", "access", "System.Boolean", "", yes],
    ["anywhere", "blocker", "BrickTag.Mods.ModBlocker", MENU, function () { return 0; }],
    ["dev", "dev", "System.String", PASS, function () { return Il2Cpp.string("dev"); }],
];
var state = {}, hooked = {};
function setHooks(key, want) {
    state[key] = want;
    (hooked[key] || []).forEach(function (m) { try { m.revert(); } catch (e) { log("unhook: " + e); } });
    hooked[key] = [];
    if (want) HOOKS.forEach(function (h) {
        if (h[0] !== key) return;
        try {
            var ms = shape(h[1]).methods.filter(function (m) { return m.returnType.name === h[2] && params(m) === h[3]; });
            if (!ms.length) throw new Error("no method");
            ms.forEach(function (m) { m.implementation = h[4]; hooked[key].push(m); });
        } catch (e) { log("hook " + h[1] + " (" + h[3] + "): " + e); }
    });
    if (key === "unlock") { if (want) fillMenus(); else giveBack(); try { live("access").forEach(changed); } catch (e) { log("cosmetics: " + e); } }
    if (key === "dev") setDev(want);
    if (key === "nofreeze") setFreeze(want);
}

// every mod menu into the list of owned ones, without waiting for the next inventory change
var ownedWas = null;
function fillMenus() {
    try {
        live("owned").forEach(function (o) {
            var l = field(o, MENUS).value, n = l.method("get_Count").invoke();
            if (!ownedWas) { ownedWas = []; for (var i = 0; i < n; i++) ownedWas.push(l.method("get_Item").invoke(i)); }
            l.method("Clear").invoke();
            l.method("AddRange").invoke(field(o, "BrickTag.Mods.ModsConfig").value.field("_menus").value);
            changed(o);
        });
    } catch (e) { log("fill menus: " + e); }
}
function giveBack() {
    if (!ownedWas) return;
    try {
        live("owned").forEach(function (o) {
            var l = field(o, MENUS).value;
            l.method("Clear").invoke();
            ownedWas.forEach(function (m) { l.method("Add").invoke(m); });
            changed(o);
        });
    } catch (e) { log("give back: " + e); }
    ownedWas = null;
}
function setDev(want) {
    try {
        live("dev").forEach(function (o) {
            var f = field(o, "System.String"), on = !f.value.isNull();
            if (on === want) return;
            f.value = want ? Il2Cpp.string("dev") : new Il2Cpp.String(NULL);
            changed(o);
        });
    } catch (e) { log("dev: " + e); }
}
// how fast you move while frozen, 1 = normal
var freezeWas = null;
function setFreeze(want) {
    try {
        Il2Cpp.gc.choose(cls("BrickTag.GameModes.InfectionConfig")).forEach(function (c) {
            var f = c.field("_freezeSpeedMultiplier");
            if (want) { if (freezeWas === null) freezeWas = f.value; f.value = 1; } else if (freezeWas !== null) f.value = freezeWas;
        });
    } catch (e) { log("freeze: " + e); }
    if (!want) freezeWas = null;
}
function unpause() {
    live("service").forEach(function (o) { o.class.fields.forEach(function (f) { if (!f.isStatic && f.type.name === "System.Boolean" && f.name.indexOf("k__BackingField") > 0) o.field(f.name).value = false; }); });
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
    var u = own(USERNAME);
    if (!u) { notify("join a lobby first"); return; }
    // SetUsername is scrambled: it is one of the few void (string) methods here, the others only redraw the same name
    try { withText(u.class, "System.Void").forEach(function (m) { u.method(m.name).invoke(Il2Cpp.string(n)); }); notify("Name: " + n); }
    catch (e) { log("set name: " + e); notify("name failed, see log"); }
}
var USERNAME = "MonkeyX.Networking.Player.Customization.Username.NetworkPlayerUsername";
function withText(k, ret) { return k.methods.filter(function (m) { return !m.isStatic && m.returnType.name.indexOf(ret) === 0 && params(m) === "System.String"; }); }
function saveName(n) {
    var m = null;
    try { m = Il2Cpp.gc.choose(anyCls(USERNAME).field("UsernameManager").type.class)[0]; } catch (e) { log("username manager: " + e); }
    if (!m || !n) { notify(m ? "type a name first" : "username manager not ready"); return; }
    try { m.method(withText(m.class, "System.Threading.Tasks.Task<")[0].name).invoke(Il2Cpp.string(String(n))); notify("Saving name: " + n); }
    catch (e) { log("save name: " + e); notify("save failed, see log"); }
}

function hsv(h, s, v) { return anyCls("UnityEngine.Color").method("HSVToRGB", 3).invoke(h, s, v); }
function setColor(c, quiet) {
    var nc = own("MonkeyX.Networking.Player.Customization.PlayerColor.NetworkPlayerColor");
    if (!nc) { if (!quiet) notify("join a lobby first"); return false; }
    try { nc.method("set_PlayerColor").invoke(c); try { nc.method("OnColorChanged").invoke(); } catch (e) { } return true; } catch (e) { log("set color: " + e); _own["MonkeyX.Networking.Player.Customization.PlayerColor.NetworkPlayerColor"] = null; return false; }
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

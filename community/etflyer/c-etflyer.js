// game: com.deez.eclipsedterrorv1
// eclipsedterror.js - Eclipsed Terror plugin
// stuff

var input = ui.input;
var X = ui.read3;
var BTNS = ["Right Trigger", "Left Trigger", "A", "B", "X", "Y", "Right Grip", "Left Grip"];

var p = props([
    { type: "label", label: "Eclipsed Terror" },
    { type: "bool", key: "fly", label: "Fly", default: false, desc: "Hold the selected button to fly where you look" },
    { type: "select", key: "flyBtn", label: "Fly Button", options: BTNS, default: "B" },
    { type: "float", key: "flySpeed", label: "Fly Speed", min: 2, max: 40, default: 12, decimals: 1 },
]);

var G = { ok: false, player: null, rb: null, head: null, rbField: null };
var initErr = "";

function img(name) { return Il2Cpp.domain.assembly(name).image; }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function physics() { return img("UnityEngine.PhysicsModule"); }

function alive(o) {
    try { return !!o && !o.isNull() && !o.handle.add(0x10).readPointer().isNull(); }
    catch (e) { return false; }
}

function tr(o) { return o.method("get_transform").invoke(); }
function fwdOf(o) { return X(tr(o).method("get_forward").invoke()); }
function mul3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }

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

function findLocalPlayer(klass) {
    var fields = klass.fields;
    for (var i = 0; i < fields.length; i++) {
        if (!fields[i].isStatic || fields[i].type.name !== "GorillaLocomotion.Player") continue;
        try {
            var value = fields[i].value;
            if (alive(value)) return value;
        } catch (e) {}
    }
    return null;
}

function fieldOr(o, names) {
    for (var i = 0; i < names.length; i++) {
        try { return o.field(names[i]).value; } catch (e) {}
    }
    return null;
}

function init() {
    if (G.ok && alive(G.player)) return true;
    G.ok = false;

    try {
        var coreImage = core();
        var playerClass = cs().class("GorillaLocomotion.Player");
        var rigidbodyClass = coreImage.class("UnityEngine.Rigidbody");

        if (!G.rbField) {
            G.rbField = playerClass.fields.filter(function (f) {
                return !f.isStatic && f.type.name === "UnityEngine.Rigidbody";
            })[0];
            if (!G.rbField) throw new Error("No Rigidbody field on GorillaLocomotion.Player");
        }

        var player = findLocalPlayer(playerClass);
        if (!alive(player)) {
            initErr = "waiting for the local player";
            return false;
        }

        G.player = player;
        G.rb = player.field(G.rbField.name).value;
        if (!G.rb || !rigidbodyClass) throw new Error("Rigidbody is unavailable");

        G.head = fieldOr(player, ["headcollider", "headCollider"]);
        if (!G.head) throw new Error("Head collider is unavailable");

        G.ok = true;
        initErr = "";
        return true;
    } catch (e) {
        initErr = String(e);
        return false;
    }
}

function flyStep() {
    if (!p.fly || !btnHeld(p.flyBtn) || !G.head || !G.rb) return;
    G.rb.method("set_velocity").invoke(mul3(fwdOf(G.head), p.flySpeed));
}

onFrame(function () {
    if (!init()) return;
    try { flyStep(); } catch (e) { log("fly: " + e); }
});

onDisable(function () {
    // Stop active propulsion when the plugin is disabled.
    try {
        if (G.rb) G.rb.method("set_velocity").invoke([0, 0, 0]);
    } catch (e) {}
    G.ok = false;
});

tab(function (u) {
    u.separator();
    u.text("eclipsedterror fly");
    if (initErr) u.text("Status: " + initErr);
});

log("et flyer loaded");

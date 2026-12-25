// animal_company.js - Animal Company (woosterGames.animalCompany) plugin for the universal Frida menu
// game: woosterGames.animalCompany
//
// Port of the femboyshit menus made for the AC copy (com.Sunday.Taggers): accopy18.js (every button)
// plus the buttons only Misty's menu has. Both menus' code is kept close to the original; each runs in
// its own scope, the 3D finger menu is gone and every button shows up here instead, grouped by the
// original categories. Ported to real AC 1.104.5:
//   - no export-name map (the real game uses the normal patched bridge)
//   - PrefabGenerator.SpawnItem gained an ItemSpawnSource arg: every spawn goes through __spawnItem
//   - mob list comes from the game's own AnimalCompany.MobID enum (the copy's list was empty)
//   - starts once the local player (GorillaLocomotion) exists instead of on a timer
// The game quits at the first loading screen when SELinux is permissive: `su -c 'setenforce 1'` first.

// controller buttons, read once per frame for both modules. The old per-module readers did 20 method/field
// lookups + an Il2Cpp.alloc (never freed) every frame each.
var __XR = null;
function __xr() {
    var x = __XR;
    if (!x) {
        var img = Il2Cpp.domain.assembly("UnityEngine.XRModule").image, cu = img.class("UnityEngine.XR.CommonUsages");
        var names = ["primaryButton", "secondaryButton", "gripButton", "triggerButton", "primary2DAxisClick"];
        x = __XR = { getDev: img.class("UnityEngine.XR.InputDevices").method("GetDeviceAtXRNode", 1),
            frameM: Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Time").method("get_frameCount"),
            usages: names.map(function (n) { return cu.field(n).value; }), buf: Il2Cpp.alloc(1),
            dev: [null, null], tg: [null, null], devAt: -999, frame: -1, v: [[false, false, false, false, false], [false, false, false, false, false]] };
    }
    var f = x.frameM.invoke();
    if (f === x.frame) return x.v;
    x.frame = f;
    if (f - x.devAt > 120 || !x.tg[0] || !x.tg[1]) {   // controllers can reconnect: refetch now and then
        x.devAt = f;
        for (var s = 0; s < 2; s++) { x.dev[s] = x.getDev.invoke(s ? 5 : 4); x.tg[s] = x.dev[s] ? x.dev[s].method("TryGetFeatureValue", 2) : null; }
    }
    for (var h = 0; h < 2; h++) for (var i = 0; i < 5; i++) {
        var on = false;
        if (x.tg[h]) { x.buf.writeU8(0); x.tg[h].invoke(x.usages[i], x.buf); on = x.buf.readU8() !== 0; }
        x.v[h][i] = on;
    }
    return x.v;
}
// A C# error inside a call reaches us as "abort was called": Frida jumps out of Android's abort(), which has already blocked
// every signal on this thread. The GC pauses threads with a signal, so the next collection waited forever and the game froze
// some seconds later. Unblock again (all but the four Unity's own threads keep blocked).
(function () {
    var mask = new NativeFunction(Process.getModuleByName("libc.so").getExportByName("pthread_sigmask"), "int", ["int", "pointer", "pointer"]);
    var set = Memory.alloc(8).writeU64(uint64("0xffffffff7fffedfb")), proto = Il2Cpp.Method.prototype, orig = proto.invokeRaw;
    proto.invokeRaw = function () {
        try { return orig.apply(this, arguments); }
        catch (e) { mask(1, set, ptr(0)); throw e; }   // 1 = SIG_UNBLOCK
    };
})();
var __TM = null;   // cached Time getters (method lookups every frame add up)
function __tm() { if (!__TM) { var T = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Time"); __TM = { dt: T.method("get_deltaTime"), t: T.method("get_time") }; } return __TM; }
function __dt() { return __tm().dt.invoke(); }
function __time() { return __tm().t.invoke(); }
// shared by both modules. 1.104 changed spawning: SpawnItem takes a bare item id (not "item_prefab/x") or a
// GrabbableItemPrefab, mobs go through GetMobPrefab(MobID), other prefabs through GetSpawnablePrefab.
// Every old-style path the copy menus pass ("item_prefab/x", "mob_prefab/x", "prefab/x", bare names) lands here.
var __PG = null, __SI = null, __SP = null, __SNO = null, __MobEnum = null;
function __pg() {
    if (__PG) return __PG;
    __PG = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.PrefabGenerator");
    var five = __PG.methods.filter(function (m) { return m.name === "SpawnItem" && m.parameterCount === 5; });
    __SI = five.find(function (m) { return m.parameters[0].type.name !== "System.String"; });
    __SP = __PG.method("SpawnPrefab", 5);
    __SNO = __PG.method("SpawnNetworkObject", 3);
    __MobEnum = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.MobID");
    return __PG;
}
// the game pays out at most 300k per call, so more than that goes out as several
function __pay(amount, send) { for (var left = Math.floor(amount); left > 0; left -= 300000) send(Math.min(left, 300000)); }
function __ok(o) { return o && !(o.isNull && o.isNull()) && !(o.handle && o.handle.isNull()); }
// a destroyed Unity object keeps its C# side: m_CachedPtr (its first field) is what goes null
function __alive(o) { return __ok(o) && !o.handle.add(Il2Cpp.Object.headerSize).readPointer().isNull(); }
// every live T in the scene as a JS array (with .get(i), like the Il2Cpp one). Mods ask for this every frame and a scene
// scan is slow, so one scan is shared for 250 ms. The C# array sits in
// a slot of __HOLD that long, or the GC could free it (SetValue, not a raw write: the incremental GC needs its barrier).
var __SCANS = new Map(), __FIND = null, __HOLD = null, __SCAN_MS = 250;
function __hold(slot, arr) {
    if (!__HOLD) {
        var h = Il2Cpp.array(Il2Cpp.corlib.class("System.Object"), 258);   // 0-63 scans, 64-213 prefab text, 214+ whitelist planks, 256-257 esp
        h.object.ref(false);   // one handle, never freed
        __HOLD = h.object.method("SetValue", 2).overload("System.Object", "System.Int32");
    }
    __HOLD.invoke(arr, slot);
}
// keeps a C# object in place until free(). Not o.ref(true): handles are 64-bit pointers in this Unity, the bridge cuts them
// to 32 bits and its free() then faults (0xb3b66020), which stopped every stash and pet action halfway.
var __PIN = null;
function __pin(o) {
    if (!__PIN) __PIN = { make: new NativeFunction(Il2Cpp.exports.gcHandleNew, "pointer", ["pointer", "bool"]), free: new NativeFunction(Il2Cpp.exports.gcHandleFree, "void", ["pointer"]) };
    var h = __PIN.make(o.handle, 1);
    return { free: function () { if (!h.isNull()) __PIN.free(h); h = ptr(0); } };
}
function __scan(T) {
    var key = T.handle.toString(), c = __SCANS.get(key), now = Date.now();
    if (!c || now - c.at >= __SCAN_MS) {
        if (!__FIND) __FIND = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Object");
        var arr = __gen(__FIND, "FindObjectsByType", 1, T).invoke(0), list = [], slot = c ? c.slot : __SCANS.size, held = false;
        for (var i = 0; __ok(arr) && i < arr.length; i++) list.push(arr.get(i));
        try { if (list.length) __hold(slot, arr); held = true; } catch (e) { __modErr("scan cache off", e); }
        c = { at: held ? now : -1e15, list: list, slot: slot };   // couldn't hold it: scan again next time
        __SCANS.set(key, c);
    }
    var out = c.list.filter(__alive);
    out.get = function (i) { return i < out.length ? out[i] : null; };
    return out;
}
function __dropScans() { __SCANS.forEach(function (c) { c.at = -1e15; c.list = []; }); }
// o.method(name, n).inflate(T), remembered per class: inflate goes through C# reflection every time
var __GENS = new Map();
function __gen(o, name, n, T) {
    var stat = o instanceof Il2Cpp.Class, k = (stat ? o : o.class).handle + "/" + name + "/" + n + "/" + T.handle, m = __GENS.get(k);
    if (!m) { m = new Il2Cpp.Method(o.method(name, n).inflate(T).handle); __GENS.set(k, m); }
    return stat ? m : m.bind(o);
}
var __PREFABS = null;
function __prefabIndex(sources, count, name) {
    if (!__PREFABS || __PREFABS.length !== count) {
        __PREFABS = [];
        for (var i = 0; i < count; i++) try { __PREFABS.push(String(sources.method("get_Item").invoke(i).method("get_Description").invoke())); } catch (_) { __PREFABS.push(""); }
    }
    // whole name first: "RPGRocket" must not pick RPGRocketEgg
    var esc = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), re = new RegExp("(^|[^A-Za-z0-9_])" + esc + "($|[^A-Za-z0-9_])");
    var at = __PREFABS.findIndex(function (d) { return re.test(d); });
    if (at < 0) at = __PREFABS.findIndex(function (d) { return d.indexOf(name) >= 0; });
    if (at < 0) { __modErr("prefab " + name, "not in this game version"); __note("not in this game version: " + name); }
    return at;
}
var __errSeen = {};
function __modErr(name, e) { if (!__errSeen[name]) { __errSeen[name] = true; console.log("[" + name + "] " + e); } }   // once per mod, not per frame
var __NULLDEL = null, __gatesOn = false;
function __spawnItem(what, pos, rot) {
    var PG = __pg();
    if (!__NULLDEL) __NULLDEL = new Il2Cpp.Object(ptr(0));
    if (!(what instanceof Il2Cpp.String)) return __SI.invoke(what, pos, rot, __NULLDEL, 0);   // already a GrabbableItemPrefab
    var s = String(what.content || "");
    if (s.indexOf("mob_prefab/") === 0) return __spawnMob(s.slice(11), pos, rot);
    var id = s.replace(/^(item_prefab|prefab)\//, "");
    var ip = PG.method("GetItemPrefab").invoke(Il2Cpp.string(id));
    if (__ok(ip)) return __SI.invoke(ip, pos, rot, __NULLDEL, 0);                         // 0 = ItemSpawnSource.System
    var go = PG.method("GetSpawnablePrefab").invoke(Il2Cpp.string(id));
    if (__ok(go)) return __SP.invoke(go, pos, rot, __NULLDEL, 0);
    console.log("[spawn] unknown id: " + s);
    return null;
}
// 1.104.5 deletes a mob as it spawns unless its spawner put it on MobSpawnValidator's list, and in safe zones, no-mob
// areas or outside its event. Patched in place, not hooked: mods run inside the menu's frame hook, and Frida skips every
// other hook for calls made from there, so .implementation never applied to our own spawns.
function __mobGates() {
    if (__gatesOn) return;
    var img = Il2Cpp.domain.assembly("AnimalCompany").image, G = img.class("AnimalCompany.SpawnGuardPolicy");
    var set = function (m, v) {
        Memory.patchCode(m.virtualAddress, 8, function (c) { c.writeU32(v ? 0x52800020 : 0x52800000); c.add(4).writeU32(0xd65f03c0); });   // mov w0, #v ; ret
    };
    set(img.class("AnimalCompany.MobSpawnValidator").method("IsMobAllowed", 1), true);
    set(G.method("IsContextLegitimate", 2), true);
    set(G.method("IsNoMobArea", 1), false);
    G.methods.forEach(function (m) { if (m.name === "IsEventMobAllowed") set(m, true); });
    try { __spawnGuard(); } catch (e) { console.log("[spawn] crash guard off: " + e); }
    __gatesOn = true;
}
// a mob that deletes itself while it spawns crashes the game: NetworkRunner.SpawnInternal then reads the id through
// NetworkObjectMeta._ptr, which is null by then. A native fault, try/catch can't stop it, so skip that read when it's null.
function __spawnGuard() {
    var at = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkRunner").method("SpawnInternal", 1).virtualAddress;
    // ldr x8,[sp,#0x18] ; mov x2,xzr ; ldr x8,[x8,#0xe8] ; ldr w1,[x8]
    var hits = Memory.scanSync(at, 0x1000, "e8 0f 40 f9 e2 03 1f aa 08 75 40 f9 01 01 40 b9");
    var bne = hits.length === 1 ? hits[0].address.sub(28).readU32() : 0;   // the "nothing to do" branch just above
    if ((bne & 0xff00001f) >>> 0 !== 0x54000001) throw new Error("spawn code changed");
    var p = hits[0].address, skip = ((bne >> 5) & 0x7ffff) - 9;            // same target, seen from 9 instructions further on
    Memory.patchCode(p.add(4), 8, function (c) { c.writeU32(0xf9407508); c.add(4).writeU32((0xb4000008 | (skip << 5)) >>> 0); });   // ldr x8,[x8,#0xe8] ; cbz x8, skip
}
function __spawnMob(name, pos, rot) {
    var PG = __pg(), f = __MobEnum.fields.find(function (x) { return x.isStatic && x.name === name; });
    if (!f) { console.log("[spawn] unknown mob: " + name); return null; }
    if (!__NULLDEL) __NULLDEL = new Il2Cpp.Object(ptr(0));
    var prefab = PG.method("GetMobPrefab").invoke(f.value);
    if (!__ok(prefab)) { __note("not in this game version: " + name); return null; }
    // the game's own mob spawn (sets the mob up); SpawnMobAsync(MobID, ...) not the NetworkObject overload
    var async = PG.methods.find(function (m) { return m.name === "SpawnMobAsync" && m.parameterCount === 6 && m.parameters[0].type.name === "AnimalCompany.MobID"; });
    __mobGates();
    try {
        var op = async.invoke(f.value, pos, rot, __NULLDEL, __NULLDEL, Il2Cpp.string("menu"));
        if (!__ok(op.field("Runner").value)) { console.log("[spawn] refused: " + name); __note("the game won't spawn " + name + " here"); return null; }   // empty op = refused
        var o = op.field("_data").value;
        var got = __ok(o) && o.class.name === "NetworkObject";
        if (got && o.field("Ptr").value.isNull()) { console.log("[spawn] " + name + " deleted itself while spawning"); return null; }
        console.log("[spawn] " + name + ": " + (got ? "spawned" : "status " + op.field("_status").value));
        if (got) setTimeout(function () { try { if (!__alive(o)) console.log("[spawn] " + name + " was removed again within 2 s"); } catch (_) { } }, 2000);
        return got ? o : op;   // the mob itself, or the op while it is still queued
    }
    catch (e) { console.log("[spawn] SpawnMobAsync " + name + ": " + e); }
    return __SNO.invoke(prefab, pos, rot);
}
// kick: 1.104 RPC_KickPlayer takes (Guid, RpcInfo); KickPlayer(string userID) is the static entry
var __RpcInfo = null;
function __rpcInfo() {
    if (!__RpcInfo) Il2Cpp.domain.assemblies.some(function (a) { return !!(__RpcInfo = a.image.tryClass("Fusion.RpcInfo")); });
    return __RpcInfo.alloc().unbox();
}
function __kick(player) {
    var uid = player.field("_userID").value;
    if (!__ok(uid) || !uid.content) { console.log("[kick] no user id"); return false; }
    var NSR = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.NetSessionRPCs");
    var inst = NSR.field("_instance").value, done = false;
    try { NSR.method("KickPlayer").invoke(uid); done = true; } catch (e) { console.log("[kick] KickPlayer: " + e); }
    try {
        var guid = Il2Cpp.corlib.class("System.Guid").method("Parse").invoke(uid);
        if (__ok(inst)) { inst.method("RPC_KickPlayer").invoke(guid, __rpcInfo()); done = true; }
    } catch (e) { console.log("[kick] RPC_KickPlayer: " + e); }
    return done;
}
// the game's real item ids (ItemSheet), so the dropdowns only list things that spawn
function __gameItemIDs() {
    try {
        var IS = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.ItemSheet");
        var sheet = IS.method("get_instance").invoke();
        sheet.method("UpdateLookupIfNecessary").invoke();
        var dict = sheet.field("_itemPrefabsByID").value, keys = dict.method("get_Keys").invoke();
        var e = keys.method("GetEnumerator").invoke(), out = [];
        while (e.method("MoveNext").invoke()) out.push(String(e.method("get_Current").invoke().content));
        return out.sort();
    } catch (err) { console.log("[items] " + err); return null; }
}
// guns and spam mods notify on every shot: same kind of message (digits / item ids ignored) at most once per 4 s
var __noteLast = {};
function __note(t) {
    var s = String(t == null ? "" : t).replace(/<[^>]*>/g, "").trim();
    if (!s) return;
    var k = s.split(":")[0].replace(/[0-9]+/g, "#"), now = Date.now();
    if (now - (__noteLast[k] || 0) < 4000) return;
    __noteLast[k] = now;
    notify(s, 3, "info", "Animal Company");
}
function __menuOpen() { try { return !!(globalThis.__imguiOpen && globalThis.__imguiOpen()); } catch (_) { return false; } }

// the menu's gun (Settings > Gun look/aim) instead of the copies' LineRenderer ones. Mods get a RaycastHit in .ray, or
// something that answers like one when the gun is on a player.
// What each gun is for (by button name, anything not listed only lands where you could walk):
//   player = locks on: trigger holds the player until you let go. drag = the same, but only to pick them up.
//   both = a player close to the line, else a thing or the ground. thing = items, mobs, ore, or the ground.
var GUN_KIND = {
    "Teleport To Spawn [Gun]": "player", "Teleport To Lake [Gun]": "player", "Teleport To Above Water [Gun]": "player", "Teleport To Sewers [Gun]": "player",
    "Teleport To Moon [Gun]": "player", "Teleport To WaterTower [Gun]": "player", "Teleport to Jail Gun": "player", "TP Gun [Skybox]": "player", "TP Gun [Void]": "player",
    "instakill gun": "player", "Disintegrate Gun": "player", "Kick Gun": "player", "Trap Player": "player", "apply all buffs gun": "player", "Stinky Gun": "player",
    "rainbow player gun": "player", "Color Gun": "player", "Spaz Color Gun": "player", "Whitelist gun": "player", "Telekinesis Gun": "drag",
    "fling gun": "both", "Knockback Gun": "both", "Fire Gun": "both", "Real Explosion Gun": "both", "Shrink Ray Gun": "both", "VFX gun": "both", "SFX gun": "both",
    "Whitelist Fling Gun": "both", "Whitelist Rainbow Gun": "both", "Whitelist Fire Gun": "both", "Whitelist Explosion Gun": "both", "Whitelist Shrink Gun": "both",
    "Whitelist Mob Stun Gun": "thing", "Mob Stun Gun": "thing", "Push Gun": "thing", "Wireframe Gun": "thing", "Item Inspector Gun": "thing",
    "zero weight gun": "thing", "heavy item gun": "thing", "max sell gun v2": "thing", "activate grenade gun": "thing",
    "haunted house light thingy gun": "thing", "pop balloon gun idk": "thing", "make ore spit out 255 ores": "thing"
};
// layers from the game's LayerManager: held items, monsters, items, held shields / players of both teams
var THING_LAYERS = 1 << 10 | 1 << 11 | 1 << 12 | 1 << 24, PLAYER_LAYERS = 1 << 3 | 1 << 8;
var __Phys = null, __NP = null, __gunMod = "", __gunUsed = false, __gunWasTrig = false;
function __cast(from, dir, range, mask, triggers) {                  // nearest RaycastHit or null. triggers: 1 = skip them, 2 = they count
    if (!__Phys) __Phys = Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image.class("UnityEngine.Physics")
        .method("RaycastAll", 5).overload("UnityEngine.Vector3", "UnityEngine.Vector3", "System.Single", "System.Int32", "UnityEngine.QueryTriggerInteraction");
    var best = null, bd = 1e9;
    try {
        var hits = __Phys.invoke(ui.vec3(from[0], from[1], from[2]), ui.vec3(dir[0], dir[1], dir[2]), range, mask, triggers);
        for (var i = 0; hits && i < hits.length; i++) {
            var h = hits.get(i), d = Number(h.field("m_Distance").value);
            if (d >= 0.3 && d < bd) { bd = d; best = h; }   // skip your own hands / body
        }
    } catch (e) { __modErr("gun ray", e); }
    return best;
}
// the ground check is the one the game walks with (same layers, no triggers), so zones, light and sound volumes and item-only
// walls don't stop it. things = layers that count too, checked like the game's own guns do: with triggers
function __hit(from, dir, range, things) {
    var a = __cast(from, dir, range, rigField.value.field("locomotionEnabledLayers").value.field("m_Mask").value, 1);
    var b = things ? __cast(from, dir, range, things, 2) : null;
    return !a || (b && b.field("m_Distance").value < a.field("m_Distance").value) ? b : a;
}
function __part(np, name) {                                          // where a player's head / body is
    var t = np.field(name).value;
    return ui.read3((__alive(t) ? t : np.method("get_transform").invoke()).method("get_position").invoke());
}
function __players() {                                               // everyone else, as targets for the menu's lock on
    if (!__NP) __NP = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.NetPlayer");
    var me = __NP.method("get_localPlayer").invoke();
    return __scan(__NP).filter(function (o) { return !(__ok(me) && o.handle.equals(me.handle)) && !o.field("Ptr").value.isNull(); })
        .map(function (o) { return { id: o.handle.toString(), o: o, pos: __part(o, "body") }; });
}
function __gun(kind) {
    kind = kind || GUN_KIND[__gunMod];
    __gunUsed = true;
    var a = plugin.gun.aim(0.01);                                    // only where it starts and points: the menu's own ray hits every invisible zone
    if (!a) return { ray: null, endPosition: null, gunPointer: null };
    var both = kind === "both", best = __hit(a.from, a.dir, plugin.gun.range || 512, both || kind === "thing" ? THING_LAYERS : 0);
    var to = best ? ui.read3(best.method("get_point").invoke())
        : [a.from[0] + a.dir[0] * 30, a.from[1] + a.dir[1] * 30, a.from[2] + a.dir[2] * 30];
    var trig = !__menuOpen() && ui.input.trigger(1) > 0.6, held = trig && __gunWasTrig, lk = null;
    if (trig && !held) plugin.gun.fired();
    __gunWasTrig = trig;
    if (kind === "player" || both || (kind === "drag" && !held)) {
        var far = function (q) { return Math.hypot(q[0] - a.from[0], q[1] - a.from[1], q[2] - a.from[2]); }, wall = far(to) + 0.5;
        var who = __players().filter(function (t) { return !both || far(t.pos) < wall; });
        // degrees: only the player guns grab from far off the line, the others would never hit anything next to a player
        lk = plugin.gun.step(who, function () { return { from: a.from, dir: a.dir, to: to, assist: both ? undefined : 20 }; });
    }
    if (lk && lk.hit) {
        var o = lk.hit.o, at = lk.hit.pos, root = ui.read3(o.method("get_transform").invoke().method("get_position").invoke());
        return { ray: __hitOn(o, at), endPosition: ui.vec3(root[0], root[1], root[2]), gunPointer: null };   // Misty's guns take whoever's transform is closest to this
    }
    if (!lk) plugin.gun.draw(a.from, to, trig ? 2 : best ? 1 : 0, a.dir);
    return { ray: kind === "player" ? null : best, endPosition: ui.vec3(to[0], to[1], to[2]), gunPointer: null };
}
// a RaycastHit on a player. They're the "collider" themselves: every mod only looks for components from there
function __hitOn(o, at) {
    return { handle: o.handle, isNull: function () { return false; }, method: function (n) {
        return { invoke: function () { return n === "get_collider" ? o : n === "get_normal" ? ui.vec3(0, 1, 0) : ui.vec3(at[0], at[1], at[2]); } };
    } };
}
function __gunEnd() {                                                // after every mod ran: nobody aimed, so let go of the lock
    if (!__gunUsed && plugin.gun.step) { __gunWasTrig = false; plugin.gun.step(null); }
    __gunUsed = false;
}

// ======================================================================= module: accopy18 (main menu)
// ---- prefab text: 3x5 dot font (same as gtag_copies.js) ----
var SPLAT_GLYPHS = {
    A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
    F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
    K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
    P: "110101110100100", Q: "010101101111011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
    U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
    Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
    "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
    "9": "111101111001110", "!": "010010010000010", "?": "110001010000010", ".": "000000000000010", "-": "000000111000000",
    " ": "000000000000000"
};
// where every dot goes: x right, y up, in dots from the middle. Stops before the first letter that would go over cap
function __textDots(msg, cap) {
    var chars = [], n = 0, dots = [], full = false;
    String(msg || "").toUpperCase().split("").forEach(function (ch) {
        var g = SPLAT_GLYPHS[ch]; if (!g || full) return;
        var c = g.split("1").length - 1;
        if (n + c > cap) { full = true; return; }
        n += c; chars.push(ch);
    });
    chars.forEach(function (ch, ci) {
        for (var i = 0; i < 15; i++) if (SPLAT_GLYPHS[ch][i] === "1") dots.push([ci * 4 + i % 3 - (chars.length * 4 - 2) / 2, 2 - Math.floor(i / 3)]);
    });
    return { text: chars.join(""), dots: dots, cut: full };
}
function __modAccopy() {
// ═══════════════════════════════════════════════════════════════════════════
// SMART ERROR LOGGER
// ═══════════════════════════════════════════════════════════════════════════

const _errorLog = [];
let _errorLogEnabled = true;
function diagnoseError(tag, err) {
    const msg = (err && err.message) ? err.message : String(err);

    const classMatch =
    msg.match(/couldn't find (?:non-static )?(?:class|type) ([^\s]+)/i) ||
    msg.match(/class ([^\s]+) not found/i);

    if (classMatch) {
        const cls = classMatch[1];
        return (
            `CLASS NOT FOUND: "${cls}"\n` +
            `  → The game removed or renamed this class.\n` +
            `  → Search your dump for "${cls.split(".").pop()}".\n` +
            `  → Add existence checks before using it.`
        );
    }

    const methodMatch =
    msg.match(/couldn't find (?:non-static )?method ([^\s]+) in (?:hierarchy of )?class ([^\s]+)/i) ||
    msg.match(/method ([^\s]+) not found in ([^\s]+)/i);

    if (methodMatch) {
        const method = methodMatch[1];
        const cls = methodMatch[2];

        return (
            `METHOD NOT FOUND: "${method}" on "${cls}"\n` +
            `  → Method was renamed or removed.\n` +
            `  → Search the dump for class ${cls}.\n` +
            `  → Check overload count and parameter changes.`
        );
    }

    const fieldMatch =
    msg.match(/couldn't find field ([^\s]+) in class ([^\s]+)/i) ||
    msg.match(/field ([^\s]+) not found/i);

    if (fieldMatch) {
        const field = fieldMatch[1];
        const cls = fieldMatch[2] || "?";

        return (
            `FIELD NOT FOUND: "${field}" on "${cls}"\n` +
            `  → Field likely renamed.\n` +
            `  → Search dump for replacement field.\n` +
            `  → Try a getter method instead.`
        );
    }

    if (
        msg.includes("isNull") ||
        msg.includes("null reference") ||
        /cannot read propert/i.test(msg)
    ) {
        return (
            `NULL REFERENCE\n` +
            `  → Object is null.\n` +
            `  → Add: if (!obj || obj.isNull()) return;\n` +
            `  → Class may not be loaded yet.`
        );
    }

    if (
        msg.includes("parameterCount") ||
        msg.includes("overload") ||
        /no method with \d+ param/i.test(msg)
    ) {
        return (
            `WRONG PARAMETER COUNT / OVERLOAD\n` +
            `  → Method signature changed.\n` +
            `  → Verify parameter count in dump.\n` +
            `  → Use method(name, count).`
        );
    }

    if (
        msg.includes("not a function") ||
        /cannot.*invoke/i.test(msg)
    ) {
        return (
            `INVOKE ERROR\n` +
            `  → .invoke() called on non-method.\n` +
            `  → Verify lookup succeeded before invoke().`
        );
    }

    if (
        msg.includes("assembly") &&
        (msg.includes("not found") || msg.includes("couldn't find"))
    ) {
        const asmMatch = msg.match(/assembly[:\s]+([^\s"]+)/i);
        const asm = asmMatch ? asmMatch[1] : "?";

        return (
            `ASSEMBLY NOT FOUND: "${asm}"\n` +
            `  → DLL renamed or removed.\n` +
            `  → Check Il2Cpp.domain.assemblies.`
        );
    }

    return (
        `UNKNOWN ERROR: ${msg}\n` +
        `  → Check full Frida stack trace.\n` +
        `  → Verify classes, methods, and fields still exist.`
    );
}

function smartError(tag, err) {
    if (!_errorLogEnabled) {
        console.error(`[${tag}]`, err);
        return;
    }

    const fix = diagnoseError(tag, err);
    const msg = (err && err.message) ? err.message : String(err);
    const time = Date.now();

    _errorLog.push({
        time: time,
        tag: tag,
        msg: msg,
        fix: fix
    });

    console.error(
        "\n╔═ ERROR [" + tag + "] ════════════════════════════════════\n" +
        "║  " + msg + "\n" +
        "╠═ HOW TO FIX ═══════════════════════════════════════\n" +
        "║  " + fix.replace(/\n/g, "\n║  ") + "\n" +
        "╚════════════════════════════════════════════════════"
    );
}

function printErrorLog() {
    if (_errorLog.length === 0) {
        console.log("[ErrorLog] No errors recorded.");
        return;
    }

    console.log(
        "\n╔═ ERROR LOG (" +
        _errorLog.length +
        " error" +
        (_errorLog.length === 1 ? "" : "s") +
        ") ═══════════════════════"
    );

    _errorLog.forEach(function(e, i) {
        console.log(
            "║ [" + (i + 1) + "] tag=" + e.tag + "\n" +
            "║     err=" + e.msg + "\n" +
            "║     fix=" + e.fix.split("\n")[0]
        );
    });

    console.log(
        "╚════════════════════════════════════════════════════"
    );
}

function clearErrorLog() {
    _errorLog.length = 0;
    console.log("[ErrorLog] Log cleared.");
}

const itemIDs = [
    "item_anti_gravity_grenade",
    "item_apple",
    "item_arena_pistol",
    "item_arena_shotgun",
    "item_arrow",
    "item_arrow_heart",
    "item_arrow_lightbulb",
    "item_backpack",
    "item_backpack_black",
    "item_backpack_green",
    "item_backpack_large_base",
    "item_backpack_large_basketball",
    "item_backpack_large_clover",
    "item_backpack_pink",
    "item_backpack_small_base",
    "item_backpack_white",
    "item_backpack_with_flashlight",
    "item_balloon",
    "item_balloon_heart",
    "item_banana",
    "item_baseball_bat",
    "item_big_cup",
    "item_boombox",
    "item_boombox_neon",
    "item_box_fan",
    "item_broccoli_grenade",
    "item_broccoli_shrink_grenade",
    "item_calculator",
    "item_cardboard_box",
    "item_clapper",
    "item_cluster_grenade",
    "item_cola",
    "item_cola_large",
    "item_company_ration",
    "item_company_ration_heal",
    "item_cracker",
    "item_crossbow",
    "item_crossbow_heart",
    "item_crowbar",
    "item_disc",
    "item_disposable_camera",
    "item_dynamite",
    "item_dynamite_cube",
    "item_egg",
    "item_flaregun",
    "item_flashbang",
    "item_flashlight",
    "item_flashlight_mega",
    "item_flashlight_red",
    "item_floppy3",
    "item_floppy5",
    "item_football",
    "item_frying_pan",
    "item_glowstick",
    "item_goldbar",
    "item_grenade",
    "item_hawaiian_drum",
    "item_heart_chunk",
    "item_heart_gun",
    "item_heartchocolatebox",
    "item_hh_key",
    "item_hookshot",
    "item_hookshot_sword",
    "item_hoverpad",
    "item_impulse_grenade",
    "item_jetpack",
    "item_keycard",
    "item_lance",
    "item_landmine",
    "item_large_banana",
    "item_mug",
    "item_nut",
    "item_nut_drop",
    "item_ogre_hands",
    "item_ore_copper_l",
    "item_ore_copper_m",
    "item_ore_copper_s",
    "item_ore_gold_l",
    "item_ore_gold_m",
    "item_ore_gold_s",
    "item_ore_hell",
    "item_ore_silver_l",
    "item_ore_silver_m",
    "item_ore_silver_s",
    "item_painting_canvas",
    "item_paperpack",
    "item_pelican_case",
    "item_pickaxe",
    "item_pickaxe_cny",
    "item_pickaxe_cube",
    "item_pinata_bat",
    "item_pipe",
    "item_plunger",
    "item_pogostick",
    "item_police_baton",
    "item_pumpkin_pie",
    "item_pumpkinjack",
    "item_pumpkinjack_small",
    "item_quiver",
    "item_quiver_heart",
    "item_radioactive_broccoli",
    "item_randombox_mobloot_big",
    "item_randombox_mobloot_medium",
    "item_randombox_mobloot_small",
    "item_randombox_mobloot_weapons",
    "item_randombox_mobloot_zombie",
    "item_revolver",
    "item_revolver_ammo",
    "item_revolver_gold",
    "item_rope",
    "item_rpg",
    "item_rpg_ammo",
    "item_rpg_ammo_egg",
    "item_rpg_ammo_spear",
    "item_rpg_cny",
    "item_rpg_easter",
    "item_rpg_spear",
    "item_rubberducky",
    "item_ruby",
    "item_saddle",
    "item_scanner",
    "item_scissors",
    "item_shield",
    "item_shield_bones",
    "item_shield_police",
    "item_shield_viking_1",
    "item_shield_viking_2",
    "item_shield_viking_3",
    "item_shield_viking_4",
    "item_shotgun",
    "item_shotgun_ammo",
    "item_shredder",
    "item_shrinking_broccoli",
    "item_snowball",
    "item_stapler",
    "item_stash_grenade",
    "item_stick_armbones",
    "item_stick_bone",
    "item_sticker_dispenser",
    "item_sticky_dynamite",
    "item_stinky_cheese",
    "item_tablet",
    "item_tapedispenser",
    "item_tele_grenade",
    "item_theremin",
    "item_timebomb",
    "item_toilet_paper",
    "item_toilet_paper_mega",
    "item_toilet_paper_roll_empty",
    "item_treestick",
    "item_tripwire_explosive",
    "item_trophy",
    "item_turkey_leg",
    "item_turkey_whole",
    "item_ukulele",
    "item_ukulele_gold",
    "item_umbrella",
    "item_umbrella_clover",
    "item_upsidedown_loot",
    "item_uranium_chunk_l",
    "item_uranium_chunk_m",
    "item_uranium_chunk_s",
    "item_viking_hammer",
    "item_viking_hammer_twilight",
    "item_whoopie",
    "item_zipline_gun",
    "item_zombie_meat",
    "item_crate",
];
const prefabList = [
    "Blackhole", "blackhole", "Arena", "ArenaDefault", "ArenaGame", "ArenaGamemanager", "ArenaMap", "InflatedBalloon", "InflatedHeartBalloon", "ChristmasBox", "ChristmasBoxManager", "RPGRocket", "RPGRocketEgg", "RPGRocketSpear", "item_randombox_base", "StickyAnchor", "SpawnableZipline", "NetLootSpawnGroup", "Vehicle_Buggy", "NetPlayer", "NetSpectator", "TeleportationManager", "FlareGunProjectile", "AutoDestroyItem_DeadBody_Poop", "AutoDestroyItem_DeadBody_Splash", "AutoDestroyItem_Splash (0)", "AutoDestroyItem_Splash (1)", "AutoDestroyItem_Splash (2)", "AutoDestroyItem_Splash (3)", "AutoDestroyItem_Splash (4)", "AutoDestroyItem_Splash (5)", "SpaceshipTeleporter", "MazeManager", "ThunderController", "SlenderMonster", "ItemSellingMachineController", "Landmine", "LeaderBoardMonsterKill", "GiantRockObject", "HordeMobController", "HordeMobLobbyHandler", "LongAisleController", "Duplicator", "HH_LockedDoor", "HingedDoorNetworked", "ScaffoldTrap", "Pillar_Arched_Broken_01", "RuinTower_FloatingPlatform", "RuinTower_FloatingSmall", "Shipwheel", "TeleportMachine", "FourLeafQuest_FourLeafSpawner", "EasterEgg_QuestSpawner", "RadarPartSpawner", "SimpleKeypadDoor", "GiantController_GraveyardBoss_backup", "MetaCameraControls", "GrenadeProjectile", "LaserMirror", "mom_pillow", "RiggedPlank", "SharkScareTriggerObject", "Uvula", "BaitShopButton_Spawner", "NetworkedLever_SecretLeft", "CoreTeleporter", "LaserSource", "LaserSink", "grababble_fish_paper_message", "AutoDestroyItem_OilSplatter", "AutoDestroyItem_Splash0", "AutoDestroyItem_Splash1", "AutoDestroyItem_Splash2", "AutoDestroyItem_Splash3", "AutoDestroyItem_Splash4", "AutoDestroyItem_Splash5", "BarrelBeansDynamic", "BarrelBeansStatic", "BarrelExplodingDynamic", "BarrelExplodingStatic", "BarrelOilDynamic", "BarrelOilStatic", "Basketball", "BigBanana", "BigHatchdoorNetObject", "BigWheelhandleSpawner", "BonfireController", "BrainPowerPlug", "ChoppableTreeManager", "ClawMachineNetObject", "DiggableGrave", "DummyPlayerTarget", "DummyTarget", "EscherToyBlockObject", "FortuneTellerNet", "FuelCanisterNetObject", "FuelCanisterSpawner", "GenericWorldItemSpawner", "GiantRockObject_Fire", "GreenscreenNET", "HatchdoorGrabHandle", "HatchdoorNetObject", "HellAltar", "KeypadDoorNetObject", "LakePineapple_Spawner", "LockedDoor_KeySpawner", "LockedShippingContainer_Quest", "LogQuestItemSpawner", "LootLantern", "Mausoleum_01", "MimicSpawner_CemeteryTile1", "MimicSpawner_CemeteryTile3", "MomToyBlockObject", "MomToyBlockObject_DisappearOnDrop", "MovieTheater", "Net", "NetGameTimeManager", "NetMobSpawnGroup", "RamEventNet", "remote_controller_receiver", "RobotDogRPG", "SkiRaceController", "Snail_Spawner", "Spawner_Key", "TubeMonster"

];
const mobIDs = [

];
const VFXTypes = {
    None: 255,
    MuzzleFlash_Shotgun: 0,
    MuzzleFlash_FlareGun: 1,
    CrateBreak: 2,
    MuzzleFlash_SmallGun: 3,
    MuzzleFlash_GoldRevolver: 4,
    MuzzleFlash_DragonPistol: 5,
    MuzzleFlash_ViperShotgun: 6,
    Explosion_FlareGun: 32,
    Explosion_Coins: 33,
    Explosion_Nuts: 34,
    Explosion_Keys: 35,
    Explosion_Balloon: 36,
    Explosion_TeleGrenadeSrc: 37,
    Player_Touch_Lava: 38,
    Portal_Teleport: 39,
    Explosion_Coins_Vertical: 40,
    Autumn_Leaves_Burst: 41,
    Explosion_Feathers: 42,
    Explosion_Popcorn: 43,
    Electricity_Small: 44,
    Impact_Flaregun: 64,
    Impact_Snowball: 65,
    Impact_GoldRevolver: 66,
    Impact_MeleeHit: 67,
    Impact_BigGroundHit: 68,
    Impact_MeleeHit_CriticalSmall: 69,
    Impact_MeleeHit_CriticalLarge: 70,
    Impact_MeleeHit_AoE: 71,
    Research_ZiplineAttachDetach: 96,
    Research_Purchase1RP: 97,
    Research_Purchase5RP: 98,
    Research_Purchase10RP: 99,
    Research_PurchaseRPBundle: 100,
    Rope_ZiplineAttachDetach: 110,
    MeatExplosion_1: 128,
    MeatExplosion_2: 129,
    MeatExplosion_Headshot: 130,
    ServerRoomSplash_Small: 160,
    ServerRoomSplash_Big: 161,
    RAMActivationSparks: 162,
    GreenBlink: 170,
    ConfettiBurst: 174,
    Ethereal_Void: 180,
    MomBoss_NailBreak: 181,
    MidAirJump_Fart: 182,
    FuelExplosion: 183
};
const version = "1.0.0";
const menuName = "gay femboy menu";
let menu = null;
let menuDirty = true;
let leftDevice = null;
let rightDevice = null;
let cached180Rot = null;
let activeModsList = [];
let reference = null;
let referenceCollider = null;
let buttonClickDelay = 0.0;
let LerpMenu = false;
let vfxNames = Object.keys(VFXTypes); // This pulls ["None", "MuzzleFlash_Shotgun", ...]
let vfxSelectorIndex = 0;
let menuscale = 0.9;
let righthand = false;
let deltaTime = 0.0;
let lastHeldID = "item_apple"; // Default fallback
let time = 0.0;
let stashDupeEnabled = false;
let stashDupe = false;
let itemIndex = 0;
let itemGunDelay = 0;
let mobIndex = 0;
let machineAvatar = null;
let prefabIndex = 0;
let mobGunDelay2 = 0;
let bgColor = [0.08, 0.08, 0.08, 0.75]; // dark bg
let textColor = [1.0, 0.333, 0.0, 1.0]; // #FF5500 orange text
let buttonColor = [0.12, 0.12, 0.12, 0.75]; // dark button
let buttonPressedColor = [0.7, 0.7, 0.7, 1.0];
let currentNotification = "";
let notifactionResetTime = 0;
let currentCategory = 0;
let currentPage = 0;
let hueVal = 0;
let satVal = 0;
let orbiters = [];
let orbitprefabs = [];
let tagGunDelay = 0;
let frameCount = 0;
let noclipFlyEnabled = false;
let flySpeeds = [10.0, 25.0, 60.0, 150.0]; // Slow, Med, Fast, Nuclear
let flySpeedIndex = 1; // Default to Medium
let flySpeedMult = 10.0;
let noclipEnabled = false;
let platformsEnabled = false;
let leftPlatform = null;
let rightPlatform = null;
let leftPlatformLatched = false;
let rightPlatformLatched = false;
let preUhhFlyUseGravity = true;
let preUhhFlyGravityValid = false;
let flySpeed = 20;
let controlledPrefab = null;
let prefabTargetPos = null;
let leftPrimary = false;
let leftSecondary = false;
let rightPrimary = false;
let rightSecondary = false;
let leftGrab = false;
let rightGrab = false;
let leftTrigger = false;
let rightTrigger = false;
let vfxIndex = 32; // Default explosion ID
let vfxGunDelay = 0;
let leftStick = false;
let rightStick = false;
let InfAmmo = false;
let isAdmin = false;
let ejectDupeAmount = 2;
let ejectDupeIndex = 0;
let noRecoil = false;
let infDamage = false;
const ejectDupeValues = [1, 2, 5, 10, 20, 30, 50, 100];
let scaleVal = 0;
let cachedItems = null;
let backpackDupe = false;
let lagGunDelay = 0;
let controlledMachine = null;
let machineTargetPos = null;
let mobGunDelay = 0;
let peeModDelay = 0;
let peeForceIndex = 2;
let peeCooldownIndex = 2;

let idGunDelay = 0;
let whitelist = [];
let netplrs = [];
let whitelistDisintegrateDelays = {};
let soundFiles = []; // List of .wav names
let currentSoundIdx = 0;
let photonRecorder = null;
let whitelistGunRe = false;
let whitelistOrbitData = new Map(); // Key: PlayerID, Value: { prefabs: [], orbData: [] }
let lastOrbitPrefab = "";
let sellingmachineSpawns = [];
let presentSpawns = [];
let heldMobObjects = [];
let heldPrefabObjects = [];
const QUIVER_ITEM_LIMIT = 15;
const GIVEAWAY_BAG_ITEM_LIMIT = 20;
const TELEPORT_TO_LAKE = [-213.170, 56.764, -15.242];
const TELEPORT_TO_MOON = [1021.538, 980.105, 1054.145];
const TELEPORT_TO_SEWERS = [88.541, -103.024, 140.867];
const TELEPORT_TO_ABOVELAKE = [-103.231, 4.467, -3.131];
const TELEPORT_TO_SPAWN = [-6.182, 4.601, 14.069];
const TELEPORT_TO_WATERTOWER = [49.446, 50.186, -33.340];
const ORE_ITEM_IDS = [
    "item_upsidedown_loot",
    "item_uranium_chunk_l",
    "item_uranium_chunk_m",
    "item_uranium_chunk_s",
    "item_ore_copper_l",
    "item_ore_copper_m",
    "item_ore_copper_s",
    "item_ore_gold_l",
    "item_ore_gold_m",
    "item_ore_gold_s",
    "item_ore_hell",
    "item_ore_silver_l",
    "item_ore_silver_m",
    "item_ore_silver_s"
];
const FLARE_DELAY_MODES = [
    { label: "Zero", delay: 0.0 },
    { label: "Half", delay: 0.075 },
    { label: "Normal", delay: 0.15 }
];
let flareDelayModeIndex = 2;
let orbitPrefabName = "";
let followedPrefabObject = null;
let followedPrefabTransform = null;
let soundboardSource = null; // Set this during your 'prepare' function
let soundboardRequest = null;
let soundboardPendingFile = "";
let followedPrefabName = "";
let zeroCooldown = false;
let followedMobObject = null;
let noclipCooldown = 0;
let noclipModMaster = false; // Is the mod turned on in the menu?
let isCurrentlyNoclipping = false; // Are we physically passing through walls right now?
let noclipHotkeyCooldown = 0.0;
let followedMobTransform = null;
let followedMobName = "";
let crossbowDupeLastItemID = null;
let crossbowDupeLastHue = 0;
let crossbowDupeLastSat = 0;
let crossbowDupeLastScale = 0;
let crossbowDupeNextReloadTime = 0;
const ITEM_SPAWN_DELAY_VALUES = [0.0, 0.05, 0.1, 0.2, 0.35, 0.5];
const MOB_SPAWN_DELAY_VALUES = [0.0, 0.1, 0.2, 0.3, 0.5, 0.75];
const PREFAB_SPAWN_DELAY_VALUES = [0.0, 0.05, 0.15, 0.3, 0.5];
const GUN_MOD_DELAY_VALUES = [0.05, 0.1, 0.2, 0.35, 0.5, 0.75];
const RAPID_FIRE_DELAY_VALUES = [0.0, 0.01, 0.025, 0.05, 0.075, 0.1];
const DELETE_BATCH_VALUES = [10, 20, 35, 50, 75, 100];
const MENU_SCALE_VALUES = [0.7, 0.8, 0.9, 1.0, 1.15, 1.3];
const PEE_FORCE_VALUES = [2.0, 4.0, 8.0, 12.0, 16.0, 25.0];
const PEE_COOLDOWN_VALUES = [0.01, 0.05, 0.1, 0.2, 0.5];
let itemSpawnDelayIndex = 3;
let mobSpawnDelayIndex = 3;
let prefabSpawnDelayIndex = 2;
let gunModDelayIndex = 2;
let rapidFireDelayIndex = 3;
let deleteBatchIndex = 2;
let menuScaleIndex = 2;
let lastRapidFireRightTime = 0.0;
let lastRapidFireLeftTime = 0.0;
let pendingPrefabDeleteQueue = [];
let pendingPrefabDeleteCount = 0;
let pendingPrefabDeleteRunner = null;

let devModeHookSet = false;
let GunPointer = null;
// --- SFX Data from your snippet ---
let sfxIndex = 7; // Default: BasicPistol
const sfxNameMap = {
    0: "none", 1: "Arena_Defeat", 2: "Arena_HitPlayer", 3: "Arena_KillPlayer", 4: "Arena_Victory",
    5: "Barrel_Beans_Explode", 6: "Barrel_Oil_Explode", 7: "BasicPistol", 8: "Big_Shark_Roar",
    9: "blackhole_close", 10: "blackhole_open", 11: "bloody", 12: "Bonfire_Ignite",
    13: "Bonfire_Ignite_loud", 37: "CoinEarn", 68: "Explosion_Dynamite",
    107: "HitSound_Boing", 162: "Item_heart_gun_shoot", 258: "Lightning_Normal",
};

// Create a list of the IDs so we can cycle through them easily
const sfxIDList = Object.keys(sfxNameMap).map(Number);
let sfxListPointer = 7; // Start at BasicPistol (which is at index 7 in the map keys)
let explosionTypes = [
    "Explosion_AntiGravity", "Explosion_Bomb", "Explosion_Bomber", "Explosion_Bomber_Flashbang",
    "Explosion_BroccoliGrenade", "Explosion_BroccoliShrinkGrenade", "Explosion_ClusterGrenade",
    "Explosion_Dynamite", "Explosion_Egg", "Explosion_EggCluster", "Explosion_EggSubCluster",
    "Explosion_Flashbang", "Explosion_FlyingSwarm", "Explosion_Grenade", "Explosion_Heart_Gun",
    "Explosion_ImpulseGrenade", "Explosion_Landmine", "Explosion_RPG", "Explosion_RPG_Spear",
    "Explosion_SellingMachine", "Explosion_StashGrenade", "Explosion_TeleGrenade", 
    "Explosion_Tripwire", "Explosion_Vehicle"
];
let explosionIdx = 0;
let _selfRPCBypass = false;
let GunLine = null;
let gunColor = [0.08, 0.08, 0.08, 0.75];
// HELPER: Use this to run your own mods so they don't get blocked by the shield
function selfRPC(fn) {
    _selfRPCBypass = true;
    try {
        return fn();
    } finally {
        _selfRPCBypass = false;
    }
}
let soundFileIndex = 0;
let previousSoundKey = false;
const loadedBundles = {};
const loadedObjects = {};
console.log("starting menu pluh");
return function __initAccopy() {
    function findClass(image, fullName) {
    const klass = image.class(fullName);
    if (!klass || klass.handle.isNull()) {
        console.log(`[WARNING] Missing class: ${fullName}`);
        return null;
    }
    return klass;
}
        // --- MASTER HELPERS ---

    function getHandInteractor(player, handIndex) {
        try {
            if (!player || player.handle.isNull()) return null;
            // Try different possible method/field names for the interactor
            const getter = tryMethod(player, "GetHandInteractor", 1);
            if (getter) return getter.invoke(handIndex);
            
            const fieldName = (handIndex === 0) ? "_leftHandInteractor" : "_rightHandInteractor";
            const val = player.field(fieldName).value;
            return (val && !val.handle.isNull()) ? val : null;
        } catch (e) { return null; }
    }

    function spawnMobAtPos(mobEntry, pos, rot) {
    try {
        const mobID = (typeof mobEntry === "string") ? mobEntry : (mobEntry?.id ?? mobEntry?.name ?? null);
        if (!mobID) {
            console.log("[SPAWNER] Missing mob ID");
            return;
        }
        try {
            const result = __spawnItem(Il2Cpp.string("mob_prefab/" + mobID), pos, rot, NULL);
            if (result && !result.isNull()) return result;
        } catch (_) { }
    } catch (e) {
        console.error("spawnMobAtPos Error: " + e);
    }
    return null;
}

    // This replaces the crashing FindObjectOfType
    function findActiveObject(klass) {
        try {
            const all = __scan(klass);
            return (all && all.length > 0) ? all.get(0) : null;
        } catch (e) { return null; }
    }
    // This tracks the last item you physically dropped from your hand
try {
    const AnchorClass = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.AttachedItemAnchor");
    const dropHook = AnchorClass.method("RPC_DropObject");
    
    dropHook.implementation = function(id, pos, rot, vel, ang, death, sfx) {
        let droppedGbo = null;
        try {
            // Check if the hand dropping the item is OURS
            if (this.method("get_IsMine").invoke()) {
                const gbo = getComponentInParent(this, GBOClass);
                if (gbo && !gbo.handle.isNull()) {
                    droppedGbo = gbo;
                    const gbi = __gen(gbo, "GetComponent", 1, GBIClass).invoke();
                    const idStr = gbi.method("get_itemID").invoke()?.content;
                    if (idStr) {
                        lastHeldID = idStr; // Save it to memory!
                        console.log("[TRACKER] Last held item updated: " + idStr);
                    }
                }
            }
        } catch (e) { }
        // call the original on this anchor with all 7 args (dropHook.invoke(this, ...) passed the anchor as objectID: drops never went through)
        const result = this.method("RPC_DropObject", 7).invoke(id, pos, rot, vel, ang, death, sfx);
        try {
            if (droppedGbo && !droppedGbo.isNull()) {
                const rb = getRigidbodySafe(droppedGbo);
                if (rb && !rb.isNull()) {
                    try { rb.method("set_isKinematic").invoke(false); } catch (_) { }
                    try { rb.method("WakeUp").invoke(); } catch (_) { }
                    try { rb.method("set_linearVelocity").invoke(vel); } catch (_) { }
                    try { rb.method("set_angularVelocity").invoke(ang); } catch (_) { }
                }
            }
        } catch (_) { }
        return result;
    };
} catch (e) { console.log("Tracker hook failed: " + e); }
    // ---- Assemblies ----
    const images = {
        "AnimalCompany": Il2Cpp.domain.assembly("AnimalCompany").image,
        "UnityEngine.CoreModule": Il2Cpp.domain.assembly("UnityEngine.CoreModule").image,
        "UnityEngine.PhysicsModule": Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image,
        "UnityEngine.UIModule": Il2Cpp.domain.assembly("UnityEngine.UIModule").image,
        "UnityEngine.UI": Il2Cpp.domain.assembly("UnityEngine.UI").image,
        "UnityEngine.TextRenderingModule": Il2Cpp.domain.assembly("UnityEngine.TextRenderingModule").image,
        "PhotonFusionNetworking": Il2Cpp.domain.assembly("Fusion.Runtime").image,
        "PhotonFusionNetworkingRealtime": Il2Cpp.domain.assembly("Fusion.Realtime").image,
        "Unity.TextMeshPro": Il2Cpp.domain.assembly("Unity.TextMeshPro").image,
        "UnityEngine.XRModule": Il2Cpp.domain.assembly("UnityEngine.XRModule").image,
        "UnityEngine.AudioModule": Il2Cpp.domain.assembly("UnityEngine.AudioModule").image,
        "Oculus.Platform": Il2Cpp.domain.assembly("Oculus.Platform").image,
        "Nakama": Il2Cpp.domain.assembly("Nakama").image,
    };
    const AssemblyCSharp = images["AnimalCompany"];
    const Nakama = images["Nakama"];
    const UnityEngineCore = images["UnityEngine.CoreModule"];
    const UnityEnginePhysics = images["UnityEngine.PhysicsModule"];
    const UnityEngineUI = images["UnityEngine.UI"];
    const UnityEngineUIModule = images["UnityEngine.UIModule"];
    const UnityEngineTextRendering = images["UnityEngine.TextRenderingModule"];
    const PhotonFusionNetworking = images["PhotonFusionNetworking"];
    const UnityTextMeshPro = images["Unity.TextMeshPro"];
    const UnityEngineXR = images["UnityEngine.XRModule"];
    const UnityEngineAudio = images["UnityEngine.AudioModule"];
    const OculusPlatformSettings = images["Oculus.Platform"].class("Oculus.Platform.PlatformSettings");
    // ---- Classes ----
    const GTPlayerClass = AssemblyCSharp.class("AnimalCompany.GorillaLocomotion");
    const NetworkedLootManagerClass = AssemblyCSharp.class("AnimalCompany.NetworkedLootManager");
    let lootManagerInstance = null;
    const NetPlayer = AssemblyCSharp.class("AnimalCompany.NetPlayer");
    const MobileState = AssemblyCSharp.tryClass("AnimalCompany.MobileState");
    //const DevMenuButton         = AssemblyCSharp.class("AnimalCompany.DevMenuButton");
    const PlayerController = AssemblyCSharp.class("AnimalCompany.PlayerController");
    const UserState = AssemblyCSharp.class("AnimalCompany.UserState");
    const ItemVendingMachineView = AssemblyCSharp.class("AnimalCompany.ItemVendingMachineView");
    const ElevatorManager = AssemblyCSharp.class("AnimalCompany.ElevatorManager");
    const ArenaGameManager = AssemblyCSharp.class("AnimalCompany.ArenaGameManager");
    const GrabbableObject = AssemblyCSharp.class("AnimalCompany.GrabbableObject");
    const ItemSellingMachineController = AssemblyCSharp.class("AnimalCompany.ItemSellingMachineController");
    const PrefabGen = AssemblyCSharp.class("AnimalCompany.PrefabGenerator");
    const GBIClass = AssemblyCSharp.class("AnimalCompany.GrabbableItem");
    const BackpackItemClass = AssemblyCSharp.class("AnimalCompany.BackpackItem");
    // Replace with your actual folder path
    let soundsPath = "";
    const QuiverClass = AssemblyCSharp.class("AnimalCompany.Quiver");
    let CrossbowClass = null;
    try {
        CrossbowClass = AssemblyCSharp.class("AnimalCompany.Weapons.Crossbow");
    }
    catch (_) { }
    let HeartGunClass = null;
    try {
        HeartGunClass = AssemblyCSharp.class("AnimalCompany.HeartGun");
    }
    catch (_) { }
    let GrenadeLauncherClass = null;
    try {
        GrenadeLauncherClass = AssemblyCSharp.class("AnimalCompany.GrenadeLauncher");
    }
    catch (_) { }
    let SalmonCannonClass = null;
    try {
        SalmonCannonClass = AssemblyCSharp.class("AnimalCompany.Weapons.SalmonCannon");
    }
    catch (_) { }
    let MobControllerBase = null;
    try {
        MobControllerBase = AssemblyCSharp.class("AnimalCompany.MobController");
    }
    catch (_) { }
    const PCClass = AssemblyCSharp.class("AnimalCompany.PlayerController");
    let PlayerWatchClass = null;
    try { PlayerWatchClass = AssemblyCSharp.class("AnimalCompany.PlayerWatch"); } catch (_) { }
    let HandInteractorClass = null;
    try { HandInteractorClass = AssemblyCSharp.class("AnimalCompany.HandInteractor"); } catch (_) { }
    let NetPlayerColliderClass = null;
    try { NetPlayerColliderClass = AssemblyCSharp.class("AnimalCompany.NetPlayerCollider"); } catch (_) { }
    let NetSpectatorClass = null;
    try { NetSpectatorClass = AssemblyCSharp.class("AnimalCompany.NetSpectator"); } catch (_) { }
    let NetRigTransformClass = null;
    try { NetRigTransformClass = AssemblyCSharp.class("AnimalCompany.NetRigTransform"); } catch (_) { }
    const GBOClass = AssemblyCSharp.class("AnimalCompany.GrabbableObject");
    const SFXManager = AssemblyCSharp.class("AnimalCompany.SFXManager");
    const NManager = AssemblyCSharp.class("AnimalCompany.NetworkManager");
    const GorillaReportButton = AssemblyCSharp.class("AnimalCompany.ComputerTerminalKey");
    const InputDevices = UnityEngineXR.class("UnityEngine.XR.InputDevices");
    const CommonUsages = UnityEngineXR.class("UnityEngine.XR.CommonUsages");
    const GameObject = UnityEngineCore.class("UnityEngine.GameObject");
    const Object = UnityEngineCore.class("UnityEngine.Object");
    const Vector3 = UnityEngineCore.class("UnityEngine.Vector3");
    const Quaternion = UnityEngineCore.class("UnityEngine.Quaternion");
    const Time = UnityEngineCore.class("UnityEngine.Time");
    const Resources = UnityEngineCore.class("UnityEngine.Resources");
    const Material = UnityEngineCore.class("UnityEngine.Material");
    const Renderer = UnityEngineCore.class("UnityEngine.Renderer");
    const Shader = UnityEngineCore.class("UnityEngine.Shader");
    const RectTransform = UnityEngineCore.class("UnityEngine.RectTransform");
    const LineRenderer = UnityEngineCore.class("UnityEngine.LineRenderer");
    const BoxCollider = UnityEnginePhysics.class("UnityEngine.BoxCollider");
    const Collider = UnityEnginePhysics.class("UnityEngine.Collider");
    const Rigidbody = UnityEnginePhysics.class("UnityEngine.Rigidbody");
    const Physics = UnityEnginePhysics.class("UnityEngine.Physics");
    const Component = UnityEngineCore.class("UnityEngine.Component");
    const ParticleManager = AssemblyCSharp.class("AnimalCompany.ParticleManager");
    const ParticleManagerClass = ParticleManager;
    // 1.104.5: NetworkVFXType gained entries (hardcoded ids shifted) and RPC_PlayVFX now takes (..., maxPlayTime, RpcInfo)
    try {
        const NetworkVFXType = AssemblyCSharp.class("AnimalCompany.NetworkVFXType"), live = {};
        NetworkVFXType.fields.forEach(f => { if (f.isStatic) live[f.name] = Il2Cpp.read(f.value.handle, NetworkVFXType.baseType); });
        // `Object` is UnityEngine.Object in this scope
        for (const k in VFXTypes) delete VFXTypes[k];
        vfxNames = [];
        for (const k in live) { VFXTypes[k] = live[k]; vfxNames.push(k); }
        vfxIndex = VFXTypes.Explosion_FlareGun;
    } catch (e) { console.log("[vfx] enum read failed, keeping old ids: " + e); }
    let vfxPlayTime = 5;
    try { vfxPlayTime = ParticleManager.field("DEFAULT_MAX_PLAY_TIME").value; } catch (_) { }
    function rpcPlayVFX(runner, type, pos, rot) {
        if (type === undefined) return; // name no longer in the enum
        ParticleManager.method("RPC_PlayVFX", 6).invoke(runner, type, pos, rot, vfxPlayTime, __rpcInfo());
    }
    // ---- world RPC helpers (1.104.5) ----
    const acCls = n => AssemblyCSharp.class("AnimalCompany." + n);
    function acAll(n) {
        return __scan(acCls(n));
    }
    // run fn on every live instance of AnimalCompany.<n>; notify when the map has none
    function acEach(n, fn, what) {
        const l = acAll(n);
        l.forEach(o => { try { fn(o); } catch (e) { console.log("[" + n + "] " + e); } });
        if (!l.length) sendNotification("no " + (what || n) + " in this map", false);
        return l.length;
    }
    const playerRefOf = np => np.method("get_Object").invoke().method("get_InputAuthority").invoke();
    const dmgSrc = () => acCls("DamageSourceInfo").alloc().unbox();
    function aimDir(scale) { const a = plugin.gun.aim(); return a ? ui.vec3(a.dir[0] * scale, a.dir[1] * scale, a.dir[2] * scale) : zeroVector; }
    // explosion ids = index into ExplosionManager's sheet
    let boomNames = [], boomIdx = 0;
    try {
        const res = acCls("ExplosionManager").method("get_instance").invoke().field("_explosionSheet").value.field("_resources").value;
        for (let i = 0; i < res.length; i++) { const e = res.get(i); boomNames.push(e && !e.isNull() ? String(e.method("get_name").invoke().content) : "#" + i); }
    } catch (e) { console.log("[boom] sheet read failed: " + e); }
    try {   // the ids move with every game version, so take the names from the game's own list
        const res = SFXManager.field("_instance").value.field("_sfxResources").value.field("_resources").value, names = [];
        for (let i = 0; i < res.length; i++) { const e = res.get(i); names.push(e && !e.isNull() ? String(e.method("get_name").invoke().content) : "#" + i); }
        if (names.length) {
            for (const k in sfxNameMap) delete sfxNameMap[k];
            names.forEach((n, i) => { sfxNameMap[i] = n; });
            sfxIDList.splice(0, sfxIDList.length, ...names.keys());
            sfxIndex = sfxListPointer = Math.max(0, names.indexOf("BasicPistol"));
        }
        console.log("[sfx] " + names.length + " sounds");
    } catch (e) { console.log("[sfx] sheet read failed: " + e); }
    let songNames = [], songIdx = 0;
    try {
        const list = acAll("JukeboxView")[0].field("_songs").value, arr = list.field("_songs").value;
        for (let i = 0; i < arr.length; i++) songNames.push(String(arr.get(i).field("title").value.content));
    } catch (e) {
        let max = 20; try { max = acCls("JukeboxSongList").field("MAX_SONGS").value; } catch (_) { }
        for (let i = 0; i < max; i++) songNames.push("Song " + i);
    }
    let worldGunDelay = 0;
    // shared gun body: fires fn(ray, hitPos, collider) on trigger, throttled
    function worldGun(fn, delay, kind) {
        if (!rightGrab) return;
        const ray = renderGun(kind).ray;
        if (!(rightTrigger && ray && !ray.isNull() && time > worldGunDelay)) return;
        worldGunDelay = time + (delay || 0.25);
        try { fn(ray, ray.method("get_point").invoke(), ray.method("get_collider").invoke()); } catch (e) { console.log("[gun] " + e); }
    }
    function playerGun(fn, delay) {
        worldGun((ray, pos, col) => { const np = getComponentInParent(col, NetPlayer); if (np && !np.isNull()) fn(np, pos); }, delay, "player");
    }
    // --- nice guns: [mod, seconds between shots, tooltip, what they get] ---
    const PRESENTS = ["long", "rectangle", "square"].flatMap(s => ["blue", "green", "red"].map(c => "item_xmas_present_" + s + "_" + c));
    const TREATS = ["item_hot_cocoa", "item_candy_cane", "item_heartchocolatebox", "item_pumpkin_pie", "item_snowglobe"];
    const over = np => { const h = __part(np, "head"); return ui.vec3(h[0], h[1] + 0.6, h[2]); };
    function dropOn(np, pool) {
        const ids = pool.filter(id => itemIDs.includes(id));
        if (ids.length) spawnItemPrefab(ids[randInt(0, ids.length - 1)], over(np), identityQuaternion);
        else sendNotification("none of those items exist in this version", false);
    }
    // a buff's id is its place in the game's list, which moves between versions. Strongest one, without a side effect if there is one
    function giveBuff(np, want) {
        const list = acCls("PlayerBuffController").field("_instance").value.field("_playerBuffResources").value.field("_resources").value;
        let id = -1, top = 0;
        for (let i = 0; i < list.length; i++) {
            const b = list.get(i);
            if (!__ok(b)) continue;
            const does = String(b.field("buff").value), heal = b.field("healAmount").value;
            const good = want === "Heal" ? heal : does === want ? 1 + Math.max(0, b.field("buffValue").value) : 0;
            const clean = String(b.field("sideEffect").value) === "None" && (want !== "Heal" || does === "None");
            if (good > 0 && good + (clean ? 1e6 : 0) > top) { top = good + (clean ? 1e6 : 0); id = i; }
        }
        if (id < 0) sendNotification("this game version has no " + want + " buff", false);
        else np.method("RPC_ApplyBuff").invoke(id);
    }
    let jolly = 0;
    const NICE_GUNS = [
        ["Present Gun", 0.4, "a christmas present lands on them", np => dropOn(np, PRESENTS)],
        ["Treat Gun", 0.4, "hot chocolate, candy canes, chocolates, pie or a snowglobe", np => dropOn(np, TREATS)],
        ["Santa Sack Gun", 6, "a santa sack with 10 presents and treats, takes about 4 seconds to pack", np =>
            spawnStuffedBag([...PRESENTS, ...TREATS], 10, undefined, "item_backpack_santasack", () => __alive(np) && over(np))],
        ["Christmas Lights Gun", 0.4, "they blink red and green while you hold it", np => np.method("RPC_SetColorHSV").invoke(0.6, jolly++ % 2 ? 0.33 : 0, 1.0, 1.0)],
        ["Confetti Gun", 0.4, "confetti and hearts over their head", np => rpcPlayVFX(getCurrentRunnerSafe(), VFXTypes[jolly++ % 2 ? "HeartBurst" : "ConfettiBurst"], over(np), identityQuaternion)],
        ["Heal Gun", 0.5, "heals them", np => giveBuff(np, "Heal")],
        ["Speed Boost Gun", 1, "makes them faster for a bit", np => giveBuff(np, "SpeedBoost")],
        ["Heart Eyes Gun", 1, "gives them heart eyes", np => giveBuff(np, "HeartEyes")],
    ];
    // --- monster form: what the game's own dev menu button does. Dying, leaving the room and holding the game's turn back buttons undo it, so it's checked twice a second ---
    let formNext = 0;
    function beMonster() {
        const now = Date.now();
        if (now < formNext) return;
        formNext = now + 500;
        const me = NetPlayer.method("get_localPlayer").invoke();
        if (!__alive(me) || me.field("Ptr").value.isNull() || me.method("get_isDieSafe").invoke()) return;
        const want = p.monsterPick.replace(/ /g, ""), state = acCls("App").method("get_state").invoke().method("get_player").invoke();
        if (String(stateVal(state, "monsterForm")) === want) return;
        formNext = now + 2000;                                       // the change is queued, don't send it twice
        const forms = PCClass.method("get_instance").invoke().field("_monsterFormSheet").value.field("_resources").value;
        for (let i = 0; i < forms.length; i++) {
            const data = forms.get(i);
            if (!data || data.isNull() || String(data.field("form").value) !== want) continue;
            const act = acCls("SetPlayerMonsterFormAction").alloc();
            act.method(".ctor", 1).invoke(data);
            runAction(act);
            return;
        }
        formNext = now + 30000;
        sendNotification("this game version has no " + p.monsterPick + " form", false);
    }
    // --- speed, jump and air jumps: numbers on the game's movement script. The game sets them again when you die or a buff ends, so they're written 4 times a second ---
    const moveNext = {};
    let moveBase = null;
    function moveMod(kind, on) {
        const now = Date.now();
        if (on && now < (moveNext[kind] || 0)) return;
        moveNext[kind] = now + 250;
        const l = GTPlayerClass.field("<Instance>k__BackingField").value;
        if (!__alive(l)) return;
        if (kind === "speed") {
            if (!moveBase || !moveBase.at.equals(l.handle)) moveBase = { at: l.handle, max: l.field("maxJumpSpeed").value, mult: l.field("jumpMultiplier").value };
            const k = on ? p.speedBoost : 1;
            l.field("maxJumpSpeed").value = moveBase.max * k;        // how fast a push can send you
            l.field("jumpMultiplier").value = moveBase.mult * (1 + (k - 1) / 4);   // how much of your hand speed you get. Less than the limit, or walking slowly would throw you around
            l.method("set_maxMoveSpeedMultiplier").invoke(k);
        } else if (kind === "jump") l.method("SetJumpVelocityMultiplier").invoke(on ? p.jumpPower : 1);
        else if (on) l.method("set_maxMidAirJumps").invoke(999);     // the number the game uses for ghosts
        else PCClass.method("get_instance").invoke().method("RefreshMidAirJumps").invoke();
    }
    function setCosmeticsOwned(on) {
        // the game only lets its own actions change this state, so queue one (writing the value directly threw)
        const act = acCls("SetDevOwnAllAvatarItemsOverrideAction").alloc();
        act.method(".ctor", 1).invoke(on);
        acCls("App").method("ScheduleAction", 1).invoke(Il2Cpp.array(acCls("BaseAction"), [act]));
    }
    const Canvas = UnityEngineUIModule.class("UnityEngine.Canvas");
    const CanvasScaler = UnityEngineUI.class("UnityEngine.UI.CanvasScaler");
    const GraphicRaycaster = UnityEngineUI.class("UnityEngine.UI.GraphicRaycaster");
    const Text = UnityEngineUI.class("UnityEngine.UI.Text");
    const Font = UnityEngineTextRendering.class("UnityEngine.Font");
    //const NakamaSession = Nakama ? Nakama.class("Nakama.Session") : null;
    // ---- Core instances ----
    let GTPlayer = GTPlayerClass.field("<Instance>k__BackingField").value;
    const UberShader = Shader.method("Find").invoke(Il2Cpp.string("Universal Render Pipeline/Unlit"));
    const TextShader = Shader.method("Find").invoke(Il2Cpp.string("UI/Default"));
    const zeroVector = Vector3.field("zeroVector").value;
    const oneVector = Vector3.field("oneVector").value;
    const identityQuaternion = Quaternion.field("identityQuaternion").value;
    let leftHandTransform = GTPlayer.field("leftHandTransform").value;
    let rightHandTransform = GTPlayer.field("rightHandTransform").value;
    let headCollider = GTPlayer.field("headCollider").value;
    let bodyCollider = GTPlayer.field("bodyCollider").value;
    let arial = null; try { arial = Resources.method("GetBuiltinResource", 2).invoke(Font.type.object, Il2Cpp.string("Arial.ttf")); } catch (_) { }
    // ---- Helpers ----
    function Destroy(object) { Object.method("Destroy", 1).invoke(object); }
    function getComponent(obj, type) { return __gen(obj, "GetComponent", 1, type).invoke(); }
    function getComponentInParent(obj, type) { return __gen(obj, "GetComponentInParent", 0, type).invoke(); }
    function addComponent(obj, type) { return obj.method("AddComponent", 1).inflate(type).invoke(); }
    function getTransform(obj) { return obj.method("get_transform").invoke(); }
    function playerIsLocal(player) { return player.method("get_IsMine").invoke(); }
    function getNetworkObjectSafe(target) {
        if (!target || target.isNull()) return null;
        try {
            if (target.class && target.class.name === "NetworkObject") return target;
        } catch (_) { }
        const getters = [
            () => target.method("get_Object").invoke(),
            () => target.method("get_NetworkObject").invoke(),
            () => target.method("get_networkObject").invoke(),
            () => __gen(target, "GetComponent", 1, Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject")).invoke()
        ];
        for (const getter of getters) {
            try {
                const obj = getter();
                if (obj && !obj.isNull()) return obj;
            } catch (_) { }
        }
        try {
            const go = target.method("get_gameObject").invoke();
            if (go && !go.isNull()) {
                const obj = __gen(go, "GetComponent", 1, Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject")).invoke();
                if (obj && !obj.isNull()) return obj;
            }
        } catch (_) { }
        return null;
    }
    let nameNext = 0;
    function keepName(name) {                                        // runs every frame, looks once a second
        if (Date.now() < nameNext) return;
        nameNext = Date.now() + 1000;
        const me = NetPlayer.method("get_localPlayer").invoke();
        if (!__alive(me) || me.field("Ptr").value.isNull()) return;  // not in a room yet
        const now = strVal(me.method("get_displayName").invoke());
        if (now === name) return;
        if (now && !NAME_MODS.some(m => m[1] === now)) nameReal = now;   // the one to go back to
        me.method("set_displayName").invoke(Il2Cpp.string(name));
    }
    const NAME_MODS = [["set name to hi", "hi"], ["set name to oxygen", "oxygen real"], ["Santa Name", "Santa Claus"]];
    let nameReal = "";
    const nameMod = mod => buttons.flat().find(b => b.buttonText === mod);
    function nameOnly(mod) {                                         // two at once would fight over it
        NAME_MODS.forEach(m => { nameMod(m[0]).enabled = m[0] === mod; });
        nameNext = 0; updateActiveModsList();
    }
    function nameBack() {
        const me = NetPlayer.method("get_localPlayer").invoke();
        if (nameReal && __alive(me) && !me.field("Ptr").value.isNull()) me.method("set_displayName").invoke(Il2Cpp.string(nameReal));
    }
    // The watch sends your voice while its gate is on, and the gate turns off once its release time has passed.
    // A release time that never comes keeps it on without the watch at your mouth. Holding it there and letting go makes the game set a new one, so it's written again and again.
    let talkNext = 0, talkRpc = 0;
    function watchTalk(on) {
        const now = Date.now();
        if (on && now < talkNext) return;
        talkNext = now + 100;
        const me = NetPlayer.method("get_localPlayer").invoke();
        if (!__alive(me) || me.field("Ptr").value.isNull()) return;  // not in a room yet
        const watch = me.method("get_watch").invoke();
        if (!__alive(watch)) return;
        const gate = watch.field("_transmitGate").value;
        if (!gate || gate.isNull()) return;
        if (!on) { gate.field("_releaseAt").value = 0; return; }     // the game itself tells the others on the next frame
        if (me.method("get_isDieSafe").invoke() || !watch.field("_viewRoot").value.method("get_activeSelf").invoke()) return;   // dead or watch hidden: the game keeps it off
        gate.field("_releaseAt").value = 1e300;
        if (gate.method("get_requestedTransmitting").invoke() || now < talkRpc) return;
        talkRpc = now + 1000;
        gate.method("set_requestedTransmitting").invoke(true);
        gate.field("_releaseAt").value = 1e300;                      // the setter may reset it
        watch.method("RPC_SetTransmittingPlayer").invoke(me.method("get_objectID").invoke());
    }
    function getLocalNetPlayer() {
        try {
            const player = NetPlayer.method("get_localPlayer").invoke();
            return (player && !player.isNull()) ? player : null;
        } catch (_) {
            return null;
        }
    }
    const NetworkRunner = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkRunner");
    const NULL = Il2Cpp.reference(Il2Cpp.domain.assembly("mscorlib").image.class("System.Object").alloc());
    let cachedSpawnPrefab = null;
        // --- CORE MOD HELPERS (PASTE AT TOP OF IL2CPP.PERFORM) ---

    let shieldOn = false, shieldHooked = false, arenaKeep = false, arenaHooked = false;
    let invincibleOn = false, killsHooked = false;
    function blockInstantKills() {                                   // the kill card, mall crusher and pizza press never check the invincible switch
        if (killsHooked) return;
        killsHooked = true;
        try {
            PlayerController.method("PlayerDie", 4).implementation = function (sound, name, fromKillTrigger, force) {
                if (invincibleOn && !fromKillTrigger) return;        // kill triggers still work: they get you out of the void
                return this.method("PlayerDie", 4).invoke(sound, name, fromKillTrigger, force);
            };
            // these two call themselves kill triggers, so stop them before that
            acCls("MallExtractorController").method("CrushLocalPlayerIfInside").implementation = function () {
                if (!invincibleOn) this.method("CrushLocalPlayerIfInside").invoke();
            };
            acCls("PizzaPress").method("IsLocalPlayerUnderHead").implementation = function () {
                return !invincibleOn && this.method("IsLocalPlayerUnderHead").invoke();
            };
        } catch (e) { console.log("[invincible] " + e); }
    }
    function blockrpc() {
        if (shieldHooked) return;
        shieldHooked = true;
        try {
            const NetPlayerCls = AssemblyCSharp.class("AnimalCompany.NetPlayer");
            // List of RPCs to block on ourselves
            const hostile = ["RPC_AddForce", "RPC_Teleport", "RPC_PlayerStun", "RPC_TagAsStinky", "RPC_PlayerHit"];
            hostile.forEach(rpc => {
                const m = NetPlayerCls.method(rpc);
                if (m) {
                    m.implementation = function (...args) {
                        if (shieldOn && !_selfRPCBypass && this.method("get_IsMine").invoke()) return;
                        return this.method(rpc).invoke(...args);
                    };
                }
            });
            console.log("[SHIELD] blockrpc installed");
        } catch (e) { console.error("blockrpc error: " + e); }
    }

    // Crucial for the launchers we just made!
    function tryMethod(target, name, parameterCount) {
        try {
            if (!target || target.handle.isNull()) return null;
            return parameterCount == null ? target.method(name) : target.method(name, parameterCount);
        } catch (_) { return null; }
    }
    function randInt(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }
    function dumpNamedList(title, values) {
        console.log("\n========== " + title + " ==========");
        for (let i = 0; i < values.length; i++) {
            console.log("[" + i + "] " + values[i]);
        }
        console.log("========== TOTAL: " + values.length + " ==========\n");
    }
    function dumpClassMembers(title, klass) {
        if (!klass || klass.handle.isNull()) {
            console.log("[DUMP] Missing class for " + title);
            return;
        }
        console.log("\n========== " + title + " ==========");
        console.log("[CLASS] " + klass.fullName);
        console.log("-- Fields --");
        klass.fields.forEach(f => {
            try { console.log("  - " + f.name + " : " + f.type.name); } catch (_) { }
        });
        console.log("-- Methods --");
        klass.methods.forEach(m => {
            try {
                const params = m.parameters.map(p => p.type.name + " " + p.name).join(", ");
                console.log("  - " + m.name + "(" + params + ")");
            } catch (_) { }
        });
        console.log("========== END " + title + " ==========\n");
    }
    function ensureSoundsPath() {
        try {
            if (soundsPath) return soundsPath;
            const Application = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Application");
            const pData = Application.method("get_persistentDataPath").invoke();
            if (pData && !pData.handle.isNull()) soundsPath = pData.toString() + "/Sounds/";
        } catch (_) { }
        return soundsPath;
    }
    function refreshSoundList() {
        try {
            const resolvedPath = ensureSoundsPath();
            if (!resolvedPath) {
                sendNotification("Could not resolve Sounds folder.", false, 2);
                return;
            }
            const DirectoryClass = Il2Cpp.domain.assembly("mscorlib").image.class("System.IO.Directory");
            const pathStr = Il2Cpp.string(resolvedPath);
            if (!DirectoryClass.method("Exists").invoke(pathStr)) {
                DirectoryClass.method("CreateDirectory").invoke(pathStr);
            }
            const rawFiles = DirectoryClass.method("GetFiles", 1).invoke(pathStr);
            const nextFiles = [];
            if (rawFiles && !rawFiles.handle.isNull()) {
                for (let i = 0; i < rawFiles.length; i++) {
                    const fullPath = rawFiles.get(i).toString();
                    const lower = fullPath.toLowerCase();
                    if (!lower.endsWith(".wav") && !lower.endsWith(".ogg") && !lower.endsWith(".mp3")) continue;
                    const slashIdx = Math.max(fullPath.lastIndexOf('/'), fullPath.lastIndexOf('\\'));
                    nextFiles.push(fullPath.substring(slashIdx + 1));
                }
            }
            nextFiles.sort((a, b) => a.localeCompare(b));
            soundFiles = nextFiles;
            if (soundFiles.length === 0) {
                currentSoundIdx = 0;
                sendNotification("No sounds found in " + resolvedPath, false, 2.5);
            } else {
                currentSoundIdx %= soundFiles.length;
                sendNotification(`Loaded ${soundFiles.length} sounds.`, false, 2);
            }
            reloadMenu();
        } catch (e) {
            console.log("[SOUNDBOARD] Folder Error: " + e);
        }
    }

    function prepareSoundboard() {
        try {
            if (soundboardSource && !soundboardSource.isNull()) return true;
        } catch (_) { }
        try {
            try {
                const RecorderClass = Il2Cpp.domain.assembly("PhotonVoice").image.class("Photon.Voice.Unity.Recorder");
                const allRecorders = Resources.method("FindObjectsOfTypeAll", 1).inflate(RecorderClass).invoke();
                if (allRecorders && allRecorders.length > 0) photonRecorder = allRecorders.get(0);
            } catch (_) { }
            const player = GTPlayer;
            if (!player || player.isNull()) return false;
            const go = player.method("get_gameObject").invoke();
            let source = null;
            try { source = getComponent(go, UnityEngineAudio.class("UnityEngine.AudioSource")); } catch (_) { }
            if (!source || source.isNull()) {
                source = addComponent(go, UnityEngineAudio.class("UnityEngine.AudioSource"));
            }
            if (!source || source.isNull()) return false;
            soundboardSource = source;
            try { soundboardSource.method("set_playOnAwake").invoke(false); } catch (_) { }
            try { soundboardSource.method("set_loop").invoke(false); } catch (_) { }
            try { soundboardSource.method("set_spatialBlend").invoke(0.0); } catch (_) { }
            try { soundboardSource.method("set_volume").invoke(1.0); } catch (_) { }
            return true;
        } catch (e) {
            console.log("[SOUNDBOARD] Prepare Error: " + e);
            return false;
        }
    }
    function stopSoundboardPlayback(clearClip = true) {
        try {
            if (soundboardRequest && !soundboardRequest.isNull()) {
                try { soundboardRequest.method("Abort").invoke(); } catch (_) { }
                try { soundboardRequest.method("Dispose").invoke(); } catch (_) { }
            }
        } catch (_) { }
        soundboardRequest = null;
        soundboardPendingFile = "";
        try {
            if (soundboardSource && !soundboardSource.isNull()) {
                try { soundboardSource.method("Stop").invoke(); } catch (_) { }
                if (clearClip) {
                    try { soundboardSource.method("set_clip").invoke(NULL); } catch (_) { }
                }
            }
        } catch (_) { }
    }
    function getAudioTypeFromName(fileName) {
        const lower = (fileName || "").toLowerCase();
        if (lower.endsWith(".mp3")) return 13;
        if (lower.endsWith(".ogg")) return 14;
        return 20;
    }
    function playCustomWav(fileName) {
        try {
            const resolvedPath = ensureSoundsPath();
            if (!resolvedPath || !fileName) return false;
            if (!prepareSoundboard()) {
                sendNotification("Soundboard AudioSource failed.", false, 2);
                return false;
            }
            stopSoundboardPlayback(false);
            const url = "file://" + resolvedPath + fileName;
            const MultimediaModule = Il2Cpp.domain.assembly("UnityEngine.UnityWebRequestAudioModule").image;
            const UWRMultimedia = MultimediaModule.class("UnityEngine.Networking.UnityWebRequestMultimedia");
            const request = UWRMultimedia.method("GetAudioClip", 2).invoke(Il2Cpp.string(url), getAudioTypeFromName(fileName));
            request.method("SendWebRequest").invoke();
            soundboardRequest = request;
            soundboardPendingFile = fileName;
            sendNotification("Loading sound: " + fileName, false, 2);
            return true;
        } catch (e) {
            console.error("playCustomWav Error: " + e);
            return false;
        }
    }
    function updateSoundboardPlayback() {
        try {
            if (!soundboardRequest || soundboardRequest.isNull()) return;
            if (!soundboardRequest.method("get_isDone").invoke()) return;
            const request = soundboardRequest;
            const pendingName = soundboardPendingFile;
            soundboardRequest = null;
            soundboardPendingFile = "";
            let clip = null;
            try {
                const handler = request.method("get_downloadHandler").invoke();
                if (handler && !handler.isNull()) {
                    try {
                        const DownloadHandlerAudioClip = Il2Cpp.domain
                            .assembly("UnityEngine.UnityWebRequestAudioModule")
                            .image
                            .class("UnityEngine.Networking.DownloadHandlerAudioClip");
                        clip = DownloadHandlerAudioClip.method("GetContent", 1).invoke(request);
                    } catch (_) { }
                    if (!clip || clip.isNull()) {
                        try { clip = handler.method("get_audioClip").invoke(); } catch (_) { }
                    }
                }
                if (clip && !clip.isNull() && soundboardSource && !soundboardSource.isNull()) {
                    soundboardSource.method("set_clip").invoke(clip);
                    soundboardSource.method("Play").invoke();
                    sendNotification("Playing: " + pendingName, false, 2);
                } else {
                    sendNotification("Failed to load sound: " + pendingName, false, 2);
                }
            } finally {
                try { request.method("Dispose").invoke(); } catch (_) { }
            }
        } catch (e) {
            console.error("[SOUNDBOARD] Update Error: " + e);
            stopSoundboardPlayback(false);
        }
    }
    const blockedContainerItemIDs = {
        "item_crate": true,
    };
    function getQuiverFillPool() {
        return itemIDs.filter(id => !blockedContainerItemIDs[id]);
    }
    function getCurrentFlareDelay() {
        return FLARE_DELAY_MODES[flareDelayModeIndex].delay;
    }
    function cycleFlareDelayMode() {
        flareDelayModeIndex = (flareDelayModeIndex + 1) % FLARE_DELAY_MODES.length;
        const mode = FLARE_DELAY_MODES[flareDelayModeIndex];
        sendNotification("Flare delay: " + mode.label + " (" + mode.delay + "s)", false, 2);
    }
    function getDelayValue(values, index) {
        return values[((index % values.length) + values.length) % values.length];
    }
    function cycleNumericSetting(values, currentIndex, label, suffix = "s") {
        const nextIndex = (currentIndex + 1) % values.length;
        sendNotification(`${label}: ${values[nextIndex]}${suffix}`, false, 2);
        reloadMenu();
        return nextIndex;
    }
    function getItemSpawnDelay() { return getDelayValue(ITEM_SPAWN_DELAY_VALUES, itemSpawnDelayIndex); }
    function getMobSpawnDelay() { return getDelayValue(MOB_SPAWN_DELAY_VALUES, mobSpawnDelayIndex); }
    function getPrefabSpawnDelay() { return getDelayValue(PREFAB_SPAWN_DELAY_VALUES, prefabSpawnDelayIndex); }
    function getGunModDelay() { return getDelayValue(GUN_MOD_DELAY_VALUES, gunModDelayIndex); }
    function getRapidFireDelay() { return getDelayValue(RAPID_FIRE_DELAY_VALUES, rapidFireDelayIndex); }
    function getDeleteBatchSize() { return getDelayValue(DELETE_BATCH_VALUES, deleteBatchIndex); }
    function getPeeForce() { return getDelayValue(PEE_FORCE_VALUES, peeForceIndex); }
    function getPeeCooldown() { return getDelayValue(PEE_COOLDOWN_VALUES, peeCooldownIndex); }
    function getHeldItemModifierSnapshot(grabbable) {
        if (!grabbable || grabbable.isNull()) return null;
        let itemName = "Unknown";
        let itemID = "unknown";
        let hue = "n/a";
        let saturation = "n/a";
        let scale = "n/a";
        try { itemName = getGameObjectSafe(grabbable)?.method("get_name").invoke().toString() || itemName; } catch (_) { }
        try { itemID = getItemIDFromGrabbable(grabbable) || itemID; } catch (_) { }
        try { hue = grabbable.method("get_colorHue").invoke(); } catch (_) { }
        try { saturation = grabbable.method("get_colorSaturation").invoke(); } catch (_) { }
        try { scale = grabbable.method("get_scaleModifier").invoke(); } catch (_) { }
        return { itemName, itemID, hue, saturation, scale };
    }
    function logHeldItemModifiers() {
        const grabbable = getHeldGrabbableFromHand(1) || getHeldGrabbableFromHand(0);
        if (!grabbable || grabbable.isNull()) {
            sendNotification("Hold an item first.", false, 2);
            return;
        }
        const data = getHeldItemModifierSnapshot(grabbable);
        if (!data) {
            sendNotification("Failed to read item modifiers.", false, 2);
            return;
        }
        console.log("========== HELD ITEM MODIFIERS ==========");
        console.log("Name: " + data.itemName);
        console.log("ID: " + data.itemID);
        console.log("Hue: " + data.hue);
        console.log("Saturation: " + data.saturation);
        console.log("Scale: " + data.scale);
        console.log("========================================");
        sendNotification(`Logged modifiers for ${data.itemID}`, false, 2);
    }
    function queueDeleteAllPrefabs() {
        try {
            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
            if (!runner || runner.isNull()) {
                sendNotification("Join a lobby first!", false);
                return false;
            }
            const NOClass = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject");
            const allNetObjs = __scan(NOClass);
            if (!allNetObjs || allNetObjs.length === 0) {
                sendNotification("No prefabs found to delete.", false);
                return false;
            }
            pendingPrefabDeleteQueue.length = 0;
            pendingPrefabDeleteRunner = runner;
            pendingPrefabDeleteCount = 0;
            for (let i = 0; i < allNetObjs.length; i++) {
                const netObj = allNetObjs.get(i);
                if (!netObj || netObj.handle.isNull()) continue;
                try {
                    if (isPlayerRelatedObject(netObj)) continue;
                    pendingPrefabDeleteQueue.push(netObj);
                } catch (_) { }
            }
            sendNotification(`Queued ${pendingPrefabDeleteQueue.length} prefabs for staged deletion.`, false, 2.5);
            return true;
        } catch (e) {
            console.error("Queue Delete Prefabs Error: " + e);
            sendNotification("Delete queue failed: " + e, false, 2.5);
            return false;
        }
    }
    function processPendingPrefabDeletes() {
        if (!pendingPrefabDeleteQueue.length || !pendingPrefabDeleteRunner || pendingPrefabDeleteRunner.isNull()) return;
        const batchSize = getDeleteBatchSize();
        let processed = 0;
        while (pendingPrefabDeleteQueue.length > 0 && processed < batchSize) {
            const netObj = pendingPrefabDeleteQueue.shift();
            if (!netObj || netObj.isNull()) continue;
            try {
                requestStateAuthoritySafe(netObj);
                pendingPrefabDeleteRunner.method("Despawn").invoke(netObj);
                pendingPrefabDeleteCount++;
            } catch (_) { }
            processed++;
        }
        if (pendingPrefabDeleteQueue.length === 0) {
            sendNotification(`ERASE COMPLETE: Deleted ${pendingPrefabDeleteCount} objects!`, false, 2.5);
            console.log(`[NUCLEAR] Wiped ${pendingPrefabDeleteCount} Networked Prefabs from the world.`);
            pendingPrefabDeleteRunner = null;
            pendingPrefabDeleteCount = 0;
        }
    }
    function queueDeleteAllPrefabs(strictNetPlayerOnly = false) {
        if (pendingPrefabDeleteRunner != null) return;
        try {
            const runner = getCurrentRunnerSafe();
            if (!runner || runner.isNull()) return;
            const NOClass = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject");
            const allNetObjs = __scan(NOClass);
            if (!allNetObjs || allNetObjs.length === 0) return;
            for (let i = 0; i < allNetObjs.length; i++) {
                const netObj = allNetObjs.get(i);
                if (!netObj || netObj.isNull()) continue;
                try {
                    if (strictNetPlayerOnly) {
                        const goName = getGameObjectSafe(netObj).method("get_name").invoke().toString().toLowerCase();
                        if (goName.includes("netplayer")) continue;
                    } else {
                        if (isPlayerRelatedObject(netObj)) continue;
                    }
                    pendingPrefabDeleteQueue.push(netObj);
                } catch (_) { }
            }
            if (pendingPrefabDeleteQueue.length > 0) {
                pendingPrefabDeleteRunner = runner;
                pendingPrefabDeleteCount = 0;
                sendNotification(`NUCLEAR DELETION: Queued ${pendingPrefabDeleteQueue.length} prefabs...`, false, 3);
            } else {
                sendNotification(`NUCLEAR DELETION: No valid prefabs to despawn.`, false, 2);
            }
        } catch (e) { console.error("queueDeleteAllPrefabs: " + e); }
    }
    function deleteSpecificNetworkObjects(targetNames = [], includesMob = false) {
        try {
            const runner = getCurrentRunnerSafe();
            if (!runner || runner.isNull()) return;
            const NOClass = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject");
            const allNetObjs = __scan(NOClass);
            if (!allNetObjs || allNetObjs.length === 0) return;
            let count = 0;
            const nameSet = new Set(targetNames.map(n => n.toLowerCase()));
            for (let i = 0; i < allNetObjs.length; i++) {
                const netObj = allNetObjs.get(i);
                if (!netObj || netObj.isNull() || isPlayerRelatedObject(netObj)) continue;
                try {
                    const goName = getGameObjectSafe(netObj).method("get_name").invoke().toString().toLowerCase();
                    let shouldDelete = false;
                    if (includesMob) {
                        for (let mobName of mobIDs) {
                            if (goName.includes(mobName.toLowerCase())) { shouldDelete = true; break; }
                        }
                    }
                    if (!shouldDelete) {
                        for (let name of nameSet) {
                            if (goName.includes(name.toLowerCase())) { shouldDelete = true; break; }
                        }
                    }
                    if (shouldDelete) {
                        requestStateAuthoritySafe(netObj);
                        runner.method("Despawn").invoke(netObj);
                        count++;
                    }
                } catch (_) { }
            }
            if (count > 0) sendNotification(`Deleted ${count} targeted objects.`, false, 2);
        } catch (e) { console.error("Delete targeted error: " + e); }
    }

    function spawnItemPrefab(itemID, pos, rot) {
        try {
            return __spawnItem(Il2Cpp.string("item_prefab/" + itemID), pos, rot, NULL);
        } catch (e) {
            console.error("spawnItemPrefab error: " + e);
            return null;
        }
    }
    function getContainerComponent(go) {
        if (!go || go.isNull()) return null;
        const tryTypes = [QuiverClass, BackpackItemClass, CrossbowClass, HeartGunClass, GrenadeLauncherClass, SalmonCannonClass];
        for (const type of tryTypes) {
            if (!type) continue;
            try {
                const direct = __gen(go, "GetComponent", 1, type).invoke();
                if (direct && !direct.isNull()) return direct;
            } catch (_) { }
            try {
                const child = __gen(go, "GetComponentInChildren", 1, type).invoke();
                if (child && !child.isNull()) return child;
            } catch (_) { }
        }
        return null;
    }
    function setContainerCapacity(container, capacity) {
        if (!container || container.isNull()) return;
        try { container.field("_capacity").value = capacity; } catch (_) { }
        try { container.field("capacity").value = capacity; } catch (_) { }
        try { container.method("set_capacity").invoke(capacity); } catch (_) { }
    }
    function setContainerOpen(container, isOpen) {
        if (!container || container.isNull()) return;
        try {
            const getter = tryMethod(container, "get_isOpen", 0);
            if (getter) {
                const currentlyOpen = getter.invoke();
                if (!!currentlyOpen === !!isOpen) return;
            }
        } catch (_) { }
        try {
            const setter = tryMethod(container, "set_isOpen", 1) || tryMethod(container, "set_open", 1);
            if (setter) {
                setter.invoke(!!isOpen);
                return;
            }
        } catch (_) { }
        try {
            const fn = isOpen ? tryMethod(container, "Open", 0) : tryMethod(container, "Close", 0);
            if (fn) {
                fn.invoke();
                return;
            }
        } catch (_) { }
        try {
            const toggle = tryMethod(container, "RPC_ToggleOnOff", 0);
            if (toggle) toggle.invoke();
        } catch (_) { }
    }
    function tryAddItemToContainer(container, itemObj) {
        if (!container || container.isNull() || !itemObj || itemObj.isNull()) return false;
        requestStateAuthoritySafe(container);
        requestStateAuthoritySafe(itemObj);
        const itemGbi = (() => {
            try { return __gen(itemObj, "GetComponent", 1, GBIClass).invoke(); } catch (_) { return null; }
        })();
        const actions = [
            () => itemGbi && !itemGbi.isNull() && itemGbi.method("AddToBag").invoke(container),
            () => itemGbi && !itemGbi.isNull() && itemGbi.method("AddToBagInternal").invoke(container),
            () => itemGbi && !itemGbi.isNull() && itemGbi.method("AddToQuiver").invoke(container),
            () => itemGbi && !itemGbi.isNull() && container.method("TryAddItem").invoke(itemGbi),   // 1.104.5 BackpackItem.TryAddItem(GrabbableItem)
            () => container.method("TryAddItem").invoke(itemObj)
        ];
        for (const action of actions) {
            try {
                const result = action();
                if (result !== false) return true;
            } catch (_) { }
        }
        return false;
    }
    function getCurrentRunnerSafe() {
        const getters = [
            () => SFXManager.method("get__currentRunner").invoke(),   // static
            () => PrefabGen.field("_instance").value.method("get_runner").invoke(),
            () => findActiveObject(NetworkRunner)
        ];
        for (const getter of getters) {
            try {
                const runner = getter();
                if (runner && !runner.isNull()) return runner;
            } catch (_) { }
        }
        return null;
    }
    function requestStateAuthoritySafe(target) {
        if (!target || target.isNull()) return;
        try {
            const netObj = getNetworkObjectSafe(target);
            if (netObj && !netObj.isNull()) {
                netObj.method("RequestStateAuthority").invoke();
            }
        } catch (_) { }
    }
    function forEachPlayerColliderRoot(visitor) {
        const roots = [];
        try { if (GTPlayer && !GTPlayer.isNull()) roots.push(GTPlayer); } catch (_) { }
        try {
            const localPlayer = getLocalNetPlayer();
            if (localPlayer && !localPlayer.isNull()) roots.push(localPlayer);
        } catch (_) { }
        try {
            const pc = PCClass.method("get_instance").invoke();
            if (pc && !pc.isNull()) roots.push(pc);
        } catch (_) { }
        try {
            if (NetPlayerColliderClass) {
                const colliders = __scan(NetPlayerColliderClass);
                for (let i = 0; i < colliders.length; i++) {
                    const npc = colliders.get(i);
                    if (npc && !npc.isNull()) roots.push(npc);
                }
            }
        } catch (_) { }
        for (const root of roots) {
            try { visitor(root); } catch (_) { }
        }
    }
    function setPlayerCollidersEnabled(enabled) {
        let touchedAny = false;
        forEachPlayerColliderRoot(root => {
            const allCols = __gen(root, "GetComponentsInChildren", 1, Collider).invoke(true);
            for (let i = 0; i < allCols.length; i++) {
                try {
                    const col = allCols.get(i);
                    if (!col || col.isNull()) continue;
                    const go = col.method("get_gameObject").invoke();
                    const name = go && !go.isNull() ? go.method("get_name").invoke().toString().toLowerCase() : "";
                    if (name.includes("menu") || name.includes("pointer") || name.includes("watchcanvas")) continue;
                    col.method("set_enabled").invoke(!!enabled);
                    touchedAny = true;
                } catch (_) { }
            }
        });
        if (!touchedAny) {
            try { if (headCollider) headCollider.method("set_enabled").invoke(!!enabled); } catch (_) { }
            try { if (bodyCollider) bodyCollider.method("set_enabled").invoke(!!enabled); } catch (_) { }
        }
    }
    function getGameObjectSafe(target) {
        if (!target || target.isNull()) return null;
        try {
            const go = target.method("get_gameObject").invoke();
            if (go && !go.isNull()) return go;
        } catch (_) { }
        try {
            const netObj = getNetworkObjectSafe(target);
            if (netObj && !netObj.isNull()) {
                const go = netObj.method("get_gameObject").invoke();
                if (go && !go.isNull()) return go;
            }
        } catch (_) { }
        return null;
    }
    function getRigidbodySafe(target) {
        const sources = [target, getGameObjectSafe(target)];
        for (const source of sources) {
            if (!source || source.isNull()) continue;
            try {
                const rb = __gen(source, "GetComponent", 1, Rigidbody).invoke();
                if (rb && !rb.isNull()) return rb;
            } catch (_) { }
            try {
                const rb = __gen(source, "GetComponentInChildren", 1, Rigidbody).invoke();
                if (rb && !rb.isNull()) return rb;
            } catch (_) { }
        }
        return null;
    }
    function isPlayerRelatedObject(target) {
        const go = getGameObjectSafe(target);
        if (!go || go.isNull()) return false;
        const checks = [PCClass, NetPlayer, NetSpectatorClass, PlayerWatchClass, HandInteractorClass, NetPlayerColliderClass, NetRigTransformClass];
        for (const klass of checks) {
            if (!klass) continue;
            try {
                const hit = __gen(go, "GetComponent", 1, klass).invoke();
                if (hit && !hit.isNull()) return true;
            } catch (_) { }
            try {
                const hit = __gen(go, "GetComponentInParent", 0, klass).invoke();
                if (hit && !hit.isNull()) return true;
            } catch (_) { }
        }
        try {
            const name = go.method("get_name").invoke().toString().toLowerCase();
            if (name.includes("watch") || name.includes("netplayer") || name.includes("player") || name.includes("rig") || name.includes("netspectator")) return true;
        } catch (_) { }
        return false;
    }
    function shouldSkipHeldPrefabName(name) {
        if (!name) return true;
        const lowered = name.toString().toLowerCase();
        return lowered.includes("netplayer") || lowered.includes("netspectator");
    }
    function getHeldTargetPosition(handTransform, index, spacingY, forwardOffset = 0.0) {
        const handPos = handTransform.method("get_position").invoke();
        const handUp = handTransform.method("get_up").invoke();
        const handForward = handTransform.method("get_forward").invoke();
        let targetPos = handPos;
        if (spacingY) {
            const upOffset = Vector3.method("op_Multiply", 2).invoke(handUp, index * spacingY);
            targetPos = Vector3.method("op_Addition", 2).invoke(targetPos, upOffset);
        }
        if (forwardOffset) {
            const forward = Vector3.method("op_Multiply", 2).invoke(handForward, forwardOffset);
            targetPos = Vector3.method("op_Addition", 2).invoke(targetPos, forward);
        }
        return targetPos;
    }
    function updateHeldEntries(entries, handTransform, spacingY, forwardOffset = 0.0) {
        if (!entries || entries.length === 0 || !handTransform || handTransform.isNull()) return;
        const handRot = handTransform.method("get_rotation").invoke();
        for (let i = 0; i < entries.length; i++) {
            const entry = entries[i];
            const obj = entry?.obj ?? entry;
            if (!__alive(obj)) { entries.splice(i--, 1); continue; }   // died: drop it before the GC reuses its memory
            try {
                requestStateAuthoritySafe(obj);
                const tf = getTransform(obj);
                const targetPos = getHeldTargetPosition(handTransform, i, spacingY, forwardOffset);
                tryTeleportMob(obj, targetPos);
                try { tf.method("set_position").invoke(targetPos); } catch (_) { }
                try { tf.method("set_rotation").invoke(handRot); } catch (_) { }
                
                // Force authority again to be sure
                requestStateAuthoritySafe(obj);
                const rb = getRigidbodySafe(obj);
                if (rb && !rb.isNull()) {
                    try { rb.method("set_isKinematic").invoke(true); } catch (_) { }
                    try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                    try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
                }
            } catch (_) { }
        }
    }
    // whole-list mob spawns go out one every 50 ms: the game allows 30 a second per player
    let mobQueue = [], mobQueueNext = 0;
    function mobQueueTick() {
        if (time < mobQueueNext) return;
        mobQueueNext = time + 0.05;
        mobQueue.shift().spawn();
    }
    function queueHeldMobs() {
        mobIDs.forEach(id => mobQueue.push({ held: true, spawn: () => {
            // at the hand, not at its place in the stack: that can be outside the map
            const spawned = spawnMobAtPos(id, getHeldTargetPosition(rightHandTransform, 0, 0, 0.5), rightHandTransform.method("get_rotation").invoke());
            if (spawned instanceof Il2Cpp.Object && __alive(spawned)) heldMobObjects.push({ obj: spawned, spawned: true });
        } }));
    }
    function spawnHeldPrefabEntries(targetPrefab = null) {
        const entries = [];
        const list = targetPrefab ? [targetPrefab] : prefabList;
        const count = targetPrefab ? 5 : list.length; // If single target, spawn a stack of 5
        
        for (let i = 0; i < count; i++) {
            try {
                const prefabName = targetPrefab || list[i];
                if (shouldSkipHeldPrefabName(prefabName)) continue;
                const spawnPos = getHeldTargetPosition(rightHandTransform, i, 0.5, 0.75);
                const spawned = spawnNetworkPrefab(prefabName, spawnPos, rightHandTransform.method("get_rotation").invoke());
                if (spawned && !spawned.isNull() && !isPlayerRelatedObject(spawned)) {
                    entries.push({ obj: spawned, spawned: true });
                    requestStateAuthoritySafe(spawned);
                } else if (spawned && !spawned.isNull()) {
                    try { despawnNetworkThing(spawned); } catch (_) { }
                }
            } catch (_) { }
        }
        return entries;
    }
    function getBodyFollowTransform() {
        try {
            const bodyTF = getTransform(bodyCollider);
            if (bodyTF && !bodyTF.isNull()) return bodyTF;
        } catch (_) { }
        try {
            const playerTF = getTransform(GTPlayer);
            if (playerTF && !playerTF.isNull()) return playerTF;
        } catch (_) { }
        return null;
    }
    function getBodyFollowPose(verticalOffset = -0.5) {
        const bodyTF = getBodyFollowTransform();
        if (!bodyTF || bodyTF.isNull()) return null;
        let position = bodyTF.method("get_position").invoke();
        let rotation = bodyTF.method("get_rotation").invoke();
        try {
            const playerTF = getTransform(GTPlayer);
            if (playerTF && !playerTF.isNull()) rotation = playerTF.method("get_rotation").invoke();
        } catch (_) { }
        if (verticalOffset) {
            try {
                const up = bodyTF.method("get_up").invoke();
                const offset = Vector3.method("op_Multiply", 2).invoke(up, verticalOffset);
                position = Vector3.method("op_Addition", 2).invoke(position, offset);
            } catch (_) { }
        }
        return { position, rotation };
    }
    function playSelectedVFXAt(position, rotation = identityQuaternion) {
        try {
            const runner = getCurrentRunnerSafe();
            if (!runner || runner.isNull()) return false;
            rpcPlayVFX(runner, vfxIndex, position, rotation);
            return true;
        } catch (e) { console.log("[vfx] " + e); }
        return false;
    }
    function playSelectedSFXAt(position, rotation = identityQuaternion) {
        try {
            // plays here and for everyone else (RPC_PlaySFX alone only reaches the others). Area 0 = heard in any area
            SFXManager.method("PlaySFXNetworked", 4).overload("System.Int16", "UnityEngine.Vector3", "System.Single", "AnimalCompany.AreaGroupID").invoke(sfxIndex, position, 1.0, 0);
            return true;
        } catch (e) {
            console.log("[sfx] " + e);
            return false;
        }
    }
    function getHeldGrabbableFromHand(handIndex) {
        try {
            const player = getLocalNetPlayer();
            if (!player || player.isNull()) return null;
            const interactor = getHandInteractor(player, handIndex);
            if (!interactor || interactor.isNull()) return null;
            const itemAnchor = interactor.field("_itemAnchor").value;
            if (!itemAnchor || itemAnchor.isNull()) return null;
            const grabbable = itemAnchor.method("get_grabbableObject").invoke();
            return (grabbable && !grabbable.isNull()) ? grabbable : null;
        } catch (_) {
            return null;
        }
    }
    function updateLastHeldIDFromHands() {
        for (const handIndex of [0, 1]) {
            try {
                const grabbable = getHeldGrabbableFromHand(handIndex);
                const itemID = getItemIDFromGrabbable(grabbable);
                if (itemID) {
                    lastHeldID = itemID;
                    return itemID;
                }
            } catch (_) { }
        }
        return lastHeldID;
    }
    function getItemIDFromGrabbable(grabbable) {
        if (!grabbable || grabbable.isNull()) return null;
        try {
            const gbi = __gen(grabbable, "GetComponent", 1, GBIClass).invoke();
            if (!gbi || gbi.isNull()) return null;
            const idObj = gbi.method("get_itemID").invoke();
            if (!idObj || idObj.isNull()) return null;
            return idObj.content;
        } catch (_) {
            return null;
        }
    }
    function trySetWorldPosition(target, worldPos) {
        try {
            getTransform(target).method("set_position").invoke(worldPos);
            return true;
        } catch (_) {
            return false;
        }
    }
    // the game throws when an RPC is sent from something that isn't network-spawned (yet, or any more)
    function netSpawned(target) {
        try {
            if (!__alive(target)) return false;
            const net = target.method("get_Object").invoke();
            return __alive(net) && !!net.method("get_IsValid").invoke();
        } catch (_) { return false; }
    }
    function tryTeleportGrabbable(target, worldPos) {
        if (!target || target.isNull() || !netSpawned(target)) return false;
        requestStateAuthoritySafe(target);
        try {
            target.method("RPC_Teleport", 2).invoke(worldPos, __rpcInfo());   // 1.104.5 added the RpcInfo
            return true;
        } catch (_) { }
        return trySetWorldPosition(target, worldPos);
    }
    function tryTeleportNetPlayer(target, worldPos) {
        if (!target || target.isNull() || !netSpawned(target)) return false;
        requestStateAuthoritySafe(target);
        try {
            if (playerIsLocal(target)) {
                return !!selfRPC(() => {
                    try {
                        target.method("RPC_Teleport").invoke(world2Player(worldPos));
                        return true;
                    } catch (_) {
                        target.method("RPC_Teleport").invoke(worldPos);
                        return true;
                    }
                });
            }
            try {
                target.method("RPC_Teleport").invoke(worldPos);
                return true;
            } catch (_) { }
            try {
                target.method("RPC_Teleport").invoke(world2Player(worldPos));
                return true;
            } catch (_) { }
        } catch (_) { }
        return trySetWorldPosition(target, worldPos);
    }
    function tryTeleportMob(target, worldPos) {
        if (!target || target.isNull() || !netSpawned(target)) return false;
        requestStateAuthoritySafe(target);
        const methodNames = ["RPC_Teleport", "Teleport", "Warp", "MoveTo", "SetPosition"];
        for (const methodName of methodNames) {
            try {
                const method = tryMethod(target, methodName, 1);
                if (!method) continue;
                method.invoke(worldPos);
                return true;
            } catch (_) { }
        }
        return trySetWorldPosition(target, worldPos);
    }
    function getHeldCrossbow() {
        try {
            const player = getLocalNetPlayer();
            if (!player || player.handle.isNull()) return null;
            for (let hand = 0; hand <= 1; hand++) {
                const interactor = getHandInteractor(player, hand);
                if (!interactor || interactor.isNull()) continue;
                const itemAnchor = interactor.field("_itemAnchor").value;
                if (!itemAnchor || itemAnchor.isNull()) continue;
                const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                if (!grabbable || grabbable.isNull()) continue;
                const crossbow = __gen(grabbable, "GetComponent", 1, CrossbowClass).invoke();
                if (crossbow && !crossbow.isNull()) return crossbow;
            }
        } catch (_) { }
        return null;
    }
    function getCrossbowLoadedObject(crossbow) {
        if (!crossbow || crossbow.isNull()) return null;
        try {
            const anchor = crossbow.field("_attachAnchor").value;
            if (anchor && !anchor.isNull()) {
                const obj = anchor.method("get_grabbableObject").invoke();
                if (obj && !obj.isNull()) return obj;
            }
        } catch (_) { }
        try {
            const attached = crossbow.method("get_attachedObject").invoke();
            if (attached && !attached.isNull()) return attached;
        } catch (_) { }
        return null;
    }
    function tryAttachToAnchor(anchor, itemObj) {
        if (!anchor || anchor.isNull() || !itemObj || itemObj.isNull()) return false;
        const attempts = [
            () => anchor.method("Attach").invoke(itemObj),
            () => anchor.method("TryAttach").invoke(itemObj),
            () => anchor.method("SetAttachedObject").invoke(itemObj),
            () => anchor.method("set_grabbableObject").invoke(itemObj)
        ];
        for (const attempt of attempts) {
            try {
                const result = attempt();
                if (result !== false) return true;
            } catch (_) { }
        }
        return false;
    }
    function tryRefillHeldCrossbow() {
        if (!CrossbowClass || !crossbowDupeLastItemID || time < crossbowDupeNextReloadTime) return false;
        const crossbow = getHeldCrossbow();
        if (!crossbow || crossbow.isNull()) return false;
        const loaded = getCrossbowLoadedObject(crossbow);
        if (loaded && !loaded.isNull()) return false;
        crossbowDupeNextReloadTime = time + 0.25;
        try {
            const anchor = crossbow.field("_attachAnchor").value;
            const spawnPos = anchor && !anchor.isNull() ? getTransform(anchor).method("get_position").invoke() : getTransform(crossbow).method("get_position").invoke();
            const spawned = spawnItemPrefab(crossbowDupeLastItemID, spawnPos, identityQuaternion);
            if (!spawned || spawned.isNull()) return false;
            requestStateAuthoritySafe(crossbow);
            requestStateAuthoritySafe(spawned);
            try { spawned.method("set_colorHue").invoke(crossbowDupeLastHue); } catch (_) { }
            try { spawned.method("set_colorSaturation").invoke(crossbowDupeLastSat); } catch (_) { }
            try { spawned.method("set_scaleModifier").invoke(crossbowDupeLastScale); } catch (_) { }
            if (anchor && !anchor.isNull() && tryAttachToAnchor(anchor, spawned)) {
                try { crossbow.method("HandleAttachedChanged").invoke(0, spawned); } catch (_) { }
                return true;
            }
            if (tryAddItemToContainer(crossbow, spawned)) return true;
            try {
                crossbow.method("HandleAttachedChanged").invoke(0, spawned);
                return true;
            } catch (_) { }
        } catch (_) { }
        return false;
    }
    function teleportAllPlayersTo(worldPos) {
        let moved = 0;
        try {
            const allNetPlayers = __scan(NetPlayer);
            for (let i = 0; i < allNetPlayers.length; i++) {
                const target = allNetPlayers.get(i);
                if (!target || target.handle.isNull()) continue;
                if (tryTeleportNetPlayer(target, worldPos)) moved++;
            }
        } catch (_) { }
        return moved;
    }
    if (CrossbowClass) {
        try {
            CrossbowClass.method("HandleAttachedChanged").implementation = function (location, obj) {
                try {
                    if (obj && !obj.isNull()) {
                        const attachedItemID = getItemIDFromGrabbable(obj);
                        if (attachedItemID) {
                            crossbowDupeLastItemID = attachedItemID;
                            try { crossbowDupeLastHue = obj.method("get_colorHue").invoke(); } catch (_) { }
                            try { crossbowDupeLastSat = obj.method("get_colorSaturation").invoke(); } catch (_) { }
                            try { crossbowDupeLastScale = obj.method("get_scaleModifier").invoke(); } catch (_) { }
                        }
                    }
                } catch (_) { }
                return this.method("HandleAttachedChanged").invoke(location, obj);
            };
            console.log("[CrossbowDupe] tracking hook installed");
        } catch (e) {
            console.error("[CrossbowDupe] tracking hook failed: " + e);
        }
    }
    function fillContainerWithItems(container, spawnPos, count, itemSelector) {
        let insertedCount = 0;
        let attempts = 0;
        while (insertedCount < count && attempts < count * 12) {
            attempts++;
            const itemID = itemSelector(insertedCount, attempts);
            if (!itemID) continue;
            const child = spawnItemPrefab(itemID, spawnPos, identityQuaternion);
            if (!child || child.isNull()) continue;
            try {
                const childGBO = __gen(child, "GetComponent", 1, GBOClass).invoke();
                if (childGBO && !childGBO.isNull()) {
                    childGBO.method("set_scaleModifier").invoke(randInt(-50, 50));
                    childGBO.method("set_colorHue").invoke(randInt(-127, 127));
                    childGBO.method("set_colorSaturation").invoke(randInt(-20, 127));
                }
            } catch (_) { }
            if (tryAddItemToContainer(container, child)) {
                insertedCount++;
            } else {
                try { despawnNetworkThing(child); } catch (_) { }
            }
        }
        return insertedCount;
    }
    function spawnFilledQuiver(selectedID = null, overridePos = null, overrideRot = null) {
        try {
            const spawnPos = overridePos || leftHandTransform.method("get_position").invoke();
            const spawnRot = overrideRot || identityQuaternion;
            const quiverIDs = ["item_quiver", "item_quiver_heart"];
            const quiverResult = spawnItemPrefab(quiverIDs[randInt(0, quiverIDs.length - 1)], spawnPos, spawnRot);
            if (!quiverResult || quiverResult.isNull()) return null;
            const quiverGBO = __gen(quiverResult, "GetComponent", 1, GBOClass).invoke();
            if (quiverGBO && !quiverGBO.isNull()) {
                quiverGBO.method("set_scaleModifier").invoke(randInt(-50, 50));
                quiverGBO.method("set_colorHue").invoke(randInt(-127, 127));
                quiverGBO.method("set_colorSaturation").invoke(randInt(-20, 127));
            }
            const container = getContainerComponent(quiverResult);
            if (!container || container.isNull()) return null;
            setContainerCapacity(container, QUIVER_ITEM_LIMIT);
            setContainerOpen(container, true);
            const pool = getQuiverFillPool();
            const insertedCount = fillContainerWithItems(container, spawnPos, QUIVER_ITEM_LIMIT, () => selectedID || pool[randInt(0, pool.length - 1)]);
            setContainerCapacity(container, QUIVER_ITEM_LIMIT);
            setContainerOpen(container, false);
            return { netObj: quiverResult, container, insertedCount };
        } catch (e) {
            console.error("spawnFilledQuiver error: " + e);
            return null;
        }
    }
    function spawnOreQuiver() {
        try {
            const spawnPos = leftHandTransform.method("get_position").invoke();
            const quiverIDs = ["item_quiver", "item_quiver_heart"];
            const quiverResult = spawnItemPrefab(quiverIDs[randInt(0, quiverIDs.length - 1)], spawnPos, identityQuaternion);
            if (!quiverResult || quiverResult.isNull()) return null;
            const quiverGBO = __gen(quiverResult, "GetComponent", 1, GBOClass).invoke();
            if (quiverGBO && !quiverGBO.isNull()) {
                quiverGBO.method("set_scaleModifier").invoke(randInt(-50, 50));
                quiverGBO.method("set_colorHue").invoke(randInt(-127, 127));
                quiverGBO.method("set_colorSaturation").invoke(randInt(-20, 127));
            }
            const container = getContainerComponent(quiverResult);
            if (!container || container.isNull()) return null;
            setContainerCapacity(container, QUIVER_ITEM_LIMIT);
            setContainerOpen(container, true);
            const insertedCount = fillContainerWithItems(container, spawnPos, QUIVER_ITEM_LIMIT, () => ORE_ITEM_IDS[randInt(0, ORE_ITEM_IDS.length - 1)]);
            setContainerCapacity(container, QUIVER_ITEM_LIMIT);
            setContainerOpen(container, false);
            return { netObj: quiverResult, container, insertedCount };
        } catch (e) {
            console.error("spawnOreQuiver error: " + e);
            return null;
        }
    }
    // a big bag stuffed with items from a pool (ids the game doesn't have are skipped). The game only takes items
    // through BackpackItem.TryAddItem(GrabbableItem) once both bag and item are live on the network, so the fill is
    // staged: bag spawns, ~1 s later its items spawn beside it (15 a frame), ~1 s after that each one goes in.
    const pendingBags = [];
    // nest = { left: bags still to wrap around this one, total, prev: the bag that goes inside this one }
    // goal: where the full bag gets teleported, or a function that says where once it's full
    function spawnStuffedBag(pool, count, nest, bagId, goal) {
        pool = pool.filter(id => itemIDs.indexOf(id) >= 0);
        if (!pool.length) { sendNotification("none of those items exist in this version", false); return null; }
        const bag = spawnItemPrefab(bagId || "item_backpack_large_base", leftHandTransform.method("get_position").invoke(), identityQuaternion);
        if (!bag || bag.isNull()) { sendNotification("bag spawn failed", false); return null; }
        pendingBags.push({ bag, pool, count: Math.min(count, 30), want: count, at: Date.now() + 1000, stage: 0, items: [], c: null, n: 0, err: "", nest, goal });   // TryAddItem caps every bag at 30
        return count;
    }
    // the game's own grab lock, every player's game checks it: nobody can take a bag, or what's about to go in it, too early.
    // secs 0 = unlock. It runs out by itself, so a bag that never finishes doesn't stay locked.
    function lockGrab(net, secs) {
        try {
            if (!__alive(net)) return false;
            const g = net.method("GetComponentInChildren", 2).invoke(GBIClass.type.object, true);
            if (!netSpawned(g)) return false;
            g.method("RPC_LockGrab", 2).invoke(secs, false);     // false = stays visible
            return true;
        } catch (_) { return false; }
    }
    function bagStep(job) {
        if (!__alive(job.bag)) { console.log("bag fill: the bag is gone"); return true; }
        if (!job.c) {
            const c = job.bag.method("GetComponentInChildren", 2).invoke(BackpackItemClass.type.object, true);
            if (!c || c.isNull()) { console.log("bag fill: no BackpackItem"); return true; }
            job.c = c;
            try { c.method("set_capacity").invoke(job.nest ? 30 : job.count); } catch (e) { job.err = "capacity: " + e; }
            if (!job.nest) setContainerOpen(c, true);            // an open bag can pour its items back out
        }
        const c = job.c;
        if (job.stage === 0) {                                   // spawn the items next to the bag, a few per frame
            const at = job.bag.method("get_transform").invoke().method("get_position").invoke();
            for (let k = 0; k < 15 && job.items.length < job.count; k++) {
                const it = spawnItemPrefab(job.pool[randInt(0, job.pool.length - 1)], at, identityQuaternion);
                if (it && !it.isNull()) { job.items.push(it); lockGrab(it, 10); } else job.count--;
            }
            if (job.items.length >= job.count) { job.stage = 1; job.at = Date.now() + 1000; }
            else job.at = 0;
            return false;
        }
        if (job.stage === 1) {                                   // stage 1: put them in the game's own way
            const prev = job.nest && job.nest.prev;
            for (const it of prev ? [prev, ...job.items] : job.items) {
                try {
                    if (!__alive(it)) continue;
                    const gbi = it.method("GetComponentInChildren", 2).invoke(GBIClass.type.object, true);
                    if (!gbi || gbi.isNull()) continue;
                    if (job.nest) {
                        gbi.method("set_allowAddToBag").invoke(true);
                        if (it !== prev) gbi.method("set_scaleModifier").invoke(127);   // biggest size; only now, so they don't shove the bag around
                    }
                    c.method("TryAddItem").invoke(gbi);
                    job.n++;
                } catch (e) { if (!job.err) job.err = String(e); }
            }
            // TryAddItem despawns the item with the bag as despawner; the bag stores it when that despawn lands
            job.stage = 2; job.at = Date.now() + 1500;
            return false;
        }
        const inBag = rootCount(c);
        setContainerOpen(c, false);
        console.log("bag fill: tried " + job.n + "/" + job.items.length + ", inside " + inBag + ", capacity " + (() => { try { return c.method("get_capacity").invoke(); } catch (_) { return "?"; } })() + (job.err ? ", error " + job.err : ""));
        const nest = job.nest;
        if (!nest) {
            const goal = typeof job.goal === "function" ? job.goal() : job.goal;
            if (goal) tryTeleportGrabbable(job.bag.method("GetComponentInChildren", 2).invoke(GBIClass.type.object, true), goal);
            sendNotification("bag filled: " + inBag + " items inside" + (goal ? ", delivered" : ""), false);
            return true;
        }
        const p = nest.prev, layer = nest.total - nest.left;
        if (inBag < 1 || (p && __alive(p) && p.method("get_IsValid").invoke())) {   // still in the world = it didn't go in
            console.log("nested bag: stopped at bag " + layer + "/" + nest.total);
            sendNotification("nesting stopped at bag " + layer + "/" + nest.total, false);
        } else if (nest.left > 0) spawnStuffedBag(job.pool, job.want, { left: nest.left - 1, total: nest.total, prev: job.bag });
        else sendNotification("nested bag done: " + nest.total + " bags deep", false);
        return true;
    }
    function rootCount(c) { try { return c.method("get_rootItems").invoke().method("get_Count").invoke(); } catch (e) { return -1; } }
    function processPendingBags() {
        const now = Date.now();
        for (let i = pendingBags.length - 1; i >= 0; i--) {
            const j = pendingBags[i];
            if (!j.locked) j.locked = lockGrab(j.bag, Math.max(0, j.at - now) / 1000 + 30);   // can take a moment until it's live
            if (now < j.at) continue;
            let done = true;
            try { done = bagStep(j); } catch (e) { console.log("bag fill: " + e); }
            if (!done) continue;
            pendingBags.splice(i, 1);
            if (!pendingBags.some(x => x.nest && x.nest.prev === j.bag)) lockGrab(j.bag, 0);   // a nested one stays locked until it's inside the next
        }
    }
    // --- stash: the game keeps and saves it on this client; its own actions add, delete and buy space ---
    const stashState = () => acCls("App").method("get_state").invoke().method("get_user").invoke().method("get_inventory").invoke().method("get_stash").invoke();
    const stateVal = (o, name) => o.method("get_" + name).invoke().field("_value").value;
    const strVal = v => (v && !v.isNull() ? v.content || "" : "");
    const stashFree = st => st.method("get_capacity").invoke() - st.method("get_slotsFilled").invoke();
    function runAction(act) {
        const pin = __pin(act);
        try { acCls("App").method("ScheduleAction", 1).invoke(Il2Cpp.array(acCls("BaseAction"), [act])); } finally { pin.free(); }
    }
    // every item the game lets you save (anything else is deleted on the next login), read once
    let savable = null;
    function savableItems() {
        if (savable) return savable;
        const out = [], e = acCls("App").method("get_state").invoke().method("get_gameplayItems").invoke().method("get_all").invoke().method("get_Values").invoke().method("GetEnumerator").invoke();
        while (e.method("MoveNext").invoke()) {
            const it = e.method("get_Current").invoke();
            if (!it.method("get_allowSaving").invoke()) continue;
            const id = it.method("get_id").invoke();             // the game holds this string for good, so its pointer stays valid
            out.push({ id: id.content, str: id.handle, value: stateVal(it, "value"), price: stateVal(it, "price"), cat: strVal(stateVal(it, "categoryV2")), sub: strVal(stateVal(it, "subcategoryV2")),
                bag: it.method("get_isBag").invoke(), room: stateVal(it, "baseCapacity"), inBag: it.method("get_allowAddToBag").invoke() });
        }
        if (out.length) savable = out;
        return out;
    }
    // items: [{ str, kids, stuck }], kids = array of ApiUserLoadoutItem to put inside, stuck = array of ApiUserLoadoutStuckChild glued on.
    // Everything left at zero is the game's default.
    function stashAdd(items) {
        const Append = acCls("StashMachine.StashMachineAppendItemAction"), Item = acCls("API.ApiUserLoadoutItem");
        const at = Append.field("_item").offset, kidsAt = Item.field("children").offset - Il2Cpp.Object.headerSize;
        const stuckAt = Item.field("stuckChildren").offset - Il2Cpp.Object.headerSize, ammoAt = Item.field("ammo").offset - Il2Cpp.Object.headerSize;
        const n = Math.min(items.length, stashFree(stashState()));   // the append action throws on a full stash
        for (let i = 0; i < n; i++) {
            const act = Append.alloc();                              // its constructor only copies the item in, so write that field directly
            act.handle.add(at).writePointer(items[i].str);
            if (items[i].kids) act.handle.add(at + kidsAt).writePointer(items[i].kids.handle);
            if (items[i].stuck) act.handle.add(at + stuckAt).writePointer(items[i].stuck.handle);
            if (items[i].ammo) act.handle.add(at + ammoAt).writeS32(items[i].ammo);
            runAction(act);
        }
        return n;
    }
    let stashBusy = 0;
    function stashRun(fn) {                                          // actions land a frame later, so ignore double presses
        if (Date.now() < stashBusy) return;
        stashBusy = Date.now() + 1000;
        try { fn(); } catch (e) { console.log("[stash] " + e); sendNotification("that didn't work, try again in a bit", false); }
    }
    // the roomiest bag and the most valuable thing that fits in one (dragon backpack + diamond jade koi in 1.104.5)
    function moneyBag() {
        const all = savableItems(), bag = all.filter(i => i.bag).sort((a, b) => b.room - a.room)[0];
        const best = all.filter(i => i.inBag && !i.bag).sort((a, b) => b.value - a.value)[0];
        if (!bag || !best) sendNotification("couldn't find a bag or loot to use", false);
        return bag && best ? { bag, best } : null;
    }
    function spawnMoneyBag(goal) {
        const m = moneyBag();
        return m && spawnStuffedBag([m.best.id], 30, undefined, m.bag.id, goal);
    }
    function fillSellMachine() {
        if (pendingBags.length) { sendNotification("still filling bags, wait a bit", false); return; }
        const hand = leftHandTransform.method("get_position").invoke(), all = __scan(ItemSellingMachineController);
        let near = null, best = Infinity;
        for (let i = 0; i < all.length; i++) {
            const pos = all.get(i).method("get_transform").invoke().method("get_position").invoke();
            const d = Vector3.method("Distance").invoke(hand, pos);
            if (d < best) { best = d; near = all.get(i); }
        }
        if (!near) { sendNotification("no selling machine in this map", false); return; }
        const lo = near.method("get__capsulePoint0").invoke(), hi = near.method("get__capsulePoint1").invoke();   // the space it sells from
        // 3 bags: the machine only checks the first 20 colliders inside it
        for (let i = 0; i < 3; i++) {
            if (!spawnMoneyBag(Vector3.method("Lerp").invoke(lo, hi, 0.5 + i * 0.08))) return;
            pendingBags[pendingBags.length - 1].at += i * 1500;      // one after another, 90 fish at once is a lot
        }
        sendNotification("filling the selling machine, about 8 seconds", false);
    }
    let stashKids = null;
    function stashMoneyBags() {
        const m = moneyBag();
        if (!m) return;
        const { bag, best } = m;
        if (!stashKids) {
            const kids = Il2Cpp.array(acCls("API.ApiUserLoadoutItem"), Math.min(bag.room, 30));
            kids.object.ref(true);                                   // one array, reused for every bag, never freed
            for (let i = 0; i < kids.length; i++) kids.elements.handle.add(i * kids.elementSize).writePointer(best.str);
            stashKids = kids;
        }
        const n = stashAdd(Array(Math.max(0, stashFree(stashState()))).fill({ str: bag.str, kids: stashKids }));
        const each = stashKids.length * best.value + bag.value;
        console.log("[stash] " + n + " x " + bag.id + " with " + stashKids.length + " x " + best.id + ", " + each + " each");
        sendNotification(n ? n + " money bags in your stash, " + each + " each, " + n * each + " total" : "stash is full", false);
    }
    function stashWeapons() {
        const guns = savableItems().filter(i => i.cat === "Weapons" && i.sub !== "Ammo").sort((a, b) => b.price - a.price).slice(0, 24);
        const n = stashAdd(guns);
        console.log("[stash] weapons: " + guns.slice(0, n).map(g => g.id).join(", "));
        sendNotification(n ? n + " of the best weapons in your stash" : "stash is full", false);
    }
    function stashSelected() {
        const it = savableItems().find(i => i.id === itemIDs[itemIndex]);
        if (!it) { sendNotification("the game won't save " + itemIDs[itemIndex], false); return; }
        const n = stashAdd(Array(Math.max(0, stashFree(stashState()))).fill(it));
        sendNotification(n ? n + " x " + it.id + " in your stash" : "stash is full", false);
    }
    let stashClearUntil = 0;
    function stashClear() {
        const keys = [], e = stashState().method("get_items").invoke().method("get_Keys").invoke().method("GetEnumerator").invoke();
        while (e.method("MoveNext").invoke()) keys.push(e.method("get_Current").invoke());
        if (!keys.length) { sendNotification("stash is already empty", false); return; }
        if (Date.now() > stashClearUntil) {
            stashClearUntil = Date.now() + 6000;
            sendNotification("deletes all " + keys.length + " stash items, press again to do it", false);
            return;
        }
        stashClearUntil = 0;
        if (!stashSave("stash_undo")) { sendNotification("couldn't save an undo copy, nothing deleted", false); return; }
        const Dispose = acCls("StashMachine.StashMachineDisposeItemAction"), at = Dispose.field("_source").offset;
        for (const k of keys) {
            const act = Dispose.alloc();
            act.handle.add(at).writeS32(1);                          // StashMachineItemLocation.Stash
            act.handle.add(at + 4).writeS32(acCls("UserStashState").method("StashPosToIndex", 1).invoke(k));
            runAction(act);
        }
        sendNotification("deleted " + keys.length + " stash items", false);
    }
    // Columns cost cash, so those are bought and kept for good. Rows cost gold, so they are only added to this client's
    // list of owned upgrades: no gold is spent, but the server's list replaces it on the next login (or purchase).
    let stashBuy = null;
    function stashBuyTick() {
        const now = Date.now(), b = stashBuy;
        if (now < b.next) return;
        b.next = now + 500;
        const st = stashState(), id = strVal(stateVal(st, "nextStashColUpgradeID"));
        if (id && id === b.id && now < b.until) return;
        if (id && id !== b.id) {                                     // the next id only changes once the server says yes
            b.id = id; b.until = now + 12000;
            const cmd = acCls("PurchaseUpgradeCommand").alloc(), pin = __pin(cmd);
            try { cmd.method(".ctor", 1).invoke(Il2Cpp.string(id)); acCls("App").method("ExecuteCommand", 2).invoke(cmd, false); } finally { pin.free(); }
            return;
        }
        stashBuy = null;
        const stuck = id ? "couldn't buy " + id + " (" + stateVal(st, "nextStashColPrice") + " cash), rows unlocked" : "whole stash unlocked";
        unlockStashRows();
        console.log("[stash] " + stuck);
        sendNotification(stuck, false);
    }
    function unlockStashRows() {
        const inv = acCls("App").method("get_state").invoke().method("get_user").invoke().method("get_inventory").invoke();
        const ids = new Set(), e = inv.method("get_upgrades").invoke().field("_items").value.method("GetEnumerator").invoke();
        while (e.method("MoveNext").invoke()) ids.add(e.method("get_Current").invoke().content);
        for (let i = 1; i <= 8; i++) ids.add("row_" + i);
        const arr = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), ids.size), pin = __pin(arr.object);
        try {
            let n = 0;
            for (const id of ids) arr.set(n++, Il2Cpp.string(id));
            const act = acCls("UpdateUserUpgradesInventoryAction").alloc();
            act.method(".ctor", 1).invoke(arr);
            runAction(act);
        } finally { pin.free(); }
    }
    // backups are the exact text the game itself saves to its server, read back with the game's own parser
    function stashFile(name) {
        const app = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Application");
        return app.method("get_persistentDataPath").invoke().content + "/" + name + ".json";
    }
    function stashSave(name) {                                       // returns how many items were saved
        const text = stashState().method("ToApiModel").invoke().method("ToString", 0).invoke().content;
        const n = (JSON.parse(text).items || []).length;
        if (n) File.writeAllText(stashFile(name), text);             // an empty stash never replaces a backup
        return n;
    }
    function stashRead(name) {
        try { const text = File.readAllText(stashFile(name)), n = JSON.parse(text).items.length; if (n) return { text, n }; } catch (_) { }
        return null;
    }
    // swaps the whole stash for a saved one; edit(items) can change the items first
    function stashApply(b, edit) {
        const parse = Il2Cpp.domain.assembly("Nakama").image.class("Nakama.TinyJson.JsonParser").method("FromJson", 1).inflate(acCls("API.ApiUserStash"));
        const data = parse.invoke(Il2Cpp.string(b.text)), items = data.field("items").value;
        if (items.isNull() || items.length !== b.n) { sendNotification("your stash didn't load right, nothing changed", false); return false; }
        const pin = __pin(items.object);
        try {
            if (edit) edit(items);
            const Update = acCls("UpdateUserStashAction"), act = Update.alloc(), at = Update.field("_stash").offset;
            act.handle.add(at).writeS32(data.field("version").value);
            act.handle.add(at + 8).writePointer(items.handle);
            runAction(act);
        } finally { pin.free(); }
        return true;
    }
    // ---- saved cosmetics. at login the game loads the look its server has, which never includes items you don't own, so what
    // you wear is kept in a file here and put back. nothing takes unowned items off again except Unlock All turning off
    const LOOK_PARTS = ["primaryColor", "head", "eyeLeft", "eyeRight", "torso", "armLeft", "armRight", "butt", "tail"];
    const userSt = () => acCls("App").method("get_state").invoke().method("get_user").invoke();
    function lookNow() {                                             // what you're wearing as text, null before login
        const user = userSt();
        if (!strVal(stateVal(user, "userID"))) return null;
        const api = user.method("get_avatar").invoke().method("ToApiModel").invoke(), str = v => (v.isNull() ? null : v.content), look = {};
        for (const k of LOOK_PARTS) look[k] = str(api.field(k).value);
        const acc = api.field("accessories").value;
        look.accessories = acc.isNull() ? [] : Array.from({ length: acc.length }, (_, i) => str(acc.get(i))).filter(Boolean);
        return look.head || look.torso ? JSON.stringify(look) : null;
    }
    function lookWear(text) {
        const look = JSON.parse(text), Api = acCls("API.ApiUserAvatar"), Update = acCls("UpdateUserAvatarStateAction"), act = Update.alloc(), pin = __pin(act);
        try {
            const at = k => act.handle.add(Update.field("_avatar").offset + Api.field(k).offset - Il2Cpp.Object.headerSize);
            for (const k of LOOK_PARTS) at(k).writePointer(typeof look[k] === "string" ? Il2Cpp.string(look[k]).handle : ptr(0));
            const arr = Il2Cpp.array(Il2Cpp.corlib.class("System.String"), look.accessories.length);
            at("accessories").writePointer(arr.handle);              // from here on the pinned action keeps it alive
            look.accessories.forEach((id, i) => arr.set(i, Il2Cpp.string(id)));
            runAction(act);
        } finally { pin.free(); }
    }
    function lookRead(name) {
        try { const t = File.readAllText(stashFile("look_" + name)), l = JSON.parse(t); if ((l.head || l.torso) && Array.isArray(l.accessories)) return JSON.stringify(l); } catch (_) { }
        return null;
    }
    const lookSave = (name, text) => File.writeAllText(stashFile("look_" + name), text);
    let keep = null, keptBefore = false;
    function keepLook() {                                            // runs every frame while Keep My Cosmetics is on
        const now = Date.now();
        if (!keep || now < keep.next) return;
        keep.next = now + 1000;
        const look = lookNow();
        if (!look) return;
        if (!keep.ready) {
            const saved = keptBefore ? null : lookRead("worn");       // switched off and on again: keep what you have on now
            if (keptBefore) lookSave("worn", look);
            keptBefore = true;
            keep.ready = true; keep.server = look; keep.seen = saved || "";
            setCosmeticsOwned(true);
            if (saved && saved !== look) { lookWear(saved); keep.next = now + 3000; keep.settle = true; sendNotification("your saved cosmetics are back on", false); }
            return;
        }
        // whatever the game made of the saved look is the starting point: only a change after that is you changing clothes
        if (keep.settle) { keep.settle = false; keep.seen = look; return; }
        // unlock off: the game just took things off by itself. the server's look: that can be the game logging in again
        if (look === keep.seen || !stateVal(userSt().method("get_inventory").invoke(), "devOwnAllAvatarItemsOverride")) return;
        keep.seen = look;
        if (look !== keep.server || !lookRead("worn")) lookSave("worn", look);
    }
    function lookSlot(save) {
        const name = "slot" + (Number(p.lookSlot) || 1);
        if (save) {
            const look = lookNow();
            if (!look) { sendNotification("not logged in yet", false); return; }
            lookSave(name, look); sendNotification("outfit saved in slot " + name.slice(4), false); return;
        }
        const saved = lookRead(name);
        if (!saved) { sendNotification("slot " + name.slice(4) + " is empty", false); return; }
        setCosmeticsOwned(true); lookWear(saved); sendNotification("wearing slot " + name.slice(4), false);
    }
    // on whatever animal you are. The look from before goes in a file, so pressing it again puts that back
    const SANTA = ["acc_fit_head_santa", "acc_fit_santa", "acc_nosetip_handlebar_santa"];
    function santa() {
        const text = lookNow();
        if (!text) { sendNotification("not logged in yet", false); return; }
        const look = JSON.parse(text), before = look.accessories.includes("acc_fit_santa") ? lookRead("before_santa") : null;
        if (!before) lookSave("before_santa", text);
        setCosmeticsOwned(true);
        lookWear(before || JSON.stringify({ ...look, accessories: SANTA }));
        if (!before) nameOnly("Santa Name");
        else if (nameMod("Santa Name").enabled) { nameOnly(""); nameBack(); }
        sendNotification(before ? "back to your old look" : "ho ho ho, press it again to turn back", false);
    }
    function stashLoad(name) {
        const b = stashRead(name);
        if (!b) { sendNotification("no backup saved yet", false); return; }
        if (name !== "stash_undo") stashSave("stash_undo");
        if (!stashApply(b)) return;
        console.log("[stash] loaded " + name + ", " + b.n + " items");
        sendNotification("stash restored, " + b.n + " items", false);
    }
    function setScales(items, size) {                                // the items and everything inside them
        const Item = acCls("API.ApiUserLoadoutItem"), off = f => Item.field(f).offset - Il2Cpp.Object.headerSize;
        const scaleAt = off("scaleModifier"), kidsAt = off("children"), first = items.elements.handle, step = items.elementSize;
        for (let i = 0; i < items.length; i++) {
            const p = first.add(i * step), kids = p.add(kidsAt).readPointer();
            p.add(scaleAt).writeS32(size);
            if (!kids.isNull()) setScales(new Il2Cpp.Array(kids), size);
        }
    }
    function stashResize(size, word) {
        if (!stashSave("stash_undo")) { sendNotification("your stash is empty", false); return; }
        if (stashApply(stashRead("stash_undo"), items => setScales(items, size))) sendNotification("everything in your stash is " + word + " now", false);
    }
    function stashBackup() {
        const n = stashSave("stash_backup");
        console.log("[stash] backup " + stashFile("stash_backup") + ", " + n + " items");
        sendNotification(n ? "stash backed up, " + n + " items" : "stash is empty, kept your old backup", false);
    }
    // --- broom machines. A broom is a BoxFan: while on it pushes the item it's glued to (or whoever holds that) toward its
    // own +z, and glued items get their trigger from the item they're stuck to, so one trigger starts them all. ---
    // each part: [x, y, z, points up?], in metres from the broom you hold
    const BROOM_MACHINES = {
        // 4 brooms forward; the upright one cancels gravity (200 x 1.25 of lift against 9.8 x 20 kg), more than one shoots you up
        "Flying Machine": [[-0.16, 0, 0], [0.16, 0, 0], [0, -0.16, 0], [0, 0, 0.4, true]],
        "Rocket Broom": [0, 1, 2, 3, 4, 5, 6, 7].map(i => [0.18 * Math.cos(i * Math.PI / 4), 0.18 * Math.sin(i * Math.PI / 4), 0]),
    };
    // builds: { root: item you hold, ammo, parts: [{ id, at, rot, size, ammo }] }. at = metres from the root, size -128 = smallest.
    // A mining laser does 3 damage every 0.33 s whatever its size, 12 m range, straight out of its own +z; so does every gun here.
    const gunRing = (n, r, y, z, part) => Array.from({ length: n }, (_, i) => ({ ...part, at: [r * Math.cos(i * 2 * Math.PI / n), y + r * Math.sin(i * 2 * Math.PI / n), z] }));
    const turn = (yaw, pitch) => {                                   // degrees, right and up
        const a = yaw * Math.PI / 360, b = -pitch * Math.PI / 360;
        return [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.cos(b), -Math.sin(a) * Math.sin(b), Math.cos(a) * Math.cos(b)];
    };
    const TINY_LASER = { id: "item_mining_laser_orange", size: -128 };
    // a broom pushes just as hard when tiny. The push grows slower than the weight, so the flyers need Weightless Items on
    const UP = [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], tinyBroom = (at, rot) => ({ id: "item_broom", size: -128, at, rot });
    const wing = (side, x, y, z, size) => ({ id: "item_steampunk_wings", size, at: [side * x, y, z], rot: [0, 0, -side * Math.SQRT1_2, Math.SQRT1_2] });   // laid flat, tip outward
    const JET = [
        { id: "item_rpg_ammo", at: [0, 0, 0.75] },
        ...[1, -1].flatMap(s => [wing(s, 0.22, 0, 0, -64), wing(s, 0.12, 0, -0.55, -104), { id: "item_broom", size: -64, at: [s * 0.2, -0.1, -0.3] },
            { id: "item_rpg_ammo", size: -80, at: [s * 0.35, -0.08, 0.1] }, { id: "item_rpg_ammo", size: -80, at: [s * 0.52, -0.08, 0.05] }]),
        { id: "item_steampunk_wings", size: -96, at: [0, 0.12, -0.5] },
        tinyBroom([0, -0.12, 0.1], UP),
    ];
    const GOOP_BUILDS = {
        "Jet": { root: "item_broom", parts: JET },
        "Fighter Jet": { root: "item_broom", parts: [...JET, ...gunRing(8, 0.11, 0, 0.65, TINY_LASER), ...[1, -1].map(s => ({ id: "item_shotgun", size: -64, ammo: 2, at: [s * 0.3, 0.06, 0.15] }))] },
        "UFO": { root: "item_hoverpad", parts: [...gunRing(10, 0.42, 0, 0, TINY_LASER).map(d => ({ ...d, at: [d.at[0], -0.03, d.at[1]], rot: turn(0, -90) })),
            ...gunRing(12, 0.5, 0, 0, { id: "item_glowstick", size: -64 }).map(d => ({ ...d, at: [d.at[0], 0.04, d.at[1]] })), tinyBroom([0.15, 0, -0.3]), tinyBroom([-0.15, 0, -0.3])] },
        "Jetpack Bundle": { root: "item_glowstick", parts: gunRing(8, 0.14, 0, 0, { id: "item_jetpack", rot: turn(0, -39.7) }) },   // a jetpack pushes 39.7 degrees up from its own +z
        "Shotgun Cluster": { root: "item_shotgun", ammo: 2, parts: gunRing(8, 0.12, 0, 0.05, { id: "item_shotgun", size: -64, ammo: 2 }) },
        "Laser Gun": { root: "item_revolver", ammo: 6, parts: [...gunRing(6, 0.05, 0.054, 0.15, TINY_LASER), ...gunRing(10, 0.1, 0.054, 0.15, TINY_LASER)] },
        "Laser Shotgun": { root: "item_shotgun", ammo: 2, parts: [-2, -1, 0, 1, 2].flatMap(x => [0, 1, 2].map(y => ({ ...TINY_LASER, at: [x * 0.06, 0.1 + y * 0.06, 0.3], rot: turn(x * 6, (y - 1) * 5) }))) },
        "Revolver Cluster": { root: "item_revolver", ammo: 6, parts: gunRing(8, 0.14, 0, 0.05, { id: "item_revolver", size: -64, ammo: 6 }) },
        "Drill Cluster": { root: "item_drill", parts: gunRing(6, 0.22, 0, 0.1, { id: "item_drill", size: -64 }) },
        "Flame Cluster": { root: "item_flamethrower", parts: gunRing(6, 0.22, 0, 0.1, { id: "item_flamethrower", size: -64 }) },
        "Laser Flying Machine": { root: "item_broom", parts: [...BROOM_MACHINES["Flying Machine"].map(([x, y, z, up]) => ({ id: "item_broom", at: [x, y, z], rot: up ? [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] : undefined })),
            ...gunRing(8, 0.1, 0, 0.75, TINY_LASER)] },
    };
    const glueBuilt = {};
    function glueParts(name, strs) {                                 // item > goop > item, like gluing it by hand
        if (glueBuilt[name]) return glueBuilt[name];
        const Item = acCls("API.ApiUserLoadoutItem"), Stuck = acCls("API.ApiUserLoadoutStuckChild"), Single = Il2Cpp.corlib.class("System.Single");
        const off = (c, f) => c.field(f).offset - Il2Cpp.Object.headerSize;
        const keep = a => { a.object.ref(true); return a; };         // built once and reused, never freed
        const floats = v => keep(Il2Cpp.array(Single, v)).handle;
        const put = (arr, i, str, pos, rot, size, ammo) => {         // subParentID 0 = the item's main body
            const p = arr.elements.handle.add(i * arr.elementSize);
            p.add(off(Stuck, "item")).writePointer(str);
            p.add(off(Stuck, "pos")).writePointer(floats(pos));
            p.add(off(Stuck, "rot")).writePointer(floats(rot));
            p.add(off(Stuck, "posePos")).writePointer(floats([0, 0, 0]));
            p.add(off(Stuck, "poseRot")).writePointer(floats([0, 0, 0, 1]));
            const item = p.add(off(Stuck, "item"));
            item.add(off(Item, "scaleModifier")).writeS32(size || 0);
            item.add(off(Item, "ammo")).writeS32(ammo || 0);
            return item;
        };
        const goop = strs.item_goop, build = GOOP_BUILDS[name], parts = build ? build.parts : BROOM_MACHINES[name], goops = keep(Il2Cpp.array(Stuck, parts.length));
        if (build) parts.forEach((d, i) => {                         // the part sits right on its goop, so the goop can be tiny too
            const on = keep(Il2Cpp.array(Stuck, 1));
            put(on, 0, strs[d.id], [0, 0, 0], d.rot || [0, 0, 0, 1], d.size, d.ammo);
            put(goops, i, goop, d.at, [0, 0, 0, 1], -128).add(off(Item, "stuckChildren")).writePointer(on.handle);
        });
        else parts.forEach(([x, y, z, up], i) => {
            const on = keep(Il2Cpp.array(Stuck, 1)), half = [x / 2, y / 2, z / 2];
            put(on, 0, strs.item_broom, half, up ? [-Math.SQRT1_2, 0, 0, Math.SQRT1_2] : [0, 0, 0, 1]);
            put(goops, i, goop, half, [0, 0, 0, 1]).add(off(Item, "stuckChildren")).writePointer(on.handle);
        });
        return glueBuilt[name] = goops;
    }
    // same steps the game uses for an item poured out of a bag. from = pointer to a pinned ApiUserLoadoutItem
    function fillItem(net, from) {
        const State = acCls("GrabbableItemState"), holder = State.parent.image.class("SpatialSys.ObservableState.TempStateRoot`1").inflate(State).alloc(), held = __pin(holder);
        try {
            holder.method(".ctor", 1).invoke(ptr(0));
            const state = holder.field("<state>k__BackingField").value;
            state.method("FromAPI", 5).invoke(new Il2Cpp.ValueType(from, acCls("API.ApiUserLoadoutItem").type), 1, false, true, true);
            net.method("GetComponentInChildren", 2).invoke(GBIClass.type.object, true).method("Deserialize", 5).invoke(state, false, false, false, false);
        } finally { held.free(); }
    }
    // --- Mikeybox builds: .json files from their goop editor, in <game files>/goop_builds. The items in them are already the game's own save format ---
    const mikeyFiles = new Map();                                    // name in the menu -> path
    function listDir(dir) {                                          // Directory.GetFiles is stripped out of the game
        const libc = (name, ret, args) => new NativeFunction(Module.getGlobalExportByName(name), ret, args), out = [];
        const readdir = libc("readdir", "pointer", ["pointer"]), d = libc("opendir", "pointer", ["pointer"])(Memory.allocUtf8String(dir));
        if (d.isNull()) return out;
        for (let e = readdir(d); !e.isNull(); e = readdir(d)) out.push(e.add(19).readUtf8String());   // d_name in a 64-bit dirent
        libc("closedir", "int", ["pointer"])(d);
        return out;
    }
    function mikeyRefresh() {
        const dir = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Application").method("get_persistentDataPath").invoke().content + "/goop_builds";
        mikeyFiles.clear();
        listDir(dir).forEach(name => { if (/\.json$/i.test(name)) mikeyFiles.set(name.replace(/(\.workspace)?\.json$/i, "").replace(/_+/g, " ").trim(), dir + "/" + name); });
        MIKEY_OPTS.splice(0, MIKEY_OPTS.length, ...[...mikeyFiles.keys()].sort());
    }
    function mikeySplit(it) {                                        // the game drops anything past 32 stuck to one item, so hang the parts on tiny goop, 32 each
        (it.children || []).forEach(mikeySplit);
        const all = it.stuckChildren || [], main = all.filter(c => !c.subParentID);
        all.forEach(c => mikeySplit(c.item));
        if (all.length <= 32) return;
        it.stuckChildren = all.filter(c => c.subParentID);           // parts on a moving piece have to stay on it
        for (let i = 0; i < main.length; i += 32) it.stuckChildren.push({ subParentID: 0, pos: [0, 0, 0], rot: [0, 0, 0, 1], posePos: [0, 0, 0], poseRot: [0, 0, 0, 1],
            item: { itemID: "item_goop", scaleModifier: -128, stuckChildren: main.slice(i, i + 32) } });
    }
    function mikeyParse(text) {                                      // a workspace file or a single build -> [{ root, at, rot, reach, ids }]
        const d = JSON.parse(text);
        return (Array.isArray(d.documents) ? d.documents : [{ root: d }]).filter(x => x.root && x.root.itemID).map(x => {
            const ids = new Set(), v = x.preview || {};
            const far = it => { ids.add(it.itemID); (it.children || []).forEach(far); return Math.max(0, ...(it.stuckChildren || []).map(c => Math.hypot(...c.pos) + far(c.item))); };
            const reach = far(x.root);
            mikeySplit(x.root);
            return { root: x.root, at: v.position || [0, 1, 0], rot: v.rotation || [0, 0, 0, 1], reach, ids };
        });
    }
    function yawed(yaw, [x, y, z, w]) {                              // turn around the up axis first, then the build's own rotation
        const s = Math.sin(yaw / 2), c = Math.cos(yaw / 2);
        return [c * x + s * z, c * y + s * w, c * z - s * x, c * w - s * y];
    }
    function mikeyBuild(toStash) {
        if (!mikeyFiles.size) mikeyRefresh();
        const name = p.mikeyPick, path = mikeyFiles.get(name);
        if (!path) { sendNotification(mikeyFiles.size ? "pick a build first" : "no builds in the goop_builds folder yet", false); return; }
        const builds = mikeyParse(File.readAllText(path)), known = new Set(savableItems().map(i => i.id));
        const gone = builds.flatMap(b => [...b.ids]).find(id => !known.has(id));
        if (!builds.length || gone) { sendNotification(gone ? "this version has no " + gone : "that file has no build in it", false); return; }
        if (toStash && stashFree(stashState()) < builds.length) { sendNotification("stash is full", false); return; }
        const parse = Il2Cpp.domain.assembly("Nakama").image.class("Nakama.TinyJson.JsonParser").method("FromJson", 1).inflate(acCls("API.ApiUserStash"));
        const items = parse.invoke(Il2Cpp.string(JSON.stringify({ version: 1, items: builds.map(b => b.root) }))).field("items").value;
        if (items.isNull() || items.length !== builds.length) { sendNotification(name + " didn't load right", false); return; }
        const held = __pin(items.object), size = items.elementSize;
        try {
            const head = getTransform(headCollider), at = ui.read3(head.method("get_position").invoke()), f = ui.read3(head.method("get_forward").invoke()), yaw = Math.atan2(f[0], f[2]);
            const dist = Math.min(8, 2 + Math.max(...builds.map(b => b.reach))), x = at[0] + Math.sin(yaw) * dist, z = at[2] + Math.cos(yaw) * dist;
            const hit = toStash ? null : __hit([x, at[1] + 0.5, z], [0, -1, 0], 10, 0), floor = hit ? ui.read3(hit.method("get_point").invoke())[1] : at[1] - 1;
            builds.forEach((b, i) => {
                const from = items.elements.handle.add(i * size);
                if (toStash) {
                    const Append = acCls("StashMachine.StashMachineAppendItemAction"), act = Append.alloc();
                    Memory.copy(act.handle.add(Append.field("_item").offset), from, size);
                    runAction(act);
                    return;
                }
                const q = Memory.alloc(16), s = Math.sin(yaw), c = Math.cos(yaw);
                yawed(yaw, b.rot).forEach((v, k) => q.add(k * 4).writeFloat(v));
                const net = spawnItemPrefab(b.root.itemID, ui.vec3(x + b.at[0] * c + b.at[2] * s, floor + b.at[1] + 0.1, z + b.at[2] * c - b.at[0] * s), new Il2Cpp.ValueType(q, Quaternion.type));
                if (!__ok(net)) throw new Error(b.root.itemID + " didn't spawn");
                fillItem(net, from);
            });
        } finally { held.free(); }
        console.log("[mikeybox] " + (toStash ? "stashed " : "spawned ") + name);
        sendNotification(name + (toStash ? " is in your stash" : " spawned in front of you"), false);
    }
    function broomMachine(name, toStash) {
        const build = GOOP_BUILDS[name], root = build ? build.root : "item_broom", strs = {};
        savableItems().forEach(i => { strs[i.id] = i.str; });
        const gone = ["item_goop", root, ...(build ? build.parts.map(d => d.id) : [])].find(id => !strs[id]);
        if (gone) { sendNotification("this version has no " + gone, false); return; }
        const item = { str: strs[root], stuck: glueParts(name, strs), ammo: build && build.ammo };
        if (toStash) { sendNotification(stashAdd([item]) ? name + " is in your stash" : "stash is full", false); return; }
        const net = spawnItemPrefab(root, leftHandTransform.method("get_position").invoke(), identityQuaternion);
        if (!net || net.isNull()) { sendNotification(name + " didn't spawn", false); return; }
        const Item = acCls("API.ApiUserLoadoutItem"), off = f => Item.field(f).offset - Il2Cpp.Object.headerSize;
        const box = Il2Cpp.array(Item, 1), p = box.elements.handle, held = __pin(box.object);
        try {
            p.add(off("itemID")).writePointer(item.str);
            p.add(off("stuckChildren")).writePointer(item.stuck.handle);
            p.add(off("ammo")).writeS32(item.ammo || 0);
            fillItem(net, p);
        } finally { held.free(); }
        console.log("[broom] spawned " + name);
        sendNotification(name + " spawned, grab the middle one and hold trigger", false);
    }
    // hands, back and hips, glued parts and bag contents included, all end up in this one number. The game only sets it when it changes
    function noWeight(on) {
        if (on && GTPlayer.field("_itemMass").value === 0) return;
        const pc = PlayerController.method("get_instance").invoke();
        GTPlayer.method("SetItemWeight").invoke(on || !__ok(pc) ? 0 : pc.method("get_heldItemWeight").invoke());
    }
    // the damage is worked out by whoever holds the laser, so changing it here is enough
    const laserHurt = new Map();                                     // damage settings -> [player, monster] before
    let laserNext = 0;
    function killLasers(on) {
        if (on && Date.now() < laserNext) return;
        laserNext = Date.now() + 1000;
        for (const o of __scan(acCls("MiningLaser"))) {
            const d = o.field("_damageAttribute").value, k = d.handle.toString(), f = ["playerDamage", "monsterDamage"].map(n => d.field(n));
            if (on && f[0].value !== 9999) { laserHurt.set(k, f.map(x => x.value)); f.forEach(x => { x.value = 9999; }); }
            else if (!on && laserHurt.has(k)) f.forEach((x, i) => { x.value = laserHurt.get(k)[i]; });
        }
        if (!on) laserHurt.clear();
    }
    // the push is worked out by whoever holds the broom, so changing it here is enough
    const fanPower = new Map();                                      // fan -> its normal power
    let fanNext = 0;
    function strongBrooms(on) {
        if (on && Date.now() < fanNext) return;
        fanNext = Date.now() + 2000;
        const f = o => o.field("_heldBasePowerForce");
        for (const o of __scan(acCls("BoxFan"))) {
            const k = o.handle.toString(), now = f(o).value, was = fanPower.get(k), ours = was !== undefined && Math.abs(now - was * 3) < 0.1;
            if (on && !ours) { fanPower.set(k, now); f(o).value = now * 3; }
            else if (!on && ours) f(o).value = was;
        }
        if (!on) fanPower.clear();
    }
    // --- prefab text: one item per dot. Items normally drop and time out after 1-5 minutes; the two switches in textHold are
    // the ones the game uses on its own floating boost rings, and only count on the client that owns the item. ---
    // only items in the server's econ_gameplay_items.json: the game deletes any other item on its first tick (item_meat_cube isn't in it)
    const TEXT_PIECES = { "D20": ["item_d20", 0.24], "Heart Chunk": ["item_heart_chunk", 0.24] };   // id, size in metres
    const TEXT_CAP = 150;                                            // pieces, about 16 letters
    let airText = null, airOld = [], airNext = 0;                    // airOld = pieces waiting to be deleted
    const textRunner = () => { const r = PrefabGen.field("_instance").value.method("get_runner").invoke(); return __ok(r) ? r.handle.toString() : ""; };
    function textClear() {
        if (airText) airText.dots.forEach(d => { if (d.net) { d.until = Date.now() + 3000; d.ask = 0; airOld.push(d); } });
        airText = null;
    }
    function textWrite() {
        const t = __textDots(p.airText, TEXT_CAP);
        if (!t.dots.length) { sendNotification("type something first (letters, numbers, ! ? . -)", false); return; }
        textClear();
        const step = p.airTextSize / 500, head = getTransform(headCollider), at = ui.read3(head.method("get_position").invoke());
        let f = ui.read3(head.method("get_forward").invoke());
        const yaw = Math.atan2(f[0], f[2]);
        f = [Math.sin(yaw), 0, Math.cos(yaw)];
        airText = { kind: TEXT_PIECES[p.airTextPiece], name: prefabList[prefabIndex], step, yaw: yaw * 180 / Math.PI, runner: textRunner(), checks: null,
            dots: t.dots.map(([x, y]) => ({ at: [at[0] + f[0] * p.airTextDist + f[2] * x * step, at[1] + y * step, at[2] + f[2] * p.airTextDist - f[0] * x * step], ask: 0 })) };
        sendNotification("writing " + t.text + (t.cut ? ", the rest was too long" : ""), false);
    }
    function textSpawn(d) {
        const t = airText, pos = ui.vec3(d.at[0], d.at[1], d.at[2]), rot = Quaternion.method("Euler", 3).invoke(0, t.yaw, 0);
        const net = t.kind ? spawnItemPrefab(t.kind[0], pos, rot) : spawnNetworkPrefab(t.name, pos, rot);
        if (!__ok(net)) return;
        d.net = net; __hold(64 + t.dots.indexOf(d), net);            // kept for minutes, so the GC has to know
        const item = net.method("GetComponentInChildren", 2).invoke(GBIClass.type.object, true);
        d.item = __ok(item) ? item : null;
        textHold(d);
        if (t.kind) {
            const r = item.field("_scaleRange").value, k = t.step * 0.95 / t.kind[1] - 1;   // the game's size curve, backwards
            const mod = k > 0 ? 127 * k / (r.field("y").value - 1) : 128 * k / (1 - r.field("x").value);
            item.method("set_scaleModifier").invoke(Math.round(Math.max(-128, Math.min(127, mod))));
        }
    }
    function textHold(d) {
        if (d.item) {
            d.item.method("set_disableAutoDespawnTimer").invoke(true);
            d.item.method("UpdateDespawnTimer").invoke(true);        // the switch does nothing if the item wasn't live yet, so ask again
            d.item.method("set_defaultIsKinematic").invoke(true);
            return;
        }
        const rb = d.net.method("GetComponentInChildren", 2).invoke(Rigidbody.type.object, true);
        if (__ok(rb)) rb.method("set_isKinematic").invoke(true);
    }
    function textOwn(d) {                                            // someone who grabbed a piece owns it until we ask for it back
        if (d.net.method("get_HasStateAuthority").invoke()) return true;
        if (Date.now() >= d.ask) { d.ask = Date.now() + 500; d.net.method("RequestStateAuthority").invoke(); }
        return false;
    }
    function netDrop(list) {                                         // deletes what it can, returns what still has to go
        return list.filter(d => {
            if (!__alive(d.net)) return false;
            if (Date.now() > d.until) { console.log("[delete] couldn't delete a piece"); return false; }
            if (textOwn(d)) despawnNetworkThing(d.net);
            return true;
        });
    }
    function textCheck(d) {                                          // never spawns: only freezes a piece again and puts it back where it goes
        if (d.item && d.item.method("get_isAttached").invoke()) return;    // in someone's hand
        if (!textOwn(d)) return;
        textHold(d);
        const tf = d.net.method("get_transform").invoke(), now = ui.read3(tf.method("get_position").invoke());
        if (Math.hypot(now[0] - d.at[0], now[1] - d.at[1], now[2] - d.at[2]) < 0.05) return;
        tf.method("set_position").invoke(ui.vec3(d.at[0], d.at[1], d.at[2]));
        tf.method("set_rotation").invoke(Quaternion.method("Euler", 3).invoke(0, airText.yaw, 0));
    }
    function textEach(fn) { for (const d of airText.dots) try { fn(d); } catch (e) { __modErr("prefab text", e); } }
    function textTick() {
        const now = Date.now();
        if (now < airNext) return;
        airNext = now + 40;
        const run = textRunner();
        if (airText && airText.runner !== run) { airText = null; airOld = []; return; }   // left the room
        if (airOld.length) {                                         // old text goes first, so there are never two up
            airOld = netDrop(airOld);
            return;
        }
        if (!airText) return;
        if (!airText.checks) {                                       // the whole text at once, one time
            airText.checks = [now + 1000, now + 10000];
            textEach(textSpawn);
            if (!airText.dots.some(d => d.net)) { airText = null; sendNotification("that prefab won't spawn here", false); }
        } else if (now >= airText.checks[0]) {
            airText.checks.shift();
            const left = airText.dots.filter(d => d.net && __alive(d.net)).length;
            console.log("[text] " + left + " / " + airText.dots.length + " pieces still up");
            textEach(d => { if (d.net && __alive(d.net)) textCheck(d); });
        }
    }
    // --- whitelist: kept by user id, so people stay on it when they leave and come back. The whitelist array every power
    // loops over is rebuilt from it and only has players who are here. ---
    const wlNames = new Map();                                       // user id -> name
    let wlGunTrig = false, wlLobby = [], wlNext = 0;                                    // everyone else here: { id, name, np }
    function wlRefresh() {
        wlNext = Date.now() + 500;
        let me = null;
        try { me = ui.read3(getTransform(headCollider).method("get_position").invoke()); } catch (_) { }   // no distances then
        const out = [], e = NetPlayer.field("playerIDToNetPlayer").value.method("get_Values").invoke().method("GetEnumerator").invoke();
        while (e.method("MoveNext").invoke()) {
            const np = e.method("get_Current").invoke();
            if (!__alive(np) || playerIsLocal(np)) continue;
            const id = strVal(np.field("_userID").value);
            if (!id) continue;                                       // still joining
            let name = "";
            try { name = strVal(np.method("get_displayName").invoke()).replace(/<[^>]*>|#/g, "").trim(); } catch (_) { }
            let far = -1;
            try { far = Math.hypot(...ui.read3(getTransform(np).method("get_position").invoke()).map((v, i) => v - me[i])); } catch (_) { }
            out.push({ id, name: name || "no name", np, far });
        }
        wlLobby = out;
        out.forEach(x => { if (wlNames.has(x.id)) wlNames.set(x.id, x.name); });
        whitelist = out.filter(x => wlNames.has(x.id)).map(x => x.np);
    }
    function wlToggle(id) {
        const x = wlLobby.find(l => l.id === id), on = !wlNames.has(id), name = x ? x.name : wlNames.get(id);
        if (on) wlNames.set(id, name); else wlNames.delete(id);
        whitelist = wlLobby.filter(l => wlNames.has(l.id)).map(l => l.np);
        sendNotification(name + (on ? " is whitelisted" : " is off the whitelist"), false);
        return on;
    }
    const wlHere = () => wlLobby.filter(x => wlNames.has(x.id) && __alive(x.np));
    // 0-1, synced by the game: _middleValue = grip, _indexValue = trigger. Not get_fingerValues: the bridge packs that struct
    // wrong (6 bytes, really 24) and the call would crash.
    const wlFinger = (np, side, name) => np.method("get_view").invoke().field("_fingerViews").value.get(side).field(name).value;   // side 0 = left
    // planks: RiggedPlank is made to be walked on, floats, never times out and can't be grabbed
    const wlPlanks = new Map();                                      // user id + hand -> { net, slot }; stays until they let go, so one grip is one plank
    let wlGone = [];
    function wlPlankDrop(key) {
        const d = wlPlanks.get(key);
        wlPlanks.delete(key);
        if (d.net) { d.until = Date.now() + 3000; d.ask = 0; wlGone.push(d); }
    }
    function wlPlankSpawn(key, hand) {
        const d = { net: null, slot: 214 };
        const used = new Set([...wlPlanks.values(), ...wlGone].map(x => x.slot));
        while (used.has(d.slot)) d.slot++;
        wlPlanks.set(key, d);
        if (d.slot > 255) return;
        const at = ui.read3(hand.method("get_position").invoke()), f = ui.read3(hand.method("get_forward").invoke()), l = Math.hypot(f[0], f[2]) || 1;
        // 2.4 m long, from its origin toward its own -x: turn that way they point, hand over the middle, top just under the hand
        const net = spawnNetworkPrefab("RiggedPlank", ui.vec3(at[0] - f[0] / l * 1.2, at[1] - 0.09, at[2] - f[2] / l * 1.2),
            Quaternion.method("Euler", 3).invoke(0, Math.atan2(f[2], -f[0]) * 180 / Math.PI, 0));
        if (__ok(net)) { d.net = net; __hold(d.slot, net); }
    }
    function wlPlankTick() {
        const here = wlHere(), keep = new Set();
        for (const x of here) {
            for (const side of [0, 1]) {
                const key = x.id + side, had = wlPlanks.has(key);
                if (wlFinger(x.np, side, "_middleValue") < (had ? 0.35 : 0.6)) continue;
                keep.add(key);
                if (!had) wlPlankSpawn(key, x.np.field(side ? "handRight" : "handLeft").value);
            }
        }
        [...wlPlanks.keys()].forEach(k => { if (!keep.has(k)) wlPlankDrop(k); });
        wlGone = netDrop(wlGone);
    }
    function wlPlanksOff() { [...wlPlanks.keys()].forEach(wlPlankDrop); wlGone = netDrop(wlGone); }
    // guns: right grip + trigger, aimed by their right hand. [mod, seconds between shots, tooltip, what it does]
    const WL_GUNS = [
        ["Whitelist Teleport Gun", 0.5, "they teleport to where they aim", s => s.np.method("RPC_Teleport").invoke(s.pos)],
        ["Whitelist Explosion Gun", 0.3, "spawns the boom picked in Effects", s => acCls("ExplosionManager").method("RPC_SpawnExplosion").invoke(getCurrentRunnerSafe(), boomIdx, s.pos, dmgSrc(), __rpcInfo())],
        ["Whitelist Fire Gun", 0.3, "sets fire", s => acCls("FireManager").method("get_instance").invoke().method("RPC_IgniteAt").invoke(s.pos, acCls("DamageSourceInfo").method("get_LocalPlayer").invoke(), 5, 0, 3, 10)],
        ["Whitelist Fling Gun", 0.3, "launches the player or item they hit", s => {
            const np = getComponentInParent(s.col, NetPlayer);
            if (__ok(np)) { if (!np.handle.equals(s.np.handle)) np.method("RPC_AddForce", 1).invoke(ui.vec3(0, 500, 0)); return; }
            const g = getComponentInParent(s.col, GBOClass);
            if (__ok(g)) g.method("RPC_AddExternalForce").invoke(ui.vec3(0, 500, 0), 2);
        }],
        ["Whitelist Rainbow Gun", 0.2, "random color on the player they hit", s => {
            const np = getComponentInParent(s.col, NetPlayer);
            if (__ok(np)) np.method("RPC_SetColorHSV").invoke(5.0, Math.random(), 1.0, 1.0);
        }],
        ["Whitelist Shrink Gun", 0.5, "shrink ray blast", s => acCls("NetSessionRPCs").field("_instance").value.method("RPC_FireShrinkRay").invoke(s.pos, __rpcInfo())],
        ["Whitelist Mob Stun Gun", 0.3, "stuns the mob they hit for 10s", s => {
            const m = ["MobController", "Monsters.Monster"].map(n => getComponentInParent(s.col, acCls(n))).find(__ok);
            if (m) m.method("RPC_Stun").invoke(10.0);
        }],
        ["Whitelist Item Gun", 0.4, "spawns the item picked in Items", s => spawnItemPrefab(itemIDs[itemIndex], s.pos, identityQuaternion)],
        ["Whitelist Mob Gun", 1.5, "spawns the mob picked in Mobs", s => __spawnItem(Il2Cpp.string("mob_prefab/" + mobIDs[mobIndex]), s.pos, identityQuaternion, NULL)],
    ];
    const wlShots = new Map();                                       // mod + user id -> when they can shoot again
    function wlGun([name, delay, , fire]) {
        for (const x of wlHere()) {
            const key = name + x.id;
            if (time < (wlShots.get(key) || 0)) continue;
            if (wlFinger(x.np, 1, "_middleValue") < 0.6 || wlFinger(x.np, 1, "_indexValue") < 0.6) continue;
            wlShots.set(key, time + delay);
            const hand = x.np.field("handRight").value;
            const things = { thing: THING_LAYERS, both: THING_LAYERS | PLAYER_LAYERS }[GUN_KIND[name]] || 0;
            const hit = __hit(ui.read3(hand.method("get_position").invoke()), ui.read3(hand.method("get_forward").invoke()), 200, things);
            if (!hit) continue;
            try { fire({ np: x.np, pos: hit.method("get_point").invoke(), col: hit.method("get_collider").invoke() }); } catch (e) { __modErr(name, e); }
        }
    }
    // --- pets: the server owns the real list. These are only added to this client's copy, and their ids aren't GUIDs, so
    // the game never asks the server about them. The game drops them whenever it reloads the list, so they get put back. ---
    const petsState = () => acCls("App").method("get_state").invoke().method("get_user").invoke().method("get_pets").invoke();
    let petList = null, petNext = 0;
    function allPets() {                                             // every species in every rarity it has a look for
        if (petList) return petList;
        const values = n => acCls(n).fields.filter(f => f.isStatic).map(f => f.value);
        const sheet = acCls("PetDataSheet").method("get_instance").invoke(), names = acCls("PetRarityNames").method("Get");
        const tiers = values("PetRarity").map(t => ({ t, name: names.invoke(t).content })), species = values("PetSpeciesID"), out = [];
        acCls("PetPassives").method("get_all").invoke();             // makes sure the list below is filled in
        const passives = acCls("PetPassives").field("ALL").value;
        for (let i = 0; i < species.length; i++) {
            const pet = sheet.method("GetBySpeciesID").invoke(species[i]);
            if (!pet || pet.isNull()) continue;
            const itemID = pet.field("itemID").value.content;
            tiers.forEach((t, r) => {
                const look = pet.method("GetVariant", 1).invoke(t.t);
                if (!look || look.isNull()) return;
                const passive = passives.length ? passives.get(out.length % passives.length).field("id").value.content : "";
                out.push({ id: "mod_pet_" + i + "_" + r, itemID, rarity: t.name, r, eye: out.length % 6, passive });
            });
        }
        if (out.length) petList = out;
        return out;
    }
    function addPet(pet) {
        const Api = acCls("API.ApiUserPet"), off = f => Api.field(f).offset - Il2Cpp.Object.headerSize;
        const box = Il2Cpp.array(Api, 1), p = box.elements.handle, pin = __pin(box.object);
        try {
            p.add(off("id")).writePointer(Il2Cpp.string(pet.id).handle);
            p.add(off("speciesID")).writePointer(Il2Cpp.string(pet.itemID).handle);
            p.add(off("rarity")).writePointer(Il2Cpp.string(pet.rarity).handle);
            p.add(off("eyeShape")).writeS32(pet.eye);
            p.add(off("passiveID")).writePointer(Il2Cpp.string(pet.passive).handle);
            const act = acCls("AddMintedPetAction").alloc();
            act.method(".ctor", 4).invoke(new Il2Cpp.ValueType(p, Api.type), 0, ptr(0), ptr(0));   // 0 = not summoned; no resolver = the game's own
            runAction(act);
        } finally { pin.free(); }
    }
    const hasPet = (st, id) => st.method("get_all").invoke().method("ContainsKey").invoke(Il2Cpp.string(id));
    function petsTick() {
        if (Date.now() < petNext) return;
        petNext = Date.now() + 500;
        const st = petsState();
        if (!st.method("get_isReady").invoke()) return;              // still loading the real list
        const missing = allPets().filter(p => !hasPet(st, p.id));
        missing.slice(0, 12).forEach(addPet);                        // a few at a time, each one redraws the pet machine
        if (missing.length && missing.length <= 12) { console.log("[pets] added all " + petList.length); sendNotification("all " + petList.length + " pets are in your pet machine", false); }
    }
    function summonRarePet() {
        const st = petsState(), best = allPets().filter(p => p.r === Math.max(...petList.map(x => x.r)));
        if (!st.method("get_isReady").invoke() || !best.length) { sendNotification("pets aren't loaded yet, try again in a bit", false); return; }
        const pick = best[randInt(0, best.length - 1)];
        if (!hasPet(st, pick.id)) addPet(pick);
        petSummon = { pick, until: Date.now() + 5000 };              // the add lands a frame later
    }
    let petSummon = null;
    function petSummonTick() {
        const { pick, until } = petSummon, st = petsState();
        if (!hasPet(st, pick.id)) { if (Date.now() > until) { petSummon = null; sendNotification("the pet didn't load", false); } return; }
        petSummon = null;
        const Sum = acCls("PetSummoner"), pet = st.method("get_all").invoke().method("get_Item").invoke(Il2Cpp.string(pick.id));
        const ok = Sum.method("TrySummon", 7).invoke(Sum.method("ResolveChassis").invoke(), pet, leftHandTransform.method("get_position").invoke(), identityQuaternion, zeroVector, zeroVector, 0);
        console.log("[pets] summon " + pick.rarity + " " + pick.itemID + ": " + ok);
        sendNotification(ok ? pick.rarity + " pet summoned" : "couldn't summon it here", false);
    }
    function spawnGiveawayBag() {
        try {
            const spawnPos = leftHandTransform.method("get_position").invoke();
            const bagIDs = ["item_backpack_large_clover", "item_backpack_large_basketball", "item_backpack_large_base"];
            const bagResult = spawnItemPrefab(bagIDs[randInt(0, bagIDs.length - 1)], spawnPos, identityQuaternion);
            if (!bagResult || bagResult.isNull()) return null;
            const bagGBO = __gen(bagResult, "GetComponent", 1, GBOClass).invoke();
            if (bagGBO && !bagGBO.isNull()) {
                bagGBO.method("set_scaleModifier").invoke(randInt(-50, 50));
                bagGBO.method("set_colorHue").invoke(randInt(-127, 127));
                bagGBO.method("set_colorSaturation").invoke(randInt(-20, 127));
            }
            const bagContainer = getContainerComponent(bagResult);
            if (!bagContainer || bagContainer.isNull()) return null;
            setContainerCapacity(bagContainer, GIVEAWAY_BAG_ITEM_LIMIT);
            setContainerOpen(bagContainer, true);
            const insertedCount = fillContainerWithItems(bagContainer, spawnPos, GIVEAWAY_BAG_ITEM_LIMIT, () => itemIDs[randInt(0, itemIDs.length - 1)]);
            setContainerCapacity(bagContainer, GIVEAWAY_BAG_ITEM_LIMIT);
            setContainerOpen(bagContainer, false);
            return { netObj: bagResult, container: bagContainer, insertedCount };
        } catch (e) {
            console.error("spawnGiveawayBag error: " + e);
            return null;
        }
    }
    function despawnNetworkThing(obj) {
        if (!obj || obj.isNull()) return;
        try {
            let netObj = getNetworkObjectSafe(obj) || obj;
            const runner = netObj.method("get_Runner").invoke();
            if (runner && !runner.isNull()) runner.method("Despawn").invoke(netObj);
        } catch (_) { }
    }
    function detachAndRestoreObject(obj) {
        if (!obj || obj.isNull()) return;
        try {
            const tf = obj.method("get_transform").invoke();
            tf.method("SetParent", 2).invoke(NULL, true);
        } catch (_) { }
        try {
            const rb = __gen(obj, "GetComponent", 1, Rigidbody).invoke();
            if (rb && !rb.isNull()) {
                rb.method("set_isKinematic").invoke(false);
                try { rb.method("WakeUp").invoke(); } catch (_) { }
            }
        } catch (_) { }
    }
    function releaseHeldObjects(list, shouldDespawn = false) {
        if (!list) return;
        for (const entry of list) {
            const obj = entry?.obj ?? entry;
            try {
                detachAndRestoreObject(obj);
                if (shouldDespawn) despawnNetworkThing(obj);
            } catch (_) { }
        }
        list.length = 0;
    }
    function clearFollowedPrefab() {
        try { despawnNetworkThing(followedPrefabObject); } catch (_) { }
        followedPrefabObject = null;
        followedPrefabTransform = null;
        followedPrefabName = "";
    }
    function getRightHandFollowPosition(zOffset = 0.0) {
        const handPos = rightHandTransform.method("get_position").invoke();
        if (!zOffset) return handPos;
        const handForward = rightHandTransform.method("get_forward").invoke();
        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
        return Vector3.method("op_Addition", 2).invoke(handPos, offset);
    }
    function updateFollowedPrefabByName(name, zOffset = 0.0) {
        if (!name) return;
        if (!followedPrefabObject || followedPrefabObject.isNull() || followedPrefabName !== name) {
            clearFollowedPrefab();
            const spawnPos = getRightHandFollowPosition(zOffset);
            const spawnRot = rightHandTransform.method("get_rotation").invoke();
            followedPrefabObject = spawnNetworkPrefab(name, spawnPos, spawnRot);
            if (!followedPrefabObject || followedPrefabObject.isNull()) return;
            followedPrefabName = name;
            try { followedPrefabObject.method("RequestStateAuthority").invoke(); } catch (_) { }
            try {
                const go = followedPrefabObject.method("get_gameObject").invoke();
                followedPrefabTransform = go && !go.isNull() ? go.method("get_transform").invoke() : null;
            } catch (_) {
                followedPrefabTransform = null;
            }
        }
        if (followedPrefabTransform && !followedPrefabTransform.isNull()) {
            followedPrefabTransform.method("set_position").invoke(getRightHandFollowPosition(zOffset));
            followedPrefabTransform.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
        }
    }
    function updateFollowedPrefab() {
        updateFollowedPrefabByName(prefabList[prefabIndex]);
    }
    let followedMobRetry = 0;
    function clearFollowedMob() {
        try { despawnNetworkThing(followedMobObject); } catch (_) { }
        followedMobObject = null;
        followedMobTransform = null;
        followedMobName = "";
    }
    function findClosestMobToPosition(position, preferredName = null) {
        try {
            if (!MobControllerBase) return null;
            const allMobs = __scan(MobControllerBase);
            let nearest = null;
            let nearestDist = Number.MAX_SAFE_INTEGER;
            for (let i = 0; i < allMobs.length; i++) {
                const mob = allMobs.get(i);
                if (!mob || mob.handle.isNull()) continue;
                if (preferredName) {
                    try {
                        const className = mob.class.name || "";
                        const objName = mob.method("get_name").invoke().toString();
                        if (!className.includes(preferredName) && !objName.includes(preferredName)) continue;
                    } catch (_) { }
                }
                const mobPos = getTransform(mob).method("get_position").invoke();
                const dist = Vector3.method("Distance").invoke(position, mobPos);
                if (dist < nearestDist) {
                    nearestDist = dist;
                    nearest = mob;
                }
            }
            return nearest;
        } catch (_) {
            return null;
        }
    }
    function updateFollowedMob() {
        updateFollowedMobWithOffset(0.0);
    }
    function updateFollowedMobWithOffset(zOffset = 0.0) {
        const name = mobIDs[mobIndex];
        if (!name) return;
        if (!__alive(followedMobObject) || followedMobName !== name) {
            followedMobObject = __alive(followedMobObject) ? followedMobObject : null;
            clearFollowedMob();
            if (time < followedMobRetry) return;
            followedMobRetry = time + 1;
            const spawnPos = getRightHandFollowPosition(zOffset);
            const spawnRot = rightHandTransform.method("get_rotation").invoke();
            const spawned = spawnMobAtPos(name, spawnPos, spawnRot);
            if (spawned && spawned !== true && !spawned.isNull()) {
                followedMobObject = spawned;
            } 
            if (!followedMobObject || followedMobObject.isNull()) return;
            followedMobName = name;
            followedMobTransform = getTransform(followedMobObject);
        }
        if (followedMobTransform && !followedMobTransform.isNull()) {
            followedMobTransform.method("set_position").invoke(getRightHandFollowPosition(zOffset));
            followedMobTransform.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
        }
    }
    let cachedSpawnPrefabName = "";
    let lastSpawnSearchTime = 0;
    function spawnNetworkPrefab(prefabName, pos, rot) {
        try {
            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
            if (!runner || runner.isNull())
                return null;
            const sources = runner.field("_config").value.field("PrefabTable").value.field("_sources").value;
            const count = sources.method("get_Count").invoke();
            for (let i = __prefabIndex(sources, count, prefabName); i >= 0; i = -1) {
                try {
                    const source = sources.method("get_Item").invoke(i);
                    {
                        const no = source.method("WaitForResult").invoke();
                        if (!no || no.isNull())
                            return null;
                        const makeZeroForType = (type) => {
                            if (type.class.isEnum || type.isPrimitive)
                                return 0;
                            if (!type.class.isValueType)
                                return NULL;
                            const fields = type.class.fields.filter(f => !f.isStatic);
                            if (fields.length === 0)
                                return 0;
                            return fields.map(f => makeZeroForType(f.type));
                        };
                        const buildNullableArg = (nullableType, hasValue, value) => {
                            const fields = nullableType.class.fields.filter(f => !f.isStatic);
                            return fields.map(f => {
                                const lname = f.name.toLowerCase();
                                if (lname.includes("hasvalue"))
                                    return hasValue ? 1 : 0;
                                if (lname === "value")
                                    return hasValue ? value : makeZeroForType(f.type);
                                return makeZeroForType(f.type);
                            });
                        };
                        const normalizeValue = (type, value) => {
                            if (typeof value === "boolean")
                                return value ? 1 : 0;
                            if (value instanceof Il2Cpp.ValueType) {
                                const fields = type.class.fields.filter(f => !f.isStatic);
                                if (fields.length === 0)
                                    return 0;
                                return fields.map(f => normalizeValue(f.type, f.bind(value).value));
                            }
                            if (Array.isArray(value))
                                return value.map(v => normalizeValue(type, v));
                            return value;
                        };
                        const buildNullableFromValueType = (nullableType, valueType) => {
                            return buildNullableArg(nullableType, true, normalizeValue(valueType.type, valueType));
                        };
                        let spawnMethod = null;
                        for (const m of runner.method("Spawn").overloads()) {
                            if (m.parameterCount !== 6 || m.isGeneric)
                                continue;
                            const p = m.parameters;
                            if (p[0].type.name.includes("Fusion.NetworkObject") &&
                                p[1].type.name.startsWith("System.Nullable") && p[1].type.name.includes("Vector3") &&
                                p[2].type.name.startsWith("System.Nullable") && p[2].type.name.includes("Quaternion") &&
                                p[3].type.name.startsWith("System.Nullable") && p[3].type.name.includes("PlayerRef") &&
                                p[4].type.name.includes("OnBeforeSpawned") &&
                                p[5].type.name.includes("NetworkSpawnFlags")) {
                                spawnMethod = m;
                                break;
                            }
                        }
                        if (!spawnMethod)
                            return null;
                        const posArg = buildNullableFromValueType(spawnMethod.parameters[1].type, pos);
                        const rotArg = buildNullableFromValueType(spawnMethod.parameters[2].type, rot);
                        const authArg = buildNullableArg(spawnMethod.parameters[3].type, false, makeZeroForType(spawnMethod.parameters[3].type));
                        const onBeforeArg = spawnMethod.parameters[4].type.class.isValueType ? makeZeroForType(spawnMethod.parameters[4].type) : NULL;
                        return spawnMethod.bind(runner).invoke(no, posArg, rotArg, authArg, onBeforeArg, 0);
                    }
                }
                catch (_) { }
            }
        }
        catch (e) {
            console.error("spawnNetworkPrefab error: " + e);
        }
        return null;
    }
    function kickPlayer(player) {
        const PrefabGenerator = AssemblyCSharp.class("AnimalCompany.NetSessionRPCs");
        const netinst = PrefabGenerator.field("_instance").value;
        if (!netinst)
            return null;
        const kickplr = PrefabGenerator.method("KickPlayer");
        if (!kickplr)
            return null;
        const rpckickplr = netinst.method("RPC_KickPlayer");
        if (!rpckickplr)
            return null;
        const plruserID = player.field("_userID").value;
        if (!plruserID)
            return null;
        const playerRef = player.method("get_Object").invoke()
            .method("get_InputAuthority").invoke();
        rpckickplr.invoke(playerRef);
        const playerRefInt = playerRef.field("_val").value;
        kickplr.invoke(playerRefInt);
    }
    function getRightFingers(rig) {
        try {
            const view = rig.method("get_view").invoke();
            if (!view || view.isNull())
                return null;
            const fingerViews = view.field("_fingerViews").value;
            if (!fingerViews || fingerViews.isNull() || fingerViews.length < 2)
                return null;
            return fingerViews.get(1);
        }
        catch (_) {
            return null;
        }
    }
    function world2Player(position) {
        position = Vector3.method("op_Subtraction", 2).invoke(position, getTransform(bodyCollider).method("get_position").invoke());
        position = Vector3.method("op_Addition", 2).invoke(position, getTransform(GTPlayer).method("get_position").invoke());
        return position;
    }
    function teleportPlayer(position) {
        const player = NetPlayer.method("get_localPlayer").invoke();
        if (!player)
            return;
        player.method("RPC_Teleport").invoke(world2Player(position));
    }
    function sendNotification(text = "", requiresReload = true, clearTime = 5) {
        const isOld = (currentNotification == text);
        notifactionResetTime = time + clearTime;
        currentNotification = text;
        if (requiresReload && !isOld)
            reloadMenu();
    }
    function applyTheme(name, background, text, button, pressed = null) {
        bgColor = background;
        textColor = text;
        buttonColor = button;
        if (pressed) buttonPressedColor = pressed;
        sendNotification("Theme: " + name, true, 2);
    }
    function trySetMasterClient() {
        try {
            const localNetPlayer = getLocalNetPlayer();
            if (!localNetPlayer || localNetPlayer.isNull()) {
                sendNotification("Local player not found.", false);
                return false;
            }
            const localPlayerRef = localNetPlayer.method("get_Object").invoke().method("get_InputAuthority").invoke();
            const runner = SFXManager.field("_instance").value.method("get__currentRunner").invoke();
            if (!runner || runner.isNull()) {
                sendNotification("Runner not found.", false);
                return false;
            }

            const attempts = [
                () => runner.method("SetMasterClient").invoke(localPlayerRef),
                () => runner.method("RPC_SetMasterClient").invoke(localPlayerRef),
                () => runner.method("SetHost").invoke(localPlayerRef),
                () => runner.method("SetSharedModeMasterClient").invoke(localPlayerRef),
                () => {
                    const sessionManager = NManager.method("get_instance").invoke();
                    return sessionManager.method("SetMasterClient").invoke(localPlayerRef);
                },
                () => {
                    const sessionManager = NManager.method("get_instance").invoke();
                    return sessionManager.method("RPC_SetMasterClient").invoke(localPlayerRef);
                },
                () => {
                    const sessionManager = NManager.method("get_instance").invoke();
                    return sessionManager.method("SetHost").invoke(localPlayerRef);
                }
            ];

            for (const attempt of attempts) {
                try {
                    attempt();
                    sendNotification("Tried to set you as masterclient.", false, 2);
                    return true;
                } catch (_) { }
            }
        } catch (_) { }

        sendNotification("No masterclient setter found in this build.", false, 2.5);
        return false;
    }
    function createObject(pos = zeroVector, rot = identityQuaternion, scale = oneVector, primitiveType = 3, colorArr = [1, 1, 1, 1], parent = null, enableCollider = false) {
        const obj = GameObject.method("CreatePrimitive").invoke(primitiveType);
        const renderer = getComponent(obj, Renderer);
        if (colorArr[3] == 0) {
            renderer.method("set_enabled").invoke(false);
        }
        else {
            const material = renderer.method("get_material").invoke();
            material.method("set_shader").invoke(UberShader);
            material.method("set_color").invoke(colorArr);
        }
        const col = getComponent(obj, Collider);
        if (!col.isNull()) {
            if (enableCollider) {
                col.method("set_enabled").invoke(true);
                col.method("set_isTrigger").invoke(false);
            }
            else {
                col.method("set_isTrigger").invoke(true);
            }
        }
        const transform = getTransform(obj);
        if (parent != null)
            transform.method("SetParent", 2).invoke(parent, false);
        transform.method("set_position").invoke(pos);
        transform.method("set_rotation").invoke(rot);
        transform.method("set_localScale").invoke(scale);
        return obj;
    }
    function renderMenuText(canvasObject, text = "", color = [1, 1, 1, 1], pos = zeroVector, size = oneVector) {
        const title = addComponent(createObject(zeroVector, identityQuaternion, oneVector, 3, [0, 0, 0, 0], getTransform(canvasObject)), Text);
        title.method("set_text").invoke(Il2Cpp.string(text));
        title.method("set_font").invoke(arial);
        title.method("set_fontSize").invoke(1);
        title.method("set_color").invoke(color);
        title.method("set_fontStyle").invoke(2);
        title.method("set_alignment").invoke(4);
        title.method("set_resizeTextForBestFit").invoke(true);
        title.method("set_resizeTextMinSize").invoke(0);
        const rectTransform = getComponent(title, RectTransform);
        rectTransform.method("set_sizeDelta").invoke(size);
        rectTransform.method("set_position").invoke(pos);
        rectTransform.method("set_rotation").invoke(Quaternion.method("Euler").invoke(180.0, 90.0, 90.0));
    }
    function updateButtonColor(button, buttonData) {
        const renderer = getComponent(button, Renderer);
        if (!renderer)
            return;
        const material = renderer.method("get_material").invoke();
        material.method("set_color").invoke(buttonData.enabled ? buttonPressedColor : buttonColor);
    }
    function reloadMenu() {
        menuDirty = true;
    }
    let gunLocked = false;
    let lockTarget = null;
    let GunPointer = null;
    let GunLine = null;
    function renderMenu() {
        menu = createObject(zeroVector, identityQuaternion, [0.1, 0.3, 0.3825], 3, [0, 0, 0, 0]);
        Destroy(getComponent(menu, BoxCollider));
        const menuBackground = createObject([0.1, 0, 0], identityQuaternion, [0.1, 1, 1], 3, bgColor, getTransform(menu));
        Destroy(getComponent(menuBackground, BoxCollider));
        const canvasObject = createObject(zeroVector, identityQuaternion, oneVector, 3, [0, 0, 0, 0], getTransform(menu));
        const canvas = addComponent(canvasObject, Canvas);
        Destroy(getComponent(canvasObject, BoxCollider));
        const canvasScaler = addComponent(canvasObject, CanvasScaler);
        addComponent(canvasObject, GraphicRaycaster);
        canvas.method("set_renderMode").invoke(2);
        canvasScaler.method("set_dynamicPixelsPerUnit").invoke(1000.0);
        renderMenuText(canvasObject, menuName + ` [${currentPage + 1}]`, textColor, [0.11, 0, 0.175], [1, 0.1]);
        if (time > notifactionResetTime)
            currentNotification = "";
        renderMenuText(canvasObject, currentNotification, textColor, [0.11, 0, 0.275], [1, 0.1]);
        const disconnectButton = createObject([0.1, 0.0, 0.225], identityQuaternion, [0.09, 0.9, 0.08], 3, buttonColor, getTransform(menu), true);
        disconnectButton.method("set_name").invoke(Il2Cpp.string("@Disconnect"));
        addComponent(disconnectButton, GorillaReportButton);
        getComponent(disconnectButton, BoxCollider).method("set_isTrigger").invoke(true);
        renderMenuText(canvasObject, "Disconnect", textColor, [0.11, 0, 0.225], [1, 0.1]);
        const returnButton = createObject([0.1, -0.175, -0.225], identityQuaternion, [0.09, 0.09, 0.09], 3, buttonColor, getTransform(menu));
        returnButton.method("set_name").invoke(Il2Cpp.string("@GlobalReturn"));
        addComponent(returnButton, GorillaReportButton);
        getComponent(returnButton, BoxCollider).method("set_isTrigger").invoke(true);
        renderMenuText(canvasObject, "<", textColor, [0.11, -0.175, -0.225], [1, 0.1]);
        {
            const pageButton = createObject([0.1, 0.2, 0], identityQuaternion, [0.09, 0.2, 0.9], 3, buttonColor, getTransform(menu));
            pageButton.method("set_name").invoke(Il2Cpp.string("@PreviousPage"));
            addComponent(pageButton, GorillaReportButton);
            getComponent(pageButton, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, "<", textColor, [0.11, 0.2, 0], [1, 0.1]);
        }
        {
            const pageButton = createObject([0.1, -0.2, 0], identityQuaternion, [0.09, 0.2, 0.9], 3, buttonColor, getTransform(menu));
            pageButton.method("set_name").invoke(Il2Cpp.string("@NextPage"));
            addComponent(pageButton, GorillaReportButton);
            getComponent(pageButton, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, ">", textColor, [0.11, -0.2, 0], [1, 0.1]);
        }
        let i = 0;
        const targetMods = buttons[currentCategory].slice(currentPage * 8, (currentPage * 8) + 8);
        targetMods.forEach((buttonData) => {
            const button = createObject([0.105, 0, 0.13 - (i * 0.04)], identityQuaternion, [0.09, 0.9, 0.08], 3, buttonColor, getTransform(menu));
            button.method("set_name").invoke(Il2Cpp.string("@" + buttonData.buttonText));
            addComponent(button, GorillaReportButton);
            getComponent(button, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, buttonData.buttonText, textColor, [0.11, 0, 0.13 - (i * 0.04)], [1, 0.1]);
            updateButtonColor(button, buttonData);
            i++;
        });
        getTransform(menu).method("set_localScale").invoke(Vector3.method("op_Multiply").invoke(Vector3.method("op_Multiply").invoke(getTransform(menu).method("get_localScale").invoke(), GTPlayer.field("<playerScale>k__BackingField").value), menuscale));
        recenterMenu();
    }
    function renderReference() {
        if (righthand) {
            reference = createObject(zeroVector, identityQuaternion, [0.01, 0.01, 0.01], 0, bgColor, leftHandTransform);
        }
        else {
            reference = createObject(zeroVector, identityQuaternion, [0.01, 0.01, 0.01], 0, bgColor, rightHandTransform);
        }
        referenceCollider = getComponent(reference, Collider);
        getTransform(reference).method("set_localPosition").invoke([0.01, -0.117, 0.05]);
        reference.method("set_layer").invoke(2);
        addComponent(reference, Rigidbody).method("set_isKinematic").invoke(true);
    }
    function renderGun(overrideLayerMask = null) {
        const StartPosition = rightHandTransform.method("get_position").invoke();
        const Direction = rightHandTransform.method("get_forward").invoke();
        const DirectionDivided = Vector3.method("op_Division").invoke(Direction, 4);
        const rayStartPosition = Vector3.method("op_Addition").invoke(StartPosition, DirectionDivided);
        const layerMask = overrideLayerMask || -3180559;
        //const layerMask = ~(1 << 7); it works to block some colliders but not all (selling machine)
        const hits = Physics.method("RaycastAll", 4).invoke(rayStartPosition, Direction, 512.0, layerMask);
        let finalDistance = Infinity;
        let finalRay = null;
        for (const hit of hits) {
            const distance = Vector3.method("Distance").invoke(hit.method("get_point").invoke(), StartPosition);
            if (distance < finalDistance) {
                finalRay = hit;
                finalDistance = distance;
            }
        }
        let EndPosition;
        if (gunLocked) {
            EndPosition = getTransform(lockTarget).method("get_position").invoke();
        }
        else {
            EndPosition = finalRay.method("get_point").invoke();
        }
        if (Vector3.method("op_Equality").invoke(EndPosition, zeroVector)) {
            const farDirection = Vector3.method("op_Multiply").invoke(Direction, 512);
            EndPosition = Vector3.method("op_Addition").invoke(StartPosition, farDirection);
        }
        if (GunPointer == null) {
            GunPointer = createObject(EndPosition, identityQuaternion, [0.1, 0.1, 0.1], 0, [1, 1, 1, 1]);
        }
        GunPointer.method("SetActive").invoke(true);
        const pointerTransform = getTransform(GunPointer);
        pointerTransform.method("set_position").invoke(EndPosition);
        const PointerRenderer = getComponent(GunPointer, Renderer);
        const material = PointerRenderer.method("get_material").invoke();
        material.method("set_shader").invoke(TextShader);
        const pointerColor = (gunLocked || rightTrigger) ? buttonPressedColor : buttonColor;
        material.method("set_color").invoke(pointerColor);
        const collider = getComponent(GunPointer, Collider);
        if (collider != null) {
            Destroy(collider);
        }
        if (GunLine == null) {
            const lineObj = createObject(zeroVector, identityQuaternion, oneVector, 0, [0, 0, 0, 0]);
            GunLine = addComponent(lineObj, LineRenderer);
        }
        else {
            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(true);
        }
        const lineMaterial = GunLine.method("get_material").invoke();
        lineMaterial.method("set_shader").invoke(TextShader);
        GunLine.method("set_startColor").invoke(gunColor);
        GunLine.method("set_endColor").invoke(gunColor);
        const lineWidth = 0.025;
        GunLine.method("set_startWidth").invoke(lineWidth);
        GunLine.method("set_endWidth").invoke(lineWidth);
        GunLine.method("set_positionCount").invoke(2);
        GunLine.method("set_useWorldSpace").invoke(true);
        //GunLine.method("set_numCapVertices").invoke(10);
        GunLine.method("SetPosition").invoke(0, StartPosition);
        GunLine.method("SetPosition").invoke(1, EndPosition);
        if (rightTrigger || gunLocked) {
            const Step = 10;
            GunLine.method("set_positionCount").invoke(Step);
            GunLine.method("SetPosition").invoke(0, StartPosition);
            for (let i = 1; i < (Step - 1); i++) {
                const t = i / (Step - 1);
                const Position = Vector3.method("Lerp").invoke(StartPosition, EndPosition, t);
                const randomValue = Math.random();
                let offset = zeroVector;
                if (randomValue > 0.75) {
                    offset = [
                        (Math.random() * 0.2) - 0.1,
                        (Math.random() * 0.2) - 0.1,
                        (Math.random() * 0.2) - 0.1
                    ];
                }
                const finalPosition = Vector3.method("op_Addition").invoke(Position, offset);
                GunLine.method("SetPosition").invoke(i, finalPosition);
            }
            GunLine.method("SetPosition").invoke(Step - 1, EndPosition);
        }
        return { ray: finalRay, gunPointer: GunPointer };
    }
    function recenterMenu() {
        const menuTransform = getTransform(menu);
        let targetPos, targetRot;
        if (righthand) {
            targetPos = rightHandTransform.method("get_position").invoke();
            targetRot = rightHandTransform.method("get_rotation").invoke();
            if (!cached180Rot) cached180Rot = Quaternion.method("Euler").invoke(0, 0, 180);
            targetRot = Quaternion.method("op_Multiply", 2).invoke(targetRot, cached180Rot);
        }
        else {
            targetPos = leftHandTransform.method("get_position").invoke();
            targetRot = leftHandTransform.method("get_rotation").invoke();
        }
        if (LerpMenu) {
            const menuPos = menuTransform.method("get_position").invoke();
            const distance = Vector3.method("Distance", 2).invoke(menuPos, zeroVector);
            if (distance < 1) {
                menuTransform.method("set_position").invoke(targetPos);
                menuTransform.method("set_rotation").invoke(targetRot);
            }
            else {
                menuTransform.method("set_position").invoke(Vector3.method("Lerp", 3).invoke(menuPos, targetPos, deltaTime * 15));
                menuTransform.method("set_rotation").invoke(Quaternion.method("Slerp", 3).invoke(menuTransform.method("get_rotation").invoke(), targetRot, deltaTime * 15));
            }
        }
        else {
            menuTransform.method("set_position").invoke(targetPos);
            menuTransform.method("set_rotation").invoke(targetRot);
        }
    }
    class ButtonInfo {
        constructor(config) {
            this.buttonText = config.buttonText;
            this.method = config.method;
            this.enableMethod = config.enableMethod;
            this.disableMethod = config.disableMethod;
            this.isTogglable = config.isTogglable ?? true;
            this.toolTip = config.toolTip ?? null;
            this.enabled = config.enabled ?? false;
        }
    }
    const buttons = [
        [
            new ButtonInfo({
                buttonText: "Settings",
                method: () => { currentCategory = 2; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens settings."
            }),
            new ButtonInfo({
                buttonText: "Movement mods",
                method: () => { currentCategory = 3; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the player mods category."
            }),
            new ButtonInfo({
                buttonText: "Player mods",
                method: () => { currentCategory = 4; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the movement mods category."
            }),
            new ButtonInfo({
                buttonText: "Other player mods",
                method: () => { currentCategory = 5; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the test category."
            }),
            new ButtonInfo({
                buttonText: "Item mods",
                method: () => { currentCategory = 6; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the item mods category."
            }),
            new ButtonInfo({
                buttonText: "Spawning",
                method: () => { currentCategory = 7; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Spawning category."
            }),
            new ButtonInfo({
                buttonText: "Gun mods",
                method: () => { currentCategory = 8; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the gun mods category."
            }),
            new ButtonInfo({
                buttonText: "Misc",
                method: () => { currentCategory = 9; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the misc category."
            }),
            new ButtonInfo({
                buttonText: "Prefab Stuff",
                method: () => { currentCategory = 11; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the prefab spawning category."
            }),
            new ButtonInfo({
                buttonText: "Themes",
                method: () => { currentCategory = 14; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the menu theme category."
            }),
            new ButtonInfo({
                    buttonText: "chatgpt dumpers",
                    method: () => { currentCategory = 12; currentPage = 0; },
                    isTogglable: false,
                    toolTip: "Opens the dumper category."
                }),
                new ButtonInfo({
                    buttonText: "test mods",
                    method: () => { currentCategory = 13; currentPage = 0; },
                    isTogglable: false,
                    toolTip: "Opens the testing category."
                }),
                new ButtonInfo({
                    buttonText: "soundboard?",
                    method: () => { currentCategory = 15; currentPage = 0; },
                    isTogglable: false,
                    toolTip: "Opens the soundboard category."
                }),
        ],
        [
            new ButtonInfo({
                buttonText: "Disconnect",
                method: () => {
                    const networkrunner = SFXManager.field("_instance").value.method("get__currentRunner").invoke();
                    const NManagerInst = NManager.method("get_instance").invoke();
                    NManagerInst.method("OnPlayerLeft").invoke(networkrunner, networkrunner.method("get_LocalPlayer").invoke());
                },
                isTogglable: false,
                toolTip: "Disconnects you from the room."
            }),
            new ButtonInfo({
                buttonText: "PreviousPage",
                method: () => {
                    const lastPage = Math.ceil(buttons[currentCategory].length / 8) - 1;
                    currentPage--;
                    if (currentPage < 0)
                        currentPage = lastPage;
                },
                isTogglable: false
            }),
            new ButtonInfo({
                buttonText: "NextPage",
                method: () => {
                    const lastPage = Math.ceil(buttons[currentCategory].length / 8) - 1;
                    currentPage++;
                    currentPage %= lastPage + 1;
                },
                isTogglable: false
            }),
            new ButtonInfo({
                buttonText: "GlobalReturn",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Settings",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Change Item ID",
                method: () => {
                    if (rightGrab) {
                        itemIndex--;
                    }
                    else {
                        itemIndex++;
                    }
                    itemIndex = ((itemIndex % itemIDs.length) + itemIDs.length) % itemIDs.length;
                    console.log(itemIDs[itemIndex]);
                    sendNotification("<color=grey>[</color><color=#8000ff>MENU</color><color=grey>]</color> " + "New item index: " + itemIDs[itemIndex], false);
                },
                isTogglable: false,
                toolTip: "Changes the item ID. Hold right grip to go down"
            }),
            new ButtonInfo({
                buttonText: "Change Mob ID",
                method: () => {
                    if (rightGrab) {
                        mobIndex--;
                    }
                    else {
                        mobIndex++;
                    }
                    mobIndex = ((mobIndex % mobIDs.length) + mobIDs.length) % mobIDs.length;
                    sendNotification("<color=grey>[</color><color=#8000ff>MENU</color><color=grey>]</color> Mob: " + mobIDs[mobIndex], false);
                },
                isTogglable: false,
                toolTip: "Changes the mob to spawn. Hold right grip to go back."
            }),
            new ButtonInfo({
    buttonText: "SFX: " + (sfxNameMap[sfxIndex] ?? sfxIndex),
    method: () => {
        // Move to the next ID in our specific list
        sfxListPointer = (sfxListPointer + 1) % sfxIDList.length;
        sfxIndex = sfxIDList[sfxListPointer]; // Update the actual ID used by the mods
        
        const currentName = sfxNameMap[sfxIndex];
        sendNotification("Selected SFX: " + currentName, false, 2);
        reloadMenu(); // Refresh to update the button name
    },
    isTogglable: false,
    toolTip: "Cycles through the specific SFX names from your list."
}),
new ButtonInfo({
    buttonText: "Cycle VFX: " + vfxNames[vfxSelectorIndex],
    method: () => {
        vfxSelectorIndex = (vfxSelectorIndex + 1) % vfxNames.length;
        const currentName = vfxNames[vfxSelectorIndex];
        vfxIndex = VFXTypes[currentName]; // Update the ID used by the guns
        sendNotification("Selected VFX: " + currentName, false, 3);
        reloadMenu(); // Refresh menu to show the new name on the button
    },
    isTogglable: false,
    toolTip: "Cycles through your provided VFX list by name."
}),
            new ButtonInfo({
                buttonText: "unlock all",
                method: () => {
                    if (!devModeHookSet) {
                        ItemVendingMachineView.method("RefreshItems").implementation = function () {
                            this.field("_devModeOn").value = true;
                            this.method("RefreshItems").invoke();
                        };
                        devModeHookSet = true;
                    }
                },
                disableMethod: () => {
                    ItemVendingMachineView.method("RefreshItems").implementation = null;
                    devModeHookSet = false;
                },
                isTogglable: true,
                toolTip: "Unlocks all items in the vending machine."
            }),
            new ButtonInfo({
                buttonText: "set masterclient",
                method: () => {
                    trySetMasterClient();
                },
                isTogglable: false,
                toolTip: "Tries to make you the lobby's master client."
            }),
            new ButtonInfo({
                buttonText: "Log Held Item Modifiers",
                method: () => { logHeldItemModifiers(); },
                isTogglable: false,
                toolTip: "Logs the held item's name, ID, hue, saturation, and scale to console."
            }),
            new ButtonInfo({
                buttonText: "Item Spawn Delay: " + getItemSpawnDelay(),
                method: () => { itemSpawnDelayIndex = cycleNumericSetting(ITEM_SPAWN_DELAY_VALUES, itemSpawnDelayIndex, "Item spawn delay"); },
                isTogglable: false,
                toolTip: "Cycles cooldown for item spawn launchers and quiver launcher."
            }),
            new ButtonInfo({
                buttonText: "Mob Spawn Delay: " + getMobSpawnDelay(),
                method: () => { mobSpawnDelayIndex = cycleNumericSetting(MOB_SPAWN_DELAY_VALUES, mobSpawnDelayIndex, "Mob spawn delay"); },
                isTogglable: false,
                toolTip: "Cycles cooldown for mob spawn buttons."
            }),
            new ButtonInfo({
                buttonText: "Prefab Spawn Delay: " + getPrefabSpawnDelay(),
                method: () => { prefabSpawnDelayIndex = cycleNumericSetting(PREFAB_SPAWN_DELAY_VALUES, prefabSpawnDelayIndex, "Prefab spawn delay"); },
                isTogglable: false,
                toolTip: "Cycles cooldown for prefab spawn and prefab gun buttons."
            }),
            new ButtonInfo({
                buttonText: "Gun Mod Delay: " + getGunModDelay(),
                method: () => { gunModDelayIndex = cycleNumericSetting(GUN_MOD_DELAY_VALUES, gunModDelayIndex, "Gun mod delay"); },
                isTogglable: false,
                toolTip: "Cycles cooldown for target gun-style mods."
            }),
            new ButtonInfo({
                buttonText: "Rapid Fire Delay: " + getRapidFireDelay(),
                method: () => { rapidFireDelayIndex = cycleNumericSetting(RAPID_FIRE_DELAY_VALUES, rapidFireDelayIndex, "Rapid fire delay"); },
                isTogglable: false,
                toolTip: "Cycles how fast the rapid fire mod repeats trigger use."
            }),
            new ButtonInfo({
                buttonText: "Delete Batch Size: " + getDeleteBatchSize(),
                method: () => { deleteBatchIndex = cycleNumericSetting(DELETE_BATCH_VALUES, deleteBatchIndex, "Delete batch size", ""); },
                isTogglable: false,
                toolTip: "Cycles how many prefabs get despawned per frame during staged delete-all."
            }),
            new ButtonInfo({
                buttonText: "Menu Scale: " + MENU_SCALE_VALUES[menuScaleIndex],
                method: () => {
                    menuScaleIndex = (menuScaleIndex + 1) % MENU_SCALE_VALUES.length;
                    menuscale = MENU_SCALE_VALUES[menuScaleIndex];
                    sendNotification("Menu scale: " + menuscale, false, 2);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Cycles the physical size of the menu."
            }),

            new ButtonInfo({
                buttonText: "dev menu",
                method: () => {
                    try {
                        const App = AssemblyCSharp.class("AnimalCompany.App");
                        const userState = App.method("get_state").invoke().method("get_user").invoke();
                        const prim = userState.method("get_isDeveloper").invoke();
                        prim.field("_value").value = true;
                    }
                    catch (e) { }
                    try {
                        const PlayerWatch = AssemblyCSharp.class("AnimalCompany.PlayerWatch");
                        const allWatches = PlayerWatch.field("_allWatches").value;
                        const enumerator = allWatches.method("GetEnumerator").invoke();
                        while (enumerator.method("MoveNext").invoke()) {
                            const watch = enumerator.method("get_Current").invoke();
                            if (watch.method("get_IsMine").invoke()) {
                                const dv = watch.field("_devMenuView").value;
                                if (dv && !dv.isNull()) {
                                    dv.method("get_gameObject").invoke().method("SetActive").invoke(true);
                                }
                                break;
                            }
                        }
                    }
                    catch (e) { }
                    try {
                        const paths = [
                            "LeftHand/WalkieTalkieWatch/PlayerWatchView/SizeRoot/WalkieWatchV3/Canvases/Adventure_Canvas/PlayerWatchSideMenu/Interface (Dev)",
                            "LeftHand/WalkieTalkieWatch/PlayerWatchView/SizeRoot/WalkieWatchV3/Canvases/Adventure_Canvas/SideMenu/Interface (Dev)",
                        ];
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (player && !player.isNull()) {
                            for (const path of paths) {
                                try {
                                    const t = getTransform(player).method("Find").invoke(Il2Cpp.string(path));
                                    if (t && !t.isNull()) {
                                        getComponent(t, Component).method("get_gameObject").invoke().method("SetActive").invoke(true);
                                    }
                                }
                                catch (_) { }
                            }
                        }
                    }
                    catch (e) { }
                },
                disableMethod: () => {
                    try {
                        const NLM = AssemblyCSharp.class("AnimalCompany.NetworkedLootManager");
                        const inst = findActiveObject(NLM);
                        if (inst && !inst.isNull())
                            inst.field("_isDeveloper").value = false;
                    }
                    catch (e) { }
                    try {
                        const App = AssemblyCSharp.class("AnimalCompany.App");
                        const userState = App.method("get_state").invoke().method("get_user").invoke();
                        userState.method("get_isDeveloper").invoke().field("_value").value = false;
                    }
                    catch (e) { }
                    try {
                        const PlayerWatch = AssemblyCSharp.class("AnimalCompany.PlayerWatch");
                        const allWatches = PlayerWatch.field("_allWatches").value;
                        const enumerator = allWatches.method("GetEnumerator").invoke();
                        while (enumerator.method("MoveNext").invoke()) {
                            const watch = enumerator.method("get_Current").invoke();
                            if (watch.method("get_IsMine").invoke()) {
                                const dv = watch.field("_devMenuView").value;
                                if (dv && !dv.isNull())
                                    dv.method("get_gameObject").invoke().method("SetActive").invoke(false);
                                break;
                            }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "hi"
            }),
            new ButtonInfo({
                buttonText: "Set Typed Name",
                method: () => {
                    const name = [...String(p.myName || "").trim()].slice(0, 16).join("");   // the synced name holds 16 characters
                    if (!name) { sendNotification("type a name first", false); return; }
                    const me = NetPlayer.method("get_localPlayer").invoke();
                    if (!__alive(me)) { sendNotification("join a room first", false); return; }
                    me.method("set_displayName").invoke(Il2Cpp.string(name));
                    sendNotification("Name set to " + name, false);
                },
                isTogglable: false,
                toolTip: "Sets your name to what you typed."
            }),
            new ButtonInfo({
                buttonText: "set name to hi",
                enableMethod: () => nameOnly("set name to hi"),
                method: () => keepName("hi"),
                disableMethod: nameBack,
                isTogglable: true,
                toolTip: "Sets your name to: hi"
            }),
            new ButtonInfo({
                buttonText: "set name to oxygen",
                enableMethod: () => nameOnly("set name to oxygen"),
                method: () => keepName("oxygen real"),
                disableMethod: nameBack,
                isTogglable: true,
                enabled: false,
                toolTip: "Sets your name to: oxygen real"
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Movement mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "TFly",
                method: () => {
                    if (!rightTrigger && !leftTrigger) return;
                    const rb = __gen(GTPlayer, "GetComponent", 1, Rigidbody).invoke();
                    if (!rb)
                        return;
                    if (rightTrigger) {
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const flyForce = Vector3.method("op_Multiply", 2).invoke(handForward, p.flySpeed * 0.8 * deltaTime);
                        rb.method("AddForce", 2).invoke(flyForce, 2);
                    }
                    if (leftTrigger) {
                        const handForward = leftHandTransform.method("get_forward").invoke();
                        const flyForce = Vector3.method("op_Multiply", 2).invoke(handForward, p.flySpeed * 0.8 * deltaTime);
                        rb.method("AddForce", 2).invoke(flyForce, 2);
                    }
                },
                isTogglable: true,
                toolTip: "Hold a trigger to push yourself where that hand points."
            }),
            new ButtonInfo({
                buttonText: "BFly",
                method: () => {
                    if (!rightSecondary) return;
                    const rb = __gen(GTPlayer, "GetComponent", 1, Rigidbody).invoke();
                    if (!rb)
                        return;
                    if (rightSecondary) {
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const flyForce = Vector3.method("op_Multiply", 2).invoke(handForward, p.flySpeed * 0.8 * deltaTime);
                        rb.method("AddForce", 2).invoke(flyForce, 2);
                    }

                },
                isTogglable: true,
                toolTip: "Hold B to push yourself where your right hand points."
            }),
            new ButtonInfo({
                    buttonText: "uhh flying",
                    isTogglable: true,
                    enableMethod: () => {
                        noclipFlyEnabled = true;
                        const rb = getComponent(GTPlayer, Rigidbody);
                        if (rb && !rb.isNull()) {
                            try {
                                preUhhFlyUseGravity = rb.method("get_useGravity").invoke();
                                preUhhFlyGravityValid = true;
                            } catch (_) {
                                preUhhFlyGravityValid = false;
                            }
                            rb.method("set_useGravity").invoke(false);
                            try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                            try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
                        }
                    },
                    disableMethod: () => {
                        noclipFlyEnabled = false;
                        const rb = getComponent(GTPlayer, Rigidbody);
                        if (rb && !rb.isNull()) {
                            rb.method("set_useGravity").invoke(preUhhFlyGravityValid ? preUhhFlyUseGravity : true);
                            try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                            try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
                        }
                    },
                    method: () => {
                        if (!noclipFlyEnabled) return;

                        try {
                            const rb = getComponent(GTPlayer, Rigidbody);
                            const tf = getTransform(GTPlayer);

                            // 1. Kill all momentum so you stay perfectly still when not moving
                            rb.method("set_linearVelocity").invoke(zeroVector);
                            rb.method("set_angularVelocity").invoke(zeroVector);

                            if (rightTrigger || leftTrigger) {
                                // 2. BOOST CHECK: If BOTH triggers are held, double the speed!
                                let currentMult = p.flySpeed;
                                if (rightTrigger && leftTrigger) currentMult *= 2.5;

                                // 3. Get direction
                                const hand = rightTrigger ? rightHandTransform : leftHandTransform;
                                const forward = hand.method("get_forward").invoke();

                                // 4. BIG MATH: Position += Forward * (Speed * DeltaTime)
                                // We use a larger multiplier here to make it feel 'snappy'
                                const moveStep = currentMult * deltaTime;
                                const moveAmount = Vector3.method("op_Multiply", 2).invoke(forward, moveStep);

                                const currentPos = tf.method("get_position").invoke();
                                const newPos = Vector3.method("op_Addition", 2).invoke(currentPos, moveAmount);

                                // 5. HARD SET POSITION
                                tf.method("set_position").invoke(newPos);
                            }
                        } catch (e) { }
                    },
                    toolTip: "Hold triggers to fly. Hold BOTH triggers for a massive speed boost."
                }),
                new ButtonInfo({
                    buttonText: "uhh flying2",
                    isTogglable: true,
                    enableMethod: () => {
                        noclipFlyEnabled = true;
                        const rb = getComponent(GTPlayer, Rigidbody);
                        if (rb && !rb.isNull()) {
                            try {
                                preUhhFlyUseGravity = rb.method("get_useGravity").invoke();
                                preUhhFlyGravityValid = true;
                            } catch (_) {
                                preUhhFlyGravityValid = false;
                            }
                            rb.method("set_useGravity").invoke(false);
                            try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                            try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
                        }
                    },
                    disableMethod: () => {
                        noclipFlyEnabled = false;
                        const rb = getComponent(GTPlayer, Rigidbody);
                        if (rb && !rb.isNull()) {
                            rb.method("set_useGravity").invoke(preUhhFlyGravityValid ? preUhhFlyUseGravity : true);
                            try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                            try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
                        }
                    },
                    method: () => {
                        if (!noclipFlyEnabled) return;

                        try {
                            const rb = getComponent(GTPlayer, Rigidbody);
                            const tf = getTransform(GTPlayer);

                            // 1. Kill all momentum so you stay perfectly still when not moving
                            rb.method("set_linearVelocity").invoke(zeroVector);
                            rb.method("set_angularVelocity").invoke(zeroVector);

                            if (rightSecondary ) {
                                // 2. BOOST CHECK: If BOTH triggers are held, double the speed!
                                let currentMult = p.flySpeed;
                                if (rightSecondary && leftTrigger) currentMult *= 1.0;

                                // 3. Get direction
                                const hand = rightTrigger ? rightHandTransform : leftHandTransform;
                                const forward = hand.method("get_forward").invoke();

                                // 4. BIG MATH: Position += Forward * (Speed * DeltaTime)
                                // We use a larger multiplier here to make it feel 'snappy'
                                const moveStep = currentMult * deltaTime;
                                const moveAmount = Vector3.method("op_Multiply", 2).invoke(forward, moveStep);

                                const currentPos = tf.method("get_position").invoke();
                                const newPos = Vector3.method("op_Addition", 2).invoke(currentPos, moveAmount);

                                // 5. HARD SET POSITION
                                tf.method("set_position").invoke(newPos);
                            }
                        } catch (e) { }
                    },
                    toolTip: "Hold B to fly where your left hand points (hold right trigger too: right hand)."
                }),

                // --- ADD THIS BUTTON TO CHANGE SPEED ---
                new ButtonInfo({
                    buttonText: "change fly speed",
                    isTogglable: false,
                    method: () => {
                        flySpeedIndex = (flySpeedIndex + 1) % flySpeeds.length;
                        const speedNames = ["Slow", "Medium", "FAST", "NUCLEAR"];
                        sendNotification("Fly Speed: " + speedNames[flySpeedIndex], false);
                    },
                    toolTip: "Next fly speed: slow, medium, fast, nuclear."
                }),
                new ButtonInfo({
    buttonText: "noclip (click B)",
    isTogglable: true,
    enableMethod: () => {
        noclipModMaster = true;
        sendNotification("Noclip Mod Armed! Press B to toggle.", false, 3);
    },
    disableMethod: () => {
        noclipModMaster = false;
        isCurrentlyNoclipping = false;
        // Safety: Force colliders ON when the mod is disabled in menu
        try {
            setPlayerCollidersEnabled(true);
        } catch(e) {}
        sendNotification("Noclip Mod Disabled.", false, 2);
    },
    toolTip: "Press B to switch walking through walls on and off."
}),
new ButtonInfo({
    buttonText: "platforms",
    isTogglable: true,
    enableMethod: () => {
        platformsEnabled = true;
        leftPlatformLatched = false;
        rightPlatformLatched = false;
    },
    disableMethod: () => { 
        platformsEnabled = false; 
        leftPlatformLatched = false;
        rightPlatformLatched = false;
        if (leftPlatform) { Destroy(leftPlatform); leftPlatform = null; }
        if (rightPlatform) { Destroy(rightPlatform); rightPlatform = null; }
    },
    method: () => {
        if (!platformsEnabled) return;

        // --- RIGHT HAND PLATFORM ---
        if (rightGrab) {
            if (!rightPlatformLatched || rightPlatform == null || rightPlatform.handle.isNull()) {
                if (rightPlatform && !rightPlatform.handle.isNull()) Destroy(rightPlatform);
                rightPlatform = createObject(zeroVector, identityQuaternion, [0.4, 0.05, 0.4], 3, buttonColor, null, true);
                rightPlatformLatched = true;
                const tf = getTransform(rightPlatform);
                const handPos = rightHandTransform.method("get_position").invoke();
                const handRot = rightHandTransform.method("get_rotation").invoke();
                const offset = Vector3.method("op_Multiply", 2).invoke(rightHandTransform.method("get_up").invoke(), -0.05);
                const finalPos = Vector3.method("op_Addition", 2).invoke(handPos, offset);
                tf.method("set_position").invoke(finalPos);
                tf.method("set_rotation").invoke(handRot);
            }
        } else if (rightPlatform != null) {
            Destroy(rightPlatform);
            rightPlatform = null;
            rightPlatformLatched = false;
        }

        // --- LEFT HAND PLATFORM ---
        if (leftGrab) {
            if (!leftPlatformLatched || leftPlatform == null || leftPlatform.handle.isNull()) {
                if (leftPlatform && !leftPlatform.handle.isNull()) Destroy(leftPlatform);
                leftPlatform = createObject(zeroVector, identityQuaternion, [0.4, 0.05, 0.4], 3, buttonColor, null, true);
                leftPlatformLatched = true;
                const tf = getTransform(leftPlatform);
                const handPos = leftHandTransform.method("get_position").invoke();
                const handRot = leftHandTransform.method("get_rotation").invoke();
                const offset = Vector3.method("op_Multiply", 2).invoke(leftHandTransform.method("get_up").invoke(), -0.05);
                const finalPos = Vector3.method("op_Addition", 2).invoke(handPos, offset);
                tf.method("set_position").invoke(finalPos);
                tf.method("set_rotation").invoke(handRot);
            }
        } else if (leftPlatform != null) {
            Destroy(leftPlatform);
            leftPlatform = null;
            leftPlatformLatched = false;
        }
    },
    toolTip: "Hold grip for a platform under that hand."
}),
            new ButtonInfo({
                buttonText: "Long Arms",
                method: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke([1.25, 1.0, 1.25]);
                },
                disableMethod: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke(oneVector);
                },
                toolTip: "Gives you longer arms."
            }),
            new ButtonInfo({
                buttonText: "Longer Arms",
                method: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke([1.75, 1.75, 1.75]);
                },
                disableMethod: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke(oneVector);
                },
                toolTip: "Gives you longer arms."
            }),
            new ButtonInfo({
                buttonText: "Longerer Arms",
                method: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke([2, 2, 2]);
                },
                disableMethod: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke(oneVector);
                },
                toolTip: "Gives you longer arms."
            }),
            new ButtonInfo({
                buttonText: "Longererer Arms",
                method: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke([3, 3, 3]);
                },
                disableMethod: () => {
                    getTransform(GTPlayer).method("set_localScale").invoke(oneVector);
                },
                toolTip: "Gives you longer arms."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Player mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Invisible Toggleable",
                enableMethod: () => {
                    const player = PCClass.method("get_instance").invoke();
                    const RIGTESTBETA = player.method("get_playerView").invoke();
                    if (!RIGTESTBETA)
                        return null;
                    const bodyRootTF = RIGTESTBETA.field("_cameraTransform").value;
                    if (!bodyRootTF)
                        return null;
                    bodyRootTF.method("set_position").invoke([0, -99999, 0]);
                },
                disableMethod: () => {
                    const player = PCClass.method("get_instance").invoke();
                    const RIGTESTBETA = player.method("get_playerView").invoke();
                    if (!RIGTESTBETA)
                        return null;
                    const bodyRootTF = RIGTESTBETA.field("_cameraTransform").value;
                    if (!bodyRootTF)
                        return null;
                    bodyRootTF.method("set_position").invoke(getTransform(headCollider).method("get_position").invoke());
                },
                isTogglable: true,
                toolTip: "Turns you invisible."
            }),
            new ButtonInfo({
                buttonText: "invincible",
                method: () => {
                    const localcontroller = PlayerController.method("get_instance").invoke();
                    if (!__alive(localcontroller)) return;
                    // the game's own dev switch: hits do nothing while it's on. Reviving turns it back off, so it's checked every frame
                    if (!localcontroller.method("get_isInvincible").invoke()) localcontroller.method("set_isInvincible").invoke(true);
                    // some effects take health without a hit
                    if (localcontroller.method("get_healthLost").invoke() !== 0) localcontroller.method("set_healthLost").invoke(0);
                },
                enableMethod: () => { invincibleOn = true; blockInstantKills(); },
                disableMethod: () => {
                    invincibleOn = false;
                    const localcontroller = PlayerController.method("get_instance").invoke();
                    if (__alive(localcontroller)) localcontroller.method("set_isInvincible").invoke(false);
                },
                isTogglable: true,
                toolTip: "nothing can hurt or kill you, except kill zones like falling out of the map"
            }),
            new ButtonInfo({
                buttonText: "no red watch test",
                method: () => {
                    {
                        const LocalPlayer = NetPlayer.method("get_localPlayer").invoke();
                        LocalPlayer.method("set_isWanted").invoke(false);
                    }
                },
                disableMethod: () => {
                    const LocalPlayer = NetPlayer.method("get_localPlayer").invoke();
                    LocalPlayer.method("set_isWanted").invoke(false);
                },
                isTogglable: true,
                toolTip: "Keeps you from being wanted."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Other Players",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Whitelist mods",
                method: () => { currentCategory = 10; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the test category."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Lake [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_LAKE);
                    sendNotification(`Teleported ${moved} players to Lake.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player to the Lake coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Moon [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_MOON);
                    sendNotification(`Teleported ${moved} players to Moon.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player to the Moon coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Sewers [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_SEWERS);
                    sendNotification(`Teleported ${moved} players to Sewers.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player to the Sewers coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Above Water [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_ABOVELAKE);
                    sendNotification(`Teleported ${moved} players to Above Water.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player Above Water coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Spawn [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_SPAWN);
                    sendNotification(`Teleported ${moved} players to Spawn.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player to the Spawn coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Water Tower [All]",
                method: () => {
                    const moved = teleportAllPlayersTo(TELEPORT_TO_WATERTOWER);
                    sendNotification(`Teleported ${moved} players to Water Tower.`, false);
                },
                isTogglable: false,
                toolTip: "Teleports every player to the Water Tower coordinates."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Item mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Crossbow Dupe",
                isTogglable: true,
                method: () => {
                    if (!CrossbowClass) return;
                    if (frameCount % 4 !== 0) return;
                    if (tryRefillHeldCrossbow()) {
                        sendNotification("Crossbow reloaded from saved ammo.", false, 1.5);
                    }
                },
                enableMethod: () => {
                    crossbowDupeNextReloadTime = 0;
                    sendNotification("Crossbow Dupe enabled. Load any item once to save it.", false, 2);
                },
                disableMethod: () => {
                    sendNotification("Crossbow Dupe disabled.", false, 1.5);
                },
                toolTip: "Records the last item loaded into a held crossbow and refills it when empty."
            }),
            new ButtonInfo({
                    buttonText: "COMPLETELY Randomize Held Item",
                    isTogglable: true,
                    method: () => {
                        // Helper function for random numbers
                        function randInt(min, max) {
                            return Math.floor(Math.random() * (max - min + 1)) + min;
                        }

                        try {
                            const player = NetPlayer.method("get_localPlayer").invoke();
                            if (!player || player.isNull()) return;

                            // Check both hands
                            for (let hand = 0; hand <= 1; hand++) {
                                const interactor = getHandInteractor(player, hand);
                                if (!interactor || interactor.isNull()) continue;

                                const itemAnchor = interactor.field("_itemAnchor").value;
                                if (!itemAnchor || itemAnchor.isNull()) continue;

                                const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                                if (!grabbable || grabbable.isNull()) continue;

                                // Pull trigger (left or right) to randomize
                                if (rightTrigger || leftTrigger) {
                                    // Randomize All 3 Properties
                                    const newHue = randInt(-127, 127);
                                    const newSat = randInt(-127, 127);
                                    const newScale = randInt(-128, 127);

                                    grabbable.method("set_colorHue").invoke(newHue);
                                    grabbable.method("set_colorSaturation").invoke(newSat);
                                    grabbable.method("set_scaleModifier").invoke(newScale);

                                    // Tiny delay so it doesn't spin through 100 colors a second
                                    sendNotification("Item Randomized!", false);
                                }
                            }
                        } catch (e) {
                            console.error("Randomizer Error: " + e);
                        }
                    },
                    toolTip: "Hold a trigger: held items get random color and size."
                }),
            new ButtonInfo({
                buttonText: "Custom hue Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;
                        if (rightGrab && ++hueVal > 127) hueVal = -127;
                        if (leftGrab && --hueVal < -127) hueVal = 127;
                        grabbable.method("set_colorHue").invoke(hueVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Left hand item: right grip = hue up, left grip = hue down."
            }),
            new ButtonInfo({
                buttonText: "Custom saturation Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;
                        if (rightGrab && ++satVal > 127) satVal = -127;
                        if (leftGrab && --satVal < -127) satVal = 127;
                        grabbable.method("set_colorSaturation").invoke(satVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Left hand item: right grip = saturation up, left grip = down."
            }),
            new ButtonInfo({
                buttonText: "Custom Scale Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;
                        if (rightGrab) {
                            scaleVal++;
                            if (scaleVal > 127)
                                scaleVal = -127;
                        }
                        if (leftGrab) {
                            scaleVal--;
                            if (scaleVal < -127)
                                scaleVal = 127;
                        }
                        grabbable.method("set_scaleModifier").invoke(scaleVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Left hand item: right grip = bigger, left grip = smaller."
            }),
            new ButtonInfo({
                buttonText: "Rainbow Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;
                        if (rightGrab) {
                            hueVal++;
                            satVal++;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                        }
                        if (leftGrab) {
                            hueVal--;
                            satVal--;
                            if (hueVal < -127)
                                hueVal = 127;
                            if (satVal > 127)
                                satVal = -127;
                        }
                        grabbable.method("set_colorHue").invoke(hueVal);
                        grabbable.method("set_colorSaturation").invoke(satVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Left hand item: right grip / left grip cycle the color."
            }),
            new ButtonInfo({
                buttonText: "Rainbow All Items",
                method: () => {
                    try {
                        if (rightGrab && time > tagGunDelay) {
                            tagGunDelay = time + 0.1;
                            hueVal += 5;
                            satVal += 5;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                        }
                        if (leftGrab && time > tagGunDelay) {
                            tagGunDelay = time + 0.1;
                            hueVal -= 5;
                            satVal -= 5;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                        }
                        if (frameCount % 5 == 0) cachedItems = __scan(GBOClass);
                        if (frameCount % 5 != 0)
                            return;
                        if (cachedItems) {
                            for (let i = 0; i < cachedItems.length; i++) {
                                const item = cachedItems.get(i);
                                if (!item || item.handle.isNull())
                                    continue;
                                item.method("set_colorHue").invoke(hueVal);
                                item.method("set_colorSaturation").invoke(satVal);
                            }
                        }
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Right grip / left grip cycle the color of every item."
            }),
            new ButtonInfo({
                buttonText: "random Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;
                        if (rightGrab) {
                            hueVal++;
                            satVal++;
                            scaleVal++;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                            if (scaleVal > 127)
                                scaleVal = -127;
                        }
                        if (leftGrab) {
                            hueVal--;
                            satVal--;
                            scaleVal--;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                        }
                        grabbable.method("set_colorHue").invoke(hueVal);
                        grabbable.method("set_colorSaturation").invoke(satVal);
                        grabbable.method("set_scaleModifier").invoke(scaleVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Left hand item: right grip / left grip cycle color and size together."
            }),
            new ButtonInfo({
                buttonText: "Custom Scale Held Item",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;

                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;

                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;

                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable)
                            return;

                        if (time > tagGunDelay) {
                            if (rightGrab) {
                                tagGunDelay = time + 0.1;
                                scaleVal++;
                                if (scaleVal > 127)
                                    scaleVal = 127;
                            }

                            if (leftGrab) {
                                tagGunDelay = time + 0.1;
                                scaleVal--;
                                if (scaleVal < -127)
                                    scaleVal = -127;
                            }
                        }

                        grabbable.method("set_scaleModifier").invoke(scaleVal);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to increase size, left grip to decrease size."
            }),
            new ButtonInfo({
                buttonText: "random All Items",
                method: () => {
                    try {
                        if (rightGrab && time > tagGunDelay) {
                            tagGunDelay = time + 0.1;
                            hueVal += 5;
                            satVal += 5;
                            scaleVal += 5;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                            if (scaleVal > 127)
                                scaleVal = -127;
                        }
                        if (leftGrab && time > tagGunDelay) {
                            tagGunDelay = time + 0.1;
                            hueVal -= 5;
                            satVal -= 5;
                            scaleVal -= 5;
                            if (hueVal > 127)
                                hueVal = -127;
                            if (satVal > 127)
                                satVal = -127;
                            if (scaleVal > 127)
                                scaleVal = -127;
                        }
                        if (frameCount % 5 == 0) cachedItems = __scan(GBOClass);
                        if (frameCount % 5 != 0)
                            return;
                        if (cachedItems) {
                            for (let i = 0; i < cachedItems.length; i++) {
                                const item = cachedItems.get(i);
                                if (!item || item.handle.isNull())
                                    continue;
                                item.method("set_colorHue").invoke(hueVal);
                                item.method("set_colorSaturation").invoke(satVal);
                                item.method("set_scaleModifier").invoke(scaleVal);
                            }
                        }
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Right grip / left grip cycle color and size of every item."
            }),
            new ButtonInfo({
                buttonText: "Huge All Items",
                method: () => {
                    try {
                        if (frameCount % 5 == 0) cachedItems = __scan(GBOClass);

                        if (frameCount % 5 != 0)
                            return;

                        if (cachedItems) {
                            for (let i = 0; i < cachedItems.length; i++) {
                                const item = cachedItems.get(i);
                                if (!item || item.handle.isNull())
                                    continue;

                                // Make every item huge
                                item.method("set_scaleModifier").invoke(127);
                            }
                        }
                    } catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Makes all items huge."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Spawning mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Pee Mod",
                isTogglable: true,
                method: () => {
                    if (rightTrigger && time > peeModDelay) {
                        peeModDelay = time + getPeeCooldown();
                        try {
                            const bodyTF = getBodyFollowTransform();
                            const pos = bodyTF.method("get_position").invoke();
                            const rot = bodyTF.method("get_rotation").invoke();
                            const forward = bodyTF.method("get_forward").invoke();
                            const backward = Vector3.method("op_Multiply", 2).invoke(forward, -1.0);
                            const finalRot = Quaternion.method("LookRotation", 1).invoke(backward);
                            const downOffset = Vector3.method("op_Multiply", 2).invoke(bodyTF.method("get_up").invoke(), -0.3);
                            const spawnPos = Vector3.method("op_Addition", 2).invoke(pos, downOffset);
                            const spawnPosFinal = Vector3.method("op_Addition", 2).invoke(spawnPos, Vector3.method("op_Multiply", 2).invoke(forward, 0.2));

                            const result = __spawnItem(Il2Cpp.string("item_prefab/item_snowball"), spawnPosFinal, finalRot, NULL);
                            if (result && !result.isNull()) {
                                const g = __gen(result, "GetComponent", 1, GBOClass).invoke();
                                if (g && !g.isNull()) {
                                    g.method("set_colorHue").invoke(143);
                                    g.method("set_colorSaturation").invoke(56);
                                    g.method("set_scaleModifier").invoke(9);
                                    const velocity = Vector3.method("op_Multiply", 2).invoke(forward, getPeeForce());
                                    g.method("AddExternalForceVelocity", 1).invoke(velocity);
                                }
                            }
                        } catch (e) {}
                    }
                },
                toolTip: "Hold Right Trigger to stream customized snowballs."
            }),
            new ButtonInfo({
                buttonText: "Pee Force: " + getPeeForce(),
                method: () => { peeForceIndex = cycleNumericSetting(PEE_FORCE_VALUES, peeForceIndex, "Pee force", ""); },
                isTogglable: false,
                toolTip: "Cycles the launch velocity of the Pee Mod."
            }),
            new ButtonInfo({
                buttonText: "Pee Cooldown: " + getPeeCooldown(),
                method: () => { peeCooldownIndex = cycleNumericSetting(PEE_COOLDOWN_VALUES, peeCooldownIndex, "Pee cooldown", ""); },
                isTogglable: false,
                toolTip: "Cycles the delay between snowballs in the Pee Mod."
            }),
            new ButtonInfo({
                buttonText: "Spawn Items",
                method: () => {
                    const handTransform = rightHandTransform;
                    if (rightSecondary && rightGrab && time > itemGunDelay) {
                        itemGunDelay = time + getItemSpawnDelay();
                        try {
                            const result = __spawnItem(Il2Cpp.string("item_prefab/" + itemIDs[itemIndex]), handTransform.method("get_position").invoke(), handTransform.method("get_rotation").invoke(), 
                            // @ts-ignore
                            NULL);
                            if (!result || result.handle.isNull()) {
                                sendNotification("Spawn returned null: " + itemIDs[itemIndex], false);
                            }
                            else {
                                sendNotification("Spawned: " + itemIDs[itemIndex], false);
                            }
                        }
                        catch (e) {
                            console.error("Hand spawn error:", e);
                            sendNotification("Spawn failed: " + e, false);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Spawns items in your right hand (hold grip + B)."
            }),
            new ButtonInfo({
                buttonText: "Random Hand Duper",
                method: () => {
                    if (!rightSecondary)
                        return;
                    function rand(min, max) {
                        return Math.floor(Math.random() * (max - min + 1)) + min;
                    }
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player)
                            return;
                        const interactor = player.method("GetHandInteractor", 1).invoke(0);
                        if (!interactor)
                            return;
                        const itemAnchor = interactor.field("_itemAnchor").value;
                        if (!itemAnchor)
                            return;
                        const grabbable = itemAnchor.method("get_grabbableObject").invoke();
                        if (!grabbable || grabbable.isNull())
                            return;
                        let itemIDStr = "item_treestick";
                        const grabbableItem = __gen(grabbable, "GetComponent", 1, GBIClass).invoke();
                        if (grabbableItem && !grabbableItem.isNull()) {
                            const idObj = grabbableItem.method("get_itemID").invoke();
                            if (idObj && !idObj.isNull())
                                itemIDStr = idObj.content;
                        }
                        const spawnPos = leftHandTransform.method("get_position").invoke();
                        const result = __spawnItem(Il2Cpp.string("item_prefab/" + itemIDStr), spawnPos, identityQuaternion, 
                        // @ts-ignore
                        NULL);
                        if (!result || result.isNull())
                            return;
                        const spawnedGrabbable = __gen(result, "GetComponent", 1, GBOClass).invoke();
                        if (spawnedGrabbable && !spawnedGrabbable.isNull()) {
                            spawnedGrabbable.method("set_scaleModifier").invoke(rand(-128, 127));
                            spawnedGrabbable.method("set_colorHue").invoke(rand(-127, 127));
                            spawnedGrabbable.method("set_colorSaturation").invoke(rand(-20, 127));
                            const forward = leftHandTransform.method("get_forward").invoke();
                            const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 10);
                            spawnedGrabbable.method("AddExternalForceVelocity", 1).invoke(velocity);
                        }
                    }
                    catch (e) {
                        console.error("Random Hand Duper error:", e);
                    }
                },
                isTogglable: true,
                toolTip: "Dupe item held in left hand with random config (Hold B)."
            }),
            new ButtonInfo({
                    buttonText: "random modifier item launcher (lauches your currently selected item in settings)",
                    method: () => {

                        if (!rightSecondary) return;

                        function rand(min, max) {
                            return Math.floor(Math.random() * (max - min + 1)) + min;
                        }

                        try {
                            const handTransform = rightHandTransform;

                            const spawnPos = handTransform.method("get_position").invoke();
                            const spawnRot = handTransform.method("get_rotation").invoke();

                            // ✅ USE YOUR CURRENT SELECTED ITEM
                            const itemPath = "item_prefab/" + itemIDs[itemIndex];

                            const result = __spawnItem(
                                Il2Cpp.string(itemPath),
                                spawnPos,
                                spawnRot,
                                // @ts-ignore
                                NULL
                            );

                            if (!result || result.isNull()) {
                                console.log("Spawn failed:", itemPath);
                                return;
                            }

                            // ✅ GET GRABBABLE (same as your duper)
                            const spawnedGrabbable = result
                                .method("GetComponent", 1)
                                .inflate(GBOClass)
                                .invoke();

                            if (!spawnedGrabbable || spawnedGrabbable.isNull()) {
                                console.log("No grabbable");
                                return;
                            }

                            // 🎨 RANDOMIZE (from your duper)
                            spawnedGrabbable.method("set_scaleModifier").invoke(rand(-128, 127));
                            spawnedGrabbable.method("set_colorHue").invoke(rand(-127, 127));
                            spawnedGrabbable.method("set_colorSaturation").invoke(rand(-20, 127));

                            // 🚀 LAUNCH (cleaned up version)
                            let forward = handTransform.method("get_forward").invoke();

                            // 🔥 RANDOM SPREAD (what Harry meant)
                            forward.x += (Math.random() - 0.5) * 0.3;
                            forward.y += (Math.random() - 0.5) * 0.3;
                            forward.z += (Math.random() - 0.5) * 0.3;

                            const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 15);

                            spawnedGrabbable.method("AddExternalForceVelocity", 1).invoke(velocity);

                        } catch (e) {
                            console.error("Item Launcher error:", e);
                        }
                    },
                    isTogglable: true,
                    toolTip: "Hold B to shoot the picked item with random looks."
                }),
                new ButtonInfo({
    buttonText: "entirely randomized item launcher (launches literally random items)",
    method: () => {
        // TRIGGER: Hold Right Secondary (B)
        if (!rightSecondary) return;

        function rand(min, max) {
            return Math.floor(Math.random() * (max - min + 1)) + min;
        }

        try {
            // 1. FILTER: Create a temporary list that does NOT include the crate
            const filteredItems = itemIDs.filter(id => id !== "item_crate");

            // 2. PICK RANDOM: Use the filtered list instead of the full list
            const randomItem = filteredItems[rand(0, filteredItems.length - 1)];
            const itemPath = "item_prefab/" + randomItem;

            const handTransform = rightHandTransform;
            const spawnPos = handTransform.method("get_position").invoke();
            const spawnRot = handTransform.method("get_rotation").invoke();

            // 3. SPAWN
            const result = __spawnItem(
                Il2Cpp.string(itemPath),
                spawnPos,
                spawnRot,
                // @ts-ignore
                NULL
            );

            if (!result || result.isNull()) return;

            const spawnedGrabbable = __gen(result, "GetComponent", 1, GBOClass).invoke();
            if (!spawnedGrabbable || spawnedGrabbable.isNull()) return;

            // 4. NETWORK SYNC: Request Authority so others see the launch
            requestStateAuthoritySafe(result);

            // 5. RANDOMIZE PROPERTIES
            spawnedGrabbable.method("set_scaleModifier").invoke(rand(-128, 127));
            spawnedGrabbable.method("set_colorHue").invoke(rand(-127, 127));
            spawnedGrabbable.method("set_colorSaturation").invoke(rand(-127, 127));

            // 6. LAUNCH PHYSICS
            let forward = handTransform.method("get_forward").invoke();
            // Add slight spread/jitter to the launch direction
            forward.x += (Math.random() - 0.5) * 0.3;
            forward.y += (Math.random() - 0.5) * 0.3;
            forward.z += (Math.random() - 0.5) * 0.3;

            const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 15);
            
            const velMethod = tryMethod(spawnedGrabbable, "AddExternalForceVelocity", 1) || 
                              tryMethod(spawnedGrabbable, "AddForce", 1);
            
            if (velMethod) velMethod.invoke(velocity);
            else {
                const rb = __gen(result, "GetComponent", 1, Rigidbody).invoke();
                if (rb && !rb.isNull()) {
                    rb.method("set_isKinematic").invoke(false);
                    try { rb.method("WakeUp").invoke(); } catch (_) { }
                    rb.method("set_linearVelocity").invoke(velocity);
                }
            }

        } catch (e) {
            console.error("Random Item Launcher error: " + e);
        }
    },
    isTogglable: true,
    toolTip: "Launches any RANDOM item EXCEPT the crate (hold B)."
}),
                new ButtonInfo({
                    buttonText: "Snowball minigun (works))",
                    isTogglable: true,
                    method: () => {
                        try {
                            let sexyassdelay = 0;
                            function rand(min, max) {
                                return Math.floor(Math.random() * (max - min + 1)) + min;
                            }
                            if (!rightGrab) return;
                            if (!rightTrigger) return;
                            if (time < sexyassdelay) return;
                            sexyassdelay = time + 0.00;
                            const pos = rightHandTransform.method("get_position").invoke();
                            const forward = rightHandTransform.method("get_forward").invoke();
                            const result = __spawnItem(
                                Il2Cpp.string("item_prefab/item_snowball"),
                                pos, identityQuaternion, NULL
                            );
                            if (!result || result.handle.isNull()) return;
                            const g = __gen(result, "GetComponent", 1, GBOClass).invoke();
                            if (g && !g.isNull()) {
                                g.method("set_colorHue").invoke(rand(-120, 120));
                                g.method("set_colorSaturation").invoke(rand(-127, 127));
                                g.method("set_scaleModifier").invoke(127);
                                g.method("AddExternalForceVelocity", 1).invoke(
                                    Vector3.method("op_Multiply", 2).invoke(forward, 100)
                                );
                            }
                        } catch (e) { console.error("sperm error:", e); }
                    },
                    toolTip: "Hold right grip + trigger to shoot big colored snowballs."
                }),
                new ButtonInfo({
                    buttonText: "quiver giveaway (15 items)",
                    method: () => {
                        if (!rightSecondary) return;
                        const result = spawnFilledQuiver();
                        if (result) sendNotification("Spawned random " + result.insertedCount + "-item quiver!", false);
                    },
                    isTogglable: true, toolTip: "Spawns a random closed quiver with up to 15 items."
                }),
                new ButtonInfo({ buttonText: "Shield", isTogglable: true, toolTip: "blocks stun, hits, knockback, teleports and stinky on you (also blocks your own teleport mods)",
                    enableMethod: () => { shieldOn = true; blockrpc(); }, disableMethod: () => { shieldOn = false; } }),
                new ButtonInfo({ buttonText: "Arena Items Stay", isTogglable: true, toolTip: "arena items don't despawn",
                    enableMethod: () => { arenaKeep = true; try { ArenaItemKilla(); } catch (e) { console.log("arena: " + e); } }, disableMethod: () => { arenaKeep = false; } }),
                new ButtonInfo({ buttonText: "Ammo Bag", isTogglable: false, toolTip: "bag with 30 ammo (revolver, shotgun, rpg)",
                    method: () => { const n = spawnStuffedBag(["item_revolver_ammo", "item_shotgun_ammo", "item_rpg_ammo", "item_rpg_ammo_egg", "item_rpg_ammo_spear"], 60);  } }),
                new ButtonInfo({ buttonText: "Loot Bag", isTogglable: false, toolTip: "dragon bag with 30 of the most valuable fish, about 105k to sell",
                    method: () => stashRun(() => spawnMoneyBag()) }),
                new ButtonInfo({ buttonText: "Fill Selling Machine", isTogglable: false, toolTip: "puts 3 full money bags in the closest selling machine, about 315k",
                    method: () => stashRun(fillSellMachine) }),
                new ButtonInfo({ buttonText: "Selected Item Bag", isTogglable: false, toolTip: "bag with 30 of the item picked in Items",
                    method: () => { const n = spawnStuffedBag([itemIDs[itemIndex]], 60);  } }),
                new ButtonInfo({ buttonText: "Random Mega Bag", isTogglable: false, toolTip: "bag with 30 random items",
                    method: () => { const n = spawnStuffedBag(itemIDs.slice(), 80);  } }),
                new ButtonInfo({ buttonText: "Unlock All Stash", isTogglable: false, toolTip: "buys the columns with cash (about 880k, use Get 10M Cash first) and unlocks the gold rows for free until you restart",
                    method: () => { if (!stashBuy) { stashBuy = { id: "", next: 0, until: 0 }; sendNotification("unlocking your stash...", false); } } }),
                new ButtonInfo({ buttonText: "Stash Money Bags", isTogglable: false, toolTip: "fills your free stash slots with bags full of the most valuable loot",
                    method: () => stashRun(stashMoneyBags) }),
                new ButtonInfo({ buttonText: "Stash Best Weapons", isTogglable: false, toolTip: "puts the 24 most expensive weapons in your stash",
                    method: () => stashRun(stashWeapons) }),
                new ButtonInfo({ buttonText: "Stash Selected Item", isTogglable: false, toolTip: "fills your free stash slots with the item picked in Items",
                    method: () => stashRun(stashSelected) }),
                new ButtonInfo({ buttonText: "Clear Stash", isTogglable: false, toolTip: "deletes everything in your stash (press twice)",
                    method: () => stashRun(stashClear) }),
                new ButtonInfo({ buttonText: "Backup Stash", isTogglable: false, toolTip: "saves a copy of your stash, replaces the last backup",
                    method: () => stashRun(stashBackup) }),
                new ButtonInfo({ buttonText: "Restore Stash Backup", isTogglable: false, toolTip: "replaces your stash with the backup",
                    method: () => stashRun(() => stashLoad("stash_backup")) }),
                new ButtonInfo({ buttonText: "Undo Stash Change", isTogglable: false, toolTip: "puts back what you had before the last Clear, Restore, Huge, Tiny or Normal",
                    method: () => stashRun(() => stashLoad("stash_undo")) }),
                new ButtonInfo({ buttonText: "Huge Stash", isTogglable: false, toolTip: "everything in your stash becomes max size, bag contents too",
                    method: () => stashRun(() => stashResize(127, "huge")) }),
                new ButtonInfo({ buttonText: "Tiny Stash", isTogglable: false, toolTip: "everything in your stash becomes tiny, bag contents too",
                    method: () => stashRun(() => stashResize(-128, "tiny")) }),
                new ButtonInfo({ buttonText: "Normal Size Stash", isTogglable: false, toolTip: "everything in your stash goes back to normal size",
                    method: () => stashRun(() => stashResize(0, "normal size")) }),
                // the outer bag stores every nested item in one table of at most 97: 10 bags x 5 items + 9 bags = 59
                new ButtonInfo({ buttonText: "Nested Wall Bag", isTogglable: false, toolTip: "10 bags inside each other, 5 huge wall pieces in each (takes about 30 seconds)",
                    method: () => {
                        if (pendingBags.some(j => j.nest)) { sendNotification("still making the last one", false); return; }
                        spawnStuffedBag(["item_castle_wall", "item_castle_wall_ice", "item_castle_tower", "item_castle_archway", "item_backrooms_wall_1m", "item_backrooms_wall_2m", "item_cyberpunk_wall", "item_halloween_wall", "item_halloween_wall_light"], 5, { left: 9, total: 10, prev: null });
                    } }),
                new ButtonInfo({ buttonText: "Flying Machine", isTogglable: false, toolTip: "5 brooms glued together, one points up so you float. hold the middle one, trigger turns it on",
                    method: () => stashRun(() => broomMachine("Flying Machine")) }),
                new ButtonInfo({ buttonText: "Rocket Broom", isTogglable: false, toolTip: "9 brooms glued together, all pointing forward",
                    method: () => stashRun(() => broomMachine("Rocket Broom")) }),
                new ButtonInfo({ buttonText: "Stash Flying Machine", isTogglable: false, toolTip: "puts a flying machine in your stash",
                    method: () => stashRun(() => broomMachine("Flying Machine", true)) }),
                new ButtonInfo({ buttonText: "Stash Rocket Broom", isTogglable: false, toolTip: "puts a rocket broom in your stash",
                    method: () => stashRun(() => broomMachine("Rocket Broom", true)) }),
                new ButtonInfo({ buttonText: "Strong Brooms", isTogglable: true, toolTip: "brooms and fans you hold push 3x harder",
                    method: () => strongBrooms(true), disableMethod: () => strongBrooms(false) }),
                ...[["Stash Jet", "2 broom engines, wings and missiles. hold the middle broom, trigger starts it. turn on No Weight"], ["Stash Fighter Jet", "the jet with 8 lasers and 2 shotguns"],
                    ["Stash UFO", "a hoverpad saucer with lasers pointing down, trigger starts it. turn on No Weight"], ["Stash Jetpack Bundle", "8 jetpacks on one trigger, one big launch where you point it"],
                    ["Stash Shotgun Cluster", "9 loaded shotguns on one trigger"], ["Stash Laser Gun", "a revolver with 16 tiny mining lasers around the barrel"], ["Stash Laser Shotgun", "a shotgun with 15 tiny mining lasers fanned out"],
                    ["Stash Revolver Cluster", "9 loaded revolvers on one trigger"], ["Stash Drill Cluster", "7 drills on one trigger"], ["Stash Flame Cluster", "7 flamethrowers on one trigger"],
                    ["Stash Laser Flying Machine", "the flying machine with 8 tiny mining lasers on the front"]].map(([stash, tip]) => [stash, stash.slice(6), tip]).flatMap(([stash, name, tip]) => [
                    new ButtonInfo({ buttonText: name, isTogglable: false, toolTip: tip, method: () => stashRun(() => broomMachine(name)) }),
                    new ButtonInfo({ buttonText: stash, isTogglable: false, toolTip: "puts one in your stash", method: () => stashRun(() => broomMachine(name, true)) })]),
                new ButtonInfo({ buttonText: "Spawn Mikeybox Build", isTogglable: false, toolTip: "spawns the picked build in front of you", method: () => stashRun(() => mikeyBuild()) }),
                new ButtonInfo({ buttonText: "Stash Mikeybox Build", isTogglable: false, toolTip: "puts the picked build in your stash", method: () => stashRun(() => mikeyBuild(true)) }),
                new ButtonInfo({ buttonText: "Reload Mikeybox Builds", isTogglable: false, toolTip: "looks for new files", method: () => { mikeyRefresh(); sendNotification(mikeyFiles.size + " builds found", false); } }),
                new ButtonInfo({ buttonText: "Weightless Items", isTogglable: true, toolTip: "goop builds, backpacks and anything else you carry don't slow you down",
                    method: () => noWeight(true), disableMethod: () => noWeight(false) }),
                new ButtonInfo({ buttonText: "Insta Kill Lasers", isTogglable: true, toolTip: "any mining laser you hold kills in one hit",
                    method: () => killLasers(true), disableMethod: () => killLasers(false) }),
                new ButtonInfo({ buttonText: "Write Prefab Text", isTogglable: false, toolTip: "writes your text in the air in front of you, replaces the last one",
                    method: textWrite }),
                new ButtonInfo({ buttonText: "Delete Prefab Text", isTogglable: false, toolTip: "deletes only the text's own pieces",
                    method: textClear }),
                new ButtonInfo({ buttonText: "Unlock All Pets", isTogglable: true, toolTip: "every pet in every rarity in your pet machine while this is on",
                    enableMethod: () => { petNext = 0; }, method: petsTick }),
                new ButtonInfo({ buttonText: "Summon Rare Pet", isTogglable: false, toolTip: "summons a random pet of the highest rarity",
                    method: () => stashRun(summonRarePet) }),
                new ButtonInfo({ buttonText: "Get 10M Cash", isTogglable: false, toolTip: "adds 10,000,000 to your money",
                    method: () => { AssemblyCSharp.class("AnimalCompany.GameManager").method("AddPlayerMoney").invoke(int64(10000000)); sendNotification("+10M cash", false); } }),
                new ButtonInfo({ buttonText: "Get 1M Fishy", isTogglable: false, toolTip: "adds 1,000,000 fishy",
                    method: () => { AssemblyCSharp.class("AnimalCompany.GameManager").method("AddPlayerFishy").invoke(int64(1000000)); sendNotification("+1M fishy", false); } }),
                new ButtonInfo({
                    buttonText: "giveaway bags",
                    method: () => {
                        if (!rightSecondary) return;
                        const result = spawnGiveawayBag();
                        if (result) sendNotification("Spawned closed " + result.insertedCount + "-item bag!", false);
                    },
                    isTogglable: true,
                    toolTip: "Spawns a random large giveaway bag with 20 items and closes it."
                }),
                new ButtonInfo({
                    buttonText: "current item giveaway quiver (15)",
                    method: () => {
                        if (!rightSecondary) return;
                        const selectedID = itemIDs[itemIndex];
                        const result = spawnFilledQuiver(selectedID);
                        if (result) sendNotification("Spawned " + selectedID + " quiver with " + result.insertedCount + " items!", false);
                    },
                    isTogglable: true, toolTip: "Fills a closed quiver with 15 of your selected item."
                }),
                new ButtonInfo({
                    buttonText: "Spawn Ore Quiver",
                    method: () => { spawnStuffedBag(ORE_ITEM_IDS, 30); },
                    isTogglable: false,
                    toolTip: "Bag with 30 random ores."
                }),
new ButtonInfo({
    buttonText: "quiver launcher",
    isTogglable: true,
    method: () => {
        // TRIGGER: Hold Right Grip + Right Trigger
        if (!rightGrab || !rightTrigger || time < itemGunDelay) return;
        itemGunDelay = time + getItemSpawnDelay();

        try {
            // 1. GET RIGHT HAND DATA
            const pos = rightHandTransform.method("get_position").invoke();
            const rot = rightHandTransform.method("get_rotation").invoke();
            const forward = rightHandTransform.method("get_forward").invoke();

            // 2. SPAWN (Ensure your spawnFilledQuiver helper can take pos/rot)
            // If it doesn't take arguments, you may need to update the helper function itself!
            const result = spawnFilledQuiver(null, pos, rot);

            if (!result || !result.netObj || result.netObj.isNull()) return;

            // 3. LAUNCH PHYSICS
            const quiverGBO = __gen(result.netObj, "GetComponent", 1, GBOClass).invoke();
            
            if (quiverGBO && !quiverGBO.isNull()) {
                // Request Authority (Mandatory for newer updates)
                requestStateAuthoritySafe(result.netObj);

                // Calculate Velocity (Forward direction of Right Hand * 35 speed)
                const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 35.0);

                // Try modern physics method first
                const velMethod = tryMethod(quiverGBO, "AddExternalForceVelocity", 1) || 
                                  tryMethod(quiverGBO, "AddForce", 1);
                
                if (velMethod) velMethod.invoke(velocity);
                else {
                    const rb = __gen(result.netObj, "GetComponent", 1, Rigidbody).invoke();
                    if (rb && !rb.isNull()) {
                        rb.method("set_isKinematic").invoke(false);
                        try { rb.method("WakeUp").invoke(); } catch (_) { }
                        rb.method("set_linearVelocity").invoke(velocity);
                    }
                }
            }
            
            sendNotification(`Launched ${result.insertedCount}-item quiver!`, false);

        } catch (e) {
            console.error("Quiver Launcher Error: " + e);
        }
    },
    toolTip: "Hold right grip + trigger to fire a closed 15-item quiver from your RIGHT hand."
}),
            new ButtonInfo({
                buttonText: "Spawn Items Gun",
                isTogglable: true,
                method: () => {
                    if (!rightGrab)
                        return;
                    const gunData = renderGun();
                    const ray = gunData.ray;
                    if (!ray || ray.handle.isNull())
                        return;
                    if (rightTrigger && time > itemGunDelay) {
                        itemGunDelay = time + getItemSpawnDelay();
                        try {
                            const hitPoint = ray.method("get_point").invoke();
                            const result = __spawnItem(Il2Cpp.string("item_prefab/" + itemIDs[itemIndex]), hitPoint, identityQuaternion, 
                            // @ts-ignore
                            NULL);
                            if (!result || result.handle.isNull()) {
                                sendNotification("Spawn returned null: " + itemIDs[itemIndex], false);
                            }
                            else {
                                                                sendNotification("Spawned: " + itemIDs[itemIndex], false);
                            }
                        }
                        catch (e) {
                            console.error("Item spawn error:", e);
                            sendNotification("Spawn failed: " + e, false);
                        }
                    }
                },
                toolTip: "Spawns items where you aim (hold grip, pull trigger)."
            }),
            new ButtonInfo({
                buttonText: "Spawn Mob",
                method: () => {
                    const handTransform = rightHandTransform;
                    if (rightSecondary && rightGrab && time > mobGunDelay) {
                        mobGunDelay = time + getMobSpawnDelay();
                        try {
                            const result = __spawnItem(Il2Cpp.string("mob_prefab/" + mobIDs[mobIndex]), handTransform.method("get_position").invoke(), handTransform.method("get_rotation").invoke(), 
                            // @ts-ignore
                            NULL);
                            if (!result || result.handle.isNull()) {
                                sendNotification("Mob spawn returned null: " + mobIDs[mobIndex], false);
                            }
                            else {
                                sendNotification("Spawned mob: " + mobIDs[mobIndex], false);
                            }
                        }
                        catch (e) {
                            console.error("Mob hand spawn error:", e);
                            sendNotification("Mob spawn failed: " + e, false);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Spawns mob at your right hand (hold grip + B)."
            }),
            new ButtonInfo({
                buttonText: "Spawn Mob Gun",
                isTogglable: true,
                method: () => {
                    if (!rightGrab)
                        return;
                    const gunData = renderGun();
                    const ray = gunData.ray;
                    if (!ray || ray.handle.isNull())
                        return;
                    if (rightTrigger && time > mobGunDelay2) {
                        mobGunDelay2 = time + getMobSpawnDelay();
                        try {
                            const hitPoint = ray.method("get_point").invoke();
                            const result = __spawnItem(Il2Cpp.string("mob_prefab/" + mobIDs[mobIndex]), hitPoint, identityQuaternion, 
                            // @ts-ignore
                            NULL);
                            if (!result || result.handle.isNull()) {
                                sendNotification("Mob spawn returned null: " + mobIDs[mobIndex], false);
                            }
                            else {
                                sendNotification("Spawned mob: " + mobIDs[mobIndex], false);
                            }
                        }
                        catch (e) {
                            console.error("Mob gun spawn error:", e);
                            sendNotification("Mob spawn failed: " + e, false);
                        }
                    }
                },
                toolTip: "Spawns mob where you aim (hold grip, pull trigger)."
            }),
            new ButtonInfo({
                    buttonText: "Delete All Items (click twice)",
                    method: () => {
                        try {
                            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
                            if (!runner || runner.isNull()) return;

                            // Find every GrabbableObject in the scene
                            const allItems = __scan(GBOClass);
                            let count = 0;

                            for (let i = 0; i < allItems.length; i++) {
                                const item = allItems.get(i);
                                if (!item || item.handle.isNull()) continue;

                                try {
                                    const netObj = item.method("get_Object").invoke();
                                    if (!netObj || netObj.isNull()) continue;

                                    // --- THE AUTHORITY TRICK ---
                                    // This forces the server to give YOU control of the item, 
                                    // even if it's in someone else's hand.
                                    netObj.method("RequestStateAuthority").invoke();

                                    // Now that we (theoretically) have authority, delete it
                                    runner.method("Despawn").invoke(netObj);
                                    count++;
                                } catch (_) { }
                            }
                            sendNotification(`NUCLEAR CLEANUP: Deleted ${count} items.`, false);
                        } catch (e) { console.error("Nuclear Delete Error: " + e); }
                    },
                    isTogglable: false,
                    toolTip: "Deletes every item right away, even held ones."
                }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Gun mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Lake [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_LAKE)) {
                            sendNotification("Teleported target to Lake.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the Lake coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Moon [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_MOON)) {
                            sendNotification("Teleported target to Moon.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the Moon coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Sewers [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_SEWERS)) {
                            sendNotification("Teleported target to Sewers.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the Sewers coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Spawn [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_SPAWN)) {
                            sendNotification("Teleported target to Spawn.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the Spawn coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To Above Water [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_ABOVELAKE)) {
                            sendNotification("Teleported target to Above Water.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the Above Water coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport To WaterTower [Gun]",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) return;
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time <= lagGunDelay) return;
                    lagGunDelay = time + getGunModDelay();
                    try {
                        const hitCollider = gunData.ray.method("get_collider").invoke();
                        const target = getComponentInParent(hitCollider, NetPlayer);
                        if (!target || target.isNull()) return;
                        if (tryTeleportNetPlayer(target, TELEPORT_TO_WATERTOWER)) {
                            sendNotification("Teleported target to WaterTower.", false);
                        }
                    } catch (_) { }
                },
                toolTip: "Aim at a player and pull trigger to teleport them to the WaterTower coordinates."
            }),
            new ButtonInfo({
                buttonText: "Disintegrate Gun",
                method: () => {
                    if (rightGrab) {
                        const gunData = renderGun();
                        const gunPointer = gunData.gunPointer;
                        if (rightTrigger && gunData.ray && time > lagGunDelay) {
                            lagGunDelay = time + Math.max(getGunModDelay(), 0.5);
                            try {
                                const pointerPos = gunData.endPosition;
                                let lowestDistance = Number.MAX_SAFE_INTEGER;
                                let nearestPlayer = null;
                                const playerDict = NetPlayer.field("playerIDToNetPlayer").value;
                                const playerValues = playerDict.method("get_Values").invoke();
                                const enumerator = playerValues.method("GetEnumerator").invoke();
                                while (enumerator.method("MoveNext").invoke()) {
                                    const player = enumerator.method("get_Current").invoke();
                                    if (!player || player.handle.isNull())
                                        continue;
                                    if (playerIsLocal(player))
                                        continue;
                                    const playerPos = getTransform(player).method("get_position").invoke();
                                    const dist = Vector3.method("Distance").invoke(pointerPos, playerPos);
                                    if (dist < lowestDistance) {
                                        lowestDistance = dist;
                                        nearestPlayer = player;
                                    }
                                }
                                if (nearestPlayer && !nearestPlayer.handle.isNull()) {
                                    const targetPos = getTransform(nearestPlayer).method("get_position").invoke();
                                    const allVFX = [
                                        VFXTypes.MuzzleFlash_Shotgun,
                                        VFXTypes.MuzzleFlash_FlareGun,
                                        VFXTypes.CrateBreak,
                                        VFXTypes.MuzzleFlash_SmallGun,
                                        VFXTypes.MuzzleFlash_GoldRevolver,
                                        VFXTypes.MuzzleFlash_DragonPistol,
                                        VFXTypes.MuzzleFlash_ViperShotgun,
                                        VFXTypes.Explosion_FlareGun,
                                        VFXTypes.Explosion_Coins,
                                        VFXTypes.Explosion_Nuts,
                                        VFXTypes.Explosion_Keys,
                                        VFXTypes.Explosion_Balloon,
                                        VFXTypes.Explosion_TeleGrenadeSrc,
                                        VFXTypes.Player_Touch_Lava,
                                        VFXTypes.Portal_Teleport,
                                        VFXTypes.Explosion_Coins_Vertical,
                                        VFXTypes.Autumn_Leaves_Burst,
                                        VFXTypes.Explosion_Feathers,
                                        VFXTypes.Explosion_Popcorn,
                                        VFXTypes.Electricity_Small,
                                        VFXTypes.Impact_Flaregun,
                                        VFXTypes.Impact_Snowball,
                                        VFXTypes.Impact_GoldRevolver,
                                        VFXTypes.Impact_MeleeHit,
                                        VFXTypes.Impact_BigGroundHit,
                                        VFXTypes.Impact_MeleeHit_CriticalSmall,
                                        VFXTypes.Impact_MeleeHit_CriticalLarge,
                                        VFXTypes.Impact_MeleeHit_AoE,
                                        VFXTypes.Research_ZiplineAttachDetach,
                                        VFXTypes.Research_Purchase1RP,
                                        VFXTypes.Research_Purchase5RP,
                                        VFXTypes.Research_Purchase10RP,
                                        VFXTypes.Research_PurchaseRPBundle,
                                        VFXTypes.Rope_ZiplineAttachDetach,
                                        VFXTypes.MeatExplosion_1,
                                        VFXTypes.MeatExplosion_2,
                                        VFXTypes.MeatExplosion_Headshot,
                                        VFXTypes.ServerRoomSplash_Small,
                                        VFXTypes.ServerRoomSplash_Big,
                                        VFXTypes.RAMActivationSparks,
                                        VFXTypes.GreenBlink,
                                        VFXTypes.ConfettiBurst,
                                        VFXTypes.Ethereal_Void,
                                        VFXTypes.MomBoss_NailBreak,
                                        VFXTypes.MidAirJump_Fart,
                                        VFXTypes.FuelExplosion
                                    ];
                                    const NetworkRunner = SFXManager.field("_instance").value.method("get__currentRunner").invoke();
                                    for (const vfxType of allVFX) {
                                        rpcPlayVFX(NetworkRunner, vfxType, targetPos, identityQuaternion);
                                    }
                                    const transform = nearestPlayer.method("get_transform").invoke();
                                    const forward = transform.method("get_forward").invoke();
                                    const forceVec = Vector3.method("op_Multiply", 2).invoke(forward, 1500 * deltaTime);
                                    nearestPlayer.method("RPC_Teleport").invoke([0, -9999999, 0]);
                                    nearestPlayer.method("RPC_AddForce").invoke(forceVec);
                                    nearestPlayer.method("RPC_SetColorHSV").invoke(NaN, NaN, NaN, NaN);
                                    sendNotification("Disintegrated nearest player to pointer", false);
                                    console.log("✓ Disintegrated nearest player to gun pointer with all VFX");
                                }
                            }
                            catch (e) {
                                console.error("Disintegrate gun error:", e);
                            }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, trigger to send the nearest player to the void with every effect."
            }),
            new ButtonInfo({
                    buttonText: "apply all buffs gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray) {
                            try {
                                const target = getComponentInParent(gunData.ray.method("get_collider").invoke(), NetPlayer);
                                if (target && !target.isNull()) {
                                    // Apply Buff ID 1 (Change this number to find cool effects!)
                                    target.method("RPC_ApplyBuff").invoke(1);
                                    sendNotification("Buff Applied to Player!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to give the player a buff (ID 1)."
                }),
                new ButtonInfo({
                    buttonText: "haunted house light thingy gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return; // Must hold Grip to aim
                        const gunData = renderGun(); // Uses your laser logic
                        const ray = gunData.ray;

                        if (rightTrigger && ray && !ray.isNull() && time > lagGunDelay) {
                            lagGunDelay = time + 0.3; // Small cooldown to prevent spamming

                            try {
                                // 1. Get the collider your laser is hitting
                                const hitCollider = ray.method("get_collider").invoke();

                                // 2. Find the Flashlight component
                                const FlashlightClass = AssemblyCSharp.class("AnimalCompany.Flashlight");
                                const flashlight = getComponentInParent(hitCollider, FlashlightClass);

                                if (flashlight && !flashlight.isNull()) {
                                    // --- THE AUTHORITY FIX ---
                                    // Since RPCs often fail if you don't 'own' the item, 
                                    // we request authority over the NetworkObject first.
                                    const netObj = flashlight.method("get_Object").invoke();
                                    if (netObj && !netObj.isNull()) {
                                        netObj.method("RequestStateAuthority").invoke();
                                    }

                                    // 3. TRIGGER THE EFFECT
                                    // This calls the specific RPC from your dump
                                    flashlight.method("RPC_TriggerGhostLightEffect").invoke();

                                    sendNotification("Ghost Effect Triggered!", false);
                                    console.log("✓ Ghost Effect sent to Flashlight via RPC.");
                                } else {
                                    sendNotification("Not a Flashlight!", false);
                                }
                            } catch (e) {
                                console.error("Ghost Light Gun Error: " + e);
                            }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to make a flashlight flicker."
                }),
                new ButtonInfo({
                    buttonText: "instakill gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                const hitCollider = gunData.ray.method("get_collider").invoke();
                                const target = getComponentInParent(hitCollider, NetPlayer);

                                if (target && !target.isNull()) {
                                    const netObj = target.method("get_Object").invoke();
                                    netObj.method("RequestStateAuthority").invoke();

                                    const pos = gunData.ray.method("get_point").invoke();

                                    // Call RPC_PlayerHit(damage, pos, hitName, sourceID)
                                    // We pass 9999 damage and '0' for source
                                    target.method("RPC_PlayerHit", 5).invoke(9999, pos, zeroVector, AssemblyCSharp.class("AnimalCompany.DamageSourceInfo").alloc().unbox(), true);

                                    sendNotification("Player Eliminated via RPC!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to kill the player."
                }),
                new ButtonInfo({
                    buttonText: "pop balloon gun idk",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                const balloon = getComponentInParent(gunData.ray.method("get_collider").invoke(), AssemblyCSharp.class("AnimalCompany.Balloon"));
                                if (balloon && !balloon.isNull()) {
                                    const netObj = balloon.method("get_Object").invoke();
                                    netObj.method("RequestStateAuthority").invoke();

                                    // Force the pop effect via RPC
                                    balloon.method("RPC_Pop").invoke();
                                    sendNotification("Balloon Popped!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Snipes any balloon and forces it to pop via RPC."
                }),
                new ButtonInfo({
                    buttonText: "make ore spit out 255 ores",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                const vein = getComponentInParent(gunData.ray.method("get_collider").invoke(), AssemblyCSharp.class("AnimalCompany.OreVein"));
                                if (vein && !vein.isNull()) {
                                    const netObj = vein.method("get_Object").invoke();
                                    netObj.method("RequestStateAuthority").invoke();

                                    // RPC_SpawnOre(byte oreID, byte count)
                                    // We send 255 for the count (max byte value)
                                    vein.method("RPC_SpawnOre").invoke(1, 255, __rpcInfo());
                                    sendNotification("Ore Vein Exploded with Resources!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Forces an ore vein to spawn 255 ores instantly."
                }),
                new ButtonInfo({
                    buttonText: "enable all boomboxes",
                    method: () => {
                        try {
                            const BoomboxClass = AssemblyCSharp.class("AnimalCompany.Boombox");
                            const allRadios = __scan(BoomboxClass);

                            for (let i = 0; i < allRadios.length; i++) {
                                const radio = allRadios.get(i);
                                radio.method("get_Object").invoke().method("RequestStateAuthority").invoke();
                                radio.method("RPC_ToggleOnOff").invoke();
                            }
                            sendNotification("Toggled all Boomboxes!", false);
                        } catch (e) { }
                    },
                    isTogglable: false,
                    toolTip: "Switches every boombox on or off."
                }),
                new ButtonInfo({
                    buttonText: "unlock/use all doors or machines",
                    method: () => {
                        try {
                            // 1. Unlock Duplication Machines
                            const DupClass = AssemblyCSharp.class("AnimalCompany.DuplicationMachine");
                            const machines = __scan(DupClass);
                            for (let i = 0; i < machines.length; i++) {
                                machines.get(i).method("get_Object").invoke().method("RequestStateAuthority").invoke();
                                machines.get(i).method("RPC_KeycardEnter").invoke();
                            }

                            // 2. Unlock High-Hazard Doors
                            const LockDoorClass = AssemblyCSharp.class("AnimalCompany.LockedDoor");
                            const doors = __scan(LockDoorClass);
                            for (let i = 0; i < doors.length; i++) {
                                try { doors.get(i).method("RPC_RequestOpen").invoke(); } catch (_) { }
                            }
                            sendNotification("All Keycard Locks Bypassed!", false);
                        } catch (e) { }
                    },
                    isTogglable: false,
                    toolTip: "Remotely unlocks every keycard door and machine on the map via RPC."
                }),
                new ButtonInfo({
                    buttonText: "activate grenade gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                const explosive = getComponentInParent(gunData.ray.method("get_collider").invoke(), AssemblyCSharp.class("AnimalCompany.HandExplosive"));
                                if (explosive && !explosive.isNull()) {
                                    explosive.method("get_Object").invoke().method("RequestStateAuthority").invoke();

                                    // RPC_Use(shortTimer = true)
                                    explosive.method("RPC_Use").invoke(true, false);
                                    sendNotification("Grenade Cooked Remotely!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to pull the grenade's pin."
                }),
                new ButtonInfo({
                    buttonText: "fling gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray) {
                            try {
                                const hitCollider = gunData.ray.method("get_collider").invoke();
                                const upForce = [0, 500, 0]; // Massive upward force

                                // Check for Player
                                const targetPlr = getComponentInParent(hitCollider, NetPlayer);
                                if (targetPlr && !targetPlr.isNull()) {
                                    targetPlr.method("RPC_AddForce").invoke(upForce);
                                    sendNotification("Yeeted Player!", false);
                                    return;
                                }

                                // Check for Item
                                const targetItem = getComponentInParent(hitCollider, GBOClass);
                                if (targetItem && !targetItem.isNull()) {
                                    // ForceMode 2 = Impulse (instant blast)
                                    targetItem.method("RPC_AddExternalForce").invoke(upForce, 2);
                                    sendNotification("Yeeted Item!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to launch the player or item up."
                }),
                new ButtonInfo({
                    buttonText: "rainbow player gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray) {
                            try {
                                const targetPlr = getComponentInParent(gunData.ray.method("get_collider").invoke(), NetPlayer);
                                if (targetPlr && !targetPlr.isNull()) {
                                    // Duration, Hue, Saturation, Brightness
                                    // Setting Hue to a random value every trigger pull
                                    const randomHue = Math.random();
                                    targetPlr.method("RPC_SetColorHSV").invoke(5.0, randomHue, 1.0, 1.0);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to change the player's color."
                }),
                new ButtonInfo({
                    buttonText: "heavy item gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return; // Hold Grip to aim
                        const gunData = renderGun();

                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                // 1. Get the physical object from the laser hit
                                const hitCollider = gunData.ray.method("get_collider").invoke();

                                // --- PART A: PHYSICAL WEIGHT (Mass) ---
                                // This makes it heavy on the floor
                                const rb = getComponentInParent(hitCollider, Rigidbody);
                                if (rb && !rb.isNull()) {
                                    rb.method("set_mass").invoke(10000.0); // 10 Tons
                                    rb.method("WakeUp").invoke(); // Force physics to update
                                }

                                // --- PART B: CARRY WEIGHT (Inventory) ---
                                // This makes it slow the player down to 0 speed
                                // We use GBIClass (GrabbableItem) from your Part 1 setup
                                const gbi = getComponentInParent(hitCollider, GBIClass);
                                if (gbi && !gbi.isNull()) {
                                    gbi.method("SetMass", 1).invoke(10000.0);
                                }

                                // Visual Feedback
                                sendNotification("Item is now EXTREMELY HEAVY", false);
                                // Optional: Change the item's color to Black to show it's 'Heavy'
                                const renderer = getComponentInParent(hitCollider, Renderer);
                                if (renderer) renderer.method("get_material").invoke().method("set_color").invoke([0, 0, 0, 1]);

                            } catch (e) {
                                console.error("Heavy Gun Error: " + e);
                            }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to make the item too heavy to move."
                }),
                new ButtonInfo({
                    buttonText: "zero weight gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return; // Must hold Grip to aim
                        const gunData = renderGun();
                        const ray = gunData.ray;

                        if (rightTrigger && ray && !ray.isNull()) {
                            try {
                                // 1. Get the collider the laser is hitting
                                const hitCollider = ray.method("get_collider").invoke();

                                // --- PART A: INVENTORY WEIGHT (Speed) ---
                                // This stops the item from slowing you down when held
                                const gbi = getComponentInParent(hitCollider, GBIClass);
                                if (gbi && !gbi.isNull()) {
                                    // We try to find the weight setter method (set_itemWeight or set_weight)
                                    gbi.method("SetMass", 1).invoke(0.001);
                                    gbi.field("_addToPlayerMassWhenHeld").value = false;
                                }

                                // --- PART B: PHYSICS MASS (Throwing) ---
                                // This makes the item light as air for the physics engine
                                const rb = getComponentInParent(hitCollider, Rigidbody);
                                if (rb && !rb.isNull()) {
                                    // Note: In Unity, setting mass to EXACTLY 0 can sometimes 
                                    // cause a crash, so we use 0.001 (weightless for players).
                                    rb.method("set_mass").invoke(0.001);
                                    rb.method("WakeUp").invoke();
                                }

                                sendNotification("Item is now Weightless!", false);
                                console.log("✓ Zero Weight applied to: " + hitCollider.method("get_name").invoke());

                            } catch (e) {
                                console.error("Zero Weight Gun Error: " + e);
                            }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to make the item weigh nothing."
                }),
                new ButtonInfo({
                    buttonText: "max sell gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun(); // Uses your existing laser logic

                        // We check if the laser is actually hitting something
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                // 1. Get the collider the laser touched
                                const hitCollider = gunData.ray.method("get_collider").invoke();

                                if (hitCollider && !hitCollider.isNull()) {
                                    // 2. Use your existing helper to find the GBI component 
                                    // It will search the object AND its parents
                                    const gbi = getComponentInParent(hitCollider, GBIClass);

                                    if (gbi && !gbi.isNull()) {
                                        // 3. Set the value
                                        gbi.method("SetAdditionalSellValue").invoke(999999);

                                        // Visual feedback
                                        sendNotification("Item Value Set to 999,999!", false);
                                        console.log("✓ Maxed value of: " + gbi.method("get_name").invoke());
                                    } else {
                                        // If we hit something that isn't a grabbable item
                                        sendNotification("Not a sellable item!", false);
                                    }
                                }
                            } catch (e) {
                                console.error("Max Sell Gun Error: " + e);
                            }
                        }
                    },
                    toolTip: "Aim at one specific item and pull trigger to maximize its value."
                }),
                new ButtonInfo({
                    buttonText: "max sell gun v2",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray) {
                            try {
                                const hitCollider = gunData.ray.method("get_collider").invoke();
                                const gbi = getComponentInParent(hitCollider, GBIClass);
                                if (gbi && !gbi.isNull()) {
                                    // This tells the server THIS item is worth 999,999
                                    gbi.method("RPC_SetAdditionalSellValue").invoke(999999);
                                    sendNotification("Item Value Set via RPC!", false);
                                }
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to make the item sell for 999,999."
                }),

            new ButtonInfo({
                buttonText: "TP ALL Gun",
                method: () => {
                    if (!rightGrab)
                        return;
                    const gunData = renderGun();
                    const ray = gunData.ray;
                    if (!rightTrigger)
                        return;
                    if (!ray || ray.isNull())
                        return;
                    try {
                        const hitPoint = ray.method("get_point").invoke();
                        const playerDict = NetPlayer.field("playerIDToNetPlayer").value;
                        const playerValues = playerDict.method("get_Values").invoke();
                        const enumerator = playerValues.method("GetEnumerator").invoke();
                        while (enumerator.method("MoveNext").invoke()) {
                            const netPlayer = enumerator.method("get_Current").invoke();
                            if (!netPlayer || netPlayer.handle.isNull())
                                continue;
                            if (netPlayer.method("get_IsMine").invoke())
                                continue;
                            netPlayer.method("RPC_Teleport").invoke(hitPoint);
                        }
                    }
                    catch (e) {
                        console.error("TP ALL Gun error:", e);
                    }
                },
                isTogglable: true,
                toolTip: "Teleports all players to your gun pointer."
            }),
            new ButtonInfo({
                buttonText: "Kick Gun",
                method: () => {
                    if (rightGrab) {
                        const gunData = renderGun();
                        const ray = gunData.ray;
                        if (rightTrigger) {
                            const gunTarget = getComponentInParent(ray.method("get_collider").invoke(), NetPlayer);
                            if (gunTarget && !gunTarget.handle.isNull() && time > tagGunDelay) {
                                if (!playerIsLocal(gunTarget)) {
                                    kickPlayer(gunTarget);
                                }
                            }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, trigger to kick the player."
            }),
            new ButtonInfo({
                buttonText: "Stinky Gun",
                method: () => {
                    if (rightGrab) {
                        const gunData = renderGun();
                        const ray = gunData.ray;
                        if (rightTrigger) {
                            const gunTarget = getComponentInParent(ray.method("get_collider").invoke(), NetPlayer);
                            if (gunTarget && !gunTarget.handle.isNull() && time > tagGunDelay) {
                                if (!playerIsLocal(gunTarget)) {
                                    gunTarget.method("RPC_TagAsStinky").invoke();
                                }
                            }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, trigger to make the player stinky."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Misc",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Stash Dupe",
                method: () => { weaponHooks(); stashDupeEnabled = true; },
                disableMethod: () => stashDupeEnabled = false,
                toolTip: "Lets you eject more times using your stash."
            }),
            new ButtonInfo({
                buttonText: "Bag/Quiver Hooks",
                method: () => { bagHooks(); sendNotification("bag/quiver hooks on (costs fps)", false); },
                isTogglable: false,
                toolTip: "Bags openable, grenade/salmon as bags, big capacities. Hooks hot getters: can't be turned off without a restart."
            }),
            new ButtonInfo({
                buttonText: "Change Eject Dupe Amount",
                method: () => {
                    ejectDupeIndex++;
                    ejectDupeIndex %= ejectDupeValues.length;
                    ejectDupeAmount = ejectDupeValues[ejectDupeIndex];
                    sendNotification("[MENU] New eject dupe amount: " + ejectDupeAmount, false);
                },
                isTogglable: false,
                toolTip: "Next amount for Stash Dupe."
            }),
            new ButtonInfo({
                buttonText: "Infinite Ammo",
                enableMethod: () => { weaponHooks(); InfAmmo = true; },
                disableMethod: () => { InfAmmo = false; },
                isTogglable: true,
                toolTip: "Guns and jetpack never run out."
            }),
            new ButtonInfo({
                buttonText: "Rapid Fire",
                method: () => {
                    if (!rightTrigger && !leftTrigger) return;
                    const player = NetPlayer.method("get_localPlayer").invoke();
                    if (!player || player.isNull()) return;
                    const fire = hand => {
                        const anchor = player.method("GetHandInteractor", 1).invoke(hand).field("_itemAnchor").value;
                        const item = anchor && !anchor.isNull() ? anchor.method("get_grabbableObject").invoke() : null;
                        if (item && !item.isNull()) item.method("HandleTriggerUse").invoke();
                    };
                    if (rightTrigger && time >= lastRapidFireRightTime) { lastRapidFireRightTime = time + getRapidFireDelay(); fire(1); }
                    if (leftTrigger && time >= lastRapidFireLeftTime) { lastRapidFireLeftTime = time + getRapidFireDelay(); fire(0); }
                },
                isTogglable: true,
                toolTip: "Hold trigger: the item in that hand fires over and over."
            }),
            new ButtonInfo({
                buttonText: "Inf Damage",
                enableMethod: () => { weaponHooks(); infDamage = true; },
                disableMethod: () => { infDamage = false; },
                isTogglable: true,
                toolTip: "Your weapons do max damage."
            }),
            new ButtonInfo({
                buttonText: "No Recoil",
                enableMethod: () => { weaponHooks(); noRecoil = true; },
                disableMethod: () => { noRecoil = false; },
                isTogglable: true,
                toolTip: "No recoil or spread."
            }),
            new ButtonInfo({
    buttonText: "VFX gun", toolTip: "Hold right grip to aim, trigger to play the picked VFX.",
    isTogglable: true,
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun();
        const ray = gunData.ray;

        if (rightTrigger && ray && !ray.isNull() && time > vfxGunDelay) {
            vfxGunDelay = time + 0.1;
            try {
                const hitPos = ray.method("get_point").invoke();
                const hitNormal = ray.method("get_normal").invoke();
                // Face the VFX away from the hit surface
                const lookRot = Quaternion.method("LookRotation", 1).invoke(hitNormal);
                playSelectedVFXAt(hitPos, lookRot);
            } catch (e) { }
        }
    }
}),
new ButtonInfo({
    buttonText: "spawn VFX at hand boi", toolTip: "Hold right grip + B to play the picked VFX at your hand.",
    isTogglable: true,
    method: () => {
        if (rightGrab && rightSecondary && time > tagGunDelay) {
            tagGunDelay = time + 0.1;
            try {
                const handPos = rightHandTransform.method("get_position").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();
                const backward = Vector3.method("op_Multiply", 2).invoke(forward, -1.0);
                const finalRot = Quaternion.method("LookRotation", 1).invoke(backward);
                playSelectedVFXAt(handPos, finalRot);
            } catch (e) { }
        }
    }
}),
new ButtonInfo({
    buttonText: "sfx", toolTip: "Hold right grip + B to play the picked SFX at your hand.",
    isTogglable: true,
    method: () => {
        // TRIGGER: Hold Right Grip + Right Secondary (B)
        if (rightGrab && rightSecondary && time > tagGunDelay) {
            tagGunDelay = time + 0.1; // Delay to prevent audio lag

            try {
                const handPos = rightHandTransform.method("get_position").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();
                const backward = Vector3.method("op_Multiply", 2).invoke(forward, -1.0);
                const finalRot = Quaternion.method("LookRotation", 1).invoke(backward);
                playSelectedSFXAt(handPos, finalRot);
            } catch (e) { }
        }
    }
}),
new ButtonInfo({
    buttonText: "SFX gun",
    isTogglable: true,
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun();
        const ray = gunData.ray;
        if (rightTrigger && ray && !ray.isNull() && time > tagGunDelay) {
            tagGunDelay = time + 0.1;
            try {
                const hitPos = ray.method("get_point").invoke();
                const hitNormal = ray.method("get_normal").invoke();
                const lookRot = Quaternion.method("LookRotation", 1).invoke(hitNormal);
                playSelectedSFXAt(hitPos, lookRot);
            } catch (_) { }
        }
    },
    toolTip: "Aim and pull trigger to play the selected SFX where your laser lands."
}),
// ---- world RPC mods (1.104.5) ----
new ButtonInfo({
    buttonText: "Fire Gun",
    isTogglable: true,
    method: () => worldGun((ray, pos) => acCls("FireManager").method("get_instance").invoke()
        .method("RPC_IgniteAt").invoke(pos, dmgSrc(), 10, 0, 3, 10.0)),
    toolTip: "Aim + trigger: sets fire where the laser lands."
}),
new ButtonInfo({
    buttonText: "Extinguish Near Me", isTogglable: false,
    method: () => {
        const p = rightHandTransform.method("get_position").invoke();
        acCls("FireManager").method("get_instance").invoke().method("RPC_ExtinguishInVolume").invoke(p, p, 30.0);
    },
    toolTip: "Puts out fires within 30m of your hand."
}),
new ButtonInfo({
    buttonText: "Real Explosion Gun",
    isTogglable: true,
    method: () => worldGun((ray, pos) => acCls("ExplosionManager").method("RPC_SpawnExplosion")
        .invoke(getCurrentRunnerSafe(), boomIdx, pos, dmgSrc(), __rpcInfo()), 0.3),
    toolTip: "Aim + trigger: spawns the selected Boom explosion through the game's ExplosionManager."
}),
new ButtonInfo({
    buttonText: "Shrink Ray Gun",
    isTogglable: true,
    method: () => worldGun((ray, pos) => acCls("NetSessionRPCs").field("_instance").value
        .method("RPC_FireShrinkRay").invoke(pos, __rpcInfo()), 0.5),
    toolTip: "Aim + trigger: fires the shrink ray machine's blast at the laser point."
}),
new ButtonInfo({
    buttonText: "Lightning Strike", isTogglable: false,
    method: () => acEach("ThunderController", t => t.method("RPC_Strike").invoke(1, Math.floor(Math.random() * 256)), "thunder (storm maps only)"),
    toolTip: "Calls a lightning strike on every thunder controller."
}),
new ButtonInfo({
    buttonText: "Launch Player Gun",
    isTogglable: true,
    method: () => playerGun(np => np.method("RPC_LaunchGhost").invoke(ui.vec3(0, 30, 0))),
    toolTip: "Aim at a player + trigger: launches them up."
}),
new ButtonInfo({
    buttonText: "Trampoline Bounce Gun",
    isTogglable: true,
    method: () => playerGun(np => {
        const t = acAll("Trampoline")[0];
        if (!t) { sendNotification("place a trampoline first", false); return; }
        t.method("RPC_BouncePlayer").invoke(playerRefOf(np));
    }),
    toolTip: "Aim at a player + trigger: bounces them off a trampoline (needs one spawned anywhere)."
}),
new ButtonInfo({
    buttonText: "Wet Gun",
    isTogglable: true,
    method: () => playerGun(np => np.method("RPC_SetWetActive").invoke(15.0)),
    toolTip: "Aim at a player + trigger: makes them wet for 15s."
}),
new ButtonInfo({
    buttonText: "Tomato Splat Gun",
    isTogglable: true,
    method: () => playerGun(np => {
        const t = acAll("TomatoItem")[0];
        if (!t) { sendNotification("spawn a tomato first", false); return; }
        t.method("RPC_Splat").invoke(playerRefOf(np));
    }),
    toolTip: "Aim at a player + trigger: tomato splat on them (needs a tomato in the lobby)."
}),
new ButtonInfo({
    buttonText: "Voodoo Prick Gun",
    isTogglable: true,
    method: () => playerGun(np => {
        const v = acAll("VoodooDollItem")[0];
        if (!v) { sendNotification("spawn a voodoo doll first", false); return; }
        v.method("RPC_Pricked").invoke(playerRefOf(np), ui.vec3(0, 0.5, 0), aimDir(1), __rpcInfo());
    }),
    toolTip: "Aim at a player + trigger: voodoo prick (needs a voodoo doll in the lobby)."
}),
new ButtonInfo({
    buttonText: "Push Gun",
    isTogglable: true,
    method: () => worldGun((ray, pos, col) => {
        const g = getComponentInParent(col, GBOClass);
        if (g && !g.isNull()) { g.method("RPC_AddExternalForceAtPosition").invoke(aimDir(40), pos, 1); return; }
        const r = getComponentInParent(col, acCls("NetPhysicsReceiver"));
        if (r && !r.isNull()) r.method("RPC_ApplyForce").invoke(aimDir(40), pos);
    }, 0.15),
    toolTip: "Aim + trigger: shoves items and physics objects away from you."
}),
new ButtonInfo({
    buttonText: "Wireframe Gun",
    isTogglable: true,
    method: () => worldGun(ray => {
        const w = acAll("WireframeGun")[0];
        if (!w) { sendNotification("spawn a wireframe gun first", false); return; }
        const a = plugin.gun.aim();
        w.method("RPC_ShootWireframe").invoke(ui.vec3(a.from[0], a.from[1], a.from[2]), aimDir(1), Math.floor(Math.random() * 4));
    }, 0.2),
    toolTip: "Aim + trigger: shoots wireframe shots (needs a wireframe gun in the lobby)."
}),
new ButtonInfo({
    buttonText: "Mob Stun Gun",
    isTogglable: true,
    method: () => worldGun((ray, pos, col) => {
        for (const n of ["MobController", "Monsters.Monster"]) {
            const m = getComponentInParent(col, acCls(n));
            if (m && !m.isNull()) { m.method("RPC_Stun").invoke(10.0); return; }
        }
    }),
    toolTip: "Aim at a mob + trigger: stuns it for 10s."
}),
new ButtonInfo({
    buttonText: "Stun All Mobs", isTogglable: false,
    method: () => { acEach("MobController", m => m.method("RPC_Stun").invoke(10.0), "mobs"); acAll("Monsters.Monster").forEach(m => { try { m.method("RPC_Stun").invoke(10.0); } catch (_) { } }); },
    toolTip: "Stuns every mob for 10s."
}),
new ButtonInfo({
    buttonText: "Thick Reactor Fog",
    isTogglable: true,
    enableMethod: () => acEach("ReactorCoreFogNetObject", f => f.method("RPC_SetFogDensity").invoke(1.0), "reactor fog"),
    disableMethod: () => acEach("ReactorCoreFogNetObject", f => f.method("RPC_SetFogDensity").invoke(0.0), "reactor fog"),
    toolTip: "Reactor fog all the way up (off clears it)."
}),
new ButtonInfo({
    buttonText: "Flip Gravity", isTogglable: false,
    method: () => acEach("EscherPuzzle.GravitySwitcher", g => g.method("RPC_SwitchGravity").invoke(), "gravity switcher (Escher area)"),
    toolTip: "Flips the Escher puzzle gravity."
}),
new ButtonInfo({
    buttonText: "Play Selected Song", isTogglable: false,
    method: () => acCls("NetSessionRPCs").method("RequestJukeboxSong").invoke(songIdx),
    toolTip: "Plays the selected Song on the jukebox."
}),
new ButtonInfo({
    buttonText: "Jukebox Volume Up", isTogglable: false,
    method: () => acCls("NetSessionRPCs").field("_instance").value.method("RPC_RequestJukeboxVolumeChange").invoke(true, __rpcInfo()),
    toolTip: "Jukebox volume +1 step."
}),
new ButtonInfo({
    buttonText: "Jukebox Volume Down", isTogglable: false,
    method: () => acCls("NetSessionRPCs").field("_instance").value.method("RPC_RequestJukeboxVolumeChange").invoke(false, __rpcInfo()),
    toolTip: "Jukebox volume -1 step."
}),
new ButtonInfo({
    buttonText: "Always Talk On Watch",
    isTogglable: true,
    enableMethod: () => { talkNext = talkRpc = 0; },
    method: () => watchTalk(true),
    disableMethod: () => watchTalk(false),
    toolTip: "Everyone on your watch channel hears you from their own watch, without holding yours to your mouth. You can't hear their watch talk while it's on."
}),
new ButtonInfo({
    buttonText: "Be A Monster",
    isTogglable: true,
    enableMethod: () => { formNext = 0; },
    method: beMonster,
    disableMethod: () => acCls("PlayerMonsterButtonTurnBack").method("TurnBack").invoke(),
    toolTip: "Turns you into the picked monster, everyone sees it. You drop what you're holding. Comes back after you die."
}),
...[["Speed Boost", "speed", "Your pushes send you faster."], ["Super Jump", "jump", "Pushing off sends you further."],
    ["Endless Air Jumps", "air", "Swing your hands hard in the air to jump again, as often as you want."]].map(([buttonText, kind, toolTip]) => new ButtonInfo({
    buttonText, isTogglable: true, toolTip,
    enableMethod: () => { moveNext[kind] = 0; }, method: () => moveMod(kind, true), disableMethod: () => moveMod(kind, false)
})),
...NICE_GUNS.map(([name, delay, tip, fn]) => new ButtonInfo({ buttonText: name, isTogglable: true, toolTip: "Aim at a player + trigger: " + tip, method: () => playerGun(fn, delay) })),
new ButtonInfo({
    buttonText: "Give Money Gun",
    isTogglable: true,
    method: () => playerGun(np => {
        __pay(p.moneyGive, n => np.method("RPC_AddPlayerMoney").invoke(n));
        sendNotification("sent " + p.moneyGive.toLocaleString("en-US") + " to " + (strVal(np.method("get_displayName").invoke()) || "player"), false);
    }, 1),
    toolTip: "Aim at a player + trigger: sends them the amount on the slider, once a second while you hold it."
}),
new ButtonInfo({
    buttonText: "Night Alarm", isTogglable: false,
    method: () => acEach("PlayerWatch", w => w.method("RPC_PlayNightAlarm").invoke(), "watches"),
    toolTip: "Plays the night alarm on every watch in the room."
}),
new ButtonInfo({
    buttonText: "Claim Narrator Mic", isTogglable: false,
    method: () => acEach("NarratorMic", m => m.method("TryClaim").invoke(), "narrator mic"),
    toolTip: "Grabs the narrator mic so your voice goes over it."
}),
new ButtonInfo({
    buttonText: "Yeet Board Gun",
    isTogglable: true,
    method: () => playerGun(np => {
        const id = np.method("get_Object").invoke().method("get_Id").invoke().field("Raw").value;
        acEach("SplineUsernameDisplay", d => d.method("RPC_TriggerYeet").invoke(id), "yeet board");
    }),
    toolTip: "Aim at a player + trigger: yeets them on the username board."
}),
new ButtonInfo({
    buttonText: "Yeet Board: My Name", isTogglable: false,
    method: () => {
        const n = String(NetPlayer.method("get_localPlayer").invoke().method("get_displayName").invoke().content);
        acEach("SplineUsernameDisplay", d => d.method("RPC_DisplayUsername").invoke(Il2Cpp.string(n)), "yeet board");
    },
    toolTip: "Shows your name on the username board."
}),
new ButtonInfo({
    buttonText: "Bad News",
    isTogglable: true,
    enableMethod: () => acEach("NewsroomNewController", c => c.method("RPC_SetBadNews").invoke(true), "newsroom"),
    disableMethod: () => acEach("NewsroomNewController", c => c.method("RPC_SetBadNews").invoke(false), "newsroom"),
    toolTip: "Flips the newsroom screen to bad news."
}),
new ButtonInfo({
    buttonText: "Unlock All Cosmetics",
    isTogglable: true,
    enableMethod: () => setCosmeticsOwned(true),
    disableMethod: () => setCosmeticsOwned(false),
    toolTip: "Your wardrobe shows everything as owned."
}),
new ButtonInfo({
    buttonText: "Keep My Cosmetics",
    isTogglable: true,
    enableMethod: () => { keep = { next: 0 }; },
    method: keepLook,
    disableMethod: () => { keep = null; },
    toolTip: "Saves what you wear and puts it back on after a restart."
}),
new ButtonInfo({ buttonText: "Turn Me Into Santa", isTogglable: false, method: santa, toolTip: "" }),
new ButtonInfo({
    buttonText: "Santa Name", isTogglable: true, toolTip: "Your name stays Santa Claus, off puts your own back.",
    enableMethod: () => nameOnly("Santa Name"), method: () => keepName("Santa Claus"), disableMethod: nameBack,
}),
new ButtonInfo({ buttonText: "Save Outfit", isTogglable: false, method: () => lookSlot(true), toolTip: "" }),
new ButtonInfo({ buttonText: "Wear Saved Outfit", isTogglable: false, method: () => lookSlot(false), toolTip: "" }),
new ButtonInfo({
    buttonText: "All Items Grabbable",
    enableMethod: () => {
        try {
            GBOClass.method("get_canGrab").implementation = function () { 
                return true; 
            };
            try { GBOClass.method("get_forceDisableGrab").implementation = function () { return false; }; } catch (_) { }
            try { GBOClass.method("set_forceDisableGrab").implementation = function (_v) { }; } catch (_) { }
            try { GBOClass.method("CanBeGrabbedBy", 1).implementation = function (_who) { return true; }; } catch (_) { }
            try { GBIClass.method("get_canGrab").implementation = function () { return true; }; } catch (_) { }
            try { AssemblyCSharp.class("AnimalCompany.ItemGrabHandle").method("get_canGrab").implementation = function () { return true; }; } catch (_) { }
            
            sendNotification("All Grabbable ON", false);
        }
        catch (e) {
            sendNotification("All Grabbable: " + e, false);
        }
    },
    disableMethod: () => {
        try {
            GBOClass.method("get_canGrab").implementation = null;
            try { GBOClass.method("get_forceDisableGrab").implementation = null; } catch (_) { }
            try { GBOClass.method("set_forceDisableGrab").implementation = null; } catch (_) { }
            try { GBOClass.method("CanBeGrabbedBy", 1).implementation = null; } catch (_) { }
            try { GBIClass.method("get_canGrab").implementation = null; } catch (_) { }
            try { AssemblyCSharp.class("AnimalCompany.ItemGrabHandle").method("get_canGrab").implementation = null; } catch (_) { }
            
            sendNotification("All Grabbable OFF", false);
        }
        catch (e) { }
    },
    isTogglable: true,
    toolTip: "Any item can be grabbed regardless of ownership or state."
}),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Whitelist mods",
                method: () => { currentCategory = 5; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to Other Players."
            }),
            new ButtonInfo({
                buttonText: "Whitelist gun",
                method: () => {
                    if (!rightGrab) {
                        gunColor = [0.08, 0.08, 0.08, 0.75];
                        return;
                    }
                    const gunData = renderGun();
                    const ray = gunData.ray;
                    let targetrig = null;
                    if (ray && !ray.isNull()) {
                        const gunTarget = getComponentInParent(ray.method("get_collider").invoke(), NetPlayer);
                        if (gunTarget && !gunTarget.handle.isNull() && !playerIsLocal(gunTarget)) {
                            targetrig = gunTarget;
                            const isWhitelisted = wlNames.has(strVal(targetrig.field("_userID").value));
                            gunColor = isWhitelisted ? [0.2, 1.0, 0.3, 1.0] : [1.0, 0.2, 0.2, 1.0];
                        }
                        else {
                            gunColor = [0.08, 0.08, 0.08, 0.75];
                        }
                    }
                    const pulled = rightTrigger && !wlGunTrig;
                    wlGunTrig = rightTrigger;
                    if (pulled) {
                        if (targetrig && !targetrig.isNull()) {
                            wlRefresh();
                            const id = strVal(targetrig.field("_userID").value);
                            if (id) gunColor = wlToggle(id) ? [0.2, 1.0, 0.3, 1.0] : [1.0, 0.2, 0.2, 1.0];
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Point at player and pull trigger to whitelist/unwhitelist them. Green = whitelisted, Red = not.",
                disableMethod: () => { gunColor = [0.08, 0.08, 0.08, 0.75]; },
            }),
            new ButtonInfo({
                buttonText: "Unwhitelist all",
                method: () => {
                    whitelist = [];
                    wlNames.clear();
                    sendNotification("Whitelist cleared", false);
                },
                isTogglable: false,
                toolTip: "Clears the entire whitelist."
            }),
            // Add this button to your buttons array (I recommend adding it to the Whitelist category - category 10)

            new ButtonInfo({
                buttonText: "Whitelist All Players",
                method: () => {
                    wlRefresh();
                    wlLobby.forEach(x => wlNames.set(x.id, x.name));
                    wlRefresh();
                    sendNotification(wlLobby.length ? "Whitelisted: " + wlLobby.map(x => x.name).join(", ") : "No other players here", false);
                },
                isTogglable: false,
                toolTip: "Adds all players in the lobby to your whitelist instantly."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Fly (thumb)",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.02;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_thumbValue").value > 0.8) {
                                    const handForward = rig.field("handRight").value.method("get_forward").invoke();
                                    const flyForce = Vector3.method("op_Multiply", 2).invoke(handForward, p.wlFlySpeed * 0.08);
                                    rig.method("RPC_AddForce", 1).invoke(flyForce);
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players fly where they point with their thumb down."
            }),
new ButtonInfo({
    buttonText: "Whitelist: Orbit Test",
    isTogglable: true,
    method: () => {
        const selectedName = prefabList[prefabIndex];
        const delta = __dt();

        // 1. Loop through everyone you have whitelisted
        for (let i = 0; i < whitelist.length; i++) {
            const rig = whitelist[i];
            if (!rig || rig.handle.isNull()) continue;

            const playerID = rig.field("_userID").value.toString();
            
            // 2. Check if this player already has an orbit assigned
            if (!whitelistOrbitData.has(playerID) || lastOrbitPrefab !== selectedName) {
                // If prefab changed, clean up the old one first
                if (whitelistOrbitData.has(playerID)) {
                    whitelistOrbitData.get(playerID).prefabs.forEach(p => despawnNetworkThing(p));
                }

                // Setup new orbit for this player
                let newPrefabs = [];
                let newOrbs = [];
                const count = 16;
                const head = rig.method("get_view").invoke().method("get_head").invoke();
                const centerPos = getTransform(head).method("get_position").invoke();

                for (let j = 0; j < count; j++) {
                    let angle = (Math.PI * 2 / count) * j;
                    // Calculate spawn position
                    const offset = [Math.cos(angle) * 4.5, 0, Math.sin(angle) * 4.5];
                    const spawnPos = Vector3.method("op_Addition", 2).invoke(centerPos, offset);
                    
                    let no = spawnNetworkPrefab(selectedName, spawnPos, identityQuaternion);
                    if (no && !no.isNull()) {
                        newPrefabs.push(no);
                        let tf = no.method("get_gameObject").invoke().method("get_transform").invoke();
                        newOrbs.push({ transform: tf, angle: angle });
                    }
                }
                whitelistOrbitData.set(playerID, { prefabs: newPrefabs, orbData: newOrbs });
                lastOrbitPrefab = selectedName;
                continue; 
            }

            // 3. UPDATE POSITIONS (The actual spinning logic)
            const data = whitelistOrbitData.get(playerID);
            const head = rig.method("get_view").invoke().method("get_head").invoke();
            const currentCenter = getTransform(head).method("get_position").invoke();

            for (let orb of data.orbData) {
                // Spin speed: 1.5
                orb.angle += 1.5 * delta;
                const offset = [Math.cos(orb.angle) * 4.5, 0, Math.sin(orb.angle) * 4.5];
                const newPos = Vector3.method("op_Addition", 2).invoke(currentCenter, offset);
                
                orb.transform.method("set_position").invoke(newPos);
            }
        }
    },
    disableMethod: () => {
        // Clean up every orbit for every whitelisted player
        whitelistOrbitData.forEach((data, id) => {
            data.prefabs.forEach(p => despawnNetworkThing(p));
        });
        whitelistOrbitData.clear();
        lastOrbitPrefab = "";
        sendNotification("Whitelist Orbits Cleared", false);
    },
    toolTip: "Every whitelisted player gets 16 of your selected prefabs orbiting their head."
}),
            new ButtonInfo({ buttonText: "Whitelist Planks", isTogglable: true, toolTip: "whitelisted players get a plank under each hand while they hold grip",
                method: wlPlankTick, disableMethod: wlPlanksOff }),
            ...WL_GUNS.map(g => new ButtonInfo({ buttonText: g[0], isTogglable: true, toolTip: g[2] + " (their right grip + trigger)", method: () => wlGun(g) })),
            new ButtonInfo({
                buttonText: "Whitelist Hand RPG",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.05;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    spawnNetworkPrefab("RPGRocket", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players can shoot rockets by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Flare",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.1;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    const no = spawnNetworkPrefab("FlareGunProjectile", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                    if (!no)
                                        continue;
                                    const rb = __gen(no, "GetComponent", 1, Rigidbody).invoke();
                                    if (rb && !rb.isNull()) {
                                        rb.method("set_isKinematic").invoke(false);
                                        rb.method("WakeUp").invoke();
                                        rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(hand.method("get_forward").invoke(), 20));
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players shoot flares by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Car",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.5;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    const no = spawnNetworkPrefab("Vehicle_Buggy", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                    if (!no)
                                        continue;
                                    const rb = __gen(no, "GetComponent", 1, Rigidbody).invoke();
                                    if (rb && !rb.isNull()) {
                                        rb.method("set_isKinematic").invoke(false);
                                        rb.method("WakeUp").invoke();
                                        rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(hand.method("get_forward").invoke(), 20));
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch cars by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Crate",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.1;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    __spawnItem(Il2Cpp.string("item_prefab/item_crate"), hand.method("get_position").invoke(), hand.method("get_rotation").invoke(), NULL);
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch crates by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Suitcase",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.1;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    __spawnItem(Il2Cpp.string("item_prefab/item_pelican_case"), hand.method("get_position").invoke(), hand.method("get_rotation").invoke(), NULL);
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch suitcases by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Bomb",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.5;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    const no = spawnNetworkPrefab("BombController", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                    if (!no)
                                        continue;
                                    const rb = __gen(no, "GetComponent", 1, Rigidbody).invoke();
                                    if (rb && !rb.isNull()) {
                                        rb.method("set_isKinematic").invoke(false);
                                        rb.method("WakeUp").invoke();
                                        rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(hand.method("get_forward").invoke(), 20));
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch bombs by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Egg",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.3;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    const no = spawnNetworkPrefab("ExplosiveEgg", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                    if (!no)
                                        continue;
                                    const rb = __gen(no, "GetComponent", 1, Rigidbody).invoke();
                                    if (rb && !rb.isNull()) {
                                        rb.method("set_isKinematic").invoke(false);
                                        rb.method("WakeUp").invoke();
                                        rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(hand.method("get_forward").invoke(), 20));
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch explosive eggs by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Balloon",
                method: () => {
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.3;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    spawnNetworkPrefab("InflatedBalloon", hand.method("get_position").invoke(), hand.method("get_rotation").invoke());
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players launch balloons by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Hand Giveaway",
                method: () => {
                    function rand(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
                    if (time > tagGunDelay) {
                        tagGunDelay = time + 0.3;
                        for (let i = 0; i < whitelist.length; i++) {
                            const rig = whitelist[i];
                            if (!rig)
                                continue;
                            try {
                                const righthandfingas = getRightFingers(rig);
                                if (!righthandfingas || righthandfingas.isNull())
                                    continue;
                                if (righthandfingas.field("_indexValue").value > 0.8 &&
                                    righthandfingas.field("_middleValue").value > 0.8 &&
                                    righthandfingas.field("_thumbValue").value > 0.8) {
                                    const hand = rig.field("handRight").value;
                                    const randItem = itemIDs[rand(0, itemIDs.length - 1)];
                                    __spawnItem(Il2Cpp.string("item_prefab/" + randItem), hand.method("get_position").invoke(), hand.method("get_rotation").invoke(), NULL);
                                }
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players get random items by pointing fist (all fingers down)."
            }),
            new ButtonInfo({
                buttonText: "Whitelist Disintegrate",
                method: () => {
                    for (let i = 0; i < whitelist.length; i++) {
                        const whitelistedPlayer = whitelist[i];
                        if (!whitelistedPlayer || whitelistedPlayer.handle.isNull())
                            continue;
                        const playerID = whitelistedPlayer.field("_userID").value.toString();
                        if (!whitelistDisintegrateDelays[playerID])
                            whitelistDisintegrateDelays[playerID] = 0;
                        try {
                            const righthandfingas = getRightFingers(whitelistedPlayer);
                            if (!righthandfingas || righthandfingas.isNull())
                                continue;
                            if (righthandfingas.field("_thumbValue").value > 0.8 && time > whitelistDisintegrateDelays[playerID]) {
                                whitelistDisintegrateDelays[playerID] = time + 1.0;
                                const whitelistPos = getTransform(whitelistedPlayer).method("get_position").invoke();
                                let lowestDistance = Number.MAX_SAFE_INTEGER;
                                let nearestPlayer = null;
                                const playerDict = NetPlayer.field("playerIDToNetPlayer").value;
                                const playerValues = playerDict.method("get_Values").invoke();
                                const enumerator = playerValues.method("GetEnumerator").invoke();
                                while (enumerator.method("MoveNext").invoke()) {
                                    const player = enumerator.method("get_Current").invoke();
                                    if (!player || player.handle.isNull())
                                        continue;
                                    if (playerIsLocal(player))
                                        continue;
                                    if (player.field("_userID").value.toString() === playerID)
                                        continue;
                                    const dist = Vector3.method("Distance").invoke(whitelistPos, getTransform(player).method("get_position").invoke());
                                    if (dist < lowestDistance) {
                                        lowestDistance = dist;
                                        nearestPlayer = player;
                                    }
                                }
                                if (nearestPlayer && !nearestPlayer.handle.isNull()) {
                                    const targetPos = getTransform(nearestPlayer).method("get_position").invoke();
                                    const NetworkRunnerInst = SFXManager.field("_instance").value.method("get__currentRunner").invoke();
                                    const allVFX = [VFXTypes.MuzzleFlash_Shotgun, VFXTypes.CrateBreak, VFXTypes.Explosion_FlareGun, VFXTypes.Explosion_Coins, VFXTypes.Portal_Teleport, VFXTypes.Autumn_Leaves_Burst, VFXTypes.MeatExplosion_1, VFXTypes.MeatExplosion_2, VFXTypes.MeatExplosion_Headshot, VFXTypes.ConfettiBurst, VFXTypes.Ethereal_Void, VFXTypes.FuelExplosion];
                                    for (const vfxType of allVFX) {
                                        rpcPlayVFX(NetworkRunnerInst, vfxType, targetPos, identityQuaternion);
                                    }
                                    nearestPlayer.method("RPC_Teleport").invoke([0, -9999999, 0]);
                                    nearestPlayer.method("RPC_AddForce").invoke(Vector3.method("op_Multiply", 2).invoke(getTransform(nearestPlayer).method("get_forward").invoke(), 1500 * deltaTime));
                                    nearestPlayer.method("RPC_SetColorHSV").invoke(NaN, NaN, NaN, NaN);
                                }
                            }
                        }
                        catch (e) {
                            console.error("Whitelist disintegrate error: " + e);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Whitelisted players disintegrate nearest player by pressing thumb (1s cooldown)."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Prefab Stuff",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to main menu."
            }),
            new ButtonInfo({
                buttonText: "Prefab ID+",
                method: () => {
                   prefabIndex++
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Prefab: " + prefabList[prefabIndex], false);
                },
                isTogglable: false,
                toolTip: "Changes the prefab to spawn. Hold right grip to go back."
            }),
             new ButtonInfo({
                buttonText: "Prefab ID-",
                method: () => {
                   prefabIndex--
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Prefab: " + prefabList[prefabIndex], false);
                },
                isTogglable: false,
                toolTip: "Changes the prefab to spawn. Hold right grip to go back."
            }),
            new ButtonInfo({
                buttonText: "Spawn Prefab",
                method: () => {
                    const no = spawnNetworkPrefab(prefabList[prefabIndex], rightHandTransform.method("get_position").invoke(), rightHandTransform.method("get_rotation").invoke());
                    if (no && !no.isNull()) sendNotification("Spawned: " + prefabList[prefabIndex], false);
                },
                isTogglable: false,
                toolTip: "Spawns selected prefab at right hand."
            }),
            new ButtonInfo({
                buttonText: "Prefab Gun",
                method: () => {
                    if (!rightGrab) return;
                    const ray = renderGun().ray;
                    if (!ray || ray.isNull() || !rightTrigger || time < mobGunDelay) return;
                    mobGunDelay = time + getPrefabSpawnDelay();
                    const no = spawnNetworkPrefab(prefabList[prefabIndex], ray.method("get_point").invoke(), identityQuaternion);
                    if (no && !no.isNull()) sendNotification("Spawned: " + prefabList[prefabIndex], false);
                },
                isTogglable: true,
                toolTip: "Shoots selected prefab where you aim (hold grip + trigger)."
            }),
            new ButtonInfo({
                    buttonText: "ChristmasBox Orbit self",
                    method: () => {
                        const center = AssemblyCSharp.class("AnimalCompany.PlayerController").method("get_instance").invoke().method("get_head").invoke();
                        function spawnorbitobject() {
                            orbiters = [];
                            for (let i = 0; i < 8; i++) {
                                let angle = Math.PI * 2 / 8 * i;
                                const offset = Vector3.alloc();
                                offset.method(".ctor").overload("System.Single", "System.Single", "System.Single").invoke(Math.cos(angle) * 6.5, 0, Math.sin(angle) * 6.5);
                                let centerPos2 = center.method("get_position").invoke();
                                let spawnPos = Vector3.method("op_Addition").invoke(centerPos2, [offset.field("x").value, offset.field("y").value, offset.field("z").value]);
                                let no = spawnNetworkPrefab("ChristmasBox", spawnPos, Quaternion.method("get_identity").invoke());
                                if (!no)
                                    continue;
                                orbitprefabs.push(no);
                                let go = no.method("get_gameObject").invoke();
                                if (!go)
                                    continue;
                                let tf = go.method("get_transform").invoke();
                                orbiters.push({ transform: tf, angle });
                            }
                        }
                        if (orbitprefabs.length < 4)
                            spawnorbitobject();
                        let delta = __dt();
                        let centerPos = center.method("get_position").invoke();
                        for (let orb of orbiters) {
                            orb.angle += 1.5 * delta;
                            const offset = Vector3.alloc();
                            offset.method(".ctor").overload("System.Single", "System.Single", "System.Single").invoke(Math.cos(orb.angle) * 6.5, 0, Math.sin(orb.angle) * 6.5);
                            let newPos = Vector3.method("op_Addition").invoke(centerPos, [offset.field("x").value, offset.field("y").value, offset.field("z").value]);
                            orb.transform.method("set_position").invoke(newPos);
                        }
                    },
                    disableMethod: () => {
                        for (let i = 0; i < orbitprefabs.length; i++) {
                            const prefab = orbitprefabs[i];
                            if (!prefab)
                                return;
                            const runner = prefab.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(prefab);
                            }
                        }
                        orbitprefabs = [];
                        orbiters = [];
                    },
                    isTogglable: true,
                    toolTip: "Creates 8 selling machines that orbit you."
                }),
                new ButtonInfo({
    buttonText: "moving selling machine",
    isTogglable: true,
    enableMethod: () => {
        sendNotification("Point and hold Trigger to guide the machine.", false);
    },
    disableMethod: () => {
        try { despawnNetworkThing(controlledMachine); } catch (_) { }
        controlledMachine = null;
        machineTargetPos = null;
    },
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun(); // Uses your existing laser logic
        const ray = gunData.ray;

        try {
            // 1. If we haven't spawned our machine yet, spawn it!
            if (controlledMachine == null || controlledMachine.handle.isNull()) {
                const myPos = getTransform(bodyCollider).method("get_position").invoke();
                controlledMachine = spawnNetworkPrefab("ItemSellingMachineController", myPos, identityQuaternion);
                return;
            }

            // 2. Take Authority so we can move it for everyone
            requestStateAuthoritySafe(controlledMachine);

            // 3. Update the Target Position with the laser
            if (rightTrigger && ray && !ray.handle.isNull()) {
                machineTargetPos = ray.method("get_point").invoke();
            }

            // 4. LERP (The Slow Movement)
            if (machineTargetPos != null) {
                const machineTF = controlledMachine.method("get_transform").invoke();
                const currentPos = machineTF.method("get_position").invoke();
                
                const moveStep = deltaTime * 8.0;
                const nextPos = Vector3.method("MoveTowards", 3).invoke(currentPos, machineTargetPos, moveStep);
                
                machineTF.method("set_position").invoke(nextPos);
            }
        } catch (e) { }
    },
    toolTip: "Spawns a selling machine. Right grip aims, trigger moves it there."
}),
new ButtonInfo({
    buttonText: "moving currently selected prefab",
    isTogglable: true,
    enableMethod: () => { sendNotification("Guiding Prefab Drone...", false); },
    disableMethod: () => {
        try { despawnNetworkThing(controlledPrefab); } catch (_) { }
        controlledPrefab = null;
        prefabTargetPos = null;
    },
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun();
        const ray = gunData.ray;

        try {
            // 1. SPAWN if we don't have one yet
            if (controlledPrefab == null || controlledPrefab.handle.isNull()) {
                const name = prefabList[prefabIndex];
                const myPos = getTransform(bodyCollider).method("get_position").invoke();
                controlledPrefab = spawnNetworkPrefab(name, myPos, identityQuaternion);
                return;
            }

            // 2. AUTHORITY
            requestStateAuthoritySafe(controlledPrefab);

            // 3. TARGETING
            if (rightTrigger && ray && !ray.isNull()) {
                prefabTargetPos = ray.method("get_point").invoke();
            }

            // 4. LERP
            if (prefabTargetPos != null) {
                const tf = controlledPrefab.method("get_transform").invoke();
                const currentPos = tf.method("get_position").invoke();
                
                const nextPos = Vector3.method("MoveTowards", 3).invoke(currentPos, prefabTargetPos, deltaTime * 8.0);
                tf.method("set_position").invoke(nextPos);

                // Disable physics while controlling
                const rb = __gen(controlledPrefab, "GetComponent", 1, Rigidbody).invoke();
                if (rb) rb.method("set_isKinematic").invoke(true);
            }
        } catch (e) { }
    },
    toolTip: "Spawns the picked prefab. Right grip aims, trigger moves it there."
}),
new ButtonInfo({
    buttonText: "Hold All Mobs", toolTip: "Spawns one of every mob and holds them at your right hand.",
    isTogglable: true,
    enableMethod: () => {
        releaseHeldObjects(heldMobObjects, true);
        mobQueue = mobQueue.filter(q => !q.held);
        queueHeldMobs();
        sendNotification(`Spawning ${mobIDs.length} mobs...`, false);
    },
    method: () => {
        try { updateHeldEntries(heldMobObjects, rightHandTransform, 1.5, 0.5); } catch (e) { console.error("Hold Mobs Error: " + e); }
    },
    disableMethod: () => {
        mobQueue = mobQueue.filter(q => !q.held);
        releaseHeldObjects(heldMobObjects, true);
        sendNotification("Monsters Released.", false);
    }
}),
new ButtonInfo({
    buttonText: "Hold All Prefabs", toolTip: "Holds a stack of the picked prefab at your right hand.",
    isTogglable: true,
    enableMethod: () => {
        releaseHeldObjects(heldPrefabObjects, true);
        const selectedPrefab = prefabList[prefabIndex];
        heldPrefabObjects = spawnHeldPrefabEntries(selectedPrefab);
        sendNotification(`Holding stack of ${selectedPrefab}`, false);
    },
    method: () => {
        try { updateHeldEntries(heldPrefabObjects, rightHandTransform, 0.5, 0.75); } catch (e) { }
    },
    disableMethod: () => {
        releaseHeldObjects(heldPrefabObjects, true);
        sendNotification("Prefabs Dropped.", false);
    }
}),
            new ButtonInfo({
                buttonText: "Selected Prefab Hand Follow",
                method: () => {
                    updateFollowedPrefab();
                },
                disableMethod: () => {
                    clearFollowedPrefab();
                },
                isTogglable: true,
                toolTip: "Keeps exactly one selected prefab synced to your right hand like you are holding it."
            }),
            new ButtonInfo({
                buttonText: "Selected Mob Hand Follow",
                method: () => {
                    updateFollowedMob();
                },
                disableMethod: () => {
                    clearFollowedMob();
                },
                isTogglable: true,
                toolTip: "Keeps one instance of your currently selected mob synced to your right hand."
            }),
            new ButtonInfo({
                buttonText: "Selected Mob Hand Follow Offset",
                method: () => {
                    updateFollowedMobWithOffset(2.00);
                },
                disableMethod: () => {
                    clearFollowedMob();
                },
                isTogglable: true,
                toolTip: "Keeps one instance of your currently selected mob in front of your right hand to reduce collisions."
            }),
            new ButtonInfo({
                buttonText: "ChristmasBox Prefab Hand Follow",
                method: () => {
                    updateFollowedPrefabByName("ChristmasBox", 1.25);
                },
                disableMethod: () => {
                    clearFollowedPrefab();
                },
                isTogglable: true,
                toolTip: "Keeps a ChristmasBox prefab synced to your right hand."
            }),
            new ButtonInfo({
                buttonText: "Vehicle Buggy Prefab Hand Follow",
                method: () => {
                    updateFollowedPrefabByName("Vehicle_Buggy", 1.50);
                },
                disableMethod: () => {
                    clearFollowedPrefab();
                },
                isTogglable: true,
                toolTip: "Keeps a Vehicle_Buggy prefab synced to your right hand."
            }),
            new ButtonInfo({
                buttonText: "Selling Machine Prefab Hand Follow",
                method: () => {
                    updateFollowedPrefabByName("ItemSellingMachineController", 2.00);
                },
                disableMethod: () => {
                    clearFollowedPrefab();
                },
                isTogglable: true,
                toolTip: "Keeps an ItemSellingMachineController prefab synced to your right hand."
            }),
            new ButtonInfo({
                buttonText: "GiantRock Prefab Hand Follow",
                method: () => {
                    updateFollowedPrefabByName("GiantRockObject", 1.50);
                },
                disableMethod: () => {
                    clearFollowedPrefab();
                },
                isTogglable: true,
                toolTip: "Keeps a GiantRockObject prefab synced to your right hand."
            }),
                new ButtonInfo({
                    buttonText: "orbit test",
                    method: () => {
                        const center = AssemblyCSharp.class("AnimalCompany.PlayerController").method("get_instance").invoke().method("get_head").invoke();
                        const name = prefabList[prefabIndex];
                        function spawnorbitobject() {
                            for (let i = 0; i < orbitprefabs.length; i++) {
                                despawnNetworkThing(orbitprefabs[i]);
                            }
                            orbitprefabs = [];
                            orbiters = [];
                            orbitPrefabName = name;
                            const count = 16;

                            for (let i = 0; i < count; i++) {
                                let angle = Math.PI * 2 / count * i;

                                const offset = Vector3.alloc();
                                offset.method(".ctor")
                                    .overload("System.Single", "System.Single", "System.Single")
                                    .invoke(Math.cos(angle) * 6.5, 0, Math.sin(angle) * 6.5);

                                let centerPos2 = center.method("get_position").invoke();

                                let spawnPos = Vector3.method("op_Addition").invoke(centerPos2, [
                                    offset.field("x").value,
                                    offset.field("y").value,
                                    offset.field("z").value
                                ]);

                                let no = spawnNetworkPrefab(name, spawnPos, Quaternion.method("get_identity").invoke());

                                if (!no) continue;

                                orbitprefabs.push(no);

                                let go = no.method("get_gameObject").invoke();
                                if (!go) continue;

                                let tf = go.method("get_transform").invoke();
                                orbiters.push({ transform: tf, angle });
                            }
                        }
                        if (orbitprefabs.length < 4 || orbitPrefabName !== name)
                            spawnorbitobject();
                        let delta = __dt();
                        let centerPos = center.method("get_position").invoke();
                        for (let orb of orbiters) {
                            orb.angle += 1.5 * delta;
                            const offset = Vector3.alloc();
                            offset.method(".ctor").overload("System.Single", "System.Single", "System.Single").invoke(Math.cos(orb.angle) * 6.5, 0, Math.sin(orb.angle) * 6.5);
                            let newPos = Vector3.method("op_Addition").invoke(centerPos, [offset.field("x").value, offset.field("y").value, offset.field("z").value]);
                            orb.transform.method("set_position").invoke(newPos);
                        }
                    },
                    disableMethod: () => {
                        for (let i = 0; i < orbitprefabs.length; i++) {
                            despawnNetworkThing(orbitprefabs[i]);
                        }
                        orbitPrefabName = "";
                        orbitprefabs = [];
                        orbiters = [];
                    },
                    isTogglable: true,
                    toolTip: "Creates 16 of your selected prefabs that orbit you."
                }),
            new ButtonInfo({
                buttonText: "Rocket Launcher",
                method: () => {
                    if (!rightGrab)
                        return;
                    if (!rightTrigger)
                        return;
                    try {
                        const position = rightHandTransform.method("get_position").invoke();
                        const rotation = rightHandTransform.method("get_rotation").invoke();
                        spawnNetworkPrefab("RPGRocket", position, rotation);
                    }
                    catch (e) {
                        console.error("RocketLauncher error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + trigger to shoot rockets."
            }),
            new ButtonInfo({
                buttonText: "boomspear",
                method: () => {
                    if (!rightGrab)
                        return;
                    if (!rightTrigger)
                        return;
                    try {
                        const position = rightHandTransform.method("get_position").invoke();
                        const rotation = rightHandTransform.method("get_rotation").invoke();
                        spawnNetworkPrefab("RPGRocketSpear", position, rotation);
                    }
                    catch (e) {
                        console.error("boomspear error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + trigger to shoot boomspears."
            }),
            new ButtonInfo({
                buttonText: "egg",
                method: () => {
                    if (!rightGrab)
                        return;
                    if (!rightTrigger)
                        return;
                    try {
                        const position = rightHandTransform.method("get_position").invoke();
                        const rotation = rightHandTransform.method("get_rotation").invoke();
                        spawnNetworkPrefab("RPGRocketEgg", position, rotation);
                    }
                    catch (e) {
                        console.error("boomspear error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + trigger to shoot egg rockets."
            }),
            new ButtonInfo({
    buttonText: "Cycle Flare Delay",
    isTogglable: false,
    method: () => {
        cycleFlareDelayMode();
    },
    toolTip: "Cycles flare launcher delay between zero, half, and normal."
}),
new ButtonInfo({
    buttonText: "flare",
    isTogglable: true,
    method: () => {
        // TRIGGER: Hold Grip + Trigger on Right Hand
        if (rightGrab && rightTrigger && time > tagGunDelay) {
            tagGunDelay = time + getCurrentFlareDelay();

            try {
                const pos = rightHandTransform.method("get_position").invoke();
                const rot = rightHandTransform.method("get_rotation").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();

                // 1. Spawn Flare
                const netObj = spawnNetworkPrefab("FlareGunProjectile", pos, rot);

                if (netObj && !netObj.handle.isNull()) {
                    netObj.method("RequestStateAuthority").invoke();
                    
                    const rb = __gen(netObj, "GetComponent", 1, Rigidbody).invoke();
                    if (rb && !rb.isNull()) {
                        rb.method("set_isKinematic").invoke(false);
                        rb.method("WakeUp").invoke();
                        
                        // 2. Launch Forward (Speed: 25.0)
                        const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 25.0);
                        rb.method("set_linearVelocity").invoke(velocity);
                    }
                }
            } catch (e) { console.error("Flare Launcher Error: " + e); }
        }
    },
    toolTip: "Hold right grip + trigger to shoot flares."
}),
new ButtonInfo({
    buttonText: "Giant Rock Launcher",
    isTogglable: true,
    method: () => {
        if (rightGrab && rightTrigger && time > tagGunDelay) {
            tagGunDelay = time + 0.35;

            try {
                const pos = rightHandTransform.method("get_position").invoke();
                const rot = rightHandTransform.method("get_rotation").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();
                const netObj = spawnNetworkPrefab("GiantRockObject", pos, rot);

                if (netObj && !netObj.handle.isNull()) {
                    requestStateAuthoritySafe(netObj);

                    const rb = getRigidbodySafe(netObj);
                    if (rb && !rb.isNull()) {
                        rb.method("set_isKinematic").invoke(false);
                        rb.method("WakeUp").invoke();
                        const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 22.0);
                        rb.method("set_linearVelocity").invoke(velocity);
                    }
                }
            } catch (e) { console.error("Giant Rock Launcher Error: " + e); }
        }
    },
    toolTip: "Hold right grip + trigger to shoot giant rocks."
}),
new ButtonInfo({
    buttonText: "car",
    isTogglable: true,
    method: () => {
        if (rightGrab && rightTrigger && time > tagGunDelay) {
            tagGunDelay = time + 0.6; // Higher cooldown to prevent buggy lag

            try {
                const pos = rightHandTransform.method("get_position").invoke();
                const rot = rightHandTransform.method("get_rotation").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();

                // 1. Spawn Buggy
                const netObj = spawnNetworkPrefab("Vehicle_Buggy", pos, rot);

                if (netObj && !netObj.handle.isNull()) {
                    netObj.method("RequestStateAuthority").invoke();
                    
                    const rb = __gen(netObj, "GetComponent", 1, Rigidbody).invoke();
                    if (rb && !rb.isNull()) {
                        rb.method("set_isKinematic").invoke(false);
                        rb.method("WakeUp").invoke();
                        
                        // 2. Launch Forward (Speed: 30.0)
                        const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 30.0);
                        rb.method("set_linearVelocity").invoke(velocity);
                    }
                }
            } catch (e) { }
        }
    },
    toolTip: "Hold right grip + trigger to shoot buggies."
}),
new ButtonInfo({
    buttonText: "crate",
    isTogglable: true,
    method: () => {
        if (rightGrab && rightTrigger && time > tagGunDelay) {
            tagGunDelay = time + 0.2; // 0.2s cooldown

            try {
                const pos = rightHandTransform.method("get_position").invoke();
                const rot = rightHandTransform.method("get_rotation").invoke();
                const forward = rightHandTransform.method("get_forward").invoke();

                // 1. Spawn Crate as an item prefab instead of a network prefab table lookup
                const netObj = spawnItemPrefab("item_crate", pos, rot);

                if (netObj && !netObj.handle.isNull()) {
                    requestStateAuthoritySafe(netObj);
                    
                    // 2. GET PHYSICS (Crates have rigidbodies too!)
                    const rb = getRigidbodySafe(netObj);
                    if (rb && !rb.isNull()) {
                        rb.method("set_isKinematic").invoke(false);
                        rb.method("WakeUp").invoke();
                        
                        // 3. LAUNCH (Speed: 20.0)
                        const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 20.0);
                        rb.method("set_linearVelocity").invoke(velocity);
                    }
                }
            } catch (e) { }
        }
    },
    toolTip: "Hold right grip + trigger to shoot crates."
}),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Dumper",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                    buttonText: "Dump Item Names",
                    method: () => {
                        console.log("\n========== ITEM NAMES DUMP ==========");
                        for (let i = 0; i < itemIDs.length; i++) {
                            console.log("[" + i + "] " + itemIDs[i]);
                        }
                        console.log("========== TOTAL: " + itemIDs.length + " items ==========\n");
                        sendNotification("Dumped " + itemIDs.length + " item names to console", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps all item names to the Frida console."
                }),
                new ButtonInfo({
                    buttonText: "Dump Prefab Names",
                    method: () => {
                        console.log("\n========== PREFAB NAMES DUMP ==========");
                        for (let i = 0; i < prefabList.length; i++) {
                            console.log("[" + i + "] " + prefabList[i]);
                        }
                        console.log("========== TOTAL: " + prefabList.length + " prefabs ==========\n");
                        sendNotification("Dumped " + prefabList.length + " prefab names to console", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps all prefab names to the Frida console."
                }),
                new ButtonInfo({
                    buttonText: "Dump Mob Names",
                    method: () => {
                        console.log("\n========== MOB NAMES DUMP ==========");
                        for (let i = 0; i < mobIDs.length; i++) {
                            console.log("[" + i + "] " + mobIDs[i]);
                        }
                        console.log("========== TOTAL: " + mobIDs.length + " mobs ==========\n");
                        sendNotification("Dumped " + mobIDs.length + " mob names to console", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps all mob names to the Frida console."
                }),
                new ButtonInfo({
                    buttonText: "Dump All Names",
                    method: () => {
                        console.log("\n========================================");
                        console.log("         FULL NAME DUMP");
                        console.log("========================================");
                        console.log("\n--- ITEMS (" + itemIDs.length + ") ---");
                        for (let i = 0; i < itemIDs.length; i++) {
                            console.log("  [" + i + "] " + itemIDs[i]);
                        }
                        console.log("\n--- PREFABS (" + prefabList.length + ") ---");
                        for (let i = 0; i < prefabList.length; i++) {
                            console.log("  [" + i + "] " + prefabList[i]);
                        }
                        console.log("\n--- MOBS (" + mobIDs.length + ") ---");
                        for (let i = 0; i < mobIDs.length; i++) {
                            console.log("  [" + i + "] " + mobIDs[i]);
                        }
                        console.log("\n========================================");
                        console.log("TOTAL: " + (itemIDs.length + prefabList.length + mobIDs.length) + " names");
                        console.log("========================================\n");
                        sendNotification("Dumped ALL names to console", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps all item, prefab, and mob names to Frida console at once."
                }),
                new ButtonInfo({
                    buttonText: "Dump VFX Names",
                    method: () => {
                        dumpNamedList("VFX NAMES", vfxNames);
                        sendNotification("Dumped " + vfxNames.length + " VFX names", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps every selectable VFX name from the menu."
                }),
                new ButtonInfo({
                    buttonText: "Dump SFX Names",
                    method: () => {
                        const values = sfxIDList.map(id => id + " = " + (sfxNameMap[id] ?? id));
                        dumpNamedList("SFX NAMES", values);
                        sendNotification("Dumped " + values.length + " SFX names", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps the known SFX IDs and their names."
                }),
                new ButtonInfo({
                    buttonText: "Dump Container Methods",
                    method: () => {
                        dumpClassMembers("BackpackItem", BackpackItemClass);
                        dumpClassMembers("Quiver", QuiverClass);
                        if (CrossbowClass) dumpClassMembers("Crossbow", CrossbowClass);
                        if (HeartGunClass) dumpClassMembers("HeartGun", HeartGunClass);
                        sendNotification("Dumped container class members", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps fields and methods for bags, quivers, crossbows, and heart guns."
                }),
                new ButtonInfo({
                    buttonText: "Dump Spawn/FX Methods",
                    method: () => {
                        dumpClassMembers("PrefabGenerator", PrefabGen);
                        dumpClassMembers("ParticleManager", ParticleManagerClass);
                        dumpClassMembers("SFXManager", SFXManager);
                        sendNotification("Dumped spawn and FX class members", false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps fields and methods for the spawn, VFX, and SFX systems."
                }),
                new ButtonInfo({
                    buttonText: "Dump Live Items",
                    method: () => {
                        try {
                            const allItems = __scan(GBOClass);
                            if (!allItems || allItems.length === 0) {
                                sendNotification("No live items found in scene", false);
                                return;
                            }
                            console.log("\n========== LIVE SCENE ITEMS ==========");
                            const names = [];
                            for (let i = 0; i < allItems.length; i++) {
                                const item = allItems.get(i);
                                if (!item || item.handle.isNull()) continue;
                                try {
                                    const nameObj = item.method("get_gameObject").invoke().method("get_name").invoke();
                                    const name = nameObj ? nameObj.toString().replace(/^\x01|\x01$/g, '') : "(unknown)";
                                    names.push(name);
                                    console.log("[" + i + "] " + name);
                                } catch (_) { }
                            }
                            console.log("========== TOTAL: " + names.length + " live items ==========\n");
                            sendNotification("Dumped " + names.length + " live items to console", false);
                        } catch (e) {
                            console.error("Live item dump error:", e);
                            sendNotification("Dump failed: " + e, false);
                        }
                    },
                    isTogglable: false,
                    toolTip: "Scans the scene and dumps names of all active GrabbableObjects."
                }),
                new ButtonInfo({
                    buttonText: "Dump Live Prefabs",
                    method: () => {
                        try {
                            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
                            if (!runner || runner.isNull()) {
                                sendNotification("Runner is null", false);
                                return;
                            }
                            const sources = runner.field("_config").value.field("PrefabTable").value.field("_sources").value;
                            const count = sources.method("get_Count").invoke();
                            console.log("\n========== ALL REGISTERED PREFABS ==========");
                            for (let i = 0; i < count; i++) {
                                try {
                                    const source = sources.method("get_Item").invoke(i);
                                    const desc = source.method("get_Description").invoke().toString().replace(/^\x01|\x01$/g, '');
                                    console.log("[" + i + "] " + desc);
                                } catch (_) { }
                            }
                            console.log("========== TOTAL: " + count + " registered prefabs ==========\n");
                            sendNotification("Dumped " + count + " registered prefabs to console", false);
                        } catch (e) {
                            console.error("Prefab table dump error:", e);
                            sendNotification("Dump failed: " + e, false);
                        }
                    },
                    isTogglable: false,
                    toolTip: "Dumps ALL registered prefab names from the network PrefabTable."
                }),
                new ButtonInfo({
                    buttonText: "Dump All Classes",
                    method: () => {
                        console.log("--- STARTING CLASS DUMP ---");
                        Il2Cpp.domain.assemblies.forEach(assembly => {
                            console.log("Assembly: " + assembly.name);
                            assembly.image.classes.forEach(klass => {
                                console.log("  [Class] " + klass.fullName);
                            });
                        });
                        sendNotification("Dumped all Classes to console!", false);
                    },
                    isTogglable: false, toolTip: "Dumps every class name in the game (Heavy lag!)."
                }),
                new ButtonInfo({
                    buttonText: "Dump All Live Images",
                    method: () => {
                        const TextureClass = UnityEngineCore.class("UnityEngine.Texture");
                        const allTextures = Object.method("FindObjectsByType", 1).inflate(TextureClass).invoke(0);
                        console.log("--- LIVE TEXTURE DUMP ---");
                        for (let i = 0; i < allTextures.length; i++) {
                            const tex = allTextures.get(i);
                            console.log(`[Image ${i}] Name: ${tex.method("get_name").invoke()} | Res: ${tex.method("get_width").invoke()}x${tex.method("get_height").invoke()}`);
                        }
                        sendNotification("Dumped all loaded image info to console!", false);
                    },
                    isTogglable: false, toolTip: "Dumps names and resolutions of all loaded textures."
                }),
                new ButtonInfo({
                    buttonText: "Item Inspector Gun",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        if (rightTrigger && gunData.ray && !gunData.ray.isNull()) {
                            try {
                                const hitObj = gunData.ray.method("get_collider").invoke().method("get_gameObject").invoke();
                                const name = hitObj.method("get_name").invoke().toString();

                                console.log("\n--- INSPECTING OBJECT ---");
                                console.log("Name: " + name);

                                // This logs all components attached to what you are looking at
                                const components = __gen(hitObj, "GetComponents", 1, Component).invoke();
                                console.log("Attached Scripts:");
                                for (let i = 0; i < components.length; i++) {
                                    console.log("  [" + i + "] " + components.get(i).class.fullName);
                                }
                                sendNotification("Inspected: " + name + " (Check Console)", false);
                            } catch (e) { }
                        }
                    },
                    toolTip: "Hold right grip to aim, trigger to log what the object is."
                }),
                new ButtonInfo({
                    buttonText: "Global Dump",
                    method: () => {
                        console.log("\n" + "=".repeat(60));
                        console.log("!!! STARTING GLOBAL CLASS DUMP !!!");
                        console.log("Searching every Assembly and Image...");
                        console.log("=".repeat(60));

                        let assemblyCount = 0;
                        let classCount = 0;

                        try {
                            // FIX: Use Il2Cpp.domain (lowercase d)
                            // This is the active instance of the game domain
                            const assemblies = Il2Cpp.domain.assemblies;

                            if (!assemblies) {
                                console.log("Error: Could not find 'assemblies' in Il2Cpp.domain.");
                                return;
                            }

                            assemblies.forEach(assembly => {
                                try {
                                    const img = assembly.image;
                                    if (!img || img.handle.isNull()) return;

                                    console.log(`\n>>> ASSEMBLY: ${assembly.name}`);
                                    assemblyCount++;

                                    // Loop through classes in the image
                                    img.classes.forEach(klass => {
                                        try {
                                            if (klass && klass.fullName) {
                                                console.log(`  [CLASS] ${klass.fullName}`);
                                                classCount++;
                                            }
                                        } catch (classErr) {
                                            // Skip invalid class handles
                                        }
                                    });
                                } catch (assemblyErr) {
                                    // Skip protected or invalid assemblies
                                }
                            });

                        } catch (globalErr) {
                            console.log("CRITICAL DUMP ERROR: " + globalErr);
                        }

                        console.log("\n" + "=".repeat(60));
                        console.log("GLOBAL DUMP COMPLETE");
                        console.log(`Assemblies Scanned: ${assemblyCount}`);
                        console.log(`Total Classes Found: ${classCount}`);
                        console.log("=".repeat(60));

                        sendNotification(`Dumped ${classCount} classes to console!`, false);
                    },
                    isTogglable: false,
                    toolTip: "Dumps every class in the game memory. Check PC console."
                }),
                new ButtonInfo({
                    buttonText: "dump to files folder (Android/data/com.Sunday.Taggers/files/",
                    method: () => {
                        // 1. The specific path you requested
                        const folderPath = "/sdcard/Android/data/woosterGames.animalCompany/files/";
                        const fileName = "dump.cs";
                        const fullPath = folderPath + fileName;

                        try {
                            console.log("Attempting to write dump to: " + fullPath);

                            // 2. Open the file in 'w' (write) mode
                            const file = new File(fullPath, "w");

                            file.write("// ==========================================\n");
                            file.write("// ANIMAL COMPANY: GLOBAL METADATA DUMP\n");
                            file.write(`// Generated for: woosterGames.animalCompany\n`);
                            file.write("// ==========================================\n\n");

                            let classCount = 0;

                            // 3. Iterate through all code
                            Il2Cpp.domain.assemblies.forEach(assembly => {
                                try {
                                    file.write(`\n// --- Assembly: ${assembly.name} ---\n`);

                                    assembly.image.classes.forEach(klass => {
                                        try {
                                            const namespace = klass.namespace || "Global";
                                            // Formatting as C# for better readability in VS Code
                                            file.write(`namespace ${namespace} { public class ${klass.name} { } }\n`);
                                            classCount++;
                                        } catch (_) { }
                                    });
                                    // Save progress to the physical storage after every assembly
                                    file.flush();
                                } catch (_) { }
                            });

                            file.close(); // Important: Close the file to save it!

                            console.log("SUCCESS! Found " + classCount + " classes.");
                            sendNotification("File Saved: Android/data/.../files/dump.cs", false);

                        } catch (e) {
                            console.log("CRITICAL ERROR: " + e);
                            // If it fails, it's usually because the folder 'com.Sunday.Taggers' doesn't exist yet
                            sendNotification("Write Failed! Is the folder created?", false);
                            console.log("TIP: Make sure the folder 'com.Sunday.Taggers/files' exists on your Quest.");
                        }
                    },
                    isTogglable: false,
                    toolTip: "Saves every class to files/dump.cs in the game's folder."
                }),
                new ButtonInfo({
                    buttonText: "organized dump",
                    method: () => {
                        const folderPath = "/sdcard/Android/data/woosterGames.animalCompany/files/";
                        console.log("Starting Auto-Split Dump...");

                        try {
                            // 1. We first group all classes by their namespace in memory
                            let namespaceMap = {};

                            Il2Cpp.domain.assemblies.forEach(assembly => {
                                try {
                                    assembly.image.classes.forEach(klass => {
                                        try {
                                            let ns = klass.namespace || "Global";
                                            // Clean namespace name for file naming (remove illegal chars)
                                            ns = ns.replace(/[<>:"/\\|?*]/g, "_");

                                            if (!namespaceMap[ns]) namespaceMap[ns] = [];

                                            // Store the class name and which assembly it came from
                                            namespaceMap[ns].push({
                                                name: klass.name,
                                                assembly: assembly.name
                                            });
                                        } catch (_) { }
                                    });
                                } catch (_) { }
                            });

                            // 2. Now we write each namespace to its own file
                            let fileCount = 0;
                            let totalClasses = 0;

                            for (let ns in namespaceMap) {
                                const fullPath = folderPath + ns + ".cs";
                                try {
                                    const file = new File(fullPath, "w");

                                    file.write("// ==========================================\n");
                                    file.write(`// NAMESPACE: ${ns}\n`);
                                    file.write("// Generated by Auto-Split Dumper\n");
                                    file.write("// ==========================================\n\n");

                                    namespaceMap[ns].forEach(item => {
                                        file.write(`// From Assembly: ${item.assembly}\n`);
                                        file.write(`namespace ${ns} { public class ${item.name} { } }\n\n`);
                                        totalClasses++;
                                    });

                                    file.close();
                                    fileCount++;
                                    console.log(`Created: ${ns}.cs`);
                                } catch (e) {
                                    console.log(`Failed to write ${ns}.cs: ${e}`);
                                }
                            }

                            console.log(`--- DUMP COMPLETE ---`);
                            console.log(`Files Created: ${fileCount}`);
                            console.log(`Total Classes: ${totalClasses}`);
                            sendNotification(`Created ${fileCount} .cs files in data folder!`, false);

                        } catch (e) {
                            console.log("Critical Error: " + e);
                            sendNotification("Dump Failed! Check Console.", false);
                        }
                    },
                    isTogglable: false,
                    toolTip: "Creates a separate .cs file for every namespace (AnimalCompany, Global, etc.)"
                }),
                new ButtonInfo({
                    buttonText: "inspector gun (NW)",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        const ray = gunData.ray;

                        if (rightTrigger && ray && !ray.isNull() && time > lagGunDelay) {
                            lagGunDelay = time + 1.2;

                            try {
                                const hitCollider = ray.method("get_collider").invoke();
                                const hitObj = hitCollider.method("get_gameObject").invoke();
                                const objName = hitObj.method("get_name").invoke().toString();

                                console.log("\n" + "==".repeat(30));
                                console.log(`NATIVE DUMP FOR: "${objName}"`);
                                console.log("==".repeat(30));

                                // Get Components list
                                const ComponentClass = UnityEngineCore.class("UnityEngine.Component");
                                const components = hitObj.method("GetComponents", 1).invoke(ComponentClass.type.object);
                                const count = components.length;

                                for (let i = 0; i < count; i++) {
                                    const comp = components.get(i);
                                    if (!comp || comp.handle.isNull()) continue;

                                    // --- THE SAFETY TRICK ---
                                    // We call .ToString() on the object itself.
                                    // This returns something like "AnimalCompany.PlayerController" 
                                    // or "UnityEngine.BoxCollider". It NEVER touches the Il2Cpp Metadata tables.
                                    const nativeName = comp.method("ToString").invoke().toString();

                                    console.log(`\n[COMPONENT ${i}]: ${nativeName}`);

                                    // Only perform a deep peek if it's clearly a game script
                                    if (nativeName.includes("AnimalCompany")) {
                                        try {
                                            // We only access .class inside a local Try-Catch 
                                            // after confirming the name is safe.
                                            const klass = comp.class;

                                            console.log("  >> Variables:");
                                            klass.fields.forEach(f => {
                                                try {
                                                    const val = f.bind(comp).value;
                                                    console.log(`     - ${f.name} = ${val}`);
                                                } catch (_) { }
                                            });

                                            console.log("  >> Functions:");
                                            klass.methods.forEach(m => {
                                                if (m.name.startsWith("get_") || m.name.startsWith("set_")) return;
                                                console.log(`     (Fn) ${m.name}`);
                                            });
                                        } catch (innerErr) {
                                            console.log("  >> [!] Metadata Protected (Even for Game Script)");
                                        }
                                    } else {
                                        console.log("  >> (Unity Engine Internal - Detail Peeking Skipped)");
                                    }
                                }

                                console.log("\n" + "==".repeat(30));
                                sendNotification("Native Dump Complete!", false);

                            } catch (e) {
                                console.error("Inspector Blocked Crash: " + e);
                            }
                        }
                    },
                    toolTip: "Uses Unity's native strings to identify objects. Fixes the Access Violation crash."
                }),
                new ButtonInfo({
                    buttonText: "Dump All RPCs",
                    method: () => {
                        const folderPath = "/sdcard/Android/data/woosterGames.animalCompany/files/";
                        const fileName = "network_rpcs.txt";
                        const fullPath = folderPath + fileName;

                        try {
                            console.log("\n" + "=".repeat(60));
                            console.log("!!! STARTING GLOBAL RPC DUMP !!!");
                            console.log("Searching for Networked Commands (RPC_)...");
                            console.log("=".repeat(60));

                            const file = new File(fullPath, "w");
                            file.write("=== ANIMAL COMPANY: NETWORK RPC DUMP ===\n");
                            file.write("Generated for discovery and remote execution.\n\n");

                            let rpcCount = 0;

                            // 1. We focus on the main game assembly (AnimalCompany)
                            AssemblyCSharp.classes.forEach(klass => {
                                let classHasRPC = false;
                                let classOutput = `\n[CLASS] ${klass.fullName}\n`;

                                try {
                                    klass.methods.forEach(m => {
                                        // 2. Logic: Most Photon Fusion RPCs start with "RPC_" 
                                        // or are inside classes like "NetPlayer" or "NetworkManager"
                                        if (m.name.startsWith("RPC_") || m.name.includes("Rpc")) {
                                            const params = m.parameters.map(p => `${p.type.name} ${p.name}`).join(", ");
                                            classOutput += `   -> (RPC) ${m.name}(${params})\n`;
                                            rpcCount++;
                                            classHasRPC = true;
                                        }
                                    });

                                    // 3. Only write the class to the file if it actually contains an RPC
                                    if (classHasRPC) {
                                        file.write(classOutput);
                                        file.flush(); // Save progress
                                    }
                                } catch (_) { }
                            });

                            file.close();

                            console.log(`SUCCESS! Found ${rpcCount} Networked RPCs.`);
                            console.log(`File saved to: ${fullPath}`);
                            sendNotification(`Dumped ${rpcCount} RPCs to files/rpcs.txt`, false);

                        } catch (e) {
                            console.log("RPC Dump Error: " + e);
                            sendNotification("RPC Dump Failed!", false);
                        }
                    },
                    isTogglable: false,
                    toolTip: "Finds every network command (Teleport, Kill, Spawn) and saves them to a file."
                }),
                new ButtonInfo({
                    buttonText: "inspector gun v2 (NW)",
                    isTogglable: true,
                    method: () => {
                        if (!rightGrab) return;
                        const gunData = renderGun();
                        const ray = gunData.ray;

                        if (rightTrigger && ray && !ray.isNull() && time > lagGunDelay) {
                            lagGunDelay = time + 1.2;

                            try {
                                // 1. Get the GameObject
                                const hitCollider = ray.method("get_collider").invoke();
                                const hitObj = hitCollider.method("get_gameObject").invoke();
                                const objName = hitObj.method("get_name").invoke().toString();

                                console.log("\n" + "=".repeat(60));
                                console.log(`BRUTE FORCE DUMP: "${objName}"`);
                                console.log("=".repeat(60));

                                // 2. Get Components list as RAW Pointers
                                const ComponentClass = UnityEngineCore.class("UnityEngine.Component");
                                const components = hitObj.method("GetComponents", 1).invoke(ComponentClass.type.object);
                                const count = components.length;

                                for (let i = 0; i < count; i++) {
                                    const comp = components.get(i);
                                    if (!comp || comp.handle.isNull()) continue;

                                    try {
                                        // --- THE TRICK: USE System.Object.GetType() ---
                                        // We call GetType() and then GetFullName() on the Type object.
                                        // This stays 100% inside the game's logic and NEVER touches Frida's metadata bridge.
                                        const typeObj = comp.method("GetType").invoke();
                                        const typeName = typeObj.method("get_FullName").invoke().toString();

                                        console.log(`\n[COMPONENT ${i}]: ${typeName}`);

                                        // Only deep peek if it's AnimalCompany, otherwise just stop here.
                                        if (typeName.includes("AnimalCompany")) {
                                            console.log("  >> (Game Script Detected - Peeking Variables...)");

                                            // We use a VERY limited manual field scan
                                            // We don't use .fields loop, we look for specific common names
                                            const commonFields = ["health", "_health", "value", "_value", "itemID", "_itemID", "isMine", "id"];

                                            commonFields.forEach(fName => {
                                                try {
                                                    // Manually check for field by name instead of looping all
                                                    const field = comp.class.field(fName);
                                                    if (field) {
                                                        const val = field.bind(comp).value;
                                                        console.log(`     - ${fName} = ${val}`);
                                                    }
                                                } catch (_) { }
                                            });
                                        } else {
                                            console.log("  >> (Unity Engine Script - Access Restricted)");
                                        }

                                    } catch (e) {
                                        // If it still crashes on a specific component, we catch it here
                                        console.log(`  [!] Component ${i} is too protected to identify.`);
                                    }
                                }

                                console.log("\n" + "=".repeat(60));
                                sendNotification("Inspector Scan Finished!", false);

                            } catch (e) {
                                console.error("CRITICAL SAFETY BLOCK: " + e);
                            }
                        }
                    },
                    toolTip: "The most basic, safest inspector. Identifies names without touching metadata files."
                }),
                new ButtonInfo({
    buttonText: "NUCLEAR: Dump All Items",
    method: () => {
        const fullPath = "/sdcard/Android/data/woosterGames.animalCompany/files/discovered_items.txt";
        try {
            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
            if (!runner || runner.isNull()) {
                sendNotification("Join a lobby first!", false);
                return;
            }

            const file = new File(fullPath, "w");
            const sources = runner.field("_config").value.field("PrefabTable").value.field("_sources").value;
            const count = sources.method("get_Count").invoke();

            file.write("=== PREFAB TABLE DISCOVERY ===\n");
            for (let i = 0; i < count; i++) {
                try {
                    const source = sources.method("get_Item").invoke(i);
                    const desc = source.method("get_Description").invoke().toString().replace(/[^\x20-\x7E]/g, '');
                    file.write(`${desc}\n`);
                } catch(_) {}
            }
            file.close();
            sendNotification("Saved all Prefab IDs to discovered_items.txt", false);
        } catch (e) { console.error(e); }
    },
    isTogglable: false
}),
new ButtonInfo({
    buttonText: "NUCLEAR: Dump All RPCs",
    method: () => {
        const fullPath = "/sdcard/Android/data/woosterGames.animalCompany/files/discovered_rpcs.txt";
        try {
            const file = new File(fullPath, "w");
            file.write("=== GLOBAL RPC DISCOVERY ===\n\n");
            
            let total = 0;
            // Iterate through every Assembly/DLL loaded in the game
            Il2Cpp.domain.assemblies.forEach(assembly => {
                assembly.image.classes.forEach(klass => {
                    try {
                        let hasRPC = false;
                        let output = `[${assembly.name}] ${klass.fullName}\n`;
                        
                        klass.methods.forEach(m => {
                            // Find any method starting with RPC (capital or lowercase)
                            if (m.name.toLowerCase().startsWith("rpc_")) {
                                const params = m.parameters.map(p => `${p.type.name}`).join(", ");
                                output += `   -> ${m.name}(${params})\n`;
                                hasRPC = true;
                                total++;
                            }
                        });

                        if (hasRPC) {
                            file.write(output + "\n");
                            file.flush();
                        }
                    } catch(_) {}
                });
            });

            file.close();
            sendNotification(`Found and saved ${total} RPCs!`, false);
        } catch (e) { console.error(e); }
    },
    isTogglable: false
}),
new ButtonInfo({
    buttonText: "NUCLEAR: Dump All Mobs",
    method: () => {
        const fullPath = "/sdcard/Android/data/woosterGames.animalCompany/files/discovered_controllers.txt";
        try {
            const file = new File(fullPath, "w");
            file.write("=== CONTROLLER & MOB DISCOVERY ===\n\n");
            
            let total = 0;
            Il2Cpp.domain.assemblies.forEach(assembly => {
                assembly.image.classes.forEach(klass => {
                    try {
                        // Logic: Any class ending in 'Controller' is usually an AI or Player script
                        if (klass.name.endsWith("Controller")) {
                            file.write(`[CLASS] ${klass.fullName}\n`);
                            file.write(`  Base: ${klass.parent ? klass.parent.name : "None"}\n`);
                            
                            // Log important fields like 'Health' or 'State'
                            klass.fields.forEach(f => {
                                const fn = f.name.toLowerCase();
                                if (fn.includes("health") || fn.includes("state") || fn.includes("target")) {
                                    file.write(`    - Field: ${f.name} (${f.type.name})\n`);
                                }
                            });
                            file.write("\n");
                            total++;
                        }
                    } catch(_) {}
                });
            });

            file.close();
            sendNotification(`Found ${total} Controllers!`, false);
        } catch (e) { console.error(e); }
    },
    isTogglable: false
}),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Test Mods",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Delete All Mobs",
                method: () => { deleteSpecificNetworkObjects([], true); },
                isTogglable: false,
                toolTip: "Despawns every spawned mob in the map."
            }),
            new ButtonInfo({
                buttonText: "Delete Active Prefab List",
                method: () => { deleteSpecificNetworkObjects([prefabList[prefabIndex]], false); },
                isTogglable: false,
                toolTip: "Deletes every copy of the picked prefab."
            }),
new ButtonInfo({
    buttonText: "spawn all mobs gun",
    isTogglable: true,
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun();
        const ray = gunData.ray;

        if (rightTrigger && ray && !ray.isNull() && time > tagGunDelay && !mobQueue.length) {
            tagGunDelay = time + getMobSpawnDelay() + 0.5;

            try {
                const hitPoint = ray.method("get_point").invoke();
                sendNotification("Spawning the Horde... Lag incoming!", false);

                // Loop through every mob entry in your mobIDs list
                for (let i = 0; i < mobIDs.length; i++) {
                    const mobEntry = mobIDs[i];
                    
                    // Create a tiny offset for each mob so they spread out slightly
                    const offset = [
                        (Math.random() - 0.5) * 2, 
                        0.5, 
                        (Math.random() - 0.5) * 2
                    ];
                    const spawnPos = Vector3.method("op_Addition", 2).invoke(hitPoint, offset);

                    // Use your existing spawnMobAtPos helper
                    mobQueue.push({ spawn: () => spawnMobAtPos(mobEntry, spawnPos, identityQuaternion) });
                }
                
                console.log("✓ Spawning " + mobIDs.length + " different monsters.");
            } catch (e) {
                console.error("Horde Spawn Error: " + e);
            }
        }
    },
    toolTip: "Point and pull trigger to spawn every single monster in the game's database at once."
}),
new ButtonInfo({
    buttonText: "kill all mobs",
    method: () => {
        try {
            const MobClass = AssemblyCSharp.class("AnimalCompany.MobController");
            // Find every active monster in the map
            const allMobs = __scan(MobClass);
            
            if (!allMobs || allMobs.length === 0) {
                sendNotification("No monsters found to kill!", false);
                return;
            }

            let killCount = 0;
            for (let i = 0; i < allMobs.length; i++) {
                const mob = allMobs.get(i);
                if (!mob || mob.handle.isNull()) continue;

                try {
                    // 1. Request authority so the server accepts the death
                    const netObj = mob.method("get_Object").invoke();
                    if (netObj) netObj.method("RequestStateAuthority").invoke();

                    // 2. Call the death RPCs from your dump
                    // We try multiple methods in case the game version changed
                    const killRPC = tryMethod(mob, "RPC_KillMob") || 
                                   tryMethod(mob, "RPC_Hit", 2) || 
                                   tryMethod(mob, "ForceDie");
                    
                    if (killRPC) {
                        // If using RPC_Hit, we send 999,999 damage
                        if (killRPC.name === "RPC_Hit") {
                            killRPC.invoke(999999, getTransform(mob).method("get_position").invoke());
                        } else {
                            killRPC.invoke();
                        }
                        killCount++;
                    }
                } catch (_) { }
            }
            sendNotification(`GENOCIDE: Eliminated ${killCount} monsters!`, false);
        } catch (e) {
            console.error("Kill All Monsters Error: " + e);
        }
    },
    isTogglable: false,
    toolTip: "Instantly finds and kills every monster currently spawned on the map."
}),
new ButtonInfo({
    buttonText: "Log My Position",
    method: () => {
        try {
            // 1. SAFETY: Ensure the player actually exists
            if (!GTPlayer || GTPlayer.handle.isNull()) {
                sendNotification("Player not found!", false);
                return;
            }

            // 2. Get the Transform and the Position Vector
            const tf = getTransform(GTPlayer);
            if (!tf || tf.isNull()) return;

            const pos = tf.method("get_position").invoke();
            if (!pos) return;

            // 3. Extract and format the coordinates
            // .toFixed(3) rounds it to 3 decimal places for readability
            const x = pos.field("x").value.toFixed(3);
            const y = pos.field("y").value.toFixed(3);
            const z = pos.field("z").value.toFixed(3);

            // 4. PRINT TO PC CONSOLE (Frida Terminal)
            console.log("\n" + "=".repeat(30));
            console.log(`[COORD DUMP]`);
            console.log(`X: ${x}`);
            console.log(`Y: ${y}`);
            console.log(`Z: ${z}`);
            console.log(`JSON: [${x}, ${y}, ${z}]`);
            console.log("=".repeat(30));

            // 5. Visual feedback in VR
            sendNotification(`Pos: ${x}, ${y}, ${z}`, false, 8);
            
        } catch (e) {
            console.error("Log Position Error: " + e);
        }
    },
    isTogglable: false,
    toolTip: "Dumps your current coordinates to the Frida console. Useful for creating TP locations."
}),
new ButtonInfo({
    buttonText: "ChangeExplosion Type",
    method: () => {
        // Hold right grip to cycle backwards
        if (rightGrab) {
            explosionIdx--;
        } else {
            explosionIdx++;
        }
        // Wrap around the list
        explosionIdx = ((explosionIdx % explosionTypes.length) + explosionTypes.length) % explosionTypes.length;
        sendNotification("Explosion: " + explosionTypes[explosionIdx], false, 4);
    },
    isTogglable: false,
    toolTip: "Cycle through 24 explosion types. Hold grip to go back."
}),
new ButtonInfo({
    buttonText: "spawn explosion gun",
    isTogglable: true,
    method: () => {
        if (!rightGrab) return;
        const gunData = renderGun();
        const ray = gunData.ray;

        if (rightTrigger && ray && !ray.isNull() && time > lagGunDelay) {
            lagGunDelay = time + 0.3; // Cooldown to prevent spam crashes

            try {
                const hitPos = ray.method("get_point").invoke();
                const explosionName = explosionTypes[explosionIdx];

                // Use the spawnNetworkPrefab function (since these are 'Static' Network Prefabs)
                const result = spawnNetworkPrefab(explosionName, hitPos, identityQuaternion);

                if (result && !result.isNull()) {
                    // Request authority so it actually detonates
                    result.method("RequestStateAuthority").invoke();
                    
                    sendNotification("BOOM: " + explosionName, false);
                } else {
                    sendNotification("Explosion not found in PrefabTable", false);
                }
            } catch (e) { console.error("Explosion Gun Error: " + e); }
        }
    },
    toolTip: "Aim and pull trigger to spawn the selected explosion type."
}),
new ButtonInfo({
    buttonText: "select current item in right hand",
    method: () => {
        try {
            // 1. Get the Local Player
            const player = NetPlayer.method("get_localPlayer").invoke();
            if (!player || player.handle.isNull()) return;

            // 2. Get the Right Hand Interactor (Index 1)
            const interactor = getHandInteractor(player, 1);
            if (!interactor || interactor.isNull()) return;

            // 3. Access the held object
            const itemAnchor = interactor.field("_itemAnchor").value;
            if (!itemAnchor || itemAnchor.isNull()) {
                sendNotification("Right hand is empty!", false);
                return;
            }

            const grabbable = itemAnchor.method("get_grabbableObject").invoke();
            if (!grabbable || grabbable.isNull()) return;

            // 4. Get the GrabbableItem component to find the ID
            const gbi = __gen(grabbable, "GetComponent", 1, GBIClass).invoke();
            if (!gbi || gbi.isNull()) return;

            // 5. Extract the ItemID string (e.g., "item_apple")
            const idObj = gbi.method("get_itemID").invoke();
            if (!idObj || idObj.isNull()) return;

            const foundID = idObj.content; // Convert Il2Cpp string to JS string

            // 6. SYNC WITH MENU: Search for this ID in your itemIDs list
            const listIndex = itemIDs.indexOf(foundID);

            if (listIndex !== -1) {
                // Found it! Update your menu selection
                itemIndex = listIndex;
                sendNotification(`Identified: ${foundID}\nUpdated selection!`, false);
                console.log(`[IDENTIFIER] Match found: "${foundID}" is now selected (Index ${listIndex}).`);
                
                // Refresh menu to show the change
                reloadMenu(); 
            } else {
                // If the item isn't in your hardcoded list yet
                sendNotification(`Found: ${foundID}\n(Not in menu list)`, false);
                console.log(`[IDENTIFIER] The item "${foundID}" was found, but it is missing from your itemIDs array.`);
            }

        } catch (e) {
            console.error("Identify Held Item Error: " + e);
        }
    },
    isTogglable: false,
    toolTip: "Identifies the item in your right hand and sets it as the active item in your menu."
}),
new ButtonInfo({
    buttonText: "start zombie",
    method: () => {
        try {
            // 1. Find the Lobby Handler (the brain of the event)
            const HandlerClass = AssemblyCSharp.class("AnimalCompany.HordeMobLobbyHandler");
            const allHandlers = __scan(HandlerClass);
            
            if (allHandlers && allHandlers.length > 0) {
                const handler = allHandlers.get(0);
                
                // 2. Request Network Authority
                const netObj = handler.method("get_Object").invoke();
                if (netObj) netObj.method("RequestStateAuthority").invoke();

                // 3. Trigger the official Wave Start RPC from your dump
                handler.method("RPC_WaveStart").invoke();
                
                sendNotification("ZOMBIE EVENT STARTED!", false);
                console.log("✓ HordeMobLobbyHandler: RPC_WaveStart invoked.");
            } else {
                sendNotification("Horde Handler not found in this map.", false);
            }
        } catch (e) {
            console.error("Zombie Event Error: " + e);
        }
    },
    isTogglable: false,
    toolTip: "Uses the HordeMobLobbyHandler to start the official Zombie Wave event."
}),

new ButtonInfo({
    buttonText: "end zombie", toolTip: "Stops the zombie waves.",
    method: () => {
        try {
            const HandlerClass = AssemblyCSharp.class("AnimalCompany.HordeMobLobbyHandler");
            const handler = __scan(HandlerClass).get(0);
            
            if (handler) {
                handler.method("get_Object").invoke().method("RequestStateAuthority").invoke();
                
                // Use the Cancel/Reset RPCs from your dump
                handler.method("RPC_WaveCancel").invoke() || handler.method("RPC_ResetStartButtonPressed").invoke();
                
                sendNotification("Horde Event Cancelled.", false);
            }
        } catch (e) { }
    },
    isTogglable: false
}),
new ButtonInfo({
    buttonText: "break mobs",
    method: () => {
        try {
            const HandlerClass = AssemblyCSharp.class("AnimalCompany.HordeMobLobbyHandler");
            const handler = __scan(HandlerClass).get(0);
            
            if (handler) {
                handler.method("get_Object").invoke().method("RequestStateAuthority").invoke();
                
                // Use the Cancel/Reset RPCs from your dump
                handler.method("RPC_WaveCancel").invoke() || handler.method("RPC_ResetStartButtonPressed").invoke();
                
                sendNotification("Horde Event Cancelled.", false);
            }
        } catch (e) { }
    },
    isTogglable: false
}),
new ButtonInfo({
    buttonText: "Orbit Items Around You",
    isTogglable: true,
    method: () => {
        if (frameCount % 5 !== 0) return;
        try {
            const myPos = getTransform(headCollider).method("get_position").invoke();
            const allItems = __scan(GBOClass);
            for (let i = 0; i < allItems.length; i++) {
                const item = allItems.get(i);
                if (!item || item.isNull()) continue;
                const angle = (time * 1.25) + (i * 0.35);
                const offset = [Math.cos(angle) * 2.5, 1.15, Math.sin(angle) * 2.5];
                const orbitPos = Vector3.method("op_Addition", 2).invoke(myPos, offset);
                tryTeleportGrabbable(item, orbitPos);
            }
        } catch (_) { }
    },
    toolTip: "Makes every item on the map float and spin around your head."
}),
new ButtonInfo({
    buttonText: "Orbit Selected Items",
    isTogglable: true,
    method: () => {
        if (frameCount % 5 !== 0) return;
        try {
            const selectedID = itemIDs[itemIndex];
            if (!selectedID) return;
            const myPos = getTransform(headCollider).method("get_position").invoke();
            const allItems = __scan(GBOClass);
            let matchedIndex = 0;
            for (let i = 0; i < allItems.length; i++) {
                const item = allItems.get(i);
                if (!item || item.isNull()) continue;
                const itemID = getItemIDFromGrabbable(item);
                if (itemID !== selectedID) continue;
                const angle = (time * 1.6) + (matchedIndex * 0.9);
                const offset = [Math.cos(angle) * 1.8, 0.8 + (matchedIndex % 3) * 0.35, Math.sin(angle) * 1.8];
                const orbitPos = Vector3.method("op_Addition", 2).invoke(myPos, offset);
                tryTeleportGrabbable(item, orbitPos);
                matchedIndex++;
            }
        } catch (_) { }
    },
    toolTip: "Items of the type picked in Items spin around you."
}),
new ButtonInfo({
    buttonText: "Orbit Monsters",
    isTogglable: true,
    method: () => {
        if (frameCount % 4 !== 0 || !MobControllerBase) return;
        try {
            const myPos = getTransform(headCollider).method("get_position").invoke();
            const allMobs = __scan(MobControllerBase);
            for (let i = 0; i < allMobs.length; i++) {
                const mob = allMobs.get(i);
                if (!mob || mob.handle.isNull()) continue;
                const angle = (time * 1.1) + (i * (Math.PI * 2 / Math.max(1, allMobs.length)));
                const orbitPos = [
                    myPos.field("x").value + Math.cos(angle) * 5.0,
                    myPos.field("y").value + 1.0,
                    myPos.field("z").value + Math.sin(angle) * 5.0
                ];
                tryTeleportMob(mob, orbitPos);
            }
        } catch (_) { }
    },
    toolTip: "Moves active monsters into a ring around you."
}),
new ButtonInfo({
    buttonText: "Orbit Players",
    isTogglable: true,
    method: () => {
        if (frameCount % 2 !== 0) return;
        try {
            const me = getLocalNetPlayer();
            if (!me || me.handle.isNull()) return;
            const myPos = getTransform(me).method("get_position").invoke();
            const allNetPlayers = __scan(NetPlayer);
            const others = [];
            for (let i = 0; i < allNetPlayers.length; i++) {
                const p = allNetPlayers.get(i);
                if (p && !p.handle.isNull() && !playerIsLocal(p)) {
                    others.push(p);
                }
            }
            if (others.length === 0) return;
            for (let i = 0; i < others.length; i++) {
                const target = others[i];
                const angle = (time * 1.5) + (i * (Math.PI * 2 / others.length));
                const orbitPos = [
                    myPos.field("x").value + Math.cos(angle) * 4.0,
                    myPos.field("y").value + 0.5,
                    myPos.field("z").value + Math.sin(angle) * 4.0
                ];
                tryTeleportNetPlayer(target, orbitPos);
            }
        } catch (_) { }
    },
    toolTip: "Forces all players to spin around you in a circle via Network RPC."
}),
new ButtonInfo({
    buttonText: "Mass Stun Everyone",
    isTogglable: true,
    method: () => {
        if (frameCount % 60 !== 0) return;
        try {
            const netPlayers = __scan(NetPlayer);
            for (let i = 0; i < netPlayers.length; i++) {
                const p = netPlayers.get(i);
                if (p && !p.isNull() && !playerIsLocal(p)) {
                    p.method("RPC_PlayerStun").invoke(getTransform(p).method("get_position").invoke(), 999.0, 5.0, 0);
                }
            }
        } catch (e) { }
    },
    toolTip: "Repeatedly stuns every other player in the lobby."
}),
new ButtonInfo({
    buttonText: "Infinite Money For All",
    isTogglable: false,
    method: () => {
        try {
            const me = getLocalNetPlayer();
            if (me && !me.isNull()) {
                for (let i = 0; i < 50; i++) me.method("RPC_AddPlayerMoney").invoke(9999);
            }
            sendNotification("Raining Money!", false);
        } catch (e) { }
    },
    toolTip: "Spams the money RPC giving everyone insane cash chunks instantly."
}),
new ButtonInfo({
    buttonText: "Explode Shop Machine",
    isTogglable: false,
    method: () => {
        try {
            const MachineClass = AssemblyCSharp.class("AnimalCompany.ItemSellingMachineController");
            const machines = __scan(MachineClass);
            if (machines && machines.length > 0) {
                const machine = machines.get(0);
                requestStateAuthoritySafe(machine);
                machine.method("RPC_ExplodeMachine").invoke(__rpcInfo());
            }
            sendNotification("Blowing up the shop...", false);
        } catch (e) { }
    },
    toolTip: "Detonates the shop violently on all screens."
}),
new ButtonInfo({
    buttonText: "Drop Everyone's Items",
    isTogglable: true,
    method: () => {
        if (frameCount % 30 !== 0) return;
        try {
            const ItemAnchorClass = AssemblyCSharp.class("AnimalCompany.AttachedItemAnchor");
            const anchors = __scan(ItemAnchorClass);
            for (let i = 0; i < anchors.length; i++) {
                const anchor = anchors.get(i);
                if (anchor && !anchor.isNull()) {
                    // 1.104.5: (NetworkBehaviourId, pos, rot, vel, angVel, fromDeath, playSFX); RPC_UnattachObject is gone
                    try { anchor.method("RPC_DropObject").invoke(anchor.field("_grabbedObject").value, zeroVector, identityQuaternion, zeroVector, zeroVector, true, false); } catch (_) { }
                }
            }
        } catch (e) { }
    },
    toolTip: "Continuously forces all players to drop whatever they are holding globally."
}),
new ButtonInfo({
    buttonText: "Zero Weapon Cooldowns (NW)",
    isTogglable: true,
    enableMethod: () => { weaponHooks(); zeroCooldown = true; },
    disableMethod: () => { zeroCooldown = false; },
    toolTip: "Removes firing delay for Shotguns and AutoReload weapons."
}),

new ButtonInfo({
    buttonText: "select last held items id",
    method: () => {
        updateLastHeldIDFromHands();
        const idx = itemIDs.indexOf(lastHeldID);
        if (idx !== -1) {
            itemIndex = idx; // Update your menu's selection
            sendNotification("ID Selected: " + lastHeldID, false);
            reloadMenu();
        } else {
            sendNotification("ID found but not in list: " + lastHeldID, false);
        }
    },
    isTogglable: false,
    toolTip: "Automatically selects the last item you had in your right hand."
}),
new ButtonInfo({
    buttonText: "delete all prefabs",
    method: () => {
        queueDeleteAllPrefabs(false); // keep player related stuff (watch, hands, etc)
    },
    isTogglable: false,
    toolTip: "Queues a staged despawn of ALL prefabs (except player related objects) to reduce lag spikes."
}),
new ButtonInfo({
    buttonText: "Becoming: Selling Machine",
    isTogglable: true,
    enableMethod: () => {
        try {
            try { despawnNetworkThing(machineAvatar); } catch (_) { }
            const pose = getBodyFollowPose(-0.5);
            if (!pose) return;
            const machine = spawnNetworkPrefab("ItemSellingMachineController", pose.position, pose.rotation);
            if (machine && !machine.isNull()) {
                machineAvatar = machine;
                requestStateAuthoritySafe(machineAvatar);
                const machineTF = machineAvatar.method("get_transform").invoke();
                try { machineTF.method("set_position").invoke(pose.position); } catch (_) { }
                try { machineTF.method("set_rotation").invoke(pose.rotation); } catch (_) { }
                const rb = __gen(machineAvatar, "GetComponent", 1, Rigidbody).invoke();
                if (rb) rb.method("set_isKinematic").invoke(true);
                const localNet = getLocalNetPlayer();
                if (localNet) localNet.method("RPC_SetHide").invoke(true);
                sendNotification("You have BECOME the Shop!", false);
            }
        } catch (e) { console.error("Machine Avatar Error: " + e); }
    },
    method: () => {
        try {
            if (!machineAvatar || machineAvatar.isNull()) return;
            const pose = getBodyFollowPose(-0.5);
            if (!pose) return;
            requestStateAuthoritySafe(machineAvatar);
            const machineTF = machineAvatar.method("get_transform").invoke();
            machineTF.method("set_position").invoke(pose.position);
            machineTF.method("set_rotation").invoke(pose.rotation);
            const rb = __gen(machineAvatar, "GetComponent", 1, Rigidbody).invoke();
            if (rb && !rb.isNull()) {
                try { rb.method("set_isKinematic").invoke(true); } catch (_) { }
                try { rb.method("set_linearVelocity").invoke(zeroVector); } catch (_) { }
                try { rb.method("set_angularVelocity").invoke(zeroVector); } catch (_) { }
            }
        } catch (_) { }
    },
    disableMethod: () => {
        if (machineAvatar) {
            try {
                const rb = __gen(machineAvatar, "GetComponent", 1, Rigidbody).invoke();
                if (rb) rb.method("set_isKinematic").invoke(false);
                const localNet = getLocalNetPlayer();
                if (localNet) localNet.method("RPC_SetHide").invoke(false);
            } catch(_) {}
            try { despawnNetworkThing(machineAvatar); } catch (_) { }
        }
        machineAvatar = null;
        sendNotification("Returned to Human form.", false);
    },
    toolTip: "Physically attaches the selling machine to your body and hides your player model."
}),

        ],
        [
            new ButtonInfo({
                buttonText: "Exit Themes",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
            new ButtonInfo({
                buttonText: "Theme: Ember",
                method: () => {
                    applyTheme("Ember", [0.08, 0.08, 0.08, 0.75], [1.0, 0.333, 0.0, 1.0], [0.12, 0.12, 0.12, 0.75], [0.85, 0.35, 0.05, 1.0]);
                },
                isTogglable: false,
                toolTip: "Dark background with orange text."
            }),
            new ButtonInfo({
                buttonText: "Theme: Arctic",
                method: () => {
                    applyTheme("Arctic", [0.08, 0.16, 0.22, 0.78], [0.80, 0.96, 1.0, 1.0], [0.10, 0.26, 0.34, 0.82], [0.35, 0.75, 0.95, 1.0]);
                },
                isTogglable: false,
                toolTip: "Cool blue menu theme."
            }),
            new ButtonInfo({
                buttonText: "Theme: Toxic",
                method: () => {
                    applyTheme("Toxic", [0.03, 0.08, 0.03, 0.82], [0.60, 1.0, 0.20, 1.0], [0.08, 0.16, 0.08, 0.82], [0.35, 0.95, 0.15, 1.0]);
                },
                isTogglable: false,
                toolTip: "Green acid-style menu theme."
            }),
            new ButtonInfo({
                buttonText: "Theme: Cotton Candy",
                method: () => {
                    applyTheme("Cotton Candy", [0.18, 0.10, 0.18, 0.78], [1.0, 0.72, 0.90, 1.0], [0.24, 0.12, 0.24, 0.82], [0.95, 0.50, 0.80, 1.0]);
                },
                isTogglable: false,
                toolTip: "Pink and soft purple menu theme."
            }),
            new ButtonInfo({
                buttonText: "Theme: Mono",
                method: () => {
                    applyTheme("Mono", [0.05, 0.05, 0.05, 0.78], [0.95, 0.95, 0.95, 1.0], [0.16, 0.16, 0.16, 0.82], [0.70, 0.70, 0.70, 1.0]);
                },
                isTogglable: false,
                toolTip: "Black, white, and gray menu theme."
            }),
            new ButtonInfo({
                buttonText: "Theme: Mimi",
                method: () => {
                    applyTheme("Mimi", [0.20, 0.13, 0.12, 0.75], [1.0, 1.0, 1.0, 1.0], [0.42, 0.27, 0.23, 0.75], [0.91, 0.70, 0.55, 1.0]);
                },
                isTogglable: false,
                toolTip: "Custom brown and tan theme."
            }),
        ],
        [
            new ButtonInfo({
                buttonText: "Exit Soundboard",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns you back to the main category."
            }),
new ButtonInfo({
    buttonText: "Play Selected Sound", toolTip: "Plays the sound (only you hear it).", isTogglable: false,
    method: () => {
        if (soundFiles.length > 0) {
            try { playCustomWav(soundFiles[currentSoundIdx]); } catch (e) { console.error("Play Error: " + e); }
        } else {
            sendNotification("No sounds loaded.", false, 2);
        }
    }
}),
new ButtonInfo({
    buttonText: "Stop Sound", toolTip: "Stops the sound.", isTogglable: false,
    method: () => {
        try {
            stopSoundboardPlayback(true);
            sendNotification("Sound stopped.", false, 2);
        } catch (e) { console.error("Restore Error: " + e); }
    }
}),
new ButtonInfo({
    buttonText: "Refresh Sound Folder", toolTip: "Reloads the sound folder.",
    method: () => {
        refreshSoundList();
        prepareSoundboard();
    },
    isTogglable: false
}),

new ButtonInfo({
    buttonText: "Sound: " + (soundFiles[currentSoundIdx] || "None"),
    method: () => {
        if (soundFiles.length === 0) {
            sendNotification("No sounds loaded.", false, 2);
            return;
        }
        currentSoundIdx = (currentSoundIdx + 1) % soundFiles.length;
        reloadMenu();
    },
    isTogglable: false,
    toolTip: "Cycle through your .wav files."
}),
        ]
    ];
    const adminButtons = [
        new ButtonInfo({
            buttonText: "Admin Test",
            method: () => { sendNotification("you are an admin lol", false); },
            isTogglable: false,
            toolTip: "Admin only button."
        }),
    ];
    let buttonMap = new Map();
    buttons.flat().forEach(button => { buttonMap.set(button.buttonText, button); });
    function getIndex(buttonText) { return buttonMap.get(buttonText); }
    function updateActiveModsList() {
        const newList = [];
        for (let i = 0; i < buttons.length; i++) {
            const row = buttons[i];
            for (let j = 0; j < row.length; j++) {
                const b = row[j];
                if (b.enabled && b.method) newList.push(b);
            }
        }
        activeModsList = newList;
    }
    updateActiveModsList();

    function updateInput() {
        const v = __xr();
        leftPrimary = v[0][0]; leftSecondary = v[0][1]; leftGrab = v[0][2]; leftTrigger = v[0][3]; leftStick = v[0][4];
        rightPrimary = v[1][0]; rightSecondary = v[1][1]; rightGrab = v[1][2]; rightTrigger = v[1][3]; rightStick = v[1][4];
    }
    function ArenaItemKilla() {
        if (arenaHooked) return;
        arenaHooked = true;
        const MyHook = AssemblyCSharp.class("AnimalCompany.ArenaItemKiller").method("DespawnIfNecessary");
        MyHook.implementation = function () { if (!arenaKeep) return this.method("DespawnIfNecessary").invoke(); };
    }
    // hooks on hot getters (called per item per frame) made the game hang when installed at startup:
    // install them the first time a mod that needs them is turned on
    let __weaponHooked = false, __bagHooked = false;
    function weaponHooks() {
        if (__weaponHooked) return;
        __weaponHooked = true;
        try { __weaponHooksA(); } catch (e) { smartError("[weaponHooks A]", e); }
        try { __weaponHooksB(); } catch (e) { smartError("[weaponHooks B]", e); }
    }
    function bagHooks() {
        if (__bagHooked) return;
        __bagHooked = true;
        quiverHook();
    }
    function __weaponHooksA() {
    const infflareammo = AssemblyCSharp.class("AnimalCompany.FlareGun").method("get_hasAmmo");
    infflareammo.implementation = function () {
        if (InfAmmo)
            return true;
        return this.method("get_hasAmmo").invoke();
    };
    const infrevolverammo = AssemblyCSharp.class("AnimalCompany.Revolver").method("get_ammoLoaded");
    infrevolverammo.implementation = function () {
        if (InfAmmo)
            return 255;
        return this.method("get_ammoLoaded").invoke();
    };
    const infrevolverammo2 = AssemblyCSharp.class("AnimalCompany.Revolver").method("get_isHammerCocked");
    infrevolverammo2.implementation = function () {
        if (InfAmmo)
            return true;
        return this.method("get_isHammerCocked").invoke();
    };
    const ziplineinfammo = AssemblyCSharp.class("AnimalCompany.ZiplineGun").method("get_isLoaded");
    ziplineinfammo.implementation = function () {
        if (InfAmmo)
            return true;
        return this.method("get_isLoaded").invoke();
    };
    try {
    const shotgunCanShoot = AssemblyCSharp.class("AnimalCompany.Shotgun").method("get_canShoot");
    shotgunCanShoot.implementation = function () {
        if (zeroCooldown) return true;
        return this.method("get_canShoot").invoke();
    };
} catch (e) { }
try {
    const arenaCanShoot = AssemblyCSharp.class("AnimalCompany.AutoReloadGun").method("get_canShoot");
    arenaCanShoot.implementation = function () {
        if (zeroCooldown) return true;
        return this.method("get_canShoot").invoke();
    };
} catch (e) { }
    const shotguninfammo = AssemblyCSharp.class("AnimalCompany.Shotgun").method("get__ammoLeft");
    shotguninfammo.implementation = function () {
        if (InfAmmo)
            return 255;
        return this.method("get__ammoLeft").invoke();
    };
    try {
    const gunRecoil = AssemblyCSharp.class("AnimalCompany.Gun").method("RPC_AnimateShot");
    gunRecoil.implementation = function () {
        if (noRecoil) {
            // We skip the recoil force but still animate the shot if we want visuals
            // Or we can just call it and then zero out the recoil field if it exists
            this.method("RPC_AnimateShot").invoke();
            // If there's a m_Recoil field, we zero it here
        } else {
            this.method("RPC_AnimateShot").invoke();
        }
    };
} catch (e) { }
    const rpginfammo = AssemblyCSharp.class("AnimalCompany.RPG").method("get_loadedState");
    rpginfammo.implementation = function () {
        const state = this.method("get_loadedState").invoke();
        if (InfAmmo) {
            state.field("isLoaded").value = true;
            this.method("set_loadedState").invoke(state);
        }
        return state;
    };
    const arenagunsinfammo = AssemblyCSharp.class("AnimalCompany.AutoReloadGun").method("get__ammoLeft");
    arenagunsinfammo.implementation = function () {
        if (InfAmmo)
            return 255;
        return this.method("get__ammoLeft").invoke();
    };
    const InfJetpack = AssemblyCSharp.class("AnimalCompany.JetpackHandy").method("RPC_UseJetpack");
    InfJetpack.implementation = function () {
        if (InfAmmo) {
            this.method("RPC_UseJetpack").invoke();
            this.field("_isUsed").value = false;
        }
        else {
            this.method("RPC_UseJetpack").invoke();
        }
    };
    const EjectItem = AssemblyCSharp.class("AnimalCompany.StashMachine.StashMachineTrashChuteView").method("EjectItem");
    EjectItem.implementation = function (item) {
        if (stashDupeEnabled) {
            for (let i = 0; i < ejectDupeAmount; i++) {
                this.method("EjectItem").invoke(item);
            }
        }
        else {
            this.method("EjectItem").invoke(item);
        }
    };
    }
    function installMasterShield() {
    const NetPlayerCls = AssemblyCSharp.class("AnimalCompany.NetPlayer");
    
    // THE ULTIMATE BLOCK LIST (From your RPC Dump)
    const hostileRPCs = [
        "RPC_ApplyBuff",            // Speed/Slow/Poison
        "RPC_AddForce",             // Flinging/Pushing
        "RPC_Teleport",            // Forced TP to void/lava
        "RPC_TagAsStinky",         // Green fart cloud
        "RPC_KickPlayer",          // Getting kicked from lobby
        "Player",              // Secondary kick method
        "RPC_PlayerStun",          // Ragdolling/Freezing
        "RPC_SetColorHSV",         // Flashing colors/Rainbow troll
        "RPC_ShakeScreen",         // Nausea/Earthquake effect
        "RPC_SetRadioActive",      // Green screen overlay
        "RPC_SetJellyEffect",      // Wobbly screen effect
        "RPC_DoPlayerDie",         // Remote killing
        "RPC_AttachToGiantHand",   // Kidnapping by monsters
        "RPC_AttachTo",            // Stuck to objects
        "RPC_AttachToAttachable",  // Stuck to other players
        "RPC_SetMuffledVoiceEnabled", // Voice sabotage
        "RPC_SetSqueakyVoiceEnabled", // Pitch sabotage
        "RPC_AwardKill"            // Spoofing your stats
    ];

    hostileRPCs.forEach(rpcName => {
        try {
            const method = NetPlayerCls.method(rpcName);
            if (method) {
                method.implementation = function (...args) {
                    // CHECK: Is this RPC hitting ME? 
                    // AND: Is it NOT from my own menu (_selfRPCBypass)?
                    if (this.method("get_IsMine").invoke() && !_selfRPCBypass) {
                        console.log(`[SHIELD] Blocked incoming: ${rpcName}`);
                        // Return nothing -> The packet is deleted and never reaches the game
                        return; 
                    }
                    // Allow the RPC if it's for someone else or sent by us
                    return method.invoke(...args);
                };
            }
        } catch (e) {
            // Skip if the game version doesn't have this specific RPC
        }
    });

    // --- SPECIAL CASE: RPC_PlayerHit (Damage) ---
    // This often has 'Overloads' (multiple versions), so we hook all of them.
    try {
        NetPlayerCls.method("RPC_PlayerHit").overloads().forEach(overload => {
            overload.implementation = function (...args) {
                if (this.method("get_IsMine").invoke() && !_selfRPCBypass) {
                    console.log(`[SHIELD] Blocked Damage Packet (RPC_PlayerHit)`);
                    return;
                }
                return overload.invoke(...args);
            };
        });
    } catch (e) { }

    console.log("rpc protection activated you foid");
}
    function quiverHook() {
        let _inAddToBagAck = false;
        try {
            GBIClass.method("get_canAddToBag").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            GBIClass.method("get_allowAddToBag").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            GBIClass.method("get_allowAttachToItem").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            GBIClass.method("get_allowAddToQuiver").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            GBIClass.method("CanBeAddedToContainer").implementation = function (_) { return true; };
        }
        catch (_) { }
        try {
            GBIClass.method("get_isContainable").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            GBIClass.method("get_canBePickedUp").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            const GISClass = AssemblyCSharp.class("AnimalCompany.GameplayItemState");
            function _isBagLike(self) {
                try {
                    const idObj = self.method("get_id").invoke();
                    if (!idObj || idObj.isNull())
                        return false;
                    const id = idObj.content ?? "";
                    return (id.indexOf("stash") !== -1 ||
                        id.indexOf("quiver") !== -1 ||
                        id.indexOf("crossbow") !== -1 ||
                        id.indexOf("heart_gun") !== -1 ||
                        id.indexOf("grenade_launcher") !== -1 ||
                        id.indexOf("salmoncannon") !== -1 ||
                        id.indexOf("salmon_cannon") !== -1);
                }
                catch (_) {
                    return false;
                }
            }
            try {
                const _isBagOrig = GISClass.method("get_isBag");
                GISClass.method("get_isBag").implementation = function () {
                    if (_isBagLike(this))
                        return true;
                    return _isBagOrig.invoke.call(this);
                };
            }
            catch (_) { }
            try {
                const _baseCapOrig = GISClass.method("get_baseCapacity");
                GISClass.method("get_baseCapacity").implementation = function () {
                    if (_isBagLike(this)) {
                        try {
                            const sp = _baseCapOrig.invoke.call(this);
                            if (sp && !sp.isNull()) {
                                try {
                                    sp.field("_value").value = 9999;
                                }
                                catch (_) { }
                                try {
                                    sp.field("value").value = 9999;
                                }
                                catch (_) { }
                            }
                            return sp;
                        }
                        catch (_) { }
                    }
                    return _baseCapOrig.invoke.call(this);
                };
            }
            catch (_) { }
            try {
                const _totCapOrig = GISClass.method("get_totalCurrCapacity");
                GISClass.method("get_totalCurrCapacity").implementation = function () {
                    if (_isBagLike(this))
                        return 9999;
                    return _totCapOrig.invoke.call(this);
                };
            }
            catch (_) { }
            try {
                GISClass.method("get_allowAddToQuiver").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_allowAddToBag").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_allowAttachToItem").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_allowAttachToBack").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_allowAttachToHip").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_isBackpack").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                GISClass.method("get_containerCapacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                GISClass.method("get_maxContainerCapacity").implementation = function () { return 9999; };
            }
            catch (_) { }
        }
        catch (_) { }
        try {
            BackpackItemClass.method("CheckToAddItem").implementation = function (_) { return true; };
        }
        catch (e) {
            smartError("[quiverHook] BackpackItem.CheckToAddItem:", e);
        }
        try {
            BackpackItemClass.method("get__baseCapacity").implementation = function () { return 9999; };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("get_capacity").implementation = function () { return 9999; };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("set_capacity").implementation = function (_v) { };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("get_isFull").implementation = function () { return false; };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("get_canGrabContainedItems").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("get_canUse").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            BackpackItemClass.method("get_canOpen").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            BackpackItemClass.method("HandleAddItemTrigger").implementation = function (collider) {
                try {
                    this.method("set_isOpen").invoke(true);
                }
                catch (_) { }
                this.method("HandleAddItemTrigger").invoke(collider);
            };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("CheckToEmptyItem").implementation = function () { return this.method("CheckToEmptyItem").invoke(); };
        }
        catch (e) { }
        try {
            BackpackItemClass.method("AddToBagAck").implementation = function (obj) {
                if (_inAddToBagAck)
                    return true;
                _inAddToBagAck = true;
                try {
                    try {
                        this.field("_capacity").value = 9999;
                    }
                    catch (_) { }
                    try {
                        this.field("capacity").value = 9999;
                    }
                    catch (_) { }
                    try {
                        this.method("set_capacity").invoke(255);
                    }
                    catch (_) { }
                    try {
                        this.method("set_isOpen").invoke(true);
                    }
                    catch (_) { }
                    return this.method("AddToBagAck").invoke(obj);
                }
                catch (_) {
                    return true;
                }
                finally {
                    _inAddToBagAck = false;
                }
            };
        }
        catch (e) {
            smartError("[quiverHook] BackpackItem.AddToBagAck:", e);
        }
        try {
            QuiverClass.method("CheckToAddItem").implementation = function (item) {
                // Prevent quiver-into-quiver (would cause infinite loops)
                try {
                    const asQuiver = __gen(item, "GetComponent", 1, QuiverClass).invoke();
                    if (asQuiver && !asQuiver.isNull())
                        return false;
                }
                catch (_) { }
                // Bypass allowAddToQuiver check — force-allow all items by patching the flag then calling original
                try {
                    const ec = item.field("equippingConfig").value;
                    if (ec && !ec.isNull()) {
                        try {
                            ec.field("allowAddToQuiver").value = true;
                        }
                        catch (_) { }
                        try {
                            ec.field("allowAddToBag").value = true;
                        }
                        catch (_) { }
                    }
                }
                catch (_) { }
                return this.method("CheckToAddItem").invoke(item);
            };
        }
        catch (e) {
            smartError("[quiverHook] Quiver.CheckToAddItem:", e);
        }
        try {
            QuiverClass.method("CanAddItem").implementation = function (item) {
                // Prevent quiver-into-quiver
                try {
                    const asQuiver = __gen(item, "GetComponent", 1, QuiverClass).invoke();
                    if (asQuiver && !asQuiver.isNull())
                        return false;
                }
                catch (_) { }
                // Allow ALL other items unconditionally
                return true;
            };
        }
        catch (_) { }
        // TryAddItem for Quiver — mirrors BackpackItem so shop→quiver works like shop→bag
        try {
            QuiverClass.method("TryAddItem").implementation = function (obj) {
                if (_inAddToBagAck)
                    return;
                _inAddToBagAck = true;
                try {
                    try {
                        this.field("_capacity").value = 9999;
                    }
                    catch (_) { }
                    try {
                        this.method("set_capacity").invoke(255);
                    }
                    catch (_) { }
                    return this.method("TryAddItem").invoke(obj);
                }
                catch (_) { }
                finally {
                    _inAddToBagAck = false;
                }
            };
        }
        catch (_) { }
        try {
            QuiverClass.method("get__baseCapacity").implementation = function () { return 9999; };
        }
        catch (e) { }
        try {
            QuiverClass.method("get_capacity").implementation = function () { return 9999; };
        }
        catch (e) { }
        try {
            QuiverClass.method("get_isFull").implementation = function () { return false; };
        }
        catch (_) { }
        try {
            QuiverClass.method("get_canGrabContainedItems").implementation = function () { return true; };
        }
        catch (e) { }
        try {
            QuiverClass.method("get_canUse").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            QuiverClass.method("get_canOpen").implementation = function () { return true; };
        }
        catch (_) { }
        try {
            QuiverClass.method("get_canGrabContainedItems").implementation = function (_) { return true; };
        }
        catch (e) {
            smartError("[quiverHook] Quiver.canGrabContainedItems:", e);
        }
        if (CrossbowClass) {
            try {
                CrossbowClass.method("CheckToAddItem").implementation = function (_) { return true; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("CanAddItem").implementation = function (_) { return true; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get_capacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get__baseCapacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get_isFull").implementation = function () { return false; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get_canGrabContainedItems").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get_canUse").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("get_canOpen").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                CrossbowClass.method("AddToBagAck").implementation = function (obj) {
                    if (_inAddToBagAck)
                        return true;
                    _inAddToBagAck = true;
                    try {
                        try {
                            this.field("_capacity").value = 9999;
                        }
                        catch (_) { }
                        try {
                            this.method("set_capacity").invoke(255);
                        }
                        catch (_) { }
                        return this.method("AddToBagAck").invoke(obj);
                    }
                    catch (_) {
                        return true;
                    }
                    finally {
                        _inAddToBagAck = false;
                    }
                };
            }
            catch (_) { }
        }
        if (HeartGunClass) {
            try {
                HeartGunClass.method("CheckToAddItem").implementation = function (_) { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("CanAddItem").implementation = function (_) { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_capacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get__baseCapacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_isFull").implementation = function () { return false; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_canGrabContainedItems").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_canUse").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_canOpen").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("get_isBackpack").implementation = function () { return true; };
            }
            catch (_) { }
            try {
                HeartGunClass.method("AddToBagAck").implementation = function (obj) {
                    if (_inAddToBagAck)
                        return true;
                    _inAddToBagAck = true;
                    try {
                        try {
                            this.field("_capacity").value = 9999;
                        }
                        catch (_) { }
                        try {
                            this.method("set_capacity").invoke(255);
                        }
                        catch (_) { }
                        return this.method("AddToBagAck").invoke(obj);
                    }
                    catch (_) {
                        return true;
                    }
                    finally {
                        _inAddToBagAck = false;
                    }
                };
            }
            catch (_) { }
        }
        if (GrenadeLauncherClass) {
            try {
                GrenadeLauncherClass.method("CheckToAddItem").implementation = function (_) { return true; };
            }
            catch (_) { }
            try {
                GrenadeLauncherClass.method("get_capacity").implementation = function () { return 9999; };
            }
            catch (_) { }
            try {
                GrenadeLauncherClass.method("set_capacity").implementation = function (_v) { };
            }
            catch (_) { }
            try {
                GrenadeLauncherClass.method("get_cappedCapacity").implementation = function () { return 9999; };
            }
            catch (_) { }
        }
        console.log("[quiverHook] v5 — bags openable, grenade/salmon as bags, no quiver-in-quiver");
    }
    function __weaponHooksB() {
    try {
        const GunClass = AssemblyCSharp.class("AnimalCompany.Gun");
        const gunShootHook = GunClass.method("Shoot");
        gunShootHook.implementation = function () {
            if (noRecoil || infDamage) {
                try {
                    const cfg = this.method("get_config").invoke();
                    if (cfg && !cfg.isNull()) {
                        // Save originals
                        const origRecoil = cfg.field("recoilForceMag").value;
                        const origHandRecoil = cfg.field("handRecoilForceMag").value;
                        const origSpread = cfg.field("shotSpread").value;
                        let origDmg = null;
                        let origBulletDmg = null;
                        let origDamagePerBullet = null;
                        let origHitDamage = null;
                        // Apply NoRecoil
                        if (noRecoil) {
                            cfg.field("recoilForceMag").value = 0.0;
                            cfg.field("handRecoilForceMag").value = 0.0;
                            cfg.field("shotSpread").value = 0.0;
                        }
                        if (infDamage) {
                            try {
                                origDmg = cfg.field("damage").value;
                                cfg.field("damage").value = 999999.0;
                            }
                            catch (_) { }
                            try {
                                origBulletDmg = cfg.field("bulletDamage").value;
                                cfg.field("bulletDamage").value = 999999.0;
                            }
                            catch (_) { }
                            try {
                                origDamagePerBullet = cfg.field("damagePerBullet").value;
                                cfg.field("damagePerBullet").value = 999999.0;
                            }
                            catch (_) { }
                            try {
                                origHitDamage = cfg.field("hitDamage").value;
                                cfg.field("hitDamage").value = 999999.0;
                            }
                            catch (_) { }
                        }
                        const result = this.method("Shoot").invoke();
                        if (noRecoil) {
                            cfg.field("recoilForceMag").value = origRecoil;
                            cfg.field("handRecoilForceMag").value = origHandRecoil;
                            cfg.field("shotSpread").value = origSpread;
                        }
                        if (infDamage) {
                            try {
                                if (origDmg !== null)
                                    cfg.field("damage").value = origDmg;
                            }
                            catch (_) { }
                            try {
                                if (origBulletDmg !== null)
                                    cfg.field("bulletDamage").value = origBulletDmg;
                            }
                            catch (_) { }
                            try {
                                if (origDamagePerBullet !== null)
                                    cfg.field("damagePerBullet").value = origDamagePerBullet;
                            }
                            catch (_) { }
                            try {
                                if (origHitDamage !== null)
                                    cfg.field("hitDamage").value = origHitDamage;
                            }
                            catch (_) { }
                        }
                        return result;
                    }
                }
                catch (_) { }
            }
            return this.method("Shoot").invoke();
        };
    }
    catch (e) {
        smartError("[Gun.Shoot hook failed]:", e);
    }
    try {
        GBIClass.method("HandleHit").implementation = function (other, velocity) {
            if (infDamage) {
                try {
                    const origDmg = this.field("_hitDamage").value;
                    this.field("_hitDamage").value = 2147483648.0;
                    const result = this.method("HandleHit").invoke(other, velocity);
                    this.field("_hitDamage").value = origDmg;
                    return result;
                }
                catch (_) { }
            }
            return this.method("HandleHit").invoke(other, velocity);
        };
    }
    catch (_) { }
    try {
        const DamageAttributeClass = AssemblyCSharp.class("AnimalCompany.DamageAttribute");
        DamageAttributeClass.method("GetDamage").implementation = function (damageableType) {
            if (infDamage)
                return 2147483647;
            return this.method("GetDamage").invoke(damageableType);
        };
        console.log("[InfDamage] DamageAttribute.GetDamage hooked");
    }
    catch (e) {
        smartError("[InfDamage] DamageAttribute.GetDamage hook failed:", e);
    }
    }
    //const StashQOL = AssemblyCSharp.class("AnimalCompany.StashMachineSecurityKeypad").method("HandleKeyPressed");
    //StashQOL.implementation = function(key) {
    //    for (let i = 0; i < 4; i++) {
    //        this.method("HandleKeyPressed").invoke(key);
    //    }
    //};
    //    function vpnhook() {
    //    const VPNDetector = AssemblyCSharp.class("AnimalCompany.VPNDetector");
    //    const VPNUpdate = VPNDetector.method("Update");
    //    VPNUpdate.implementation = function() {
    //      return;
    //    };
    //    const CheckVPN = VPNDetector.method("CheckVPNIsActive");
    //    CheckVPN.implementation = function() {
    //      return;
    //    };
    //    const AntiCheat = AssemblyCSharp.class("AnimalCompany.AntiCheatSystem");
    //    const AntiCheatUpdate = AntiCheat.method("Update");
    //    AntiCheatUpdate.implementation = function() {
    //      return;
    //    };
    //}
    // blockrpc / ArenaItemKilla used to be installed here for the whole session: JS on every NetPlayer RPC and
    // every arena item despawn check made the game hang. Now the "Shield" and "Arena Items Stay" toggles install them.
    // vpnhook();
    console.log(`my very skidded menu!! v${version}`);
// ---- plugin glue (accopy18) ----
sendNotification = function (text) { __note(text); };
reloadMenu = function () { };
renderGun = __gun;
kickPlayer = __kick;
// real item ids from the game (the copy lists have dead ids)
try { var __ids = __gameItemIDs(); if (__ids && __ids.length) { itemIDs.length = 0; __ids.forEach(function (x) { itemIDs.push(x); }); itemIndex = 0; } } catch (_) { }
{ const real = __gameItemIDs(); if (real && real.length) { itemIDs.length = 0; real.forEach(x => itemIDs.push(x)); } }
try {
    const MobIDEnum = AssemblyCSharp.class("AnimalCompany.MobID");
    MobIDEnum.fields.filter(f => f.isStatic && f.name !== "Unidentified").forEach(f => mobIDs.push(f.name));
} catch (e) { console.log("mob list: " + e); }
function __frame() {
    deltaTime = __dt();
    time = __time();
    updateInput();
    // menu open: the controller is clicking menu buttons, so mods see no buttons held (fly, guns, hotkeys)
    if (__menuOpen()) leftPrimary = leftSecondary = leftGrab = leftTrigger = leftStick = rightPrimary = rightSecondary = rightTrigger = rightGrab = rightStick = false;
    if (frameCount % 10 === 0) try { updateLastHeldIDFromHands(); } catch (_) { }
    try { updateSoundboardPlayback(); } catch (_) { }
    try { processPendingPrefabDeletes(); } catch (_) { }
    if (mobQueue.length) try { mobQueueTick(); } catch (e) { __modErr("mob queue", e); }
    if (pendingBags.length) try { processPendingBags(); } catch (_) { }
    if (airText || airOld.length) try { textTick(); } catch (e) { __modErr("prefab text", e); }
    if (Date.now() >= wlNext) try { wlRefresh(); } catch (e) { __modErr("whitelist", e); }
    if (wlGone.length) try { wlGone = netDrop(wlGone); } catch (e) { __modErr("planks", e); }
    if (petSummon) try { petSummonTick(); } catch (e) { petSummon = null; console.log("[pets] summon: " + e); }
    if (stashBuy) try { stashBuyTick(); } catch (e) { stashBuy = null; console.log("[stash] buy: " + e); }
    frameCount++;
    if (noclipModMaster && rightSecondary && time > noclipHotkeyCooldown) {
        noclipHotkeyCooldown = time + 0.5;
        isCurrentlyNoclipping = !isCurrentlyNoclipping;
        try {
            setPlayerCollidersEnabled(!isCurrentlyNoclipping);
            sendNotification(isCurrentlyNoclipping ? "Noclip: ON" : "Noclip: OFF");
        } catch (_) { }
    }
    // the gun is redrawn by whichever gun mod is on this frame
    try {
        if (GunPointer != null) {
            if (!GunPointer.method("get_activeSelf").invoke()) { Destroy(GunPointer); GunPointer = null; }
            else GunPointer.method("SetActive").invoke(false);
        }
        if (GunLine != null) {
            const lineObj = GunLine.method("get_gameObject").invoke();
            if (!lineObj.method("get_activeSelf").invoke()) { Destroy(lineObj); GunLine = null; }
            else lineObj.method("SetActive").invoke(false);
        }
    } catch (_) { }
    for (let i = 0; i < activeModsList.length; i++) {
        __gunMod = activeModsList[i].buttonText;
        try { activeModsList[i].method(); } catch (e) { __modErr(activeModsList[i].buttonText, e); }
    }
}
function __rebind(rig) {
    GTPlayer = rig;
    leftHandTransform = rig.field("leftHandTransform").value; rightHandTransform = rig.field("rightHandTransform").value;
    headCollider = rig.field("headCollider").value; bodyCollider = rig.field("bodyCollider").value;
}
try { mikeyRefresh(); } catch (e) { console.log("[mikeybox] " + e); }
return {
    wl: { names: wlNames, lobby: () => wlLobby, toggle: wlToggle },
    name: "accopy18", buttons, frame: __frame, rebind: __rebind, changed: updateActiveModsList,
    pick: [
        { label: "Item", list: itemIDs, get: () => itemIndex, set: v => { itemIndex = v; } },
        { label: "Mob", list: mobIDs, get: () => mobIndex, set: v => { mobIndex = v; } },
        { label: "Prefab", list: prefabList, get: () => prefabIndex, set: v => { prefabIndex = v; } },
        { label: "VFX", list: vfxNames, get: () => vfxSelectorIndex, set: v => { vfxSelectorIndex = v; vfxIndex = VFXTypes[vfxNames[v]]; } },
        { label: "SFX", list: sfxIDList.map(id => sfxNameMap[id]), get: () => sfxListPointer, set: v => { sfxListPointer = v; sfxIndex = sfxIDList[v]; } },
        { label: "Boom", list: boomNames, get: () => boomIdx, set: v => { boomIdx = v; } },
        { label: "Song", list: songNames, get: () => songIdx, set: v => { songIdx = v; } },
    ],
};

};
}
// ======================================================================= module: Misty's menu (extras only)
function __modMisty() {
"use strict";
// ═══════════════════════════════════════════════════════════════════════════
// SMART ERROR LOGGER
// ═══════════════════════════════════════════════════════════════════════════

const _errorLog = [];
let _errorLogEnabled = true;

function diagnoseError(tag, err) {
    const msg = (err && err.message) ? err.message : String(err);

    const classMatch =
    msg.match(/couldn't find (?:non-static )?(?:class|type) ([^\s]+)/i) ||
    msg.match(/class ([^\s]+) not found/i);

    if (classMatch) {
        const cls = classMatch[1];
        return (
            `CLASS NOT FOUND: "${cls}"\n` +
            `  → The game removed or renamed this class.\n` +
            `  → Search your dump for "${cls.split(".").pop()}".\n` +
            `  → Add existence checks before using it.`
        );
    }

    const methodMatch =
    msg.match(/couldn't find (?:non-static )?method ([^\s]+) in (?:hierarchy of )?class ([^\s]+)/i) ||
    msg.match(/method ([^\s]+) not found in ([^\s]+)/i);

    if (methodMatch) {
        const method = methodMatch[1];
        const cls = methodMatch[2];

        return (
            `METHOD NOT FOUND: "${method}" on "${cls}"\n` +
            `  → Method was renamed or removed.\n` +
            `  → Search the dump for class ${cls}.\n` +
            `  → Check overload count and parameter changes.`
        );
    }

    const fieldMatch =
    msg.match(/couldn't find field ([^\s]+) in class ([^\s]+)/i) ||
    msg.match(/field ([^\s]+) not found/i);

    if (fieldMatch) {
        const field = fieldMatch[1];
        const cls = fieldMatch[2] || "?";

        return (
            `FIELD NOT FOUND: "${field}" on "${cls}"\n` +
            `  → Field likely renamed.\n` +
            `  → Search dump for replacement field.\n` +
            `  → Try a getter method instead.`
        );
    }

    if (
        msg.includes("isNull") ||
        msg.includes("null reference") ||
        /cannot read propert/i.test(msg)
    ) {
        return (
            `NULL REFERENCE\n` +
            `  → Object is null.\n` +
            `  → Add: if (!obj || obj.isNull()) return;\n` +
            `  → Class may not be loaded yet.`
        );
    }

    if (
        msg.includes("parameterCount") ||
        msg.includes("overload") ||
        /no method with \d+ param/i.test(msg)
    ) {
        return (
            `WRONG PARAMETER COUNT / OVERLOAD\n` +
            `  → Method signature changed.\n` +
            `  → Verify parameter count in dump.\n` +
            `  → Use method(name, count).`
        );
    }

    if (
        msg.includes("not a function") ||
        /cannot.*invoke/i.test(msg)
    ) {
        return (
            `INVOKE ERROR\n` +
            `  → .invoke() called on non-method.\n` +
            `  → Verify lookup succeeded before invoke().`
        );
    }

    if (
        msg.includes("assembly") &&
        (msg.includes("not found") || msg.includes("couldn't find"))
    ) {
        const asmMatch = msg.match(/assembly[:\s]+([^\s"]+)/i);
        const asm = asmMatch ? asmMatch[1] : "?";

        return (
            `ASSEMBLY NOT FOUND: "${asm}"\n` +
            `  → DLL renamed or removed.\n` +
            `  → Check Il2Cpp.domain.assemblies.`
        );
    }

    return (
        `UNKNOWN ERROR: ${msg}\n` +
        `  → Check full Frida stack trace.\n` +
        `  → Verify classes, methods, and fields still exist.`
    );
}

function smartError(tag, err) {
    if (!_errorLogEnabled) {
        console.error(`[${tag}]`, err);
        return;
    }

    const fix = diagnoseError(tag, err);
    const msg = (err && err.message) ? err.message : String(err);
    const time = Date.now();

    _errorLog.push({
        time: time,
        tag: tag,
        msg: msg,
        fix: fix
    });

    console.error(
        "\n╔═ ERROR [" + tag + "] ════════════════════════════════════\n" +
        "║  " + msg + "\n" +
        "╠═ HOW TO FIX ═══════════════════════════════════════\n" +
        "║  " + fix.replace(/\n/g, "\n║  ") + "\n" +
        "╚════════════════════════════════════════════════════"
    );
}

function printErrorLog() {
    if (_errorLog.length === 0) {
        console.log("[ErrorLog] No errors recorded.");
        return;
    }

    console.log(
        "\n╔═ ERROR LOG (" +
        _errorLog.length +
        " error" +
        (_errorLog.length === 1 ? "" : "s") +
        ") ═══════════════════════"
    );

    _errorLog.forEach(function(e, i) {
        console.log(
            "║ [" + (i + 1) + "] tag=" + e.tag + "\n" +
            "║     err=" + e.msg + "\n" +
            "║     fix=" + e.fix.split("\n")[0]
        );
    });

    console.log(
        "╚════════════════════════════════════════════════════"
    );
}

function clearErrorLog() {
    _errorLog.length = 0;
    console.log("[ErrorLog] Log cleared.");
}

// ═══════════════════════════════════════════════════════════════════════════
const version = "1.3.0";
let boardMaterial = null;
let buttonClickDelay = 0.0;
let menu = null;
let reference = null;
let referenceCollider = null;
let goopFishGunEnabled = false;
let goopFishDelay = 0;
let leftPrimary = false;
let leftSecondary = false;
let rightPrimary = false;
let rightSecondary = false;
let leftGrab = false;
let rightGrab = false;
let leftTrigger = false;
let rightTrigger = false;
let leftStick = false;
let rightStick = false;
let mobGunEnabled = false;
let prefabGunEnabled = false;
let spawnGunEnabled = false;
let lastGunTime = 0;
// Toggleable feature flags
let stashDupeEnabled = false;
let backpackDupeEnabled = false;
let stashAllowMoves = false;
let stashQOLFix = false;
let allowPutGBO = false;
let arenaItemKillerDisabled = false;
let whitelist = [];
let whitelistEnabled = true;
let wlFlyEnabled = false;
let wlRocketEnabled = false;
let wlFlareEnabled = false;
let wlCarEnabled = false;
let wlCrateEnabled = false;
let wlSuitcaseEnabled = false;
let wlBombEnabled = false;
let wlEggEnabled = false;
let wlBalloonEnabled = false;
let wlGiveawayEnabled = false;
let wlDisintegrateEnabled = false;
let wlGunBuffEnabled = false;
let wlSpazRainbowEnabled = false;
let wlTarget = null;
let wlLastGunTime = 0;
let followedPrefabObject = null;
let followedPrefabName = "";
let trapGunEnabled = false;
let orbitprefabs = [];
let rocketFistEnabled = false;
let boomspearFistEnabled = false;
let eggFistEnabled = false;
let dogFistEnabled = false;
let lastFistTime = 0;
// Weapon mod toggles
let infAmmoJetpack = false;
let infAmmoFlare = false;
let infAmmoZipline = false;
let infAmmoRevolver = false;
let infAmmoArena = false;
let infAmmoShotgun = false;
let infAmmoRPG = false;
let spawnMobEnabled = false;
let spawnMobGunEnabled = false;
let mobSpawnDelay = 0;
let kamehamehaEnabled = false;
let lastKameTime = 0;
let inPlayerSubMenu = false;
let chainEnabled = false;
let chainObjects = [];
const CHAIN_LENGTH = 10;
const CHAIN_SPACING = 0.35;
let domeEnabled = false;
let domeObjects = [];
let floatingMachineEnabled = false;
let floatingMachine = null;
let floatingMachineState = "up";
let floatingMachinePauseTimer = 0;
let floatingMachineRotation = 0;
let floatingChristmasEnabled = false;
let telekinesisGunEnabled = false;
let telekinesisTarget = null;
let floatingChristmas = null;
let floatingChristmasState = "up";
let floatingChristmasPauseTimer = 0;
let floatingChristmasRotation = 0;
let lastRocketTime = 0;
let lastBoomspearTime = 0;
let lastEggTime = 0;
let inPlayerMenu = false;
let fistFlyVelocity = [0, 0, 0];
let joystickFlyVelocity = [0, 0, 0];
let trailEnabled = false;
let trailObjects = [];
let trailPositions = [];
const TRAIL_LENGTH = 15;
const TRAIL_SPACING = 0.35;
let hueValue = 0;
let satValue = 0;
let scaleValue = 0;
let randomizeOnSpawn = false;
let gridSize = 4;
let flyTriggerEnabled = false;
let flySpeed = 10.0;
let spazRainbowEnabled = false;
let playerList = [];
let selectedPlayer = null;
let selectedPlayerName = "";
let showPlayerOptions = false;
let playerPositions = new Map();
let updateTimer = 0;
let dysonSphereEnabled = false;
let dysonSphereRings = [[], []];
let dysonSphereRingAngles = [0, 0];
let dysonSphereRingTilt = 0;
let dysonSphereTiltDirection = 1;
// Movement toggles
let flyEnabled = false;
let platformsEnabled = false;
let noclipEnabled = false;
let flySpeedIndex = 1;
let flySpeeds = [10, 25, 60, 150];
let longArmsLevel = 0;
let superJumpEnabled = false;
let dashEnabled = false;
let airControlEnabled = false;
let wallClimbEnabled = false;
let freezeSelfEnabled = false;
let speedBoostEnabled = false;
let speedMultiplier = 1;
let customGravityValue = -9.81;
let customGravityEnabled = false;
let spiralEnabled = false;
let spiralObjects = [];
let spiralAngle = 0;
let spiralHeight = 0;
let spiralChristmasEnabled = false;
let spiralChristmasObjects = [];
let spiralChristmasAngle = 0;
let spiralChristmasHeight = 0;
let deltaTime = 0.0;
let time = 0.0;
let frameCount = 0;
let thunderEnabled = false;
let thunderObject = null;
let buttonSound = 44;
let LerpMenu = false;
let menuscale = 0.9;
let leftPlatform = null;
let rightPlatform = null;
let flingGunEnabled = false;
let kickGunEnabled = false;
let teleportGunEnabled = false;
let colorGunEnabled = false;
let spazColorGunEnabled = false;
let selectedTeleportLocation = 0;
const teleportLocations = [
    "Lake",
    "Moon",
    "Sewers",
    "Spawn",
    "Water Tower",
    "Skybox",
    "Void"
];
const teleportCoords = [
    [-213.170, 56.764, -15.242],
    [1021.538, 980.105, 1054.145],
    [88.541, -103.024, 140.867],
    [-397.684, 2.135, -399.209],
    [49.446, 50.186, -33.340],
    [0, 500, 0],
    [0, -9999999, 0]
];
let orbiters = [];
let orbitPrefabs = [];
let orbitEnabled = false;
let orbitUpdateRunning = false;
let playerOrbitEnabled = false;
let playerOrbiters = [];
let jailGunEnabled = false;
let jailGunDelay = 0;
let audioManager = null;
let visualizer = [];
let giantChristmas = null;
let giantChristmasEnabled = false;
let giantChristmasSize = 3.0;
let giantMachine = null;
let giantMachineEnabled = false;
let giantMachineSize = 3.0;
let tpLakeEnabled = false;
let tpMoonEnabled = false;
let tpSewersEnabled = false;
let tpSpawnEnabled = false;
let tpWaterTowerEnabled = false;
let tpSkyboxEnabled = false;
let tpVoidEnabled = false;
let handTextObj = null;
let buttonNotifications = true;
let bgColor = [0.05, 0.05, 0.05, 1.0]; // Black background
let textColor = [1.0, 0.4, 0.7, 1.0]; // Pink text
let buttonColor = [0.8, 0.1, 0.5, 1.0]; // Pink buttons
let buttonPressedColor = [0.45, 0.0, 0.25, 1.0]; // Dark pink pressed
let menuName = "Mistys <b>Private</b> Menu";
let themeIndex = 0;
let buttonIndex = 0;
let spawnBalloonEnabled = false;
let spawnHeartBalloonEnabled = false;
let spawnDelay = 0;
;
let currentNotification = "";
let notifactionResetTime = 0;
let spamRainbowAllEnabled = false;
let tagGunDelay = 0.0;
let perviousSpawnKey = false;
let itemGunDelay = 0.0;
let GunPointer = null;
let GunLine = null;
const itemIDs = [
    "item_ac_cola", "item_alphablade", "item_anti_gravity_grenade", "item_apple", "item_arena_pistol",
    "item_arena_shotgun", "item_arrow", "item_arrow_bomb", "item_arrow_heart", "item_axe",
    "item_backpack", "item_backpack_black", "item_backpack_green", "item_backpack_large_base",
    "item_balloon", "item_banana", "item_baseball_bat", "item_basic_fishing_rod", "item_beans",
    "item_big_cup", "item_bloodlust_vial", "item_boombox", "item_boomerang", "item_box_fan",
    "item_broccoli_grenade", "item_broom", "item_bubble_gun", "item_burrito", "item_butcherpipe",
    "item_butcherspear", "item_butchersword", "item_calculator", "item_cardboard_box",
    "item_chakra", "item_cluster_grenade", "item_cola", "item_cola_large", "item_company_ration",
    "item_crossbow", "item_crowbar", "item_d20", "item_demon_sword", "item_disc",
    "item_disposable_camera", "item_drill", "item_dynamite", "item_egg", "item_eraser",
    "item_finger_board", "item_fish_boomfish", "item_fish_boot", "item_fish_carp",
    "item_fish_gold_fish", "item_fish_rainbow_trout", "item_fish_salmon", "item_fish_tuna",
    "item_flamethrower", "item_flaregun", "item_flashbang", "item_flashlight", "item_football",
    "item_friend_launcher", "item_frying_pan", "item_gameboy", "item_glowstick", "item_goldbar",
    "item_goldcoin", "item_goop", "item_great_sword", "item_grenade", "item_grenade_gold",
    "item_grenade_launcher", "item_guided_boomerang", "item_hammer_candy_cane", "item_hatchet",
    "item_heart_gun", "item_hookshot", "item_hoverpad", "item_impulse_grenade", "item_jetpack",
    "item_joystick", "item_keycard", "item_lance", "item_landmine", "item_large_banana",
    "item_love_grenade", "item_megaphone", "item_metal_ball", "item_metal_plate", "item_metal_rod",
    "item_moneygun", "item_mug", "item_needle", "item_nut", "item_ogre_hands",
    "item_pickaxe", "item_pinata_bat", "item_pineapple", "item_pipe", "item_pistol_dragon",
    "item_plank", "item_pelican_case", "item_plunger", "item_pogostick", "item_police_baton", "item_popcorn",
    "item_portable_teleporter", "item_pumpkin_bomb", "item_revolver", "item_revolver_gold",
    "item_ring_buoy", "item_rope", "item_rpg", "item_rpg_cny", "item_rpg_easter",
    "item_rubberducky", "item_ruby", "item_saddle", "item_salmoncannon", "item_sawblade",
    "item_sawblade_launcher", "item_scissors", "item_shield", "item_shotgun", "item_shovel",
    "item_shredder", "item_skipole", "item_snowball", "item_snowboard", "item_spear_candy_cane",
    "item_stapler", "item_stash_grenade", "item_steel_beam", "item_stellarsword_blue",
    "item_stellarsword_gold", "item_stick_bone", "item_sticker_dispenser", "item_sticky_dynamite",
    "item_stinky_cheese", "item_tablet", "item_tapedispenser", "item_tele_grenade",
    "item_tele_pearl", "item_teleport_gun", "item_theremin", "item_timebomb", "item_toilet_paper",
    "item_trampoline", "item_treestick", "item_tripwire_explosive", "item_trophy", "item_truss",
    "item_turkey_leg", "item_turkey_whole", "item_ukulele", "item_umbrella", "item_unidentified",
    "item_uranium_chunk_l", "item_uranium_chunk_m", "item_uranium_chunk_s", "item_viking_hammer",
    "item_war_fan", "item_wheelhandle", "item_whoopie", "item_wood_log", "item_wood_pallet",
    "item_wyrmpiercer", "item_zipline_gun", "item_zombie_meat"
];
let itemIndex = 0;
const mobIDs = [
    { name: "Angler", id: 1 },
    { name: "AnglerMad", id: 2 },
    { name: "Armstrong", id: 3 },
    { name: "ArmstrongMad", id: 4 },
    { name: "Banshee", id: 5 },
    { name: "Bomb", id: 6 },
    { name: "Bomber", id: 7 },
    { name: "BomberFlashbang", id: 8 },
    { name: "BomberMad", id: 9 },
    { name: "Chicken", id: 10 },
    { name: "Cyst", id: 11 },
    { name: "FakeGorilla", id: 12 },
    { name: "BigHead", id: 13 },
    { name: "RedGreen", id: 14 },
    { name: "Phantom", id: 15 },
    { name: "EvilEye", id: 16 },
    { name: "GiantThrower", id: 17 },
    { name: "RedGreenMad", id: 18 },
    { name: "Spider", id: 19 },
    { name: "FlyingSwarm", id: 20 },
    { name: "NextBot", id: 21 },
    { name: "Segway", id: 22 },
    { name: "NextBotStatic", id: 23 },
    { name: "EvilEyePinata", id: 24 },
    { name: "EvilEyePinataLarge", id: 25 },
    { name: "Lanky", id: 26 },
    { name: "Blob", id: 27 },
    { name: "Cutie", id: 28 },
    { name: "SpiderCave", id: 29 },
    { name: "ForestMob", id: 30 },
    { name: "Mimic", id: 31 },
    { name: "GraveyardBoss", id: 32 },
    { name: "Ringmaster", id: 33 },
    { name: "Puppet", id: 34 },
    { name: "PolypMass", id: 35 },
    { name: "RobotDog", id: 36 },
    { name: "Shadow", id: 37 },
    { name: "Heart", id: 38 },
    { name: "Slimey", id: 39 },
    { name: "ShadowBoss", id: 40 },
    { name: "BigShark", id: 41 },
    { name: "EdenZombie", id: 42 },
    { name: "Skinwalker", id: 43 },
];
const prefabList = [
    "Shipwheel",
    "TeleportMachine",
    "FourLeafQuest_FourLeafSpawner",
    "EasterEgg_QuestSpawner",
    "RadarPartSpawner",
    "SimpleKeypadDoor",
    "GiantController_GraveyardBoss_backup",
    "MetaCameraControls",
    "GrenadeProjectile",
    "LaserMirror",
    "TeleportMachine",
    "mom_pillow",
    "RiggedPlank",
    "SharkScareTriggerObject",
    "Uvula",
    "BaitShopButton_Spawner",
    "NetworkedLever_SecretLeft",
    "CoreTeleporter",
    "LaserSource",
    "LaserSink",
    "grababble_fish_paper_message",
    "AutoDestroyItem_OilSplatter",
    "AutoDestroyItem_Splash0",
    "AutoDestroyItem_Splash1",
    "AutoDestroyItem_Splash2",
    "AutoDestroyItem_Splash3",
    "AutoDestroyItem_Splash4",
    "AutoDestroyItem_Splash5",
    "BarrelBeansDynamic",
    "BarrelBeansStatic",
    "BarrelExplodingDynamic",
    "BarrelExplodingStatic",
    "BarrelOilDynamic",
    "BarrelOilStatic",
    "Basketball",
    "BigBanana",
    "BigHatchdoorNetObject",
    "BigWheelhandleSpawner",
    "BonfireController",
    "BrainPowerPlug",
    "ChoppableTreeManager",
    "ChristmasBox",
    "ChristmasBoxManager",
    "ClawMachineNetObject",
    "DiggableGrave",
    "DummyPlayerTarget",
    "DummyTarget",
    "Duplicator",
    "EscherToyBlockObject",
    "ExplosiveEgg",
    "ExplosiveEggClustered",
    "FlareGunProjectile",
    "FortuneTellerNet",
    "FuelCanisterNetObject",
    "FuelCanisterSpawner",
    "GenericWorldItemSpawner",
    "GiantRockObject",
    "GiantRockObject_Fire",
    "GreenscreenNET",
    "HatchdoorGrabHandle",
    "HatchdoorNetObject",
    "HellAltar",
    "HH_LockedDoor",
    "HingedDoorNetworked",
    "HordeMobController",
    "HordeMobLobbyHandler",
    "InflatedBalloon",
    "InflatedHeartBalloon",
    "ItemSellingMachineController",
    "KeypadDoorNetObject",
    "LakePineapple_Spawner",
    "Landmine",
    "LeaderBoardMonsterKill",
    "LockedDoor_KeySpawner",
    "LockedShippingContainer_Quest",
    "LogQuestItemSpawner",
    "LootLantern",
    "Mausoleum_01",
    "MazeManager",
    "MimicSpawner_CemeteryTile1",
    "MimicSpawner_CemeteryTile3",
    "MomToyBlockObject",
    "MomToyBlockObject_DisappearOnDrop",
    "MountainKey_Spawner",
    "MovieTheater",
    "Net",
    "NetGameTimeManager",
    "NetLootSpawnGroup",
    "NetMobSpawnGroup",
    "NetPlayer",
    "Pillar_Arched_Broken_01",
    "RamEventNet",
    "remote_controller_receiver",
    "RobotDogRPG",
    "RPGRocket",
    "RPGRocketEgg",
    "RPGRocketSpear",
    "RuinTower_FloatingPlatform",
    "RuinTower_FloatingSmall",
    "ScaffoldTrap",
    "SkiRaceController",
    "Snail_Spawner",
    "SpaceshipTeleporter",
    "SpawnableZipline",
    "Spawner_Key",
    "StickyAnchor",
    "TeleportationManager",
    "ThunderController",
    "TubeMonster",
    "Vehicle_Buggy",
    "VHSQuests_VHSSpawner",
    "WinterFilm_ReelSpawner",
];
let mobIndex = 0;
let mobGunDelay = 0.0;
let prefabIndex = 0;
return function __initMisty() {
    const images = {
        "AnimalCompany": Il2Cpp.domain.assembly("AnimalCompany").image,
        "UnityEngine.CoreModule": Il2Cpp.domain.assembly("UnityEngine.CoreModule").image,
        "UnityEngine.PhysicsModule": Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image,
        "UnityEngine.UIModule": Il2Cpp.domain.assembly("UnityEngine.UIModule").image,
        "UnityEngine.UI": Il2Cpp.domain.assembly("UnityEngine.UI").image,
        "UnityEngine.TextRenderingModule": Il2Cpp.domain.assembly("UnityEngine.TextRenderingModule").image,
        "PhotonFusionNetworking": Il2Cpp.domain.assembly("Fusion.Runtime").image,
        "PhotonFusionNetworkingRealtime": Il2Cpp.domain.assembly("Fusion.Realtime").image,
        "Unity.TextMeshPro": Il2Cpp.domain.assembly("Unity.TextMeshPro").image,
        "UnityEngine.XRModule": Il2Cpp.domain.assembly("UnityEngine.XRModule").image,
        "UnityEngine.UnityWebRequestModule": Il2Cpp.domain.assembly("UnityEngine.UnityWebRequestModule").image,
        "UnityEngine.AudioModule": Il2Cpp.domain.assembly("UnityEngine.AudioModule").image
    };
    const AssemblyCSharp = images["AnimalCompany"];
    const UnityEngineCore = images["UnityEngine.CoreModule"];
    const UnityEnginePhysics = images["UnityEngine.PhysicsModule"];
    const UnityEngineUI = images["UnityEngine.UI"];
    const UnityEngineUIModule = images["UnityEngine.UIModule"];
    const UnityEngineTextRendering = images["UnityEngine.TextRenderingModule"];
    const PhotonFusionNetworking = images["PhotonFusionNetworking"];
    const UnityEngineXR = images["UnityEngine.XRModule"];
    const UnityEngineAudio = images["UnityEngine.AudioModule"];
    const GTPlayerClass = AssemblyCSharp.class("AnimalCompany.GorillaLocomotion");
    const PCClass = AssemblyCSharp.class("AnimalCompany.PlayerController");
    const NetPlayer = AssemblyCSharp.class("AnimalCompany.NetPlayer");
    const GBIClass = AssemblyCSharp.class("AnimalCompany.GrabbableItem");
    const PrefabGen = AssemblyCSharp.class("AnimalCompany.PrefabGenerator");
    const SFXManager = AssemblyCSharp.class("AnimalCompany.SFXManager");
    const ParticleManagerClass = AssemblyCSharp.class("AnimalCompany.ParticleManager");
    const NetworkObjectClass = PhotonFusionNetworking.class("Fusion.NetworkObject");
    const NManager = AssemblyCSharp.class("AnimalCompany.NetworkManager");
    const GorillaReportButton = AssemblyCSharp.class("AnimalCompany.ComputerTerminalKey");
    const InputDevices = UnityEngineXR.class("UnityEngine.XR.InputDevices");
    const CommonUsages = UnityEngineXR.class("UnityEngine.XR.CommonUsages");
    const GameObject = UnityEngineCore.class("UnityEngine.GameObject");
    const Object = UnityEngineCore.class("UnityEngine.Object");
    const Vector3 = UnityEngineCore.class("UnityEngine.Vector3");
    const Quaternion = UnityEngineCore.class("UnityEngine.Quaternion");
    const Time = UnityEngineCore.class("UnityEngine.Time");
    const Resources = UnityEngineCore.class("UnityEngine.Resources");
    const Material = UnityEngineCore.class("UnityEngine.Material");
    const Renderer = UnityEngineCore.class("UnityEngine.Renderer");
    const Shader = UnityEngineCore.class("UnityEngine.Shader");
    const Color = UnityEngineCore.class("UnityEngine.Color");
    const RectTransform = UnityEngineCore.class("UnityEngine.RectTransform");
    const LineRenderer = UnityEngineCore.class("UnityEngine.LineRenderer");
    const PlayerPrefs = UnityEngineCore.class("UnityEngine.PlayerPrefs");
    const GBOClass = AssemblyCSharp.class("AnimalCompany.GrabbableObject");
    const Light = UnityEngineCore.class("UnityEngine.Light");
    const AudioSource = UnityEngineAudio.class("UnityEngine.AudioSource");
    const MeshCollider = UnityEnginePhysics.class("UnityEngine.MeshCollider");
    const BoxCollider = UnityEnginePhysics.class("UnityEngine.BoxCollider");
    const Collider = UnityEnginePhysics.class("UnityEngine.Collider");
    const Rigidbody = UnityEnginePhysics.class("UnityEngine.Rigidbody");
    const Physics = UnityEnginePhysics.class("UnityEngine.Physics");
    const Canvas = UnityEngineUIModule.class("UnityEngine.Canvas");
    const CanvasScaler = UnityEngineUI.class("UnityEngine.UI.CanvasScaler");
    const GraphicRaycaster = UnityEngineUI.class("UnityEngine.UI.GraphicRaycaster");
    const Text = UnityEngineUI.class("UnityEngine.UI.Text");
    const Font = UnityEngineTextRendering.class("UnityEngine.Font");
    let GTPlayer = GTPlayerClass.field("<Instance>k__BackingField").value;
    let rigidbody = GTPlayer.field("_playerRigidBody").value;
    const UberShader = Shader.method("Find").invoke(Il2Cpp.string("Universal Render Pipeline/Unlit"));
    const TextShader = Shader.method("Find").invoke(Il2Cpp.string("UI/Default"));
    const zeroVector = Vector3.field("zeroVector").value;
    const oneVector = Vector3.field("oneVector").value;
    const identityQuaternion = Quaternion.field("identityQuaternion").value;
    const NULL = Il2Cpp.reference(Il2Cpp.domain.assembly("mscorlib").image.class("System.Object").alloc());
    const instanceField = GTPlayerClass.fields.find(f => f.name.includes("Instance"));
    let instance = instanceField ? instanceField.value : null;
    let rightHandTransform = instance ? instance.field("rightHandTransform").value : null;
    let leftHandTransform = instance ? instance.field("leftHandTransform").value : null;
    let headCollider = instance.field("headCollider").value;
    let bodyCollider = instance.field("bodyCollider").value;
    let leftHandFollower = instance.field("leftHandFollower").value;
    let rightHandFollower = instance.field("rightHandFollower").value;
    let playerRigidBody = instance.field("_playerRigidBody").value;
    let arial = null; try { arial = Resources
        .method("GetBuiltinResource", 1)
        .inflate(Font)
        .invoke(Il2Cpp.string("Arial.ttf")); } catch (_) { }
    // ─── Helpers ──────────────────────────────────────────────────────────────
    function Destroy(object) {
        Object.method("Destroy", 1).invoke(object);
    }
    function requestStateAuthoritySafe(target) {
        try {
            if (!target || target.isNull())
                return;
            const netObj = target.method("get_Object").invoke();
            if (netObj && !netObj.isNull()) {
                netObj.method("RequestStateAuthority").invoke();
            }
        }
        catch (e) { }
    }
    function getHeldGrabbable() {
        try {
            const player = NetPlayer.method("get_localPlayer").invoke();
            if (!player)
                return null;
            const interactor = player.method("GetHandInteractor", 1).invoke(0);
            if (!interactor)
                return null;
            const itemAnchor = interactor.field("_itemAnchor").value;
            if (!itemAnchor)
                return null;
            return itemAnchor.method("get_grabbableObject").invoke();
        }
        catch (e) {
            return null;
        }
    }
    function normalizeWhitelistToken(value) {
        try {
            if (value == null)
                return "";
            if (typeof value === "string")
                return value.trim().toLowerCase();
            if (typeof value === "number")
                return String(value).trim();
            if (value.content != null)
                return String(value.content).trim();
            return String(value).trim();
        }
        catch (_) {
            return "";
        }
    }
    function readVec3Components(vec) {
        return [
            vec.field("x").value || 0,
            vec.field("y").value || 0,
            vec.field("z").value || 0
        ];
    }
    function smoothVec3(state, target, amount = 0.18) {
        state[0] = state[0] + ((target[0] - state[0]) * amount);
        state[1] = state[1] + ((target[1] - state[1]) * amount);
        state[2] = state[2] + ((target[2] - state[2]) * amount);
        return state;
    }
    function normalizeXZ(x, z) {
        const mag = Math.sqrt((x * x) + (z * z));
        if (mag < 0.0001)
            return [0, 1];
        return [x / mag, z / mag];
    }
    function selfRPC(fn) {
        let _selfRPCBypass = false;
        _selfRPCBypass = true;
        try {
            fn();
        }
        finally {
            _selfRPCBypass = false;
        }
    }
    function getPlayerWhitelistTokens(player) {
        const tokens = [];
        try {
            const name = player.method("get_displayName").invoke();
            if (name && !name.isNull())
                tokens.push(normalizeWhitelistToken(name));
        }
        catch (_) { }
        try {
            const userId = player.field("_userID").value;
            if (userId)
                tokens.push(normalizeWhitelistToken(userId));
        }
        catch (_) { }
        try {
            const playerId = player.method("get_playerId").invoke();
            if (playerId && !playerId.isNull())
                tokens.push(normalizeWhitelistToken(playerId));
        }
        catch (_) { }
        return tokens;
    }
    function isPlayerWhitelisted(player) {
        if (!whitelistEnabled)
            return true;
        try {
            let playerName = "";
            try {
                playerName = player.method("get_displayName").invoke().toString();
            }
            catch (e) {
                try {
                    playerName = player.field("_displayName").value.toString();
                }
                catch (e2) { }
            }
            if (!playerName)
                return false;
            return whitelist.includes(playerName);
        }
        catch (e) {
            return false;
        }
    }
    function addToWhitelist(player) {
        const tokens = getPlayerWhitelistTokens(player);
        for (const token of tokens) {
            if (!whitelist.includes(token))
                whitelist.push(token);
        }
    }
    function removeFromWhitelist(player) {
        const tokens = getPlayerWhitelistTokens(player);
        whitelist = whitelist.filter(w => !tokens.includes(w));
    }
    function getWhitelistTarget(gunData) {
        if (!gunData || !gunData.ray || gunData.ray.isNull())
            return null;
        try {
            const hitPoint = gunData.endPosition;
            const allPlayers = __scan(NetPlayer);
            let closestPlayer = null;
            let closestDist = 8.0;
            for (let i = 0; i < allPlayers.length; i++) {
                const p = allPlayers.get(i);
                if (!p || p.isNull() || playerIsLocal(p))
                    continue;
                if (whitelistEnabled && !isPlayerWhitelisted(p))
                    continue;
                const pPos = getTransform(p).method("get_position").invoke();
                const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                if (dist < closestDist) {
                    closestDist = dist;
                    closestPlayer = p;
                }
            }
            return closestPlayer;
        }
        catch (e) {
            return null;
        }
    }
    function renderGun() {
        const StartPosition = rightHandTransform.method("get_position").invoke();
        const Direction = rightHandTransform.method("get_forward").invoke();
        const rayStartPosition = Vector3.method("op_Addition").invoke(StartPosition, Vector3.method("op_Multiply").invoke(Direction, 0.08));
        const layerMask = -1;
        let finalRay = null;
        let EndPosition;
        try {
            const hits = Physics.method("RaycastAll", 5).invoke(rayStartPosition, Direction, 100.0, layerMask, 2);
            if (hits && !hits.isNull() && hits.length > 0) {
                let bestDistance = Number.POSITIVE_INFINITY;
                for (let i = 0; i < hits.length; i++) {
                    const hit = hits.get(i);
                    if (!hit || hit.isNull?.())
                        continue;
                    const hitPoint = hit.method("get_point").invoke();
                    const distance = Vector3.method("Distance").invoke(hitPoint, StartPosition);
                    if (distance < 0.08 || distance >= bestDistance)
                        continue;
                    bestDistance = distance;
                    finalRay = hit;
                }
            }
        }
        catch (_) { }
        if (finalRay) {
            EndPosition = finalRay.method("get_point").invoke();
        }
        else {
            EndPosition = Vector3.method("op_Addition").invoke(StartPosition, Vector3.method("op_Multiply").invoke(Direction, 50));
        }
        // ✅ FIX: strict RGBA tuple type (this removes TS2345 error)
        const pink = [1, 0.2, 0.8, 1];
        const softPink = [1, 0.4, 0.7, 1];
        if (GunPointer == null || GunPointer.isNull?.()) {
            GunPointer = createObject(EndPosition, identityQuaternion, [0.08, 0.08, 0.08], 0, pink);
            try {
                Destroy(getComponent(GunPointer, Collider));
            }
            catch (_) { }
        }
        GunPointer.method("SetActive").invoke(true);
        getTransform(GunPointer).method("set_position").invoke(EndPosition);
        const pMat = getComponent(GunPointer, Renderer).method("get_material").invoke();
        pMat.method("set_shader").invoke(TextShader);
        pMat.method("set_color").invoke(rightTrigger ? pink : softPink);
        if (GunLine == null || GunLine.isNull?.()) {
            const lineObj = createObject(zeroVector, identityQuaternion, oneVector, 0, [0, 0, 0, 0]);
            GunLine = addComponent(lineObj, LineRenderer);
        }
        else {
            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(true);
        }
        const lineMat = GunLine.method("get_material").invoke();
        lineMat.method("set_shader").invoke(TextShader);
        GunLine.method("set_startColor").invoke(pink);
        GunLine.method("set_endColor").invoke(pink);
        GunLine.method("set_startWidth").invoke(0.02);
        GunLine.method("set_endWidth").invoke(0.02);
        GunLine.method("set_positionCount").invoke(2);
        GunLine.method("set_useWorldSpace").invoke(true);
        GunLine.method("SetPosition").invoke(0, StartPosition);
        GunLine.method("SetPosition").invoke(1, EndPosition);
        return { ray: finalRay, gunPointer: GunPointer, endPosition: EndPosition };
    }
    function getHeldItem() {
        try {
            const player = NetPlayer.method("get_localPlayer").invoke();
            if (!player)
                return null;
            const interactor = player.method("GetHandInteractor", 1).invoke(0);
            if (!interactor)
                return null;
            const itemAnchor = interactor.field("_itemAnchor").value;
            if (!itemAnchor)
                return null;
            return itemAnchor.method("get_grabbableObject").invoke();
        }
        catch (e) {
            return null;
        }
    }
    function spawnNetworkPrefab(prefabName, pos, rot) {
        try {
            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
            if (!runner || runner.isNull())
                return null;
            const sources = runner.field("_config").value.field("PrefabTable").value.field("_sources").value;
            const count = sources.method("get_Count").invoke();
            for (let i = __prefabIndex(sources, count, prefabName); i >= 0; i = -1) {
                try {
                    const source = sources.method("get_Item").invoke(i);
                    {
                        const no = source.method("WaitForResult").invoke();
                        if (!no || no.isNull())
                            return null;
                        const makeZeroForType = (type) => {
                            if (type.class.isEnum || type.isPrimitive)
                                return 0;
                            if (!type.class.isValueType)
                                return NULL;
                            const fields = type.class.fields.filter((f) => !f.isStatic);
                            if (fields.length === 0)
                                return 0;
                            return fields.map((f) => makeZeroForType(f.type));
                        };
                        const buildNullableArg = (nullableType, hasValue, value) => {
                            const fields = nullableType.class.fields.filter((f) => !f.isStatic);
                            return fields.map((f) => {
                                const lname = f.name.toLowerCase();
                                if (lname.includes("hasvalue"))
                                    return hasValue ? 1 : 0;
                                if (lname === "value")
                                    return hasValue ? value : makeZeroForType(f.type);
                                return makeZeroForType(f.type);
                            });
                        };
                        const normalizeValue = (type, value) => {
                            if (typeof value === "boolean")
                                return value ? 1 : 0;
                            if (value instanceof Il2Cpp.ValueType) {
                                const fields = type.class.fields.filter((f) => !f.isStatic);
                                if (fields.length === 0)
                                    return 0;
                                return fields.map((f) => normalizeValue(f.type, f.bind(value).value));
                            }
                            if (Array.isArray(value))
                                return value.map((v) => normalizeValue(type, v));
                            return value;
                        };
                        const buildNullableFromValueType = (nullableType, valueType) => {
                            return buildNullableArg(nullableType, true, normalizeValue(valueType.type, valueType));
                        };
                        let spawnMethod = null;
                        for (const m of runner.method("Spawn").overloads()) {
                            if (m.parameterCount !== 6 || m.isGeneric)
                                continue;
                            const p = m.parameters;
                            if (p[0].type.name.includes("Fusion.NetworkObject") &&
                                p[1].type.name.startsWith("System.Nullable") && p[1].type.name.includes("Vector3") &&
                                p[2].type.name.startsWith("System.Nullable") && p[2].type.name.includes("Quaternion") &&
                                p[3].type.name.startsWith("System.Nullable") && p[3].type.name.includes("PlayerRef") &&
                                p[4].type.name.includes("OnBeforeSpawned") &&
                                p[5].type.name.includes("NetworkSpawnFlags")) {
                                spawnMethod = m;
                                break;
                            }
                        }
                        if (!spawnMethod)
                            return null;
                        const posArg = buildNullableFromValueType(spawnMethod.parameters[1].type, pos);
                        const rotArg = buildNullableFromValueType(spawnMethod.parameters[2].type, rot);
                        const authArg = buildNullableArg(spawnMethod.parameters[3].type, false, makeZeroForType(spawnMethod.parameters[3].type));
                        const onBeforeArg = spawnMethod.parameters[4].type.class.isValueType ? makeZeroForType(spawnMethod.parameters[4].type) : NULL;
                        return spawnMethod.bind(runner).invoke(no, posArg, rotArg, authArg, onBeforeArg, 0);
                    }
                }
                catch (_) { }
            }
        }
        catch (e) {
            console.error("spawnNetworkPrefab error: " + e);
        }
        return null;
    }
    function spawnChristmasBox(pos, rot) {
        try {
            const paths = [
                "ChristmasBox",
                "prefab/ChristmasBox",
                "item_prefab/ChristmasBox",
                "ChristmasBoxPrefab"
            ];
            for (let path of paths) {
                try {
                    const result = __spawnItem(Il2Cpp.string(path), pos, rot, NULL);
                    if (result && !result.isNull()) {
                        console.log("Spawned ChristmasBox with path: " + path);
                        return result;
                    }
                }
                catch (e) { }
            }
            const runner = PrefabGen.field("_instance").value.method("get_runner").invoke();
            if (runner && !runner.isNull()) {
                const sources = runner.field("_config").value.field("PrefabTable").value.field("_sources").value;
                const count = sources.method("get_Count").invoke();
                for (let i = 0; i < count; i++) {
                    const source = sources.method("get_Item").invoke(i);
                    const desc = source.method("get_Description").invoke().toString();
                    if (desc === "ChristmasBox" || desc.includes("ChristmasBox")) {
                        const no = source.method("WaitForResult").invoke();
                        if (no && !no.isNull()) {
                            try {
                                const result = runner.method("Spawn", 3).invoke(no, pos, rot);
                                return result;
                            }
                            catch (e) { }
                        }
                    }
                }
            }
            return null;
        }
        catch (e) {
            console.log("spawnChristmasBox error: " + e);
            return null;
        }
    }
    function updateOrbit() {
        if (!orbitEnabled)
            return;
        if (orbiters.length === 0)
            return;
        try {
            const headPos = getTransform(headCollider).method("get_position").invoke();
            const deltaTime = __dt();
            const radius = 3.0;
            const speed = 1.5;
            for (let i = 0; i < orbiters.length; i++) {
                const orb = orbiters[i];
                if (!orb || !orb.obj || orb.obj.isNull()) {
                    console.log("Orbiter " + i + " is null, removing");
                    orbiters.splice(i, 1);
                    i--;
                    continue;
                }
                orb.angle += speed * deltaTime;
                if (orb.angle > Math.PI * 2)
                    orb.angle -= Math.PI * 2;
                const x = headPos.field("x").value + Math.cos(orb.angle) * radius;
                const z = headPos.field("z").value + Math.sin(orb.angle) * radius;
                const y = headPos.field("y").value + 1.0;
                try {
                    const tf = orb.obj.method("get_transform").invoke();
                    tf.method("set_position").invoke([x, y, z]);
                }
                catch (e) {
                    console.log("Failed to update position for orb " + i);
                }
            }
        }
        catch (e) {
            console.log("Update orbit error: " + e);
        }
    }
    function cleanupOrbiters() {
        console.log("Cleaning up " + orbitPrefabs.length + " orbiters");
        for (let i = 0; i < orbitPrefabs.length; i++) {
            const orb = orbitPrefabs[i];
            if (orb && !orb.isNull()) {
                try {
                    const runner = orb.method("get_Runner").invoke();
                    if (runner && !runner.isNull()) {
                        runner.method("Despawn").invoke(orb);
                    }
                    else {
                        Object.method("Destroy", 1).invoke(orb);
                    }
                }
                catch (e) {
                    try {
                        Object.method("Destroy", 1).invoke(orb);
                    }
                    catch (e2) { }
                }
            }
        }
        orbiters = [];
        orbitPrefabs = [];
        console.log("Cleanup complete");
    }
    function getComponent(obj, type) {
        return __gen(obj, "GetComponent", 1, type).invoke();
    }
    function addComponent(obj, type) {
        return obj.method("AddComponent", 1).inflate(type).invoke();
    }
    function getTransform(obj) {
        return obj.method("get_transform").invoke();
    }
    function world2Player(position) {
        position = Vector3.method("op_Subtraction", 2).invoke(position, getTransform(bodyCollider).method("get_position").invoke());
        position = Vector3.method("op_Addition", 2).invoke(position, getTransform(GTPlayer).method("get_position").invoke());
        return position;
    }
    function teleportPlayer(position) {
        const player = NetPlayer.method("get_localPlayer").invoke();
        if (!player)
            return;
        player.method("RPC_Teleport").invoke(world2Player(position));
    }
    function playerIsLocal(player) {
        return player.method("get_IsMine").invoke();
    }
    function kickPlayer(player) {
        const PrefabGenerator = AssemblyCSharp.class("AnimalCompany.NetSessionRPCs");
        const netinst = PrefabGenerator.field("_instance").value;
        if (!netinst)
            return null;
        const kickplr = PrefabGenerator.method("KickPlayer");
        if (!kickplr)
            return null;
        const rpckickplr = netinst.method("RPC_KickPlayer");
        if (!rpckickplr)
            return null;
        const plruserID = player.field("_userID").value;
        if (!plruserID)
            return null;
        const parsedid = Il2Cpp.corlib.class("System.Guid").method("Parse").invoke(plruserID);
        rpckickplr.invoke(parsedid);
        kickplr.invoke(plruserID);
    }
    function kickAllPlayers() {
        try {
            let kickCount = 0;
            const rigs = __scan(NetPlayer);
            for (let i = 0; i < rigs.length; i++) {
                const rig = rigs.get(i);
                if (playerIsLocal(rig))
                    continue;
                kickPlayer(rig);
                kickCount++;
            }
            console.log(`[+] Kicked ${kickCount} players`);
            sendNotification(`Kicked ${kickCount} players`, false);
        }
        catch (e) {
            console.log(`[-] Error in kickAllPlayers: ${e}`);
        }
    }
    function UnlockAll() {
        const appClass = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.App");
        const appStateClass = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.AppState");
        const netSessionStateClass = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.UserState");
        const netSessionStateClass2 = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.UserInventoryState");
        const stateObject = appClass.method("get_state").invoke();
        const netSessionObject = appStateClass.method("get_user").bind(stateObject).invoke();
        const invObject = netSessionStateClass.method("get_inventory").bind(netSessionObject).invoke();
        const moderateRoomObject = netSessionStateClass.method("get_isDeveloper").bind(netSessionObject).invoke();
        const devallitemsObject = netSessionStateClass2.method("get_devOwnAllAvatarItemsOverride").bind(invObject).invoke();
        moderateRoomObject.method("set_value").invoke(true);
        devallitemsObject.method("set_value").invoke(true);
    }
    function spawnItemAtPos(bareID, pos, rot) {
        try {
            const prefab = PrefabGen.method("GetItemPrefab", 1).invoke(Il2Cpp.string(bareID));
            if (prefab && !prefab.isNull()) {
                const result = __spawnItem(prefab, pos, rot, NULL);
                if (result && !result.isNull())
                    return result;
            }
            const result2 = __spawnItem(Il2Cpp.string(bareID), pos, rot, NULL);
            if (result2 && !result2.isNull())
                return result2;
            return __spawnItem(Il2Cpp.string("item_prefab/" + bareID), pos, rot, NULL);
        }
        catch (e) {
            return null;
        }
    }
    // ─── Movement helpers ─────────────────────────────────────────────────────
    function updateFly() {
        try {
            const rb = playerRigidBody;
            rb.method("set_useGravity").invoke(false);
            rb.method("set_linearVelocity").invoke(zeroVector);
            const up = Vector3.field("upVector").value;
            const down = Vector3.method("op_Negation").invoke(up);
            const speed = 3.0;
            if (leftGrab && rightGrab) {
            }
            else if (leftGrab) {
                rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply").invoke(up, speed));
            }
            else if (rightGrab) {
                rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply").invoke(down, speed));
            }
        }
        catch (e) {
            console.log("Fly error: " + e);
        }
    }
    function disableFly() {
        try {
            playerRigidBody.method("set_useGravity").invoke(true);
        }
        catch (e) { }
    }
    function updatePlatforms() {
        try {
            if (leftGrab) {
                if (leftPlatform == null) {
                    leftPlatform = GameObject.method("CreatePrimitive").invoke(3);
                    const col = getComponent(leftPlatform, Collider);
                    const rend = getComponent(leftPlatform, Renderer);
                    const mat = rend.method("get_material").invoke();
                    mat.method("set_shader").invoke(UberShader);
                    mat.method("set_color").invoke([0.2, 0.6, 1.0, 1.0]);
                    const rb = addComponent(leftPlatform, Rigidbody);
                    rb.method("set_isKinematic").invoke(true);
                }
                const lPos = leftHandTransform.method("get_position").invoke();
                const downOffset = Vector3.method("op_Multiply").invoke(Vector3.field("upVector").value, -0.15);
                const platPos = Vector3.method("op_Addition").invoke(lPos, downOffset);
                getTransform(leftPlatform).method("set_position").invoke(platPos);
                getTransform(leftPlatform).method("set_localScale").invoke([0.4, 0.05, 0.4]);
                leftPlatform.method("SetActive").invoke(true);
            }
            else {
                if (leftPlatform != null) {
                    leftPlatform.method("SetActive").invoke(false);
                }
            }
            if (rightGrab) {
                if (rightPlatform == null) {
                    rightPlatform = GameObject.method("CreatePrimitive").invoke(3);
                    const rend = getComponent(rightPlatform, Renderer);
                    const mat = rend.method("get_material").invoke();
                    mat.method("set_shader").invoke(UberShader);
                    mat.method("set_color").invoke([1.0, 0.4, 0.2, 1.0]);
                    const rb = addComponent(rightPlatform, Rigidbody);
                    rb.method("set_isKinematic").invoke(true);
                }
                const rPos = rightHandTransform.method("get_position").invoke();
                const downOffset = Vector3.method("op_Multiply").invoke(Vector3.field("upVector").value, -0.15);
                const platPos = Vector3.method("op_Addition").invoke(rPos, downOffset);
                getTransform(rightPlatform).method("set_position").invoke(platPos);
                getTransform(rightPlatform).method("set_localScale").invoke([0.4, 0.05, 0.4]);
                rightPlatform.method("SetActive").invoke(true);
            }
            else {
                if (rightPlatform != null) {
                    rightPlatform.method("SetActive").invoke(false);
                }
            }
        }
        catch (e) {
            console.log("Platform error: " + e);
        }
    }
    function destroyPlatforms() {
        try {
            if (leftPlatform != null) {
                Destroy(leftPlatform);
                leftPlatform = null;
            }
            if (rightPlatform != null) {
                Destroy(rightPlatform);
                rightPlatform = null;
            }
        }
        catch (e) { }
    }
    // ─── Menu rendering ───────────────────────────────────────────────────────
    function renderMenuText(canvasObject, text = "", color = [1, 1, 1, 1], pos = zeroVector, size = oneVector) {
        const title = addComponent(createObject(zeroVector, identityQuaternion, oneVector, 3, [0, 0, 0, 0], getTransform(canvasObject)), Text);
        title.method("set_text").invoke(Il2Cpp.string(text));
        title.method("set_font").invoke(arial);
        title.method("set_fontSize").invoke(1);
        title.method("set_color").invoke(color);
        title.method("set_fontStyle").invoke(2);
        title.method("set_alignment").invoke(4);
        title.method("set_resizeTextForBestFit").invoke(true);
        title.method("set_resizeTextMinSize").invoke(0);
        const rectTransform = getComponent(title, RectTransform);
        rectTransform.method("set_sizeDelta").invoke(size);
        rectTransform.method("set_position").invoke(pos);
        rectTransform.method("set_rotation").invoke(Quaternion.method("Euler").invoke(180.0, 90.0, 90.0));
    }
    function createObject(pos = zeroVector, rot = identityQuaternion, scale = oneVector, primitiveType = 3, colorArr = [1, 1, 1, 1], parent = null) {
        const obj = GameObject.method("CreatePrimitive").invoke(primitiveType);
        const renderer = getComponent(obj, Renderer);
        if (colorArr[3] == 0) {
            renderer.method("set_enabled").invoke(false);
        }
        else {
            const material = renderer.method("get_material").invoke();
            material.method("set_shader").invoke(UberShader);
            material.method("set_color").invoke(colorArr);
        }
        const transform = getTransform(obj);
        if (parent != null)
            transform.method("SetParent", 2).invoke(parent, false);
        transform.method("set_position").invoke(pos);
        transform.method("set_rotation").invoke(rot);
        transform.method("set_localScale").invoke(scale);
        return obj;
    }
    function sendNotification(NotificationText = "", requiresReload = true, clearTime = 5) {
        const isOld = (currentNotification == NotificationText);
        notifactionResetTime = time + clearTime;
        currentNotification = NotificationText;
        if (requiresReload && !isOld)
            reloadMenu();
    }
    let righthand = false;
    function renderMenu() {
        menu = createObject(zeroVector, identityQuaternion, [0.1, 0.3, 0.3825], 3, [0, 0, 0, 0]);
        Destroy(getComponent(menu, BoxCollider));
        const menuBackground = createObject([0.1, 0, 0], identityQuaternion, [0.1, 1, 1], 3, bgColor, getTransform(menu));
        Destroy(getComponent(menuBackground, BoxCollider));
        const canvasObject = createObject(zeroVector, identityQuaternion, oneVector, 3, [0, 0, 0, 0], getTransform(menu));
        const canvas = addComponent(canvasObject, Canvas);
        Destroy(getComponent(canvasObject, BoxCollider));
        const canvasScaler = addComponent(canvasObject, CanvasScaler);
        addComponent(canvasObject, GraphicRaycaster);
        canvas.method("set_renderMode").invoke(2);
        canvasScaler.method("set_dynamicPixelsPerUnit").invoke(1000.0);
        renderMenuText(canvasObject, menuName + ` <color=grey>[</color><color=white>${currentPage + 1}</color><color=grey>]</color>`, textColor, [0.11, 0, 0.175], [1, 0.1]);
        if (time > notifactionResetTime)
            currentNotification = "";
        renderMenuText(canvasObject, currentNotification, textColor, [0.11, 0, 0.275], [1, 0.1]);
        const disconnectButton = createObject([0.1, 0.0, 0.225], identityQuaternion, [0.09, 0.9, 0.08], 3, buttonColor, getTransform(menu));
        disconnectButton.method("set_name").invoke(Il2Cpp.string("@Disconnect"));
        addComponent(disconnectButton, GorillaReportButton);
        getComponent(disconnectButton, BoxCollider).method("set_isTrigger").invoke(true);
        renderMenuText(canvasObject, "Disconnect", textColor, [0.11, 0, 0.225], [1, 0.1]);
        const returnButton = createObject([0.1, -0.175, -0.225], identityQuaternion, [0.09, 0.09, 0.09], 3, buttonColor, getTransform(menu));
        returnButton.method("set_name").invoke(Il2Cpp.string("@GlobalReturn"));
        addComponent(returnButton, GorillaReportButton);
        getComponent(returnButton, BoxCollider).method("set_isTrigger").invoke(true);
        renderMenuText(canvasObject, "<", textColor, [0.11, -0.175, -0.225], [1, 0.1]);
        {
            const pageButton = createObject([0.1, 0.2, 0], identityQuaternion, [0.09, 0.2, 0.9], 3, buttonColor, getTransform(menu));
            pageButton.method("set_name").invoke(Il2Cpp.string("@PreviousPage"));
            addComponent(pageButton, GorillaReportButton);
            getComponent(pageButton, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, "<", textColor, [0.11, 0.2, 0], [1, 0.1]);
        }
        {
            const pageButton = createObject([0.1, -0.2, 0], identityQuaternion, [0.09, 0.2, 0.9], 3, buttonColor, getTransform(menu));
            pageButton.method("set_name").invoke(Il2Cpp.string("@NextPage"));
            addComponent(pageButton, GorillaReportButton);
            getComponent(pageButton, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, ">", textColor, [0.11, -0.2, 0], [1, 0.1]);
        }
        let i = 0;
        const targetMods = buttons[currentCategory].slice(currentPage * 8).slice(0, 8);
        targetMods.forEach((buttonData, index) => {
            const button = createObject([0.105, 0, 0.13 - (i * 0.04)], identityQuaternion, [0.09, 0.9, 0.08], 3, buttonColor, getTransform(menu));
            button.method("set_name").invoke(Il2Cpp.string("@" + buttonData.buttonText));
            addComponent(button, GorillaReportButton);
            getComponent(button, BoxCollider).method("set_isTrigger").invoke(true);
            renderMenuText(canvasObject, buttonData.buttonText, textColor, [0.11, 0, 0.13 - (i * 0.04)], [1, 0.1]);
            updateButtonColor(button, buttonData);
            i++;
        });
        getTransform(menu).method("set_localScale").invoke(Vector3.method("op_Multiply").invoke(Vector3.method("op_Multiply").invoke(getTransform(menu).method("get_localScale").invoke(), GTPlayer.field("<playerScale>k__BackingField").value), menuscale));
        recenterMenu();
    }
    function renderReference() {
        if (righthand) {
            reference = createObject(zeroVector, identityQuaternion, [0.01, 0.01, 0.01], 0, bgColor, leftHandTransform);
            referenceCollider = getComponent(reference, Collider);
            getTransform(reference).method("set_localPosition").invoke([0.01, -0.117, 0.05]);
            reference.method("set_layer").invoke(2);
            addComponent(reference, Rigidbody).method("set_isKinematic").invoke(true);
        }
        else {
            reference = createObject(zeroVector, identityQuaternion, [0.01, 0.01, 0.01], 0, bgColor, rightHandTransform);
            referenceCollider = getComponent(reference, Collider);
            getTransform(reference).method("set_localPosition").invoke([0.01, -0.117, 0.05]);
            reference.method("set_layer").invoke(2);
            addComponent(reference, Rigidbody).method("set_isKinematic").invoke(true);
        }
    }
    function recenterMenu() {
        const menuTransform = getTransform(menu);
        let targetPos, targetRot;
        if (righthand) {
            targetPos = rightHandTransform.method("get_position").invoke();
            targetRot = Quaternion.method("op_Multiply").invoke(rightHandTransform.method("get_rotation").invoke(), Quaternion.method("Euler").invoke(0, 0, 180));
        }
        else {
            targetPos = leftHandTransform.method("get_position").invoke();
            targetRot = leftHandTransform.method("get_rotation").invoke();
        }
        if (LerpMenu) {
            const menuPos = menuTransform.method("get_position").invoke();
            const distance = Vector3.method("Distance").invoke(menuPos, zeroVector);
            if (distance < 1) {
                menuTransform.method("set_position").invoke(targetPos);
                menuTransform.method("set_rotation").invoke(targetRot);
            }
            else {
                menuTransform.method("set_position").invoke(Vector3.method("Lerp").invoke(menuPos, targetPos, deltaTime * 15));
                menuTransform.method("set_rotation").invoke(Quaternion.method("Slerp").invoke(menuTransform.method("get_rotation").invoke(), targetRot, deltaTime * 15));
            }
        }
        else {
            menuTransform.method("set_position").invoke(targetPos);
            menuTransform.method("set_rotation").invoke(targetRot);
        }
    }
    function reloadMenu() {
        if (menu != null) {
            Object.method("Destroy", 1).invoke(menu);
            menu = null;
        }
    }
    function updateButtonColor(button, buttonData) {
        const RendererClass = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Renderer");
        const renderer = getComponent(button, RendererClass);
        if (!renderer)
            return;
        const material = renderer.method("get_material").invoke();
        material.method("set_color").invoke(buttonData.enabled ? buttonPressedColor : buttonColor);
    }
    function playButtonSound() {
        const sound = buttonSound;
        const NetworkRunner = SFXManager.method("get__currentRunner").invoke();
        SFXManager.method("RPC_PlaySFX").invoke(NetworkRunner, sound, 1, leftHandTransform.method("get_position").invoke(), 1.0);
    }
    class ButtonInfo {
        constructor(config) {
            this.buttonText = config.buttonText;
            this.method = config.method;
            this.enableMethod = config.enableMethod;
            this.disableMethod = config.disableMethod;
            this.isTogglable = config.isTogglable ?? true;
            this.toolTip = config.toolTip ?? null;
            this.enabled = config.enabled ?? false;
        }
    }
    let trapDelay = 0;   // it used to drop 4 machines every frame
    let currentCategory = 0;
    let currentPage = 0;
    // Category indices:
    // 0 = Main
    // 1 = Hidden (internal)
    // 2 = Settings
    // 3 = Spawn Mods
    // 4 = Local Player
    // 5 = Weapon Mods
    // 6 = Movement
    // 7 = Unskidded
    const buttons = [
        // ── [0] Main ──────────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Settings",
                method: () => { currentCategory = 2; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Settings category."
            }),
            new ButtonInfo({
                buttonText: "Spawn Mods",
                method: () => { currentCategory = 3; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Spawn Mods category."
            }),
            new ButtonInfo({
                buttonText: "Local Player",
                method: () => { currentCategory = 4; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Local Player category."
            }),
            new ButtonInfo({
                buttonText: "Weapon Mods",
                method: () => { currentCategory = 5; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Weapon Mods category."
            }),
            new ButtonInfo({
                buttonText: "Movement",
                method: () => { currentCategory = 6; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Movement category."
            }),
            new ButtonInfo({
                buttonText: "Prefabs",
                method: () => { currentCategory = 7; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Prefabs category."
            }),
            new ButtonInfo({
                buttonText: "Beta Mods (NW)",
                method: () => { currentCategory = 8; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Beta Mods category."
            }),
            new ButtonInfo({
                buttonText: "Teleport Mods",
                method: () => { currentCategory = 9; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Teleport Mods category."
            }),
            new ButtonInfo({
                buttonText: "Gun Mods",
                method: () => { currentCategory = 10; currentPage = 0; },
                isTogglable: false,
                toolTip: "Opens the Gun Mods category."
            }),
        ],
        // ── [1] Hidden (internal nav) ─────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Disconnect",
                method: () => {
                    const networkrunner = SFXManager.method("get__currentRunner").invoke();
                    const NManagerInst = NManager.method("get_instance").invoke();
                    NManagerInst.method("OnPlayerLeft").invoke(networkrunner, networkrunner.method("get_LocalPlayer").invoke());
                },
                isTogglable: false,
                toolTip: "Disconnects you from the room."
            }),
            new ButtonInfo({
                buttonText: "PreviousPage",
                method: () => {
                    const lastPage = Math.ceil(buttons[currentCategory].length / 8) - 1;
                    currentPage--;
                    if (currentPage < 0)
                        currentPage = lastPage;
                },
                isTogglable: false
            }),
            new ButtonInfo({
                buttonText: "NextPage",
                method: () => {
                    const lastPage = Math.ceil(buttons[currentCategory].length / 8) - 1;
                    currentPage++;
                    currentPage %= lastPage + 1;
                },
                isTogglable: false
            }),
            new ButtonInfo({
                buttonText: "GlobalReturn",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to the main category."
            }),
        ],
        // ── [2] Settings ──────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Change Item ID",
                method: () => {
                    if (rightGrab) {
                        itemIndex--;
                    }
                    else {
                        itemIndex++;
                    }
                    itemIndex = ((itemIndex % itemIDs.length) + itemIDs.length) % itemIDs.length;
                    sendNotification("<color=grey>[</color><color=#8000ff>MENU</color><color=grey>]</color> Item: " + itemIDs[itemIndex], false);
                },
                isTogglable: false,
                toolTip: "Cycles the item ID. Hold right grip to go backwards."
            }),
            new ButtonInfo({
                buttonText: "Stash Dupe",
                enableMethod: () => { stashDupeEnabled = true; },
                disableMethod: () => { stashDupeEnabled = false; },
                isTogglable: true,
                toolTip: "Duplicates items ejected from the stash trash chute."
            }),
            new ButtonInfo({
                buttonText: "Backpack Dupe",
                enableMethod: () => { backpackDupeEnabled = true; },
                disableMethod: () => { backpackDupeEnabled = false; },
                isTogglable: true,
                toolTip: "Prevents items from being removed from backpacks."
            }),
            new ButtonInfo({
                buttonText: "Stash Allow Moves",
                enableMethod: () => { stashAllowMoves = true; },
                disableMethod: () => { stashAllowMoves = false; },
                isTogglable: true,
                toolTip: "Allows all stash machine move operations."
            }),
            new ButtonInfo({
                buttonText: "Stash QOL Fix",
                enableMethod: () => { stashQOLFix = true; },
                disableMethod: () => { stashQOLFix = false; },
                isTogglable: true,
                toolTip: "Auto-fills the stash keypad 4x on press."
            }),
            new ButtonInfo({
                buttonText: "Arena No Despawn",
                enableMethod: () => { arenaItemKillerDisabled = true; },
                disableMethod: () => { arenaItemKillerDisabled = false; },
                isTogglable: true,
                toolTip: "Prevents arena items from despawning."
            }),
        ],
        // ── [3] Spawn Mods ────────────────────────────────────────────────────
        [
            // ── ITEM SPAWNING ─────────────────────────────────────────────────
            new ButtonInfo({
                buttonText: "Spawn Items",
                method: () => {
                    const handTransform = rightHandTransform;
                    if (rightSecondary && rightGrab) {
                        try {
                            const result = spawnItemAtPos(itemIDs[itemIndex], handTransform.method("get_position").invoke(), handTransform.method("get_rotation").invoke());
                            if (!result || result.handle.isNull()) {
                                sendNotification("Spawn returned null: " + itemIDs[itemIndex], false);
                            }
                            else {
                                sendNotification("Spawned: " + itemIDs[itemIndex], false);
                            }
                        }
                        catch (e) {
                            sendNotification("Spawn failed: " + e, false);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Spawns the selected item at your right hand (hold right grip + B)."
            }),
            new ButtonInfo({
                buttonText: "Goop Fish Gun",
                enableMethod: () => { goopFishGunEnabled = true; },
                disableMethod: () => { goopFishGunEnabled = false; },
                method: () => {
                    if (!goopFishGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time < goopFishDelay)
                        return;
                    goopFishDelay = time + 0.01;
                    try {
                        const hitPoint = gunData.endPosition;
                        const result = spawnItemAtPos("item_goopfish", hitPoint, identityQuaternion);
                        if (result && !result.isNull()) {
                            const rb = __gen(result, "GetComponent", 1, Rigidbody).invoke();
                            if (rb && !rb.isNull()) {
                                const forward = rightHandTransform.method("get_forward").invoke();
                                const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 15.0);
                                rb.method("set_linearVelocity").invoke(velocity);
                            }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, pull trigger to spawn a goop fish at the laser dot."
            }),
            new ButtonInfo({
                buttonText: "Spawn Gun",
                enableMethod: () => { spawnGunEnabled = true; mobGunEnabled = false; prefabGunEnabled = false; },
                disableMethod: () => { spawnGunEnabled = false; },
                method: () => {
                    if (!spawnGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time < lastGunTime)
                        return;
                    lastGunTime = time + 0.15;
                    try {
                        const hitPoint = gunData.endPosition;
                        const result = spawnItemAtPos(itemIDs[itemIndex], hitPoint, identityQuaternion);
                        if (!result || result.handle.isNull()) {
                            sendNotification("Spawn failed: " + itemIDs[itemIndex], false);
                        }
                        else {
                            sendNotification("Spawned: " + itemIDs[itemIndex], false);
                        }
                    }
                    catch (e) {
                        sendNotification("Spawn gun error: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim laser, pull trigger to spawn selected item at laser dot."
            }),
            new ButtonInfo({
                buttonText: "Change Item ID +",
                method: () => {
                    itemIndex++;
                    itemIndex = ((itemIndex % itemIDs.length) + itemIDs.length) % itemIDs.length;
                    sendNotification("<color=grey>[</color><color=#8000ff>ITEM</color><color=grey>]</color> " + itemIDs[itemIndex], false);
                },
                isTogglable: false,
                toolTip: "Go forward through the item list."
            }),
            new ButtonInfo({
                buttonText: "Change Item ID -",
                method: () => {
                    itemIndex--;
                    itemIndex = ((itemIndex % itemIDs.length) + itemIDs.length) % itemIDs.length;
                    sendNotification("<color=grey>[</color><color=#8000ff>ITEM</color><color=grey>]</color> " + itemIDs[itemIndex], false);
                },
                isTogglable: false,
                toolTip: "Go backward through the item list."
            }),
            // ── MOB SPAWNING ──────────────────────────────────────────────────
            new ButtonInfo({
                buttonText: "Spawn Mob at Hand",
                enableMethod: () => { spawnMobEnabled = true; },
                disableMethod: () => { spawnMobEnabled = false; },
                method: () => {
                    if (!spawnMobEnabled)
                        return;
                    if (rightSecondary && rightGrab && time > mobSpawnDelay) {
                        mobSpawnDelay = time + 0.3;
                        try {
                            const mob = mobIDs[mobIndex];
                            const pos = rightHandTransform.method("get_position").invoke();
                            const rot = rightHandTransform.method("get_rotation").invoke();
                            __spawnMob(mob.name, pos, rot);
                            sendNotification("Spawning mob: " + mob.name + " (id=" + mob.id + ")", false);
                        }
                        catch (e) {
                            sendNotification("Mob spawn failed: " + e, false);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + B to spawn the selected mob at your right hand."
            }),
            new ButtonInfo({
                buttonText: "Mob +",
                method: () => {
                    mobIndex++;
                    mobIndex = ((mobIndex % mobIDs.length) + mobIDs.length) % mobIDs.length;
                    sendNotification("Mob: " + mobIDs[mobIndex].name + " (id=" + mobIDs[mobIndex].id + ")", false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Next mob in the list."
            }),
            new ButtonInfo({
                buttonText: "Mob -",
                method: () => {
                    mobIndex--;
                    mobIndex = ((mobIndex % mobIDs.length) + mobIDs.length) % mobIDs.length;
                    sendNotification("Mob: " + mobIDs[mobIndex].name + " (id=" + mobIDs[mobIndex].id + ")", false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Previous mob in the list."
            }),
            new ButtonInfo({
                buttonText: "Spawn Mob Gun",
                enableMethod: () => { spawnMobGunEnabled = true; spawnMobEnabled = false; },
                disableMethod: () => { spawnMobGunEnabled = false; },
                method: () => {
                    if (!spawnMobGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time > mobSpawnDelay)
                        return;
                    mobSpawnDelay = time + 0.3;
                    try {
                        const hitPoint = gunData.endPosition;
                        const mob = mobIDs[mobIndex];
                        __spawnMob(mob.name, hitPoint, identityQuaternion);
                        sendNotification("Spawning mob: " + mob.name + " at laser dot", false);
                    }
                    catch (e) {
                        sendNotification("Mob gun failed: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, pull trigger to spawn selected mob at laser dot."
            }),
            new ButtonInfo({
                buttonText: "Change Mob ID +",
                method: () => {
                    mobIndex++;
                    mobIndex = ((mobIndex % mobIDs.length) + mobIDs.length) % mobIDs.length;
                    sendNotification("<color=grey>[</color><color=#ff4444>MOB</color><color=grey>]</color> " + mobIDs[mobIndex], false);
                },
                isTogglable: false,
                toolTip: "Go forward through the mob list."
            }),
            new ButtonInfo({
                buttonText: "Change Mob ID -",
                method: () => {
                    mobIndex--;
                    mobIndex = ((mobIndex % mobIDs.length) + mobIDs.length) % mobIDs.length;
                    sendNotification("<color=grey>[</color><color=#ff4444>MOB</color><color=grey>]</color> " + mobIDs[mobIndex], false);
                },
                isTogglable: false,
                toolTip: "Go backward through the mob list."
            }),
            new ButtonInfo({
                buttonText: "Rocket Fist",
                enableMethod: () => { rocketFistEnabled = true; boomspearFistEnabled = false; eggFistEnabled = false; dogFistEnabled = false; },
                disableMethod: () => { rocketFistEnabled = false; },
                method: () => {
                    if (!rocketFistEnabled)
                        return;
                    const rightFist = rightGrab && !rightTrigger;
                    if (!rightFist)
                        return;
                    if (time < lastFistTime)
                        return;
                    lastFistTime = time + 0.1;
                    const forward = rightHandTransform.method("get_forward").invoke();
                    const spawnPos = Vector3.method("op_Addition").invoke(rightHandTransform.method("get_position").invoke(), Vector3.method("op_Multiply", 2).invoke(forward, 0.85));
                    const rocket = spawnNetworkPrefab("RPGRocket", spawnPos, rightHandTransform.method("get_rotation").invoke());
                    if (rocket && !rocket.isNull()) {
                        const rb = __gen(rocket, "GetComponent", 1, Rigidbody).invoke();
                        if (rb && !rb.isNull()) {
                            rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(forward, 35.0));
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Make a fist with right hand to launch a rocket."
            }),
            new ButtonInfo({
                buttonText: "Boomspear Fist",
                enableMethod: () => { boomspearFistEnabled = true; rocketFistEnabled = false; eggFistEnabled = false; dogFistEnabled = false; },
                disableMethod: () => { boomspearFistEnabled = false; },
                method: () => {
                    if (!boomspearFistEnabled)
                        return;
                    const leftFist = leftGrab && !leftTrigger;
                    if (!leftFist)
                        return;
                    if (time < lastFistTime)
                        return;
                    lastFistTime = time + 0.1;
                    const forward = leftHandTransform.method("get_forward").invoke();
                    const spawnPos = Vector3.method("op_Addition").invoke(leftHandTransform.method("get_position").invoke(), Vector3.method("op_Multiply", 2).invoke(forward, 0.85));
                    const boomspear = spawnNetworkPrefab("RPGRocketSpear", spawnPos, leftHandTransform.method("get_rotation").invoke());
                    if (boomspear && !boomspear.isNull()) {
                        const rb = __gen(boomspear, "GetComponent", 1, Rigidbody).invoke();
                        if (rb && !rb.isNull()) {
                            rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(forward, 35.0));
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Make a fist with left hand to launch a boomspear."
            }),
            new ButtonInfo({
                buttonText: "Egg Fist",
                enableMethod: () => { eggFistEnabled = true; rocketFistEnabled = false; boomspearFistEnabled = false; dogFistEnabled = false; },
                disableMethod: () => { eggFistEnabled = false; },
                method: () => {
                    if (!eggFistEnabled)
                        return;
                    const bothFists = rightGrab && !rightTrigger && leftGrab && !leftTrigger;
                    if (!bothFists)
                        return;
                    if (time < lastFistTime)
                        return;
                    lastFistTime = time + 0.1;
                    const forward = rightHandTransform.method("get_forward").invoke();
                    const spawnPos = Vector3.method("op_Addition").invoke(rightHandTransform.method("get_position").invoke(), Vector3.method("op_Multiply", 2).invoke(forward, 0.85));
                    const egg = spawnNetworkPrefab("RPGRocketEgg", spawnPos, rightHandTransform.method("get_rotation").invoke());
                    if (egg && !egg.isNull()) {
                        const rb = __gen(egg, "GetComponent", 1, Rigidbody).invoke();
                        if (rb && !rb.isNull()) {
                            rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(forward, 40.0));
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Make a fist with BOTH hands to launch an explosive egg."
            }),
            new ButtonInfo({
                buttonText: "Robot Dog RPG Fist",
                enableMethod: () => { dogFistEnabled = true; rocketFistEnabled = false; boomspearFistEnabled = false; eggFistEnabled = false; },
                disableMethod: () => { dogFistEnabled = false; },
                method: () => {
                    if (!dogFistEnabled)
                        return;
                    const rightFist = rightGrab && !rightTrigger;
                    if (!rightFist)
                        return;
                    if (time < lastFistTime)
                        return;
                    lastFistTime = time + 0.1;
                    const forward = rightHandTransform.method("get_forward").invoke();
                    const spawnPos = Vector3.method("op_Addition").invoke(rightHandTransform.method("get_position").invoke(), Vector3.method("op_Multiply", 2).invoke(forward, 0.85));
                    const dog = spawnNetworkPrefab("RobotDogRPG", spawnPos, rightHandTransform.method("get_rotation").invoke());
                    if (dog && !dog.isNull()) {
                        const rb = __gen(dog, "GetComponent", 1, Rigidbody).invoke();
                        if (rb && !rb.isNull()) {
                            rb.method("set_linearVelocity").invoke(Vector3.method("op_Multiply", 2).invoke(forward, 30.0));
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip (no trigger) to shoot robot dogs."
            }),
        ],
        // ── [4] Local Player ──────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Put Item Anywhere",
                enableMethod: () => { allowPutGBO = true; },
                disableMethod: () => { allowPutGBO = false; },
                isTogglable: true,
                toolTip: "Allows attaching items to back/hip anywhere."
            }),
            new ButtonInfo({
                buttonText: "Log My Position",
                method: () => {
                    try {
                        const pos = getTransform(GTPlayer).method("get_position").invoke();
                        const x = pos.field("x").value.toFixed(2);
                        const y = pos.field("y").value.toFixed(2);
                        const z = pos.field("z").value.toFixed(2);
                        const posText = `X: ${x}, Y: ${y}, Z: ${z}`;
                        sendNotification(`Position: ${posText}`, false, 5);
                        console.log(`[POSITION] ${posText}`);
                    }
                    catch (e) {
                        sendNotification("Failed to get position", false);
                    }
                },
                isTogglable: false,
                toolTip: "Logs your current position as a notification and to console."
            }),
            new ButtonInfo({
                buttonText: "Teleport All to Me",
                method: () => {
                    try {
                        const myPos = getTransform(GTPlayer).method("get_position").invoke();
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke(myPos);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to you!", false);
                    }
                    catch (e) {
                        sendNotification("Teleport All failed: " + e, false);
                    }
                },
                isTogglable: false,
                toolTip: "Teleports every other player directly to your location."
            }),
            new ButtonInfo({
                buttonText: "Dev Mode",
                enableMethod: () => {
                    try {
                        const App = AssemblyCSharp.class("AnimalCompany.App");
                        const userState = App.method("get_state").invoke().method("get_user").invoke();
                        const prim = userState.method("get_isDeveloper").invoke();
                        prim.field("_value").value = true;
                    }
                    catch (e) { }
                    try {
                        const PlayerWatch = AssemblyCSharp.class("AnimalCompany.PlayerWatch");
                        const allWatches = PlayerWatch.field("_allWatches").value;
                        const enumerator = allWatches.method("GetEnumerator").invoke();
                        while (enumerator.method("MoveNext").invoke()) {
                            const watch = enumerator.method("get_Current").invoke();
                            if (watch.method("get_IsMine").invoke()) {
                                const dv = watch.field("_devMenuView").value;
                                if (dv && !dv.isNull()) {
                                    dv.method("get_gameObject").invoke().method("SetActive").invoke(true);
                                }
                                break;
                            }
                        }
                    }
                    catch (e) { }
                },
                disableMethod: () => {
                    try {
                        const App = AssemblyCSharp.class("AnimalCompany.App");
                        const userState = App.method("get_state").invoke().method("get_user").invoke();
                        userState.method("get_isDeveloper").invoke().field("_value").value = false;
                    }
                    catch (e) { }
                    try {
                        const PlayerWatch = AssemblyCSharp.class("AnimalCompany.PlayerWatch");
                        const allWatches = PlayerWatch.field("_allWatches").value;
                        const enumerator = allWatches.method("GetEnumerator").invoke();
                        while (enumerator.method("MoveNext").invoke()) {
                            const watch = enumerator.method("get_Current").invoke();
                            if (watch.method("get_IsMine").invoke()) {
                                const dv = watch.field("_devMenuView").value;
                                if (dv && !dv.isNull()) {
                                    dv.method("get_gameObject").invoke().method("SetActive").invoke(false);
                                }
                                break;
                            }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Enables developer mode and shows the dev watch menu."
            }),
        ],
        // ── [5] Weapon Mods ───────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Inf Ammo Jetpack",
                enableMethod: () => { infAmmoJetpack = true; },
                disableMethod: () => { infAmmoJetpack = false; },
                isTogglable: true,
                toolTip: "Infinite jetpack uses."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo Flare Gun",
                enableMethod: () => { infAmmoFlare = true; },
                disableMethod: () => { infAmmoFlare = false; },
                isTogglable: true,
                toolTip: "Infinite flare gun ammo."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo Zipline",
                enableMethod: () => { infAmmoZipline = true; },
                disableMethod: () => { infAmmoZipline = false; },
                isTogglable: true,
                toolTip: "Infinite zipline gun ammo."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo Revolver",
                enableMethod: () => { infAmmoRevolver = true; },
                disableMethod: () => { infAmmoRevolver = false; },
                isTogglable: true,
                toolTip: "Infinite revolver ammo + always cocked."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo Arena Gun",
                enableMethod: () => { infAmmoArena = true; },
                disableMethod: () => { infAmmoArena = false; },
                isTogglable: true,
                toolTip: "Infinite arena pistol/shotgun ammo."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo Shotgun",
                enableMethod: () => { infAmmoShotgun = true; },
                disableMethod: () => { infAmmoShotgun = false; },
                isTogglable: true,
                toolTip: "Infinite shotgun ammo."
            }),
            new ButtonInfo({
                buttonText: "Inf Ammo RPG",
                enableMethod: () => { infAmmoRPG = true; },
                disableMethod: () => { infAmmoRPG = false; },
                isTogglable: true,
                toolTip: "Infinite RPG ammo."
            }),
            new ButtonInfo({
                buttonText: "No Weapon Cooldown",
                enableMethod: () => {
                    // Hook Shotgun cooldown
                    try {
                        const shotgunCanShoot = AssemblyCSharp.class("AnimalCompany.Shotgun").method("get_canShoot");
                        shotgunCanShoot.implementation = function () {
                            return true;
                        };
                    }
                    catch (e) { }
                    // Hook Arena guns cooldown
                    try {
                        const arenaCanShoot = AssemblyCSharp.class("AnimalCompany.AutoReloadGun").method("get_canShoot");
                        arenaCanShoot.implementation = function () {
                            return true;
                        };
                    }
                    catch (e) { }
                    // Hook Revolver cooldown
                    try {
                        const revolverCanShoot = AssemblyCSharp.class("AnimalCompany.Revolver").method("get_canShoot");
                        revolverCanShoot.implementation = function () {
                            return true;
                        };
                    }
                    catch (e) { }
                    sendNotification("No Weapon Cooldown ON", false);
                },
                disableMethod: () => {
                    try {
                        const shotgunCanShoot = AssemblyCSharp.class("AnimalCompany.Shotgun").method("get_canShoot");
                        shotgunCanShoot.implementation = null;
                    }
                    catch (e) { }
                    try {
                        const arenaCanShoot = AssemblyCSharp.class("AnimalCompany.AutoReloadGun").method("get_canShoot");
                        arenaCanShoot.implementation = null;
                    }
                    catch (e) { }
                    try {
                        const revolverCanShoot = AssemblyCSharp.class("AnimalCompany.Revolver").method("get_canShoot");
                        revolverCanShoot.implementation = null;
                    }
                    catch (e) { }
                    sendNotification("No Weapon Cooldown OFF", false);
                },
                isTogglable: true,
                toolTip: "Removes firing delay on shotguns, arena guns, and revolvers."
            }),
        ],
        // ── [6] Movement ──────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "noclip (click B)",
                enableMethod: () => {
                    noclipEnabled = true;
                    try {
                        const rb = playerRigidBody;
                        rb.method("set_detectCollisions").invoke(false);
                        rb.method("set_useGravity").invoke(false);
                        sendNotification("Noclip ON - Press B to toggle", false);
                    }
                    catch (e) { }
                },
                disableMethod: () => {
                    noclipEnabled = false;
                    try {
                        const rb = playerRigidBody;
                        rb.method("set_detectCollisions").invoke(true);
                        rb.method("set_useGravity").invoke(true);
                        sendNotification("Noclip OFF", false);
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "When ON, press the B button on your controller to pass through walls."
            }),
            new ButtonInfo({
                buttonText: "Fly",
                method: () => {
                    const rightFist = rightGrab && rightTrigger;
                    const leftFist = leftGrab && leftTrigger;
                    if (!rightFist && !leftFist) {
                        smoothVec3(fistFlyVelocity, [0, 0, 0], 0.2);
                        return;
                    }
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (!player || player.handle.isNull())
                            return;
                        let desiredX = 0;
                        let desiredY = 0;
                        let desiredZ = 0;
                        if (rightFist) {
                            const rightForward = readVec3Components(rightHandTransform.method("get_forward").invoke());
                            desiredX += rightForward[0];
                            desiredY += rightForward[1];
                            desiredZ += rightForward[2];
                        }
                        if (leftFist) {
                            const leftForward = readVec3Components(leftHandTransform.method("get_forward").invoke());
                            desiredX += leftForward[0];
                            desiredY += leftForward[1];
                            desiredZ += leftForward[2];
                        }
                        const desiredMag = Math.sqrt((desiredX * desiredX) + (desiredY * desiredY) + (desiredZ * desiredZ));
                        if (desiredMag < 0.01)
                            return;
                        const speed = 0.32 * p.flySpeed / 25;
                        const desired = [
                            (desiredX / desiredMag) * speed,
                            (desiredY / desiredMag) * speed,
                            (desiredZ / desiredMag) * speed
                        ];
                        const smoothed = smoothVec3(fistFlyVelocity, desired, 0.16);
                        selfRPC(() => player.method("RPC_AddForce").invoke(smoothed));
                    }
                    catch (e) {
                        console.error("Fly:", e);
                    }
                },
                isTogglable: true,
                toolTip: "Make a fist (grip + trigger) to fly smoothly where that hand points."
            }),
            new ButtonInfo({
                buttonText: "change fly speed",
                method: () => {
                    flySpeedIndex = (flySpeedIndex + 1) % flySpeeds.length;
                    const speedNames = ["Slow", "Medium", "Fast", "Fastest"];
                    sendNotification("Fly Speed: " + speedNames[flySpeedIndex], false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Switch between 10, 25, 60, and 150 speed."
            }),
            new ButtonInfo({
                buttonText: "Long Arms",
                enableMethod: () => {
                    longArmsLevel = 1;
                    getTransform(GTPlayer).method("set_localScale").invoke([1.25, 1.25, 1.25]);
                    sendNotification("Long Arms ON", false);
                },
                disableMethod: () => {
                    longArmsLevel = 0;
                    getTransform(GTPlayer).method("set_localScale").invoke([1, 1, 1]);
                    sendNotification("Long Arms OFF", false);
                },
                isTogglable: true,
                toolTip: "Gives you longer arms."
            }),
            new ButtonInfo({
                buttonText: "platforms",
                enableMethod: () => {
                    platformsEnabled = true;
                    leftPlatform = null;
                    rightPlatform = null;
                    sendNotification("Platforms ON - Hold grip to spawn platforms", false);
                },
                disableMethod: () => {
                    platformsEnabled = false;
                    if (leftPlatform) {
                        Destroy(leftPlatform);
                        leftPlatform = null;
                    }
                    if (rightPlatform) {
                        Destroy(rightPlatform);
                        rightPlatform = null;
                    }
                    sendNotification("Platforms OFF", false);
                },
                method: () => {
                    if (!platformsEnabled)
                        return;
                    if (rightGrab) {
                        if (rightPlatform == null) {
                            rightPlatform = GameObject.method("CreatePrimitive").invoke(3);
                            const rend = getComponent(rightPlatform, Renderer);
                            const mat = rend.method("get_material").invoke();
                            mat.method("set_shader").invoke(UberShader);
                            mat.method("set_color").invoke([0.8, 0.2, 0.2, 0.9]);
                            const rb = addComponent(rightPlatform, Rigidbody);
                            rb.method("set_isKinematic").invoke(true);
                            const col = getComponent(rightPlatform, Collider);
                            col.method("set_isTrigger").invoke(false);
                        }
                        const handPos = rightHandTransform.method("get_position").invoke();
                        const downOffset = Vector3.method("op_Multiply").invoke(Vector3.field("upVector").value, -0.1);
                        const platPos = Vector3.method("op_Addition").invoke(handPos, downOffset);
                        getTransform(rightPlatform).method("set_position").invoke(platPos);
                        getTransform(rightPlatform).method("set_localScale").invoke([0.4, 0.05, 0.4]);
                        rightPlatform.method("SetActive").invoke(true);
                    }
                    else {
                        if (rightPlatform != null) {
                            rightPlatform.method("SetActive").invoke(false);
                        }
                    }
                    if (leftGrab) {
                        if (leftPlatform == null) {
                            leftPlatform = GameObject.method("CreatePrimitive").invoke(3);
                            const rend = getComponent(leftPlatform, Renderer);
                            const mat = rend.method("get_material").invoke();
                            mat.method("set_shader").invoke(UberShader);
                            mat.method("set_color").invoke([0.8, 0.2, 0.2, 0.9]);
                            const rb = addComponent(leftPlatform, Rigidbody);
                            rb.method("set_isKinematic").invoke(true);
                            const col = getComponent(leftPlatform, Collider);
                            col.method("set_isTrigger").invoke(false);
                        }
                        const handPos = leftHandTransform.method("get_position").invoke();
                        const downOffset = Vector3.method("op_Multiply").invoke(Vector3.field("upVector").value, -0.1);
                        const platPos = Vector3.method("op_Addition").invoke(handPos, downOffset);
                        getTransform(leftPlatform).method("set_position").invoke(platPos);
                        getTransform(leftPlatform).method("set_localScale").invoke([0.4, 0.05, 0.4]);
                        leftPlatform.method("SetActive").invoke(true);
                    }
                    else {
                        if (leftPlatform != null) {
                            leftPlatform.method("SetActive").invoke(false);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold Grip to spawn a platform under your hand. Rotate your hand to tilt the platform."
            }),
        ],
        // ── [7] Prefabs :3 ──────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Spawn Selected Prefab at Hand",
                method: () => {
                    const pos = rightHandTransform.method("get_position").invoke();
                    const rot = rightHandTransform.method("get_rotation").invoke();
                    const result = spawnNetworkPrefab(prefabList[prefabIndex], pos, rot);
                    if (result && !result.isNull()) {
                        sendNotification("Spawned: " + prefabList[prefabIndex], false);
                    }
                    else {
                        sendNotification("Failed to spawn! Join a lobby first.", false);
                    }
                },
                isTogglable: false,
                toolTip: "Spawns the selected prefab at your right hand."
            }),
            new ButtonInfo({
                buttonText: "Spawn InflatedBalloon",
                enableMethod: () => { spawnBalloonEnabled = true; },
                disableMethod: () => { spawnBalloonEnabled = false; },
                method: () => {
                    if (!spawnBalloonEnabled)
                        return;
                    if (rightSecondary && rightGrab && time > spawnDelay) {
                        spawnDelay = time + 0.08;
                        try {
                            const pos = rightHandTransform.method("get_position").invoke();
                            const rot = rightHandTransform.method("get_rotation").invoke();
                            const result = spawnNetworkPrefab("InflatedBalloon", pos, rot);
                            if (result && !result.isNull()) {
                                sendNotification("Spawned InflatedBalloon", false);
                            }
                        }
                        catch (e) { }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + B to rapidly spawn InflatedBalloon prefabs."
            }),
            new ButtonInfo({
                buttonText: "Spawn InflatedHeartBalloon",
                enableMethod: () => { spawnHeartBalloonEnabled = true; },
                disableMethod: () => { spawnHeartBalloonEnabled = false; },
                method: () => {
                    if (!spawnHeartBalloonEnabled)
                        return;
                    if (rightSecondary && rightGrab && time > spawnDelay) {
                        spawnDelay = time + 0.08;
                        try {
                            const pos = rightHandTransform.method("get_position").invoke();
                            const rot = rightHandTransform.method("get_rotation").invoke();
                            const result = spawnNetworkPrefab("InflatedHeartBalloon", pos, rot);
                            if (result && !result.isNull()) {
                                sendNotification("Spawned InflatedHeartBalloon", false);
                            }
                        }
                        catch (e) { }
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip + B to rapidly spawn InflatedHeartBalloon prefabs."
            }),
            new ButtonInfo({
                buttonText: "Trap Player",
                enableMethod: () => { trapGunEnabled = true; },
                disableMethod: () => { trapGunEnabled = false; },
                method: () => {
                    if (!trapGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || time < trapDelay) return;
                    trapDelay = time + 1;
                    try {
                        const hitPoint = gunData.endPosition;
                        const x = hitPoint.field("x").value;
                        const y = hitPoint.field("y").value;
                        const z = hitPoint.field("z").value;
                        const angles = [0, 90, 180, 270];
                        const offsets = [
                            { x: 1.2, z: 0 },
                            { x: -1.2, z: 0 },
                            { x: 0, z: 1.2 },
                            { x: 0, z: -1.2 }
                        ];
                        for (let i = 0; i < 4; i++) {
                            const spawnX = x + offsets[i].x;
                            const spawnZ = z + offsets[i].z;
                            const spawnY = y;
                            const machine = spawnNetworkPrefab("ItemSellingMachineController", [spawnX, spawnY, spawnZ], identityQuaternion);
                            if (machine && !machine.isNull()) {
                                const tf = getTransform(machine);
                                const rotation = Quaternion.method("Euler").invoke(0, angles[i], 0);
                                tf.method("set_rotation").invoke(rotation);
                                requestStateAuthoritySafe(machine);
                            }
                        }
                        sendNotification("Player trapped with 4 selling machines!", false);
                    }
                    catch (e) {
                        sendNotification("Trap error: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, trigger to drop 4 selling machines around the spot."
            }),
            new ButtonInfo({
                buttonText: "Prefab Gun",
                enableMethod: () => { prefabGunEnabled = true; spawnGunEnabled = false; },
                disableMethod: () => { prefabGunEnabled = false; },
                method: () => {
                    if (!prefabGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const prefabName = prefabList[prefabIndex];
                        const result = spawnNetworkPrefab(prefabName, hitPoint, identityQuaternion);
                        if (!result || result.isNull()) {
                            sendNotification("Prefab spawn failed: " + prefabName, false);
                        }
                        else {
                            sendNotification("Spawned prefab: " + prefabName, false);
                        }
                    }
                    catch (e) {
                        sendNotification("Prefab gun error: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, pull trigger to spawn selected prefab at laser dot."
            }),
            new ButtonInfo({
                buttonText: "Prefab +",
                method: () => {
                    prefabIndex++;
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Selected: " + prefabList[prefabIndex], false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Next prefab."
            }),
            new ButtonInfo({
                buttonText: "Prefab -",
                method: () => {
                    prefabIndex--;
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Selected: " + prefabList[prefabIndex], false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Previous prefab."
            }),
            new ButtonInfo({
                buttonText: "Dyson Sphere Christmas Boxes",
                enableMethod: () => {
                    if (dysonSphereEnabled)
                        return;
                    dysonSphereEnabled = true;
                    dysonSphereRingAngles = [0, 0];
                    dysonSphereRingTilt = 0;
                    dysonSphereTiltDirection = 1;
                    for (let ring = 0; ring < 2; ring++) {
                        const ringObjects = [];
                        const ringRadius = ring === 0 ? 3.5 : 5.0;
                        const ringCount = ring === 0 ? 12 : 18;
                        for (let i = 0; i < ringCount; i++) {
                            const box = spawnNetworkPrefab("ChristmasBox", [0, 0, 0], identityQuaternion);
                            if (box && !box.isNull()) {
                                ringObjects.push(box);
                            }
                        }
                        dysonSphereRings[ring] = ringObjects;
                    }
                    sendNotification("Dyson Sphere Christmas Boxes Spawned!", false);
                },
                disableMethod: () => {
                    dysonSphereEnabled = false;
                    for (let ring = 0; ring < dysonSphereRings.length; ring++) {
                        for (let i = 0; i < dysonSphereRings[ring].length; i++) {
                            const obj = dysonSphereRings[ring][i];
                            if (obj && !obj.isNull()) {
                                try {
                                    const runner = obj.method("get_Runner").invoke();
                                    if (runner && !runner.isNull()) {
                                        runner.method("Despawn").invoke(obj);
                                    }
                                }
                                catch (e) { }
                            }
                        }
                    }
                    dysonSphereRings = [[], []];
                    sendNotification("Dyson Sphere Removed", false);
                },
                method: () => {
                    if (!dysonSphereEnabled)
                        return;
                    const center = getTransform(headCollider).method("get_position").invoke();
                    const speed = 2.5;
                    const tiltSpeed = 0.8;
                    dysonSphereRingAngles[0] += speed * deltaTime;
                    dysonSphereRingAngles[1] += (speed * 0.8) * deltaTime;
                    dysonSphereRingTilt += tiltSpeed * deltaTime * dysonSphereTiltDirection;
                    if (dysonSphereRingTilt >= Math.PI) {
                        dysonSphereRingTilt = Math.PI;
                        dysonSphereTiltDirection = -1;
                    }
                    else if (dysonSphereRingTilt <= 0) {
                        dysonSphereRingTilt = 0;
                        dysonSphereTiltDirection = 1;
                    }
                    const tilt = Math.sin(dysonSphereRingTilt);
                    for (let ring = 0; ring < dysonSphereRings.length; ring++) {
                        const ringObjects = dysonSphereRings[ring];
                        const ringRadius = ring === 0 ? 3.5 : 5.0;
                        const ringCount = ringObjects.length;
                        const ringAngle = dysonSphereRingAngles[ring];
                        for (let i = 0; i < ringCount; i++) {
                            const obj = ringObjects[i];
                            if (!obj || obj.isNull())
                                continue;
                            const angleOffset = (Math.PI * 2 / ringCount) * i;
                            const angle = ringAngle + angleOffset;
                            let x, y, z;
                            if (ring === 0) {
                                x = center.field("x").value + Math.cos(angle) * ringRadius;
                                z = center.field("z").value + Math.sin(angle) * ringRadius;
                                y = center.field("y").value + Math.sin(angle * 2) * 0.5 + (tilt * 1.5);
                            }
                            else {
                                const verticalMix = Math.sin(angle * 2) * 0.6;
                                x = center.field("x").value + Math.cos(angle) * ringRadius * (1 - Math.abs(tilt) * 0.5);
                                z = center.field("z").value + Math.sin(angle) * ringRadius * (1 - Math.abs(tilt) * 0.5);
                                y = center.field("y").value + Math.sin(angle) * ringRadius * Math.abs(tilt) * 0.8 + verticalMix;
                            }
                            try {
                                const tf = obj.method("get_transform").invoke();
                                tf.method("set_position").invoke([x, y, z]);
                                const lookPos = Vector3.method("op_Subtraction", 2).invoke(center, [x, y, z]);
                                const rot = Quaternion.method("LookRotation", 1).invoke(lookPos);
                                tf.method("set_rotation").invoke(rot);
                            }
                            catch (e) { }
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Creates two rings of Christmas boxes that oscillate between vertical and horizontal orbits (faster speed)."
            }),
            new ButtonInfo({
                buttonText: "Spiral Christmas Boxes",
                enableMethod: () => {
                    if (spiralChristmasEnabled)
                        return;
                    spiralChristmasEnabled = true;
                    spiralChristmasAngle = 0;
                    spiralChristmasHeight = 0;
                    for (let i = 0; i < 30; i++) {
                        const box = spawnNetworkPrefab("ChristmasBox", [0, 0, 0], identityQuaternion);
                        if (box && !box.isNull()) {
                            spiralChristmasObjects.push(box);
                        }
                    }
                    sendNotification("Spiral Christmas Boxes Spawned!", false);
                },
                disableMethod: () => {
                    spiralChristmasEnabled = false;
                    for (let i = 0; i < spiralChristmasObjects.length; i++) {
                        const obj = spiralChristmasObjects[i];
                        if (obj && !obj.isNull()) {
                            try {
                                const runner = obj.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(obj);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    spiralChristmasObjects = [];
                    sendNotification("Spiral Christmas Boxes Removed", false);
                },
                method: () => {
                    if (!spiralChristmasEnabled)
                        return;
                    const center = getTransform(headCollider).method("get_position").invoke();
                    const radius = 3.5;
                    const speed = 1.8;
                    const riseSpeed = 0.7;
                    spiralChristmasAngle += speed * deltaTime;
                    spiralChristmasHeight += riseSpeed * deltaTime;
                    if (spiralChristmasHeight > 7.0)
                        spiralChristmasHeight = 0;
                    for (let i = 0; i < spiralChristmasObjects.length; i++) {
                        const obj = spiralChristmasObjects[i];
                        if (!obj || obj.isNull())
                            continue;
                        const angleOffset = (Math.PI * 2 / spiralChristmasObjects.length) * i;
                        const angle = spiralChristmasAngle + angleOffset;
                        const x = center.field("x").value + Math.cos(angle) * radius;
                        const z = center.field("z").value + Math.sin(angle) * radius;
                        const y = center.field("y").value + (spiralChristmasHeight + (i * 0.1)) % 7.0;
                        try {
                            const tf = obj.method("get_transform").invoke();
                            tf.method("set_position").invoke([x, y, z]);
                            const spinRot = Quaternion.method("Euler").invoke(0, spiralChristmasAngle * 200, 0);
                            tf.method("set_rotation").invoke(spinRot);
                        }
                        catch (e) { }
                    }
                },
                isTogglable: true,
                toolTip: "Creates 30 Christmas boxes that spiral upward while spinning."
            }),
            new ButtonInfo({
                buttonText: "Spiral Selling Machines",
                enableMethod: () => {
                    if (spiralEnabled)
                        return;
                    spiralEnabled = true;
                    spiralAngle = 0;
                    spiralHeight = 0;
                    for (let i = 0; i < 30; i++) {
                        const machine = spawnNetworkPrefab("ItemSellingMachineController", [0, 0, 0], identityQuaternion);
                        if (machine && !machine.isNull()) {
                            spiralObjects.push(machine);
                        }
                    }
                    sendNotification("Spiral Selling Machines Spawned!", false);
                },
                disableMethod: () => {
                    spiralEnabled = false;
                    for (let i = 0; i < spiralObjects.length; i++) {
                        const obj = spiralObjects[i];
                        if (obj && !obj.isNull()) {
                            try {
                                const runner = obj.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(obj);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    spiralObjects = [];
                    sendNotification("Spiral Selling Machines Removed", false);
                },
                method: () => {
                    if (!spiralEnabled)
                        return;
                    const center = getTransform(headCollider).method("get_position").invoke();
                    const radius = 4.0;
                    const speed = 1.5;
                    const riseSpeed = 0.8;
                    spiralAngle += speed * deltaTime;
                    spiralHeight += riseSpeed * deltaTime;
                    if (spiralHeight > 8.0)
                        spiralHeight = 0;
                    for (let i = 0; i < spiralObjects.length; i++) {
                        const obj = spiralObjects[i];
                        if (!obj || obj.isNull())
                            continue;
                        const angleOffset = (Math.PI * 2 / spiralObjects.length) * i;
                        const angle = spiralAngle + angleOffset;
                        const x = center.field("x").value + Math.cos(angle) * radius;
                        const z = center.field("z").value + Math.sin(angle) * radius;
                        const y = center.field("y").value + (spiralHeight + (i * 0.08)) % 8.0;
                        try {
                            const tf = obj.method("get_transform").invoke();
                            tf.method("set_position").invoke([x, y, z]);
                            const spinRot = Quaternion.method("Euler").invoke(0, spiralAngle * 180, 0);
                            tf.method("set_rotation").invoke(spinRot);
                        }
                        catch (e) { }
                    }
                },
                isTogglable: true,
                toolTip: "Creates 30 selling machines that spiral upward while spinning."
            }),
            new ButtonInfo({
                buttonText: "Christmas Box Orbit",
                enableMethod: () => {
                    if (orbitEnabled) {
                        sendNotification("Turn OFF current orbit first!", false);
                        return;
                    }
                    orbitEnabled = true;
                    for (let i = 0; i < 8; i++) {
                        const angle = (Math.PI * 2 / 8) * i;
                        const headPos = getTransform(headCollider).method("get_position").invoke();
                        const x = headPos.field("x").value + Math.cos(angle) * 3.0;
                        const z = headPos.field("z").value + Math.sin(angle) * 3.0;
                        const y = headPos.field("y").value + 1.0;
                        const box = spawnNetworkPrefab("ChristmasBox", [x, y, z], identityQuaternion);
                        if (box && !box.isNull()) {
                            orbitPrefabs.push(box);
                            orbiters.push({ obj: box, angle: angle });
                        }
                    }
                    sendNotification(orbitPrefabs.length + " Christmas boxes orbiting!", false);
                },
                disableMethod: () => {
                    orbitEnabled = false;
                    cleanupOrbiters();
                    sendNotification("Christmas boxes removed!", false);
                },
                method: () => { updateOrbit(); },
                isTogglable: true,
                toolTip: "Spawns REAL ChristmasBox prefabs that orbit around your head."
            }),
            new ButtonInfo({
                buttonText: "Christmas Box Chain",
                enableMethod: () => {
                    if (chainEnabled)
                        return;
                    chainEnabled = true;
                    for (let i = 0; i < CHAIN_LENGTH; i++) {
                        const box = spawnNetworkPrefab("ChristmasBox", [0, 0, 0], identityQuaternion);
                        if (box && !box.isNull()) {
                            chainObjects.push(box);
                        }
                    }
                    sendNotification("Christmas Box Chain Spawned!", false);
                },
                disableMethod: () => {
                    chainEnabled = false;
                    for (let i = 0; i < chainObjects.length; i++) {
                        const obj = chainObjects[i];
                        if (obj && !obj.isNull()) {
                            try {
                                const runner = obj.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(obj);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    chainObjects = [];
                    sendNotification("Christmas Box Chain Removed", false);
                },
                method: () => {
                    if (!chainEnabled)
                        return;
                    const handPos = rightHandTransform.method("get_position").invoke();
                    const handForward = rightHandTransform.method("get_forward").invoke();
                    const handRight = rightHandTransform.method("get_right").invoke();
                    const handUp = rightHandTransform.method("get_up").invoke();
                    for (let i = 0; i < chainObjects.length; i++) {
                        const obj = chainObjects[i];
                        if (!obj || obj.isNull())
                            continue;
                        const forwardOffset = (i + 1) * CHAIN_SPACING;
                        const offsetForward = Vector3.method("op_Multiply", 2).invoke(handForward, forwardOffset);
                        const sideSway = Math.sin(i * 0.8) * 0.12;
                        const upSway = Math.cos(i * 0.5) * 0.08;
                        const offsetRight = Vector3.method("op_Multiply", 2).invoke(handRight, sideSway);
                        const offsetUp = Vector3.method("op_Multiply", 2).invoke(handUp, upSway);
                        const finalPos = Vector3.method("op_Addition").invoke(handPos, Vector3.method("op_Addition").invoke(offsetForward, Vector3.method("op_Addition").invoke(offsetRight, offsetUp)));
                        try {
                            const tf = obj.method("get_transform").invoke();
                            tf.method("set_position").invoke(finalPos);
                            const lookRot = Quaternion.method("LookRotation", 1).invoke(handForward);
                            tf.method("set_rotation").invoke(lookRot);
                        }
                        catch (e) { }
                    }
                },
                isTogglable: true,
                toolTip: "Creates a chain of Christmas boxes extending outward from your hand, each one further away."
            }),
            new ButtonInfo({
                buttonText: "ChristmasBox Dome self",
                method: () => {
                    const center = AssemblyCSharp.class("AnimalCompany.PlayerController").method("get_instance").invoke().method("get_head").invoke();
                    function spawnorbitobject() {
                        orbiters = [];
                        const rings = [
                            { count: 1, elevation: Math.PI / 2, radius: 0.0 }, // 
                            { count: 8, elevation: Math.PI * 5 / 12, radius: 1.5 }, // 
                            { count: 14, elevation: Math.PI / 3, radius: 2.8 }, // 
                            { count: 18, elevation: Math.PI / 4, radius: 3.5 }, // 
                            { count: 22, elevation: Math.PI / 6, radius: 4.0 }, // 
                            { count: 26, elevation: Math.PI / 12, radius: 4.3 }, // 
                            { count: 26, elevation: 0, radius: 4.5 }, // 
                            { count: 22, elevation: -Math.PI / 12, radius: 4.3 }, // 
                            { count: 18, elevation: -Math.PI / 6, radius: 4.0 }, // 
                            { count: 15, elevation: -Math.PI / 3, radius: 2.8 }, // 
                        ];
                        for (const ring of rings) {
                            for (let i = 0; i < ring.count; i++) {
                                const angle = (Math.PI * 2 / Math.max(ring.count, 1)) * i;
                                const x = Math.cos(angle) * ring.radius;
                                const y = Math.sin(ring.elevation) * 4.5;
                                const z = Math.sin(angle) * ring.radius;
                                const offset = Vector3.alloc();
                                offset.method(".ctor").overload("System.Single", "System.Single", "System.Single").invoke(x, y, z);
                                let centerPos2 = center.method("get_position").invoke();
                                let spawnPos = Vector3.method("op_Addition").invoke(centerPos2, [
                                    offset.field("x").value,
                                    offset.field("y").value,
                                    offset.field("z").value,
                                ]);
                                let no = spawnNetworkPrefab("ChristmasBox", spawnPos, Quaternion.method("get_identity").invoke());
                                if (!no)
                                    continue;
                                orbitprefabs.push(no);
                                let go = no.method("get_gameObject").invoke();
                                if (!go)
                                    continue;
                                let tf = go.method("get_transform").invoke();
                                orbiters.push({ transform: tf, angle, radius: ring.radius, elevation: ring.elevation });
                            }
                        }
                    }
                    if (orbitprefabs.length < 170)
                        spawnorbitobject();
                    let delta = __dt();
                    let centerPos = center.method("get_position").invoke();
                    for (let orb of orbiters) {
                        if (orb.radius > 0.01)
                            orb.angle += 1.5 * delta;
                        const x = Math.cos(orb.angle) * orb.radius;
                        const y = Math.sin(orb.elevation) * 4.5;
                        const z = Math.sin(orb.angle) * orb.radius;
                        const offset = Vector3.alloc();
                        offset.method(".ctor").overload("System.Single", "System.Single", "System.Single").invoke(x, y, z);
                        let newPos = Vector3.method("op_Addition").invoke(centerPos, [
                            offset.field("x").value,
                            offset.field("y").value,
                            offset.field("z").value,
                        ]);
                        orb.transform.method("set_position").invoke(newPos);
                    }
                },
                disableMethod: () => {
                    for (let i = 0; i < orbitprefabs.length; i++) {
                        const prefab = orbitprefabs[i];
                        if (!prefab)
                            return;
                        const runner = prefab.method("get_Runner").invoke();
                        if (runner && !runner.isNull())
                            runner.method("Despawn").invoke(prefab);
                    }
                    orbitprefabs = [];
                    orbiters = [];
                },
                isTogglable: true,
                toolTip: "Creates 170 XmasBoxes in a full sphere around you."
            }),
            new ButtonInfo({
                buttonText: "Selling Machine Orbit",
                enableMethod: () => {
                    if (orbitEnabled) {
                        sendNotification("Turn OFF current orbit first!", false);
                        return;
                    }
                    orbitEnabled = true;
                    for (let i = 0; i < 8; i++) {
                        const angle = (Math.PI * 2 / 8) * i;
                        const headPos = getTransform(headCollider).method("get_position").invoke();
                        const x = headPos.field("x").value + Math.cos(angle) * 20.0;
                        const z = headPos.field("z").value + Math.sin(angle) * 20.0;
                        const y = headPos.field("y").value + 0.5;
                        const machine = spawnNetworkPrefab("ItemSellingMachineController", [x, y, z], identityQuaternion);
                        if (machine && !machine.isNull()) {
                            orbitPrefabs.push(machine);
                            orbiters.push({ obj: machine, angle: angle });
                        }
                    }
                    sendNotification(orbitPrefabs.length + " Selling machines orbiting!", false);
                },
                disableMethod: () => {
                    orbitEnabled = false;
                    cleanupOrbiters();
                    sendNotification("Selling machines removed!", false);
                },
                method: () => { updateOrbit(); },
                isTogglable: true,
                toolTip: "Spawns ItemSellingMachineController prefabs that orbit around your head."
            }),
            new ButtonInfo({
                buttonText: "Floating Selling Machine",
                enableMethod: () => {
                    if (floatingMachineEnabled)
                        return;
                    floatingMachineEnabled = true;
                    const spawnPos = rightHandTransform.method("get_position").invoke();
                    const spawnPosAbove = Vector3.method("op_Addition").invoke(spawnPos, [0, 2, 0]);
                    floatingMachine = spawnNetworkPrefab("ItemSellingMachineController", spawnPosAbove, identityQuaternion);
                    if (floatingMachine && !floatingMachine.isNull()) {
                        sendNotification("Floating Selling Machine Spawned!", false);
                        floatingMachineState = "up";
                        floatingMachineRotation = 0;
                    }
                    else {
                        sendNotification("Failed to spawn! Join a lobby first.", false);
                        floatingMachineEnabled = false;
                    }
                },
                disableMethod: () => {
                    floatingMachineEnabled = false;
                    if (floatingMachine && !floatingMachine.isNull()) {
                        try {
                            const runner = floatingMachine.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(floatingMachine);
                            }
                        }
                        catch (e) { }
                        floatingMachine = null;
                    }
                    sendNotification("Floating Selling Machine Removed", false);
                },
                method: () => {
                    if (!floatingMachineEnabled || !floatingMachine || floatingMachine.isNull())
                        return;
                    try {
                        const tf = floatingMachine.method("get_transform").invoke();
                        const currentPos = tf.method("get_position").invoke();
                        const up = Vector3.field("upVector").value;
                        const speed = 1.5;
                        const pauseDuration = 0.8;
                        const maxHeight = 3.5;
                        const minHeight = 0.5;
                        const currentY = currentPos.field("y").value;
                        const startY = currentPos.field("y").value - (floatingMachineState === "up" ? 0 : 0);
                        if (floatingMachineState === "up") {
                            let newY = currentY + (speed * deltaTime);
                            if (newY >= maxHeight) {
                                newY = maxHeight;
                                floatingMachineState = "pauseUp";
                                floatingMachinePauseTimer = time + pauseDuration;
                            }
                            tf.method("set_position").invoke([currentPos.field("x").value, newY, currentPos.field("z").value]);
                        }
                        else if (floatingMachineState === "pauseUp") {
                            if (time >= floatingMachinePauseTimer) {
                                floatingMachineState = "down";
                            }
                        }
                        else if (floatingMachineState === "down") {
                            let newY = currentY - (speed * deltaTime);
                            if (newY <= minHeight) {
                                newY = minHeight;
                                floatingMachineState = "pauseDown";
                                floatingMachinePauseTimer = time + pauseDuration;
                            }
                            tf.method("set_position").invoke([currentPos.field("x").value, newY, currentPos.field("z").value]);
                        }
                        else if (floatingMachineState === "pauseDown") {
                            if (time >= floatingMachinePauseTimer) {
                                floatingMachineState = "up";
                            }
                        }
                        floatingMachineRotation += 30 * deltaTime;
                        if (floatingMachineRotation > 360)
                            floatingMachineRotation -= 360;
                        const rotation = Quaternion.method("Euler").invoke(floatingMachineRotation, 0, 0);
                        tf.method("set_rotation").invoke(rotation);
                    }
                    catch (e) {
                        console.log("Floating machine error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Spawns a selling machine that floats up and down slowly while rotating."
            }),
            new ButtonInfo({
                buttonText: "Floating Christmas Box",
                enableMethod: () => {
                    if (floatingChristmasEnabled)
                        return;
                    floatingChristmasEnabled = true;
                    const spawnPos = rightHandTransform.method("get_position").invoke();
                    const spawnPosAbove = Vector3.method("op_Addition").invoke(spawnPos, [0, 2, 0]);
                    floatingChristmas = spawnNetworkPrefab("ChristmasBox", spawnPosAbove, identityQuaternion);
                    if (floatingChristmas && !floatingChristmas.isNull()) {
                        sendNotification("Floating Christmas Box Spawned!", false);
                        floatingChristmasState = "up";
                        floatingChristmasRotation = 0;
                    }
                    else {
                        sendNotification("Failed to spawn! Join a lobby first.", false);
                        floatingChristmasEnabled = false;
                    }
                },
                disableMethod: () => {
                    floatingChristmasEnabled = false;
                    if (floatingChristmas && !floatingChristmas.isNull()) {
                        try {
                            const runner = floatingChristmas.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(floatingChristmas);
                            }
                        }
                        catch (e) { }
                        floatingChristmas = null;
                    }
                    sendNotification("Floating Christmas Box Removed", false);
                },
                method: () => {
                    if (!floatingChristmasEnabled || !floatingChristmas || floatingChristmas.isNull())
                        return;
                    try {
                        const tf = floatingChristmas.method("get_transform").invoke();
                        const currentPos = tf.method("get_position").invoke();
                        const speed = 1.5;
                        const pauseDuration = 0.8;
                        const maxHeight = 3.5;
                        const minHeight = 0.5;
                        const currentY = currentPos.field("y").value;
                        if (floatingChristmasState === "up") {
                            let newY = currentY + (speed * deltaTime);
                            if (newY >= maxHeight) {
                                newY = maxHeight;
                                floatingChristmasState = "pauseUp";
                                floatingChristmasPauseTimer = time + pauseDuration;
                            }
                            tf.method("set_position").invoke([currentPos.field("x").value, newY, currentPos.field("z").value]);
                        }
                        else if (floatingChristmasState === "pauseUp") {
                            if (time >= floatingChristmasPauseTimer) {
                                floatingChristmasState = "down";
                            }
                        }
                        else if (floatingChristmasState === "down") {
                            let newY = currentY - (speed * deltaTime);
                            if (newY <= minHeight) {
                                newY = minHeight;
                                floatingChristmasState = "pauseDown";
                                floatingChristmasPauseTimer = time + pauseDuration;
                            }
                            tf.method("set_position").invoke([currentPos.field("x").value, newY, currentPos.field("z").value]);
                        }
                        else if (floatingChristmasState === "pauseDown") {
                            if (time >= floatingChristmasPauseTimer) {
                                floatingChristmasState = "up";
                            }
                        }
                        floatingChristmasRotation += 45 * deltaTime;
                        if (floatingChristmasRotation > 360)
                            floatingChristmasRotation -= 360;
                        const rotation = Quaternion.method("Euler").invoke(0, floatingChristmasRotation, 0);
                        tf.method("set_rotation").invoke(rotation);
                    }
                    catch (e) {
                        console.log("Floating Christmas error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Spawns a Christmas Box that floats up and down slowly while rotating."
            }),
            new ButtonInfo({
                buttonText: "Custom Prefab Orbit: " + prefabList[prefabIndex].substring(0, 18),
                enableMethod: () => {
                    if (orbitEnabled) {
                        sendNotification("Turn OFF current orbit first!", false);
                        return;
                    }
                    orbitEnabled = true;
                    const prefabName = prefabList[prefabIndex];
                    for (let i = 0; i < 8; i++) {
                        const angle = (Math.PI * 2 / 8) * i;
                        const headPos = getTransform(headCollider).method("get_position").invoke();
                        const x = headPos.field("x").value + Math.cos(angle) * 3.0;
                        const z = headPos.field("z").value + Math.sin(angle) * 3.0;
                        const y = headPos.field("y").value + 1.0;
                        const obj = spawnNetworkPrefab(prefabName, [x, y, z], identityQuaternion);
                        if (obj && !obj.isNull()) {
                            orbitPrefabs.push(obj);
                            orbiters.push({ obj: obj, angle: angle });
                        }
                    }
                    sendNotification(orbitPrefabs.length + " " + prefabName + " orbiting!", false);
                },
                disableMethod: () => {
                    orbitEnabled = false;
                    cleanupOrbiters();
                    sendNotification("Custom prefabs removed!", false);
                },
                method: () => { updateOrbit(); },
                isTogglable: true,
                toolTip: "Spawns your selected prefab from the list around your head."
            }),
            new ButtonInfo({
                buttonText: "Change Custom Prefab Orbit +",
                method: () => {
                    prefabIndex++;
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Custom Prefab: " + prefabList[prefabIndex], false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Goes forward through the prefab list for Custom Prefab Orbit."
            }),
            new ButtonInfo({
                buttonText: "Change Custom Prefab Orbit -",
                method: () => {
                    prefabIndex--;
                    prefabIndex = ((prefabIndex % prefabList.length) + prefabList.length) % prefabList.length;
                    sendNotification("Custom Prefab: " + prefabList[prefabIndex], false);
                    reloadMenu();
                },
                isTogglable: false,
                toolTip: "Goes backward through the prefab list for Custom Prefab Orbit."
            }),
            new ButtonInfo({
                buttonText: "ChristmasBox Hand Follow",
                enableMethod: () => {
                    followedPrefabObject = null;
                    followedPrefabName = "";
                },
                disableMethod: () => {
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        try {
                            const runner = followedPrefabObject.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(followedPrefabObject);
                            }
                        }
                        catch (e) { }
                        followedPrefabObject = null;
                    }
                    followedPrefabName = "";
                },
                method: () => {
                    const name = "ChristmasBox";
                    const zOffset = 1.25;
                    if (!followedPrefabObject || followedPrefabObject.isNull() || followedPrefabName !== name) {
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            try {
                                const runner = followedPrefabObject.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(followedPrefabObject);
                                }
                            }
                            catch (e) { }
                        }
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        followedPrefabObject = spawnNetworkPrefab(name, finalPos, rightHandTransform.method("get_rotation").invoke());
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            followedPrefabName = name;
                        }
                    }
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        const tf = followedPrefabObject.method("get_transform").invoke();
                        tf.method("set_position").invoke(finalPos);
                        tf.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
                    }
                },
                isTogglable: true,
                toolTip: "Keeps a ChristmasBox prefab synced to your right hand (1.25 offset)."
            }),
            new ButtonInfo({
                buttonText: "Spawn ThunderController (lightning sounds)",
                enableMethod: () => {
                    if (thunderEnabled)
                        return;
                    thunderEnabled = true;
                    const spawnPos = getTransform(headCollider).method("get_position").invoke();
                    thunderObject = spawnNetworkPrefab("ThunderController", spawnPos, identityQuaternion);
                    if (thunderObject && !thunderObject.isNull()) {
                        sendNotification("ThunderController Spawned!", false);
                    }
                    else {
                        sendNotification("Failed to spawn! Join a lobby first.", false);
                        thunderEnabled = false;
                    }
                },
                disableMethod: () => {
                    thunderEnabled = false;
                    if (thunderObject && !thunderObject.isNull()) {
                        try {
                            const runner = thunderObject.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(thunderObject);
                            }
                        }
                        catch (e) { }
                        thunderObject = null;
                    }
                    sendNotification("ThunderController Removed", false);
                },
                isTogglable: true,
                toolTip: "Spawns ThunderController at your position. Does not follow you."
            }),
            new ButtonInfo({
                buttonText: "Vehicle Buggy Hand Follow",
                enableMethod: () => {
                    followedPrefabObject = null;
                    followedPrefabName = "";
                },
                disableMethod: () => {
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        try {
                            const runner = followedPrefabObject.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(followedPrefabObject);
                            }
                        }
                        catch (e) { }
                        followedPrefabObject = null;
                    }
                    followedPrefabName = "";
                },
                method: () => {
                    const name = "Vehicle_Buggy";
                    const zOffset = 1.50;
                    if (!followedPrefabObject || followedPrefabObject.isNull() || followedPrefabName !== name) {
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            try {
                                const runner = followedPrefabObject.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(followedPrefabObject);
                                }
                            }
                            catch (e) { }
                        }
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        followedPrefabObject = spawnNetworkPrefab(name, finalPos, rightHandTransform.method("get_rotation").invoke());
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            followedPrefabName = name;
                        }
                    }
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        const tf = followedPrefabObject.method("get_transform").invoke();
                        tf.method("set_position").invoke(finalPos);
                        tf.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
                    }
                },
                isTogglable: true,
                toolTip: "Keeps a Vehicle_Buggy prefab synced to your right hand (1.50 offset)."
            }),
            new ButtonInfo({
                buttonText: "Selling Machine Hand Follow",
                enableMethod: () => {
                    followedPrefabObject = null;
                    followedPrefabName = "";
                },
                disableMethod: () => {
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        try {
                            const runner = followedPrefabObject.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(followedPrefabObject);
                            }
                        }
                        catch (e) { }
                        followedPrefabObject = null;
                    }
                    followedPrefabName = "";
                },
                method: () => {
                    const name = "ItemSellingMachineController";
                    const zOffset = 2.00;
                    if (!followedPrefabObject || followedPrefabObject.isNull() || followedPrefabName !== name) {
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            try {
                                const runner = followedPrefabObject.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(followedPrefabObject);
                                }
                            }
                            catch (e) { }
                        }
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        followedPrefabObject = spawnNetworkPrefab(name, finalPos, rightHandTransform.method("get_rotation").invoke());
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            followedPrefabName = name;
                        }
                    }
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        const tf = followedPrefabObject.method("get_transform").invoke();
                        tf.method("set_position").invoke(finalPos);
                        tf.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
                    }
                },
                isTogglable: true,
                toolTip: "Keeps an ItemSellingMachineController prefab synced to your right hand (2.00 offset)."
            }),
            new ButtonInfo({
                buttonText: "GiantRock Hand Follow",
                enableMethod: () => {
                    followedPrefabObject = null;
                    followedPrefabName = "";
                },
                disableMethod: () => {
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        try {
                            const runner = followedPrefabObject.method("get_Runner").invoke();
                            if (runner && !runner.isNull()) {
                                runner.method("Despawn").invoke(followedPrefabObject);
                            }
                        }
                        catch (e) { }
                        followedPrefabObject = null;
                    }
                    followedPrefabName = "";
                },
                method: () => {
                    const name = "GiantRockObject";
                    const zOffset = 1.50;
                    if (!followedPrefabObject || followedPrefabObject.isNull() || followedPrefabName !== name) {
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            try {
                                const runner = followedPrefabObject.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(followedPrefabObject);
                                }
                            }
                            catch (e) { }
                        }
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        followedPrefabObject = spawnNetworkPrefab(name, finalPos, rightHandTransform.method("get_rotation").invoke());
                        if (followedPrefabObject && !followedPrefabObject.isNull()) {
                            followedPrefabName = name;
                        }
                    }
                    if (followedPrefabObject && !followedPrefabObject.isNull()) {
                        const spawnPos = rightHandTransform.method("get_position").invoke();
                        const handForward = rightHandTransform.method("get_forward").invoke();
                        const offset = Vector3.method("op_Multiply", 2).invoke(handForward, zOffset);
                        const finalPos = Vector3.method("op_Addition", 2).invoke(spawnPos, offset);
                        const tf = followedPrefabObject.method("get_transform").invoke();
                        tf.method("set_position").invoke(finalPos);
                        tf.method("set_rotation").invoke(rightHandTransform.method("get_rotation").invoke());
                    }
                },
                isTogglable: true,
                toolTip: "Keeps a GiantRockObject prefab synced to your right hand (1.50 offset)."
            }),
            new ButtonInfo({
                buttonText: "Delete ALL Prefabs",
                method: () => {
                    let count = 0;
                    try {
                        const NOClass = Il2Cpp.domain.assembly("Fusion.Runtime").image.class("Fusion.NetworkObject");
                        const allNetObjs = __scan(NOClass);
                        for (let i = 0; i < allNetObjs.length; i++) {
                            const netObj = allNetObjs.get(i);
                            if (!netObj || netObj.isNull())
                                continue;
                            try {
                                const go = netObj.method("get_gameObject").invoke();
                                const name = go.method("get_name").invoke().toString().toLowerCase();
                                if (name.includes("netplayer") || name.includes("watch") || name.includes("rig") || name.includes("player")) {
                                    continue;
                                }
                                const runner = netObj.method("get_Runner").invoke();
                                if (runner && !runner.isNull()) {
                                    runner.method("Despawn").invoke(netObj);
                                    count++;
                                }
                            }
                            catch (e) { }
                        }
                        orbitPrefabs = [];
                        orbiters = [];
                        sendNotification("Deleted " + count + " prefabs from the game!", false);
                    }
                    catch (e) {
                        console.log("Delete prefabs error: " + e);
                        sendNotification("Error deleting prefabs", false);
                    }
                },
                isTogglable: false,
                toolTip: "Deletes EVERY spawned prefab in the game world (players are safe)."
            }),
            new ButtonInfo({
                buttonText: "Orbit Players",
                enableMethod: () => {
                    playerOrbitEnabled = true;
                    sendNotification("Orbit Players ON - Others will circle you!", false);
                },
                disableMethod: () => {
                    playerOrbitEnabled = false;
                    sendNotification("Orbit Players OFF", false);
                },
                method: () => {
                    if (!playerOrbitEnabled)
                        return;
                    if (frameCount % 2 !== 0)
                        return;
                    try {
                        const myPos = getTransform(headCollider).method("get_position").invoke();
                        const allNetPlayers = __scan(NetPlayer);
                        const otherPlayers = [];
                        for (let i = 0; i < allNetPlayers.length; i++) {
                            const p = allNetPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                otherPlayers.push(p);
                            }
                        }
                        if (otherPlayers.length === 0)
                            return;
                        for (let i = 0; i < otherPlayers.length; i++) {
                            const target = otherPlayers[i];
                            const angle = (time * 1.5) + (i * (Math.PI * 2 / otherPlayers.length));
                            const radius = 4.0;
                            const x = myPos.field("x").value + Math.cos(angle) * radius;
                            const z = myPos.field("z").value + Math.sin(angle) * radius;
                            const y = myPos.field("y").value + 0.5;
                            try {
                                target.method("RPC_Teleport").invoke([x, y, z]);
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) {
                        console.log("Orbit Players error: " + e);
                    }
                },
                isTogglable: true,
                toolTip: "Forces all other players to orbit around you!"
            }),
            new ButtonInfo({
                buttonText: "Spawn Giant Christmas Box",
                enableMethod: () => {
                    if (giantChristmasEnabled)
                        return;
                    giantChristmasEnabled = true;
                    const pos = rightHandTransform.method("get_position").invoke();
                    giantChristmas = spawnNetworkPrefab("ChristmasBox", pos, identityQuaternion);
                    if (giantChristmas && !giantChristmas.isNull()) {
                        const tf = giantChristmas.method("get_transform").invoke();
                        tf.method("set_localScale").invoke([giantChristmasSize, giantChristmasSize, giantChristmasSize]);
                        sendNotification("Giant Christmas Box Spawned! Size: " + giantChristmasSize, false);
                    }
                    else {
                        sendNotification("Failed to spawn!", false);
                        giantChristmasEnabled = false;
                    }
                },
                disableMethod: () => {
                    giantChristmasEnabled = false;
                    if (giantChristmas && !giantChristmas.isNull()) {
                        try {
                            const runner = giantChristmas.method("get_Runner").invoke();
                            if (runner && !runner.isNull())
                                runner.method("Despawn").invoke(giantChristmas);
                        }
                        catch (e) { }
                        giantChristmas = null;
                    }
                    sendNotification("Giant Christmas Box Removed", false);
                },
                isTogglable: true,
                toolTip: "Spawns a giant Christmas box that you can resize."
            }),
            new ButtonInfo({
                buttonText: "Christmas Size +",
                method: () => {
                    if (!giantChristmasEnabled || !giantChristmas || giantChristmas.isNull()) {
                        sendNotification("Spawn the Giant Christmas Box first!", false);
                        return;
                    }
                    giantChristmasSize += 0.5;
                    if (giantChristmasSize > 10)
                        giantChristmasSize = 10;
                    const tf = giantChristmas.method("get_transform").invoke();
                    tf.method("set_localScale").invoke([giantChristmasSize, giantChristmasSize, giantChristmasSize]);
                    const netObj = giantChristmas.method("get_Object").invoke();
                    if (netObj && !netObj.isNull()) {
                        netObj.method("RequestStateAuthority").invoke();
                    }
                    sendNotification("Christmas Box Size: " + giantChristmasSize, false);
                },
                isTogglable: false,
                toolTip: "Increases the size of the spawned Christmas box."
            }),
            new ButtonInfo({
                buttonText: "Christmas Size -",
                method: () => {
                    if (!giantChristmasEnabled || !giantChristmas || giantChristmas.isNull()) {
                        sendNotification("Spawn the Giant Christmas Box first!", false);
                        return;
                    }
                    giantChristmasSize -= 0.5;
                    if (giantChristmasSize < 0.5)
                        giantChristmasSize = 0.5;
                    const tf = giantChristmas.method("get_transform").invoke();
                    tf.method("set_localScale").invoke([giantChristmasSize, giantChristmasSize, giantChristmasSize]);
                    const netObj = giantChristmas.method("get_Object").invoke();
                    if (netObj && !netObj.isNull()) {
                        netObj.method("RequestStateAuthority").invoke();
                    }
                    sendNotification("Christmas Box Size: " + giantChristmasSize, false);
                },
                isTogglable: false,
                toolTip: "Decreases the size of the spawned Christmas box."
            }),
            new ButtonInfo({
                buttonText: "Spawn Giant Selling Machine",
                enableMethod: () => {
                    if (giantMachineEnabled)
                        return;
                    giantMachineEnabled = true;
                    const pos = rightHandTransform.method("get_position").invoke();
                    giantMachine = spawnNetworkPrefab("ItemSellingMachineController", pos, identityQuaternion);
                    if (giantMachine && !giantMachine.isNull()) {
                        const tf = giantMachine.method("get_transform").invoke();
                        tf.method("set_localScale").invoke([giantMachineSize, giantMachineSize, giantMachineSize]);
                        sendNotification("Giant Selling Machine Spawned! Size: " + giantMachineSize, false);
                    }
                    else {
                        sendNotification("Failed to spawn!", false);
                        giantMachineEnabled = false;
                    }
                },
                disableMethod: () => {
                    giantMachineEnabled = false;
                    if (giantMachine && !giantMachine.isNull()) {
                        try {
                            const runner = giantMachine.method("get_Runner").invoke();
                            if (runner && !runner.isNull())
                                runner.method("Despawn").invoke(giantMachine);
                        }
                        catch (e) { }
                        giantMachine = null;
                    }
                    sendNotification("Giant Selling Machine Removed", false);
                },
                isTogglable: true,
                toolTip: "Spawns a giant selling machine that you can resize."
            }),
            new ButtonInfo({
                buttonText: "Machine Size +",
                method: () => {
                    if (!giantMachineEnabled || !giantMachine || giantMachine.isNull()) {
                        sendNotification("Spawn the Giant Selling Machine first!", false);
                        return;
                    }
                    giantMachineSize += 0.5;
                    if (giantMachineSize > 10)
                        giantMachineSize = 10;
                    const tf = giantMachine.method("get_transform").invoke();
                    tf.method("set_localScale").invoke([giantMachineSize, giantMachineSize, giantMachineSize]);
                    const netObj = giantMachine.method("get_Object").invoke();
                    if (netObj && !netObj.isNull()) {
                        netObj.method("RequestStateAuthority").invoke();
                    }
                    sendNotification("Machine Size: " + giantMachineSize, false);
                },
                isTogglable: false,
                toolTip: "Increases the size of the spawned selling machine."
            }),
            new ButtonInfo({
                buttonText: "Machine Size -",
                method: () => {
                    if (!giantMachineEnabled || !giantMachine || giantMachine.isNull()) {
                        sendNotification("Spawn the Giant Selling Machine first!", false);
                        return;
                    }
                    giantMachineSize -= 0.5;
                    if (giantMachineSize < 0.5)
                        giantMachineSize = 0.5;
                    const tf = giantMachine.method("get_transform").invoke();
                    tf.method("set_localScale").invoke([giantMachineSize, giantMachineSize, giantMachineSize]);
                    const netObj = giantMachine.method("get_Object").invoke();
                    if (netObj && !netObj.isNull()) {
                        netObj.method("RequestStateAuthority").invoke();
                    }
                    sendNotification("Machine Size: " + giantMachineSize, false);
                },
                isTogglable: false,
                toolTip: "Decreases the size of the spawned selling machine."
            }),
        ],
        // ── [8] Item/Beta Mods ──────────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Back to Main",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to main category."
            }),
            new ButtonInfo({
                buttonText: "Prefab Gun",
                enableMethod: () => { prefabGunEnabled = true; mobGunEnabled = false; spawnGunEnabled = false; },
                disableMethod: () => { prefabGunEnabled = false; },
                method: () => {
                    if (!prefabGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time < lastGunTime)
                        return;
                    lastGunTime = time + 0.3;
                    try {
                        const hitPoint = gunData.endPosition;
                        const prefabName = prefabList[prefabIndex];
                        const result = spawnNetworkPrefab(prefabName, hitPoint, identityQuaternion);
                        if (!result || result.isNull()) {
                            sendNotification("Prefab spawn failed: " + prefabName, false);
                        }
                        else {
                            sendNotification("Spawned prefab: " + prefabName, false);
                        }
                    }
                    catch (e) {
                        sendNotification("Prefab gun error: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim laser, pull trigger to spawn selected prefab at laser dot."
            }),
            new ButtonInfo({
                buttonText: "Spawn Gun",
                enableMethod: () => { spawnGunEnabled = true; prefabGunEnabled = false; },
                disableMethod: () => { spawnGunEnabled = false; },
                method: () => {
                    if (!spawnGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const result = spawnItemAtPos(itemIDs[itemIndex], hitPoint, identityQuaternion);
                        if (!result || result.handle.isNull()) {
                            sendNotification("Spawn failed: " + itemIDs[itemIndex], false);
                        }
                        else {
                            sendNotification("Spawned: " + itemIDs[itemIndex], false);
                        }
                    }
                    catch (e) {
                        sendNotification("Spawn gun error: " + e, false);
                    }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, pull trigger to spawn selected item at laser dot."
            }),
            new ButtonInfo({
                buttonText: "Delete ALL Items",
                method: () => {
                    let count = 0;
                    try {
                        const allItems = __scan(GBOClass);
                        for (let i = 0; i < allItems.length; i++) {
                            const item = allItems.get(i);
                            if (!item || item.isNull())
                                continue;
                            try {
                                const netObj = item.method("get_Object").invoke();
                                if (netObj && !netObj.isNull()) {
                                    const runner = netObj.method("get_Runner").invoke();
                                    if (runner && !runner.isNull()) {
                                        runner.method("Despawn").invoke(netObj);
                                        count++;
                                    }
                                }
                            }
                            catch (e) { }
                        }
                        sendNotification("Deleted " + count + " items from the game!", false);
                    }
                    catch (e) {
                        console.log("Delete all items error: " + e);
                        sendNotification("Error deleting items", false);
                    }
                },
                isTogglable: false,
                toolTip: "Deletes EVERY GrabbableObject item in the game world."
            }),
            new ButtonInfo({
                buttonText: "Rainbow All Players",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                const randomHue = Math.random();
                                p.method("RPC_SetColorHSV").invoke(5.0, randomHue, 1.0, 1.0);
                                count++;
                            }
                        }
                        sendNotification("Rainbowed " + count + " players!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Changes all other players to random colors."
            }),
            new ButtonInfo({
                buttonText: "Spam Rainbow All",
                enableMethod: () => {
                    spamRainbowAllEnabled = true;
                    sendNotification("Spam Rainbow ON - All players flashing!", false);
                },
                disableMethod: () => {
                    spamRainbowAllEnabled = false;
                    sendNotification("Spam Rainbow OFF", false);
                },
                method: () => {
                    if (!spamRainbowAllEnabled)
                        return;
                    if (frameCount % 10 !== 0)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                const randomHue = Math.random();
                                p.method("RPC_SetColorHSV").invoke(0.2, randomHue, 1.0, 1.0);
                            }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Continuously flashes random colors on all other players."
            }),
            new ButtonInfo({
                buttonText: "Custom hue Held Item",
                method: () => {
                    try {
                        const grabbable = getHeldGrabbable();
                        if (!grabbable || grabbable.isNull?.())
                            return;
                        if (rightTrigger) {
                            hueValue++;
                            if (hueValue > 127)
                                hueValue = -127;
                        }
                        if (rightGrab) {
                            hueValue--;
                            if (hueValue < -127)
                                hueValue = 127;
                        }
                        grabbable.method("set_colorHue").invoke(hueValue);
                        sendNotification("Hue: " + hueValue, false);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold Trigger to increase hue, Grip to decrease."
            }),
            new ButtonInfo({
                buttonText: "Custom saturation Held Item",
                method: () => {
                    try {
                        const grabbable = getHeldGrabbable();
                        if (!grabbable || grabbable.isNull?.())
                            return;
                        if (rightTrigger) {
                            satValue++;
                            if (satValue > 127)
                                satValue = -127;
                        }
                        if (rightGrab) {
                            satValue--;
                            if (satValue < -127)
                                satValue = 127;
                        }
                        grabbable.method("set_colorSaturation").invoke(satValue);
                        sendNotification("Saturation: " + satValue, false);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold Trigger to increase saturation, Grip to decrease."
            }),
            new ButtonInfo({
                buttonText: "Custom Scale Held Item",
                method: () => {
                    try {
                        const grabbable = getHeldGrabbable();
                        if (!grabbable || grabbable.isNull?.())
                            return;
                        if (rightTrigger) {
                            scaleValue++;
                            if (scaleValue > 127)
                                scaleValue = -127;
                        }
                        if (rightGrab) {
                            scaleValue--;
                            if (scaleValue < -127)
                                scaleValue = 127;
                        }
                        grabbable.method("set_scaleModifier").invoke(scaleValue);
                        sendNotification("Size: " + scaleValue, false);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: true,
                toolTip: "Hold Trigger to increase size, Grip to decrease."
            }),
            new ButtonInfo({
                buttonText: "randomize Held Item",
                method: () => {
                    try {
                        const grabbable = getHeldGrabbable();
                        if (!grabbable || grabbable.isNull?.())
                            return;
                        const rnd = () => Math.floor(Math.random() * 255) - 127;
                        hueValue = rnd(); satValue = rnd(); scaleValue = rnd();
                        grabbable.method("set_colorHue").invoke(hueValue);
                        grabbable.method("set_colorSaturation").invoke(satValue);
                        grabbable.method("set_scaleModifier").invoke(scaleValue);
                        sendNotification("Item randomized!", false);
                    }
                    catch (e) {
                        console.error(e);
                    }
                },
                isTogglable: false,
                toolTip: "Random color and size for the item in your hand."
            }),
            new ButtonInfo({
                buttonText: "Kamehameha (Blue Bags)",
                enableMethod: () => { kamehamehaEnabled = true; },
                disableMethod: () => { kamehamehaEnabled = false; },
                method: () => {
                    if (!kamehamehaEnabled)
                        return;
                    if (rightTrigger && time > lastKameTime) {
                        lastKameTime = time + 0.03;
                        try {
                            const pos = rightHandTransform.method("get_position").invoke();
                            const forward = rightHandTransform.method("get_forward").invoke();
                            const rot = Quaternion.method("LookRotation", 1).invoke(forward);
                            const result = spawnItemAtPos("item_backpack_large_base", pos, rot);
                            if (result && !result.isNull()) {
                                const rb = __gen(result, "GetComponent", 1, Rigidbody).invoke();
                                if (rb && !rb.isNull()) {
                                    rb.method("set_isKinematic").invoke(false);
                                    const velocity = Vector3.method("op_Multiply", 2).invoke(forward, 50.0);
                                    rb.method("set_linearVelocity").invoke(velocity);
                                }
                                const renderer = __gen(result, "GetComponent", 1, Renderer).invoke();
                                if (renderer && !renderer.isNull()) {
                                    const material = renderer.method("get_material").invoke();
                                    material.method("set_color").invoke([0.2, 0.4, 1.0, 1.0]);
                                }
                            }
                        }
                        catch (e) {
                            console.log("Kamehameha error: " + e);
                        }
                    }
                },
                isTogglable: true,
                toolTip: "Hold trigger to continuously shoot blue backpacks forward!"
            }),
        ],
        // ── [9] Teleport ──────────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Back to Main",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to main category."
            }),
            new ButtonInfo({
                buttonText: "Teleport Random Player",
                method: () => {
                    try {
                        const myPos = getTransform(GTPlayer).method("get_position").invoke();
                        const allPlayers = __scan(NetPlayer);
                        let candidates = [];
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                candidates.push(p);
                            }
                        }
                        if (candidates.length === 0) {
                            sendNotification("No other players to teleport.", false);
                            return;
                        }
                        const chosen = candidates[Math.floor(Math.random() * candidates.length)];
                        chosen.method("RPC_Teleport").invoke(myPos);
                        sendNotification("Teleported a random player to you!", false);
                    }
                    catch (e) {
                        sendNotification("Teleport Random failed: " + e, false);
                    }
                },
                isTogglable: false,
                toolTip: "Teleports one randomly selected player directly to your location."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Jail Gun",
                enableMethod: () => { jailGunEnabled = true; },
                disableMethod: () => { jailGunEnabled = false; },
                method: () => {
                    if (!jailGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull() || time < jailGunDelay)
                        return;
                    jailGunDelay = time + 0.3;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([928.44, -542.55, 909.17]);
                            sendNotification("Sent player to JAIL!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, pull trigger to send the closest player to jail coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport All to Jail",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([928.44, -542.55, 909.17]);
                                count++;
                            }
                        }
                        sendNotification("Sent " + count + " players to JAIL!", false);
                    }
                    catch (e) {
                        sendNotification("Failed to send players to jail: " + e, false);
                    }
                },
                isTogglable: false,
                toolTip: "Teleports every other player to jail coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport Outside Of Jail",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (player && !player.isNull()) {
                            player.method("RPC_Teleport").invoke([932.15, -542.74, 913.65]);
                            sendNotification("Teleported outside jail!", false);
                        }
                        else {
                            sendNotification("Not in a lobby!", false);
                        }
                    }
                    catch (e) {
                        sendNotification("Teleport failed: " + e, false);
                    }
                },
                isTogglable: false,
                toolTip: "Teleports you directly to outside jail coordinates."
            }),
            new ButtonInfo({
                buttonText: "Teleport Gun",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        if (player && !player.isNull()) {
                            player.method("RPC_Teleport").invoke(hitPoint);
                            sendNotification("Teleported to laser dot!", false);
                        }
                    }
                    catch (e) { }
                },
                toolTip: "Hold right grip to aim laser, pull trigger to teleport YOURSELF to the laser dot."
            }),
            new ButtonInfo({
                buttonText: "Teleport All Gun",
                isTogglable: true,
                method: () => {
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger || !gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke(hitPoint);
                                count++;
                            }
                        }
                        if (count > 0)
                            sendNotification("Teleported " + count + " players to laser dot!", false);
                    }
                    catch (e) { }
                },
                toolTip: "Hold right grip to aim laser, pull trigger to teleport ALL OTHER players to the laser dot."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Skybox",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([0, 500, 0]);
                        sendNotification("Teleported to Skybox!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you high into the sky."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Lake",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([-213.170, 56.764, -15.242]);
                        sendNotification("Teleported to Lake!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to the lake."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Sewers",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([88.541, -103.024, 140.867]);
                        sendNotification("Teleported to Sewers!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to the sewers."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Moon",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([1021.538, 980.105, 1054.145]);
                        sendNotification("Teleported to Moon!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to the moon."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Spawn",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([-397.684, 2.135, -399.209]);
                        sendNotification("Teleported to Spawn!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to spawn."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Water Tower",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([49.446, 50.186, -33.340]);
                        sendNotification("Teleported to Water Tower!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to the water tower."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Void",
                method: () => {
                    try {
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke([0, -9999999, 0]);
                        sendNotification("Teleported to Void!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to the void (under the map)."
            }),
            new ButtonInfo({
                buttonText: "Teleport to Random Player",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        const otherPlayers = [];
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                otherPlayers.push(p);
                            }
                        }
                        if (otherPlayers.length === 0) {
                            sendNotification("No other players found!", false);
                            return;
                        }
                        const randomPlayer = otherPlayers[Math.floor(Math.random() * otherPlayers.length)];
                        const targetPos = getTransform(randomPlayer).method("get_position").invoke();
                        const player = NetPlayer.method("get_localPlayer").invoke();
                        player.method("RPC_Teleport").invoke(targetPos);
                        sendNotification("Teleported to random player!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports you to a random player in the server."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Skybox",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([0, 500, 0]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to skybox!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to the skybox."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Lake",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([-213.170, 56.764, -15.242]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to lake!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to the lake."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Sewers",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([88.541, -103.024, 140.867]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to sewers!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to the sewers."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Moon",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([1021.538, 980.105, 1054.145]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to moon!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to the moon."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Spawn",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([-397.684, 2.135, -399.209]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to spawn!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to spawn."
            }),
            new ButtonInfo({
                buttonText: "Teleport Everyone to Void",
                method: () => {
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let count = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (p && !p.isNull() && !playerIsLocal(p)) {
                                p.method("RPC_Teleport").invoke([0, -9999999, 0]);
                                count++;
                            }
                        }
                        sendNotification("Teleported " + count + " players to void!", false);
                    }
                    catch (e) { }
                },
                isTogglable: false,
                toolTip: "Teleports all other players to the void."
            }),
        ],
        // ── [10] Guns ──────────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Fling Gun",
                enableMethod: () => { flingGunEnabled = true; kickGunEnabled = false; teleportGunEnabled = false; colorGunEnabled = false; spazColorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; telekinesisGunEnabled = false; },
                disableMethod: () => { flingGunEnabled = false; },
                method: () => {
                    if (!flingGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_AddForce").invoke([0, 800, 0]);
                            sendNotification("Flinged player!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to launch them into the air."
            }),
            new ButtonInfo({
                buttonText: "Kick Gun",
                enableMethod: () => { kickGunEnabled = true; flingGunEnabled = false; teleportGunEnabled = false; colorGunEnabled = false; spazColorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; telekinesisGunEnabled = false; },
                disableMethod: () => { kickGunEnabled = false; },
                method: () => {
                    if (!kickGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            kickPlayer(closestPlayer);
                            sendNotification("Kicked player!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to kick them from the lobby."
            }),
            new ButtonInfo({
                buttonText: "Kick All",
                enableMethod: () => { kickGunEnabled = true; flingGunEnabled = false; teleportGunEnabled = false; colorGunEnabled = false; spazColorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; telekinesisGunEnabled = false; },
                disableMethod: () => { kickGunEnabled = false; },
                method: () => {
                    if (!kickGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        let kickCount = 0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            kickPlayer(p);
                            kickCount++;
                        }
                        if (kickCount > 0) {
                            sendNotification("Kicked " + kickCount + " player(s)!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Hold right grip to aim, trigger to kick everyone."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Lake]",
                enableMethod: () => { tpLakeEnabled = true; tpMoonEnabled = false; tpSewersEnabled = false; tpSpawnEnabled = false; tpWaterTowerEnabled = false; tpSkyboxEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpLakeEnabled = false; },
                method: () => {
                    if (!tpLakeEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([-213.170, 56.764, -15.242]);
                            sendNotification("Teleported to Lake!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to the Lake."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Moon]",
                enableMethod: () => { tpMoonEnabled = true; tpLakeEnabled = false; tpSewersEnabled = false; tpSpawnEnabled = false; tpWaterTowerEnabled = false; tpSkyboxEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpMoonEnabled = false; },
                method: () => {
                    if (!tpMoonEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([1021.538, 980.105, 1054.145]);
                            sendNotification("Teleported to Moon!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to the Moon."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Sewers]",
                enableMethod: () => { tpSewersEnabled = true; tpLakeEnabled = false; tpMoonEnabled = false; tpSpawnEnabled = false; tpWaterTowerEnabled = false; tpSkyboxEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpSewersEnabled = false; },
                method: () => {
                    if (!tpSewersEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([88.541, -103.024, 140.867]);
                            sendNotification("Teleported to Sewers!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to the Sewers."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Spawn]",
                enableMethod: () => { tpSpawnEnabled = true; tpLakeEnabled = false; tpMoonEnabled = false; tpSewersEnabled = false; tpWaterTowerEnabled = false; tpSkyboxEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpSpawnEnabled = false; },
                method: () => {
                    if (!tpSpawnEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([-397.684, 2.135, -399.209]);
                            sendNotification("Teleported to Spawn!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to Spawn."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Water Tower]",
                enableMethod: () => { tpWaterTowerEnabled = true; tpLakeEnabled = false; tpMoonEnabled = false; tpSewersEnabled = false; tpSpawnEnabled = false; tpSkyboxEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpWaterTowerEnabled = false; },
                method: () => {
                    if (!tpWaterTowerEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([49.446, 50.186, -33.340]);
                            sendNotification("Teleported to Water Tower!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to Water Tower."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Skybox]",
                enableMethod: () => { tpSkyboxEnabled = true; tpLakeEnabled = false; tpMoonEnabled = false; tpSewersEnabled = false; tpSpawnEnabled = false; tpWaterTowerEnabled = false; tpVoidEnabled = false; },
                disableMethod: () => { tpSkyboxEnabled = false; },
                method: () => {
                    if (!tpSkyboxEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([0, 500, 0]);
                            sendNotification("Teleported to Skybox!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to the Skybox."
            }),
            new ButtonInfo({
                buttonText: "TP Gun [Void]",
                enableMethod: () => { tpVoidEnabled = true; tpLakeEnabled = false; tpMoonEnabled = false; tpSewersEnabled = false; tpSpawnEnabled = false; tpWaterTowerEnabled = false; tpSkyboxEnabled = false; },
                disableMethod: () => { tpVoidEnabled = false; },
                method: () => {
                    if (!tpVoidEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            closestPlayer.method("RPC_Teleport").invoke([0, -9999999, 0]);
                            sendNotification("Teleported to Void!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to teleport them to the Void."
            }),
            new ButtonInfo({
                buttonText: "Color Gun",
                enableMethod: () => { colorGunEnabled = true; flingGunEnabled = false; kickGunEnabled = false; teleportGunEnabled = false; spazColorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; telekinesisGunEnabled = false; },
                disableMethod: () => { colorGunEnabled = false; },
                method: () => {
                    if (!colorGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            const randomHue = Math.random();
                            closestPlayer.method("RPC_SetColorHSV").invoke(5.0, randomHue, 1.0, 1.0);
                            sendNotification("Changed player color!", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to change their color to a random hue."
            }),
            new ButtonInfo({
                buttonText: "Spaz Color Gun",
                enableMethod: () => { spazColorGunEnabled = true; flingGunEnabled = false; kickGunEnabled = false; teleportGunEnabled = false; colorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; telekinesisGunEnabled = false; },
                disableMethod: () => { spazColorGunEnabled = false; },
                method: () => {
                    if (!spazColorGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    if (!gunData.ray || gunData.ray.isNull())
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            const randomHue = Math.random();
                            closestPlayer.method("RPC_SetColorHSV").invoke(0.2, randomHue, 1.0, 1.0);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Hold trigger to continuously flash random colors on the player you're aiming at."
            }),
            new ButtonInfo({
                buttonText: "Telekinesis Gun",
                enableMethod: () => { telekinesisGunEnabled = true; flingGunEnabled = false; kickGunEnabled = false; teleportGunEnabled = false; colorGunEnabled = false; spazColorGunEnabled = false; prefabGunEnabled = false; spawnGunEnabled = false; },
                disableMethod: () => { telekinesisGunEnabled = false; telekinesisTarget = null; },
                method: () => {
                    if (!telekinesisGunEnabled)
                        return;
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        telekinesisTarget = null;
                        return;
                    }
                    const gunData = renderGun();
                    if (rightTrigger) {
                        if (!telekinesisTarget || telekinesisTarget.isNull()) {
                            try {
                                const hitPoint = gunData.endPosition;
                                const allPlayers = __scan(NetPlayer);
                                let closestPlayer = null;
                                let closestDist = 5.0;
                                for (let i = 0; i < allPlayers.length; i++) {
                                    const p = allPlayers.get(i);
                                    if (!p || p.isNull() || playerIsLocal(p))
                                        continue;
                                    const pPos = getTransform(p).method("get_position").invoke();
                                    const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                                    if (dist < closestDist) {
                                        closestDist = dist;
                                        closestPlayer = p;
                                    }
                                }
                                if (closestPlayer && !closestPlayer.isNull()) {
                                    telekinesisTarget = closestPlayer;
                                    sendNotification("Player grabbed!", false);
                                }
                            }
                            catch (e) { }
                        }
                        if (telekinesisTarget && !telekinesisTarget.isNull()) {
                            try {
                                const hitPoint = gunData.endPosition;
                                telekinesisTarget.method("RPC_Teleport").invoke(hitPoint);
                            }
                            catch (e) { }
                        }
                    }
                    else {
                        telekinesisTarget = null;
                    }
                },
                isTogglable: true,
                toolTip: "Shoot a player to grab them, then hold trigger and move laser to drag them anywhere."
            }),
        ],
        // ── [11] Whitelist ──────────────────────────────────────────────────────────
        [
            new ButtonInfo({
                buttonText: "Back to Main",
                method: () => { currentCategory = 0; currentPage = 0; },
                isTogglable: false,
                toolTip: "Returns to main category."
            }),
            new ButtonInfo({
                buttonText: "Toggle Whitelist",
                enableMethod: () => { whitelistEnabled = true; sendNotification("Whitelist ON", false); },
                disableMethod: () => { whitelistEnabled = false; sendNotification("Whitelist OFF", false); },
                isTogglable: true,
                toolTip: "Enables or disables the whitelist system."
            }),
            new ButtonInfo({
                buttonText: "Clear Whitelist",
                method: () => { whitelist = []; sendNotification("Whitelist cleared!", false); },
                isTogglable: false,
                toolTip: "Removes all players from the whitelist."
            }),
            new ButtonInfo({
                buttonText: "List Whitelist",
                method: () => {
                    if (whitelist.length === 0) {
                        sendNotification("Whitelist is empty", false);
                        return;
                    }
                    sendNotification("WL: " + whitelist.join(", "), false, 8);
                },
                isTogglable: false,
                toolTip: "Shows all whitelisted players."
            }),
            new ButtonInfo({
                buttonText: "WL Add Gun",
                enableMethod: () => { wlGunBuffEnabled = false; },
                disableMethod: () => { wlGunBuffEnabled = false; },
                method: () => {
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            addToWhitelist(closestPlayer);
                            sendNotification("Added to whitelist!", false);
                        }
                        else {
                            sendNotification("No player found", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to add them to the whitelist."
            }),
            new ButtonInfo({
                buttonText: "WL Remove Gun",
                enableMethod: () => { wlGunBuffEnabled = false; },
                disableMethod: () => { wlGunBuffEnabled = false; },
                method: () => {
                    if (!rightGrab) {
                        if (GunPointer)
                            GunPointer.method("SetActive").invoke(false);
                        if (GunLine)
                            GunLine.method("get_gameObject").invoke().method("SetActive").invoke(false);
                        return;
                    }
                    const gunData = renderGun();
                    if (!rightTrigger)
                        return;
                    try {
                        const hitPoint = gunData.endPosition;
                        const allPlayers = __scan(NetPlayer);
                        let closestPlayer = null;
                        let closestDist = 5.0;
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            const pPos = getTransform(p).method("get_position").invoke();
                            const dist = Vector3.method("Distance").invoke(hitPoint, pPos);
                            if (dist < closestDist) {
                                closestDist = dist;
                                closestPlayer = p;
                            }
                        }
                        if (closestPlayer && !closestPlayer.isNull()) {
                            removeFromWhitelist(closestPlayer);
                            sendNotification("Removed from whitelist!", false);
                        }
                        else {
                            sendNotification("No player found", false);
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Shoot a player to remove them from the whitelist."
            }),
            new ButtonInfo({
                buttonText: "WL Fly (Press B)",
                enableMethod: () => { wlFlyEnabled = true; },
                disableMethod: () => { wlFlyEnabled = false; },
                method: () => {
                    if (!wlFlyEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    p.method("RPC_AddForce").invoke([forward.field("x").value * 8.0, forward.field("y").value * 8.0 + 2.0, forward.field("z").value * 8.0]);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to fly forward."
            }),
            new ButtonInfo({
                buttonText: "WL Rocket (Press B)",
                enableMethod: () => { wlRocketEnabled = true; },
                disableMethod: () => { wlRocketEnabled = false; },
                method: () => {
                    if (!wlRocketEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const rocket = spawnNetworkPrefab("RPGRocket", pos, identityQuaternion);
                                    if (rocket && !rocket.isNull()) {
                                        const rb = __gen(rocket, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 30.0, forward.field("y").value * 30.0 + 1.0, forward.field("z").value * 30.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a rocket forward."
            }),
            new ButtonInfo({
                buttonText: "WL Flare (Press B)",
                enableMethod: () => { wlFlareEnabled = true; },
                disableMethod: () => { wlFlareEnabled = false; },
                method: () => {
                    if (!wlFlareEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const flare = spawnNetworkPrefab("FlareGunProjectile", pos, identityQuaternion);
                                    if (flare && !flare.isNull()) {
                                        const rb = __gen(flare, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 25.0, forward.field("y").value * 25.0 + 1.0, forward.field("z").value * 25.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to shoot a flare forward."
            }),
            new ButtonInfo({
                buttonText: "WL Car (Press B)",
                enableMethod: () => { wlCarEnabled = true; },
                disableMethod: () => { wlCarEnabled = false; },
                method: () => {
                    if (!wlCarEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const car = spawnNetworkPrefab("Vehicle_Buggy", pos, identityQuaternion);
                                    if (car && !car.isNull()) {
                                        const rb = __gen(car, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 25.0, forward.field("y").value * 25.0 + 1.0, forward.field("z").value * 25.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a car forward."
            }),
            new ButtonInfo({
                buttonText: "WL Crate (Press B)",
                enableMethod: () => { wlCrateEnabled = true; },
                disableMethod: () => { wlCrateEnabled = false; },
                method: () => {
                    if (!wlCrateEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const crate = spawnItemAtPos("item_crate", pos, identityQuaternion);
                                    if (crate && !crate.isNull()) {
                                        const rb = __gen(crate, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 20.0, forward.field("y").value * 20.0 + 1.0, forward.field("z").value * 20.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a crate forward."
            }),
            new ButtonInfo({
                buttonText: "WL Suitcase (Press B)",
                enableMethod: () => { wlSuitcaseEnabled = true; },
                disableMethod: () => { wlSuitcaseEnabled = false; },
                method: () => {
                    if (!wlSuitcaseEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const suitcase = spawnItemAtPos("item_pelican_case", pos, identityQuaternion);
                                    if (suitcase && !suitcase.isNull()) {
                                        const rb = __gen(suitcase, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 20.0, forward.field("y").value * 20.0 + 1.0, forward.field("z").value * 20.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a suitcase forward."
            }),
            new ButtonInfo({
                buttonText: "WL Bomb (Press B)",
                enableMethod: () => { wlBombEnabled = true; },
                disableMethod: () => { wlBombEnabled = false; },
                method: () => {
                    if (!wlBombEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const bomb = spawnNetworkPrefab("BombController", pos, identityQuaternion);
                                    if (bomb && !bomb.isNull()) {
                                        const rb = __gen(bomb, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 20.0, forward.field("y").value * 20.0 + 1.0, forward.field("z").value * 20.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a bomb forward."
            }),
            new ButtonInfo({
                buttonText: "WL Egg (Press B)",
                enableMethod: () => { wlEggEnabled = true; },
                disableMethod: () => { wlEggEnabled = false; },
                method: () => {
                    if (!wlEggEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const forward = getTransform(p).method("get_forward").invoke();
                                    const egg = spawnNetworkPrefab("ExplosiveEgg", pos, identityQuaternion);
                                    if (egg && !egg.isNull()) {
                                        const rb = __gen(egg, "GetComponent", 1, Rigidbody).invoke();
                                        if (rb && !rb.isNull()) {
                                            rb.method("set_linearVelocity").invoke([forward.field("x").value * 25.0, forward.field("y").value * 25.0 + 1.0, forward.field("z").value * 25.0]);
                                        }
                                    }
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn an explosive egg forward."
            }),
            new ButtonInfo({
                buttonText: "WL Balloon (Press B)",
                enableMethod: () => { wlBalloonEnabled = true; },
                disableMethod: () => { wlBalloonEnabled = false; },
                method: () => {
                    if (!wlBalloonEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    spawnNetworkPrefab("InflatedBalloon", pos, identityQuaternion);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a balloon at their position."
            }),
            new ButtonInfo({
                buttonText: "WL Giveaway (Press B)",
                enableMethod: () => { wlGiveawayEnabled = true; },
                disableMethod: () => { wlGiveawayEnabled = false; },
                method: () => {
                    if (!wlGiveawayEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const pos = getTransform(p).method("get_position").invoke();
                                    const randomItem = itemIDs[Math.floor(Math.random() * itemIDs.length)];
                                    spawnItemAtPos(randomItem, pos, identityQuaternion);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to spawn a random item."
            }),
            new ButtonInfo({
                buttonText: "WL Spaz Rainbow (Press B)",
                enableMethod: () => { wlSpazRainbowEnabled = true; },
                disableMethod: () => { wlSpazRainbowEnabled = false; },
                method: () => {
                    if (!wlSpazRainbowEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    const randomHue = Math.random();
                                    p.method("RPC_SetColorHSV").invoke(5.0, randomHue, 1.0, 1.0);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to flash a random color."
            }),
            new ButtonInfo({
                buttonText: "WL Disintegrate (Press B)",
                enableMethod: () => { wlDisintegrateEnabled = true; },
                disableMethod: () => { wlDisintegrateEnabled = false; },
                method: () => {
                    if (!wlDisintegrateEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    p.method("RPC_Teleport").invoke([0, -9999999, 0]);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to teleport to the void."
            }),
            new ButtonInfo({
                buttonText: "WL Speed Buff (Press B)",
                enableMethod: () => { wlGunBuffEnabled = true; },
                disableMethod: () => { wlGunBuffEnabled = false; },
                method: () => {
                    if (!wlGunBuffEnabled)
                        return;
                    try {
                        const allPlayers = __scan(NetPlayer);
                        for (let i = 0; i < allPlayers.length; i++) {
                            const p = allPlayers.get(i);
                            if (!p || p.isNull() || playerIsLocal(p))
                                continue;
                            if (whitelistEnabled && !isPlayerWhitelisted(p))
                                continue;
                            try {
                                const rightSecondary = p.method("get_secondaryButton").invoke();
                                if (rightSecondary === true) {
                                    p.method("RPC_ApplyBuff").invoke(1);
                                }
                            }
                            catch (e) { }
                        }
                    }
                    catch (e) { }
                },
                isTogglable: true,
                toolTip: "Whitelisted players press B to get a speed buff."
            }),
        ],
    ];
    // ─── Button map ───────────────────────────────────────────────────────────
    let buttonMap = new Map();
    buttons.flat().forEach(button => { buttonMap.set(button.buttonText, button); });
    function updateInput() {
        const v = __xr();
        leftPrimary = v[0][0]; leftSecondary = v[0][1]; leftGrab = v[0][2]; leftTrigger = v[0][3]; leftStick = v[0][4];
        rightPrimary = v[1][0]; rightSecondary = v[1][1]; rightGrab = v[1][2]; rightTrigger = v[1][3]; rightStick = v[1][4];
    }
// ---- plugin glue (Misty's menu) ----
sendNotification = function (text) { __note(text); };
reloadMenu = function () { };
renderGun = __gun;
kickPlayer = __kick;
// real item ids from the game (the copy lists have dead ids)
try { var __ids = __gameItemIDs(); if (__ids && __ids.length) { itemIDs.length = 0; __ids.forEach(function (x) { itemIDs.push(x); }); itemIndex = 0; } } catch (_) { }
{ const real = __gameItemIDs(); if (real && real.length) { itemIDs.length = 0; real.forEach(x => itemIDs.push(x)); } }
function __frame() {
    deltaTime = __dt();
    time = __time();
    frameCount++;
    updateInput();
    // menu open: the controller is clicking menu buttons, so mods see no buttons held (fly, guns, hotkeys)
    if (__menuOpen()) leftPrimary = leftSecondary = leftGrab = leftTrigger = leftStick = rightPrimary = rightSecondary = rightTrigger = rightGrab = rightStick = false;
    try { updateOrbit(); } catch (_) { }
    for (const row of buttons) for (const b of row) {
        if (b.enabled && b.method) { __gunMod = b.buttonText; try { b.method(); } catch (e) { __modErr(b.buttonText, e); } }
    }
    if (flyEnabled) { try { updateFly(); } catch (_) { } }
    if (platformsEnabled) { try { updatePlatforms(); } catch (_) { } }
}
function __rebind(rig) {
    instance = rig;
    GTPlayer = rig;
    leftHandTransform = rig.field("leftHandTransform").value; rightHandTransform = rig.field("rightHandTransform").value;
    headCollider = rig.field("headCollider").value; bodyCollider = rig.field("bodyCollider").value;
    leftHandFollower = rig.field("leftHandFollower").value; rightHandFollower = rig.field("rightHandFollower").value;
    rigidbody = playerRigidBody = rig.field("_playerRigidBody").value;
}
return { name: "misty", buttons, frame: __frame, rebind: __rebind, changed: function () { }, pick: [] };

};
}

// ======================================================================= module: extras (new mods for 1.104.5)
// fire gun, knockback gun, anti grab, money for everyone, release drags. Same button shape as the ported menus.
function __modExtra() {
    var AC = Il2Cpp.domain.assembly("AnimalCompany").image;
    var UO = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image.class("UnityEngine.Object");
    var NetPlayer = AC.class("AnimalCompany.NetPlayer"), GBO = AC.class("AnimalCompany.GrabbableObject");
    var findAll = __scan;
    var me = function () { var m = NetPlayer.method("get_localPlayer").invoke(); return __ok(m) ? m : null; };
    var posOf = function (c) { return ui.read3(c.method("get_transform").invoke().method("get_position").invoke()); };
    var dist2 = function (a, b) { var x = a[0] - b[0], y = a[1] - b[1], z = a[2] - b[2]; return x * x + y * y + z * z; };
    var prevTrig = false;
    // gun shot this frame: { hit, to } on the frame the trigger goes down, else null (gun still drawn while grip held)
    function shot() {
        if (!ui.input.grip(1)) { prevTrig = false; return null; }   // the raycast + gun draw only while grip is held
        var g = __gun();
        var t = !__menuOpen() && ui.input.trigger(1) > 0.6, pulled = t && !prevTrig;
        prevTrig = t;
        if (!pulled || !g.endPosition) return null;
        return { hit: g.ray, to: ui.read3(g.endPosition) };
    }
    function nearestPlayer(at, maxD) {
        var mine = me(), best = null, bd = maxD * maxD;
        findAll(NetPlayer).forEach(function (p) { if (mine && p.handle.equals(mine.handle)) return; var d = dist2(posOf(p), at); if (d < bd) { bd = d; best = p; } });
        return best;
    }
    var fireOpts = { dmg: 5, scale: 3, dur: 10 };
    var b = function (o) { o.enabled = false; return o; };
    var buttons = [[], [
        b({ buttonText: "Fire Gun", isTogglable: true, toolTip: "trigger sets fire where you point",
            method: function () {
                var s = shot(); if (!s) return;
                var FM = AC.class("AnimalCompany.FireManager").method("get_instance").invoke();
                if (!__ok(FM)) { __note("no FireManager in this map"); return; }
                var src = AC.class("AnimalCompany.DamageSourceInfo").method("get_LocalPlayer").invoke();
                FM.method("RPC_IgniteAt").invoke(ui.vec3(s.to[0], s.to[1], s.to[2]), src, fireOpts.dmg, 0, fireOpts.scale, fireOpts.dur);
            } }),
        b({ buttonText: "Big Fire", isTogglable: true, toolTip: "fire gun: bigger, longer fire",
            enableMethod: function () { fireOpts = { dmg: 20, scale: 10, dur: 30 }; }, disableMethod: function () { fireOpts = { dmg: 5, scale: 3, dur: 10 }; } }),
        b({ buttonText: "Knockback Gun", isTogglable: true, toolTip: "trigger blasts the player or item you point at away from you",
            method: function () {
                var s = shot(); if (!s) return;
                var a = plugin.gun.aim(); if (!a) return;
                var f = ui.vec3(a.dir[0] * 25, a.dir[1] * 25 + 8, a.dir[2] * 25);
                var p = nearestPlayer(s.to, 1.5);
                if (p) { p.method("RPC_AddForce", 1).invoke(f); return; }
                if (s.hit) {
                    var g = s.hit.method("get_collider").invoke().method("GetComponentInParent", 0).inflate(GBO).invoke();
                    if (__ok(g)) g.method("RPC_AddExternalForce").invoke(f, 2);   // ForceMode.VelocityChange
                }
            } }),
        b({ buttonText: "Anti Grab", isTogglable: true, toolTip: "breaks out of monster grabs and harpoons right away",
            method: function () {
                var mine = me(); if (!mine) return;
                var myRef = mine.method("get_playerRef").invoke().field("Raw").value;
                findAll(NetPlayer).forEach(function (p) {
                    if (p.handle.equals(mine.handle)) return;
                    try {
                        if (p.method("get_monsterGrabVictim").invoke().field("Raw").value === myRef)
                            p.method("RPC_EscapeMonsterGrab").invoke(p.method("get_monsterGrabCount").invoke(), __rpcInfo());
                    } catch (_) { }
                    try {
                        var h = p.method("get_monsterHarpoon").invoke();
                        if (h.field("victim").value.field("Raw").value === myRef && h.method("get_isActive").invoke())
                            p.method("RPC_EscapeMonsterHarpoon").invoke(h.field("count").value, __rpcInfo());
                    } catch (_) { }
                });
            } }),
        b({ buttonText: "Money For Everyone", isTogglable: false, toolTip: "selling machine pays everyone the amount on the slider",
            method: function () {
                var m = findAll(AC.class("AnimalCompany.ItemSellingMachineController"))[0];
                if (!m) { __note("no selling machine in this map"); return; }
                try { m.method("get_Object").invoke().method("RequestStateAuthority").invoke(); } catch (_) { }   // authority check on the sender
                __pay(p.moneyGive, function (n) { m.method("RPC_AddPlayerMoneyToAll").invoke(n, m.method("get__saleRoomRevision").invoke(), __rpcInfo()); });
            } }),
        b({ buttonText: "Release All Drags", isTogglable: false, toolTip: "everyone lets go of carts, bodies, anything dragged",
            method: function () {
                var n = 0;
                findAll(AC.class("AnimalCompany.DraggableObject")).forEach(function (d) { try { d.method("RPC_ForceReleaseGrips").invoke(); n++; } catch (_) { } });
                __note("released " + n + " draggables");
            } }),
    ]];
    // anti grab only needs a few checks a second
    var next = 0;
    function frame() {
        var now = Date.now();
        buttons[1].forEach(function (bt) {
            if (!bt.enabled || !bt.method) return;
            if (bt.buttonText === "Anti Grab") { if (now < next) return; next = now + 150; }
            __gunMod = bt.buttonText;
            try { bt.method(); } catch (e) { __modErr(bt.buttonText, e); }
        });
    }
    return { name: "extra", buttons: buttons, frame: frame, changed: function () { }, pick: [] };
}

// ======================================================================= module: ESP
// one text label per thing, readable through walls.
var ESP_COLOR = { mob: [1, 0.35, 0.3, 1], ore: [1, 0.7, 0.2, 1], item: [0.85, 0.55, 1, 1], price: [0.45, 1, 0.5, 1] };
// players first so a pile of items can't push them out, then nearest first. The minimum price only hides price tags, never the item you picked.
function __espPick(things, range, minWorth, cap) {
    return things.filter(function (t) { return t.far <= range && (t.kind !== "price" || (t.worth > 0 && t.worth >= minWorth)); })
        .sort(function (a, b) { return (b.kind === "player") - (a.kind === "player") || a.far - b.far; }).slice(0, cap);
}
// rotation looking along d (yaw, then pitch): text turned like this reads the right way round from where d starts
function __espTurn(d) {
    var y = Math.atan2(d[0], d[2]) / 2, x = -Math.atan2(d[1], Math.hypot(d[0], d[2])) / 2;
    return [Math.cos(y) * Math.sin(x), Math.sin(y) * Math.cos(x), -Math.sin(y) * Math.sin(x), Math.cos(y) * Math.cos(x)];
}
function __espText(t) { return t.name + (t.worth > 0 ? "  $" + t.worth : "") + "\n" + Math.round(t.far) + " m"; }
// ---- name tags, same look as gorilla_tag.js ----
function __hex(c) { return "#" + c.slice(0, 3).map(function (n) { return ("0" + Math.round(Math.max(0, Math.min(1, n)) * 255).toString(16)).slice(-2); }).join(""); }
function __hpCol(left) { left = Math.max(0, Math.min(1, left)); return [Math.max(0.35, Math.min(1, 2 - 2 * left)), Math.max(0.3, Math.min(1, 2 * left)), 0.35]; }   // green, yellow, red
// s: { hp, left: 0-1, status, col, speed }, o: the settings
function __tagText(name, s, far, o) {
    var bits = [], add = function (t, c) { bits.push("<color=" + __hex(c) + ">" + t + "</color>"); }, grey = [0.8, 0.8, 0.85];
    if (o.tagStatus && s.status) add(s.status, s.col);
    if (o.tagHealth) add(s.hp + " hp", __hpCol(s.left));
    if (o.tagDist) add(Math.round(far) + " m", grey);
    if (o.tagSpeed) add(s.speed.toFixed(1) + " m/s", grey);
    return "<color=" + __hex(o.tagNameCol) + "><b>" + name.replace(/[<>]/g, "") + "</b></color>" + (bits.length ? "\n<size=70%>" + bits.join(" | ") + "</size>" : "");
}
// a rounded rectangle around 0, 0: clockwise, 6 points per corner
function __roundPts(w, h, r) {
    var out = [];
    r = Math.max(0, Math.min(r, w / 2, h / 2));
    [[1, 1, 90], [1, -1, 0], [-1, -1, -90], [-1, 1, -180]].forEach(function (q) {
        for (var i = 0; i < 6; i++) { var a = (q[2] - i * 18) * Math.PI / 180; out.push([q[0] * (w / 2 - r) + Math.cos(a) * r, q[1] * (h / 2 - r) + Math.sin(a) * r]); }
    });
    return out;
}
// filled: the points around a middle one. ring: the points and the same ones t further in
function __tagGeo(w, h, r, t) {
    var a = __roundPts(w, h, r), n = a.length, v = a.concat(t ? __roundPts(w - 2 * t, h - 2 * t, r - t) : [[0, 0]]), idx = [];
    for (var i = 0; i < n; i++) { var j = (i + 1) % n; if (t) idx.push(i, j, n + i, j, n + j, n + i); else idx.push(n, i, j); }
    return { v: v, i: idx };
}
function __modEsp() {
    var AC = Il2Cpp.domain.assembly("AnimalCompany").image, UE = Il2Cpp.domain.assembly("UnityEngine.CoreModule").image, TM = Il2Cpp.domain.assembly("Unity.TextMeshPro").image;
    var GO = UE.class("UnityEngine.GameObject"), Mat = UE.class("UnityEngine.Material"), destroy = UE.class("UnityEngine.Object").method("Destroy", 1);
    var NetPlayer = AC.class("AnimalCompany.NetPlayer"), Item = AC.class("AnimalCompany.GrabbableItem");
    var tfOf = function (c) { return c.method("get_transform").invoke(); };
    var posOf = function (c) { return ui.read3(tfOf(c).method("get_position").invoke()); };
    var CAP = 40, PER_FRAME = 12;                                    // shortcut: labels take turns, raise PER_FRAME if they trail behind fast things
    var tags = new Map(), shown = [], next = 0, turn = 0, mats = {};
    var b = function (kind, text, tip) {
        return { buttonText: text, isTogglable: true, enabled: false, toolTip: tip, kind: kind,
            enableMethod: restart, disableMethod: function () { restart(); if (!anyOn()) clear(); } };
    };
    var buttons = [[], [
        b("mob", "Monster ESP", "monsters through walls"),
        b("player", "Player ESP", "name tags over the other players"),
        b("ore", "Ore ESP", "ore veins through walls"),
        b("item", "Selected Item ESP", "the item picked in Items, through walls"),
        b("price", "Price Tags", "what every item sells for"),
    ]];
    function restart() { next = 0; jobs = null; items.clear(); }     // a switch changed: look at everything again
    function isOn(kind) { return buttons[1].some(function (x) { return x.kind === kind && x.enabled; }); }
    function anyOn() { return buttons[1].some(function (x) { return x.enabled; }); }

    function makeTag() {
        var go = GO.alloc();
        go.method(".ctor", 1).invoke(Il2Cpp.string("label"));
        var tmp = __gen(go, "AddComponent", 0, TM.class("TMPro.TextMeshPro")).invoke();
        if (!__ok(tmp.method("get_font").invoke())) {                // no default font in the build: borrow one
            var other = __scan(TM.class("TMPro.TMP_Text")).find(function (x) { return !x.handle.equals(tmp.handle) && __ok(x.method("get_font").invoke()); });
            if (other) tmp.method("set_font").invoke(other.method("get_font").invoke());
        }
        tmp.method("set_alignment").invoke(514);                     // Center
        tmp.method("set_fontSize").invoke(1);
        var tf = tfOf(tmp);
        var tag = { go: go, tmp: tmp, tf: tf, place: tf.method("SetPositionAndRotation", 2), pins: [go, tmp, tf].map(__pin), text: "", kind: "", size: 0, parts: {}, z: 0, next: 0, w: 0, h: 0, was: null };
        depth(tag, 8);
        return tag;
    }
    function setNum(m, name, v) { m.method("SetFloat", 2).overload("System.String", "System.Single").invoke(Il2Cpp.string(name), v); }
    // z: CompareFunction, 8 = drawn over everything, 4 = hidden behind walls. One text material for each, never freed
    function depth(t, z) {
        if (t.z === z) return;
        if (!__alive(mats[z])) {
            var m = mats[z] = Mat.alloc();
            m.method(".ctor", 1).overload("UnityEngine.Material").invoke(t.tmp.method("get_fontSharedMaterial").invoke());
            setNum(m, "unity_GUIZTestMode", z);
            m.method("set_renderQueue").invoke(4000);
            __pin(m);
        }
        t.tmp.method("set_fontSharedMaterial").invoke(mats[z]);
        Object.keys(t.parts).forEach(function (k) { setNum(t.parts[k].mat, "unity_GUIZTestMode", z); });
        t.z = z;
    }
    // one piece behind a name (plate, outline, bar): its own mesh and material
    function part(t, name, order) {
        if (t.parts[name]) return t.parts[name];
        var keep = function (x) { t.pins.push(__pin(x)); return x; };   // right away: the GC can run on every line below
        var go = keep(GO.alloc());
        go.method(".ctor", 1).invoke(Il2Cpp.string("label " + name));
        var filter = __gen(go, "AddComponent", 0, UE.class("UnityEngine.MeshFilter")).invoke(), rend = __gen(go, "AddComponent", 0, UE.class("UnityEngine.MeshRenderer")).invoke();
        var mesh = keep(UE.class("UnityEngine.Mesh").alloc()), m = keep(Mat.alloc()), tf = keep(tfOf(go));
        mesh.method(".ctor", 0).invoke();
        m.method(".ctor", 1).overload("UnityEngine.Shader").invoke(UE.class("UnityEngine.Shader").method("Find").invoke(Il2Cpp.string("UI/Default")));
        setNum(m, "unity_GUIZTestMode", t.z);
        m.method("set_renderQueue").invoke(3990 + order);            // behind the text (4000)
        filter.method("set_sharedMesh").invoke(mesh);
        rend.method("set_sharedMaterial").invoke(m);
        tf.method("SetParent", 2).invoke(t.tf, false);
        return (t.parts[name] = { go: go, tf: tf, mesh: mesh, mat: m, z: 0.012 - order * 0.004, on: true, shape: "", col: "" });
    }
    function floats(cls, rows) {
        var arr = Il2Cpp.array(cls, rows.length), at = arr.elements.handle;
        rows.forEach(function (q, i) { at.add(i * 12).writeFloat(q[0]); at.add(i * 12 + 4).writeFloat(q[1]); at.add(i * 12 + 8).writeFloat(0); });
        return arr;
    }
    function drawPart(t, name, order, x, w, h, r, ring, col) {
        var o = part(t, name, order), shape = [x, w, h, r, ring].map(function (n) { return n.toFixed(3); }).join(), c = col.map(function (n) { return n.toFixed(2); }).join();
        if (!o.on) { o.on = true; o.go.method("SetActive").invoke(true); }
        if (o.shape !== shape) {
            var g = __tagGeo(w, h, r, ring);
            o.mesh.method("set_vertices").invoke(floats(UE.class("UnityEngine.Vector3"), g.v));
            if (!o.shape) {                                          // the triangles and the white never change, only where the points are
                var white = Il2Cpp.array(UE.class("UnityEngine.Color32"), g.v.length);
                g.v.forEach(function (_, i) { white.elements.handle.add(i * 4).writeU32(0xffffffff); });
                o.mesh.method("set_colors32").invoke(white);
                var tri = Il2Cpp.array(Il2Cpp.corlib.class("System.Int32"), g.i.length);
                g.i.forEach(function (n, i) { tri.elements.handle.add(i * 4).writeS32(n); });
                o.mesh.method("set_triangles").invoke(tri);
            }
            o.mesh.method("RecalculateBounds", 0).invoke();
            o.tf.method("set_localPosition").invoke([x, 0, o.z]);
            o.shape = shape;
        }
        if (o.col !== c) { o.col = c; o.mat.method("set_color").invoke(col); }
    }
    function backdrop(t, col) {                                      // what's behind the text. u = about one line of it
        var L = p.tagLook, u = p.tagSize * 0.1, fill = L.indexOf("Plate") === 0 || L === "Glass", ring = L === "Glass" || L === "Outline", bar = L === "Plate + Bar";
        [["plate", fill], ["edge", ring], ["bar", bar]].forEach(function (q) { var o = t.parts[q[0]]; if (o && o.on && !q[1]) { o.on = false; o.go.method("SetActive").invoke(false); } });
        var extra = bar ? u * 0.55 : 0, w = t.w + u * 1.1 + extra, h = t.h + u * 0.5, r = p.tagRound * Math.min(h / 2, u * 1.3);
        if (fill) drawPart(t, "plate", 0, -extra / 2, w, h, r, 0, L === "Glass" ? [1, 1, 1, p.tagPlateA * 0.3] : p.tagPlateCol.slice(0, 3).concat(p.tagPlateA));
        if (ring) drawPart(t, "edge", 1, 0, w, h, r, u * 0.09, col.concat(0.9));
        if (bar) drawPart(t, "bar", 1, -w / 2 - extra / 2 + u * 0.55, u * 0.16, h - u * 0.7, u * 0.08, 0, col.concat(1));
    }
    function writeTag(t, tag, at, now) {
        var o = t.o, get = function (n) { return o.method(n).invoke(); };
        var max = get("get_maxHealth"), hp = get("get_syncedHealth"), form = String(get("get_monsterForm")).replace(/([a-z])([A-Z])/g, "$1 $2").toUpperCase(), was = tag.was || { at: at, t: now - 1 };
        var s = { hp: hp, left: max > 0 ? hp / max : 1, status: "", col: p.tagNameCol, speed: Math.hypot(at[0] - was.at[0], at[1] - was.at[1], at[2] - was.at[2]) / (now - was.t) * 1000 };
        if (get("get_isDie")) { s.status = "DEAD"; s.col = [0.65, 0.65, 0.7]; }
        else if (form !== "NONE") { s.status = form; s.col = [1, 0.6, 0.2]; }
        else if (get("get_isWanted")) { s.status = "WANTED"; s.col = [1, 0.35, 0.35]; }
        tag.was = { at: at, t: now };
        var text = __tagText(t.name, s, t.far, p);
        if (text !== tag.text || tag.font !== p.tagSize) {
            tag.text = text; tag.font = p.tagSize;
            tag.tmp.method("set_fontSize").invoke(p.tagSize);
            tag.tmp.method("set_text").invoke(Il2Cpp.string(text));
            tag.w = tag.tmp.method("get_preferredWidth").invoke(); tag.h = tag.tmp.method("get_preferredHeight").invoke();
        }
        depth(tag, p.tagWalls ? 8 : 4);
        backdrop(tag, (p.tagBarCol === "Health" ? __hpCol(s.left) : p.tagBarCol === "Status" ? s.col : p.tagNameCol).slice(0, 3));
    }
    function drawPlayer(t, tag, head) {
        if (!live(t.o)) return;
        var at = __part(t.o, "head"), now = Date.now();
        t.far = Math.hypot(at[0] - head[0], at[1] - head[1], at[2] - head[2]);
        if (now >= tag.next) { tag.next = now + 250 + Math.random() * 100; writeTag(t, tag, at, now); }   // new text makes the game rebuild its letters, so not every frame
        var s = Math.round((1 + p.tagGrow * Math.max(0, t.far / 4 - 1)) * 20) / 20, y = at[1] + p.tagHeight + (s - 1) * tag.h / 2;   // in small steps, or walking resizes it all the time
        tag.place.invoke([at[0], y, at[2]], __espTurn([at[0] - head[0], y - head[1], at[2] - head[2]]));
        if (s !== tag.size) { tag.size = s; tag.tf.method("set_localScale").invoke([s, s, s]); }
    }
    function dropTag(t) {
        try {
            if (__alive(t.go)) destroy.invoke(t.go);                 // takes the parts with it, but not what they're drawn with
            Object.keys(t.parts).forEach(function (k) { [t.parts[k].mesh, t.parts[k].mat].forEach(function (x) { if (__alive(x)) destroy.invoke(x); }); });
        } catch (e) { __modErr("esp label", e); }
        t.pins.forEach(function (x) { x.free(); });
    }
    function clear() { tags.forEach(dropTag); tags.clear(); shown = []; items.clear(); jobs = null; }

    // Fusion values throw until the object is live on the network
    function live(o) { return !o.field("Ptr").value.isNull(); }
    var mobNames = null;
    function mobName(data) {                                         // MobData or MonsterData -> "Bomber Flashbang"
        if (!mobNames) {
            mobNames = new Map();
            AC.class("AnimalCompany.MobID").fields.forEach(function (f) { if (f.isStatic) mobNames.set(f.value.handle.readU8(), f.name.replace(/([a-z])([A-Z])/g, "$1 $2")); });
        }
        return __ok(data) && mobNames.get(data.handle.add(data.class.field("mobID").offset).readU8()) || "monster";
    }
    function oreName(vein) {                                         // null = mined out
        var list = vein.field("_oreInstances").value;
        for (var i = 0; __ok(list) && i < list.length; i++) {
            var ore = list.get(i), data = __alive(ore) ? ore.method("get_oreData").invoke() : null;
            if (!__ok(data)) continue;
            var n = data.field("displayName").value;
            return __ok(n) && n.content || "ore";
        }
        return null;
    }
    function worthOf(o) { return live(o) && __ok(o.method("get_itemData").invoke()) ? o.method("get_sellValue").invoke() : 0; }
    // One pass looks at everything once, LOOK_PER_FRAME things a frame: a full map has hundreds of items, all of them in one
    // frame was a visible hitch. Prices are kept for a few seconds.
    function plan() {
        var jobs = [];
        var each = function (cls, fn) { __scan(cls).forEach(function (o) { jobs.push({ o: o, fn: fn }); }); };
        if (isOn("mob")) {
            each(AC.class("AnimalCompany.MobController"), function (o) { if (!o.field("_isDieLocal").value) add("mob", o, mobName(o.field("_mobData").value)); });
            each(AC.class("AnimalCompany.Monsters.Monster"), function (o) { if (!o.field("_isDeadLocal").value) add("mob", o, mobName(o.field("_data").value)); });
        }
        if (isOn("ore")) each(AC.class("AnimalCompany.OreVein"), function (o) { var n = oreName(o); if (n) add("ore", o, n); });
        if (isOn("player")) {
            var mine = NetPlayer.method("get_localPlayer").invoke();
            each(NetPlayer, function (o) {
                if (__ok(mine) && o.handle.equals(mine.handle) || !live(o)) return;
                var n = o.method("get_displayName").invoke();
                add("player", o, (__ok(n) ? n.content : "").replace(/<[^>]*>/g, "").trim() || "player");
            });
        }
        if (isOn("item") || isOn("price")) each(Item, lookAtItem);
        return jobs;
    }
    function add(kind, o, name, worth) {
        var at = posOf(o);
        found.push({ kind: kind, o: o, key: o.handle.toString(), name: name, worth: worth || 0, far: Math.hypot(at[0] - eye[0], at[1] - eye[1], at[2] - eye[2]) });
    }
    function lookAtItem(o) {
        var key = o.handle.toString(), it = items.get(key), now = Date.now();
        if (!it || now > it.until) {
            var s = o.method("get_itemID").invoke(), id = __ok(s) ? s.content : "";
            it = { id: id, name: id.replace(/^item_/, "").replace(/_/g, " "), worth: isOn("price") && id ? worthOf(o) : 0, until: id ? now + 3000 + Math.random() * 2000 : 0 };
        }
        if (!it.id) return;
        seen.set(key, it);
        var picked = isOn("item") && it.id === p.pickItem;
        if (picked || (isOn("price") && it.worth > 0 && it.worth >= Number(p.espMinPrice))) add(picked ? "item" : "price", o, it.name, isOn("price") ? it.worth : 0);
    }
    var LOOK_PER_FRAME = 10, jobs = null, found = [], seen = new Map(), items = new Map(), eye = [0, 0, 0];
    function hold(slot, list) {                                      // used over the next frames, so the GC has to know
        if (list.length) __hold(slot, Il2Cpp.array(UE.class("UnityEngine.Object"), list.map(function (t) { return t.o; })));
    }
    function look(head) {
        if (!jobs) {
            if (Date.now() < next) return;
            next = Date.now() + 500;
            jobs = plan(); found = []; seen = new Map(); eye = head;
            hold(257, jobs);
        }
        for (var n = LOOK_PER_FRAME; n > 0 && jobs.length; n--) {
            var j = jobs.pop();
            try { if (__alive(j.o)) j.fn(j.o); } catch (e) { __modErr("esp " + j.o.class.name, e); }
        }
        if (jobs.length) return;
        jobs = null; items = seen;
        shown = __espPick(found, p.espRange, Number(p.espMinPrice), CAP);
        hold(256, shown);
        var keep = new Set(shown.map(function (t) { return t.key; }));
        tags.forEach(function (t, key) { if (!keep.has(key)) { dropTag(t); tags.delete(key); } });
    }
    function draw(t, head) {
        var tag = tags.get(t.key);
        if (!__alive(t.o)) { if (tag) { dropTag(tag); tags.delete(t.key); } return; }
        if (!tag || !__alive(tag.go)) { if (tag) dropTag(tag); tag = makeTag(); tags.set(t.key, tag); }
        if (t.kind === "player") { drawPlayer(t, tag, head); return; }
        var at = posOf(t.o), up = LIFT[t.kind], d = [at[0] - head[0], at[1] + up - head[1], at[2] - head[2]];
        t.far = Math.hypot(d[0], d[1], d[2]);
        tag.place.invoke([at[0], at[1] + up, at[2]], __espTurn(d));
        var text = __espText(t), size = Math.max(0.5, t.far * 0.2);  // same size to the eye at any distance
        if (tag.kind !== t.kind) { tag.kind = t.kind; tag.tmp.method("set_color").invoke(ESP_COLOR[t.kind]); }
        if (tag.text !== text) { tag.text = text; tag.tmp.method("set_text").invoke(Il2Cpp.string(text)); }
        if (Math.abs(size - tag.size) > tag.size * 0.05) { tag.size = size; tag.tf.method("set_localScale").invoke([size, size, size]); }
    }
    var LIFT = { mob: 1, ore: 0.5, item: 0.25, price: 0.25 };
    function frame() {
        if (!anyOn()) return;
        var head = posOf(rigField.value.field("headCollider").value);
        try {
            look(head);
            var people = shown.filter(function (t) { return t.kind === "player"; }).length, rest = shown.length - people;   // they come first, and move every frame
            for (var i = 0; i < people; i++) draw(shown[i], head);
            for (var n = Math.min(PER_FRAME, rest); n > 0; n--) draw(shown[people + turn++ % rest], head);
        } catch (e) { __modErr("esp", e); }
    }
    return { name: "esp", buttons: buttons, frame: frame, rebind: function () { clear(); next = 0; }, changed: function () { }, pick: [] };
}

// ======================================================================= layout
// [module, original label, shown label]; A = accopy18, M = Misty, N = extras, E = ESP. A plain string starts a sub group.
// An object is a setting and goes into DEFS as is.
// Only rows listed here show up (Misty duplicates of accopy mods were cut).
var MIKEY_OPTS = [];         // filled from the goop_builds folder
var PICK_OPTS = { Item: [], Mob: [], Prefab: [], VFX: [], SFX: [], Boom: [], Song: [] };   // filled once the game is loaded
var LAYOUT = [
    ["Movement", [
        "Flying",
        { type: "int", key: "flySpeed", label: "Fly Speed", min: 1, max: 150, default: 25, desc: "for every fly mod below" },
        ["A", "uhh flying", "Fly (hold trigger, both = boost)"],
        ["A", "uhh flying2", "Fly 2 (hold B)"],
        ["A", "TFly", "Push Fly (trigger)"],
        ["A", "BFly", "Push Fly (B)"],
        ["M", "Fly", "Fist Fly (smooth)"],
        "Speed",
        { type: "float", key: "speedBoost", label: "Speed", min: 1, max: 10, default: 2, decimals: 1, desc: "times normal" },
        ["A", "Speed Boost", "Speed Boost"],
        { type: "float", key: "jumpPower", label: "Jump Power", min: 1, max: 10, default: 2, decimals: 1, desc: "times normal" },
        ["A", "Super Jump", "Super Jump"],
        ["A", "Endless Air Jumps", "Endless Air Jumps (swing hands)"],
        "Body",
        ["A", "noclip (click B)", "Noclip (press B)"],
        ["A", "platforms", "Platforms (grip)"],
        ["A", "Long Arms", "Long Arms"],
        ["A", "Longer Arms", "Longer Arms"],
        ["A", "Longerer Arms", "Even Longer Arms"],
        ["A", "Longererer Arms", "Longest Arms"],
        "Teleport Me",
        ["M", "Teleport Gun", "Teleport Gun (me)"],
        ["M", "Teleport to Spawn", "Spawn"],
        ["M", "Teleport to Lake", "Lake"],
        ["M", "Teleport to Sewers", "Sewers"],
        ["M", "Teleport to Moon", "Moon"],
        ["M", "Teleport to Water Tower", "Water Tower"],
        ["M", "Teleport to Skybox", "Skybox"],
        ["M", "Teleport to Void", "Void"],
        ["M", "Teleport Outside Of Jail", "Outside Jail"],
        ["M", "Teleport to Random Player", "Random Player"],
    ]],
    ["ESP", [
        "Name Tags",
        ["E", "Player ESP", "Name Tags"],
        { type: "select", needs: "E_Player_ESP", key: "tagLook", label: "Tag Style", options: ["Plate", "Plate + Bar", "Glass", "Outline", "Text Only"], default: "Plate + Bar" },
        { type: "select", needs: "E_Player_ESP", key: "tagBarCol", label: "Bar / Outline Colour", options: ["Health", "Status", "Name Colour"], default: "Health", desc: "health = green to red. status = dead, wanted or monster, else the name colour" },
        { type: "color", needs: "E_Player_ESP", key: "tagNameCol", label: "Name Colour", default: [1, 1, 1, 1], alpha: false },
        { type: "color", needs: "E_Player_ESP", key: "tagPlateCol", label: "Plate Colour", default: [0.05, 0.05, 0.08, 1], alpha: false },
        { type: "float", needs: "E_Player_ESP", key: "tagPlateA", label: "Plate Opacity", min: 0.05, max: 1, default: 0.65, decimals: 2 },
        { type: "float", needs: "E_Player_ESP", key: "tagRound", label: "Plate Corners", min: 0, max: 1, default: 0.6, decimals: 2, desc: "0 = square, 1 = a pill" },
        { type: "bool", needs: "E_Player_ESP", key: "tagStatus", label: "Show: Status", default: true, desc: "dead, wanted or playing a monster" },
        { type: "bool", needs: "E_Player_ESP", key: "tagHealth", label: "Show: Health", default: true },
        { type: "bool", needs: "E_Player_ESP", key: "tagDist", label: "Show: Distance", default: true },
        { type: "bool", needs: "E_Player_ESP", key: "tagSpeed", label: "Show: Speed", default: false },
        { type: "float", needs: "E_Player_ESP", key: "tagSize", label: "Tag Size", min: 0.5, max: 8, default: 2, decimals: 1 },
        { type: "float", needs: "E_Player_ESP", key: "tagHeight", label: "Tag Height", min: 0.2, max: 2, default: 0.6, decimals: 2, desc: "metres above their head" },
        { type: "float", needs: "E_Player_ESP", key: "tagGrow", label: "Grow With Distance", min: 0, max: 1, default: 0.3, decimals: 2, desc: "0 = real size, 1 = looks the same size however far away they are" },
        { type: "bool", needs: "E_Player_ESP", key: "tagWalls", label: "Tags Through Walls", default: true },
        "Through Walls",
        ["E", "Monster ESP", "Monsters"],
        ["E", "Ore ESP", "Ore Veins"],
        ["E", "Selected Item ESP", "Item Picked In Items"],
        { type: "int", key: "espRange", label: "Range (m)", min: 10, max: 300, default: 100 },
        "Prices",
        ["E", "Price Tags", "Price Tags"],
        { type: "select", key: "espMinPrice", label: "Only Worth At Least", options: ["1", "25", "50", "100", "250", "500", "1000", "2500", "5000"], default: "1", desc: "hides price tags on cheaper items" },
    ]],
    ["Self", [
        "Christmas",
        ["A", "Turn Me Into Santa", "Turn Me Into Santa"],
        ["A", "Santa Name", "Name: Santa Claus"],
        "Me",
        ["A", "Invisible Toggleable", "Invisible"],
        ["A", "invincible", "Invincible"],
        ["A", "Shield", "Shield (block stun / hits / knockback)"],
        ["A", "no red watch test", "Not Wanted"],
        ["A", "Always Talk On Watch", "Always Talk On Watch"],
        { type: "select", key: "monsterPick", label: "Monster", options: ["Farmer", "Animatronic Gorilla"], default: "Farmer" },
        ["A", "Be A Monster", "Be A Monster"],
        ["A", "Becoming: Selling Machine", "Become Selling Machine"],
        ["A", "unlock all", "Unlock All (vending)"],
        ["N", "Anti Grab", "Anti Grab (monster / harpoon)"],
        "Cosmetics",
        ["A", "Unlock All Cosmetics", "Unlock All Cosmetics"],
        ["A", "Keep My Cosmetics", "Keep My Cosmetics After Restart"],
        { type: "select", key: "lookSlot", label: "Outfit Slot", options: ["1", "2", "3", "4", "5"], default: "1" },
        ["A", "Save Outfit", "Save Outfit To Slot"],
        ["A", "Wear Saved Outfit", "Wear Outfit From Slot"],
        "Pets",
        ["A", "Unlock All Pets", "Unlock All Pets (keep on)"],
        ["A", "Summon Rare Pet", "Summon Random Mythic Pet"],
        "Name",
        { type: "text", key: "myName", label: "Name", default: "", desc: "up to 16 characters, then press Set Name" },
        ["A", "Set Typed Name", "Set Name"],
        ["A", "set name to hi", "Name: hi"],
        ["A", "set name to oxygen", "Name: oxygen real"],
        "Account",
        ["A", "set masterclient", "Make Me Master Client"],
        ["A", "Disconnect", "Disconnect"],
        ["M", "Dev Mode", "Dev Mode (watch)"],
    ]],
    ["Items", [
        { type: "select", key: "pickItem", label: "Selected Item", options: PICK_OPTS.Item },
        "Spawn",
        ["A", "Spawn Items", "Spawn Item (grip + B)"],
        ["A", "Spawn Items Gun", "Spawn Item Gun"],
        ["M", "Goop Fish Gun", "Goop Fish Gun"],
        ["A", "Item Spawn Delay: ", "Item Spawn Delay (cycle)"],
        "Spawn Bags",
        ["A", "Ammo Bag", "Ammo Bag (30)"],
        ["A", "Selected Item Bag", "Selected Item Bag (30)"],
        ["A", "Random Mega Bag", "Random Bag (30)"],
        ["A", "Spawn Ore Quiver", "Ore Bag (30)"],
        ["A", "Nested Wall Bag", "Nested Wall Bag (10 deep)"],
        "Held Item",
        ["A", "COMPLETELY Randomize Held Item", "Randomize Held (trigger)"],
        ["M", "randomize Held Item", "Randomize Held Once"],
        ["A", "random Held Item", "Cycle Held Look (grips)"],
        ["A", "Rainbow Held Item", "Cycle Held Color (grips)"],
        ["A", "Custom hue Held Item", "Held Hue (grips)"],
        ["A", "Custom saturation Held Item", "Held Saturation (grips)"],
        ["A", "Custom Scale Held Item", "Held Size (grips)"],
        ["A", "select current item in right hand", "Select Item In Right Hand"],
        ["A", "select last held items id", "Select Last Held Item"],
        ["A", "Log Held Item Modifiers", "Log Held Item Modifiers"],
        "All Items",
        ["A", "Rainbow All Items", "Cycle Color Of All (grips)"],
        ["A", "random All Items", "Cycle Look Of All (grips)"],
        ["A", "Huge All Items", "Huge All"],
        ["A", "All Items Grabbable", "Everything Grabbable"],
        ["A", "Arena Items Stay", "Arena Items Don't Despawn"],
        ["A", "Orbit Items Around You", "Orbit All Items"],
        ["A", "Orbit Selected Items", "Orbit Selected Item"],
        ["A", "Delete All Items (click twice)", "Delete All Items"],
        "Item Guns",
        ["A", "zero weight gun", "No Weight"],
        ["A", "heavy item gun", "Too Heavy To Move"],
        ["A", "max sell gun v2", "Max Sell Value"],
        ["A", "Item Inspector Gun", "Inspector (log)"],
        "Dupes",
        ["A", "Crossbow Dupe", "Crossbow Dupe"],
        ["A", "Stash Dupe", "Stash Dupe"],
        ["A", "Bag/Quiver Hooks", "Bag/Quiver Hooks (one-shot, costs fps)"],
        ["A", "Change Eject Dupe Amount", "Stash Dupe Amount (cycle)"],
        ["A", "Random Hand Duper", "Random Hand Duper (B)"],
    ]],
    ["Weapons", [
        "Gun Mods",
        ["A", "Infinite Ammo", "Infinite Ammo"],
        ["A", "Rapid Fire", "Rapid Fire"],
        ["A", "Rapid Fire Delay: ", "Rapid Fire Delay (cycle)"],
        ["A", "Inf Damage", "Infinite Damage"],
        ["A", "No Recoil", "No Recoil"],
        "Extra Guns",
        ["N", "Fire Gun", "Fire Gun (trigger)"],
        ["N", "Big Fire", "Big Fire (for fire gun)"],
        ["N", "Knockback Gun", "Knockback Gun (trigger)"],
        ["A", "activate grenade gun", "Pull Grenade Pin Gun"],
    ]],
    ["Launchers", [
        "Items",
        ["A", "random modifier item launcher (lauches your currently selected item in settings)", "Picked Item Launcher (B)"],
        ["A", "entirely randomized item launcher (launches literally random items)", "Random Item Launcher (B)"],
        ["A", "Snowball minigun (works))", "Snowball Minigun (grip + trigger)"],
        ["A", "Pee Mod", "Pee Mod"],
        ["A", "Pee Force: ", "Pee Force (cycle)"],
        ["A", "Pee Cooldown: ", "Pee Cooldown (cycle)"],
        ["M", "Kamehameha (Blue Bags)", "Kamehameha (blue bags)"],
        ["A", "quiver launcher", "Quiver Launcher"],
        "Right Grip + Trigger",
        ["A", "Rocket Launcher", "Rocket"],
        ["M", "Robot Dog RPG Fist", "Robot Dog (grip only)"],
        ["A", "boomspear", "Boomspear"],
        ["M", "Boomspear Fist", "Boomspear (left grip only)"],
        ["A", "egg", "Egg"],
        ["M", "Egg Fist", "Egg (both grips only)"],
        ["A", "flare", "Flare"],
        ["A", "Cycle Flare Delay", "Flare Delay (cycle)"],
        ["A", "car", "Buggy"],
        ["A", "crate", "Crate"],
        ["A", "Giant Rock Launcher", "Giant Rock"],
    ]],
    ["Goop", [
        "Mikeybox Builds",
        { type: "select", key: "mikeyPick", label: "Build", options: MIKEY_OPTS },
        ["A", "Spawn Mikeybox Build", "Spawn It"],
        ["A", "Stash Mikeybox Build", "Put It In Stash"],
        ["A", "Reload Mikeybox Builds", "Look For New Builds"],
        "Weapons",
        ["A", "Laser Gun", "Laser Gun"],
        ["A", "Laser Shotgun", "Laser Shotgun"],
        ["A", "Revolver Cluster", "Revolver Cluster"],
        ["A", "Drill Cluster", "Drill Cluster"],
        ["A", "Flame Cluster", "Flame Cluster"],
        ["A", "Laser Flying Machine", "Laser Flying Machine"],
        ["A", "Shotgun Cluster", "Shotgun Cluster"],
        ["A", "Insta Kill Lasers", "Insta Kill Lasers"],
        ["A", "Weightless Items", "No Weight (builds, bags, all items)"],
        "Flyers (turn on No Weight)",
        ["A", "Jet", "Jet"],
        ["A", "Fighter Jet", "Fighter Jet"],
        ["A", "UFO", "UFO"],
        ["A", "Jetpack Bundle", "Jetpack Bundle (one launch)"],
        "Brooms",
        ["A", "Flying Machine", "Flying Machine (5 brooms)"],
        ["A", "Rocket Broom", "Rocket Broom (9 brooms)"],
        ["A", "Strong Brooms", "Strong Brooms (3x)"],
        "Stash",
        ["A", "Stash Flying Machine", "Flying Machine To Stash"],
        ["A", "Stash Rocket Broom", "Rocket Broom To Stash"],
        ["A", "Stash Laser Gun", "Laser Gun To Stash"],
        ["A", "Stash Jet", "Jet To Stash"],
        ["A", "Stash Fighter Jet", "Fighter Jet To Stash"],
        ["A", "Stash UFO", "UFO To Stash"],
        ["A", "Stash Jetpack Bundle", "Jetpack Bundle To Stash"],
        ["A", "Stash Shotgun Cluster", "Shotgun Cluster To Stash"],
        ["A", "Stash Laser Shotgun", "Laser Shotgun To Stash"],
        ["A", "Stash Revolver Cluster", "Revolver Cluster To Stash"],
        ["A", "Stash Drill Cluster", "Drill Cluster To Stash"],
        ["A", "Stash Flame Cluster", "Flame Cluster To Stash"],
        ["A", "Stash Laser Flying Machine", "Laser Flying Machine To Stash"],
    ]],
    ["Money", [
        "Free Money",
        ["A", "Get 10M Cash", "Get 10M Cash"],
        ["A", "Get 1M Fishy", "Get 1M Fishy"],
        "Sell",
        ["A", "Loot Bag", "Money Bag (about 105k)"],
        ["A", "Fill Selling Machine", "Fill Selling Machine (3 bags)"],
        "Give To Others",
        { type: "int", key: "moneyGive", label: "Amount", min: 10000, max: 5000000, default: 1000000 },
        ["A", "Give Money Gun", "Give Money Gun"],
        ["N", "Money For Everyone", "Money For Everyone"],
    ]],
    ["Stash", [
        "Space",
        ["A", "Unlock All Stash", "Unlock All Stash"],
        "Fill",
        ["A", "Stash Money Bags", "Fill With Money Bags"],
        ["A", "Stash Best Weapons", "Add Best Weapons (24)"],
        ["A", "Stash Selected Item", "Fill With Selected Item"],
        "Backup",
        ["A", "Backup Stash", "Backup Stash"],
        ["A", "Restore Stash Backup", "Restore Backup"],
        ["A", "Undo Stash Change", "Undo Last Stash Change"],
        "Size",
        ["A", "Huge Stash", "Huge Stash"],
        ["A", "Tiny Stash", "Tiny Stash"],
        ["A", "Normal Size Stash", "Normal Size Stash"],
        "Delete",
        ["A", "Clear Stash", "Clear Stash (press twice)"],
    ]],
    ["Mobs", [
        { type: "select", key: "pickMob", label: "Selected Mob", options: PICK_OPTS.Mob },
        "Spawn",
        ["A", "Spawn Mob", "Spawn Mob (grip + B)"],
        ["A", "Spawn Mob Gun", "Spawn Mob Gun"],
        ["A", "spawn all mobs gun", "Spawn Every Mob Gun"],
        ["A", "Mob Spawn Delay: ", "Mob Spawn Delay (cycle)"],
        "Control",
        ["A", "Hold All Mobs", "Hold All Mobs"],
        ["A", "Orbit Monsters", "Orbit Mobs"],
        ["A", "Selected Mob Hand Follow", "Mob Follows Hand"],
        ["A", "Selected Mob Hand Follow Offset", "Mob Follows Hand (in front)"],
        "Stun / Remove",
        ["A", "Mob Stun Gun", "Mob Stun Gun"],
        ["A", "Stun All Mobs", "Stun All Mobs"],
        ["A", "kill all mobs", "Kill All Mobs"],
        ["A", "Delete All Mobs", "Delete All Mobs"],
        "Zombie Event",
        ["A", "start zombie", "Start Zombie Waves"],
        ["A", "end zombie", "End Zombie Waves"],
    ]],
    ["Prefabs", [
        { type: "select", key: "pickPrefab", label: "Selected Prefab", options: PICK_OPTS.Prefab },
        "Spawn",
        ["A", "Spawn Prefab", "Spawn Prefab"],
        ["A", "Prefab Gun", "Prefab Gun"],
        ["M", "Spawn InflatedBalloon", "Balloon Spam (grip + B)"],
        ["M", "Spawn InflatedHeartBalloon", "Heart Balloon Spam (grip + B)"],
        ["M", "Spawn ThunderController (lightning sounds)", "Thunder (lightning sounds)"],
        ["A", "Prefab Spawn Delay: ", "Prefab Spawn Delay (cycle)"],
        "Hand Follow",
        ["A", "Selected Prefab Hand Follow", "Selected Prefab"],
        ["A", "ChristmasBox Prefab Hand Follow", "Christmas Box"],
        ["A", "Vehicle Buggy Prefab Hand Follow", "Buggy"],
        ["A", "Selling Machine Prefab Hand Follow", "Selling Machine"],
        ["A", "GiantRock Prefab Hand Follow", "Giant Rock"],
        ["A", "moving selling machine", "Laser-Guided Selling Machine"],
        ["A", "moving currently selected prefab", "Laser-Guided Selected Prefab"],
        ["A", "Hold All Prefabs", "Hold Stack Of Picked Prefab"],
        "Orbits",
        ["A", "orbit test", "Selected Prefab Orbit (16)"],
        ["M", "Selling Machine Orbit", "Selling Machine Orbit (head)"],
        ["M", "Christmas Box Orbit", "Christmas Box Orbit (head)"],
        "Builds",
        ["M", "Dyson Sphere Christmas Boxes", "Dyson Sphere"],
        ["M", "ChristmasBox Dome self", "Christmas Box Dome (170)"],
        ["M", "Spiral Christmas Boxes", "Christmas Box Spiral"],
        ["M", "Spiral Selling Machines", "Selling Machine Spiral"],
        ["M", "Christmas Box Chain", "Christmas Box Chain"],
        ["M", "Floating Christmas Box", "Floating Christmas Box"],
        ["M", "Floating Selling Machine", "Floating Selling Machine"],
        "Giant",
        ["M", "Spawn Giant Christmas Box", "Giant Christmas Box"],
        ["M", "Christmas Size +", "Christmas Box Size +"],
        ["M", "Christmas Size -", "Christmas Box Size -"],
        ["M", "Spawn Giant Selling Machine", "Giant Selling Machine"],
        ["M", "Machine Size +", "Machine Size +"],
        ["M", "Machine Size -", "Machine Size -"],
        "Text",
        { type: "text", key: "airText", label: "Text", default: "HI", desc: "letters, numbers and ! ? . - (about 16 letters, 150 pieces)" },
        { type: "int", key: "airTextSize", label: "Letter Height (cm)", min: 40, max: 250, default: 100 },
        { type: "int", key: "airTextDist", label: "Distance (m)", min: 1, max: 15, default: 4 },
        { type: "select", key: "airTextPiece", label: "Made Of", options: ["D20", "Heart Chunk", "Selected Prefab"], default: "D20", desc: "dice and hearts stay up. Selected Prefab is the one picked at the top of Prefabs, some of those delete themselves" },
        ["A", "Write Prefab Text", "Write Text"],
        ["A", "Delete Prefab Text", "Delete Text"],
        "Cleanup",
        ["A", "delete all prefabs", "Delete All Prefabs (staged)"],
        ["A", "Delete Active Prefab List", "Delete Selected Prefab Type"],
        ["A", "Delete Batch Size: ", "Delete Batch Size (cycle)"],
    ]],
    ["Player Guns", [
        "Be Nice",
        ["A", "Present Gun", "Christmas Present"],
        ["A", "Treat Gun", "Christmas Treats"],
        ["A", "Santa Sack Gun", "Full Santa Sack"],
        ["A", "Christmas Lights Gun", "Christmas Lights"],
        ["A", "Confetti Gun", "Confetti And Hearts"],
        ["A", "Heal Gun", "Heal"],
        ["A", "Speed Boost Gun", "Speed Boost"],
        ["A", "Heart Eyes Gun", "Heart Eyes"],
        "Teleport",
        ["A", "TP ALL Gun", "Everyone To Pointer"],
        ["M", "Telekinesis Gun", "Telekinesis (drag player)"],
        ["M", "Teleport to Jail Gun", "Send To Jail"],
        ["A", "Teleport To Spawn [Gun]", "Send To Spawn"],
        ["A", "Teleport To Lake [Gun]", "Send To Lake"],
        ["A", "Teleport To Above Water [Gun]", "Send Above Water"],
        ["A", "Teleport To Sewers [Gun]", "Send To Sewers"],
        ["A", "Teleport To Moon [Gun]", "Send To Moon"],
        ["A", "Teleport To WaterTower [Gun]", "Send To Water Tower"],
        ["M", "TP Gun [Skybox]", "Send To Skybox"],
        ["M", "TP Gun [Void]", "Send To Void"],
        "Hurt / Kick",
        ["A", "instakill gun", "Instakill"],
        ["A", "Disintegrate Gun", "Disintegrate"],
        ["A", "fling gun", "Fling"],
        ["A", "Kick Gun", "Kick"],
        ["M", "Trap Player", "Trap In Selling Machines"],
        "Effects",
        ["A", "apply all buffs gun", "Give Buff"],
        ["A", "Stinky Gun", "Stinky"],
        ["A", "rainbow player gun", "Rainbow"],
        ["M", "Color Gun", "Random Color"],
        ["M", "Spaz Color Gun", "Spaz Colors"],
        ["A", "Shrink Ray Gun", "Shrink Ray Gun"],
        ["A", "Wet Gun", "Wet Gun"],
        ["A", "Tomato Splat Gun", "Tomato Splat Gun"],
        ["A", "Voodoo Prick Gun", "Voodoo Prick Gun"],
        "Launch",
        ["A", "Launch Player Gun", "Launch Player Gun"],
        ["A", "Trampoline Bounce Gun", "Trampoline Bounce Gun"],
        ["A", "Yeet Board Gun", "Yeet Board Gun"],
    ]],
    ["Everyone", [
        "Teleport Everyone",
        ["M", "Teleport All to Me", "To Me"],
        ["M", "Teleport Random Player", "Random Player To Me"],
        ["A", "Teleport To Spawn [All]", "Spawn"],
        ["A", "Teleport To Lake [All]", "Lake"],
        ["A", "Teleport To Above Water [All]", "Above Water"],
        ["A", "Teleport To Sewers [All]", "Sewers"],
        ["A", "Teleport To Moon [All]", "Moon"],
        ["A", "Teleport To Water Tower [All]", "Water Tower"],
        ["M", "Teleport Everyone to Skybox", "Skybox"],
        ["M", "Teleport Everyone to Void", "Void"],
        ["M", "Teleport All to Jail", "Jail"],
        "Trolls",
        ["A", "Orbit Players", "Orbit Players"],
        ["A", "Mass Stun Everyone", "Stun Everyone"],
        ["A", "Drop Everyone's Items", "Drop Everyone's Items"],
        ["A", "Night Alarm", "Night Alarm (all watches)"],
        ["M", "Rainbow All Players", "Rainbow Everyone"],
        ["M", "Spam Rainbow All", "Spam Rainbow Everyone"],
        ["M", "Kick All", "Kick All (grip + trigger)"],
        ["N", "Release All Drags", "Release All Drags"],
    ]],
    ["Whitelist", [
        "List",
        ["A", "Whitelist gun", "Whitelist Gun (toggle)"],
        ["A", "Whitelist All Players", "Whitelist Everyone"],
        ["A", "Unwhitelist all", "Clear Whitelist"],
        "Platforms (grip)",
        ["A", "Whitelist Planks", "Planks (each hand)"],
        "Guns (right grip + trigger)",
        ["A", "Whitelist Teleport Gun", "Teleport Gun (them)"],
        ["A", "Whitelist Explosion Gun", "Explosion Gun (picked Boom)"],
        ["A", "Whitelist Fire Gun", "Fire Gun"],
        ["A", "Whitelist Fling Gun", "Fling Gun"],
        ["A", "Whitelist Rainbow Gun", "Rainbow Gun"],
        ["A", "Whitelist Shrink Gun", "Shrink Ray Gun"],
        ["A", "Whitelist Mob Stun Gun", "Mob Stun Gun"],
        ["A", "Whitelist Item Gun", "Spawn Picked Item Gun"],
        ["A", "Whitelist Mob Gun", "Spawn Picked Mob Gun"],
        "Powers (fist)",
        ["A", "Whitelist Fly (thumb)", "Fly (thumb)"],
        { type: "int", key: "wlFlySpeed", label: "Their Fly Speed", min: 1, max: 150, default: 20 },
        ["A", "Whitelist Hand RPG", "Rocket"],
        ["A", "Whitelist Hand Flare", "Flare"],
        ["A", "Whitelist Hand Car", "Car"],
        ["A", "Whitelist Hand Crate", "Crate"],
        ["A", "Whitelist Hand Suitcase", "Suitcase"],
        ["A", "Whitelist Hand Bomb", "Bomb"],
        ["A", "Whitelist Hand Egg", "Egg"],
        ["A", "Whitelist Hand Balloon", "Balloon"],
        ["A", "Whitelist Hand Giveaway", "Giveaway"],
        ["A", "Whitelist Disintegrate", "Disintegrate (thumb)"],
        ["A", "Whitelist: Orbit Test", "Prefab Orbit"],
    ]],
    ["Effects", [
        "Visual",
        { type: "select", key: "pickVFX", label: "Selected VFX", options: PICK_OPTS.VFX },
        ["A", "VFX gun", "VFX Gun"],
        ["A", "spawn VFX at hand boi", "VFX At Hand (grip + B)"],
        "Sound",
        { type: "select", key: "pickSFX", label: "Selected SFX", options: PICK_OPTS.SFX },
        ["A", "SFX gun", "SFX Gun"],
        ["A", "sfx", "SFX At Hand (grip + B)"],
        "Explosions",
        { type: "select", key: "pickBoom", label: "Selected Boom", options: PICK_OPTS.Boom },
        ["A", "Real Explosion Gun", "Explosion Gun (picked Boom)"],
        ["A", "Extinguish Near Me", "Extinguish Near Me"],
        ["A", "Lightning Strike", "Lightning Strike"],
    ]],
    ["World", [
        "Map",
        ["A", "unlock/use all doors or machines", "Unlock All Doors / Machines"],
        ["A", "Explode Shop Machine", "Explode Shop"],
        ["A", "Thick Reactor Fog", "Thick Reactor Fog"],
        ["A", "Flip Gravity", "Flip Gravity (Escher)"],
        ["A", "Bad News", "Newsroom Bad News"],
        ["A", "Claim Narrator Mic", "Claim Narrator Mic"],
        ["A", "Yeet Board: My Name", "Yeet Board: Show My Name"],
        "Object Guns",
        ["A", "Push Gun", "Push Gun"],
        ["A", "Wireframe Gun", "Wireframe Gun"],
        ["A", "haunted house light thingy gun", "Haunted Light Flicker Gun"],
        ["A", "pop balloon gun idk", "Pop Balloon Gun"],
        ["A", "make ore spit out 255 ores", "Ore Vein x255 Gun"],
        "Music",
        { type: "select", key: "pickSong", label: "Selected Song", options: PICK_OPTS.Song },
        ["A", "Play Selected Song", "Jukebox: Play Picked Song"],
        ["A", "Jukebox Volume Up", "Jukebox Volume +"],
        ["A", "Jukebox Volume Down", "Jukebox Volume -"],
        ["A", "enable all boomboxes", "Toggle All Boomboxes"],
    ]],
    ["Soundboard", [
        ["A", "Sound: ", "Next Sound"],
        ["A", "Play Selected Sound", "Play (only you hear it)"],
        ["A", "Stop Sound", "Stop"],
        ["A", "Refresh Sound Folder", "Refresh Folder"],
    ]],
    ["Debug / Dumps", [
        ["M", "Log My Position", "Log My Position"],
        "Name Dumps",
        ["A", "Dump Item Names", "Items"],
        ["A", "Dump Prefab Names", "Prefabs"],
        ["A", "Dump Mob Names", "Mobs"],
        ["A", "Dump All Names", "All Names"],
        ["A", "Dump VFX Names", "VFX"],
        ["A", "Dump SFX Names", "SFX"],
        ["A", "Dump Live Items", "Live Items"],
        ["A", "Dump Live Prefabs", "Live Prefabs"],
        ["A", "Dump All Live Images", "Live Textures"],
        "Class Dumps",
        ["A", "Dump Container Methods", "Container Methods"],
        ["A", "Dump Spawn/FX Methods", "Spawn / FX Methods"],
        ["A", "Dump All Classes", "All Classes (laggy)"],
        ["A", "Global Dump", "Global Dump"],
        ["A", "dump to files folder (Android/data/com.Sunday.Taggers/files/", "Dump To Files Folder"],
        ["A", "organized dump", "Dump Per Namespace"],
        ["A", "Dump All RPCs", "All RPCs"],
        ["A", "NUCLEAR: Dump All Items", "Save Items To File"],
        ["A", "NUCLEAR: Dump All RPCs", "Save RPCs To File"],
        ["A", "NUCLEAR: Dump All Mobs", "Save Mobs To File"],
    ]],
];

var TOGGLES = {"A|Santa Name": 1, "A|Present Gun": 1, "A|Treat Gun": 1, "A|Santa Sack Gun": 1, "A|Christmas Lights Gun": 1, "A|Confetti Gun": 1, "A|Heal Gun": 1, "A|Speed Boost Gun": 1, "A|Heart Eyes Gun": 1, "E|Monster ESP": 1, "E|Player ESP": 1, "E|Ore ESP": 1, "E|Selected Item ESP": 1, "E|Price Tags": 1, "A|Keep My Cosmetics": 1, "A|Always Talk On Watch": 1, "A|Be A Monster": 1, "A|Give Money Gun": 1, "A|Speed Boost": 1, "A|Super Jump": 1, "A|Endless Air Jumps": 1, "A|Weightless Items": 1, "A|Insta Kill Lasers": 1, "A|Whitelist Planks": 1, "A|Whitelist Teleport Gun": 1, "A|Whitelist Explosion Gun": 1, "A|Whitelist Fire Gun": 1, "A|Whitelist Fling Gun": 1, "A|Whitelist Rainbow Gun": 1, "A|Whitelist Shrink Gun": 1, "A|Whitelist Mob Stun Gun": 1, "A|Whitelist Item Gun": 1, "A|Whitelist Mob Gun": 1, "A|Unlock All Pets": 1, "A|Strong Brooms": 1, "A|uhh flying": 1, "A|uhh flying2": 1, "A|TFly": 1, "A|BFly": 1, "M|Fly": 1, "A|noclip (click B)": 1, "A|platforms": 1, "A|Long Arms": 1, "A|Longer Arms": 1, "A|Longerer Arms": 1, "A|Longererer Arms": 1, "M|Teleport Gun": 1, "A|Invisible Toggleable": 1, "A|invincible": 1, "A|no red watch test": 1, "A|Becoming: Selling Machine": 1, "A|unlock all": 1, "A|Unlock All Cosmetics": 1, "A|set name to hi": 1, "A|set name to oxygen": 1, "M|Dev Mode": 1, "A|Orbit Players": 1, "A|Mass Stun Everyone": 1, "A|Drop Everyone's Items": 1, "M|Spam Rainbow All": 1, "M|Kick All": 1, "A|TP ALL Gun": 1, "M|Telekinesis Gun": 1, "M|Teleport to Jail Gun": 1, "A|Teleport To Spawn [Gun]": 1, "A|Teleport To Lake [Gun]": 1, "A|Teleport To Above Water [Gun]": 1, "A|Teleport To Sewers [Gun]": 1, "A|Teleport To Moon [Gun]": 1, "A|Teleport To WaterTower [Gun]": 1, "M|TP Gun [Skybox]": 1, "M|TP Gun [Void]": 1, "A|instakill gun": 1, "A|Disintegrate Gun": 1, "A|fling gun": 1, "A|Kick Gun": 1, "M|Trap Player": 1, "A|apply all buffs gun": 1, "A|Stinky Gun": 1, "A|rainbow player gun": 1, "M|Color Gun": 1, "M|Spaz Color Gun": 1, "N|Fire Gun": 1, "N|Big Fire": 1, "N|Knockback Gun": 1, "N|Anti Grab": 1, "A|Shield": 1, "A|Arena Items Stay": 1, "A|Infinite Ammo": 1, "A|Rapid Fire": 1, "A|Inf Damage": 1, "A|No Recoil": 1, "A|activate grenade gun": 1, "A|COMPLETELY Randomize Held Item": 1, "A|random Held Item": 1, "A|Rainbow Held Item": 1, "A|Custom hue Held Item": 1, "A|Custom saturation Held Item": 1, "A|Custom Scale Held Item": 1, "A|Rainbow All Items": 1, "A|random All Items": 1, "A|Huge All Items": 1, "A|All Items Grabbable": 1, "A|Orbit Items Around You": 1, "A|Orbit Selected Items": 1, "A|zero weight gun": 1, "A|heavy item gun": 1, "A|max sell gun v2": 1, "A|Item Inspector Gun": 1, "A|Crossbow Dupe": 1, "A|Stash Dupe": 1, "A|Random Hand Duper": 1, "A|Spawn Items": 1, "A|Spawn Items Gun": 1, "M|Goop Fish Gun": 1, "A|random modifier item launcher (lauches your currently selected item in settings)": 1, "A|entirely randomized item launcher (launches literally random items)": 1, "A|Snowball minigun (works))": 1, "A|Pee Mod": 1, "M|Kamehameha (Blue Bags)": 1, "A|quiver launcher": 1, "A|Rocket Launcher": 1, "M|Robot Dog RPG Fist": 1, "A|boomspear": 1, "M|Boomspear Fist": 1, "A|egg": 1, "M|Egg Fist": 1, "A|flare": 1, "A|car": 1, "A|crate": 1, "A|Giant Rock Launcher": 1, "A|Spawn Mob": 1, "A|Spawn Mob Gun": 1, "A|spawn all mobs gun": 1, "A|Hold All Mobs": 1, "A|Orbit Monsters": 1, "A|Selected Mob Hand Follow": 1, "A|Selected Mob Hand Follow Offset": 1, "A|Prefab Gun": 1, "M|Spawn InflatedBalloon": 1, "M|Spawn InflatedHeartBalloon": 1, "M|Spawn ThunderController (lightning sounds)": 1, "A|Selected Prefab Hand Follow": 1, "A|ChristmasBox Prefab Hand Follow": 1, "A|Vehicle Buggy Prefab Hand Follow": 1, "A|Selling Machine Prefab Hand Follow": 1, "A|GiantRock Prefab Hand Follow": 1, "A|moving selling machine": 1, "A|moving currently selected prefab": 1, "A|Hold All Prefabs": 1, "A|orbit test": 1, "M|Selling Machine Orbit": 1, "M|Christmas Box Orbit": 1, "M|Dyson Sphere Christmas Boxes": 1, "M|ChristmasBox Dome self": 1, "M|Spiral Christmas Boxes": 1, "M|Spiral Selling Machines": 1, "M|Christmas Box Chain": 1, "M|Floating Christmas Box": 1, "M|Floating Selling Machine": 1, "M|Spawn Giant Christmas Box": 1, "M|Spawn Giant Selling Machine": 1, "A|haunted house light thingy gun": 1, "A|pop balloon gun idk": 1, "A|make ore spit out 255 ores": 1, "A|VFX gun": 1, "A|spawn VFX at hand boi": 1, "A|SFX gun": 1, "A|sfx": 1, "A|Real Explosion Gun": 1, "A|Shrink Ray Gun": 1, "A|Launch Player Gun": 1, "A|Trampoline Bounce Gun": 1, "A|Wet Gun": 1, "A|Tomato Splat Gun": 1, "A|Voodoo Prick Gun": 1, "A|Yeet Board Gun": 1, "A|Push Gun": 1, "A|Wireframe Gun": 1, "A|Mob Stun Gun": 1, "A|Thick Reactor Fog": 1, "A|Bad News": 1, "A|Whitelist gun": 1, "A|Whitelist Fly (thumb)": 1, "A|Whitelist Hand RPG": 1, "A|Whitelist Hand Flare": 1, "A|Whitelist Hand Car": 1, "A|Whitelist Hand Crate": 1, "A|Whitelist Hand Suitcase": 1, "A|Whitelist Hand Bomb": 1, "A|Whitelist Hand Egg": 1, "A|Whitelist Hand Balloon": 1, "A|Whitelist Hand Giveaway": 1, "A|Whitelist Disintegrate": 1, "A|Whitelist: Orbit Test": 1};

// ======================================================================= plugin shell
// Drawn by the menu itself from props (like gorilla_tag.js): one collapsible section per category.
var MISTY_SKIP = /^(Inf Ammo |Backpack Dupe$|Stash Allow Moves$|Stash QOL Fix$|Arena No Despawn$|Put Item Anywhere$)/;
var rigField = null, rigHandle = null;
var mods = {}, started = false, startErr = "", nextTry = 0;
var ROWS = [];            // { mod: "A"|"M", text, key, tog, bt (after start), last }
var pickLast = {};

var DEFS = [
    { type: "button", key: "allOff", label: "Turn Everything Off", onClick: function () { allOff(); } },
];
var KEYS = {};               // saved toggles and binds go by the mod's name, so moving a row never changes what they point at
LAYOUT.forEach(function (c) {
    DEFS.push({ type: "label", label: c[0], section: true });
    c[1].forEach(function (e) {
        if (typeof e === "string") { DEFS.push({ type: "label", label: e }); return; }
        if (!Array.isArray(e)) { DEFS.push(e); return; }         // a plain setting, not a mod
        if (e[0] === "M" && MISTY_SKIP.test(e[1])) return;
        var key = e[0] + "_" + e[1].replace(/[^A-Za-z0-9]+/g, "_");
        KEYS[key] = (KEYS[key] || 0) + 1;
        if (KEYS[key] > 1) key += "_" + KEYS[key];
        var row = { mod: e[0], text: e[1], key: key, tog: !!TOGGLES[e[0] + "|" + e[1]], bt: null, last: false };
        ROWS.push(row);
        if (row.tog) DEFS.push({ type: "bool", key: row.key, label: e[2], default: false });
        else DEFS.push({ type: "button", key: row.key, label: e[2], onClick: function () { if (row.bt) press(mods[row.mod], row.bt); else __note("still loading, wait for your player to spawn"); } });
    });
});
var p = props(DEFS);

function start() {
    var Loco = Il2Cpp.domain.assembly("AnimalCompany").image.class("AnimalCompany.GorillaLocomotion");
    rigField = Loco.field("<Instance>k__BackingField");
    var inst = rigField.value;
    if (!__alive(inst)) return false;
    rigHandle = inst.handle;
    try { mods.A = __modAccopy()(); } catch (e) { startErr += "accopy18: " + e + "\n"; log("accopy18 init failed: " + e + "\n" + (e.stack || "")); }
    try { mods.N = __modExtra(); } catch (e) { startErr += "extra: " + e + "\n"; log("extra init failed: " + e); }
    try { mods.E = __modEsp(); } catch (e) { startErr += "esp: " + e + "\n"; log("esp init failed: " + e); }
    try { mods.M = __modMisty()(); } catch (e) { startErr += "misty: " + e + "\n"; log("misty init failed: " + e + "\n" + (e.stack || "")); }
    // bind rows to the real buttons; the same label twice in one module binds in order
    var used = new Set();
    ROWS.forEach(function (r) {
        var m = mods[r.mod]; if (!m) return;
        for (var ci = 1; ci < m.buttons.length && !r.bt; ci++)
            r.bt = m.buttons[ci].find(function (b) { return (/: $/.test(r.text) ? b.buttonText.indexOf(r.text) === 0 : b.buttonText === r.text) && !used.has(b); }) || null;
        if (r.bt) used.add(r.bt);
    });
    if (mods.A) mods.A.pick.forEach(function (pk) {
        var o = PICK_OPTS[pk.label]; if (!o) return;
        o.length = 0; pk.list.forEach(function (x) { o.push(String(x)); });
    });
    ROWS.forEach(function (r) {
        if (!r.bt) log("no button behind: " + r.text);
        else if (!!r.bt.isTogglable !== r.tog) log("TOGGLES is wrong for: " + r.text);
    });
    log("ready: " + ROWS.filter(function (r) { return r.bt; }).length + " / " + ROWS.length + " mods bound");
    return true;
}

function press(m, bt) {
    if (bt.isTogglable) {
        bt.enabled = !bt.enabled;
        m.changed();
        try { if (bt.enabled) { if (bt.enableMethod) bt.enableMethod(); } else if (bt.disableMethod) bt.disableMethod(); }
        catch (e) { log(bt.buttonText + ": " + e); }
        if (bt.toolTip) __note((bt.enabled ? "[ON] " : "[OFF] ") + bt.toolTip);
    } else {
        try { if (bt.method) bt.method(); } catch (e) { log(bt.buttonText + ": " + e); }
        if (bt.toolTip) __note(bt.toolTip);
    }
}
function allOff() {
    Object.keys(mods).forEach(function (k) {
        var m = mods[k];
        m.buttons.forEach(function (row) { row.forEach(function (bt) {
            if (bt.isTogglable && bt.enabled) { bt.enabled = false; try { if (bt.disableMethod) bt.disableMethod(); } catch (_) { } }
        }); });
        try { m.changed(); } catch (_) { }
    });
    ROWS.forEach(function (r) { if (r.tog) { p[r.key] = false; r.last = false; } });
}

// checkbox <-> button state: a click on the checkbox presses the mod; a mod that turns itself off unticks the box
function syncToggles() {
    ROWS.forEach(function (r) {
        if (!r.tog || !r.bt) return;
        var want = !!p[r.key];
        if (want !== r.last) { r.last = want; if (want !== !!r.bt.enabled) press(mods[r.mod], r.bt); }
        else if (!!r.bt.enabled !== want) { p[r.key] = r.last = !!r.bt.enabled; }
    });
}
function syncPicks() {
    if (!mods.A) return;
    mods.A.pick.forEach(function (pk) {
        var key = "pick" + pk.label; if (!PICK_OPTS[pk.label] || !pk.list.length) return;
        var shown = PICK_OPTS[pk.label].indexOf(p[key]), cur = pk.get();
        if (shown >= 0 && shown !== pickLast[key]) { pickLast[key] = shown; if (shown !== cur) pk.set(shown); }
        else if (cur !== shown && cur >= 0 && cur < pk.list.length) { p[key] = String(pk.list[cur]); pickLast[key] = PICK_OPTS[pk.label].indexOf(p[key]); }
    });
}

onFrame(function () {
    if (!started) {
        var now = Date.now();
        if (now < nextTry) return;
        nextTry = now + 2000;
        try { started = start(); } catch (e) { startErr = String(e); }
        return;
    }
    // map / room changes destroy the player rig: wait for the new one, then point the mods at it
    var rig = rigField.value;
    if (!__alive(rig)) return;
    if (!rig.handle.equals(rigHandle)) {
        rigHandle = rig.handle;
        __dropScans();
        for (var r in mods) if (mods[r].rebind) try { mods[r].rebind(rig); } catch (e) { log("rebind " + r + ": " + e); }
    }
    try { syncToggles(); syncPicks(); } catch (e) { }
    for (var k in mods) { try { mods[k].frame(); } catch (e) { } }
    try { __gunEnd(); } catch (e) { __modErr("gun", e); }
});

// label of each toggle row, for the active list
var LABELS = {};
DEFS.forEach(function (d) { if (d.type === "bool") LABELS[d.key] = d.label; });
tab(function (ui) {
    if (startErr) ui.text(startErr);
    if (!started) { (ui.spinner || ui.textDisabled)("waiting for your player to load..."); return; }
    // menus up to v1.14 have none of the newer widgets: plain buttons instead of chips, the speed sliders in the tabs instead of knobs
    var chips = ui.chips || function (label, r, items, opts) {
        var one = opts && opts.multi === false, hit = -1;
        ui.text(label.split("##")[0]);
        items.forEach(function (s, i) {
            if (i % 3) ui.sameLine();
            if (ui.button(((one ? r.v === i : r.v.indexOf(i) >= 0) ? "[on] " : "") + s + "##" + label + i)) hit = i;
        });
        if (hit >= 0) r.v = one ? hit : r.v.indexOf(hit) >= 0 ? r.v.filter(function (x) { return x !== hit; }) : r.v.concat(hit);
        return hit >= 0;
    };
    var all = function (list) { return list.map(function (x, i) { return i; }); };
    var on = ROWS.filter(function (r) { return r.tog && r.bt && r.bt.enabled; });
    if (on.length) {
        var picked = { v: all(on) };
        if (chips("Mods on (click one to turn it off)##on", picked, on.map(function (r) { return LABELS[r.key]; })))
            on.forEach(function (r, i) { if (picked.v.indexOf(i) < 0) p[r.key] = false; });   // syncToggles presses it next frame
    } else ui.textDisabled("no mods on");
    if (ui.knob) [["Fly Speed", "flySpeed"], ["Their Fly Speed", "wlFlySpeed"]].forEach(function (k, i) {
        var speed = { v: p[k[1]] };
        if (i) ui.sameLine();
        if (ui.knob(k[0] + "##knob", speed, 1, 150, 0)) p[k[1]] = speed.v;
    });
    if (ui.gauge) {                                                  // gauge and playerCard came a bit later than knob and chips
        var v = null;
        try { v = ui.read3(rigField.value.field("_playerRigidBody").value.method("get_linearVelocity").invoke()); } catch (e) { }
        if (v) { ui.sameLine(); ui.gauge("Your Speed", Math.hypot(v[0], v[1], v[2]), 0, 40, { unit: "m/s" }); }
    }
    if (MIKEY_OPTS.length) {
        var build = { v: MIKEY_OPTS.indexOf(p.mikeyPick) };
        if (chips("Mikeybox build##mikey", build, MIKEY_OPTS, { multi: false })) p.mikeyPick = MIKEY_OPTS[build.v];
        ["Spawn Mikeybox Build", "Stash Mikeybox Build"].forEach(function (name, i) {
            if (i) ui.sameLine();
            if (ui.button((i ? "Put It In Stash" : "Spawn It") + "##mikey" + i)) press(mods.A, ROWS.find(function (r) { return r.text === name; }).bt);
        });
    }
    var wl = mods.A && mods.A.wl; if (!wl) return;
    var lobby = wl.lobby(), left = [];
    wl.names.forEach(function (name, id) { if (!lobby.some(function (x) { return x.id === id; })) left.push(name); });
    if (lobby.length && ui.playerCard) {
        ui.text("Whitelist");
        lobby.forEach(function (x) {
            var has = wl.names.has(x.id);
            if (ui.playerCard(x.name + "##wl" + x.id, { sub: x.far >= 0 ? Math.round(x.far) + " m away" : "", tag: has ? "whitelisted" : "" }, [has ? "Remove" : "Whitelist"]) === 0) wl.toggle(x.id);
        });
    } else if (lobby.length) {
        var ok = { v: all(lobby).filter(function (i) { return wl.names.has(lobby[i].id); }) }, was = ok.v;
        if (chips("Whitelist (click a player to add or remove them)##wl", ok, lobby.map(function (x) { return x.name; })))
            lobby.forEach(function (x, i) { if ((ok.v.indexOf(i) < 0) !== (was.indexOf(i) < 0)) wl.toggle(x.id); });
    } else ui.textDisabled("whitelist: nobody else is here");
    if (left.length) ui.textDisabled("whitelisted but left: " + left.join(", "));
});

onDisable(allOff);

log("loaded, starts when your player spawns");

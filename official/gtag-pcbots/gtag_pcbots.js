// game: com.PEPSI, beetlemods.somerandomgameidk, com.Leo.Agora, ORIGINAL.GTAG, ORIGINAL.GTAG.MOD, ORIGINAL.GTAG.COMP, com.MobyStudios.StarSeedTag, com.karma.funmonkehorror, com.jukeboystudios.bananataggersv1, com.ProjectApexv5.ProjectApexv5, nkhhi.gorillatag, com.antifridaroot.antiverityroot, com.HyperGamesLLC.HypersGTH, com.BBLDestroyer77.DiddybludHorrorV2, com.ZoomTagge.ZoomTaggers, com.LuckTaggers.Tricksy, com.sillygames.gorillaroomremastered, com.blitz.tag, com.Milk.CCL.IresTag, com.prismtag, com.FreakyRat.ogcloudy, com.ogtaggersv2, com.givemecredslikeagoodboy.yooahhbettagivemecreds
// gtag_pcbots.js - PC-hosted bots for Gorilla Tag copies, controlled from the headset (v1.2).
//
// The bots run on the PC (~/Mods/pcbots, start it with ./run.sh): each one is its own Photon client with its own
// PlayFab account (custom id + "_pc_bot", "_pc_bot2", ...), so the headset pays nothing for them. This plugin only:
//   * tells the PC what the game is (Photon app id / version / region / auth, PlayFab title, your room, your rig's
//     prefab and view ids, the voice setup) and where you are (10 Hz),
//   * relays your commands (spawn, formation, looks, replay, soundboard, tracker) and shows the bots' status.
// Your movement is NOT streamed from here: the first PC bot in the room receives your rig updates from Photon like
// any player and every bot resends them with its own ids and formation offset. The bots follow you between rooms.
//
// Link: the PC program runs `adb reverse tcp:8791 tcp:8791`, so this connects to 127.0.0.1:8791 (USB or wireless adb).
// Without adb, start pcbots with --lan and put the PC's address in PC Address.
//
// The bots count against the copy's Photon app like real players (small copies on the free plan: ~20 online in the
// whole game). As master, Raise Room Limit lets them past the room's max players; your own GorillaNot room size is
// raised with it (that was the kick past 11).

var X = ui.read3;
var input = ui.input;
var DANCE_MOVES = ["Bounce", "Spin", "Sway", "Stadium Wave", "Conga", "Hop Spin", "Shuffle", "Pogo", "Wobble", "Random"];
var NAMES_FORM = ["Orbit", "Ring", "Line Behind", "In Front", "Side", "Wall", "Tower", "Swarm", "Follow Path", "On Me"];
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
    { type: "label", label: "More Settings (you can ignore these)", section: true },
    { type: "label", label: "PC Link" },
    { type: "bool", key: "pcOn", label: "Connect To PC", default: true, desc: "connects to the pcbots program (~/Mods/pcbots/run.sh) through adb reverse. bots already in the room stay there if the link drops" },
    { type: "text", key: "pcHost", label: "PC Address", default: "127.0.0.1", desc: "127.0.0.1 = through adb reverse (the PC program sets it up). a LAN address needs pcbots --lan" },
    { type: "int", key: "pcPort2", label: "PC Port", min: 1024, max: 65535, default: 8791 },
    { type: "text", key: "pcId", label: "Bot Account Base (blank = device id)", default: "", desc: "the bots log in as <this>_pc_bot, _pc_bot2, ... (separate accounts from the headset bots)" },

    { type: "label", label: "PC Bots" },
    { type: "int", key: "botCount", label: "Bot Count", min: 1, max: 60, default: 3, desc: "each is a player slot and a connection on the copy's Photon app" },
    { type: "bool", key: "botRaise", label: "Raise Room Limit For Bots (master)", default: true, desc: "as master, raises the room's max players so every bot fits (and your GorillaNot room size with it)" },
    { type: "bool", key: "botMaster", label: "Bot Holds Master", default: false, desc: "when you're master, a bot takes it over and keeps the room open and big enough if you crash. tagging stops working meanwhile: the master's game runs it" },
    { type: "select", key: "botMode", label: "Formation", options: NAMES_FORM, default: "Orbit" },
    { type: "float", key: "botRadius", label: "Distance (m)", min: 0.5, max: 6, default: 1.5, decimals: 1 },
    { type: "float", key: "botSpin", label: "Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "bool", key: "botFace", label: "Bots Face Me", default: true },
    { type: "int", key: "botDelay", label: "Follow Delay (ms)", min: 200, max: 3000, default: 700 },
    { type: "text", key: "botName", label: "Bot Name", default: "BOT" },
    { type: "select", key: "botNameStyle", label: "Bot Names", options: ["Numbered", "Same Name", "Copy Mine", "Random"], default: "Numbered" },
    { type: "button", label: "Rename Bots", onClick: function () { run(function () { sendSet(); send({ t: "rename" }); }); } },
    { type: "button", label: "Set Bots' PlayFab Names", onClick: function () { run(function () { send({ t: "pfname" }); }); } },

    { type: "label", label: "Legs" },
    { type: "select", key: "legMode", label: "Legs", options: ["Off", "Me + Bot", "Two Bots"], default: "Off", desc: "Me + Bot: one bot under you, its arms are your legs. Two Bots: a bot copies you (raised, where the formation puts it) and a second bot is its legs" },
    { type: "select", key: "legStyle", label: "Leg Style", options: ["Walk", "Spider"], default: "Walk", desc: "spider: both bodies low, arms spread wide. crouch for it in Me + Bot" },
    { type: "select", key: "legMove", label: "Move With", options: ["Arms", "Joystick"], default: "Arms", desc: "Me + Bot lifts you onto the legs either way. joystick: left stick walks you, the legs step with you. Two Bots joystick: the left stick walks the creature anywhere (head-relative), you stay put" },
    { type: "float", key: "legSpeed", label: "Joystick Speed (m/s)", min: 0.5, max: 8, default: 2.5, decimals: 1 },
    { type: "float", key: "legHeight", label: "Legs Height (m)", min: 0.5, max: 3, default: 1.4, decimals: 1, desc: "how high you (Me + Bot) or the copy of you (Two Bots) ride over the ground, walk style" },
    { type: "float", key: "legSpiderHeight", label: "Spider Height (m)", min: 0.3, max: 1.5, default: 0.55, decimals: 2, desc: "the same, spider style" },
    { type: "float", key: "legOffset", label: "Legs Bot Offset (m)", min: 0, max: 0.6, default: 0.25, decimals: 2, desc: "how far under the top the legs bot sits. its head hangs upside down inside the top's body: raise it if you see its head, lower it if you see its body" },
    { type: "float", key: "legSpread", label: "Leg Spread", min: 0.5, max: 2, default: 1, decimals: 2, desc: "how far apart the feet stand" },
    { type: "float", key: "legStep", label: "Step Length", min: 0.5, max: 2, default: 1, decimals: 2, desc: "how long each step is" },

    { type: "label", label: "Dance Party" },
    { type: "select", key: "dMove", label: "Dance", options: DANCE_MOVES, default: "Bounce" },
    { type: "select", key: "dLayout", label: "Stand In A", options: ["Circle", "Crowd", "Line"], default: "Circle", desc: "circle faces the middle; crowd and line face the way you faced when you picked the spot (the computer: they face it)" },
    { type: "int", key: "dBpm", label: "Beat (BPM)", min: 40, max: 240, default: 120 },
    { type: "float", key: "dRadius", label: "Circle Size (m)", min: 0.6, max: 5, default: 1.6, decimals: 1 },
    { type: "text", key: "dSpotName", label: "Spot Name", default: "Gazebo" },
    { type: "text", key: "dSpots", label: "Saved Spots (JSON)", default: "[]", desc: "kept per game. edit or clear here" },

    { type: "label", label: "Bot Looks" },
    { type: "bool", key: "lookOnJoin", label: "Copy My Look On Join", default: true, desc: "your colour, fit and properties a few seconds after each bot joins" },
    { type: "button", label: "Bots Copy My Colour", onClick: function () { run(function () { botsColor(myColor(), -1); }); } },
    { type: "color", key: "bCol", label: "Bot Colour", default: [0.2, 0.6, 1, 1], alpha: false },
    { type: "button", label: "Set Bot Colour", onClick: function () { run(function () { botsColor([p.bCol[0], p.bCol[1], p.bCol[2]], -1); }); } },
    { type: "bool", key: "rainbow", label: "Rainbow Bots", default: false, desc: "the bots stay at the colour stump and cycle colours" },
    { type: "button", label: "Bots Copy My Fit", onClick: function () { run(function () { botsFit(myFit()); }); } },
    { type: "button", label: "Copy My Properties To Bots", onClick: function () { run(function () { send({ t: "props", bot: -1, props: myProps() }); }); } },

    { type: "label", label: "Ghosts" },
    { type: "bool", key: "ghostSound", label: "Ghost Sounds", default: true, desc: "the sounds come from ~/ghosts on the PC. summon ghosts from the PC Bots tab" },
    { type: "int", key: "scanMax", label: "Map Scan Limit (m)", min: 40, max: 400, default: 300, desc: "Scan This Map covers the whole map you're in, up to a square this big around you" },
    { type: "button", label: "Scan This Map", onClick: function () { run(scanStart); }, desc: "sends the PC every object in the map you're standing in (forest, city, cave...), every floor level and the walls, so bots and ghosts find their way there. once per map: the PC keeps them per game. stay in the map until it's done" },
    { type: "bool", key: "ghostFx", label: "Ghost Abilities", default: true, desc: "ghosts shoot, slow, splat, flicker skins (PBBV, takes master) and switch the game mode (TipToe, only when you're master) like the real ones. they go after the player you pick on, else a random other player, never you" },
    { type: "int", key: "namoN", label: "Namo Count", min: 1, max: 15, default: 12, desc: "how many Namos one tap summons. each takes a player slot" },

    { type: "label", label: "Lobby Replay (PC)" },
    { type: "bool", key: "recOn", label: "Record Lobby", default: false, desc: "the PC records every player's movement in your room (not the bots). Save Recording keeps it as a file on the PC" },
    { type: "int", key: "recLen", label: "Record Length (s)", min: 10, max: 600, default: 120 },
    { type: "bool", key: "recMe", label: "Record Me Too", default: false },
    { type: "select", key: "rpPlace", label: "Replay Place", options: ["Where It Happened", "Around Me"], default: "Where It Happened" },
    { type: "bool", key: "rpNames", label: "Bots Take Their Names", default: true },
    { type: "bool", key: "rpLoop", label: "Loop Replay", default: false },

    { type: "label", label: "Bot Soundboard (PC)" },
    { type: "int", key: "sayBot", label: "Talking Bot (0 = first)", min: 0, max: 60, default: 0 },
    { type: "float", key: "sayVol", label: "Volume", min: 0.1, max: 3, default: 1, decimals: 1 },
    { type: "bool", key: "sayLoop", label: "Loop Sound", default: false },
    { type: "int", key: "musicBot", label: "Music Bot (0 = first)", min: 0, max: 60, default: 0 },
    { type: "float", key: "musicVol", label: "Music Volume", min: 0.1, max: 3, default: 1, decimals: 1 },

    { type: "label", label: "Player Tracker (PC)" },
    { type: "bool", key: "trackOn", label: "Player Tracker", default: false, desc: "a PC scout client asks Photon's FindFriends where these user ids are (private rooms too)" },
    { type: "text", key: "trackIds", label: "User IDs (comma separated)", default: "" },
    { type: "int", key: "trackSec", label: "Check Every (s)", min: 5, max: 120, default: 20 },
    { type: "bool", key: "trackAuto", label: "Auto Join Them", default: false },
]));

// ------------------------------------------------------------------------------------------
// basics
// ------------------------------------------------------------------------------------------
var NF = globalThis.__il2cppNF || { exceptions: "propagate" };
var seenErr = {};
function safe(k, fn) { try { fn(); } catch (e) { if (!seenErr[k]) { seenErr[k] = String(e); log(k + ": " + e); } } }
function opt(fn, fb) { try { var v = fn(); return (v === undefined || v === null) ? fb : v; } catch (e) { return fb; } }
function run(fn) { mainThread(function () { try { fn(); } catch (e) { log("error: " + e); notify(String(e).slice(0, 120), 4, "error", "PC Bots"); } }); }
function img(name) { try { return Il2Cpp.domain.assembly(name).image; } catch (e) { return null; } }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function tryClass(names, images) {
    images = images || [cs()];
    for (var i = 0; i < names.length; i++) for (var j = 0; j < images.length; j++) { if (!images[j]) continue; try { var c = images[j].class(names[i]); if (c) return c; } catch (e) {} }
    return null;
}
function alive(o) { return o && !(o.isNull && o.isNull()); }
function str(v) { try { if (!alive(v)) return ""; return v.content !== undefined ? String(v.content) : String(v); } catch (e) { return ""; } }
function findM(klass, name, count) {
    for (var k = klass; k; k = k.parent) { var ms = k.methods; for (var i = 0; i < ms.length; i++) if (ms[i].name === name && (count === undefined || ms[i].parameterCount === count)) return ms[i]; }
    return null;
}
function fieldOf(o, names) { for (var i = 0; i < names.length; i++) { try { var v = o.field(names[i]).value; if (v !== undefined && v !== null) return v; } catch (e) {} } return null; }
var siCache = {};
function staticInstance(klass) {
    if (!klass) return null;
    var k = klass.handle.toString(), now = Date.now(), c = siCache[k];
    if (c && now - c.t < 2000) return c.v;
    var v = null;
    ["get_Instance", "get_instance"].forEach(function (n) { if (!alive(v)) v = opt(function () { return klass.method(n).invoke(); }, null); });
    ["Instance", "instance", "_instance"].forEach(function (n) { if (!alive(v)) v = opt(function () { return klass.field(n).value; }, null); });
    if (!alive(v)) {
        var chain = {}; for (var a = klass; a; a = a.parent) chain[a.type.name] = 1;
        for (var k2 = klass; k2 && !alive(v); k2 = k2.parent) { k2.fields.forEach(function (fd) { if (!alive(v) && fd.isStatic && !fd.isLiteral && chain[fd.type.name]) v = opt(function () { return fd.value; }, null); }); if (k2.name === "MonoBehaviour") break; }
    }
    if (!alive(v)) v = opt(function () { return core().class("UnityEngine.Object").method("FindObjectOfType", 1).invoke(klass.type.object); }, null);
    v = alive(v) ? v : null;
    siCache[k] = { v: v, t: now };
    return v;
}
function tr(o) { return o.method("get_transform").invoke(); }
function pos3(o) { return X(tr(o).method("get_position").invoke()); }
function len3(a) { return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
function hsv(h) {
    var i = Math.floor(h * 6), f = h * 6 - i, q = 1 - f;
    switch (((i % 6) + 6) % 6) { case 0: return [1, f, 0]; case 1: return [q, 1, 0]; case 2: return [0, 1, f]; case 3: return [0, q, 1]; case 4: return [f, 0, 1]; default: return [1, 0, q]; }
}

var C = {}, G = { ok: false, notGT: false, err: "" };
function init() {
    if (G.ok) return true;
    if (G.notGT || !cs()) return false;
    C.Tagger = tryClass(["GorillaTagger"]);
    if (!C.Tagger || !tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"])) { G.notGT = true; log("not a Gorilla Tag copy, staying idle"); return false; }
    C.PN = tryClass(["Photon.Pun.PhotonNetwork"], [img("PhotonUnityNetworking")]);
    C.PView = tryClass(["Photon.Pun.PhotonView"], [img("PhotonUnityNetworking")]);
    C.VRRig = tryClass(["VRRig"]);
    C.Computer = tryClass(["GorillaNetworking.GorillaComputer", "GorillaComputer"]);
    C.PNC = tryClass(["GorillaNetworking.PhotonNetworkController", "PhotonNetworkController"]);
    C.GO = core().class("UnityEngine.GameObject");
    C.UObj = core().class("UnityEngine.Object");
    if (!C.PN) { G.notGT = true; log("no PUN in this copy: PC bots need PUN"); return false; }
    G.tagger = staticInstance(C.Tagger);
    if (!alive(G.tagger)) return false;
    G.ok = true;
    return true;
}
function scall(klass, name, args) { var m = findM(klass, name, args.length); if (!m) throw new Error(klass.name + "." + name + " not in this copy"); return m.invoke.apply(m, args); }
function pn(name, args) { return scall(C.PN, name, args || []); }
function inRoom() { return opt(function () { return !!pn("get_InRoom"); }, false); }
function room() { var r = opt(function () { return pn("get_CurrentRoom"); }, null); return alive(r) ? r : null; }
function localP() { return pn("get_LocalPlayer"); }
function isMaster() { return opt(function () { return !!pn("get_IsMasterClient"); }, false); }
function actorOf(pl) { return opt(function () { return Number(pl.method("get_ActorNumber").invoke()); }, -1); }
function mainCli() { var c = opt(function () { return C.PN.field("NetworkingClient").value; }, null) || opt(function () { return pn("get_NetworkingClient"); }, null); if (!alive(c)) throw new Error("no PhotonNetwork.NetworkingClient"); return c; }
function enumNum(v) { if (typeof v === "number") return v; return opt(function () { return Number(v.field("value__").value); }, Number(v) || 0); }
function myNetRig() { var r = fieldOf(G.tagger, ["myVRRig"]) || opt(function () { return G.tagger.method("get_myVRRig").invoke(); }, null); return alive(r) ? r : null; }
// your head transform: the tagger/player head collider when it's a live object, else the main camera (some copies
// leave headCollider null or destroyed, and get_transform on that throws)
var HEAD = { t: null, at: 0 };
function liveTr(o) { if (!alive(o)) return null; var t = opt(function () { return tr(o); }, null); return alive(t) && opt(function () { tr(t); return true; }, false) ? t : null; }
function headT() {
    var now = Date.now();
    if (HEAD.t && now - HEAD.at < 3000 && liveTr(HEAD.t)) return HEAD.t;
    HEAD.at = now; HEAD.t = null;
    var cands = [function () { return fieldOf(staticInstance(C.Tagger), ["headCollider", "mainCamera"]); },
                 function () { return fieldOf(staticInstance(tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"])), ["headCollider"]); },
                 function () { return core().class("UnityEngine.Camera").method("get_main").invoke(); }];
    for (var i = 0; i < cands.length && !HEAD.t; i++) HEAD.t = liveTr(opt(cands[i], null));
    return HEAD.t;
}
// height of the walkable ground under a point (null = none)
var GND = {};
function groundY(at) {
    if (!GND.m) {
        GND.m = img("UnityEngine.PhysicsModule").class("UnityEngine.Physics").method("RaycastAll", 4);
        GND.mask = opt(function () { return Number(staticInstance(tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"])).field("locomotionEnabledLayers").value.field("m_Mask").value); }, 0) || 513;   // 513 = the stock game's layers
    }
    var hits = GND.m.invoke([at[0], at[1] + 1, at[2]], [0, -1, 0], 40.0, GND.mask), best = Infinity;
    for (var i = 0; hits && i < hits.length; i++) {
        var h = hits.get(i), d = Number(h.method("get_distance").invoke());
        if (d < best && !opt(function () { return !!h.method("get_collider").invoke().method("get_isTrigger").invoke(); }, false)) best = d;
    }
    return best === Infinity ? null : at[1] + 1 - best;
}
// ---- map scan for the PC: the map you stand in is found from the floor under you (Level/forest, Level/city...). first
// all its objects (name, parent, place, size), then every floor level in each half metre cell (highest first) and which
// ways a wall blocks at each floor. a few ms per frame so the game keeps running, sent in chunks (the link queue keeps
// 200 lines at most, so it waits while the queue is long)
var SCAN = null, SCAN_MS = 5, SCAN_CELL = 0.5, SCAN_FLOORS = 7;
var SM = null;   // the methods the scan calls thousands of times
function scanMethods() {
    if (SM) return SM;
    var T = core().class("UnityEngine.Transform"), Ph = img("UnityEngine.PhysicsModule"), m = { T: T, R: core().class("UnityEngine.Renderer"), C: Ph.class("UnityEngine.Collider"), all: null, one: null, gcic: null };
    Ph.class("UnityEngine.Physics").methods.forEach(function (x) {
        if (x.parameterCount !== 5) return;
        if (!m.all && x.name === "RaycastAll") m.all = x;
        if (!m.one && x.name === "Raycast" && x.parameters[0].type.name === "UnityEngine.Vector3" && x.parameters[2].type.name === "System.Single") m.one = x;
    });
    if (!m.all) throw new Error("no Physics.RaycastAll(origin, dir, dist, mask, triggers) in this copy");
    C.GO.methods.forEach(function (x) { if (!m.gcic && x.name === "GetComponentsInChildren" && x.parameterCount === 2 && x.parameters[0].type.name === "System.Type") m.gcic = x; });
    m.name = findM(C.UObj, "get_name", 0); m.pos = findM(T, "get_position", 0); m.parent = findM(T, "get_parent", 0); m.go = findM(T, "get_gameObject", 0); m.tr = findM(T, "get_transform", 0); m.kids = findM(T, "get_childCount", 0); m.kid = findM(T, "GetChild", 1); m.on = findM(C.GO, "get_activeInHierarchy", 0);
    return (SM = m);
}
function nameOf(o) { return str(SM.name.bind(o).invoke()); }
// destroyed since the list was made (calling into those throws)
function gone(o) { return !alive(o) || opt(function () { return o.field("m_CachedPtr").value.isNull(); }, false); }
function rayAll(from, dir, len) { return SM.all.invoke(from, dir, len, GND.mask, 1); }   // 1 = ignore triggers
function rayHits(from, dir, len) { if (SM.one) return !!SM.one.invoke(from, dir, len, GND.mask, 1); var h = rayAll(from, dir, len); return !!h && h.length > 0; }
// the map's top object: the first one on the way down to the floor that isn't just a folder of maps
function mapUnder(at) {
    var hits = rayAll([at[0], at[1], at[2]], [0, -1, 0], 40.0), best = Infinity, t = null;
    for (var i = 0; hits && i < hits.length; i++) { var h = hits.get(i), d = Number(h.method("get_distance").invoke()); if (d < best) { best = d; t = tr(h.method("get_collider").invoke()); } }
    if (!t) throw new Error("stand on the map's ground first");
    var up = [];
    for (; alive(t) && up.length < 40; t = SM.parent.bind(t).invoke()) up.unshift(t);
    for (var k = 0; k < up.length - 1 && /^(levels?|maps?|world|global|environment( ?objects?)?|localobjects_prefab)$/i.test(nameOf(up[k])); k++);
    return { node: up[k], folder: k ? up[k - 1] : null };
}
// one place can be several maps next to each other (treeroom + lower level, where the computer is): the others that are loaded too
function mapsBeside(at) {
    var out = [];
    if (at.folder) for (var i = 0, n = SM.kids.bind(at.folder).invoke(); i < n; i++) {
        var t = SM.kid.bind(at.folder).invoke(i);
        if (alive(t) && !t.handle.equals(at.node.handle) && SM.on.bind(SM.go.bind(t).invoke()).invoke()) out.push(pinned(t));
    }
    return out;
}
function pinned(arr) { if (alive(arr)) new Il2Cpp.Object(arr.handle).ref(true); return arr; }   // arrays have no ref() of their own
function scanStart() {
    if (SCAN) throw new Error("already scanning");
    if (!L.hello) throw new Error("not connected to the PC");
    var me = pos3(headT()); groundY(me);   // sets up GND.mask
    scanMethods();
    var at = mapUnder(me);
    scanMap(at.node, me, mapsBeside(at), []);
}
// next: maps to scan after this one. done: what was scanned already, a cell isn't measured twice
function scanMap(node, me, next, done) {
    var go = SM.go.bind(node).invoke(), map = nameOf(node), kids = function (K) { return SM.gcic.bind(go).invoke(K.type.object, true); }, list = kids(SM.T);
    if (!done.length && list.length < 20) {   // the floor isn't inside a map object: take everything that's loaded
        kids = function (K) { return C.UObj.method("FindObjectsOfType", 1).invoke(K.type.object); }; list = kids(SM.T);
        map = opt(function () { return str(core().class("UnityEngine.SceneManagement.SceneManager").method("GetActiveScene").invoke().method("get_name").invoke()); }, "") || "map";
    }
    SCAN = { map: map, me: me, next: next, done: done, lists: [pinned(list), pinned(kids(SM.R)), pinned(kids(SM.C))], step: 0, i: 0, objs: [], idx: {}, lo: null, hi: null, cells: 0, pct: 0 };
    SPOT.at = {}; SPOT.sent = {}; SPOT.t = 0;   // the ghost spots go again with it
    notify("scanning " + map + ": " + list.length + " objects. stay in this map", 4, "info", "Map Scan");
}
function r2(v) { return Math.round(v * 100) / 100; }
function scanObject(o) {   // a transform
    var par = SM.parent.bind(o).invoke(), up = alive(par) ? SCAN.idx[par.handle.toString()] : undefined, at = X(SM.pos.bind(o).invoke());
    SCAN.idx[o.handle.toString()] = SCAN.objs.length;
    SCAN.objs.push({ n: nameOf(o).slice(0, 80), up: up === undefined ? -1 : up, at: at, lo: null, hi: null, on: SM.on.bind(SM.go.bind(o).invoke()).invoke() ? 1 : 0 });
}
function grow(b, lo, hi) { if (!b.lo) { b.lo = lo.slice(); b.hi = hi.slice(); return; } for (var i = 0; i < 3; i++) { b.lo[i] = Math.min(b.lo[i], lo[i]); b.hi[i] = Math.max(b.hi[i], hi[i]); } }
function scanBounds(o, solid) {   // a renderer or collider: how big its object is
    var k = SCAN.idx[tr(o).handle.toString()]; if (k === undefined) return;
    if (solid && o.method("get_isTrigger").invoke()) return;
    var b = o.method("get_bounds").invoke(), c = X(b.field("m_Center").value), e = X(b.field("m_Extents").value);
    if (!(len3(e) > 0)) return;   // switched off
    var lo = [c[0] - e[0], c[1] - e[1], c[2] - e[2]], hi = [c[0] + e[0], c[1] + e[1], c[2] + e[2]];
    grow(SCAN.objs[k], lo, hi);
    if (solid && Math.max(e[0], e[2]) < 200) grow(SCAN, lo, hi);
}
function scanGrid() {   // all objects known: the area with something solid in it, at most scanMax around you
    var s = SCAN, r = p.scanMax / 2;
    if (!s.lo) { if (s.done.length) return scanNext(); throw new Error("nothing solid in " + s.map); }
    s.x0 = Math.floor(Math.max(s.lo[0], s.me[0] - r)); s.z0 = Math.floor(Math.max(s.lo[2], s.me[2] - r));
    s.w = Math.ceil((Math.min(s.hi[0], s.me[0] + r) - s.x0) / SCAN_CELL); s.h = Math.ceil((Math.min(s.hi[2], s.me[2] + r) - s.z0) / SCAN_CELL);
    if (s.w < 1 || s.h < 1) { if (s.done.length) return scanNext(); throw new Error("you're outside " + s.map); }
    s.top = s.hi[1] + 1; s.bot = s.lo[1] - 1; s.x = 0; s.z = 0; s.rz = 0; s.row = []; s.wall = []; s.hop = []; s.rows = []; s.walls = []; s.hops = [];
    send({ t: "mapstart", map: s.map, here: s.me.map(r2), x0: s.x0, z0: s.z0, cell: SCAN_CELL, w: s.w, h: s.h });
}
// the game's computer isn't inside any map, so it's added by hand
function scanComputer() {
    var c = opt(function () { return staticInstance(C.Computer); }, null); if (!alive(c) || gone(c)) return;
    var o = tr(c); if (SCAN.idx[o.handle.toString()] === undefined) scanObject(o);
}
function scanNext() {
    var s = SCAN, t; SCAN = null;
    while ((t = s.next.shift())) if (!gone(t) && SM.on.bind(SM.go.bind(t).invoke()).invoke()) return scanMap(t, s.me, s.next, s.done);
    notify("scan done: " + s.done.map(function (d) { return d.map; }).join(", "), 4, "success", "Map Scan");
}
function scanCell(x, z) {
    if (SCAN.done.some(function (d) { return x > d.x0 && z > d.z0 && x < d.x1 && z < d.z1 && SCAN.top <= d.top && SCAN.bot >= d.bot; })) { SCAN.wall.push(0); SCAN.hop.push(0); return null; }
    // a ray gives one hit per collider, and a whole building can be one: go on from just under the highest hit
    var ys = [], from = SCAN.top;
    for (var n = 0; n < 10 && from > SCAN.bot; n++) {
        var hits = rayAll([x, from, z], [0, -1, 0], from - SCAN.bot), hi = -Infinity;
        for (var i = 0; hits && i < hits.length; i++) { var y = from - Number(hits.get(i).method("get_distance").invoke()); ys.push(y); if (y > hi) hi = y; }
        if (hi === -Infinity) break;
        from = hi - 0.3;
    }
    ys.sort(function (a, b) { return b - a; });
    var out = [], wall = 0, hop = 0;
    ys.forEach(function (y) { if (out.length < SCAN_FLOORS && (!out.length || out[out.length - 1] - y > 0.25)) out.push(r2(y)); });
    // to the middle of the 4 cells around, above the highest step up. both cells check, so a wall seen from one side counts
    out.forEach(function (y, l) { [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]].forEach(function (d, k) {
        var o = [x, y + 0.7, z], b = 1 << (4 * l + k);
        if (rayHits(o, d, SCAN_CELL * 3)) { hop |= b; if (rayHits(o, d, SCAN_CELL)) wall |= b; }   // hop: something within the widest hole a bot hops over
    }); });
    SCAN.wall.push(wall); SCAN.hop.push(hop);
    return out.length ? out : null;
}
function scanStep() {
    if (!SCAN) return;
    if (!L.conn) { SCAN = null; notify("PC link dropped: scan stopped", 3, "warning", "Map Scan"); return; }
    var s = SCAN, end = Date.now() + SCAN_MS;
    while (Date.now() < end) {
        if (s.step < 3) {
            var list = s.lists[s.step];
            if (!alive(list) || s.i >= list.length) { if (s.step === 0 && !s.done.length) scanComputer(); s.step++; s.i = 0; if (s.step === 3) { scanGrid(); if (SCAN !== s) return; } continue; }
            var o = list.get(s.i++); if (alive(o)) { o = new Il2Cpp.Object(o.handle); if (!gone(o)) { if (s.step === 0) scanObject(o); else scanBounds(o, s.step === 2); } }
        } else if (W.q.length > 40) return;   // let the link catch up
        else if (s.step === 3) {
            if (s.i >= s.objs.length) { s.step = 4; continue; }
            send({ t: "mapobjs", list: s.objs.slice(s.i, s.i + 100).map(function (b) { return [b.n, b.up].concat((b.lo ? b.lo.map(function (v, k) { return (v + b.hi[k]) / 2; }) : b.at).map(r2), b.lo ? b.lo.map(function (v, k) { return r2(b.hi[k] - v); }) : [0, 0, 0], b.on); }) });
            s.i += 100;
        } else {
            var c = scanCell(s.x0 + (s.x + 0.5) * SCAN_CELL, s.z0 + (s.z + 0.5) * SCAN_CELL); if (c) s.cells++;
            s.row.push(c);
            if (++s.x < s.w) continue;
            s.rows.push(s.row); s.walls.push(s.wall); s.hops.push(s.hop); s.row = []; s.wall = []; s.hop = []; s.x = 0; s.z++;
            if (s.rows.length >= 4 || s.z >= s.h) { send({ t: "maprows", z: s.rz, rows: s.rows, walls: s.walls, hops: s.hops }); s.rz = s.z; s.rows = []; s.walls = []; s.hops = []; }
            var pct = Math.floor(s.z * 4 / s.h) * 25;
            if (pct > s.pct && pct < 100) { s.pct = pct; notify(s.map + " scan " + pct + "%", 1, "info", "Map Scan"); }
            if (s.z >= s.h) { send({ t: "mapend" }); log("map scan: " + s.map + ", " + s.objs.length + " objects, " + s.cells + " cells with ground"); s.done.push({ map: s.map, x0: s.x0, z0: s.z0, x1: s.x0 + s.w * SCAN_CELL, z1: s.z0 + s.h * SCAN_CELL, top: s.top, bot: s.bot }); scanNext(); return; }
        }
    }
}
// can a ghost walk straight from a to b (points at body height): nothing solid in the way at knee to chest height, and
// ground all along without a big drop. for the PC's ghost pathfinding
function walkable(a, b) {
    var dx = b[0] - a[0], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dz * dz);
    if (len < 0.05) return true;
    groundY(a);   // sets up GND
    for (var up = -0.2; up <= 0.6; up += 0.4) {
        var o = [a[0], a[1] + up, a[2]], dir = [dx / len, (b[1] - a[1]) / len, dz / len];
        var hits = GND.m.invoke(o, dir, len, GND.mask);
        for (var i = 0; hits && i < hits.length; i++) {
            var h = hits.get(i);
            if (!opt(function () { return !!h.method("get_collider").invoke().method("get_isTrigger").invoke(); }, false)) return false;
        }
    }
    for (var k = 1; k * 0.75 < len; k++) {
        var f = k * 0.75 / len, at = [a[0] + dx * f, a[1] + (b[1] - a[1]) * f, a[2] + dz * f], y = groundY(at);
        if (y === null || at[1] - y > 1.0) return false;   // points are at body height (ground + 0.5): no drop over 0.5 m, so no shortcuts off a ramp's edge
    }
    return true;
}
function markIntent() { globalThis.__gtcIntentUntil = Date.now() + 10000; }
function roomName() { var r = room(); return r ? str(r.method("get_Name").invoke()) : ""; }

// ------------------------------------------------------------------------------------------
// link to the PC (Frida sockets: reads happen on the JS thread, everything il2cpp waits for onFrame)
// ------------------------------------------------------------------------------------------
var L = { conn: null, state: "off", busy: false, retryAt: 0, inbox: [], buf: "", status: null, sounds: [], replays: [], ghosts: [], logs: [], hello: false, err: "" };
var FIND = { v: "mirror" };   // Send Bots Somewhere
var MUSIC = { on: false };   // looped song on the music bot (Bot Music section)
function utf8Enc(s) {
    var out = [];
    for (var i = 0; i < s.length; i++) {
        var c = s.charCodeAt(i);
        if (c >= 0xd800 && c < 0xdc00 && i + 1 < s.length) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(++i) - 0xdc00); }
        if (c < 0x80) out.push(c);
        else if (c < 0x800) out.push(0xc0 | c >> 6, 0x80 | c & 63);
        else if (c < 0x10000) out.push(0xe0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
        else out.push(0xf0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63);
    }
    return out;
}
var L_partial = [];
function utf8Dec(bytes) {
    var all = L_partial.concat(Array.prototype.slice.call(bytes)), s = "", i = 0;
    while (i < all.length) {
        var c = all[i], n = c < 0x80 ? 1 : c >= 0xf0 ? 4 : c >= 0xe0 ? 3 : c >= 0xc0 ? 2 : 1;
        if (i + n > all.length) break;
        var cp = n === 1 ? c : n === 2 ? (c & 31) << 6 | all[i + 1] & 63 : n === 3 ? (c & 15) << 12 | (all[i + 1] & 63) << 6 | all[i + 2] & 63 : (c & 7) << 18 | (all[i + 1] & 63) << 12 | (all[i + 2] & 63) << 6 | all[i + 3] & 63;
        s += String.fromCodePoint(cp); i += n;
    }
    L_partial = all.slice(i);
    return s;
}
function linkConnect() {
    if (L.busy || L.conn) return;
    L.busy = true; L.state = "connecting";
    Socket.connect({ family: "ipv4", host: String(p.pcHost || "127.0.0.1").trim(), port: p.pcPort2 }).then(function (c) {
        L.conn = c; L.busy = false; L.state = "connected"; L.buf = ""; L_partial = []; L.hello = false; L.cfgKey = ""; L.setKey = ""; L.legKey = ""; SPOT.sent = {}; trk.sent = "";
        c.setNoDelay(true).catch(function () {});
        linkWrite({ t: "hello", v: "gtag_pcbots 1.0" });
        readLoop(c);
    }).catch(function (e) { L.busy = false; L.state = "no PC program (" + String(e && e.message || e).slice(0, 50) + ")"; L.retryAt = Date.now() + 4000; });
}
function readLoop(c) {
    c.input.read(65536).then(function (ab) {
        if (L.conn !== c) return;
        if (!ab || ab.byteLength === 0) { linkDrop("PC closed the link"); return; }
        L.buf += utf8Dec(new Uint8Array(ab));
        var nl;
        while ((nl = L.buf.indexOf("\n")) >= 0) { var line = L.buf.slice(0, nl); L.buf = L.buf.slice(nl + 1); if (line) { try { var pm = JSON.parse(line); if (pm && pm.t === "replaced") L.replaced = true; else L.inbox.push(pm); } catch (e) {} } }
        if (L.inbox.length > 500) L.inbox.splice(0, L.inbox.length - 500);
        readLoop(c);
    }).catch(function (e) { if (L.conn === c) linkDrop("read failed: " + e); });
}
// the PC keeps one headset link: a newer connection (a second menu injected into the same game) takes it over and
// tells this one "replaced". stop retrying then, or the two keep kicking each other off every 3 s. toggle Connect To PC to retry.
function linkDrop(why) { var c = L.conn; L.conn = null; L.state = L.replaced ? "taken over by another menu in this game (injected twice? restart the game)" : why; L.retryAt = L.replaced ? Infinity : Date.now() + 3000; L.status = null; if (c) c.close().catch(function () {}); }
// Frida output streams allow one write in flight ("stream has outstanding operation"), and a frame can send several
// messages (hello, cfg, set, pose), so queue them per connection and write one batch at a time
var W = { c: null, q: [], busy: false };
function linkFlush(c) {
    if (W.c !== c || W.busy || !W.q.length) return;
    var bytes = utf8Enc(W.q.join("")); W.q = []; W.busy = true;
    c.output.writeAll(bytes).then(function () { if (W.c !== c) return; W.busy = false; linkFlush(c); })
        .catch(function (e) { if (W.c === c) W.busy = false; if (L.conn === c) linkDrop("write failed: " + e); });
}
function linkWrite(o) {
    var c = L.conn; if (!c) return false;
    if (W.c !== c) { W.c = c; W.q = []; W.busy = false; }
    if (W.q.length > 200) W.q.splice(0, W.q.length - 200);
    W.q.push(JSON.stringify(o) + "\n");
    linkFlush(c);
    return true;
}
function send(o) { if (!linkWrite(o)) throw new Error("not connected to the PC: start ~/Mods/pcbots/run.sh (" + L.state + ")"); }

// ------------------------------------------------------------------------------------------
// what the PC needs to know
// ------------------------------------------------------------------------------------------
function baseId() {
    var t = String(p.pcId || "").trim();
    if (t) return t;
    var id = opt(function () { return str(tryClass(["PlayFab.PlayFabSettings"], [img("PlayFab") || cs()]).method("get_DeviceUniqueIdentifier", 0).invoke()); }, "");
    if (!id) id = opt(function () { return str(core().class("UnityEngine.SystemInfo").method("get_deviceUniqueIdentifier", 0).invoke()); }, "");
    return id || "pcbots";
}
function titleId() {
    var S = tryClass(["PlayFab.PlayFabSettings"], [img("PlayFab") || cs()]); if (!S) return "";
    var t = opt(function () { return str(S.method("get_TitleId", 0).invoke()); }, "");
    if (!t) t = opt(function () { return str(S.field("staticSettings").value.field("TitleId").value); }, "");
    if (!t) t = opt(function () { return str(S.method("get_staticSettings", 0).invoke().field("TitleId").value); }, "");
    return t;
}
// the game's Photon auth parameters with the token / user id turned into placeholders the PC fills per bot
function authTemplate(cli) {
    var av = cli.method("get_AuthValues").invoke(); if (!alive(av)) return { type: 0, params: [] };
    var user = opt(function () { return str(av.method("get_UserId").invoke()); }, "");
    var qs = opt(function () { return str(av.method("get_AuthGetParameters").invoke()); }, "");
    var out = [], own = { token: "", pid: user };
    qs.split("&").forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf("="), k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1));
        if (/token|ticket/i.test(k)) { own.token = v; v = "{token}"; }
        else if ((user && v === user) || /^(user(name|id)?|id|playfabid)$/i.test(k)) { own.pid = v; v = "{pid}"; }
        out.push([k, v]);
    });
    return { type: enumNum(opt(function () { return av.method("get_AuthType").invoke(); }, 0)), params: out, own: own };
}
function goComp(go, klass) {
    var gc = null; C.GO.methods.forEach(function (m) { if (!gc && m.name === "GetComponent" && m.parameterCount === 1 && m.parameters[0].type.name === "System.Type") gc = m; });
    var c = gc.bind(go).invoke(klass.type.object); return alive(c) ? new Il2Cpp.Object(c.handle) : null;
}
function poolEntries() {
    var pool = pn("get_PrefabPool"), cache = fieldOf(pool, ["ResourceCache"]), ents = fieldOf(cache, ["_entries", "entries"]), out = [];
    for (var i = 0; ents && i < ents.length; i++) { var e = ents.get(i); if (Number(e.field("hashCode").value) >= 0) out.push({ key: str(e.field("key").value), go: e.field("value").value }); }
    return out;
}
var PREF = { rig: "", voice: null };
function rigPrefab() {
    if (PREF.rig) return PREF.rig;
    var es = opt(poolEntries, []), byRig = null, byName = null;
    es.forEach(function (e) { if (!byRig && alive(e.go) && C.VRRig && opt(function () { return !!goComp(e.go, C.VRRig); }, false)) byRig = e.key; if (!byName && /player ?networked/i.test(e.key)) byName = e.key; });
    var name = byRig || byName;
    if (!name) { var net = myNetRig(); var n = net ? str(net.method("get_gameObject").invoke().method("get_name").invoke()).replace(/\(Clone\)$/, "").trim() : ""; if (!n) throw new Error("couldn't find the networked rig prefab"); name = "GorillaPrefabs/" + n; }
    return (PREF.rig = name);
}
function myViews() {
    var rig = myNetRig(); if (!rig || !C.PView) throw new Error("no networked rig of yours yet");
    var go = rig.method("get_gameObject").invoke(), gcic = null;
    C.GO.methods.forEach(function (m) { if (!gcic && m.name === "GetComponentsInChildren" && m.parameterCount === 2 && m.parameters[0].type.name === "System.Type") gcic = m; });
    var views = gcic.bind(go).invoke(C.PView.type.object, true), ids = [];
    for (var i = 0; i < views.length; i++) ids.push(Number(new Il2Cpp.Object(views.get(i).handle).method("get_ViewID").invoke()));
    return ids;
}
// voice: which PhotonVoiceView is yours (on the rig or its own prefab), and the voice client's app / version / room
function voiceInfo(views) {
    var out = { appId: "", appVersion: "", suffix: "_voice_", view: -1, prefab: "" };
    var vimg = img("PhotonVoice.PUN"), VV = tryClass(["Photon.Voice.PUN.PhotonVoiceView"], [vimg]), VN = tryClass(["Photon.Voice.PUN.PhotonVoiceNetwork"], [vimg]);
    safe("voice app", function () {
        var ss = pn("get_PhotonServerSettings"), as = ss.field("AppSettings").value;
        out.appId = str(as.field("AppIdVoice").value);
    });
    safe("voice client", function () {
        var vn = VN && staticInstance(VN); if (!vn) return;
        var cl = vn.method("get_Client").invoke(); if (!alive(cl)) return;
        var a = str(cl.method("get_AppId").invoke()); if (a) out.appId = a;
        out.appVersion = str(cl.method("get_AppVersion").invoke());
        var vr = opt(function () { return str(cl.method("get_CurrentRoom").invoke().method("get_Name").invoke()); }, ""), rn = roomName();
        if (vr && rn && vr.indexOf(rn) === 0 && vr.length > rn.length) out.suffix = vr.slice(rn.length);
        out.transport = cl.class.name;
    });
    safe("voice view", function () {
        if (!VV) return;
        var all = C.UObj.method("FindObjectsOfType", 1).invoke(VV.type.object);
        for (var i = 0; all && i < all.length; i++) {
            var v = new Il2Cpp.Object(all.get(i).handle);
            var pv = fieldOf(v, ["photonView"]) || opt(function () { return goComp(v.method("get_gameObject").invoke(), C.PView); }, null);
            if (!alive(pv) || !opt(function () { return !!pv.method("get_IsMine").invoke(); }, false)) continue;
            out.view = Number(pv.method("get_ViewID").invoke());
            if (views.indexOf(out.view) < 0) {
                if (PREF.voice === null) { PREF.voice = ""; opt(poolEntries, []).forEach(function (e) { if (!PREF.voice && alive(e.go) && opt(function () { return !!goComp(e.go, VV); }, false)) PREF.voice = e.key; }); }
                out.prefab = PREF.voice || "";
            }
            break;
        }
    });
    return out;
}
function buildCfg() {
    var cli = mainCli(), views = myViews(), auth = authTemplate(cli), vi = voiceInfo(views);
    return {
        t: "cfg", appId: str(cli.method("get_AppId").invoke()), appVersion: str(cli.method("get_AppVersion").invoke()),
        region: str(pn("get_CloudRegion")).split("/")[0] || "us", room: roomName(), titleId: titleId(), customId: baseId() + "_pc",
        authType: auth.type, authParams: auth.params, ownToken: (auth.own || {}).token || "", ownPid: (auth.own || {}).pid || "", myActor: actorOf(localP()), myViews: views, prefab: rigPrefab(),
        myName: opt(function () { return str(localP().method("get_NickName").invoke()); }, ""),
        voiceAppId: vi.appId, voiceAppVersion: vi.appVersion, voiceSuffix: vi.suffix, voiceView: vi.view, voicePrefab: vi.prefab, voiceTransport: vi.transport || "",
    };
}
function sendSet() { send({ t: "set", mode: p.botMode, radius: p.botRadius, spin: p.botSpin, face: p.botFace, delay: p.botDelay, nameStyle: p.botNameStyle, botName: p.botName, master: !!p.botMaster }); }

// ------------------------------------------------------------------------------------------
// room limit + GorillaNot (stock GT anti-cheat in every copy: leaves rooms with more than roomSize players)
// ------------------------------------------------------------------------------------------
var GN = { cls: undefined };
function botsActive() { var st = L.status; return !!(st && st.bots.length); }
function gnSync() {
    var r = room(); if (!r) return;
    var st = L.status, active = botsActive();
    if (active) holdRoomSize(255);
    roomTrace(r);
    if (active) roomRescue(r, st.bots.some(function (b) { return b.stage !== "room"; }));
}
// Gorilla Tag's GorillaNot (and in some copies GorillaGameManager) checks the room every few seconds: more players
// than roomSize (10) -> it closes the room (IsOpen/IsVisible false, joins fail "Game closed") and quits a few seconds
// later. while bots are around, hold every roomSize at 255, checked 4x a second (a 1 s poll lost the race), and if
// the room still got closed, cancel the pending quit and reopen it (master)
function roomGuards(now) {
    if (GN.list && now - GN.listAt < 3000) return GN.list;
    GN.listAt = now; GN.list = [];
    if (GN.cls === undefined) GN.cls = tryClass(["GorillaNot"]) || null;
    if (GN.ggm === undefined) GN.ggm = tryClass(["GorillaGameManager"]) || null;
    var gn = GN.cls ? staticInstance(GN.cls) : null;
    if (alive(gn)) GN.list.push(gn);
    if (GN.ggm && opt(function () { return GN.ggm.field("roomSize"); }, null)) {
        var arr = opt(function () { return core().class("UnityEngine.Object").method("FindObjectsOfType", 1).invoke(GN.ggm.type.object); }, null);
        if (alive(arr)) for (var i = 0; i < arr.length; i++) { var g = arr.get(i); if (alive(g)) GN.list.push(g); }
    }
    return GN.list;
}
function guardSizes() { return roomGuards(Date.now()).map(function (o) { return o.class.name + " " + opt(function () { return Number(o.field("roomSize").value); }, "?"); }).join(", ") || "none found"; }
function holdRoomSize(want) {
    var list = roomGuards(Date.now());
    for (var i = 0; i < list.length; i++) {
        var o = list[i], cur;
        try { cur = Number(o.field("roomSize").value); } catch (e) { GN.listAt = 0; continue; }
        if (cur < want) { o.field("roomSize").value = want; log(o.class.name + ": roomSize " + cur + " -> " + want + " (it closes and leaves rooms with more players than that)"); }
    }
}
function roomRescue(r, waiting) {
    if (!opt(function () { return !r.method("get_IsOpen").invoke(); }, false)) { GN.rescued = false; return; }
    if (!waiting && GN.rescued) return;
    if (!isMaster()) { if (Date.now() - (GN.closedLog || 0) > 15000) { GN.closedLog = Date.now(); log("the room got closed and you're not master: bots can't join until the master reopens it"); } return; }
    // the quit after closing is a GorillaNot coroutine: stop it so you aren't kicked
    if (GN.cls) { var gn = staticInstance(GN.cls); if (alive(gn)) opt(function () { gn.method("StopAllCoroutines").invoke(); return 1; }, null); }
    findM(r.class, "set_IsOpen", 1).bind(r).invoke(true);
    opt(function () { findM(r.class, "set_IsVisible", 1).bind(r).invoke(true); return 1; }, null);
    if (!GN.rescued) log("the room got closed (" + guardSizes() + "): cancelled the quit and reopened it");
    GN.rescued = true;
}
// one log line whenever the room's state changes, so a kick shows what led to it
function roomTrace(r) {
    var s = opt(function () { return str(r.method("get_Name").invoke()) + " " + Number(r.method("get_PlayerCount").invoke()) + "/" + Number(r.method("get_MaxPlayers").invoke()) + (r.method("get_IsOpen").invoke() ? " open" : " CLOSED") + (isMaster() ? ", you're master" : ", not master"); }, "");
    if (s && s !== GN.trace) { GN.trace = s; log("room " + s + " (" + guardSizes() + ")"); }
}
function makeRoom(extra) {
    if (!p.botRaise || !isMaster() || extra <= 0) return;
    var r = room(); if (!r) return;
    var max = Number(r.method("get_MaxPlayers").invoke()), n = Number(r.method("get_PlayerCount").invoke());
    if (max <= 0) return;
    var want = Math.min(255, n + extra);
    if (want > max) { findM(r.class, "set_MaxPlayers", 1).bind(r).invoke(want); log("room max players " + max + " -> " + want + " for the PC bots"); }
    gnSync();
}
function botsInRoom() { var s = L.status; return s ? s.bots.filter(function (b) { return b.stage === "room"; }).length : 0; }
function spawn() {
    if (!inRoom()) throw new Error("join a room first");
    sendSet();
    send(buildCfg()); L.cfgKey = cfgKey();
    makeRoom(p.botCount - botsInRoom());
    send({ t: "spawn", n: p.botCount });
    notify("asking the PC for " + p.botCount + " bot(s)", 3, "info", "PC Bots");
}

// ------------------------------------------------------------------------------------------
// looks: RPCs go out from each bot's own client on its own rig view (the game's sender checks pass)
// ------------------------------------------------------------------------------------------
function rpcTypes(name, fill) {
    var m = C.VRRig && findM(C.VRRig, name); if (!m) return null;
    var out = [];
    m.parameters.forEach(function (ps) { if (ps.type.name.indexOf("PhotonMessageInfo") < 0 && ps.type.name.indexOf("RpcInfo") < 0) out.push(fill(ps.type.name, out.length)); });
    return out;
}
function capsuleCenter() {
    var c = staticInstance(C.Computer); if (!c) return null;
    var fc = fieldOf(c, ["friendJoinCollider"]); if (!alive(fc)) return null;
    var cap = opt(function () { return fc.field("thisCapsule").value; }, null);
    if (alive(cap)) { var b = opt(function () { return X(cap.method("get_bounds").invoke().method("get_center").invoke()); }, null); if (b && len3(b) > 0.01) return b; }
    return pos3(fc);
}
// ---- dance party
var DNC = { on: false, pos: null, face: 0, name: "", follow: false, key: "", at: 0 };
function yawOf(dx, dz) { return ((Math.atan2(dx, dz) * 180 / Math.PI) + 360) % 360; }
function myYaw() { var h = headT(); if (!h) return 0; var f = X(h.method("get_forward").invoke()); return yawOf(f[0], f[2]); }
function herePos() { var r = myNetRig(); if (!r) throw new Error("no rig yet: join a room"); return pos3(r); }
function danceKey() { return JSON.stringify([p.dMove, p.dLayout, p.dBpm, p.dRadius]); }
function danceSend() { send({ t: "dance", on: DNC.on, pos: DNC.pos, face: DNC.face, move: p.dMove, layout: p.dLayout, bpm: p.dBpm, radius: p.dRadius, name: DNC.name }); DNC.key = danceKey(); }
function danceAt(pos, face, name) {
    if (!(L.status && L.status.bots.length)) throw new Error("spawn some PC bots first");
    if (name !== "you") DNC.follow = false;
    DNC.on = true; DNC.pos = pos; DNC.face = face; DNC.name = name;
    danceSend();
    notify("bots dancing at " + name, 3, "success", "Dance Party");
}
function danceStop() { DNC.on = false; DNC.follow = false; send({ t: "dance", on: false }); }
function danceStep(now) {
    if (!DNC.on) return;
    if (DNC.follow && now - DNC.at > 250) { DNC.at = now; var r = myNetRig(); if (r) { DNC.pos = pos3(r); DNC.face = myYaw(); danceSend(); return; } }
    if (danceKey() !== DNC.key) danceSend();
}
// the computer's screen (falls back to the friend-join box next to it, then the computer object): the bots stand
// between it and you, facing it
function computerSpot() {
    var c = staticInstance(C.Computer); if (!c) throw new Error("no GorillaComputer in this copy");
    var at = null;
    ["screenText", "computerScreen", "wallScreenText", "functionSelectText", "screen"].forEach(function (n) { if (!at) { var t = liveTr(fieldOf(c, [n])); if (t) at = X(t.method("get_position").invoke()); } });
    if (!at) at = opt(capsuleCenter, null);
    if (!at) at = pos3(c);
    var me = herePos(), dx = me[0] - at[0], dz = me[2] - at[2], l = Math.sqrt(dx * dx + dz * dz);
    if (l < 0.01) { dx = 0; dz = 1; l = 1; }
    dx /= l; dz /= l;
    var back = Math.min(1.8, Math.max(1.0, l * 0.5));
    return { pos: [at[0] + dx * back, Math.min(at[1], me[1] + 0.5) - 0.3, at[2] + dz * back], face: yawOf(-dx, -dz) };
}
function spots() { try { var a = JSON.parse(p.dSpots || "[]"); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function saveSpot() {
    var a = spots(), n = String(p.dSpotName || "").trim() || ("Spot " + (a.length + 1));
    a = a.filter(function (x) { return x.n !== n; });
    a.push({ n: n, p: herePos().map(function (v) { return Math.round(v * 100) / 100; }), f: Math.round(myYaw()) });
    p.dSpots = JSON.stringify(a);
    notify("saved " + n, 3, "success", "Dance Party");
}
function deleteSpot(n) { p.dSpots = JSON.stringify(spots().filter(function (x) { return x.n !== n; })); }

function colorArgs(rgb) { return rpcTypes("InitializeNoobMaterial", function (t, n) { return n < 3 ? { t: "f", v: rgb[n] } : { t: "b", v: false }; }); }
// the game only takes a colour from a rig at the stump: park the bot there, send, let it go
var COL = { jobs: [] };
function botsColor(rgb, bot) {
    var a = colorArgs(rgb); if (!a) throw new Error("no InitializeNoobMaterial RPC in this copy");
    var stump = capsuleCenter();
    if (stump) send({ t: "pin", bot: bot, pos: stump, ms: 3200 });
    COL.jobs.push({ at: Date.now() + (stump ? 1600 : 0), bot: bot, args: a });
}
function colorStep(now) {
    COL.jobs = COL.jobs.filter(function (j) { if (now < j.at) return true; safe("colour rpc", function () { send({ t: "rpc", bot: j.bot, name: "InitializeNoobMaterial", args: j.args, cache: true }); }); return false; });
    if (!p.rainbow || !L.status || now - (COL.rbAt || 0) < 700) return;
    COL.rbAt = now;
    var stump = capsuleCenter(), bots = L.status.bots.filter(function (b) { return b.stage === "room" && !b.ghost; });
    bots.forEach(function (b, s) {
        if (stump) send({ t: "pin", bot: b.i, pos: [stump[0] + Math.cos(s / bots.length * 6.283) * 0.15, stump[1], stump[2] + Math.sin(s / bots.length * 6.283) * 0.15], ms: 1500 });
        var a = colorArgs(hsv(((now / 1000) * 0.15 + s / Math.max(1, bots.length)) % 1)); if (a) send({ t: "rpc", bot: b.i, name: "InitializeNoobMaterial", args: a, cache: true });
    });
}
function C4(c) { return [c.field("r").value, c.field("g").value, c.field("b").value]; }
function myColor() {
    var r = myNetRig() || fieldOf(G.tagger, ["offlineVRRig"]);
    var c = opt(function () { return C4(r.field("materialsToChangeTo").value.get(0).method("get_color").invoke()); }, null);
    if (!c) c = opt(function () { var PP = core().class("UnityEngine.PlayerPrefs"); return ["redValue", "greenValue", "blueValue"].map(function (k) { return PP.method("GetFloat", 2).invoke(Il2Cpp.string(k), 0); }); }, null);
    if (!c) throw new Error("couldn't read your colour");
    return c;
}
function myFit() {
    var r = myNetRig(); if (!r) throw new Error("no networked rig of yours yet");
    var items = r.field("cosmeticSet").value.field("items").value, names = [];
    for (var i = 0; i < items.length; i++) names.push(str(items.get(i).field("itemName").value) || "null");
    return names;
}
function botsFit(names) {
    BOTFIT = names;
    if (C.VRRig && findM(C.VRRig, "UpdateCosmetics")) send({ t: "rpc", bot: -1, name: "UpdateCosmetics", args: [{ t: "sa", v: names }], cache: true });
    else if (C.VRRig && findM(C.VRRig, "UpdateCosmeticsWithTryon")) send({ t: "rpc", bot: -1, name: "UpdateCosmeticsWithTryon", args: [{ t: "sa", v: names }, { t: "sa", v: names.map(function () { return "null"; }) }], cache: true });
    else throw new Error("no UpdateCosmetics RPC in this copy");
}
// your custom properties as typed JSON (strings, numbers, bools, string arrays)
function typedOf(o) {
    if (!alive(o)) return { t: "n" };
    var cn = o.class.name;
    if (cn === "String") return { t: "str", v: str(new Il2Cpp.String(o.handle)) };
    var prim = { Int32: "i", Int16: "s", Byte: "y", Single: "f", Double: "d", Boolean: "b" }[cn];
    if (prim) return { t: prim, v: o.field("m_value").value };
    if (cn === "String[]") { var a = new Il2Cpp.Array(o.handle), sv = []; for (var i = 0; i < a.length; i++) sv.push(str(a.get(i))); return { t: "sa", v: sv }; }
    if (cn === "Int32[]") { var b = new Il2Cpp.Array(o.handle), iv = []; for (var j = 0; j < b.length; j++) iv.push(b.get(j)); return { t: "ia", v: iv }; }
    return null;
}
function myProps() {
    var h = localP().method("get_CustomProperties").invoke(), ents = fieldOf(h, ["_entries", "entries"]), out = [];
    for (var i = 0; ents && i < ents.length; i++) {
        var e = ents.get(i); if (Number(e.field("hashCode").value) < 0) continue;
        var k = typedOf(e.field("key").value), v = typedOf(e.field("value").value);
        if (k && v) out.push([k, v]);
    }
    return { t: "h", v: out };
}
// where the ghosts live, by the map's own object names. an area that isn't loaded is found once you go there
var SPOT = { names: { bridge: "bridge", mirror: "mirrors2 (1)", mines: "Reflection Probe Cave Mines" }, parents: { bridge: "ForestObjects" }, at: {}, sent: {}, t: 0 };
var LIVES = { PBBV: "the forest bridge", DAISY09: "the top of the stump", J3VU: "the stump", BANSHEE: "the forest treehouse", TIPTOE: "the forest", RUN: "the forest", ENDISHERE: "the city mirror", STATUE: "the mines" };
function spotStep(now) {
    if (now - SPOT.t < 5000) return;
    SPOT.t = now;
    var out = {}, any = false;
    Object.keys(SPOT.names).forEach(function (k) {
        if (!SPOT.at[k]) {
            var go = C.GO.method("Find", 1).invoke(Il2Cpp.string(SPOT.names[k]));
            // GameObject.Find skips inactive objects; some copies (PEPSI) disable the bridge mesh but keep the forest layout
            if (!alive(go) && SPOT.parents[k]) go = opt(function () { var par = C.GO.method("Find", 1).invoke(Il2Cpp.string(SPOT.parents[k])); return alive(par) ? tr(par).method("Find", 1).invoke(Il2Cpp.string(SPOT.names[k])) : null; }, null);
            if (alive(go)) SPOT.at[k] = pos3(go);
        }
        if (SPOT.at[k] && !SPOT.sent[k]) { SPOT.sent[k] = true; out[k] = SPOT.at[k]; any = true; }
    });
    if (any) send({ t: "spots", at: out });
}
// where each player's report button is on the gazebo board, for the ghosts that pretend to report people
function boardStep(now) {
    var b = SPOT.at.bridge;
    if (!b || !L.status || now - (SPOT.bt || 0) < 3000 || !L.status.bots.some(function (x) { return x.ghost === "PBBV" || x.ghost === "DAISY09"; })) return;
    SPOT.bt = now;
    var K = tryClass(["GorillaPlayerScoreboardLine"]); if (!K) return;
    var all = C.UObj.method("FindObjectsOfType", 1).invoke(K.type.object), rows = [];
    for (var i = 0; all && i < all.length; i++) safe("board line", function () {
        var l = new Il2Cpp.Object(all.get(i).handle), at = pos3(l.field("reportButton").value);
        if (len3([at[0] - b[0] + 11.5, at[1] - b[1] + 10.7, at[2] - b[2] - 1.4]) < 3) rows.push([opt(function () { return Number(l.field("playerActorNumber").value); }, -1)].concat(at));
    });
    rows.sort(function (x, y) { return y[2] - x[2]; });
    if (rows.length) send({ t: "board", rows: rows });
}
// a hat's item id from its shop name ("" = not in this copy)
var HATS = {};
function hatId(name) {
    if (HATS[name] !== undefined) return HATS[name];
    var c = staticInstance(tryClass(["GorillaNetworking.CosmeticsController", "CosmeticsController"])), all = c && fieldOf(c, ["allCosmetics"]), n = alive(all) ? all.method("get_Count").invoke() : 0, id = "";
    if (!n) return "";   // catalog not loaded yet
    for (var i = 0; i < n && !id; i++) {
        var it = all.method("get_Item").invoke(i), item = str(it.field("itemName").value);
        if ([item, str(it.field("displayName").value), opt(function () { return str(it.field("overrideDisplayName").value); }, "")].indexOf(name) >= 0) id = item;
    }
    log(id ? name + " is item " + id : "no " + name + " in this copy");
    return (HATS[name] = id);
}
// the bot's account doesn't own the hat (or the fit you picked), so your game would hide it: allow it on the bot's rig (on your headset)
function hatStep(now) {
    if (!L.status || now - (HATS_AT.t || 0) < 2000) return;
    HATS_AT.t = now;
    var want = {}, any = false;
    L.status.bots.forEach(function (b) {
        if (b.stage !== "room") return;
        var id = b.hat && hatId(b.hat), l = id ? [id] : !b.ghost && BOTFIT ? BOTFIT.filter(function (n) { return n !== "null" && n !== "NOTHING"; }) : [];
        if (l.length) { want[b.actor] = l; any = true; }
    });
    if (!any) return;
    var rigs = C.UObj.method("FindObjectsOfType", 1).invoke(C.VRRig.type.object);
    for (var i = 0; rigs && i < rigs.length; i++) {
        var r = new Il2Cpp.Object(rigs.get(i).handle), pv = opt(function () { return goComp(r.method("get_gameObject").invoke(), C.PView); }, null);
        var ids = pv && want[opt(function () { return Number(pv.method("get_OwnerActorNr").invoke()); }, -1)]; if (!ids) continue;
        var have = str(r.field("concatStringOfCosmeticsAllowed").value);
        var add = ids.filter(function (x) { return have.indexOf(x) < 0; }).join("");
        if (add) { r.field("concatStringOfCosmeticsAllowed").value = Il2Cpp.string(have + add); r.method("SetCosmeticsActive").invoke(); }
    }
}
var HATS_AT = {};
// everyone else in the room for the PC's map: [actor, name, x, y, z], 5 times a second. who owns which rig is looked up
// every 2 s (rigs are pooled); the PC leaves its own bots out
var PPL = { at: 0, findAt: 0, list: [] };
function peopleStep(now) {
    if (now - PPL.at < 200) return;
    PPL.at = now;
    if (!inRoom()) { PPL.list = []; PPL.findAt = 0; return; }
    if (now - PPL.findAt > 2000) {
        PPL.findAt = now; PPL.list = [];
        var names = {}, pls = opt(function () { return pn("get_PlayerListOthers"); }, null);
        for (var k = 0; pls && k < pls.length; k++) names[actorOf(pls.get(k))] = opt(function () { return str(pls.get(k).method("get_NickName").invoke()); }, "") || "?";
        var rigs = C.UObj.method("FindObjectsOfType", 1).invoke(C.VRRig.type.object);
        for (var i = 0; rigs && i < rigs.length; i++) {
            var r = new Il2Cpp.Object(rigs.get(i).handle), pv = opt(function () { return goComp(r.method("get_gameObject").invoke(), C.PView); }, null), a = pv ? opt(function () { return Number(pv.method("get_OwnerActorNr").invoke()); }, -1) : -1;
            if (names[a] !== undefined) { PPL.list.push({ a: a, n: names[a].slice(0, 24), r: r }); delete names[a]; }
        }
    }
    var out = [];
    PPL.list.forEach(function (x) { if (!gone(x.r)) out.push([x.a, x.n].concat(pos3(x.r).map(r2))); });
    linkWrite({ t: "people", list: out });
}
// pick on a player: the normal bots go round them (selected formation, in their face, or a cage), point and jab at them,
// can copy their name and blast a sound at them. their position goes to the PC at 10 Hz; the PC stops 2 s after it stops
var TGT = { actor: -1, name: "", rig: null, pv: null, findAt: 0, at: 0, doI: { v: 0 }, armI: { v: 0 }, copy: { v: false }, snd: { v: 0 } };
var TGT_DO = ["Formation", "In Their Face", "Cage", "Rain", "Charge", "Inside Them", "Stack On Head", "Tornado", "Conga Behind Them"], TGT_ARMS = ["Point And Jab", "Slap", "Throw", "None"];
function rigOfActor(a) {
    var rigs = C.UObj.method("FindObjectsOfType", 1).invoke(C.VRRig.type.object);
    for (var i = 0; rigs && i < rigs.length; i++) {
        var r = new Il2Cpp.Object(rigs.get(i).handle), pv = opt(function () { return goComp(r.method("get_gameObject").invoke(), C.PView); }, null);
        if (pv && opt(function () { return Number(pv.method("get_OwnerActorNr").invoke()); }, -1) === a) return { r: r, pv: pv };
    }
    return null;
}
// debug for the PEPSI "ghost sticks to me" bug: where this game actually draws each ghost's views, sent to the PC log
var PROBE = { at: 0 };
function probeStep(now) {
    if (now - PROBE.at < 1000 || !L.status || !inRoom()) return;
    PROBE.at = now;
    var ghosts = L.status.bots.filter(function (x) { return x.ghost && x.actor > 0; }).map(function (x) { return x.actor; });
    if (!ghosts.length) return;
    var pvs = C.UObj.method("FindObjectsOfType", 1).invoke(C.PView.type.object), r = [];
    for (var i = 0; pvs && i < pvs.length; i++) {
        var pv = new Il2Cpp.Object(pvs.get(i).handle), a = opt(function () { return Number(pv.method("get_OwnerActorNr").invoke()); }, -1);
        if (ghosts.indexOf(a) < 0) continue;
        var go = pv.method("get_gameObject").invoke();
        // rig state: why a ghost sits at 0,0,0 (2nd summon on PEPSI)
        var rs = opt(function () {
            var rig = goComp(go, C.VRRig); if (!rig) return " rig=none";
            var sp = rig.field("syncPos").value;
            return " active=" + go.method("get_activeInHierarchy").invoke() + " enabled=" + rig.method("get_enabled").invoke() +
                " syncPos=" + [sp.field("x").value, sp.field("y").value, sp.field("z").value].map(function (v) { return Number(v).toFixed(1); }).join(",") +
                " myPlayer=" + (rig.field("myPlayer").value.isNull() ? "null" : "set");
        }, " rig=?");
        r.push([a, opt(function () { return Number(pv.method("get_ViewID").invoke()); }, -1), opt(function () { return String(go.method("get_name").invoke()).replace(/"/g, ""); }, "?") + rs].concat(pos3(pv)));
    }
    var me = opt(function () { return pos3(C.Tagger.method("get_Instance").invoke()); }, null);
    if (r.length) linkWrite({ t: "probe", r: r, me: me });
}
function targetStep(now) {
    if (TGT.actor < 0 || now - TGT.at < 100 || !inRoom()) return;
    TGT.at = now;
    // rigs are pooled: a rig whose owner changed isn't them any more
    if (alive(TGT.rig) && opt(function () { return Number(TGT.pv.method("get_OwnerActorNr").invoke()); }, -1) !== TGT.actor) TGT.rig = null;
    if (!alive(TGT.rig)) {
        if (now - TGT.findAt < 1000) return;
        TGT.findAt = now;
        var arr = opt(function () { return pn("get_PlayerListOthers"); }, null), here = false;
        for (var i = 0; arr && i < arr.length; i++) if (actorOf(arr.get(i)) === TGT.actor) here = true;
        if (!here) { notify(TGT.name + " left", 3, "info", "PC Bots"); targetStop(); return; }
        var f0 = rigOfActor(TGT.actor); if (!f0) return; TGT.rig = f0.r; TGT.pv = f0.pv;
    }
    var f = X(tr(TGT.rig).method("get_forward").invoke());
    linkWrite({ t: "target", p: pos3(TGT.rig), f: [f[0], f[2]], name: TGT.name, do: TGT_DO[TGT.doI.v], arms: TGT_ARMS[TGT.armI.v], copy: TGT.copy.v });
    attackStep(now);
}
function targetPick(a, nm) {
    if (!botsInRoom()) throw new Error("spawn some normal bots first");
    TGT.actor = a; TGT.name = nm; TGT.rig = null; TGT.findAt = 0;
    notify("bots are picking on " + nm, 3, "info", "PC Bots");
}
// clone army: the bots wear their cosmetics and colour (with Copy Their Name on, they look just like them)
function targetClone() {
    if (!alive(TGT.rig)) throw new Error("pick a player first");
    var items = TGT.rig.field("cosmeticSet").value.field("items").value, names = [];
    for (var i = 0; i < items.length; i++) names.push(str(items.get(i).field("itemName").value) || "null");
    botsFit(names);
    var c = opt(function () { return C4(TGT.rig.field("materialsToChangeTo").value.get(0).method("get_color").invoke()); }, null);
    if (c) botsColor(c, -1);
    TGT.copy.v = true;
    notify("bots are cloning " + TGT.name, 3, "info", "PC Bots");
}
function targetStop() { TGT.actor = -1; TGT.rig = null; linkWrite({ t: "untarget" }); }
// the sound from up to 8 bots at once (more voices = lag for everyone in the room)
function targetBlast(f) {
    var n = 0; (L.status ? L.status.bots : []).forEach(function (b) { if (b.stage === "room" && !b.ghost && n < 8) { n++; send({ t: "say", bot: b.i, file: f, vol: p.sayVol, loop: true }); } });
    if (!n) throw new Error("no normal bots in the room");
}
// attacks while picking on someone: the bots send the game's own RPCs from their own clients, up to 8 bots per round
// so the room doesn't flood. the master only takes a tag from a bot that is it / infected and close to them (In Their
// Face / Cage); others only show a shot that starts near the shooter's rig. slow / vibrate / tag sounds go to them only
var ATTACKS = [
    ["tag", "Tag"], ["sling", "Slingshot"], ["shotgun", "Shotgun (5 spread)"], ["rainbow", "Rainbow Shots"], ["above", "Shots From Above"],
    ["slow", "Slow Them"], ["vibrate", "Vibrate Them"], ["tagsnd", "Tag Sounds On Them"], ["taps", "Hand Tap Spam"],
    ["brawl", "Paintbrawl Hits"], ["splat", "Splat Effects"], ["drum", "Drum Spam"], ["notes", "Instrument Spam"], ["flash", "Flash Colours"]
];
TGT.atk = {}; ATTACKS.forEach(function (x) { TGT.atk[x[0]] = { v: false }; }); TGT.atkMs = { v: 300 };
var ATK = { at: 0, findAt: 0, m: null, vid: 0, rr: 0, n: 0, list: null, trail: 0 };
function atkMgr(now) {
    if (ATK.m && alive(ATK.m) && now - ATK.findAt < 5000) return ATK.m;
    ATK.findAt = now; ATK.m = null; ATK.vid = 0;
    var m = staticInstance(tryClass(["GorillaGameManager"]));
    if (!alive(m)) { var gm = tryClass(["GorillaGameModes.GameMode"]); m = gm && opt(function () { return gm.method("get_ActiveGameMode").invoke(); }, null); }
    if (!alive(m)) return null;
    var v = fieldOf(m, ["photonView"]) || opt(function () { return goComp(m.method("get_gameObject").invoke(), C.PView); }, null);
    ATK.vid = v ? opt(function () { return Number(v.method("get_ViewID").invoke()); }, 0) : 0;
    ATK.m = ATK.vid ? m : null;
    return ATK.m;
}
// the RPC's own parameters minus PhotonMessageInfo, filled as typed JSON for the PC
function atkArgs(klass, name, fill) {
    var mm = findM(klass, name); if (!mm) return null;
    var out = [];
    mm.parameters.forEach(function (ps) { if (!/PhotonMessageInfo|RpcInfo/.test(ps.type.name)) out.push(fill(ps.type.name, out.length)); });
    return out;
}
// the projectiles in the game's ObjectPools (and a trail): the pool hash is what LaunchSlingshotProjectile sends
function atkProjs() {
    if (ATK.list) return ATK.list;
    ATK.list = [];
    var OP = tryClass(["ObjectPools"]), inst = staticInstance(OP), dict = null;
    if (!inst) return ATK.list;
    OP.fields.forEach(function (fd) { if (!dict && !fd.isStatic && fd.type.name.indexOf("Dictionary") >= 0 && fd.type.name.indexOf("SinglePool") >= 0) dict = inst.field(fd.name).value; });
    var ents = alive(dict) ? fieldOf(dict, ["_entries", "entries"]) : null;
    for (var i = 0; ents && i < ents.length; i++) {
        var e = ents.get(i); if (Number(e.field("hashCode").value) < 0) continue;
        var go = opt(function () { return e.field("value").value.field("objectToPool").value; }, null); if (!alive(go)) continue;
        var nm = str(go.method("get_name").invoke()), h = Number(e.field("key").value);
        if (/trail/i.test(nm)) { if (!ATK.trail) ATK.trail = h; }
        else if (/projectile|ball|rock|egg|pie/i.test(nm) && !/impact|fx|pop/i.test(nm)) ATK.list.push(h);
    }
    log("bot slingshot: " + ATK.list.length + " projectiles in the pool");
    return ATK.list;
}
function atkTag(m, b) {
    var k = findM(m.class, "ReportTagRPC") ? "ReportTagRPC" : findM(m.class, "ReportTag", 2) ? "ReportTag" : null;
    if (!k) throw new Error("no tag report RPC in this copy");
    // ReportTagRPC(tagged) / ReportTag(tagged, tagger)
    send({ t: "rpc", bot: b.i, name: k, viewId: ATK.vid, args: atkArgs(m.class, k, function (t, n) { return { t: "p", v: n === 0 ? TGT.actor : b.actor }; }) });
}
function sub(a, c) { return [a[0] - c[0], a[1] - c[1], a[2] - c[2]]; }
function norm(d) { var l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]) || 1; return d.map(function (x) { return x / l; }); }
// one shot from `from` along unit `dir`
function atkShot(m, b, from, dir, rainbow) {
    var l = atkProjs(); if (!l.length) throw new Error("no projectile pool in this copy");
    var hash = rainbow ? l[Math.floor(Math.random() * l.length)] : l[0], vel = dir.map(function (x) { return x * 25; });
    from = from.map(function (x, i) { return x + dir[i] * 0.3; });
    send({ t: "rpc", bot: b.i, name: "LaunchSlingshotProjectile", viewId: ATK.vid, args: atkArgs(m.class, "LaunchSlingshotProjectile", function (t, n) {
        if (n === 0) return { t: "v3", v: from };
        if (n === 1) return { t: "v3", v: vel };
        if (n === 2) return { t: "i", v: hash };
        if (n === 3) return { t: "i", v: ATK.trail };
        if (t.indexOf("Boolean") >= 0) return { t: "b", v: false };
        if (t.indexOf("Single") >= 0) return { t: "f", v: 1 };
        return { t: "i", v: ++ATK.n };
    }) });
}
function atkShoot(m, b, at, a) {
    if (!findM(m.class, "LaunchSlingshotProjectile")) throw new Error("this copy has no LaunchSlingshotProjectile RPC");
    var r = rigOfActor(b.actor); if (!r) return;
    var from = pos3(r.r); from[1] += 0.5;
    var head = [at[0], at[1] + 0.3, at[2]], dir = norm(sub(head, from)), rb = a.rainbow.v;
    if (a.sling.v || (rb && !a.shotgun.v)) atkShot(m, b, from, dir, rb);
    if (a.shotgun.v) for (var k = 0; k < 5; k++) atkShot(m, b, from, norm(dir.map(function (x) { return x + (Math.random() - 0.5) * 0.35; })), rb);
    // straight down onto their head from 0.6 m above the bot (the bot is the shooter, so start near its rig)
    if (a.above.v) atkShot(m, b, [from[0], from[1] + 0.6, from[2]], norm(sub(head, [from[0], from[1] + 0.6, from[2]])), rb);
}
// status effects: on their rig (newer old builds) or the game manager, sent to them only
function atkStatus(m, b, names) {
    var fill = function (t) { return t.indexOf("Single") >= 0 ? { t: "f", v: 2 } : t.indexOf("Int32") >= 0 ? { t: "i", v: 0 } : { t: "b", v: true }; };
    for (var i = 0; i < names.length; i++) {
        if (C.VRRig && findM(C.VRRig, names[i]) && TGT.pv) { send({ t: "rpc", bot: b.i, name: names[i], viewId: Number(TGT.pv.method("get_ViewID").invoke()), to: TGT.actor, args: atkArgs(C.VRRig, names[i], fill) }); return; }
        if (findM(m.class, names[i])) { send({ t: "rpc", bot: b.i, name: names[i], viewId: ATK.vid, to: TGT.actor, args: atkArgs(m.class, names[i], fill) }); return; }
    }
    throw new Error(names[0] + " RPC isn't in this copy");
}
function atkTagSound(b) {
    if (!C.VRRig || !findM(C.VRRig, "PlayTagSound") || !TGT.pv) throw new Error("no PlayTagSound RPC in this copy");
    send({ t: "rpc", bot: b.i, name: "PlayTagSound", viewId: Number(TGT.pv.method("get_ViewID").invoke()), to: TGT.actor,
        args: atkArgs(C.VRRig, "PlayTagSound", function (t, n) { return n === 0 ? { t: "i", v: Math.floor(Math.random() * 3) } : { t: "f", v: 1 }; }) });
}
// an RPC on the bot's own rig: everyone sees / hears it where the bot is (in their face)
function atkOwn(b, name, fill) {
    if (!C.VRRig || !findM(C.VRRig, name)) throw new Error("no " + name + " RPC in this copy");
    send({ t: "rpc", bot: b.i, name: name, args: atkArgs(C.VRRig, name, fill) });
}
function rnd(n) { return Math.floor(Math.random() * n); }
// PlayHandTap(soundIndex, isLeftHand, volume)
function atkTaps(b) { atkOwn(b, "PlayHandTap", function (t, n) { return n === 0 ? { t: "i", v: rnd(10) } : t.indexOf("Boolean") >= 0 ? { t: "b", v: Math.random() < 0.5 } : { t: "f", v: 999 }; }); }
// PlayDrum(drumIndex, volume)
function atkDrum(b) { atkOwn(b, "PlayDrum", function (t, n) { return n === 0 ? { t: "i", v: rnd(6) } : { t: "f", v: 999 }; }); }
// PlaySelfOnlyInstrument(selfOnlyIndex, noteIndex, volume)
function atkNotes(b) { atkOwn(b, "PlaySelfOnlyInstrument", function (t, n) { return n === 0 ? { t: "i", v: rnd(3) } : n === 1 ? { t: "i", v: rnd(12) } : { t: "f", v: 999 }; }); }
// InitializeNoobMaterial(r, g, b, leftHanded): not cached, so late joiners don't replay it
function atkFlash(b) { atkOwn(b, "InitializeNoobMaterial", function (t) { return t.indexOf("Boolean") >= 0 ? { t: "b", v: false } : { t: "f", v: Math.random() }; }); }
// paintbrawl: ReportSlingshotHit(tagged, hitLocation, projectileCount) to the master, who takes a balloon off them
function atkBrawl(m, b, at) {
    if (!findM(m.class, "ReportSlingshotHit")) throw new Error("no ReportSlingshotHit (not a paintbrawl room?)");
    var c = ++ATK.n;
    send({ t: "rpc", bot: b.i, name: "ReportSlingshotHit", viewId: ATK.vid, args: atkArgs(m.class, "ReportSlingshotHit", function (t, n) { return n === 0 ? { t: "p", v: TGT.actor } : n === 1 ? { t: "v3", v: [at[0], at[1] + 0.3, at[2]] } : { t: "i", v: c }; }) });
}
// SpawnSlingshotPlayerImpactEffect(hitLocation, r, g, b, a, projectileCount): a coloured splat on them for everyone
function atkSplat(m, b, at) {
    if (!findM(m.class, "SpawnSlingshotPlayerImpactEffect")) throw new Error("no SpawnSlingshotPlayerImpactEffect RPC in this copy");
    var c = ++ATK.n, hit = [at[0] + (Math.random() - 0.5) * 0.4, at[1] + Math.random() * 0.5, at[2] + (Math.random() - 0.5) * 0.4];
    send({ t: "rpc", bot: b.i, name: "SpawnSlingshotPlayerImpactEffect", viewId: ATK.vid, args: atkArgs(m.class, "SpawnSlingshotPlayerImpactEffect", function (t, n) {
        if (n === 0) return { t: "v3", v: hit };
        if (t.indexOf("Single") >= 0) return { t: "f", v: n === 4 ? 1 : Math.random() };
        return { t: "i", v: c };
    }) });
}
function attackStep(now) {
    var a = TGT.atk;
    if (!ATTACKS.some(function (x) { return a[x[0]].v; }) || !alive(TGT.rig) || now - ATK.at < TGT.atkMs.v) return;
    ATK.at = now;
    var m = atkMgr(now); if (!m) return;
    var at = pos3(TGT.rig), list = (L.status ? L.status.bots : []).filter(function (b) { return b.stage === "room" && !b.ghost && b.actor > 0; });
    var shoot = a.sling.v || a.shotgun.v || a.rainbow.v || a.above.v;
    for (var k = 0; k < Math.min(8, list.length); k++) {
        var b = list[(ATK.rr + k) % list.length];
        if (a.tag.v) safe("bot tag", function () { atkTag(m, b); });
        if (shoot) safe("bot slingshot", function () { atkShoot(m, b, at, a); });
        if (a.taps.v) safe("bot hand taps", function () { atkTaps(b); });
        if (a.brawl.v) safe("bot paintbrawl hit", function () { atkBrawl(m, b, at); });
        if (a.splat.v) safe("bot splat", function () { atkSplat(m, b, at); });
        if (a.drum.v) safe("bot drums", function () { atkDrum(b); });
        if (a.notes.v) safe("bot instrument", function () { atkNotes(b); });
        if (a.flash.v) safe("bot flash", function () { atkFlash(b); });
        // one bot is enough for what only they get
        if (k > 0) continue;
        if (a.slow.v) safe("bot slow", function () { atkStatus(m, b, ["SetSlowedTime"]); });
        if (a.vibrate.v) safe("bot vibrate", function () { atkStatus(m, b, ["SetTaggedTime", "SetJoinTaggedTime"]); });
        if (a.tagsnd.v) safe("bot tag sound", function () { atkTagSound(b); });
    }
    ATK.rr += 8;
}
// ghost abilities from the PC (Ghosts.cs Do): the game's own RPCs from the ghost's client, on the player you pick on,
// else a random other real player (never you). the PC sends one per ghost every 1.5 s or more; at most 4 a second here
var GFX = { at: 0, vic: {}, rig: {}, modeAt: 0 };
var GFX_SHOT = { sling: { v: true }, shotgun: { v: false }, rainbow: { v: false }, above: { v: false } }, GFX_SG = { sling: { v: false }, shotgun: { v: true }, rainbow: { v: true }, above: { v: false } };
function gfxVictim(bi) {
    if (TGT.actor >= 0 && alive(TGT.rig)) return { actor: TGT.actor, r: TGT.rig, pv: TGT.pv };
    var bots = {}; L.status.bots.forEach(function (b) { bots[b.actor] = 1; });
    var arr = opt(function () { return pn("get_PlayerListOthers"); }, null), ok = [];
    for (var i = 0; arr && i < arr.length; i++) { var a = actorOf(arr.get(i)); if (a > 0 && !bots[a]) ok.push(a); }
    if (!ok.length) return null;
    var v = GFX.vic[bi]; if (ok.indexOf(v) < 0) v = GFX.vic[bi] = ok[rnd(ok.length)];
    // rigs are pooled: look again every 5 s
    var c = GFX.rig[v]; if (!c || !alive(c.r) || Date.now() - c.t > 5000) { var f = rigOfActor(v); if (!f) return null; c = GFX.rig[v] = { r: f.r, pv: f.pv, t: Date.now() }; }
    return { actor: v, r: c.r, pv: c.pv };
}
function ghostFx(m) {
    var now = Date.now();
    if (!p.ghostFx || !inRoom() || !L.status || now - GFX.at < 250) return;
    var b = L.status.bots.filter(function (x) { return x.i === m.bot && x.stage === "room" && x.actor > 0; })[0]; if (!b) return;
    if (m.fx === "mode") {   // TipToe: Hunt <-> Infection, through gtag_copies' safe switch. master only, once a minute
        if (now - GFX.modeAt < 60000 || !isMaster() || typeof globalThis.__gtcGhostMode !== "function") return;
        GFX.at = GFX.modeAt = now; globalThis.__gtcGhostMode(); return;
    }
    if (m.fx === "flicker") {   // PBBV: through gtag_copies, which takes master for it
        var fv = typeof globalThis.__gtcGhostMat === "function" && gfxVictim(m.bot); if (!fv) return;
        GFX.at = now; globalThis.__gtcGhostMat(fv.actor); return;
    }
    var mg = atkMgr(now); if (!mg) return;
    if (m.fx === "tag") {   // WHISPER, told to tag m.vic (can be you)
        if (!(m.vic > 0)) return;
        GFX.at = now;
        var r = typeof globalThis.__gtcTag === "function" ? globalThis.__gtcTag(m.vic, b.actor) : "go";
        if (r !== "go") { send({ t: "tagres", bot: m.bot, vic: m.vic, r: r }); return; }
        var was = TGT.actor; TGT.actor = m.vic;
        try { atkTag(mg, b); } finally { TGT.actor = was; }
        return;
    }
    var v = gfxVictim(m.bot); if (!v) return;
    GFX.at = now;
    // the attack helpers aim at TGT: point it at the victim for this one call
    var ta = TGT.actor, tp = TGT.pv; TGT.actor = v.actor; TGT.pv = v.pv;
    try {
        var at = pos3(v.r);
        if (m.fx === "sling" || m.fx === "shotgun") atkShoot(mg, b, at, m.fx === "sling" ? GFX_SHOT : GFX_SG);
        else if (m.fx === "slow") atkStatus(mg, b, ["SetSlowedTime"]);
        else if (m.fx === "splat") atkSplat(mg, b, at);
        else if (m.fx === "tagsnd") atkTagSound(b);
    } finally { TGT.actor = ta; TGT.pv = tp; }
}
function ghost(name) {
    if (!inRoom()) throw new Error("join a room first");
    send(buildCfg()); L.cfgKey = cfgKey();
    send({ t: "ghost", name: name, n: p.namoN, sound: !!p.ghostSound });
    notify("summoning " + name + (LIVES[name] && SPOT.at.bridge ? ": look in " + LIVES[name] : ""), 5, "info", "Ghosts");
}
// a ghost's own colour and no cosmetics, instead of your look
function ghostLook(b) {
    safe("ghost fit", function () { if (findM(C.VRRig, "UpdateCosmetics")) send({ t: "rpc", bot: b.i, name: "UpdateCosmetics", args: [{ t: "sa", v: myFit().map(function (x, i) { return (i === 0 && b.hat && hatId(b.hat)) || "null"; }) }], cache: true }); });
    safe("ghost colour", function () { botsColor(b.rgb, b.i); });
}
var LOOK = { done: {}, rgb: {} };
function lookStep(now) {
    if (!L.status) return;
    L.status.bots.forEach(function (b) {
        if (b.stage !== "room") { delete LOOK.done[b.i]; return; }
        if (!b.ghost && !p.lookOnJoin) return;
        var k = b.i + ":" + b.actor;
        // a ghost that changes colour (Daisy09) does it while it has vanished
        if (b.ghost && LOOK.done[b.i] === k && LOOK.rgb[b.i] !== String(b.rgb)) { LOOK.rgb[b.i] = String(b.rgb); safe("ghost colour", function () { botsColor(b.rgb, b.i); }); }
        if (LOOK.done[b.i] === k) return;
        if (!LOOK.done["at" + k]) { LOOK.done["at" + k] = now + 2500; return; }
        if (now < LOOK.done["at" + k]) return;
        LOOK.done[b.i] = k;
        if (b.ghost) { LOOK.rgb[b.i] = String(b.rgb); ghostLook(b); return; }
        safe("look props", function () { send({ t: "props", bot: b.i, props: myProps() }); });
        safe("look fit", function () { var f = BOTFIT || myFit(); if (C.VRRig && findM(C.VRRig, "UpdateCosmetics")) send({ t: "rpc", bot: b.i, name: "UpdateCosmetics", args: [{ t: "sa", v: f }], cache: true }); });
        safe("look colour", function () { botsColor(myColor(), b.i); });
    });
}

// ------------------------------------------------------------------------------------------
// replay / tracker / soundboard commands
// ------------------------------------------------------------------------------------------
var RC = { sent: null };
function recStep() {
    var want = !!p.recOn && inRoom(), k = want + "|" + p.recLen + "|" + p.recMe;
    if (RC.sent === k) return;
    if (RC.sent !== null || want) send(want ? { t: "rec", do: "start", len: p.recLen, me: p.recMe } : { t: "rec", do: "stop" });
    RC.sent = k;
}
function replay(file) { send({ t: "rec", do: "play", place: p.rpPlace, names: p.rpNames, loop: p.rpLoop, file: file || "" }); if (p.recOn) p.recOn = false; RC.sent = null; }
var trk = { sent: "", res: {}, names: {}, now: false, joinedAt: 0 };
function trkIds() { return String(p.trackIds || "").split(/[\s,;]+/).map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 50); }
function trkStep() {
    var k = JSON.stringify([p.trackOn, trkIds(), p.trackSec]);
    if (k === trk.sent && !trk.now) return;
    send({ t: "track", on: !!p.trackOn, ids: trkIds(), sec: p.trackSec, now: trk.now });
    trk.sent = k; trk.now = false;
}
function trkAdd(uid, name) {
    if (!uid) throw new Error("no user id for " + name);
    var ids = trkIds(); if (ids.indexOf(uid) < 0) { ids.push(uid); p.trackIds = ids.join(", "); }
    trk.names[uid] = name;
    notify("tracking " + name + (p.trackOn ? "" : " (turn on Player Tracker)"), 3, "success", "PC Tracker");
}
function joinCode(code) {
    markIntent();
    var pnc = staticInstance(C.PNC);
    if (pnc && findM(pnc.class, "AttemptToJoinSpecificRoom")) {
        var m = findM(pnc.class, "AttemptToJoinSpecificRoom"), args = [Il2Cpp.string(code)];
        for (var i = 1; i < m.parameterCount; i++) args.push(0);
        m.bind(pnc).invoke.apply(m.bind(pnc), args);
    } else { if (inRoom()) pn("LeaveRoom", [false]); pn("JoinRoom", [Il2Cpp.string(code), null]); }
}

// ------------------------------------------------------------------------------------------
// messages from the PC
// ------------------------------------------------------------------------------------------
function handle(m) {
    switch (m.t) {
        case "hello": L.hello = true; L.sounds = m.sounds || []; L.replays = m.replays || []; log("PC: " + m.v); notify("connected to the PC (" + m.v + ")", 3, "success", "PC Bots"); L.ghosts = m.ghosts || []; break;
        case "status": L.status = m; break;
        case "gfx": safe("ghost " + m.fx, function () { if (m.vic > 0) GFX.vic[m.bot] = m.vic; ghostFx(m); }); break;   // vic: who that ghost is after (not you)
        case "ground": safe("ground", function () {
            var r = []; m.q.forEach(function (q) { var y = groundY([q[1], q[2], q[3]]); if (y !== null) r.push([q[0], q[1], y, q[3]]); });
            if (r.length) linkWrite({ t: "ground", r: r });
        }); break;
        case "sight": safe("sight", function () {
            var r = m.q.map(function (q) { return [q[0], walkable([q[1], q[2], q[3]], [q[4], q[5], q[6]]) ? 1 : 0]; });
            if (r.length) linkWrite({ t: "sight", r: r });
        }); break;
        case "log": log("PC: " + m.m); L.logs.push(m.m); if (L.logs.length > 6) L.logs.shift(); break;
        case "notify": notify(String(m.m).slice(0, 140), 4, m.kind === "error" ? "error" : m.kind === "success" ? "success" : m.kind === "warning" ? "warning" : "info", "PC Bots"); break;
        case "sounds": L.sounds = m.list || []; break;
        case "found": L.found = m; break;
        case "replays": L.replays = m.list || []; break;
        case "full": safe("make room", function () { makeRoom(m.need || 1); }); break;
        case "tracked": {
            var nm = trk.names[m.id] || String(m.id).slice(0, 10);
            notify(nm + (m.event === "online" ? " came online" : m.event === "moved" ? " moved to " + m.room : " is in " + m.room), 4, "info", "PC Tracker");
            if (p.trackAuto && m.room && m.room !== roomName() && Date.now() - trk.joinedAt > 20000) {
                trk.joinedAt = Date.now();
                log("tracker: joining " + nm + " in " + m.room);
                safe("tracker join", function () { joinCode(m.room); });
            }
            break;
        }
    }
}

// ------------------------------------------------------------------------------------------
var ME = { at: 0, cfgAt: 0 };
function cfgKey() { return [roomName(), opt(function () { return actorOf(localP()); }, -1), opt(function () { return str(mainCli().method("get_AppVersion").invoke()); }, "")].join("|"); }
onFrame(function () {
    if (!init()) return;
    var now = Date.now();
    wrStep(now);
    if (!p.pcOn) { if (L.conn) linkDrop("off"); L.state = "off"; L.replaced = false; L.retryAt = 0; return; }
    if (!L.conn) { if (now >= L.retryAt) linkConnect(); return; }
    while (L.inbox.length) { var m = L.inbox.shift(); try { handle(m); } catch (e) { log("PC message failed: " + e); } }
    if (!L.hello) return;
    if (SCAN) try { scanStep(); } catch (e) { SCAN = null; log("map scan: " + e); notify("map scan stopped: " + String(e).slice(0, 100), 4, "error", "Map Scan"); }
    // the game / room for the PC whenever it changes (the bots follow you between rooms)
    if (now - ME.cfgAt > 1000) {
        ME.cfgAt = now;
        var k = cfgKey();
        if (k !== L.cfgKey && inRoom()) safe("cfg", function () { send(buildCfg()); L.cfgKey = k; });
        var sk = JSON.stringify([p.botMode, p.botRadius, p.botSpin, p.botFace, p.botDelay, p.botNameStyle, p.botName, p.botMaster]);
        if (sk !== L.setKey) safe("set", function () { sendSet(); L.setKey = sk; });
        safe("tracker", trkStep);
        safe("record", recStep);
        safe("spots", function () { spotStep(now); });
        safe("hats", function () { hatStep(now); });
        safe("board", function () { boardStep(now); });

    }
    if (now - (GN.at || 0) >= 250 && inRoom()) {
        GN.at = now;
        safe("gorillanot", gnSync);
        // new room with bots wanted: make room for them there too
        var rn = roomName();
        if (rn && rn !== GN.room) { GN.room = rn; if (botsActive()) safe("make room", function () { makeRoom(p.botCount - botsInRoom()); }); }
    }
    // where you are, 10 Hz (every frame for Me + Bot legs: the PC sends the legs the moment it hears, so they keep up)
    var legsMe = p.legMode === "Me + Bot";
    var lk = JSON.stringify([p.legMode, p.legStyle, p.legHeight, p.legMove, p.legSpiderHeight, p.legOffset, p.legSpread, p.legStep]);
    if (lk !== L.legKey) safe("legs", function () { send({ t: "legs", mode: p.legMode, style: p.legStyle, height: p.legHeight, move: p.legMove, spiderHeight: p.legSpiderHeight, offset: p.legOffset, spread: p.legSpread, step: p.legStep }); L.legKey = lk; });
    safe("legs ride", legRide);
    if ((legsMe || now - ME.at >= 100) && inRoom()) {
        var slow = now - ME.at >= 100;
        if (slow) ME.at = now;
        safe("me", function () {
            var r = myNetRig(), h = headT(); if (!r || !h) return;
            var f = X(h.method("get_forward").invoke());
            var at = pos3(r);
            if (slow) ME.g = botsActive() ? opt(function () { return groundY(at); }, null) : null;   // the ground ray stays at 10 Hz
            var msg = { t: "me", p: at, f: [f[0], f[2]], g: ME.g === undefined ? null : ME.g };
            // Two Bots joystick: left stick as a world speed (m/s, head-relative), the PC walks the creature with it
            if (p.legMode === "Two Bots" && p.legMove === "Joystick") {
                var l = input.stick(0), lx = Math.abs(l[0]) < 0.15 ? 0 : l[0], ly = Math.abs(l[1]) < 0.15 ? 0 : l[1], fl = Math.hypot(f[0], f[2]) || 1, fx = f[0] / fl, fz = f[2] / fl;
                msg.j = [(fx * ly + fz * lx) * p.legSpeed, (fz * ly - fx * lx) * p.legSpeed];
            }
            linkWrite(msg);
        });
    }
    safe("dance", function () { danceStep(now); });
    safe("colour", function () { colorStep(now); });
    safe("looks", function () { lookStep(now); });
    safe("target", function () { targetStep(now); });
    safe("people", function () { peopleStep(now); });
    safe("probe", function () { probeStep(now); });
});
onDisable(function () { wrFree(); try { if (L.conn) linkDrop("plugin off"); } catch (e) {} });

// Me + Bot legs: you ride the bot. your player is held this high over the ground (no falling: you sit on it) and
// with Move With Joystick the left stick walks you (head-relative). moved like a teleport: the locomotion's last
// head / hand positions move along, or it would read the jump as an arm push
var LEG = { pl: null, rb: null, at: 0, gy: null, gAt: 0, moving: false };
function legHeightNow() { return p.legStyle === "Spider" ? p.legSpiderHeight : p.legHeight; }
function setV(v, x, y, z) { v.field("x").value = x; v.field("y").value = y; v.field("z").value = z; }
function legRide() {
    if (p.legMode !== "Me + Bot" || !inRoom()) { LEG.at = 0; LEG.moving = false; return; }
    var now = Date.now(), dt = LEG.at ? Math.min(0.05, (now - LEG.at) / 1000) : 0; LEG.at = now;
    if (!alive(LEG.pl)) { LEG.pl = staticInstance(tryClass(["GorillaLocomotion.Player", "GorillaLocomotion.GTPlayer"])); LEG.rb = null; }
    var pl = LEG.pl; if (!pl) return;
    if (!alive(LEG.rb)) {
        LEG.rb = fieldOf(pl, ["playerRigidBody", "playerRigidbody", "<playerRigidBody>k__BackingField"]);
        if (!alive(LEG.rb)) { LEG.rb = null; pl.class.fields.forEach(function (fd) { if (!LEG.rb && fd.type.name === "UnityEngine.Rigidbody" && !fd.isStatic) LEG.rb = pl.field(fd.name).value; }); }
        if (!alive(LEG.rb)) { LEG.rb = null; return; }
    }
    var r = myNetRig(), h = headT(); if (!r || !h) return;
    var rp = pos3(r);
    if (now - LEG.gAt >= 100) { LEG.gAt = now; LEG.gy = opt(function () { return groundY(rp); }, null); }
    var d = [0, 0, 0], v = X(LEG.rb.method("get_velocity").invoke()), stick = false;
    if (p.legMove === "Joystick") {
        var l = input.stick(0), lx = Math.abs(l[0]) < 0.15 ? 0 : l[0], ly = Math.abs(l[1]) < 0.15 ? 0 : l[1];
        if (lx || ly) {
            var f = X(h.method("get_forward").invoke()), fl = Math.hypot(f[0], f[2]) || 1, fx = f[0] / fl, fz = f[2] / fl, sp = p.legSpeed * dt;
            d[0] = (fx * ly + fz * lx) * sp; d[2] = (fz * ly - fx * lx) * sp; stick = true;
        }
    }
    if (LEG.gy !== null && dt > 0) { var dy = LEG.gy + legHeightNow() - rp[1]; if (Math.abs(dy) > 0.005) d[1] = dy * Math.min(1, dt * 12); }   // ease up onto the legs
    // hovering on the legs: no fall speed builds up; joystick: the stick is the only sideways speed
    LEG.rb.method("set_velocity").invoke([p.legMove === "Joystick" ? 0 : v[0], 0, p.legMove === "Joystick" ? 0 : v[2]]);
    LEG.moving = stick;
    if (!d[0] && !d[1] && !d[2]) return;
    [["lastHeadPosition"], ["lastLeftHandPosition", "dfzb"], ["lastRightHandPosition", "dfzc"]].forEach(function (ns) {
        for (var i = 0; i < ns.length; i++) { try { var fv = pl.field(ns[i]).value, c = X(fv); setV(fv, c[0] + d[0], c[1] + d[1], c[2] + d[2]); return; } catch (e) {} }
    });
    var np = pos3(pl); np = [np[0] + d[0], np[1] + d[1], np[2] + d[2]];
    try { LEG.rb.method("set_position").invoke(np); } catch (e) {}
    tr(pl).method("set_position").invoke(np);
}

// ------------------------------------------------------------------------------------------
// cosmetics switcher (the same block is in gtag_pcbots.js and gorilla_tag.js; WA is what differs):
// item pictures by category and a live picture of whoever wears them, worn through the game's CosmeticsController
// ------------------------------------------------------------------------------------------
var WR = { key: "", items: [], i: 0, cats: [], cat: { v: 0 }, sel: { v: -1 }, turn: { v: 0 }, left: { v: false }, worn: {}, wornAt: 0, pics: {}, ring: [], cam: null, rt: null, go: null, want: 0, at: 0, err: "" };
function wrOk(o) { return !!o && !(o.isNull && o.isNull()); }
function wrNum(v) { return typeof v === "number" ? v : Number(v.field("value__").value); }
// only JS holds these, so they're pinned or the game's GC would take them
function wrTexture(size, depth) {
    var K = core().class("UnityEngine.RenderTexture"), t = K.alloc(), ctor = null, pin = t.ref(true);
    K.methods.forEach(function (m) { if (!ctor && m.name === ".ctor" && m.parameterCount === 3 && m.parameters.every(function (q) { return q.type.name === "System.Int32"; })) ctor = m; });
    ctor.bind(t).invoke(size, size, depth);
    t.method("set_hideFlags").invoke(32); // DontUnloadUnusedAsset: survives map loads
    t.method("Create").invoke();
    return { t: t, pin: pin };
}
function wrKill(o) { try { core().class("UnityEngine.Object").method("Destroy", 1).invoke(o); } catch (e) {} }
function wrFree() {
    if (WR.go) wrKill(WR.go);
    Object.keys(WR.pics).map(function (k) { return WR.pics[k]; }).concat([WR.rt]).forEach(function (x) { if (x) { try { x.t.method("Release").invoke(); } catch (e) {} wrKill(x.t); x.pin.free(); } });
    WR.go = WR.cam = WR.rt = null; WR.pics = {}; WR.ring = []; WR.at = 0;
}
// an item's picture. most sit together in one big atlas, so its part is copied out; the last 40 are kept
function wrPic(e) {
    if (WR.pics[e.id] !== undefined) return WR.pics[e.id] && WR.pics[e.id].t;
    var it = wrItem(e), sp = it && it.field("itemPicture").value;
    if (!wrOk(sp)) return null;
    WR.pics[e.id] = null;
    safe("item picture", function () {
        var tex = sp.method("get_texture").invoke(), r = sp.method("get_textureRect").invoke(), w = tex.method("get_width").invoke(), h = tex.method("get_height").invoke();
        var f = function (n) { return r.field(n).value; }, RT = core().class("UnityEngine.RenderTexture"), blit = null;
        core().class("UnityEngine.Graphics").methods.forEach(function (m) { if (m.name === "Blit" && m.parameterCount === 4 && m.parameters[2].type.name === "UnityEngine.Vector2") blit = m; });
        var x = WR.ring.length >= 40 ? WR.ring.shift() : null, pic = x ? WR.pics[x] : wrTexture(128, 0), was = RT.method("get_active").invoke();
        if (x) delete WR.pics[x];
        WR.pics[e.id] = pic; WR.ring.push(e.id);
        try { blit.invoke(tex, pic.t, [f("m_Width") / w, f("m_Height") / h], [f("m_XMin") / w, f("m_YMin") / h]); }
        finally { RT.method("set_active").invoke(was); }
    });
    return WR.pics[e.id] && WR.pics[e.id].t;
}
// the game's own item. null when its list changed since it was read (it's read again then)
function wrItem(e) {
    var it = opt(function () { return WA.list().method("get_Item").invoke(e.i); }, null);
    if (it && str(it.field("itemName").value) === e.id) return it;
    WR.key = ""; return null;
}
// reads the item list a bit at a time (thousands of items would freeze a frame). true = done
function wrScan(ctrl, list) {
    var n = list.method("get_Count").invoke(), key = WA.who() + ":" + n;
    if (WR.key !== key) { WR.key = key; WR.items = []; WR.i = 0; WR.cats = []; WR.sel.v = -1; WR.wornAt = 0; }
    if (WR.i >= n) return true;
    for (var k = 0; k < 100 && WR.i < n; k++, WR.i++) {
        var it = list.method("get_Item").invoke(WR.i), id = str(it.field("itemName").value);
        if (!id || id === "null" || id === "NOTHING" || it.field("isNullItem").value) continue;
        WR.items.push({ i: WR.i, id: id, c: wrNum(it.field("itemCategory").value), n: str(it.field("overrideDisplayName").value) || str(it.field("displayName").value) || id });
    }
    if (WR.i < n) return false;
    var names = {}, by = {};
    opt(function () { ctrl.class.nested("CosmeticCategory").fields.forEach(function (f) { if (f.isStatic) names[wrNum(f.value)] = f.name; }); }, null);
    WR.items.sort(function (a, b) { return a.n < b.n ? -1 : a.n > b.n ? 1 : 0; }).forEach(function (e) {
        var nm = names[e.c] || "Category " + e.c; if (["None", "Count", "Set", "Collectable"].indexOf(nm) >= 0) return;
        if (!by[e.c]) WR.cats.push(by[e.c] = { c: e.c, n: nm, items: [], rows: [] });
        by[e.c].items.push(e);
        // getters: only the rows on screen load a picture
        by[e.c].rows.push({ label: e.n, get sub() { return WR.worn[e.id] ? "wearing it, tap to take off" : "tap to wear"; }, get icon() { return opt(function () { return wrPic(e); }, null); } });
    });
    WR.cats.sort(function (a, b) { return a.c - b.c; });
    return true;
}
function wrNames(set) { var a = set.field("items").value, out = []; for (var i = 0; i < a.length; i++) out.push(str(a.get(i).field("itemName").value) || "null"); return out; }
function wrDraw(ui) {
    var ctrl = opt(function () { return WA.ctrl(); }, null), list = ctrl && opt(function () { return WA.list(); }, null), now = Date.now();
    if (!wrOk(ctrl) || !wrOk(list)) { ui.textDisabled("cosmetics aren't loaded yet"); return; }
    try { if (!wrScan(ctrl, list)) { ui.textDisabled("loading items... " + WR.i); return; } }
    catch (x) { ui.textDisabled("can't read this copy's cosmetics: " + String(x).slice(0, 80)); return; }
    if (!WR.cats.length) { ui.textDisabled("no items here yet"); return; }
    if (now - WR.wornAt > 500) { WR.wornAt = now; WR.worn = {}; opt(function () { WA.worn().forEach(function (n) { WR.worn[n] = 1; }); }, null); }
    WR.want = now;
    if (WR.cat.v >= WR.cats.length) WR.cat.v = 0;
    if (ui.chips("##wrcat", WR.cat, WR.cats.map(function (c) { return c.n + " " + c.items.length; }), { multi: false })) WR.sel.v = -1;
    var cat = WR.cats[WR.cat.v], e = cat.items[WR.sel.v];
    if (WR.at && WR.rt) { ui.image(WR.rt.t, 240, 240); if (e) { ui.sameLine(); ui.image(opt(function () { return wrPic(e); }, null), 120, 120); } }
    else ui.textDisabled(WR.err || "preview loading...");
    ui.sliderFloat("Turn##wr", WR.turn, -180, 180);
    ui.checkbox("Left Hand (held items)##wr", WR.left);
    if (ui.listBox("##wrlist", WR.sel, cat.rows, { rows: 6 }) && cat.items[WR.sel.v]) {
        e = cat.items[WR.sel.v];
        run(function () { var it = wrItem(e); if (!it) throw new Error("the item list changed, tap it again"); WA.press(it, WR.left.v); WR.wornAt = 0; });
    }
}
// the picture of whoever wears it: a switched off camera, drawn by hand 5 times a second while the page is open. it only
// sees from 0.55 m in front of them to a bit behind, so the menu and walls don't get in the way
function wrStep(now) {
    if (now - WR.want > 400 || now - WR.at < 200) return;
    try {
        var rig = WA.rig(); if (!wrOk(rig)) { WR.at = 0; WR.err = WA.norig; return; }
        if (!wrOk(WR.cam) || !opt(function () { return !WR.go.field("m_CachedPtr").value.isNull(); }, true)) {
            if (WR.go) wrKill(WR.go);
            WR.rt = WR.rt || wrTexture(256, 16);
            var GO = core().class("UnityEngine.GameObject"), go = GO.alloc(); go.method(".ctor", 1).invoke(Il2Cpp.string("gt_wardrobe"));
            WR.go = go;
            core().class("UnityEngine.Object").method("DontDestroyOnLoad").invoke(go);
            var cam = go.method("AddComponent", 1).invoke(core().class("UnityEngine.Camera").type.object);
            cam.method("set_enabled").invoke(false);
            opt(function () { cam.method("set_stereoTargetEye").invoke(0); }, null); // None: never draws to the headset
            cam.method("set_targetTexture").invoke(WR.rt.t);
            cam.method("set_clearFlags").invoke(2); // SolidColor
            cam.method("set_backgroundColor").invoke([0.12, 0.12, 0.15, 1]);
            cam.method("set_fieldOfView").invoke(30);
            cam.method("set_nearClipPlane").invoke(1.65);
            cam.method("set_farClipPlane").invoke(3.2);
            WR.cam = cam;
        }
        var hd = opt(function () { return rig.field("head").value.field("rigTarget").value; }, null); if (!wrOk(hd)) hd = rig;
        var h = pos3(hd), f = X(tr(hd).method("get_forward").invoke()), a = Math.atan2(f[0], f[2]) + WR.turn.v * Math.PI / 180, d = [Math.sin(a), 0, Math.cos(a)], t = tr(WR.go);
        t.method("set_position").invoke([h[0] + d[0] * 2.2, h[1] - 0.2, h[2] + d[2] * 2.2]);
        t.method("set_rotation").invoke(core().class("UnityEngine.Quaternion").method("LookRotation", 1).invoke([-d[0], 0, -d[2]]));
        WR.cam.method("Render").invoke();
        WR.at = now; WR.err = "";
    } catch (e) { WR.at = 0; WR.want = 0; WR.err = "no preview: " + String(e).slice(0, 80); safe("wardrobe preview", function () { throw e; }); }
}
// who gets dressed: you (what you own) or the normal bots (anything, others only see what the bots' accounts own)
var WHO = { v: 0 }, BOTFIT = null, BOTRIG = { at: 0, r: null };
function plainBots() { return L.status ? L.status.bots.filter(function (b) { return b.stage === "room" && !b.ghost; }) : []; }
function wearOn(i, names) {
    if (!C.VRRig || !findM(C.VRRig, "UpdateCosmetics")) throw new Error("no UpdateCosmetics RPC in this copy");
    send({ t: "rpc", bot: i, name: "UpdateCosmetics", args: [{ t: "sa", v: names }], cache: true });
}
var WA = {
    who: function () { return WHO.v; },
    norig: "nobody to show yet: spawn a normal bot",
    ctrl: function () { return staticInstance(tryClass(["GorillaNetworking.CosmeticsController", "CosmeticsController"])); },
    list: function () { return WA.ctrl().field(WHO.v ? "allCosmetics" : "unlockedCosmetics").value; },
    worn: function () { return WHO.v ? BOTFIT || [] : wrNames(WA.ctrl().field("currentWornSet").value); },
    rig: function () {
        if (!WHO.v) return fieldOf(G.tagger, ["offlineVRRig"]);
        var now = Date.now(), b = plainBots()[0];
        if (!b) return null;
        if (now - BOTRIG.at > 2000 || gone(BOTRIG.r)) { BOTRIG.at = now; var x = rigOfActor(b.actor); BOTRIG.r = x && x.r; }
        return BOTRIG.r;
    },
    press: function (it, left) {
        var c = WA.ctrl();
        if (!WHO.v) { c.method("PressWardrobeItemButton", 2).invoke(it, left); return; }
        // the game's own code picks the slot (and takes it off again on a second tap), on a spare set that isn't yours
        var K = c.field("currentWornSet").value.class, set = K.alloc(), pin = set.ref(true), old = BOTFIT || wrNames(c.field("currentWornSet").value).map(function () { return "null"; });
        try {
            findM(K, ".ctor", 2).bind(set).invoke(Il2Cpp.array(Il2Cpp.corlib.class("System.String"), old.map(function (n) { return Il2Cpp.string(n); })), c);
            c.method("ApplyCosmeticItemToSet", 4).invoke(set, it, left, false);
            BOTFIT = wrNames(set);
        } finally { pin.free(); }
        plainBots().forEach(function (b) { wearOn(b.i, BOTFIT); });
        HATS_AT.t = 0;
    },
};
function wardrobeTab(ui) {
    if (!G.ok || !ui.collapsingHeader("Cosmetics", false)) return;
    ui.chips("##wrwho", WHO, ["Me", "Bots"], { multi: false });
    wrDraw(ui);
}

// a setting drawn in the tab as well as under More Settings
function pref(k) { return { get v() { return p[k]; }, set v(x) { p[k] = x; } }; }
function pick(ui, label, k, list) { var r = { v: Math.max(0, list.indexOf(p[k])) }; if (ui.combo(label, r, list)) p[k] = list[r.v]; }
function row(ui, list, per, id, fn, name) { list.forEach(function (x, i) { if (ui.button((name ? name(x) : x) + "##" + id + i)) run(function () { fn(x); }); if (i % per !== per - 1 && i < list.length - 1) ui.sameLine(); }); }
function act(ui, label, fn, same) { if (same) ui.sameLine(); if (ui.button(label)) run(fn); }

tab(function (ui) {
    var s = L.status;
    if (!L.conn || !s) { ui.text("1. On your PC, run:  ~/Mods/pcbots/run.sh"); ui.textDisabled(L.conn ? "connecting..." : L.state); wardrobeTab(ui); return; }
    if (!inRoom()) { ui.text("2. Join a room"); wardrobeTab(ui); return; }
    ui.text("TAP A GHOST");
    row(ui, L.ghosts, 4, "gh", ghost);
    act(ui, "REMOVE ALL", function () { send({ t: "remove" }); });
    var here = s.bots.filter(function (b) { return b.stage === "room"; }).length, stuck = s.bots.filter(function (b) { return b.stage !== "room" && b.msg; })[0];
    if (s.want) ui.text(here + " of " + s.want + " here" + (stuck ? "   (" + stuck.msg.slice(0, 70) + ")" : ""));
    ui.checkbox("Ghost Sounds", pref("ghostSound"));
    ui.checkbox("Ghost Abilities", pref("ghostFx"));
    ui.sliderInt("Namo Count", pref("namoN"), 1, 15);
    ui.checkbox("Bot Holds Master (tagging stops)", pref("botMaster"));

    if (ui.collapsingHeader("Normal Bots", false)) {
        ui.sliderInt("How Many", pref("botCount"), 1, 60);
        act(ui, "Spawn Bots", spawn);
        pick(ui, "They", "botMode", NAMES_FORM);
    }
    wardrobeTab(ui);
    if (ui.collapsingHeader("Send Bots Somewhere", false)) {
        var maps = s.maps || [];
        act(ui, SCAN ? "Scanning..." : "Scan This Map", scanStart);
        ui.textDisabled(maps.length ? "scanned: " + maps.map(function (m) { return m.map + " (" + m.objs + ")"; }).join(", ") : "scan each map once so the bots know it");
        ui.inputText("Look For", FIND);
        act(ui, "Find##go", function () { send({ t: "find", q: FIND.v }); });
        row(ui, ["mirror", "computer", "wardrobe", "door"], 4, "gof", function (q) { FIND.v = q; send({ t: "find", q: q }); });
        if (L.found) {
            if (!L.found.list.length) ui.textDisabled("nothing called " + L.found.q + " in the scanned maps");
            L.found.list.forEach(function (o, i) { act(ui, o.n.slice(0, 28) + "  (" + (o.path === "map" ? "map" : o.map) + ", " + o.d + " m)##go" + i, function () { send({ t: "goto", bot: -1, p: o.p, s: o.s, name: o.n }); }); });
        }
        act(ui, "Come Here##go", function () { send({ t: "goto", bot: -1, p: herePos(), name: "you" }); });
        act(ui, "Back To Formation##go", function () { send({ t: "gostop" }); }, true);
    }
    if (ui.collapsingHeader("Legs", false)) {
        pick(ui, "Legs##leg", "legMode", ["Off", "Me + Bot", "Two Bots"]);
        pick(ui, "Style##leg", "legStyle", ["Walk", "Spider"]);
        if (p.legMode !== "Off") { pick(ui, "Move With##leg", "legMove", ["Arms", "Joystick"]); if (p.legMove === "Joystick") ui.sliderFloat("Speed##leg", pref("legSpeed"), 0.5, 8); }
        if (p.legMode !== "Off") {
            if (p.legStyle === "Walk") ui.sliderFloat("Height##leg", pref("legHeight"), 0.5, 3); else ui.sliderFloat("Height##legsp", pref("legSpiderHeight"), 0.3, 1.5);
            ui.sliderFloat("Legs Bot Offset##leg", pref("legOffset"), 0, 0.6);
            ui.sliderFloat("Leg Spread##leg", pref("legSpread"), 0.5, 2);
            ui.sliderFloat("Step Length##leg", pref("legStep"), 0.5, 2);
        }
        if (p.legMode === "Two Bots") pick(ui, "Stands##leg", "botMode", NAMES_FORM);
        if (p.legMode !== "Off") act(ui, "Spawn " + (p.legMode === "Two Bots" ? "2 Bots" : "1 Bot") + "##leg", function () { p.botCount = p.legMode === "Two Bots" ? 2 : 1; spawn(); });
        ui.textDisabled(p.legMode === "Me + Bot" ? "the first normal bot is your legs" : p.legMode === "Two Bots" ? "first normal bot = the top (copies you), second = its legs" + (p.legMove === "Joystick" ? ". left stick walks it" : "") : "pick a mode");
    }
    if (ui.collapsingHeader("Pick On Player", false)) {
        ui.combo("Bots Do", TGT.doI, TGT_DO);
        if (TGT_DO[TGT.doI.v] === "Formation") pick(ui, "Formation##tgt", "botMode", NAMES_FORM);
        ui.combo("Arms##tgt", TGT.armI, TGT_ARMS); ui.checkbox("Copy Their Name", TGT.copy);
        ui.text("Attacks");
        ATTACKS.forEach(function (x, i) { if (i % 2) ui.sameLine(); ui.checkbox(x[1] + "##atk", TGT.atk[x[0]]); });
        ui.sliderInt("Attack Every (ms)##tgt", TGT.atkMs, 100, 2000);
        if (TGT.atk.tag.v) ui.textDisabled("tags only count from a bot that is it / infected, up close (In Their Face, Cage)");
        ui.text(TGT.actor < 0 ? "nobody picked" : "picking on " + TGT.name);
        if (TGT.actor >= 0) { act(ui, "Stop##tgt", targetStop, true); act(ui, "Clone Them##tgt", targetClone, true); }
        act(ui, "+10 Bots##tgt", function () { p.botCount = Math.min(60, p.botCount + 10); spawn(); });
        if (L.sounds.length) {
            ui.combo("Sound##tgt", TGT.snd, L.sounds);
            act(ui, "Blast##tgt", function () { targetBlast(L.sounds[TGT.snd.v] || L.sounds[0]); }, true);
            act(ui, "Quiet##tgt", function () { send({ t: "saystop" }); }, true);
        }
        var tb = {}; s.bots.forEach(function (b) { tb[b.actor] = 1; });
        var ta = opt(function () { return pn("get_PlayerListOthers"); }, null), k = 0;
        for (var i = 0; ta && i < ta.length; i++) (function (pl) {
            var a = actorOf(pl); if (tb[a]) return;
            var nm = opt(function () { return str(pl.method("get_NickName").invoke()); }, "?");
            if (k++ % 3) ui.sameLine();
            if (ui.button(nm.slice(0, 16) + "##tg" + a)) run(function () { targetPick(a, nm); });
        })(ta.get(i));
        if (!k) ui.textDisabled("no other players here");
    }
    if (ui.collapsingHeader("Dance (normal bots)", false)) {
        pick(ui, "Dance", "dMove", DANCE_MOVES);
        act(ui, "Here##dnc", function () { danceAt(herePos(), myYaw(), "where you're standing"); });
        act(ui, "Around Me##dnc", function () { DNC.follow = true; danceAt(herePos(), myYaw(), "you"); }, true);
        act(ui, "Computer##dnc", function () { var c = computerSpot(); danceAt(c.pos, c.face, "the computer"); }, true);
        act(ui, "Stop##dnc", danceStop, true);
        act(ui, "Save This Spot", saveSpot);
        spots().forEach(function (x, i) { act(ui, x.n + "##dsp" + i, function () { danceAt(x.p, x.f || 0, x.n); }); act(ui, "x##dspx" + i, function () { deleteSpot(x.n); }, true); });
    }
    if (ui.collapsingHeader("Sounds", false)) {
        act(ui, "Stop##snd", function () { send({ t: "saystop" }); });
        act(ui, "Refresh##snd", function () { send({ t: "sounds" }); }, true);
        if (!L.sounds.length) ui.textDisabled("put audio files in ~/Mods/pcbots/sounds");
        row(ui, L.sounds.slice(0, 40), 3, "snd", function (f) { send({ t: "say", bot: p.sayBot, file: f, vol: p.sayVol, loop: p.sayLoop }); }, function (f) { return f.slice(0, 28); });
    }
    if (ui.collapsingHeader("Bot Music (PC)", false)) {
        act(ui, "Refresh##music", function () { send({ t: "sounds" }); });
        if (!L.sounds.length) ui.textDisabled("put audio files in ~/Mods/pcbots/sounds");
        else {
            // pick a song; changing it while music is on swaps the loop live (PlayFile replaces the bot's pcm)
            var sr = { v: Math.max(0, L.sounds.indexOf(p.musicSong)) };
            if (ui.combo("Song", sr, L.sounds)) { p.musicSong = L.sounds[sr.v]; if (MUSIC.on) send({ t: "say", bot: p.musicBot, file: p.musicSong, vol: p.musicVol, loop: true }); }
            act(ui, "Play / Change", function () { if (!p.musicSong) p.musicSong = L.sounds[0]; MUSIC.on = true; send({ t: "say", bot: p.musicBot, file: p.musicSong, vol: p.musicVol, loop: true }); });
            act(ui, "Stop##music", function () { MUSIC.on = false; send({ t: "saystop", bot: p.musicBot }); }, true);
            ui.text("music: " + (MUSIC.on ? "playing " + (p.musicSong || L.sounds[0]) + " on bot " + p.musicBot : "off") + "   (Music Bot / Volume in Settings)");
        }
    }
    if (ui.collapsingHeader("Record And Replay Players", false)) {
        ui.checkbox("Record", pref("recOn"));
        act(ui, "Replay", function () { replay(""); });
        act(ui, "Stop##rp", function () { send({ t: "rec", do: "playstop" }); }, true);
        act(ui, "Save##rp", function () { send({ t: "rec", do: "save" }); }, true);
        row(ui, L.replays.slice(0, 10), 1, "rpf", replay);
    }
    if (ui.collapsingHeader("Player Tracker", false)) {
        ui.checkbox("Tracker On", pref("trackOn"));
        act(ui, "Check Now", function () { trk.sent = ""; trk.now = true; });
        var res = (s.track && s.track.res) || {};
        trkIds().forEach(function (uid, i) {
            var r0 = res[uid];
            ui.text((trk.names[uid] || uid) + "   " + (!r0 ? "?" : r0.room ? "in " + r0.room : r0.online ? "online" : "offline"));
            if (r0 && r0.room && r0.room !== roomName()) act(ui, "Join##ptk" + i, function () { joinCode(r0.room); }, true);
        });
        var bots = {}; s.bots.forEach(function (b) { bots[b.actor] = 1; });
        var arr = opt(function () { return pn("get_PlayerListOthers"); }, null);
        for (var i = 0; arr && i < arr.length; i++) (function (pl) {
            var a = actorOf(pl); if (bots[a]) return;
            var nm = opt(function () { return str(pl.method("get_NickName").invoke()); }, "?"), uid = opt(function () { return str(pl.method("get_UserId").invoke()); }, "");
            act(ui, "Track " + nm + "##pt" + a, function () { trkAdd(uid, nm); });
        })(arr.get(i));
    }
    if (L.logs.length && ui.collapsingHeader("Log", false)) L.logs.forEach(function (l) { ui.textDisabled(l.slice(0, 110)); });
});
log("gtag pc bots plugin v1.2 loaded");

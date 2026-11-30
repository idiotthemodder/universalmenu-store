// game: com.PEPSI, beetlemods.somerandomgameidk, com.Leo.Agora, ORIGINAL.GTAG, com.MobyStudios.StarSeedTag, com.karma.funmonkehorror, com.jukeboystudios.bananataggersv1, com.ProjectApexv5.ProjectApexv5, nkhhi.gorillatag, com.antifridaroot.antiverityroot, com.HyperGamesLLC.HypersGTH, com.BBLDestroyer77.DiddybludHorrorV2, com.ZoomTagge.ZoomTaggers, com.LuckTaggers.Tricksy, com.sillygames.gorillaroomremastered, com.blitz.tag, com.Milk.CCL.IresTag, com.prismtag
// gtag_pcbots.js - PC-hosted bots for Gorilla Tag copies, controlled from the headset (v1.0).
//
// The bots run on the PC (~/Mods/pcbots, start it with ./run.sh): each one is its own Photon client with its own
// PlayFab account (custom id + "_pc_bot", "_pc_bot2", ...), so the headset pays nothing for them. This plugin only:
//   * tells the PC what the game is (Photon app id / version / region / auth, PlayFab title, your room, your rig's
//     prefab and view ids, the voice setup) and where you are (10 Hz),
//   * relays your commands (spawn, formation, looks, replay, soundboard, tracker) and shows the bots' status.
// Your movement is NOT streamed from here: the first PC bot in the room receives your rig updates from Photon like
// any player and every bot resends them with its own ids and formation offset. The bots follow you between rooms.
//
// Link: the PC program runs `adb reverse tcp:8790 tcp:8790`, so this connects to 127.0.0.1:8790 (USB or wireless adb).
// Without adb, start pcbots with --lan and put the PC's address in PC Address.
//
// The bots count against the copy's Photon app like real players (small copies on the free plan: ~20 online in the
// whole game). As master, Raise Room Limit lets them past the room's max players; your own GorillaNot room size is
// raised with it (that was the kick past 11).

var X = ui.read3;
var DANCE_MOVES = ["Bounce", "Spin", "Sway", "Stadium Wave", "Conga", "Hop Spin", "Shuffle", "Pogo", "Wobble", "Random"];
var NAMES_FORM = ["Orbit", "Ring", "Line Behind", "In Front", "Side", "Wall", "Tower", "Swarm", "Follow Path", "On Me"];
var p = props([
    { type: "label", label: "PC Link" },
    { type: "bool", key: "pcOn", label: "Connect To PC", default: true, desc: "connects to the pcbots program (~/Mods/pcbots/run.sh) through adb reverse. bots already in the room stay there if the link drops" },
    { type: "text", key: "pcHost", label: "PC Address", default: "127.0.0.1", desc: "127.0.0.1 = through adb reverse (the PC program sets it up). a LAN address needs pcbots --lan" },
    { type: "int", key: "pcPort", label: "PC Port", min: 1024, max: 65535, default: 8790 },
    { type: "text", key: "pcId", label: "Bot Account Base (blank = device id)", default: "", desc: "the bots log in as <this>_pc_bot, _pc_bot2, ... (separate accounts from the headset bots)" },

    { type: "label", label: "PC Bots" },
    { type: "int", key: "botCount", label: "Bot Count", min: 1, max: 60, default: 3, desc: "each is a player slot and a connection on the copy's Photon app" },
    { type: "button", label: "Spawn PC Bots", onClick: function () { run(spawn); } },
    { type: "button", label: "Remove PC Bots", onClick: function () { run(function () { send({ t: "remove" }); }); } },
    { type: "bool", key: "botRaise", label: "Raise Room Limit For Bots (master)", default: true, desc: "as master, raises the room's max players so every bot fits (and your GorillaNot room size with it)" },
    { type: "select", key: "botMode", label: "Formation", options: NAMES_FORM, default: "Orbit" },
    { type: "float", key: "botRadius", label: "Distance (m)", min: 0.5, max: 6, default: 1.5, decimals: 1 },
    { type: "float", key: "botSpin", label: "Orbit Speed (deg/s)", min: 10, max: 360, default: 90, decimals: 0 },
    { type: "bool", key: "botFace", label: "Bots Face Me", default: true },
    { type: "int", key: "botDelay", label: "Follow Delay (ms)", min: 200, max: 3000, default: 700 },
    { type: "text", key: "botName", label: "Bot Name", default: "BOT" },
    { type: "select", key: "botNameStyle", label: "Bot Names", options: ["Numbered", "Same Name", "Copy Mine", "Random"], default: "Numbered" },
    { type: "button", label: "Rename Bots", onClick: function () { run(function () { sendSet(); send({ t: "rename" }); }); } },
    { type: "button", label: "Set Bots' PlayFab Names", onClick: function () { run(function () { send({ t: "pfname" }); }); } },

    { type: "label", label: "Dance Party" },
    { type: "select", key: "dMove", label: "Dance", options: DANCE_MOVES, default: "Bounce" },
    { type: "select", key: "dLayout", label: "Stand In A", options: ["Circle", "Crowd", "Line"], default: "Circle", desc: "circle faces the middle; crowd and line face the way you faced when you picked the spot (the computer: they face it)" },
    { type: "int", key: "dBpm", label: "Beat (BPM)", min: 40, max: 240, default: 120 },
    { type: "float", key: "dRadius", label: "Circle Size (m)", min: 0.6, max: 5, default: 1.6, decimals: 1 },
    { type: "button", label: "Dance At Computer", onClick: function () { run(function () { var c = computerSpot(); danceAt(c.pos, c.face, "the computer"); }); } },
    { type: "button", label: "Dance Here", onClick: function () { run(function () { danceAt(herePos(), myYaw(), "where you're standing"); }); }, desc: "the bots gather where you're standing now and stay there when you walk off" },
    { type: "button", label: "Dance Around Me", onClick: function () { run(function () { DNC.follow = true; danceAt(herePos(), myYaw(), "you"); }); }, desc: "the dance spot follows you" },
    { type: "button", label: "Stop Dancing", onClick: function () { run(danceStop); } },
    { type: "text", key: "dSpotName", label: "Spot Name", default: "Gazebo" },
    { type: "button", label: "Save This Spot", onClick: function () { run(saveSpot); }, desc: "stand somewhere (the gazebo, a stump, the cave...) and save it: it shows up under DANCE SPOTS in the PC Bots tab" },
    { type: "text", key: "dSpots", label: "Saved Spots (JSON)", default: "[]", desc: "kept per game. edit or clear here" },

    { type: "label", label: "Bot Looks" },
    { type: "bool", key: "lookOnJoin", label: "Copy My Look On Join", default: true, desc: "your colour, fit and properties a few seconds after each bot joins" },
    { type: "button", label: "Bots Copy My Colour", onClick: function () { run(function () { botsColor(myColor(), -1); }); } },
    { type: "float", key: "bR", label: "Bot Red", min: 0, max: 1, default: 0.2, decimals: 2 },
    { type: "float", key: "bG", label: "Bot Green", min: 0, max: 1, default: 0.6, decimals: 2 },
    { type: "float", key: "bB", label: "Bot Blue", min: 0, max: 1, default: 1, decimals: 2 },
    { type: "button", label: "Set Bot Colour", onClick: function () { run(function () { botsColor([p.bR, p.bG, p.bB], -1); }); } },
    { type: "bool", key: "rainbow", label: "Rainbow Bots", default: false, desc: "the bots stay at the colour stump and cycle colours" },
    { type: "button", label: "Bots Copy My Fit", onClick: function () { run(function () { botsFit(myFit()); }); } },
    { type: "button", label: "Copy My Properties To Bots", onClick: function () { run(function () { send({ t: "props", bot: -1, props: myProps() }); }); } },

    { type: "label", label: "Lobby Replay (PC)" },
    { type: "bool", key: "recOn", label: "Record Lobby", default: false, desc: "the PC records every player's movement in your room (not the bots). Save Recording keeps it as a file on the PC" },
    { type: "int", key: "recLen", label: "Record Length (s)", min: 10, max: 600, default: 120 },
    { type: "bool", key: "recMe", label: "Record Me Too", default: false },
    { type: "select", key: "rpPlace", label: "Replay Place", options: ["Where It Happened", "Around Me"], default: "Where It Happened" },
    { type: "bool", key: "rpNames", label: "Bots Take Their Names", default: true },
    { type: "bool", key: "rpLoop", label: "Loop Replay", default: false },
    { type: "button", label: "Replay With Bots", onClick: function () { run(function () { replay(""); }); }, desc: "the newest recording: each bot replays one recorded player (busiest first)" },
    { type: "button", label: "Stop Replay", onClick: function () { run(function () { send({ t: "rec", do: "playstop" }); }); } },
    { type: "button", label: "Save Recording", onClick: function () { run(function () { send({ t: "rec", do: "save" }); }); } },

    { type: "label", label: "Bot Soundboard (PC)" },
    { type: "int", key: "sayBot", label: "Talking Bot (0 = first)", min: 0, max: 60, default: 0 },
    { type: "float", key: "sayVol", label: "Volume", min: 0.1, max: 3, default: 1, decimals: 1 },
    { type: "bool", key: "sayLoop", label: "Loop Sound", default: false },
    { type: "button", label: "Stop Sounds", onClick: function () { run(function () { send({ t: "saystop" }); }); } },
    { type: "button", label: "Refresh Sound List", onClick: function () { run(function () { send({ t: "sounds" }); }); }, desc: "put audio files in ~/Mods/pcbots/sounds on the PC" },

    { type: "label", label: "Player Tracker (PC)" },
    { type: "bool", key: "trackOn", label: "Player Tracker", default: false, desc: "a PC scout client asks Photon's FindFriends where these user ids are (private rooms too)" },
    { type: "text", key: "trackIds", label: "User IDs (comma separated)", default: "" },
    { type: "int", key: "trackSec", label: "Check Every (s)", min: 5, max: 120, default: 20 },
    { type: "bool", key: "trackAuto", label: "Auto Join Them", default: false },
    { type: "button", label: "Check Now", onClick: function () { trk.sent = ""; trk.now = true; } },
]);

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
function markIntent() { globalThis.__gtcIntentUntil = Date.now() + 10000; }
function roomName() { var r = room(); return r ? str(r.method("get_Name").invoke()) : ""; }

// ------------------------------------------------------------------------------------------
// link to the PC (Frida sockets: reads happen on the JS thread, everything il2cpp waits for onFrame)
// ------------------------------------------------------------------------------------------
var L = { conn: null, state: "off", busy: false, retryAt: 0, inbox: [], buf: "", status: null, sounds: [], replays: [], logs: [], hello: false, err: "" };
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
    Socket.connect({ family: "ipv4", host: String(p.pcHost || "127.0.0.1").trim(), port: p.pcPort }).then(function (c) {
        L.conn = c; L.busy = false; L.state = "connected"; L.buf = ""; L_partial = []; L.hello = false; L.cfgKey = ""; L.setKey = ""; trk.sent = "";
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
        while ((nl = L.buf.indexOf("\n")) >= 0) { var line = L.buf.slice(0, nl); L.buf = L.buf.slice(nl + 1); if (line) { try { L.inbox.push(JSON.parse(line)); } catch (e) {} } }
        if (L.inbox.length > 500) L.inbox.splice(0, L.inbox.length - 500);
        readLoop(c);
    }).catch(function (e) { if (L.conn === c) linkDrop("read failed: " + e); });
}
function linkDrop(why) { var c = L.conn; L.conn = null; L.state = why; L.retryAt = Date.now() + 3000; L.status = null; if (c) c.close().catch(function () {}); }
function linkWrite(o) {
    var c = L.conn; if (!c) return false;
    c.output.writeAll(utf8Enc(JSON.stringify(o) + "\n")).catch(function (e) { if (L.conn === c) linkDrop("write failed: " + e); });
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
    var out = [];
    qs.split("&").forEach(function (kv) {
        if (!kv) return;
        var i = kv.indexOf("="), k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i)), v = i < 0 ? "" : decodeURIComponent(kv.slice(i + 1));
        if (/token|ticket/i.test(k)) v = "{token}";
        else if ((user && v === user) || /^(user(name|id)?|id|playfabid)$/i.test(k)) v = "{pid}";
        out.push([k, v]);
    });
    return { type: enumNum(opt(function () { return av.method("get_AuthType").invoke(); }, 0)), params: out };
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
        authType: auth.type, authParams: auth.params, myActor: actorOf(localP()), myViews: views, prefab: rigPrefab(),
        myName: opt(function () { return str(localP().method("get_NickName").invoke()); }, ""),
        voiceAppId: vi.appId, voiceAppVersion: vi.appVersion, voiceSuffix: vi.suffix, voiceView: vi.view, voicePrefab: vi.prefab, voiceTransport: vi.transport || "",
    };
}
function sendSet() { send({ t: "set", mode: p.botMode, radius: p.botRadius, spin: p.botSpin, face: p.botFace, delay: p.botDelay, nameStyle: p.botNameStyle, botName: p.botName }); }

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
    var stump = capsuleCenter(), bots = L.status.bots.filter(function (b) { return b.stage === "room"; });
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
var LOOK = { done: {} };
function lookStep(now) {
    if (!p.lookOnJoin || !L.status) return;
    L.status.bots.forEach(function (b) {
        if (b.stage !== "room") { delete LOOK.done[b.i]; return; }
        var k = b.i + ":" + b.actor;
        if (LOOK.done[b.i] === k) return;
        if (!LOOK.done["at" + k]) { LOOK.done["at" + k] = now + 2500; return; }
        if (now < LOOK.done["at" + k]) return;
        LOOK.done[b.i] = k;
        safe("look props", function () { send({ t: "props", bot: b.i, props: myProps() }); });
        safe("look fit", function () { var f = myFit(); if (C.VRRig && findM(C.VRRig, "UpdateCosmetics")) send({ t: "rpc", bot: b.i, name: "UpdateCosmetics", args: [{ t: "sa", v: f }], cache: true }); });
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
        case "hello": L.hello = true; L.sounds = m.sounds || []; L.replays = m.replays || []; log("PC: " + m.v); notify("connected to the PC (" + m.v + ")", 3, "success", "PC Bots"); break;
        case "status": L.status = m; break;
        case "log": log("PC: " + m.m); L.logs.push(m.m); if (L.logs.length > 6) L.logs.shift(); break;
        case "notify": notify(String(m.m).slice(0, 140), 4, m.kind === "error" ? "error" : m.kind === "success" ? "success" : m.kind === "warning" ? "warning" : "info", "PC Bots"); break;
        case "sounds": L.sounds = m.list || []; break;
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
    if (!p.pcOn) { if (L.conn) linkDrop("off"); L.state = "off"; return; }
    if (!L.conn) { if (now >= L.retryAt) linkConnect(); return; }
    while (L.inbox.length) { var m = L.inbox.shift(); try { handle(m); } catch (e) { log("PC message failed: " + e); } }
    if (!L.hello) return;
    // the game / room for the PC whenever it changes (the bots follow you between rooms)
    if (now - ME.cfgAt > 1000) {
        ME.cfgAt = now;
        var k = cfgKey();
        if (k !== L.cfgKey && inRoom()) safe("cfg", function () { send(buildCfg()); L.cfgKey = k; });
        var sk = JSON.stringify([p.botMode, p.botRadius, p.botSpin, p.botFace, p.botDelay, p.botNameStyle, p.botName]);
        if (sk !== L.setKey) safe("set", function () { sendSet(); L.setKey = sk; });
        safe("tracker", trkStep);
        safe("record", recStep);

    }
    if (now - (GN.at || 0) >= 250 && inRoom()) {
        GN.at = now;
        safe("gorillanot", gnSync);
        // new room with bots wanted: make room for them there too
        var rn = roomName();
        if (rn && rn !== GN.room) { GN.room = rn; if (botsActive()) safe("make room", function () { makeRoom(p.botCount - botsInRoom()); }); }
    }
    // where you are, 10 Hz
    if (now - ME.at >= 100 && inRoom()) {
        ME.at = now;
        safe("me", function () {
            var r = myNetRig(), h = headT(); if (!r || !h) return;
            var f = X(h.method("get_forward").invoke());
            linkWrite({ t: "me", p: pos3(r), f: [f[0], f[2]] });
        });
    }
    safe("dance", function () { danceStep(now); });
    safe("colour", function () { colorStep(now); });
    safe("looks", function () { lookStep(now); });
});
onDisable(function () { try { if (L.conn) linkDrop("plugin off"); } catch (e) {} });

tab(function (ui) {
    ui.separator();
    ui.text("PC LINK: " + L.state + (L.conn && !L.hello ? " (waiting for hello)" : ""));
    if (!L.conn) { ui.textDisabled("start it on the PC:  ~/Mods/pcbots/run.sh"); return; }
    var s = L.status;
    if (!s) { ui.textDisabled("no status yet"); return; }
    if (!s.haveCfg) ui.textDisabled("waiting for a room: join one so the PC learns the game's Photon setup");
    ui.text("PC BOTS  " + s.bots.filter(function (b) { return b.stage === "room"; }).length + " in the room / " + s.want + " wanted" + (s.posIdx > 0 ? "" : "   (learning your rig layout...)"));
    s.bots.forEach(function (b) {
        ui.text((b.i + 1) + ". " + (b.name || "?") + "  " + (b.stage === "room" ? "actor " + b.actor + ", sent " + b.sent : b.stage) + (b.rp >= 0 ? "  replaying #" + b.rp : "") + (b.voice ? "  voice: " + b.voice : ""));
        if (b.msg && b.stage !== "room") ui.textDisabled("   " + b.msg);
    });
    if (s.bots.length) {
        ui.text("DANCE PARTY  " + (DNC.on ? p.dMove + " at " + DNC.name + (DNC.follow ? " (following you)" : "") : "off"));
        if (ui.button("Computer##dnc")) run(function () { var c = computerSpot(); danceAt(c.pos, c.face, "the computer"); });
        ui.sameLine(); if (ui.button("Here##dnc")) run(function () { danceAt(herePos(), myYaw(), "where you're standing"); });
        ui.sameLine(); if (ui.button("Around Me##dnc")) run(function () { DNC.follow = true; danceAt(herePos(), myYaw(), "you"); });
        if (DNC.on) { ui.sameLine(); if (ui.button("Stop##dnc")) run(danceStop); }
        var sp = spots();
        if (sp.length) {
            ui.text("DANCE SPOTS");
            sp.forEach(function (x, i) {
                if (ui.button(x.n + "##dsp" + i)) run(function () { danceAt(x.p, x.f || 0, x.n); });
                ui.sameLine(); if (ui.button("x##dspx" + i)) run(function () { deleteSpot(x.n); });
                if (i % 3 !== 2) ui.sameLine();
            });
            ui.text("");
        } else ui.textDisabled("stand at the gazebo (or anywhere) and press Save This Spot in the settings");
        DANCE_MOVES.forEach(function (m, i) { if (ui.button((p.dMove === m ? "> " : "") + m + "##dmv" + i)) p.dMove = m; if (i % 5 !== 4) ui.sameLine(); });
        ui.text("");
    }
    var rc = s.rec;
    if (rc && (rc.on || rc.n || rc.playing)) ui.text("replay: " + (rc.playing ? "playing " + rc.msg + " " + rc.pct + "%" : rc.on ? "recording" : "recorded") + "   " + rc.n + " updates, " + rc.actors + " player(s), " + rc.span + " s");
    if (L.replays.length) {
        ui.text("SAVED REPLAYS (on the PC)");
        L.replays.slice(0, 10).forEach(function (f, i) { ui.textDisabled(f); ui.sameLine(); if (ui.button("Play##rpf" + i)) run(function () { replay(f); }); });
    }
    if (L.sounds.length) {
        ui.text("SOUNDS (bot " + (p.sayBot + 1) + " talks)");
        L.sounds.slice(0, 40).forEach(function (f, i) { if (ui.button(f.slice(0, 28) + "##snd" + i)) run(function () { send({ t: "say", bot: p.sayBot, file: f, vol: p.sayVol, loop: p.sayLoop }); }); if (i % 3 !== 2) ui.sameLine(); });
        ui.text("");
    } else ui.textDisabled("no sounds: put audio files in ~/Mods/pcbots/sounds, then Refresh Sound List");
    var t = s.track;
    if (t && (t.on || trkIds().length)) {
        ui.text("TRACKER  " + t.scout + (t.msg ? "   " + t.msg : ""));
        trkIds().forEach(function (uid, i) {
            var r0 = t.res && t.res[uid];
            ui.text((trk.names[uid] || uid) + "   " + (!r0 ? "?" : r0.room ? "in " + r0.room : r0.online ? "online (not in a room)" : "offline"));
            if (r0 && r0.room && r0.room !== roomName()) { ui.sameLine(); if (ui.button("Join##ptk" + i)) run(function () { joinCode(r0.room); }); }
        });
    }
    if (inRoom()) {
        ui.text("PLAYERS HERE (track by user id)");
        var bots = {}; s.bots.forEach(function (b) { bots[b.actor] = 1; });
        opt(function () { return pn("get_PlayerListOthers"); }, null) && (function () {
            var arr = pn("get_PlayerListOthers");
            for (var i = 0; i < arr.length; i++) {
                var pl = arr.get(i), a = actorOf(pl); if (bots[a]) continue;
                var nm = opt(function () { return str(pl.method("get_NickName").invoke()); }, "?"), uid = opt(function () { return str(pl.method("get_UserId").invoke()); }, "");
                ui.textDisabled(nm + "  #" + a); ui.sameLine();
                if (ui.button("Track##pt" + a)) (function (u, n) { run(function () { trkAdd(u, n); }); })(uid, nm);
            }
        })();
    }
    if (L.logs.length) { ui.text("PC LOG"); L.logs.forEach(function (l) { ui.textDisabled(l.slice(0, 110)); }); }
});
log("gtag pc bots plugin v1.1 loaded");

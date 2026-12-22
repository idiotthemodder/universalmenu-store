// game: com.PEPSI, beetlemods.somerandomgameidk, com.Leo.Agora, ORIGINAL.GTAG, ORIGINAL.GTAG.MOD, ORIGINAL.GTAG.COMP, com.karma.funmonkehorror, com.jukeboystudios.bananataggersv1, com.ProjectApexv5.ProjectApexv5, nkhhi.gorillatag, com.antifridaroot.antiverityroot, com.HyperGamesLLC.HypersGTH, com.BBLDestroyer77.DiddybludHorrorV2, com.ZoomTagge.ZoomTaggers, com.LuckTaggers.Tricksy, com.sillygames.gorillaroomremastered, com.blitz.tag, com.Milk.CCL.IresTag
// gtag_anticheat.js - anti-cheat neutralizer for Gorilla Tag copies (v1.0). Split out of gtag_copies.js so that one
// stays generic. Checked against com.PEPSI (AntiModders, CokesAntiCheat, VEXXANTICHEAT, PlayerSigmaAntiCheat,
// aayGoatsAntiLib, AntiGameInfoPuller, antibusclient + an "APK modified! Disconnecting..." integrity check).
// com.MobyStudios.StarSeedTag has none of these (its CheatUpdate is stock GT's player count upload), so on copies
// like that it finds nothing and stays idle: hooks only go in once an anti-cheat class is found (or Always Hook).
// Stock GT's GorillaNot (room size / RPC rate reports) is handled in gtag_copies.js, not here.
//
// Everything is turned into log lines (menu log + notifications), nothing is sent anywhere.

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
    { type: "label", label: "Anti-Cheat Neutralizer" },
    { type: "bool", key: "acnOn", label: "Anti-Cheat Neutralizer", default: true, desc: "disables the copy's anti-cheat scripts, blocks Discord webhook posts and drops the disconnect / quit that follows an anti-cheat log line. all of it shows up in the log instead" },
    { type: "bool", key: "acnAlways", label: "Always Hook (even with no anti-cheat class found)", default: false, desc: "for copies whose anti-cheat has an unrecognised name: the webhook block and disconnect / quit drop go in anyway" },
    { type: "button", label: "Rescan Anti-Cheat Classes", onClick: function () { ACN.classes = null; ACN.at = 0; } },
]));

var NF = globalThis.__il2cppNF || { exceptions: "propagate" };
// call a replaced method's original through il2cpp_runtime_invoke (inside the replacement Gum routes it to the
// original). a C# exception thrown under it (game OnDisconnected handlers run synchronously inside Disconnect) comes
// back here instead of unwinding through frida's frame, which aborts the game (crash on the 2nd room join on PEPSI)
function acnOrig(m, self, ints, what) {
    if (!ACN.rti) ACN.rti = new NativeFunction(Il2Cpp.module.findExportByName("il2cpp_runtime_invoke"), "pointer", ["pointer", "pointer", "pointer", "pointer"], NF);
    var n = Math.max(1, ints.length), vals = Memory.alloc(8 * n), args = Memory.alloc(8 * n), exc = Memory.alloc(8);
    for (var i = 0; i < ints.length; i++) { vals.add(8 * i).writeS32(ints[i]); args.add(8 * i).writePointer(vals.add(8 * i)); }
    exc.writePointer(ptr(0));
    ACN.rti(m.handle, self || ptr(0), args, exc);
    var e = exc.readPointer();
    if (e.isNull()) return;
    var msg = "?"; try { msg = new Il2Cpp.Object(e).toString(); } catch (x) {}
    acnLog("the game threw inside " + what + " (swallowed, would have crashed): " + msg.slice(0, 300));
}
var seen = {};
function safe(k, fn) { try { fn(); } catch (e) { if (!seen[k]) { seen[k] = 1; log(k + ": " + e); } } }
function opt(fn, fb) { try { var v = fn(); return (v === undefined || v === null) ? fb : v; } catch (e) { return fb; } }
function img(name) { try { return Il2Cpp.domain.assembly(name).image; } catch (e) { return null; } }
function cs() { return img("Assembly-CSharp"); }
function core() { return img("UnityEngine.CoreModule"); }
function rtImg() { return img("PhotonRealtime"); }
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
var _uobj = null; function UObj() { return _uobj || (_uobj = core().class("UnityEngine.Object")); }
var _mainH = null;
function mainH() {
    if (_mainH) return _mainH;
    var PN = tryClass(["Photon.Pun.PhotonNetwork"], [img("PhotonUnityNetworking")]);
    var c = PN && opt(function () { return PN.field("NetworkingClient").value; }, null);
    if (alive(c)) _mainH = c.handle;
    return _mainH;
}

// ---- anti-cheat neutralizer
// PEPSI ships AntiModders / CokesAntiCheat (Discord webhooks, jumpscare, quit on PC, lag, TP to cheater rooms), an
// "APK modified! Disconnecting..." integrity check and a library scanner (aayGoatsAntiLib). behaviour-level hooks,
// so they work whatever the obfuscated method names are:
//   * any UnityWebRequest to a Discord webhook gets its url pointed at 127.0.0.1:9 (logged with what it would send)
//   * a LogError that sounds like anti-cheat arms a short window in which a Photon Disconnect / Application.Quit
//     that the plugin didn't ask for is dropped (logged)
//   * anti-cheat MonoBehaviours (by name) get their webhook / jumpscare / quit flags cleared, coroutines stopped and
//     the component disabled; re-checked every few seconds
var ACN = { hooked: false, hookErr: "", flagAt: 0, flagMsg: "", classes: null, comps: {}, n: 0, web: 0, disc: 0, quit: 0, at: 0, apex: false, apexN: 0 };
var AC_NAMES = ["AntiModders", "CokesAntiCheat", "VEXXANTICHEAT", "PlayerSigmaAntiCheat", "aayGoatsAntiLib", "AntiGameInfoPuller", "antibusclient"];
var AC_FALSE = ["useWebhook", "sendToWebhook", "jumpscare", "QuitIfOnPC"]; // sendToWebhook: PEPSI folder check, posts via HttpClient (not caught by the SetUrl hook)
var AC_SAYS = /apk modified|modified apk|tamper|anti.?cheat|modder|hacker|cheater|frida|rooted|injector|mod menu/i;
function acnArmed(ms) { return p.acnOn && Date.now() - ACN.flagAt < ms && !((globalThis.__gtcIntentUntil || 0) > Date.now()); }
function acnLog(m) { log("anti-cheat: " + m); }
function acnHooks() {
    if (ACN.hooked) return;
    ACN.hooked = true;
    var done = [];
    // anti-cheat log lines arm the drop window
    safe("acn log hook", function () {
        var D = core().class("UnityEngine.Debug");
        D.methods.forEach(function (m) {
            if (m.name !== "LogError" || !m.isStatic || m.parameterCount < 1) return;
            Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
                try {
                    if (!p.acnOn || args[0].isNull()) return;
                    var o = new Il2Cpp.Object(args[0]); if (o.class.name !== "String") return;
                    var s = new Il2Cpp.String(args[0]).content || "";
                    if (!AC_SAYS.test(s)) return;
                    ACN.flagAt = Date.now(); ACN.flagMsg = s.slice(0, 120);
                    acnLog("game said \"" + ACN.flagMsg + "\": dropping its disconnect / quit for a moment");
                } catch (e) {}
            } });
            done.push("LogError/" + m.parameterCount);
        });
    });
    // LoadBalancingClient.Disconnect(cause) for the game's own client (PhotonNetwork.Disconnect ends up here too)
    safe("acn disconnect hook", function () {
        var LBC = tryClass(["Photon.Realtime.LoadBalancingClient"], [rtImg()]);
        var m = LBC && findM(LBC, "Disconnect", 1); if (!m) throw new Error("no LoadBalancingClient.Disconnect(cause)");
        ACN.discCb = new NativeCallback(function (self, cause, mi) {
            try {
                if (acnArmed(3000) && mainH() && self.equals(mainH())) { ACN.disc++; acnLog("dropped a Photon disconnect after \"" + ACN.flagMsg + "\""); return; }
            } catch (e) {}
            acnOrig(m, self, [cause], "Disconnect");
        }, "void", ["pointer", "int", "pointer"]);
        Interceptor.replace(m.virtualAddress, ACN.discCb);
        done.push("Disconnect");
    });
    // Application.Quit()
    safe("acn quit hook", function () {
        var A = core().class("UnityEngine.Application");
        A.methods.forEach(function (m) {
            if (m.name !== "Quit" || m.parameterCount > 1) return;
            var sig = m.parameterCount ? ["int", "pointer"] : ["pointer"];
            var cb = new NativeCallback(m.parameterCount
                ? function (code, mi) { if (acnArmed(10000)) { ACN.quit++; acnLog("dropped Application.Quit(" + code + ") after \"" + ACN.flagMsg + "\""); return; } acnOrig(m, null, [code], "Quit"); }
                : function (mi) { if (acnArmed(10000)) { ACN.quit++; acnLog("dropped Application.Quit() after \"" + ACN.flagMsg + "\""); return; } acnOrig(m, null, [], "Quit"); }, "void", sig);
            (ACN.quitCbs || (ACN.quitCbs = [])).push(cb);
            Interceptor.replace(m.virtualAddress, cb);
            done.push("Quit/" + m.parameterCount);
        });
    });
    // Discord webhooks (and anything with "webhook" in the url)
    safe("acn webhook hook", function () {
        // rewrite the url inside the native SetUrl icall: nothing managed runs in this hook, and SendWebRequest stays
        // unhooked. an exception thrown under an attached SendWebRequest (2nd webhook after a room change on PEPSI)
        // can't unwind through frida's thunk and aborts the game
        var ra = Il2Cpp.module.findExportByName("il2cpp_resolve_icall");
        var su = ra && new NativeFunction(ra, "pointer", ["pointer"])(Memory.allocUtf8String("UnityEngine.Networking.UnityWebRequest::SetUrl"));
        if (su && !su.isNull()) {
            ACN.blockUrl = Il2Cpp.string("https://127.0.0.1:9/blocked");
            new NativeFunction(Il2Cpp.module.findExportByName("il2cpp_gchandle_new"), "uint32", ["pointer", "int"])(ACN.blockUrl.handle, 1); // pinned so the GC never frees it
            Interceptor.attach(su, { onEnter: function (args) {
                try {
                    if (!p.acnOn || args[1].isNull()) return;
                    var url = new Il2Cpp.String(args[1]).content || "";
                    if (!/discord(app)?\.com\/api\/webhooks|webhook/i.test(url)) return;
                    args[1] = ACN.blockUrl.handle;
                    ACN.web++;
                    acnLog("blocked a webhook post to " + url.replace(/\/api\/webhooks\/(\d+)\/.*/, "/api/webhooks/$1/..."));
                } catch (e) {}
            } });
            done.push("webhooks");
            return;
        }
        var W = tryClass(["UnityEngine.Networking.UnityWebRequest"], [img("UnityEngine.UnityWebRequestModule")]);
        var m = W && findM(W, "SendWebRequest", 0); if (!m) throw new Error("no UnityWebRequest.SendWebRequest");
        Interceptor.attach(m.virtualAddress, { onEnter: function (args) {
            try {
                if (!p.acnOn) return;
                var req = new Il2Cpp.Object(args[0]), url = acnUrl(req);
                if (!/discord(app)?\.com\/api\/webhooks|webhook/i.test(url)) return;
                var body = opt(function () {
                    var d = req.method("get_uploadHandler").invoke().method("get_data").invoke(), a = new Il2Cpp.Array(d.handle), s = "";
                    for (var i = 0; i < Math.min(a.length, 400); i++) s += String.fromCharCode(a.get(i));
                    return s;
                }, "");
                if (!acnSetUrl(req, "http://127.0.0.1:9/blocked")) { req.method("Abort").invoke(); }
                ACN.web++;
                acnLog("blocked a webhook post" + (body ? ": " + body.replace(/\s+/g, " ").slice(0, 300) : ""));
            } catch (e) { acnLog("webhook check failed: " + e); }
        } });
        done.push("webhooks");
    });
    acnLog("hooked " + done.join(", "));
}
// this copy strips UnityWebRequest.get_url / set_url: fall back to the internal GetUrl / SetUrl (or the icalls)
function acnUrl(req) {
    var k = req.class;
    var m = findM(k, "get_url", 0) || findM(k, "GetUrl", 0);
    if (m) return str(m.bind(req).invoke());
    if (ACN.getUrlIcall === undefined) ACN.getUrlIcall = acnIcall("UnityEngine.Networking.UnityWebRequest::GetUrl", "pointer", ["pointer"]);
    if (ACN.getUrlIcall) { var sp = ACN.getUrlIcall(req.handle); return sp.isNull() ? "" : str(new Il2Cpp.String(sp)); }
    if (!ACN.toldUrl) { ACN.toldUrl = 1; acnLog("can't read request urls in this copy: webhook blocking off (the anti-cheat scripts are still disabled)"); }
    return "";
}
function acnSetUrl(req, url) {
    var m = findM(req.class, "set_url", 1) || findM(req.class, "SetUrl", 1) || findM(req.class, "InternalSetUrl", 1);
    if (m) { m.bind(req).invoke(Il2Cpp.string(url)); return true; }
    if (ACN.setUrlIcall === undefined) ACN.setUrlIcall = acnIcall("UnityEngine.Networking.UnityWebRequest::SetUrl", "int", ["pointer", "pointer"]);
    if (ACN.setUrlIcall) { ACN.setUrlIcall(req.handle, Il2Cpp.string(url).handle); return true; }
    return false;
}
function acnIcall(name, ret, args) {
    try {
        var ra = Il2Cpp.module.findExportByName("il2cpp_resolve_icall"); if (!ra) return null;
        var fp = new NativeFunction(ra, "pointer", ["pointer"])(Memory.allocUtf8String(name));
        return fp.isNull() ? null : new NativeFunction(fp, ret, args, NF);
    } catch (e) { return null; }
}
function acnClasses() {
    if (ACN.classes) return ACN.classes;
    var out = [], seen = {};
    AC_NAMES.forEach(function (n) { var k = tryClass([n]); if (k) { out.push(k); seen[k.name] = 1; } });
    // other copies: anything in Assembly-CSharp that names itself an anti-cheat
    safe("acn scan", function () { cs().classes.forEach(function (k) { if (!seen[k.name] && /anti.?cheat|antimod|antilib/i.test(k.name) && opt(function () { return !!findM(k, "StopAllCoroutines"); }, false)) { out.push(k); seen[k.name] = 1; } }); });
    if (out.length) acnLog("found " + out.map(function (k) { return k.name; }).join(", "));
    return (ACN.classes = out);
}
// ---- Project Apex: ApexRootGuard scans the filesystem / proc / ports for su, magisk, frida and the like, blocks the
// player and reports to its Supabase RPC "report_root_activity". the class keeps its real method names, so we replace
// its signal readers to come back clean (su / magisk / altroot / writable mount / maps / threads / ports all "none",
// selinux "Enforcing", tracer "0") and no-op the Android package / build-prop scan. the heartbeat still goes out, but
// it looks like a stock unrooted device, so there's no "it went silent" flag either.
function apexGuard() {
    if (ACN.apex) return;
    var K = tryClass(["ApexRootGuard"]); if (!K) return;
    ACN.apex = true;
    var NULLS = ["ScanMapsForFrida", "ScanThreadNamesForFrida", "FindWritableSystemMount", "FirstExistingPath", "FirstOpenLoopbackPort"];
    NULLS.forEach(function (name) {
        safe("apex " + name, function () {
            var m = findM(K, name); if (!m) return;
            var sig = []; for (var i = 0; i < m.parameterCount + 1; i++) sig.push("pointer");
            Interceptor.replace(m.virtualAddress, new NativeCallback(function () { return ptr(0); }, "pointer", sig));
            ACN.apexN++;
        });
    });
    // string ScanMapsForForeignLibs(out string deletedHit): clear the out param, return null
    safe("apex ScanMapsForForeignLibs", function () {
        var m = findM(K, "ScanMapsForForeignLibs"); if (!m) return;
        Interceptor.replace(m.virtualAddress, new NativeCallback(function (out, mi) { try { if (!out.isNull()) out.writePointer(ptr(0)); } catch (e) {} return ptr(0); }, "pointer", ["pointer", "pointer"]));
        ACN.apexN++;
    });
    // readers that must return a benign value rather than null
    safe("apex ReadTracerPid", function () {
        var m = findM(K, "ReadTracerPid"); if (!m) return;
        Interceptor.replace(m.virtualAddress, new NativeCallback(function () { return Il2Cpp.string("0").handle; }, "pointer", ["pointer"]));
        ACN.apexN++;
    });
    safe("apex ReadSelinuxEnforce", function () {
        var m = findM(K, "ReadSelinuxEnforce"); if (!m) return;
        Interceptor.replace(m.virtualAddress, new NativeCallback(function () { return Il2Cpp.string("Enforcing").handle; }, "pointer", ["pointer"]));
        ACN.apexN++;
    });
    // CollectAndroidSignals(List): the PackageManager root-manager check + build-prop (ro.secure / ro.debuggable /
    // test-keys) checks live here. drop them whole
    safe("apex CollectAndroidSignals", function () {
        var m = findM(K, "CollectAndroidSignals"); if (!m) return;
        Interceptor.replace(m.virtualAddress, new NativeCallback(function (self, list, mi) {}, "void", ["pointer", "pointer", "pointer"]));
        ACN.apexN++;
    });
    // belt and suspenders: never report blocked, never strip the player
    safe("apex get_IsBlocked", function () {
        var m = findM(K, "get_IsBlocked"); if (!m) return;
        Interceptor.replace(m.virtualAddress, new NativeCallback(function (self, mi) { return 0; }, "bool", ["pointer", "pointer"]));
        ACN.apexN++;
    });
    ["EnforceBlockedState", "StripCosmetics"].forEach(function (name) {
        safe("apex " + name, function () {
            var m = findM(K, name); if (!m) return;
            var sig = []; for (var i = 0; i < m.parameterCount + 1; i++) sig.push("pointer");
            Interceptor.replace(m.virtualAddress, new NativeCallback(function () {}, "void", sig));
            ACN.apexN++;
        });
    });
    acnLog("ApexRootGuard neutered (" + ACN.apexN + " methods): root / su / magisk / frida come back clean");
}
function acnStep(now) {
    if (!p.acnOn) return;
    acnHooks();
    safe("apex guard", apexGuard);
    if (now - ACN.at < 3000) return;
    ACN.at = now;
    acnClasses().forEach(function (k) {
        var objs = opt(function () { return UObj().method("FindObjectsOfType", 1).invoke(k.type.object); }, null);
        for (var i = 0; objs && i < objs.length; i++) {
            var o = new Il2Cpp.Object(objs.get(i).handle), key = o.handle.toString();
            var on = opt(function () { return !!o.method("get_enabled").invoke(); }, false);
            if (ACN.comps[key] && !on) continue;
            var cleared = [];
            AC_FALSE.forEach(function (f) { try { if (o.field(f).value) { o.field(f).value = false; cleared.push(f); } } catch (e) {} });
            var hook = opt(function () { return str(o.field("discordWebhookURL").value); }, "");
            safe("acn stop", function () { o.method("StopAllCoroutines").invoke(); });
            safe("acn disable", function () { o.method("set_enabled").invoke(false); });
            if (!ACN.comps[key]) { ACN.n++; acnLog("disabled " + k.name + (cleared.length ? " (cleared " + cleared.join(", ") + ")" : "") + (hook ? ", its webhook: " + hook.slice(0, 60) + "..." : "")); }
            else acnLog(k.name + " turned itself back on: disabled again");
            ACN.comps[key] = 1;
        }
    });
}


var ready = false;
onFrame(function () {
    if (!p.acnOn) return;
    if (!ready) { if (!cs() || !core()) return; ready = true; }
    var now = Date.now();
    if (now - ACN.at < 3000) return;
    var cls = acnClasses();
    safe("apex guard", apexGuard);
    if (!cls.length && !p.acnAlways) { ACN.at = now; return; }
    safe("anti-cheat", function () { acnStep(now); });
});
tab(function (ui) {
    ui.separator();
    ui.text("ANTI-CHEAT");
    var cls = ACN.classes || [];
    ui.text(cls.length ? "found: " + cls.map(function (k) { return k.name; }).join(", ") : (ACN.classes ? "no anti-cheat classes in this copy" : "scanning..."));
    ui.text("hooks: " + (ACN.hooked ? "in" : "not needed yet") + "   scripts disabled: " + ACN.n + "   webhooks blocked: " + ACN.web + "   disconnects dropped: " + ACN.disc + "   quits dropped: " + ACN.quit);
    if (ACN.apex) ui.text("Apex root guard: neutered (" + ACN.apexN + " methods)");
    if (ACN.flagMsg) ui.textDisabled("last anti-cheat line: " + ACN.flagMsg);
});
log("gtag anti-cheat plugin v1.0.2 loaded");

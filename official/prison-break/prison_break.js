// game: com.armoredpigstudios.prisonbreak
// prison_break.js - Prison Break VR (Armored Pig Studios) plugin for the universal menu.
// Original: SKID MENU (Prison Break) by SKIDD / Iam, whose Prison Break plugin ports the Apkware prisonbreak-mod.
// This file is that plugin plus the extras that lived in the SKID MENU shell itself, rewritten on the menu's
// ui.input / ui.rig helpers: kill gun [G + T], kill all players, rainbow skin, fly [B], noclip, zombie army,
// unlimited zombies.
// Not ported: the shell's mic soundboard / SAM TTS / YouTube (the menu has its own mic soundboard), the kill gun's
// beam visuals + "Fix Gun" (only reset those visuals), its separate moveSpeed slider (Speed Mult below does that),
// giant / small / frozen zombie spawns, and the right-grip noclip toggle (it fought the kill gun's grip).

var ASM = "Assembly-CSharp";
var _asm = null, _cc = {}, _uc = {};
function assembly() { if (!_asm) _asm = Il2Cpp.domain.assembly(ASM); return _asm; }
// FIX: calling a snapshotted nativeFunction directly expects raw Frida-level
// values (NativePointer / number), not the unwrapped Il2Cpp values our hook
// bodies receive (booleans, enums, Il2Cpp.Object handles for reference
// params, etc). Il2Cpp.toFridaValue() is the bridge's own converter for
// exactly this — wrap every forwarded argument through it before calling an
// original, so enums/structs/objects marshal correctly instead of only
// working by accident for plain numbers.
function callOriginal(fn, handle) {
  var args = [handle];
  for (var i = 2; i < arguments.length; i++) {
    args.push(Il2Cpp.toFridaValue(arguments[i]));
  }
  return fn.apply(null, args);
}
function cls(name) {
  if (_cc[name]) return _cc[name];
  var k = assembly().image.class(name);
  _cc[name] = k; return k;
}
function unityCls(mod, name) {
  var key = mod + "::" + name;
  if (_uc[key]) return _uc[key];
  var k = Il2Cpp.domain.assembly(mod).image.class(name);
  _uc[key] = k; return k;
}
function exists(o) { return !!o && !(o.isNull && o.isNull()); }
function num(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v && typeof v === "object") {
    try { return v.field("value__").value; } catch (e) {}
    try { return v.value; } catch (e) {}
  }
  return Number(v);
}
function asList(obj) {
  var out = [];
  if (!exists(obj)) return out;
  try {
    if (obj instanceof Il2Cpp.Array) {
      for (var i = 0; i < obj.length; i++) out.push(obj.get(i));
      return out;
    }
  } catch (e) {}
  try {
    var n = num(obj.method("get_Count", 0).invoke());
    for (var i = 0; i < n; i++) out.push(obj.method("get_Item", 1).invoke(i));
  } catch (e) {}
  return out;
}
function vec3(v) {
  try { return [v.field("x").value, v.field("y").value, v.field("z").value]; } catch (e) {
    try { return ui.read3(v); } catch (e2) { return [0, 0, 0]; }
  }
}
function posOf(tr) { return vec3(tr.method("get_position", 0).invoke()); }
function transformOf(obj) { return obj.method("get_transform", 0).invoke(); }
// FIX: real local-player lookup. PlayerMultiplayer.field("instance") and
// PBLocal.get_Sync() don't exist in this build — the live class is
// PBPlayerSync, found by scanning its instances for get_IsLocal()===true.
function player() {
  // LAG FIX: this used to scan the WHOLE game heap (Il2Cpp.gc.choose) on every call, and almost every mod calls it every frame.
  // Now the local player is cached (and pinned so the GC can't free it), re-checked once a second, and a re-scan is
  // allowed at most once every 1.5 s.
  var now = Date.now();
  if (_pl.o && now - _pl.at < 1000) return _pl.o;
  if (_pl.o) {
    try { if (_pl.o.method("get_IsLocal", 0).invoke()) { _pl.at = now; return _pl.o; } } catch (e) {}
    plDrop();
  }
  if (now - _pl.scanAt < 1500) return null;
  _pl.scanAt = now;
  try {
    var all = Il2Cpp.gc.choose(cls("PBPlayerSync"));
    for (var i = 0; i < all.length; i++) {
      try {
        if (all[i].method("get_HasModel", 0).invoke() && all[i].method("get_IsLocal", 0).invoke()) {
          _pl.o = all[i]; _pl.at = now;
          try { _pl.pin = all[i].ref(true); } catch (e) {}
          return _pl.o;
        }
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}
var _pl = { o: null, at: 0, scanAt: 0, pin: null };
function plDrop() { try { if (_pl.pin) _pl.pin.free(); } catch (e) {} _pl.o = null; _pl.pin = null; }
// this client's id (what PlayerInfoSync keys health by), cached
var _cid = { v: -1, at: 0 };
function localId() {
  var now = Date.now();
  if (_cid.v >= 0 && now - _cid.at < 2000) return _cid.v;
  _cid.at = now; _cid.v = -1;
  try { var s = player(); if (s) _cid.v = Number(s.method("get_ClientId", 0).invoke()); } catch (e) {}
  return _cid.v;
}
// FIX: sync() and player() are now the same object — PBPlayerSync carries
// Role, Money, Strikes, CuffedUntil etc. directly as get_/set_ methods.
function sync() { return player(); }
function inMatch() {
  var s = sync();
  if (!s) return false;
  try { return num(s.method("get_Role", 0).invoke()) !== 0; } catch (e) { return false; }
}
function toast(text) {
  try {
    cls("PBHud").method("Toast", 3).invoke(Il2Cpp.string(String(text)), [1.0, 0.85, 0.2, 1.0], 2.5);
  } catch (e) { log(String(text)); }
}
function act(msg, fn) {
  try {
    var r = fn();
    var m = r != null ? String(r) : msg;
    notify(m); toast(m); return m;
  } catch (e) {
    var err = msg + " failed: " + (e && e.message || e);
    notify(err); log(err); return err;
  }
}

var state = {
  speedMult: 1, sprintAlways: false, jumpMult: 1,
  god: false, infiniteHealth: false, oneHit: false, noArrest: false, cantArrest: false, noDemote: false,
  infiniteAmmo: false, quickFire: false, noRecoil: false, autoDoors: false, autoKeycard: false,
  nameTags: false, healthBars: false
};
var base = { move: null, crouch: null, walk: null, sprint: null, jump: null };
var timers = { doors: 0, keycard: 0, noArrest: 0, ammo: 0, speed: 0, hp: 0, demote: 0 };
var pendingDrops = [];
var godHooked = false, oneHitHooked = false;
var clockShift = 0, clockHook = null;

var ITEM_IDS = {
  None:0,Pistol:1,AssaultRifle:2,Shotgun:3,Sniper:4,Flamethrower:5,Taser:6,Baton:7,RiotShield:8,Handcuffs:9,
  Keycard:11,CarKey:12,Screwdriver:13,Wrench:14,Knife:15,Mop:16,Sledgehammer:17,Dumbbell:18,Basketball:19,
  TrayBreakfast:20,TrayLunch:21,TrayDinner:22,PlateBlank:23,LicensePlate:24,NurseScrubs:25,Megaphone:26,
  SoccerBall:27,PlayingCards:28,Die:29,Bun:30,Patty:31,Lettuce:32,Tomato:33,Cheese:34,Burger:35,Book:36,
  Cup:37,Guitar:38,Frisbee:39,ToiletPaper:61,RubberDuck:62,Spoon:63,Soap:64,GuardUniform:65,TommyGun:66,
  Revolver:67,Donut:68,Letter:69,Parcel:70,Bouquet:71,Coffee:72,IceCream:73,Record:74,SprayCan:75,Shovel:77,
  Radio:78,LettuceShredded:79,TomatoSliced:80,CardboardBox:81,BurnerPhone:82,Boombox:83,Harmonica:84
};

function itemId(value) {
  if (typeof value === "number") return value | 0;
  if (typeof value === "string") {
    if (ITEM_IDS[value] !== undefined) return ITEM_IDS[value];
    var n = parseInt(value, 10);
    if (!isNaN(n)) return n;
  }
  return 11;
}

// ---- unlocks ----
function unlockAll() {
  var P = cls("PBProfile");
  P.method("EnsureLoaded", 0).invoke();
  var added = 0, total = 0, skipped = 0;
  try {
    var cat = cls("PBCatalog").method("get_Current", 0).invoke();
    if (exists(cat)) {
      var list = asList(cat.field("entries").value);
      total = list.length;
      for (var i = 0; i < list.length; i++) {
        try {
          var e = list[i];
          if (num(e.field("kind").value) === 3) { skipped++; continue; }
          var key = e.field("key").value;
          if (!exists(key)) { skipped++; continue; }
          if (P.method("AddOwned", 1).invoke(key)) added++;
        } catch (err) { skipped++; }
      }
    }
  } catch (e) {}
  P.method("SetPerks", 1).invoke(15);
  P.method("SetCoins", 1).invoke(999999);
  try { cls("PBWallet").method("SetBalance", 1).invoke(999999); } catch (e) {}
  try { P.method("SaveNow", 0).invoke(); } catch (e) {}
  var s = sync();
  if (s) {
    try { s.method("set_Perks", 1).invoke(15); } catch (e) {}
    try { s.method("set_Money", 1).invoke(999999); } catch (e) {}
  }
  try { cls("PBShopBridge").method("MarkChanged", 0).invoke(); } catch (e) {}
  return "Unlocked " + added + "/" + total + " | perks=15 | coins=999999";
}
function setCoins(n) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  cls("PBProfile").method("SetCoins", 1).invoke(n);
  try { cls("PBWallet").method("SetBalance", 1).invoke(n); } catch (e) {}
  var s = sync();
  if (s) try { s.method("set_Money", 1).invoke(n); } catch (e) {}
  return "Coins = " + n;
}
function addCoins(n) {
  n = Math.floor(Number(n) || 0);
  try { cls("PBWallet").method("Grant", 3).invoke(n, Il2Cpp.string("mod"), true); }
  catch (e) {
    var cur = num(cls("PBWallet").method("get_Balance", 0).invoke());
    cls("PBWallet").method("SetBalance", 1).invoke(cur + n);
  }
  return "Added " + n + " coins";
}
function allPerks() {
  cls("PBProfile").method("SetPerks", 1).invoke(15);
  var s = sync();
  if (s) try { s.method("set_Perks", 1).invoke(15); } catch (e) {}
  try { cls("PBProfile").method("SaveNow", 0).invoke(); } catch (e) {}
  return "All perks (15)";
}

// ---- movement ----
function applySpeed() {
  var p = player(); if (!p) return;
  var mc = p.field("movementController").value; if (!exists(mc)) return;
  if (base.move === null) base.move = mc.field("moveSpeed").value;
  if (base.crouch === null) base.crouch = mc.field("crouchSpeed").value;
  var m = state.speedMult, extra = state.sprintAlways ? 1.35 : 1;
  mc.field("moveSpeed").value = base.move * m * extra;
  mc.field("crouchSpeed").value = base.crouch * m;
  if (state.sprintAlways) try { mc.field("sprinting").value = true; } catch (e) {}
  try {
    var st = p.field("playerStats").value;
    if (exists(st)) {
      if (base.walk === null) base.walk = st.field("walkSpeed").value;
      if (base.sprint === null) base.sprint = st.field("sprintSpeed").value;
      st.field("walkSpeed").value = base.walk * m;
      st.field("sprintSpeed").value = base.sprint * m;
    }
  } catch (e) {}
}
function applyJump() {
  var p = player(); if (!p) return;
  var st = p.field("playerStats").value; if (!exists(st)) return;
  if (base.jump === null) base.jump = st.field("jumpForce").value;
  st.field("jumpForce").value = base.jump * state.jumpMult;
}
function teleportTo(pos) {
  var p = player(); if (!p) throw new Error("No local player");
  p.method("Teleport", 1).invoke([pos[0], pos[1], pos[2]]);
}
function teleportUp(v) {
  var p = player(); if (!p) return "No player";
  var pos = posOf(transformOf(p));
  var up = Number(v) || 4;
  teleportTo([pos[0], pos[1] + up, pos[2]]);
  return "Up " + up + "m";
}
function teleportSpawn(v) {
  var list = asList(cls("PBSpawnPoint").method("get_All", 0).invoke());
  if (!list.length) return "No spawn points";
  var index = Math.max(0, Math.min(list.length - 1, parseInt(v, 10) || 0));
  teleportTo(posOf(list[index].method("get_transform", 0).invoke()));
  return "Spawn " + index;
}
function teleportPlayer(v) {
  var list = asList(cls("PBPlayers").method("get_All", 0).invoke());
  var p = player();
  var myPos = p ? posOf(transformOf(p)) : [0, 0, 0];
  var best = null, bestDist = Infinity, idx = 0, wanted = parseInt(v, 10);
  for (var i = 0; i < list.length; i++) {
    var s = list[i]; if (!exists(s)) continue;
    try { if (s.method("get_IsLocal", 0).invoke()) continue; } catch (e) {}
    var body = s.method("get_Body", 0).invoke(); if (!exists(body)) continue;
    var pos = posOf(transformOf(body));
    var d = Math.hypot(pos[0]-myPos[0], pos[1]-myPos[1], pos[2]-myPos[2]);
    if (!isNaN(wanted) && wanted > 0) {
      idx++;
      if (idx === wanted) { best = pos; break; }
    } else if (d < bestDist) { bestDist = d; best = pos; }
  }
  if (!best) return "No other player";
  teleportTo([best[0], best[1], best[2]]);
  return "Teleported to player";
}

// ---- combat ----
// FIX (critical): every hook in this file previously called
// `this.method("X").invoke(...)` from INSIDE the implementation of X itself.
// .implementation = uses Interceptor.replace, which overwrites the function
// at that address permanently — there is no original left to call through
// `.method().invoke()`, so that call re-entered our own replacement function
// again, every time, with no base case. That self-recursion (not the Apply
// arity bug) is what actually caused the ~9fps stall even after Apply was
// removed, because literally every other hook below had the same flaw.
//
// Fix: snapshot method.nativeFunction (a raw NativeFunction built from the
// ORIGINAL virtualAddress) BEFORE calling .implementation =, and call that
// saved reference instead. nativeFunction calls take unwrapped native args
// (not Il2Cpp.Object), so for instance methods we pass this.handle as the
// first arg, matching the real native calling convention.
var origSetPlayerHealthFn = null;
function installGod() {
  if (godHooked) return;
  godHooked = true;           // set first: a half-failed install must never be retried (re-hooking an already replaced method recurses)
  try {
    var infoCls = cls("PlayerInfoSync");
    var mDmg = infoCls.method("DamagePlayer");
    var origDamagePlayer = mDmg.nativeFunction;
    mDmg.implementation = function (id, amount, inflictor) {
      if ((state.god || state.infiniteHealth) && (localId() < 0 || Number(id) === localId())) return;
      return callOriginal(origDamagePlayer, this.handle, id, amount, inflictor);
    };
    var mSet = infoCls.method("SetPlayerHealth");
    origSetPlayerHealthFn = mSet.nativeFunction;
    var origSet = origSetPlayerHealthFn;
    mSet.implementation = function (id, hp) {
      if ((state.god || state.infiniteHealth) && (localId() < 0 || Number(id) === localId()) ) return;   // block every write to your own health; healing goes through the saved original (keepHealth)
      return callOriginal(origSet, this.handle, id, hp);
    };
    log("god hooks installed (PlayerInfoSync, only your own client id is protected)");
  } catch (e) { log("god hook: " + e); }
}
// FIX: PBPlayerSync has no "health"/"maxHealth" fields or Heal() method —
// health is tracked through PlayerInfoSync's per-id health list instead.
function keepHealth() {
  var s = player(); if (!s) return;
  try {
    var infoCls = cls("PlayerInfoSync");
    var info = infoCls.field("instance").value;
    if (!exists(info)) return;
    var id = s.method("get_ClientId", 0).invoke();
    // used to call .invoke() here, which goes through our own SetPlayerHealth hook and gets blocked while God Mode is on,
    // so nothing was ever healed. Call the saved original instead.
    if (origSetPlayerHealthFn) callOriginal(origSetPlayerHealthFn, info.handle, id, 100.0);
    else infoCls.method("SetPlayerHealth").invoke(id, 100.0);
  } catch (e) {}
}
function heal() {
  keepHealth();
  return "Healed";
}
function killAllNpcs() {
  var list = [];
  try { list = Il2Cpp.gc.choose(cls("PBNpcAgent")) || []; } catch (e) { return "Can't scan NPCs: " + e; }
  var n = 0;
  for (var i = 0; i < list.length; i++) {
    try { if (!exists(list[i])) continue; list[i].method("OnKilled", 0).invoke(); n++; } catch (e) {}
  }
  return "Killed " + n + " of " + list.length + " NPCs";
}
function clearNpcs() {
  try { cls("PBNpcDirector").method("ClearAll", 0).invoke(); return "NPCs cleared"; }
  catch (e) { return "ClearAll failed: " + e; }
}

// ---- roles ----
function setRole(v) {
  var map = { none:0, prisoner:1, cop:2, criminal:3 };
  var id = typeof v === "number" ? v : (map[String(v).toLowerCase()] !== undefined ? map[String(v).toLowerCase()] : parseInt(v, 10));
  if (isNaN(id)) id = 2;
  var s = sync(); if (!s) return "No sync";
  try { s.method("set_Role", 1).invoke(id); } catch (e) {
    try { s.method("SetRole", 1).invoke(id); } catch (e2) { return "set role fail: " + e2; }
  }
  return "Role = " + id;
}
function copKit() {
  try { cls("PBItemSpawner").method("GiveCopKit", 0).invoke(); return "Cop kit"; }
  catch (e) {
    try { cls("PBItemSpawner").method("RefillCopKit", 0).invoke(); return "Cop kit refilled"; }
    catch (e2) { return "Cop kit fail: " + e2; }
  }
}

// ---- world ----
function openAllDoors() {
  var list = [];
  try { list = asList(cls("PBKeycardDoor").method("get_All", 0).invoke()); } catch (e) {
    try { list = Il2Cpp.gc.choose(cls("PBKeycardDoor")) || []; } catch (e2) {}
  }
  var n = 0;
  for (var i = 0; i < list.length; i++) {
    try { list[i].method("DebugOpen", 0).invoke(); n++; } catch (e) {
      try { list[i].method("Open", 0).invoke(); n++; } catch (e2) {}
    }
  }
  return "Opened " + n + " doors";
}
var _doors = { list: [], at: 0 };
function doorList() {
  var now = Date.now();
  if (_doors.list.length && now - _doors.at < 10000) return _doors.list;
  _doors.at = now; _doors.list = [];
  var raw = [];
  try { raw = asList(cls("PBKeycardDoor").method("get_All", 0).invoke()); } catch (e) {
    try { raw = Il2Cpp.gc.choose(cls("PBKeycardDoor")) || []; } catch (e2) {}
  }
  for (var i = 0; i < raw.length; i++) {
    try { _doors.list.push({ o: raw[i], pos: posOf(transformOf(raw[i])) }); } catch (e) {}
  }
  return _doors.list;
}
function openNearbyDoors(r) {
  r = Number(r) || 8;
  var p = player(); if (!p) return "No player";
  var my = posOf(transformOf(p));
  var list = doorList(), n = 0;
  for (var i = 0; i < list.length; i++) {
    var pos = list[i].pos;
    if (Math.hypot(pos[0]-my[0], pos[1]-my[1], pos[2]-my[2]) <= r) {
      try { list[i].o.method("DebugOpen", 0).invoke(); n++; } catch (e) {}
    }
  }
  return "Opened " + n + " nearby";
}
function openAllCells() { return "Not available: PBCellDoor has no Open / Close method in this game version"; }
function closeAllCells() { return "Not available: PBCellDoor has no Open / Close method in this game version"; }
function mainGateOpen(sec) {
  try {
    var g = cls("PBMainGate").method("get_Instance", 0).invoke();
    sec = Number(sec) || 300;
    // Open takes 2 arguments in this version (the old code passed 1). The second one's type is unknown, so try the likely ones.
    var tries = [[sec, 0], [sec, true], [sec, false]];
    for (var i = 0; i < tries.length; i++) { try { g.method("Open", 2).invoke(tries[i][0], tries[i][1]); return "Main gate open"; } catch (e) {} }
    return "Main gate: Open(2 args) rejected every guess";
  } catch (e) { return "Main gate: " + e; }
}
function mainGateClose() {
  try {
    var g = cls("PBMainGate").method("get_Instance", 0).invoke();
    g.method("Close", 0).invoke();
    return "Main gate closed";
  } catch (e) { return "Main gate: " + e; }
}

// ---- items ----
function spawnKeycard() {
  if (!inMatch()) return "Not in a match (pick a role first)";
  try {
    cls("PBItemSpawner").method("Spawn", 2).invoke(11, true);
    return "Keycard spawned";
  } catch (e) {
    try {
      var p = player();
      cls("PBItemSpawner").method("GiveToHand", 2).invoke(11, p.field("rightHand").value);
      return "Keycard in hand";
    } catch (e2) { return "Keycard fail: " + e2; }
  }
}
function giveItem(name) {
  if (!inMatch()) return "Not in a match";
  var id = itemId(name);
  try {
    var p = player();
    cls("PBItemSpawner").method("GiveToHand", 2).invoke(id, p.field("rightHand").value);
    return "Gave item " + id;
  } catch (e) {
    try { cls("PBItemSpawner").method("Spawn", 2).invoke(id, true); return "Spawned " + id; }
    catch (e2) { return "Give fail: " + e2; }
  }
}
function spawnItemAt(name) {
  if (!inMatch()) return "Not in a match";
  var id = itemId(name);
  try { cls("PBItemSpawner").method("Spawn", 2).invoke(id, false); return "Spawned at feet " + id; }
  catch (e) { return "Spawn fail: " + e; }
}
function clearHands() {
  try {
    var p = player();
    ["leftHand","rightHand"].forEach(function (n) {
      try {
        var h = p.field(n).value;
        var item = h.field("heldObject").value;
        if (exists(item)) cls("PBItemSpawner").method("MakeLoose", 1).invoke(item);
      } catch (e) {}
    });
    return "Hands cleared";
  } catch (e) { return "Clear hands: " + e; }
}
function heldItems() {
  var out = [], pl = player();
  if (!pl) return out;
  ["leftHand", "rightHand"].forEach(function (n) {
    try {
      var h = pl.field(n).value;
      if (!exists(h)) return;
      var item = h.field("heldObject").value;
      if (exists(item)) out.push(item);
    } catch (e) {}
  });
  return out;
}

function setNumField(obj, names, value) {
  for (var i = 0; i < names.length; i++) {
    try { obj.field(names[i]).value = value; return true; } catch (e) {}
    try { obj.method("set_" + names[i], 1).invoke(value); return true; } catch (e) {}
  }
  return false;
}

// FIX: there is no per-item ammo field — MultiplayerPistol.get_MaxAmmo is a
// method, and reload is driven by canReload/reloading flags plus a
// MagazineReload/SpinReload coroutine. Patch the class itself once rather
// than guessing per-held-item field names.
var __pbWeaponHooksInstalled = false;
var qfRapid = {};                          // weapon handle -> original rapidFire (so Quick Fire can be undone)
var qfInfo = {};                           // WeaponInfo handle -> { o, v:{...} } original cooldown numbers
var QF_WI = ["WeaponCooldown", "UseCooldown", "ReloadTime"];
// FIX (critical, the "array length does not match field count" error and the
// "fires once then stops" symptom): K.alloc() on UnityEngine.WaitForSeconds
// tried to hand-construct a Unity engine struct from scratch. WaitForSeconds
// is a Unity-internal type whose real native field layout can carry extra
// backing/base-class state beyond the single managed field IL2CPP's metadata
// reports (it inherits from YieldInstruction), so allocating it this way is
// fragile and version-dependent. When the alloc or field-set silently
// half-failed, the firing coroutine got handed back a malformed yield object
// it couldn't properly wait on — the coroutine then stalled or threw instead
// of completing its wait-reset-ready cycle, which is exactly "fires once,
// then the trigger does nothing on the next pull" (shooting/reloading flags
// never got reset because the coroutine never reached that line).
//
// We never need to BUILD a WaitForSeconds at all. The only reason the game
// yields on one is to pause for a duration — if we want zero duration, the
// correct zero-risk move is to let the ORIGINAL FireWait run untouched and
// instead drive rapid fire entirely through the Start()/TriggerPressed()
// field pokes (rapidFire=true, _fireWaitSeconds=0.0), which are confirmed
// real, simple field writes with no struct-construction risk. If FireWait's
// return type is the plain float System.Single, returning 0.0 directly is
// still fine (no struct involved there either way).
// zero the shared WeaponInfo cooldown numbers of the gun being fired, remembering the originals (WeaponInfo assets live for the whole session)
function qfTune(w) {
  var wi = null;
  try { wi = w.field("weaponInfo").value; } catch (e) {}
  if (!exists(wi)) return;
  var key = String(wi.handle), rec = qfInfo[key];
  if (!rec) {
    rec = qfInfo[key] = { o: wi, v: {} };
    var shown = [];
    ["FireRate", "FullyAuto"].concat(QF_WI).forEach(function (n) { try { var v = wi.field(n).value; if (QF_WI.indexOf(n) >= 0) rec.v[n] = v; shown.push(n + "=" + v); } catch (e) {} });
    log("quickfire: " + w.class.name + " weaponInfo " + shown.join(" "));
  }
  QF_WI.forEach(function (n) { if (typeof rec.v[n] === "number") { try { wi.field(n).value = 0.0; } catch (e) {} } });
}
function qfUndo() {
  for (var k in qfInfo) { var r = qfInfo[k]; for (var n in r.v) { try { r.o.field(n).value = r.v[n]; } catch (e) {} } }
  qfInfo = {};
  try {
    Il2Cpp.gc.choose(cls("MultiplayerPistol")).forEach(function (w) {
      var key = String(w.handle);
      if (key in qfRapid) { try { w.field("rapidFire").value = qfRapid[key]; } catch (e) {} }
    });
  } catch (e) {}
  qfRapid = {};
}
// bolt-action sniper: leave it completely alone while Quick Fire is on. Forcing rapidFire / a zero FireWait on it left it unable to fire
// a second time (it needs its bolt cycle to finish), so it now behaves like vanilla and logs the flags it gets stuck on.
var _bolt = {}, boltLogs = 0;
function isBolt(w) {
  var key = String(w.handle);
  if (key in _bolt) return _bolt[key];
  var v = false;
  try { v = !!w.method("get_BoltSniper", 0).invoke(); } catch (e) {}
  if (Object.keys(_bolt).length > 300) _bolt = {};
  _bolt[key] = v; return v;
}
function boltDiag(w, tag) {
  if (boltLogs >= 8) return;
  boltLogs++;
  var bits = [];
  ["shooting", "reloading", "canReload", "rapidFire", "slidegrabbed", "triggerHeld"].forEach(function (n) { try { bits.push(n + "=" + w.field(n).value); } catch (e) {} });
  log("sniper " + tag + ": " + bits.join(" "));
}
var origReloadFn = null;
// Quick Fire for the bolt sniper: after each shot press the reload button for you (that is all the bolt cycle needs)
function scheduleBolt(self) {
  var tries = 0;
  function attempt() {
    try {
      if (!state.quickFire || tries++ > 5) return;
      if (self.field("reloading").value) return;                       // already cycling
      var can = true; try { can = !!self.field("canReload").value; } catch (e) {}
      if (!can || self.field("shooting").value) { setTimeout(attempt, 120); return; }   // not ready yet, look again shortly
      if (origReloadFn) callOriginal(origReloadFn, self.handle);
      else self.method("Reload", 0).invoke();
      boltDiag(self, "auto-bolt");
    } catch (e) { log("auto-bolt: " + e); }
  }
  setTimeout(attempt, 120);
}
function retDefault(m) {
  var rt = ""; try { rt = String(m.returnType.name); } catch (e) {}
  if (rt === "System.Boolean") return false;
  if (/^System\.(Int|UInt|Byte|Single|Double)/.test(rt)) return 0;
  return undefined;
}
function hookSafe(K, name, make) {
  try {
    var m = K.method(name);
    var orig = m.nativeFunction;
    m.implementation = make(orig, m);
  } catch (e) { log("hook skipped " + K.name + "." + name + ": " + e); }
}
function installWeaponHooks() {
  if (__pbWeaponHooksInstalled) return;
  __pbWeaponHooksInstalled = true;     // set first: a half-failed install must never be retried (re-hooking an already replaced method recurses)
  var wCls;
  try { wCls = cls("MultiplayerPistol"); } catch (e) { log("weapon hooks: MultiplayerPistol not found"); return; }

  // ---- infinite ammo (unchanged)
  hookSafe(wCls, "get_MaxAmmo", function (orig) { return function () { if (!state.infiniteAmmo) return callOriginal(orig, this.handle); return 999999; }; });
  // For a bolt-action sniper the Reload button IS the bolt cycle, so Infinite Ammo must not swallow it (that is what stopped the sniper
  // from firing a second shot: with ammo infinite the reload press was thrown away and the bolt never chambered the next round).
  hookSafe(wCls, "Reload", function (orig) { origReloadFn = orig; return function () { if (state.infiniteAmmo && !isBolt(this)) return; return callOriginal(orig, this.handle); }; });
  hookSafe(wCls, "CancelReload", function (orig) { return function () { if (state.infiniteAmmo && !isBolt(this)) return; return callOriginal(orig, this.handle); }; });
  hookSafe(wCls, "get_Reloading", function (orig) { return function () { if (state.infiniteAmmo && !isBolt(this)) return false; return callOriginal(orig, this.handle); }; });

  // ---- Quick Fire
  // FIX: the previous version tried to hand FireWait a hand-built
  // UnityEngine.WaitForSeconds(0) struct when its return type wasn't a plain
  // float. That construction is what threw "array length does not match
  // field count" and left the firing coroutine stuck after one shot (see the
  // long comment above qfRapid/QF_WI). We no longer try to build or return
  // any Unity struct at all — if FireWait really returns a float, 0.0 is
  // safe; for anything else (WaitForSeconds/YieldInstruction/object), we let
  // the ORIGINAL FireWait run untouched and rely entirely on the
  // rapidFire/_fireWaitSeconds field pokes in TriggerPressed/Start below,
  // which are plain field writes with zero struct-construction risk.
  try {
    var mFW = wCls.method("FireWait");
    var fwType = ""; try { fwType = String(mFW.returnType.name); } catch (e) {}
    var origFW = mFW.nativeFunction;
    if (fwType === "System.Single") {
      mFW.implementation = function () {
        if (state.quickFire && !isBolt(this)) return 0.0;
        return callOriginal(origFW, this.handle);
      };
      log("quickfire: FireWait returns System.Single, hooked to 0.0");
    } else {
      // Don't hook FireWait at all for non-float return types — too risky
      // to fabricate the struct. rapidFire/_fireWaitSeconds field pokes
      // (below) are what actually drive quick fire for this weapon shape.
      log("quickfire: FireWait returns " + fwType + " — left unhooked, using field pokes only");
    }
  } catch (e) { log("FireWait hook unavailable: " + e); }
  // each trigger pull: make sure the gun is in rapid-fire mode and its shared cooldown numbers are zero
  hookSafe(wCls, "TriggerPressed", function (orig) { return function () {
    var boltSelf = null;
    if (state.quickFire && isBolt(this)) {
      boltSelf = this;
      boltDiag(boltSelf, "trigger");
    } else if (state.quickFire) {
      try {
        var key = String(this.handle);
        if (!(key in qfRapid)) { var cur = this.field("rapidFire").value; if (Object.keys(qfRapid).length < 200) qfRapid[key] = cur; }
        this.field("rapidFire").value = true;
        this.field("_fireWaitSeconds").value = 0.0;
        // FIX ("fires once then the trigger does nothing"): if a previous
        // shot's coroutine never finished resetting state (which is exactly
        // what the broken WaitForSeconds construction above could cause),
        // `shooting` / `triggerHeld` can be left stuck true, and the gun's
        // own logic then ignores this new trigger pull entirely because it
        // thinks a shot is still in progress. Force both back to false
        // right before letting this press through, so every single pull is
        // treated as a fresh, ready-to-fire state.
        this.field("shooting").value = false;
        this.field("triggerHeld").value = false;
      } catch (e) {}
      try { qfTune(this); } catch (e) {}
    }
    var ret = callOriginal(orig, this.handle);
    if (boltSelf) scheduleBolt(boltSelf);
    return ret;
  }; });
  hookSafe(wCls, "Start", function (orig) { return function () {
    try { if (state.quickFire && !isBolt(this)) { this.field("rapidFire").value = true; this.field("_fireWaitSeconds").value = 0.0; } } catch (e) {}
    return callOriginal(orig, this.handle);
  }; });

  // ---- No recoil (unchanged)
  hookSafe(wCls, "Kick", function (orig) { return function () { if (state.noRecoil) return; return callOriginal(orig, this.handle); }; });
  hookSafe(wCls, "RecoilProfile", function (orig) { return function (a) { if (state.noRecoil) return; return callOriginal(orig, this.handle, a); }; });
  hookSafe(wCls, "Spread", function (orig) { return function (a, b) { if (state.noRecoil) return 0.0; return callOriginal(orig, this.handle, a, b); }; });

  // ---- Taser is a different class (PBTaserGun): "ready again" is a static timestamp plus a per-gun _nextLaser
  try {
    var tCls = cls("PBTaserGun");
    hookSafe(tCls, "get_Ready", function (orig) { return function () { if (state.quickFire) return true; return callOriginal(orig, this.handle); }; });
  } catch (e) { log("taser hook skipped: " + e); }

  log("weapon hooks installed (MultiplayerPistol + PBTaserGun, non-recursive)");
}

// cheap, no heap scan: clear the taser's static "not ready until" time
var _tas = { f: null };
function qfTaserTick() {
  try {
    if (!_tas.f) _tas.f = cls("PBTaserGun").field("s_readyAt");
    _tas.f.value = 0.0;
  } catch (e) {}
}
function applyQuickFire() { installWeaponHooks(); qfTaserTick(); }
// kept as a no-op entry point — ammo ceiling is now handled by the
// get_MaxAmmo hook above, which needs no per-frame refill.
function refillAmmo() { installWeaponHooks(); }

// FIX: PBLocal/PBSync/NetworkPlayer.Arrest don't exist. The real arrest
// pipeline is the PBArrest singleton (HandleArrest/ApplyArrest/GoToCustody/
// TickCuffs) plus PBHandcuffs.FindTarget, which is what actually lets a cop
// lock onto you in the first place — block that too so cuffs never attach.
var arrestHooksInstalled = false;
function installCantArrestHooks() {
  if (arrestHooksInstalled) return;
  arrestHooksInstalled = true;
  try {
    var aCls = cls("PBArrest");

    var origHandleArrest = aCls.method("HandleArrest").nativeFunction;
    aCls.method("HandleArrest").implementation = function (a) {
      if (state.cantArrest || state.noArrest) return;
      return callOriginal(origHandleArrest, this.handle, a);
    };
    var origApplyArrest = aCls.method("ApplyArrest").nativeFunction;
    aCls.method("ApplyArrest").implementation = function (a, b) {
      if (state.cantArrest || state.noArrest) return;
      return callOriginal(origApplyArrest, this.handle, a, b);
    };
    var origGoToCustody = aCls.method("GoToCustody").nativeFunction;
    aCls.method("GoToCustody").implementation = function () {
      if (state.cantArrest || state.noArrest) return;
      return callOriginal(origGoToCustody, this.handle);
    };
    var origTickCuffs = aCls.method("TickCuffs").nativeFunction;
    aCls.method("TickCuffs").implementation = function () {
      if (state.cantArrest || state.noArrest) return;
      return callOriginal(origTickCuffs, this.handle);
    };
  } catch (e) { log("PBArrest hook fail: " + e); }
  try {
    var hCls = cls("PBHandcuffs");
    var origFindTarget = hCls.method("FindTarget").nativeFunction;
    hCls.method("FindTarget").implementation = function (a, b) {
      if (state.cantArrest || state.noArrest) return;
      return callOriginal(origFindTarget, this.handle, a, b);
    };
  } catch (e) { log("PBHandcuffs hook fail: " + e); }
  log("arrest/cuff hooks installed (PBArrest + PBHandcuffs, non-recursive)");
}

// FIX: PBLocal.ClearDangerous and most of the set_* calls below don't exist
// on PBPlayerSync — only CuffedUntil, StunnedUntil, CustodyUntil,
// DangerousUntil, TrespassSince and Strikes are real settable properties.
function enforceNoArrest() {
  var s = sync();
  if (!s) return "No player";
  var zeros = ["set_CuffedUntil", "set_StunnedUntil", "set_CustodyUntil", "set_DangerousUntil", "set_TrespassSince"];
  for (var i = 0; i < zeros.length; i++) {
    try { s.method(zeros[i], 1).invoke(0.0); } catch (e) {}
  }
  try { s.method("set_Strikes", 1).invoke(0); } catch (e) {}
  return "Wanted / cuffs / strikes cleared";
}
function clearWanted() { return enforceNoArrest(); }

// FIX: rank-down for killing innocents is tracked purely by PBPlayerSync's
// Strikes counter (3 strikes = demotion). Relying only on a periodic tick
// means a strike can land and trigger demotion logic in the gap between
// polls — hook set_Strikes directly so it's never allowed to go above 0
// at all, which is both correct and far cheaper than hooking Apply(6) was.
var __pbStrikeHookInstalled = false;
function enforceNoDemote() {
  if (!__pbStrikeHookInstalled) {
    __pbStrikeHookInstalled = true;
    try {
      var pCls = cls("PBPlayerSync");
      var mS = pCls.method("set_Strikes"), origSetStrikes = mS.nativeFunction;
      mS.implementation = function (v) {
        if (state.noDemote) return callOriginal(origSetStrikes, this.handle, 0);
        return callOriginal(origSetStrikes, this.handle, v);
      };
      var mD = pCls.method("set_DangerousUntil"), origSetDangerousUntil = mD.nativeFunction;
      mD.implementation = function (v) {
        if (state.noDemote) return callOriginal(origSetDangerousUntil, this.handle, 0.0);
        return callOriginal(origSetDangerousUntil, this.handle, v);
      };
      log("no-demote hook installed (PBPlayerSync.set_Strikes, non-recursive)");
      // the real path: killing an innocent calls PBRules.AddStrike, and the third strike calls PBRules.Demote. Neither goes through
      // PBPlayerSync.set_Strikes, which is why the old hook never stopped a demotion.
      var rc = cls("PBRules");
      hookSafe(rc, "AddStrike", function (orig, m) { var d = retDefault(m); return function (a, b) { if (state.noDemote) return d; return callOriginal(orig, this.handle, a, b); }; });
      hookSafe(rc, "Demote", function (orig, m) { var d = retDefault(m); return function () { if (state.noDemote) return d; return callOriginal(orig, this.handle); }; });
      log("no-demote hooks installed (PBRules.AddStrike + PBRules.Demote)");
    } catch (e) { log("no-demote hook fail: " + e); }
  }
  var s = sync();
  if (!s) return;
  try { s.method("set_Strikes", 1).invoke(0); } catch (e) {}
}
function nameTags(on) { return "Name Tags: not available in this game version"; }
function healthBars(on) { return "Health Bars: not available in this game version"; }
function timeOffset(sec) {
  clockShift += Number(sec) || 0;
  if (!clockHook) {
    try {
      var m = cls("PBClock").method("Evaluate", 3);
      clockHook = Interceptor.attach(m.virtualAddress, {
        onEnter: function () {
          if (!clockShift) return;
          try {
            var ctx = this.context;
            var cur = ctx.d2;
            ctx.d2 = (typeof cur === "number" ? cur : Number(cur)) + clockShift;
          } catch (e) {}
        }
      });
    } catch (e) { return "Clock hook fail: " + e; }
  }
  return "Clock shift " + clockShift + "s";
}
function muteAll(on) {
  try {
    if (on === false) { cls("PlayerMultiplayer").method("UnmuteAllPlayers", 0).invoke(); return "Unmuted"; }
    cls("PlayerMultiplayer").method("MuteAllPlayers", 0).invoke(); return "Muted all";
  } catch (e) { return "Mute: " + e; }
}

// ---- extras from the SKID MENU shell (PlayerMultiplayer / NetworkPlayer / PlayerInfoSync, shared Armored Pig framework) ----
function core() { return Il2Cpp.domain.assembly("UnityEngine.CoreModule").image; }
function v3(a) { return ui.vec3(a[0], a[1], a[2]); }
// local PlayerMultiplayer: the one whose camera is Camera.main. pinned like player() so the GC can't free it under us
var _pm = { o: null, pin: null, at: 0 };
function localPM() {
  var now = Date.now();
  if (_pm.o && now - _pm.at < 2000) return _pm.o;
  if (!_pm.o && now - _pm.at < 1500) return null;
  _pm.at = now;
  try { if (_pm.pin) _pm.pin.free(); } catch (e) {}
  _pm.o = null; _pm.pin = null;
  var list = [], cam = null;
  try { list = Il2Cpp.gc.choose(cls("PlayerMultiplayer")) || []; } catch (e) {}
  try { cam = core().class("UnityEngine.Camera").method("get_main", 0).invoke(); } catch (e) {}
  for (var i = 0; i < list.length && !_pm.o; i++) {
    ["mainCam", "playerCam"].forEach(function (f) {
      try { var c = list[i].field(f).value; if (!_pm.o && exists(c) && exists(cam) && c.handle.equals(cam.handle)) _pm.o = list[i]; } catch (e) {}
    });
  }
  if (!_pm.o && list.length) _pm.o = list[0];
  if (_pm.o) try { _pm.pin = _pm.o.ref(true); } catch (e) {}
  return _pm.o;
}
function pmDrop() { try { if (_pm.pin) _pm.pin.free(); } catch (e) {} _pm.o = null; _pm.pin = null; _pm.at = 0; }
function myNP() { var pm = localPM(); if (!pm) return null; try { var np = pm.field("networkPlayer").value; return exists(np) ? np : null; } catch (e) { return null; } }

// other players' NetworkPlayers with their Normcore client id, refreshed at most every 300 ms
var _nps = { list: [], at: 0 };
function ownerOf(np) {
  try { var rv = np.method("get_realtimeView", 0).invoke(); if (exists(rv)) return Number(rv.method("get_ownerIDSelf", 0).invoke()); } catch (e) {}
  try {
    var RV = Il2Cpp.domain.assembly("Normal.Realtime").image.class("Normal.Realtime.RealtimeView");
    var v = np.method("GetComponent", 1).inflate(RV).invoke();
    if (exists(v)) return Number(v.method("get_ownerID", 0).invoke());
  } catch (e) {}
  return -1;
}
function others() {
  var now = Date.now();
  if (now - _nps.at < 300) return _nps.list;
  _nps.at = now; _nps.list = [];
  var arr = null, mine = myNP(), me = localId();
  try { arr = core().class("UnityEngine.Object").method("FindObjectsOfType", 1).overload("System.Type").invoke(cls("NetworkPlayer").type.object); } catch (e) { return _nps.list; }
  for (var i = 0; arr && i < arr.length; i++) {
    try {
      var np = arr.get(i);
      if (!exists(np) || (mine && np.handle.equals(mine.handle))) continue;
      var id = ownerOf(np);
      if (id < 0 || id === me) continue;
      _nps.list.push({ np: np, id: id });
    } catch (e) {}
  }
  return _nps.list;
}
function killId(id) {
  var info = cls("PlayerInfoSync").field("instance").value;
  if (!exists(info)) throw new Error("PlayerInfoSync not ready (join a room)");
  try { info.method("KillPlayer").invoke(id); }
  catch (e) { info.method("DamagePlayer").invoke(id, 99999, [0, 0, 0]); }
}
function killAllPlayers() {
  var list = others(), n = 0, seen = {};
  for (var i = 0; i < list.length; i++) {
    if (seen[list[i].id]) continue;
    seen[list[i].id] = 1;
    try { killId(list[i].id); n++; } catch (e) { log("kill " + list[i].id + ": " + e); }
  }
  return "Killed " + n + " player(s)";
}

// kill gun: hold right grip, aim with the right hand, right trigger fires (every 250 ms while held)
var KG_LEN = 100, KG_RADIUS = 1.6, kgShot = 0, kgKills = 0;
function killGunStep() {
  if (!(ui.input.grip(1) && ui.input.trigger(1) > 0.6) || Date.now() - kgShot < 250) return;
  var hand = ui.rig.right(); if (!hand) return;
  kgShot = Date.now();
  var o = ui.read3(hand.method("get_position").invoke()), d = ui.read3(hand.method("get_forward").invoke());
  var list = others(), best = null, bestT = Infinity;
  for (var i = 0; i < list.length; i++) {
    try {
      var p3 = posOf(transformOf(list[i].np)), vx = p3[0] - o[0], vy = p3[1] - o[1], vz = p3[2] - o[2];
      var t = vx * d[0] + vy * d[1] + vz * d[2];
      if (t <= 0 || t >= KG_LEN || t >= bestT) continue;
      if (Math.hypot(vx - d[0] * t, vy - d[1] * t, vz - d[2] * t) < KG_RADIUS) { bestT = t; best = list[i]; }
    } catch (e) {}
  }
  if (best) { killId(best.id); kgKills++; notify("Kill gun: player " + best.id + " (" + kgKills + " total)"); }
}

// rainbow skin: the local NetworkPlayer model's skin color, networked every 450 ms (FireSkinDidChange)
var rb = { model: null, at: 0, net: 0 };
function hue(h) {
  var x = (h % 1) * 6, i = Math.floor(x), f = x - i, q = 1 - f;
  return [[1, f, 0], [q, 1, 0], [0, 1, f], [0, q, 1], [f, 0, 1], [1, 0, q]][i % 6];
}
function rainbowStep() {
  var now = Date.now();
  if (now - rb.at < 50) return;
  rb.at = now;
  if (!exists(rb.model)) {
    rb.model = null;
    var np = myNP(); if (!np) return;
    try { rb.model = np.field("<model>k__BackingField").value; } catch (e) {}
    if (!exists(rb.model)) try { rb.model = np.method("get_model", 0).invoke(); } catch (e) {}
    if (!exists(rb.model)) { rb.model = null; return; }
  }
  var c = hue(now / 2500), skin = rb.model.method("get_skin", 0).invoke();
  skin.field("r").value = c[0]; skin.field("g").value = c[1]; skin.field("b").value = c[2]; skin.field("a").value = 1.0;
  rb.model.method("set_skin", 1).invoke(skin);
  if (now >= rb.net) { rb.net = now + 450; try { rb.model.method("FireSkinDidChange", 0).invoke(); } catch (e) {} }
}

// fly: hold right B, flies where the right hand points
var _loco = { o: null, rb: null, at: 0 };
function loco() {
  var now = Date.now();
  if (_loco.o && now - _loco.at < 2000) return _loco;
  _loco.at = now; _loco.o = _loco.rb = null;
  var list = [];
  try { list = Il2Cpp.gc.choose(cls("VRRigidBodyLocomotion")) || []; } catch (e) {}
  var pm = localPM(), want = null;
  try { want = pm ? pm.method("get_gameObject", 0).invoke() : null; } catch (e) {}
  for (var i = 0; i < list.length; i++) {
    try { if (!want || list[i].method("get_gameObject", 0).invoke().handle.equals(want.handle)) { _loco.o = list[i]; break; } } catch (e) {}
  }
  if (!_loco.o && list.length) _loco.o = list[0];
  if (_loco.o) {
    var fs = _loco.o.class.fields;
    for (var j = 0; j < fs.length && !_loco.rb; j++) { try { if (!fs[j].isStatic && fs[j].type.name === "UnityEngine.Rigidbody") _loco.rb = _loco.o.field(fs[j].name).value; } catch (e) {} }
  }
  return _loco;
}
function flyStep() {
  if (!ui.input.secondary(1)) return;
  var r = loco().rb, hand = ui.rig.right() || ui.rig.head();
  if (!exists(r) || !hand) return;
  var f = ui.read3(hand.method("get_forward").invoke()), s = p.flySpeed;
  var vel = v3([f[0] * s, f[1] * s, f[2] * s]);
  try { r.method("set_linearVelocity").invoke(vel); } catch (e) { r.method("set_velocity").invoke(vel); }
}

// noclip: every collider under the local locomotion object off, original enabled states put back
var clipSaved = null;
function setNoclip(on) {
  if (on && !clipSaved) {
    var l = loco().o; if (!l) throw new Error("no local player yet");
    var Col = Il2Cpp.domain.assembly("UnityEngine.PhysicsModule").image.class("UnityEngine.Collider");
    var cols = l.method("get_gameObject", 0).invoke().method("GetComponentsInChildren", 1).inflate(Col).invoke(true);
    clipSaved = [];
    for (var i = 0; i < cols.length; i++) {
      try { var c = cols.get(i); clipSaved.push({ c: c, pin: c.ref(true), on: !!c.method("get_enabled", 0).invoke() }); c.method("set_enabled", 1).invoke(false); } catch (e) {}
    }
  } else if (!on && clipSaved) {
    clipSaved.forEach(function (s) { try { s.c.method("set_enabled", 1).invoke(s.on); } catch (e) {} try { s.pin.free(); } catch (e) {} });
    clipSaved = null;
  }
}

// zombies: PlayerMultiplayer.Spawn(prefab). Unlimited = NPCSpawnLimit.Despawn skipped + its _spawned list emptied
var unlimHook = null;
function setUnlimZombies(on) {
  if (on && !unlimHook) {
    var m = cls("NPCSpawnLimit").method("Despawn"), d = retDefault(m);
    m.implementation = function () { return d; };
    unlimHook = m;
  } else if (!on && unlimHook) { try { unlimHook.revert(); } catch (e) {} unlimHook = null; }
}
function clearSpawnLimit() {
  try {
    var objs = core().class("UnityEngine.Object").method("FindObjectsOfType", 1).overload("System.Type").invoke(cls("NPCSpawnLimit").type.object);
    for (var i = 0; objs && i < objs.length; i++) { try { objs.get(i).field("_spawned").value.method("Clear").invoke(); } catch (e) {} }
  } catch (e) {}
  try { cls("NPCSpawnLimit").field("_spawned").value.method("Clear").invoke(); } catch (e) {}
}
function zombieArmy(name, n) {
  var pm = localPM(); if (!pm) throw new Error("no local PlayerMultiplayer (join a match)");
  var ok = 0;
  for (var i = 0; i < n; i++) {
    if (p.unlimZombies) clearSpawnLimit();
    try { pm.method("Spawn", 1).invoke(Il2Cpp.string(name)); ok++; } catch (e) { if (!ok) throw e; }
  }
  return "Spawned " + ok + " " + name;
}

// ---- props UI ----
var p = props([
  { type: "label", label: "Prison Break VR", section: true, open: true },
  { type: "label", label: "Unlocks" },
  { type: "button", label: "Unlock Everything", onClick: function () { act("Unlock", unlockAll); } },
  { type: "button", label: "Grant All Perks", onClick: function () { act("Perks", allPerks); } },
  { type: "int", key: "coins", label: "Coins", min: 0, max: 9999999, default: 999999 },
  { type: "button", label: "Set Coins", onClick: function () { act("Coins", function () { return setCoins(p.coins); }); } },
  { type: "button", label: "Add Coins", onClick: function () { act("AddCoins", function () { return addCoins(p.coins || 10000); }); } },

  { type: "label", label: "Movement", section: true },
  { type: "float", key: "speed", label: "Speed Mult", min: 1, max: 15, default: 3, decimals: 1 },
  { type: "button", label: "Apply Speed", onClick: function () { state.speedMult = p.speed; applySpeed(); notify("Speed " + p.speed + "x"); } },
  { type: "bool", key: "sprintAlways", label: "Always Sprint", default: false },
  { type: "float", key: "jump", label: "Jump Mult", min: 1, max: 10, default: 3, decimals: 1 },
  { type: "button", label: "Apply Jump", onClick: function () { state.jumpMult = p.jump; applyJump(); notify("Jump " + p.jump + "x"); } },
  { type: "float", key: "launchForce", label: "Launch Force", min: 1, max: 40, default: 12, decimals: 0 },
  { type: "button", label: "Launch", onClick: function () { act("Launch", function () { var pl = player(); pl.field("movementController").value.method("Launch", 1).invoke(p.launchForce); return "Launched"; }); } },
  { type: "float", key: "tpUp", label: "Teleport Up (m)", min: 1, max: 50, default: 5, decimals: 0 },
  { type: "button", label: "Teleport Up", onClick: function () { act("TP", function () { return teleportUp(p.tpUp); }); } },
  { type: "int", key: "spawnIdx", label: "Spawn Index", min: 0, max: 20, default: 0 },
  { type: "button", label: "Teleport To Spawn", onClick: function () { act("Spawn", function () { return teleportSpawn(p.spawnIdx); }); } },
  { type: "button", label: "Teleport To Nearest Player", onClick: function () { act("TPPlayer", function () { return teleportPlayer(null); }); } },

  { type: "label", label: "Player / Combat", section: true },
  { type: "bool", key: "god", label: "God Mode", default: false, desc: "blocks DoDamage" },
  { type: "bool", key: "infHp", label: "Infinite Health", default: false },
  { type: "button", label: "Heal", onClick: function () { act("Heal", heal); } },
  { type: "button", label: "Kill All NPCs", onClick: function () { act("KillNPCs", killAllNpcs); } },
  { type: "button", label: "Despawn All NPCs", onClick: function () { act("ClearNPCs", clearNpcs); } },
  { type: "button", label: "Suicide", onClick: function () { act("Suicide", function () { player().method("Suicide", 0).invoke(); return "Dead"; }); } },
  { type: "button", label: "Respawn", onClick: function () { act("Respawn", function () { player().method("Respawn", 1).invoke(true); return "Respawned"; }); } },
  { type: "button", label: "Mute All", onClick: function () { act("Mute", function () { return muteAll(true); }); } },
  { type: "button", label: "Unmute All", onClick: function () { act("Unmute", function () { return muteAll(false); }); } },

  { type: "bool", key: "killGun", label: "Kill Gun [G + T]", default: false, desc: "hold right grip, aim with your right hand, pull right trigger" },
  { type: "button", label: "Kill All Players", onClick: function () { act("KillAll", killAllPlayers); } },
  { type: "bool", key: "rainbow", label: "Rainbow Skin", default: false, desc: "everyone sees your skin cycle colors" },
  { type: "bool", key: "fly", label: "Fly [B]", default: false, desc: "hold right B, you fly where your right hand points" },
  { type: "float", key: "flySpeed", label: "Fly Speed", min: 1, max: 40, default: 15, decimals: 0 },
  { type: "bool", key: "noclip", label: "Noclip", default: false, desc: "your colliders off, back on when you turn it off" },

  { type: "label", label: "Zombies", section: true },
  { type: "bool", key: "unlimZombies", label: "Unlimited Zombies", default: false, desc: "skips NPCSpawnLimit.Despawn, so spawns past the limit stay" },
  { type: "button", label: "Zombie Army x20", onClick: function () { act("Army", function () { return zombieArmy("Zombie", 20); }); } },
  { type: "button", label: "Nice Zombie Army x20", onClick: function () { act("Army", function () { return zombieArmy("ZombieFriend", 20); }); } },
  { type: "button", label: "Gun Zombie Army x20", onClick: function () { act("Army", function () { return zombieArmy("ZombieRifle", 20); }); } },

  { type: "label", label: "Roles / Legal", section: true },
  { type: "select", key: "role", label: "Role", options: ["None","Prisoner","Cop","Criminal"], default: "Cop" },
  { type: "button", label: "Set Role", onClick: function () { act("Role", function () { return setRole(p.role); }); } },
  { type: "button", label: "Cop Loadout", onClick: function () { act("CopKit", copKit); } },
  { type: "button", label: "Clear Wanted / Cuffs", onClick: function () { act("ClearWanted", clearWanted); } },
  { type: "bool", key: "noArrest", label: "No Arrest (auto clear)", default: false, desc: "clears wanted/cuffs every half second" },
  { type: "bool", key: "cantArrest", label: "Can't Get Arrested At All", default: false, desc: "hard lock: custody/cuff/wanted timers forced off + hooks" },
  { type: "bool", key: "noDemote", label: "No Demote From Shooting Innocents", default: false, desc: "strikes stay 0 / dangerous cleared — no demotion" },
  { type: "button", label: "Clear Strikes", onClick: function () { act("Strikes", function () { var s = sync(); s.method("set_Strikes", 1).invoke(0); return "Strikes 0"; }); } },
  { type: "select", key: "job", label: "Job", options: ["None","Plates","Kitchen","Maintenance","Cleaning"], default: "Kitchen" },
  { type: "button", label: "Set Job", onClick: function () {
    act("Job", function () {
      var map = { None:-1, Plates:0, Kitchen:1, Maintenance:2, Cleaning:3 };
      var s = sync(); s.method("set_Job", 1).invoke(map[p.job] !== undefined ? map[p.job] : -1);
      return "Job " + p.job;
    });
  }},
  { type: "int", key: "cell", label: "Cell", min: 0, max: 50, default: 0 },
  { type: "button", label: "Set Cell", onClick: function () { act("Cell", function () { sync().method("set_Cell", 1).invoke(p.cell|0); return "Cell " + p.cell; }); } },
  { type: "button", label: "Send To Cell", onClick: function () { act("ToCell", function () { player().method("SendToCell", 0).invoke(); return "Sent to cell"; }); } },
  { type: "button", label: "Strip All Items", onClick: function () { act("Strip", function () { player().method("StripAll", 0).invoke(); return "Stripped"; }); } },

  { type: "label", label: "World", section: true },
  { type: "button", label: "Open All Keycard Doors", onClick: function () { act("Doors", openAllDoors); } },
  { type: "float", key: "doorRange", label: "Nearby Door Range", min: 1, max: 30, default: 8, decimals: 0 },
  { type: "button", label: "Open Nearby Doors", onClick: function () { act("NearDoors", function () { return openNearbyDoors(p.doorRange); }); } },
  { type: "button", label: "Open All Cell Doors", onClick: function () { act("CellsOpen", openAllCells); } },
  { type: "button", label: "Close All Cell Doors", onClick: function () { act("CellsClose", closeAllCells); } },
  { type: "button", label: "Open Main Gate", onClick: function () { act("Gate", function () { return mainGateOpen(300); }); } },
  { type: "button", label: "Close Main Gate", onClick: function () { act("GateClose", mainGateClose); } },
  { type: "bool", key: "autoDoors", label: "Auto-Open Doors", default: false },

  { type: "label", label: "Items", section: true },
  { type: "button", label: "Spawn Keycard", onClick: function () { act("Keycard", spawnKeycard); } },
  { type: "bool", key: "autoKeycard", label: "Auto Keycard", default: false },
  { type: "text", key: "itemName", label: "Item Name/Id", default: "Keycard" },
  { type: "button", label: "Spawn Item At Feet", onClick: function () { act("SpawnItem", function () { return spawnItemAt(p.itemName); }); } },
  { type: "button", label: "Give Item In Hand", onClick: function () { act("GiveItem", function () { return giveItem(p.itemName); }); } },
  { type: "button", label: "Clear Hands", onClick: function () { act("ClearHands", clearHands); } },
  { type: "bool", key: "infAmmo", label: "Infinite Ammo", default: false, desc: "get_MaxAmmo forced huge, reload blocked" },
  { type: "bool", key: "quickFire", label: "Quickfire (No Cooldown)", default: false, desc: "pistol / shotgun / sniper / AR / taser: no wait between shots. original values come back when off" },
  { type: "bool", key: "noRecoil", label: "No Recoil", default: false, desc: "Kick / RecoilProfile / Spread neutered on every weapon" },
  { type: "button", label: "Refill Cop Kit", onClick: function () { act("Refill", function () { cls("PBItemSpawner").method("RefillCopKit", 0).invoke(); return "Refilled"; }); } },

  { type: "label", label: "Visuals / Time", section: true },
  { type: "float", key: "timeShift", label: "Clock Shift (s)", min: -86400, max: 86400, default: 3600, decimals: 0 },
  { type: "button", label: "Apply Clock Shift", onClick: function () { act("Clock", function () { return timeOffset(p.timeShift); }); } },
  { type: "button", label: "Print Status", onClick: function () {
    act("Status", function () {
      var pl = player();
      var s = sync();
      var bits = [];
      try { bits.push("HP " + pl.field("health").value); } catch (e) {}
      try { bits.push("role " + num(s.method("get_Role", 0).invoke())); } catch (e) {}
      try { bits.push("$" + s.method("get_Money", 0).invoke()); } catch (e) {}
      return bits.join(" | ") || "No data";
    });
  }}
]);

var lastQF = false;
onFrame(function () {
  var step = "start";
  try {
    var now = Date.now();
    state.god = !!p.god;
    state.infiniteHealth = !!p.infHp;
    state.noArrest = !!p.noArrest;
    state.cantArrest = !!p.cantArrest;
    state.noDemote = !!p.noDemote;
    state.autoDoors = !!p.autoDoors;
    state.autoKeycard = !!p.autoKeycard;
    state.infiniteAmmo = !!p.infAmmo;
    state.quickFire = !!p.quickFire;
    state.noRecoil = !!p.noRecoil;
    if (p.sprintAlways !== state.sprintAlways) {
      state.sprintAlways = !!p.sprintAlways;
      step = "sprint"; applySpeed();
    }

    // everything below is throttled: none of it needs to run every frame, and each tick used to cost a heap scan
    if (state.god || state.infiniteHealth) { step = "god"; installGod(); }
    if (now - timers.speed > 120) {
      timers.speed = now;
      if (state.speedMult !== 1 || state.sprintAlways) { step = "speed"; applySpeed(); }
      if (state.jumpMult !== 1) { step = "jump"; applyJump(); }
    }
    if ((state.god || state.infiniteHealth) && now - timers.hp > 500) { timers.hp = now; step = "health"; keepHealth(); }

    if (state.quickFire || state.infiniteAmmo || state.noRecoil) { step = "weapon hooks"; installWeaponHooks(); }
    if (state.quickFire && now - timers.ammo > 100) { timers.ammo = now; step = "quickfire"; applyQuickFire(); }
    if (lastQF && !state.quickFire) { step = "quickfire undo"; qfUndo(); }
    lastQF = state.quickFire;

    if (state.cantArrest) {
      step = "cantArrest"; installCantArrestHooks();
      if (now - timers.noArrest > 400) { timers.noArrest = now; enforceNoArrest(); }
    } else if (state.noArrest) {
      if (now - timers.noArrest > 800) { timers.noArrest = now; step = "noArrest"; clearWanted(); }
    }
    if (state.noDemote && now - timers.demote > 500) { timers.demote = now; step = "noDemote"; enforceNoDemote(); }
    if (state.autoDoors && now - timers.doors > 450) { timers.doors = now; step = "autoDoors"; openNearbyDoors(6); }
    if (state.autoKeycard && now - timers.keycard > 5000) { timers.keycard = now; step = "autoKeycard"; spawnKeycard(); }

    if (p.killGun) { step = "killGun"; killGunStep(); }
    if (p.rainbow) { step = "rainbow"; rainbowStep(); }
    if (p.fly) { step = "fly"; flyStep(); }
    if (!!p.noclip !== !!clipSaved) { step = "noclip"; try { setNoclip(!!p.noclip); } catch (e) { p.noclip = false; throw e; } }
    if (!!p.unlimZombies !== !!unlimHook) { step = "unlimZombies"; setUnlimZombies(!!p.unlimZombies); }
  } catch (e) {
    // was swallowed silently before, which hid every failure
    var k = "frame:" + step; errSeen[k] = (errSeen[k] || 0) + 1;
    if (errSeen[k] <= 3) log("onFrame (" + step + ") failed: " + (e && e.message || e));
  }
});
var errSeen = {};

onDisable(function () {
  state.god = state.infiniteHealth = state.noArrest = state.cantArrest = state.noDemote = state.quickFire = state.noRecoil = state.infiniteAmmo = state.autoDoors = state.autoKeycard = false;
  state.speedMult = 1; state.jumpMult = 1; state.sprintAlways = false;
  try { applySpeed(); } catch (e) {}
  try { applyJump(); } catch (e) {}
  try { qfUndo(); } catch (e) {}
  try { setNoclip(false); } catch (e) {}
  try { setUnlimZombies(false); } catch (e) {}
  try { plDrop(); } catch (e) {}
  try { pmDrop(); } catch (e) {}
  rb.model = null; _loco.o = _loco.rb = null; _nps.list = [];
});

log("prison break plugin loaded");

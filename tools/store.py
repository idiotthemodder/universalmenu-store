#!/usr/bin/env python3
"""UniversalMenu plugin store tool.

  python tools/store.py sync                 copy the official plugins listed in official.json from ~/Mods/imgui_plugins, rebuild index
  python tools/store.py build                rebuild index.json from official/ + community/
  python tools/store.py tested ID... [-s SERIAL] [--game PKG]   note that a plugin works on the game version the headset has now, rebuild index
  python tools/store.py scan FILE...         run the safety scan on files
  python tools/store.py pending [--json]     list uploads waiting for approval (needs the admin key), --json with why each one waits
  python tools/store.py show SUB_ID          download an upload to review/ and scan it
  python tools/store.py approve SUB_ID [--as PLUGIN_ID] [--yes]   publish it in community/ (untrusted), rebuild, commit + push
  python tools/store.py reject SUB_ID        delete an upload
  python tools/store.py auto                 publish finished sound packs and low danger plugins without asking (the store-auto
                                             timer runs this). hold_reason() says which plugins wait for approve / reject
  python tools/store.py publish [-m MSG]     git commit + push everything

pending / show / approve / reject work the same for sound packs (vrfrida app -> Soundboard -> Sound packs). Approving one
needs ffmpeg: sounds are published as mp3 in sounds/<id>/, listed in sounds.json.

Uploads go to the chat_server Worker (POST /v1/store/submit). Admin key: $UM_ADMIN_KEY or ~/.config/universalmenu/admin_key
(the same ADMIN_KEY secret the worker has). Worker URL: $UM_STORE_URL or the default below.
"""
import argparse, base64, fcntl, hashlib, json, os, re, shutil, subprocess, sys, time, urllib.request

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PLUGINS_SRC = os.path.expanduser(os.environ.get("UM_PLUGINS", "~/Mods/imgui_plugins"))
STORE_URL = os.environ.get("UM_STORE_URL", "https://menu-chat.lcskidgtag.workers.dev").rstrip("/")
GAME_LINE = re.compile(r"^[ \t/*#@]*games?\s*[:=]\s*(.+)$", re.I | re.M)
ID_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,39}$")
FILE_RE = re.compile(r"^[A-Za-z0-9_.-]{1,80}\.(js|txt|png)$")
HOLD_RE = re.compile(r"\bn[\W_]*word|nigg|fagg|\bkkk\b|hitler|porn", re.I)   # auto leaves an upload with this in its text for approve / reject
API_RE = re.compile(r"\b(?:Il2Cpp|Interceptor|Module|Process)\s*\.|\b(?:tab|onFrame|props)\s*\(")   # a plugin with none of these can't do anything in a game
SEV_ORDER = {"high": 0, "medium": 1, "low": 2}


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for b in iter(lambda: f.read(1 << 16), b""):
            h.update(b)
    return h.hexdigest()


def games_of(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        head = "".join(f.readline() for _ in range(40))
    m = GAME_LINE.search(head)
    if not m:
        return []
    return [g for g in re.split(r"[,\s;]+", re.sub(r"\*/\s*$", "", m.group(1))) if g]


def first_comment(path):
    with open(path, encoding="utf-8", errors="replace") as f:
        for _ in range(14):
            s = f.readline().strip()
            if not s.startswith(("//", "*", "/*")):
                continue
            s = re.sub(r"^(/\*+|\*+|//+)\s*", "", s).strip()
            s = re.sub(r"[║╔╗╚╝═]", "", s).strip()
            if not s or re.match(r"(?i)^(games?|soundboard)\s*[:=]", s) or s in ('"use strict";',):
                continue
            return s[:200]
    return ""


# ---------------------------------------------------------------- scan
def load_rules():
    with open(os.path.join(HERE, "scan_rules.json"), encoding="utf-8") as f:
        rules = json.load(f)["rules"]
    for r in rules:
        r["rx"] = re.compile(r["re"])
    return rules


def scan_text(text, rules):
    """[{id, sev, label, why, hits:[(line_no, snippet)]}] most severe first"""
    out = []
    lines = text.split("\n")
    m = GAME_LINE.search("\n".join(lines[:40]))
    own = [g for g in re.split(r"[,\s;]+", re.sub(r"\*/\s*$", "", m.group(1))) if g and g != "*"] if m else []
    own.append("APP_ID")
    for r in rules:
        hits = []
        for i, line in enumerate(lines):
            if len(line) > 4000:
                line = line[:4000]
            m = r["rx"].search(line)
            if m and r.get("own_game_ok") and any(g in line for g in own):
                continue
            if m:
                a = max(0, m.start() - 40)
                hits.append((i + 1, line[a:m.end() + 40].strip()))
                if len(hits) >= 50:
                    break
        if hits:
            out.append({"id": r["id"], "sev": r["sev"], "label": r["label"], "why": r["why"], "hits": hits})
    longest = max((len(l) for l in lines), default=0)
    if longest > 4000:                       # the rules above only see the first 4000 characters of a line
        out.append({"id": "long-line", "sev": "medium", "label": "Has a %d-character line (minified / packed code)" % longest,
                    "why": "Minified code is very hard to review. Ask for the readable source.", "hits": []})
    out.sort(key=lambda x: SEV_ORDER[x["sev"]])
    return out


def scan_summary(findings):
    s = {"high": 0, "medium": 0, "low": 0}
    for f in findings:
        s[f["sev"]] += 1
    return s


def print_report(name, findings):
    s = scan_summary(findings)
    print("\n== %s: %d high, %d medium, %d low" % (name, s["high"], s["medium"], s["low"]))
    for f in findings:
        print("  [%s] %s  (%d hits)\n         %s" % (f["sev"].upper(), f["label"], len(f["hits"]), f["why"]))
        for ln, snip in f["hits"][:5]:
            print("         line %d: %s" % (ln, snip[:150]))


# ---------------------------------------------------------------- index
def entry_for(kind, pid, folder, meta, rules, old):
    files = []
    games, scan = [], {"high": 0, "medium": 0, "low": 0}
    for n in meta["files"]:
        p = os.path.join(folder, n)
        files.append({"name": n, "path": "%s/%s/%s" % (kind, pid, n), "sha256": sha256(p), "size": os.path.getsize(p)})
        if n.endswith(".js"):
            for g in games_of(p):
                if g not in games:
                    games.append(g)
            with open(p, encoding="utf-8", errors="replace") as f:
                for k, v in scan_summary(scan_text(f.read(), rules)).items():
                    scan[k] += v
    version = hashlib.sha256("|".join(f["sha256"] for f in files).encode()).hexdigest()[:12]
    prev = old.get(pid, {})
    first_js = next((os.path.join(folder, n) for n in meta["files"] if n.endswith(".js")), None)
    return {
        "id": pid, "name": meta["name"], "trusted": kind == "official",
        "author": meta.get("author", ""), "desc": meta.get("desc") or (first_comment(first_js) if first_js else ""),
        "game": games, "version": version,
        "updated": prev["updated"] if prev.get("version") == version else time.strftime("%Y-%m-%d", time.gmtime()),
        "files": files, "scan": scan,
    }


def load_tested():
    """{plugin id: {game: [versionCode, version name]}}"""
    try:
        with open(os.path.join(HERE, "tested.json"), encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        return {}


def version_of(dump):
    """[versionCode, version name] from `dumpsys package <game>`, None if it isn't installed"""
    code, name = re.search(r"\bversionCode=(\d+)", dump), re.search(r"\bversionName=(\S+)", dump)
    return [int(code.group(1)), name.group(1) if name else code.group(1)] if code else None


def tested(ids, serial, game):
    with open(os.path.join(HERE, "index.json"), encoding="utf-8") as f:
        idx = {p["id"]: p for p in json.load(f)["plugins"]}
    t = load_tested()
    for pid in ids:
        if pid not in idx:
            sys.exit("no plugin %r in index.json" % pid)
        games = [g for g in idx[pid]["game"] if g != "*"]
        if game and game not in games:
            sys.exit("%s isn't for %s" % (pid, game))
        if not game and len(games) != 1:
            sys.exit("%s is for %d games, say which one you tested with --game" % (pid, len(games)))
        pkg = game or games[0]
        adb = ["adb"] + (["-s", serial] if serial else []) + ["shell", "dumpsys", "package", pkg]
        try:
            v = version_of(subprocess.run(adb, capture_output=True, text=True, check=True, timeout=30).stdout)
        except subprocess.CalledProcessError as e:
            sys.exit("adb: " + e.stderr.strip())
        except subprocess.TimeoutExpired:
            sys.exit("the headset didn't answer in 30 s")
        if not v:
            sys.exit("%s isn't installed on the headset" % pkg)
        t.setdefault(pid, {})[pkg] = v
        print("%s: tested on %s %s (%d)" % (pid, pkg, v[1], v[0]))
    with open(os.path.join(HERE, "tested.json"), "w", encoding="utf-8") as f:
        json.dump(t, f, indent=1, sort_keys=True)
        f.write("\n")
    build()


def build():
    rules = load_rules()
    old = {}
    try:
        with open(os.path.join(HERE, "index.json"), encoding="utf-8") as f:
            old = {p["id"]: p for p in json.load(f)["plugins"]}
    except Exception:
        pass
    plugins = []
    off = json.load(open(os.path.join(HERE, "official.json"), encoding="utf-8"))
    for p in off["plugins"]:
        folder = os.path.join(HERE, "official", p["id"])
        if os.path.isdir(folder):
            plugins.append(entry_for("official", p["id"], folder, dict(p, author=p.get("author", off.get("author", ""))), rules, old))
    cdir = os.path.join(HERE, "community")
    for pid in sorted(os.listdir(cdir)) if os.path.isdir(cdir) else []:
        mp = os.path.join(cdir, pid, "meta.json")
        if os.path.isfile(mp):
            plugins.append(entry_for("community", pid, os.path.join(cdir, pid), json.load(open(mp, encoding="utf-8")), rules, old))
    seen = load_tested()
    for p in plugins:
        if p["id"] in seen:
            p["tested"] = seen[p["id"]]
    idx = {"v": 1, "generated": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), "plugins": plugins}
    with open(os.path.join(HERE, "index.json"), "w", encoding="utf-8") as f:
        json.dump(idx, f, indent=1, ensure_ascii=False)
        f.write("\n")
    build_sounds()
    print("index.json: %d plugins (%d official, %d community)" % (
        len(plugins), sum(p["trusted"] for p in plugins), sum(not p["trusted"] for p in plugins)))


def build_sounds():
    packs = []
    sdir = os.path.join(HERE, "sounds")
    for pid in sorted(os.listdir(sdir)) if os.path.isdir(sdir) else []:
        with open(os.path.join(sdir, pid, "meta.json"), encoding="utf-8") as f:
            meta = json.load(f)
        sounds = []
        for i, name in enumerate(meta["sounds"], 1):
            p = os.path.join(sdir, pid, "%d.mp3" % i)
            sounds.append({"name": name, "path": "sounds/%s/%d.mp3" % (pid, i), "sha256": sha256(p), "size": os.path.getsize(p)})
        packs.append({"id": pid, "name": meta["name"], "author": meta["author"], "desc": meta["desc"], "sounds": sounds})
    with open(os.path.join(HERE, "sounds.json"), "w", encoding="utf-8") as f:
        json.dump({"v": 1, "packs": packs}, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print("sounds.json: %d sound packs" % len(packs))


def sync():
    off = json.load(open(os.path.join(HERE, "official.json"), encoding="utf-8"))
    want = set()
    for p in off["plugins"]:
        assert ID_RE.match(p["id"]), p["id"]
        want.add(p["id"])
        folder = os.path.join(HERE, "official", p["id"])
        os.makedirs(folder, exist_ok=True)
        for n in os.listdir(folder):
            if n not in p["files"]:
                os.remove(os.path.join(folder, n))
        for n in p["files"]:
            assert FILE_RE.match(n), n
            shutil.copy2(os.path.join(PLUGINS_SRC, n), os.path.join(folder, n))
    for d in os.listdir(os.path.join(HERE, "official")):
        if d not in want:
            shutil.rmtree(os.path.join(HERE, "official", d))
            print("removed official/%s" % d)
    build()


# ---------------------------------------------------------------- worker admin
def admin_key():
    k = os.environ.get("UM_ADMIN_KEY", "")
    p = os.path.expanduser("~/.config/universalmenu/admin_key")
    if not k and os.path.isfile(p):
        k = open(p).read().strip()
    if not k:
        sys.exit("no admin key: set UM_ADMIN_KEY or put it in ~/.config/universalmenu/admin_key (the worker's ADMIN_KEY secret)")
    return k


def call(path, body):
    req = urllib.request.Request(STORE_URL + path, data=json.dumps(body).encode(), method="POST",
                                 headers={"content-type": "application/json", "user-agent": "um-store-tool"})
    for wait in (5, 5, 10, 0):               # the Worker takes one admin call per 5 s
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                return json.loads(r.read())
        except urllib.error.HTTPError as e:
            try:
                r = json.loads(e.read())
            except Exception:
                r = {"ok": False, "err": "HTTP %d" % e.code}
            if e.code != 429 or not wait:
                return r
            time.sleep(wait)


def pending(as_json=False):
    r = call("/v1/store/pending", {"k": admin_key()})
    if not r.get("ok"):
        sys.exit("worker: %s" % r.get("err"))
    packs = pending_packs()
    if as_json:
        rules, out = load_rules(), []
        for s in r["subs"]:
            s["code"] = code_of(s["id"])
            out.append(dict(s, kind="plugin", why=hold_reason(s, rules), findings=scan_text(s.pop("code"), rules)))
        out += [dict(p, kind="sounds", why=pack_hold(p), findings=[]) for p in packs if len(p["sounds"]) >= p["n"]]
        return print(json.dumps(out))
    if not r["subs"] and not packs:
        print("no uploads waiting")
    for s in r["subs"]:
        print("%s  %s  %-28s %-34s by %-16s %6d bytes%s" % (
            s["id"], time.strftime("%m-%d %H:%M", time.localtime(s["t"] / 1000)), s["name"][:28], s["game"][:34],
            s["author"][:16], s["size"], ("  (update for " + s["updates"] + ")") if s.get("updates") else ""))
        if s.get("desc"):
            print("      " + s["desc"][:200])
    for p in packs:
        print("%s  %s  SOUND PACK %-17s by %-16s %d of %d sounds uploaded: %s" % (
            p["id"], time.strftime("%m-%d %H:%M", time.localtime(p["t"] / 1000)), p["name"], p["author"], len(p["sounds"]), p["n"], ", ".join(p["sounds"])))
        if p["desc"]:
            print("      " + p["desc"])


def pending_packs():
    r = call("/v1/sounds/pending", {"k": admin_key()})
    if not r.get("ok"):
        print("sound packs: %s" % r.get("err"))
        return []
    return r["packs"]


def fetch_pack(sid, p=None):
    """a waiting sound pack with its wavs saved to review/<sid>/ as 1.wav, 2.wav..., None if sid isn't one"""
    p = p or next((p for p in pending_packs() if p["id"] == sid), None)
    if not p:
        return None
    p["dir"] = os.path.join(HERE, "review", sid)
    os.makedirs(p["dir"], exist_ok=True)
    for i, name in enumerate(p["sounds"], 1):
        r = call("/v1/sounds/get", {"k": admin_key(), "id": sid, "name": name})
        if not r.get("ok"):
            sys.exit("worker: %s" % r.get("err"))
        with open(os.path.join(p["dir"], "%d.wav" % i), "wb") as f:
            f.write(base64.b64decode(r["data"]))
    print("name: %s\nauthor: %s\ndesc: %s\nsaved: %s" % (p["name"], p["author"], p["desc"], p["dir"]))
    for i, name in enumerate(p["sounds"], 1):
        print("  %d.wav  %4.1f s  %s" % (i, (os.path.getsize(os.path.join(p["dir"], "%d.wav" % i)) - 44) / 48000, name))
    if len(p["sounds"]) < p["n"]:
        print("NOT FINISHED: %d of %d sounds arrived" % (len(p["sounds"]), p["n"]))
    return p


def approve_pack(p, as_id, yes=False):
    pid = as_id or free_id(p["name"], os.listdir(os.path.join(HERE, "sounds")), "pack")
    if not ID_RE.match(pid):
        sys.exit("bad pack id %r (use --as some-id)" % pid)
    if not p["sounds"]:
        sys.exit("it has no sounds")
    if not yes and input("\nlisten to them first. publish as sounds/%s for everyone? type yes: " % pid).strip() != "yes":
        sys.exit("not published")
    publish_pack(p, pid)


def publish_pack(p, pid):
    folder, made = os.path.join(HERE, "sounds", pid), os.path.join(p["dir"], "made")
    shutil.rmtree(made, ignore_errors=True)
    os.makedirs(made)                        # moved into sounds/ when it's complete: build_sounds stops at a half-made pack
    for i in range(1, len(p["sounds"]) + 1):
        subprocess.run(["ffmpeg", "-v", "error", "-i", os.path.join(p["dir"], "%d.wav" % i), "-map_metadata", "-1", "-b:a", "80k",
                        os.path.join(made, "%d.mp3" % i)], check=True)
    with open(os.path.join(made, "meta.json"), "w", encoding="utf-8") as f:
        json.dump({"name": p["name"], "author": p["author"], "desc": p["desc"], "sounds": p["sounds"], "submission": p["id"],
                   "approved": time.strftime("%Y-%m-%d", time.gmtime())}, f, indent=1, ensure_ascii=False)
    if os.path.isdir(folder):
        shutil.rmtree(folder)
    shutil.move(made, folder)
    build_sounds()
    publish("sounds: add %s (%s)" % (pid, p["id"]), ["sounds", "sounds.json"])
    drop("sounds", p["id"])


def drop(kind, sid):
    r = call("/v1/%s/drop" % kind, {"k": admin_key(), "id": sid})
    print("removed from the queue" if r.get("ok") else "couldn't remove from queue: %s" % r.get("err"))


def submissions(kind):
    """upload ids that are already published in sounds/ or community/"""
    d = os.path.join(HERE, kind)
    os.makedirs(d, exist_ok=True)
    return {json.load(open(os.path.join(d, n, "meta.json"), encoding="utf-8")).get("submission") for n in os.listdir(d)}


def free_id(name, taken, fallback):
    base = slug(name)
    base = pid = base if ID_RE.match(base) else fallback
    n = 2
    while pid in taken:
        pid = "%s-%d" % (base, n)
        n += 1
    return pid


def pack_hold(p):
    return "its text has a blocked word" if HOLD_RE.search("\n".join([p["name"], p["author"], p["desc"]] + p["sounds"])) else ""


def hold_reason(s, rules):
    """why a plugin upload (with its code) waits for approve / reject, "" when auto may publish it"""
    n = scan_summary(scan_text(s["code"], rules))
    if n["high"] or n["medium"]:
        return "it has %d high and %d medium danger findings" % (n["high"], n["medium"])
    if s.get("updates"):
        return "it replaces %s, and anyone can send an update for any plugin" % s["updates"]
    if HOLD_RE.search("\n".join([s["name"], s["author"], s["desc"]])):
        return "its text has a blocked word"
    h = hashlib.sha256(s["code"].encode()).hexdigest()
    with open(os.path.join(HERE, "index.json"), encoding="utf-8") as f:
        same = next((p["name"] for p in json.load(f)["plugins"] if any(x["sha256"] == h for x in p["files"])), "")
    if same:
        return "it's an exact copy of %s" % same
    if not API_RE.search(re.sub(r"/\*.*?\*/|//[^\n]*", "", s["code"], flags=re.S)):
        return "it never uses Il2Cpp or the plugin api, so it can't do anything (a web page script?)"
    return ""


def auto():
    key, rules, failed = admin_key(), load_rules(), False
    subs = call("/v1/store/pending", {"k": key})
    if not subs.get("ok"):
        print("plugins: %s" % subs.get("err"))
        failed = True
    done = {"sounds": submissions("sounds"), "store": submissions("community")}
    for kind, u in [("sounds", p) for p in pending_packs()] + [("store", s) for s in subs.get("subs", [])]:
        if kind == "sounds" and len(u["sounds"]) < u["n"]:
            continue                         # still uploading
        try:
            if u["id"] in done[kind]:        # committed last time, but the push or the drop failed
                subprocess.run(["git", "-C", HERE, "push", "-q"], check=True)
                drop(kind, u["id"])
                continue
            if kind == "store":
                u["code"] = code_of(u["id"])
            why = pack_hold(u) if kind == "sounds" else hold_reason(u, rules)
            if why:
                print("%s %s: left for approve / reject: %s" % (u["id"], u["name"], why))
            elif kind == "sounds":
                publish_pack(fetch_pack(u["id"], u), free_id(u["name"], os.listdir(os.path.join(HERE, "sounds")), "pack"))
                shutil.rmtree(u["dir"])
            else:
                publish_sub(u, free_id(u["name"], plugin_ids(), "plugin"))
        except (Exception, SystemExit) as e:   # one bad upload must not block the rest, the next run tries it again
            print("%s %s: %s" % (u["id"], u["name"], e))
            failed = True
    if failed:
        sys.exit(1)


def fetch_sub(sid):
    r = call("/v1/store/get", {"k": admin_key(), "id": sid})
    if not r.get("ok"):
        sys.exit("worker: %s" % r.get("err"))
    os.makedirs(os.path.join(HERE, "review"), exist_ok=True)
    with open(os.path.join(HERE, "review", sid + ".js"), "w", encoding="utf-8", newline="") as f:
        f.write(r["sub"]["code"])
    return r["sub"]


def code_of(sid):
    """an upload's code from review/ (it never changes), so held ones aren't downloaded again on every run"""
    p = os.path.join(HERE, "review", sid + ".js")
    if not os.path.isfile(p):
        return fetch_sub(sid)["code"]
    with open(p, encoding="utf-8", newline="") as f:
        return f.read()


def show(sid):
    if fetch_pack(sid):
        return
    s = fetch_sub(sid)
    p = os.path.join(HERE, "review", sid + ".js")
    print("name: %s\ngame: %s\nauthor: %s\nupdates: %s\ndesc: %s\nsaved: %s" % (
        s["name"], s["game"], s["author"], s.get("updates") or "-", s["desc"], p))
    print_report(sid, scan_text(s["code"], load_rules()))
    print("\nREAD THE WHOLE FILE before approving. The scan only catches known patterns.")


def slug(s):
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")[:30] or "plugin"


def plugin_ids():
    off = {p["id"] for p in json.load(open(os.path.join(HERE, "official.json"), encoding="utf-8"))["plugins"]}
    return off | set(os.listdir(os.path.join(HERE, "community")))


def approve(sid, as_id, yes=False):
    pack = fetch_pack(sid)
    if pack:
        return approve_pack(pack, as_id, yes)
    s = fetch_sub(sid)
    pid = as_id or s.get("updates") or free_id(s["name"], plugin_ids(), "plugin")
    if not ID_RE.match(pid):
        sys.exit("bad plugin id %r (use --as some-id)" % pid)
    if pid in {p["id"] for p in json.load(open(os.path.join(HERE, "official.json")))["plugins"]}:
        sys.exit("%s is an official plugin id, pick another with --as" % pid)
    print_report(sid, scan_text(s["code"], load_rules()))
    if not yes and input("\npublish %s as community/%s (UNTRUSTED)? type yes: " % (sid, pid)).strip() != "yes":
        sys.exit("not published")
    publish_sub(s, pid)


def publish_sub(s, pid):
    # build() reads the whole store, so index.json would list hashes of edits that aren't pushed and those installs would fail
    wip = subprocess.run(["git", "-C", HERE, "status", "--porcelain", "--", "official", "official.json", "community", "index.json", "tested.json"],
                         check=True, capture_output=True, text=True).stdout
    if wip:
        sys.exit("the store has uncommitted edits, commit them first: " + ", ".join(l[3:] for l in wip.splitlines()))
    folder = os.path.join(HERE, "community", pid)
    update = os.path.isdir(folder)
    if update:
        shutil.rmtree(folder)
    os.makedirs(folder)
    fname = "c-%s.js" % pid   # community files are always c-<id>.js, so they can never replace an official / local plugin
    with open(os.path.join(folder, fname), "w", encoding="utf-8", newline="") as f:
        f.write(s["code"])
    meta = {"name": s["name"], "author": s["author"], "desc": s["desc"], "files": [fname], "submission": s["id"],
            "approved": time.strftime("%Y-%m-%d", time.gmtime())}
    with open(os.path.join(folder, "meta.json"), "w", encoding="utf-8") as f:
        json.dump(meta, f, indent=1, ensure_ascii=False)
    build()
    publish("community: %s %s (%s)" % ("update" if update else "add", pid, s["id"]), ["community", "index.json"])
    drop("store", s["id"])


def reject(sid):
    kind = "sounds" if any(p["id"] == sid for p in pending_packs()) else "store"
    r = call("/v1/%s/drop" % kind, {"k": admin_key(), "id": sid})
    print("rejected %s" % sid if r.get("ok") else "worker: %s" % r.get("err"))


def publish(msg, paths=()):
    """paths: commit only these, so the auto timer never pushes other work that sits in the repo"""
    subprocess.run(["git", "-C", HERE, "add", "-A", "--", *(paths or ["."])], check=True)
    if subprocess.run(["git", "-C", HERE, "diff", "--cached", "--quiet", "--", *paths]).returncode == 0:
        print("nothing to publish")
        return
    subprocess.run(["git", "-C", HERE, "commit", "-q", "-m", msg, "--", *paths], check=True)
    subprocess.run(["git", "-C", HERE, "push", "-q"], check=True)
    print("pushed: apps see it on their next Refresh")


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sp = ap.add_subparsers(dest="cmd", required=True)
    sp.add_parser("sync"); sp.add_parser("build"); sp.add_parser("auto")
    a = sp.add_parser("pending"); a.add_argument("--json", action="store_true")
    a = sp.add_parser("tested"); a.add_argument("ids", nargs="+"); a.add_argument("-s", dest="serial"); a.add_argument("--game")
    a = sp.add_parser("scan"); a.add_argument("files", nargs="+")
    a = sp.add_parser("show"); a.add_argument("id")
    a = sp.add_parser("approve"); a.add_argument("id"); a.add_argument("--as", dest="as_id"); a.add_argument("--yes", action="store_true")
    a = sp.add_parser("reject"); a.add_argument("id")
    a = sp.add_parser("publish"); a.add_argument("-m", default="store update")
    o = ap.parse_args()
    if o.cmd in ("auto", "approve"):         # the timer and the stats window can both publish
        lock = open(os.path.join(HERE, ".git", "store-tool.lock"), "w")
        fcntl.flock(lock, fcntl.LOCK_EX)
    if o.cmd == "sync": sync()
    elif o.cmd == "build": build()
    elif o.cmd == "tested": tested(o.ids, o.serial, o.game)
    elif o.cmd == "pending": pending(o.json)
    elif o.cmd == "auto": auto()
    elif o.cmd == "show": show(o.id)
    elif o.cmd == "approve": approve(o.id, o.as_id, o.yes)
    elif o.cmd == "reject": reject(o.id)
    elif o.cmd == "publish": publish(o.m)
    elif o.cmd == "scan":
        rules = load_rules()
        for p in o.files:
            print_report(p, scan_text(open(p, encoding="utf-8", errors="replace").read(), rules))


if __name__ == "__main__":
    main()

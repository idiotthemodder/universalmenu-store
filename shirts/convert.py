# GorillaShirts packs (PC asset bundles) -> plain meshes + ASTC textures the gorilla_tag plugin can build on a Quest.
# run: ../gt_scene/venv/bin/python -I convert.py      out/index.json + out/<hash>.bin (named after what's in it, so a saved file is never outdated)
# .bin = u32 json length, json, padding to 4, data. Everything is moved into the space of the bone it hangs on.
# shortcut: no particles, animations or wobble (rest pose only), add them if somebody misses one
import sys; sys.path.append('/usr/lib/python3.%d/site-packages' % sys.version_info.minor)   # numpy is the system's, the rest comes from the venv
import zipfile, io, json, os, glob, struct, math, hashlib, numpy as np
from multiprocessing import Pool
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/out/'; REPO = HERE + '/repo/'
PACKS = ['Default', 'GorillaGames', 'Custom', 'Pride Hoodies', 'Expressions']
BONES = dict(Body='body', Head='head', LeftUpper='upper_arm.L', LeftLower='forearm.L', LeftHand='hand.L', RightUpper='upper_arm.R', RightLower='forearm.R', RightHand='hand.R',
    BodyObject='body', HeadObject='head', LUpperArm='upper_arm.L', LLowerArm='forearm.L', LHand='hand.L', RUpperArm='upper_arm.R', RLowerArm='forearm.R', RHand='hand.R')
MAXTEX = 1024

def quat(q):
    x, y, z, w = (q[k] for k in 'xyzw'); return np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
def local(t):
    m = np.eye(4); s = t['m_LocalScale']; p = t['m_LocalPosition']
    m[:3, :3] = quat(t['m_LocalRotation']) * [s['x'], s['y'], s['z']]; m[:3, 3] = [p['x'], p['y'], p['z']]; return m
def bundle(z, f):
    d = z.read(f); js = None
    if f.endswith('.shirt'):
        q = zipfile.ZipFile(io.BytesIO(d)); js = json.loads(q.read([x for x in q.namelist() if x.endswith('ShirtData.json')][0]).decode('utf-8-sig')); d = q.read(js['assetName'])
    return d, js

def encode(img, point):
    import astc_encoder as A
    from PIL import Image
    img = img.convert('RGBA')
    k = max(img.size) / MAXTEX
    if k > 1: img = img.resize((max(1, round(img.width / k)), max(1, round(img.height / k))), Image.LANCZOS)
    img = img.transpose(Image.FLIP_TOP_BOTTOM); w, h = img.size; big = max(w, h)
    fmt, b = (4, 0) if big <= 64 else (48, 4) if big <= 256 else (50, 6)
    out = b''; m = int(math.log2(big)) + 1
    for i in range(m):
        a, c = max(1, w >> i), max(1, h >> i); lv = img if i == 0 else img.resize((a, c), Image.NEAREST if point else Image.BOX)
        if not b: out += lv.tobytes(); continue
        cfg = A.ASTCConfig(A.ASTCProfile.LDR_SRGB, b, b, 1, 60)
        ctx = A.ASTCContext(cfg); r = ctx.compress(A.ASTCImage(A.ASTCType.U8, a, c, 1, lv.tobytes()), A.ASTCSwizzle.from_str('RGBA'))
        assert len(r) == -(-a // b) * -(-c // b) * 16, (a, c, len(r)); out += r
    return dict(w=w, h=h, f=fmt, m=m), out

def material(o, O):
    m = o.read(); sp = m.m_SavedProperties; tex = dict(sp.m_TexEnvs); col = dict(sp.m_Colors); fl = dict(sp.m_Floats); kw = set(m.m_ValidKeywords)
    sh = O.get(m.m_Shader.path_id); pf = sh.read().m_ParsedForm if sh else None; name = pf.m_Name if pf else ''; props = pf.m_PropInfo.m_Props if pf else []
    uber = 'UberShader' in name; t = c = None
    for q in props:
        if q.m_Type == 4 and t is None and q.m_Name in tex and tex[q.m_Name].m_Texture.path_id in O: t = tex[q.m_Name]
        if q.m_Type == 0 and c is None and q.m_Name in col: c = col[q.m_Name]
    if uber: t = tex.get('_BaseMap') if '_USE_TEXTURE' in kw else None; c = col.get('_BaseColor')
    if t is not None and t.m_Texture.path_id not in O: t = None
    q = m.m_CustomRenderQueue
    kind = 'c' if '_ALPHATEST_ON' in kw or 2450 <= q < 2900 else 't' if q >= 2900 or 'Transparent' in name or fl.get('_Surface') == 1 else 'o'
    cull = int(fl.get('_Cull', 2)) if '_Cull' in [x.m_Name for x in props] else 2
    return dict(tex=t.m_Texture.path_id if t else 0, st=(t.m_Scale.x, t.m_Scale.y, t.m_Offset.x, t.m_Offset.y) if t else (1, 1, 0, 0),
        c=[round(min(1, max(0, x)), 4) for x in (c.r, c.g, c.b, c.a)] if c else [1, 1, 1, 1], k=kind, u=cull, x=round(fl.get('_Cutoff', 0.5), 3), sh=name)

def shirt(job):
    pk, f = job
    import UnityPy
    from UnityPy.helpers.MeshHelper import MeshHandler
    d, js = bundle(zipfile.ZipFile(REPO + 'Packs/' + pk + '.zip'), f)
    e = UnityPy.load(d); O = [o.assets_file for o in e.objects][0].objects
    T = {p: o.read_typetree() for p, o in O.items() if o.type.name in ('Transform', 'RectTransform')}; GO = {p: o.read_typetree() for p, o in O.items() if o.type.name == 'GameObject'}
    top = [p for p, t in T.items() if t['m_Father']['m_PathID'] == 0][0]
    world = {}
    def place(p, m):
        world[p] = m @ local(T[p])
        for c in T[p]['m_Children']: place(c['m_PathID'], world[p])
    place(top, np.eye(4))
    comps = lambda p: [O[c['component']['m_PathID']] for c in GO[T[p]['m_GameObject']['m_PathID']]['m_Component'] if c['component']['m_PathID'] in O]
    gname = lambda p: GO[T[p]['m_GameObject']['m_PathID']]['m_Name']
    scripts = lambda p: {O[t['m_Script']['m_PathID']].read().m_ClassName: t for t in (o.read_typetree() for o in comps(p) if o.type.name == 'MonoBehaviour') if t['m_Script']['m_PathID'] in O}
    info = {}
    if js:
        i = js['infoDescriptor']; info.update(id=js['packName'] + '/' + i['shirtName'], by=(i.get('shirtAuthor') or '').strip('"')); conf = js['infoConfig']
        if conf.get('invisibility'): info['body'] = -1
    else:
        s = scripts(top)['ShirtDescriptor']; info.update(id=s['PackName'] + '/' + s['ShirtName'], by=s['Author']); conf = {}
        if s['BodyType']: info['body'] = s['BodyType']
        if s['Fallback']: info['fb'] = s['Fallback']
    # lower detail copies of a mesh: only the first level is worn (some shirts use an empty level to hide things up close, those keep all)
    low = set()
    for o in O.values():
        if o.type.name == 'LODGroup':
            L = [[r['renderer']['m_PathID'] for r in l['renderers']] for l in o.read_typetree()['m_LODs']]
            if L and L[0]: low |= {r for l in L[1:] for r in l} - set(L[0])
    groups = {}; mats = []; miss = set(); fur = None
    def mat(key, m):
        for i, x in enumerate(mats):
            if x['key'] == key: return i
        m = dict(m, key=key); mats.append(m); return len(mats) - 1
    def visit(p, bone, inv):
        cs = comps(p); kinds = {o.type.name: o for o in cs}; sc = scripts(p); names = [gname(c['m_PathID']) for c in T[p]['m_Children']]
        for k in ('ParticleSystem', 'Animation', 'Light', 'AudioSource', 'TextMesh', 'SpriteRenderer', 'TrailRenderer', 'Animator'):
            if k in kinds: miss.add(k)
        if any(x.startswith('G_BB') for x in names) or 'ShirtBillboard' in sc: miss.add('Billboard')
        r = kinds.get('MeshRenderer') or kinds.get('SkinnedMeshRenderer')
        if r and r.path_id not in low and r.read_typetree()['m_Enabled']:
            rt = r.read_typetree(); skin = r.type.name == 'SkinnedMeshRenderer'
            mp = rt['m_Mesh']['m_PathID'] if skin else kinds['MeshFilter'].read_typetree()['m_Mesh']['m_PathID'] if 'MeshFilter' in kinds else 0
            if mp in O:
                me = O[mp].read(); h = MeshHandler(me); h.process(); v = np.array(h.m_Vertices, float).reshape(-1, 3)
                nr = np.array(h.m_Normals, float).reshape(len(v), -1)[:, :3] if h.m_Normals else np.zeros((len(v), 3)); uv = np.array(h.m_UV0, float).reshape(len(v), -1)[:, :2] if h.m_UV0 else np.zeros((len(v), 2))
                M = inv @ world[p]
                if skin and rt['m_Bones'] and h.m_BoneWeights:
                    bp = [np.array([[getattr(b, 'e%d%d' % (y, x)) for x in range(4)] for y in range(4)]) for b in me.m_BindPose]
                    bm = np.array([inv @ world[b['m_PathID']] @ bp[i] for i, b in enumerate(rt['m_Bones'])]); bi = np.array(h.m_BoneIndices).reshape(len(v), -1); bw = np.array(h.m_BoneWeights, float).reshape(len(v), -1)
                    A = np.einsum('ij,ijkl->ikl', bw / np.maximum(bw.sum(1, keepdims=True), 1e-9), bm[bi]); V = np.einsum('ikl,il->ik', A[:, :3, :3], v) + A[:, :3, 3]; nr = np.einsum('ikl,il->ik', A[:, :3, :3], nr); flip = np.linalg.det(A[0, :3, :3]) < 0
                else: V = v @ M[:3, :3].T + M[:3, 3]; nr = nr @ np.linalg.inv(M[:3, :3]); flip = np.linalg.det(M[:3, :3]) < 0
                nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9)
                custom = sc.get('ShirtCustomMaterial'); g = [x for x in names if x.startswith('G_Fur')]; look = custom['Appearance'] if custom else int(names[-1][-1]) if g and names[-1][-1].isdigit() else 0 if g else None
                own = sc.get('ShirtCustomColour'); slots = own['MaterialIndexes'] if own else [0] if js and conf.get('customColors') and look is None else []
                fslots = (custom or {}).get('MaterialIndexes') or [0]
                for si, tri in enumerate(h.get_triangles()):
                    ms = rt['m_Materials']
                    if not ms or not tri: continue
                    mi = min(si, len(ms) - 1); mo = O.get(ms[mi]['m_PathID'])
                    if look is not None and mi in fslots[:1]:
                        m = dict(tex='fur', st=(1, 1, 0, 0), c=[1, 1, 1, 1], k='o', u=2, x=0.5, sh='fur'); assert look < 2, 'follows the skin: not in the plugin'; m['own'] = [0, 3][look]; key = 'fur%d' % look
                    elif mo is None: continue
                    else:
                        m = material(mo, O); m['own'] = 0; key = str(mo.path_id)
                        if mi in slots: m['own'] = 1 if not own or own.get('ApplyValueChanges', 1) else 3; key += '/own%d' % m['own']
                    a = np.array(tri, int).reshape(-1, 3); a = a[:, ::-1] if flip else a
                    use, back = np.unique(a, return_inverse=True); st = m['st']
                    groups.setdefault((bone, mat(key, m)), []).append((V[use], nr[use], uv[use] * st[:2] + st[2:], back.reshape(-1, 3)))
        for c in T[p]['m_Children']:
            if GO[T[c['m_PathID']]['m_GameObject']['m_PathID']]['m_IsActive']: visit(c['m_PathID'], bone, inv)
    for c in T[top]['m_Children']:
        p = c['m_PathID']; nm = gname(p)
        if nm in BONES: visit(p, BONES[nm], np.linalg.inv(world[top]))
        elif nm in ('NameTagAnchor', 'BadgeAnchor'):
            t = T[p]; info['tag' if nm[0] == 'N' else 'badge'] = [round(t[a][k], 5) for a, ks in (('m_LocalPosition', 'xyz'), ('m_LocalRotation', 'xyzw')) for k in ks]
    # ---- write
    blob = bytearray(); tex = {}; heads = []
    def put(b):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(b); return o
    for m in mats:
        if m['tex'] and m['own'] != 2 and m['tex'] not in tex:
            if m['tex'] == 'fur':
                fe = UnityPy.load(REPO + 'GorillaShirts/Content/legacyshirtbundle'); t = [o for o in fe.objects if o.type.name == 'Texture2D' and o.read().m_Name == 'lightfur'][0].read()
            else: t = O[m['tex']].read()
            ts = t.m_TextureSettings; hd, b = encode(t.image, ts.m_FilterMode == 0); hd.update(o=put(b), n=len(b))
            if ts.m_FilterMode == 0: hd['p'] = 1
            if ts.m_WrapU == 1: hd['l'] = 1
            tex[m['tex']] = len(heads); heads.append(hd)
    parts = []; verts = 0
    for (bone, mi), L in sorted(groups.items()):
        V = np.concatenate([x[0] for x in L]); N = np.concatenate([x[1] for x in L]); U = np.concatenate([x[2] for x in L]); at = np.cumsum([0] + [len(x[0]) for x in L]); I = np.concatenate([x[3] + at[i] for i, x in enumerate(L)])
        assert len(V) < 65536 and np.isfinite(V).all() and np.isfinite(U).all() and I.max() < len(V), info['id']; verts += len(V)
        parts.append(dict(b=bone, m=mi, n=len(V), v=put(V.astype('<f4').tobytes()), r=put(N.astype('<f4').tobytes()), u=put(U.astype('<f4').tobytes()), i=put(I.astype('<i4').tobytes()), t=int(I.size)))
    M = [dict(t=tex.get(m['tex'], -1), c=m['c'], k=m['k'], u=m['u'], x=m['x'], own=m['own']) for m in mats]
    head = json.dumps(dict(tex=heads, mats=M, parts=parts), separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4)
    data = struct.pack('<I', len(head)) + head + blob; info['f'] = hashlib.sha256(data).hexdigest()[:12]; info['n'] = len(data)
    open(OUT + info['f'] + '.bin', 'wb').write(data)
    info['on'] = sorted({p['b'] for p in parts})
    return info, dict(pack=pk, file=f, verts=verts, parts=len(parts), kb=(len(blob) + len(head)) // 1024, miss=sorted(miss), sh=sorted({m['sh'] for m in mats}))

if __name__ == '__main__':
    for x in glob.glob(OUT + '*.bin'): os.remove(x)
    jobs = [(pk, f) for pk in PACKS for f in sorted(zipfile.ZipFile(REPO + 'Packs/' + pk + '.zip').namelist(), key=str.lower) if f.endswith(('.shirt', '.gshirt'))]
    with Pool(6) as pool: res = pool.map(shirt, jobs, chunksize=2)
    ids = [r[0]['id'] for r in res]; dup = {i for i in ids if ids.count(i) > 1}; res = [r for k, r in enumerate(res) if r[0]['id'] not in ids[:k]]
    empty = [r[0]['id'] for r in res if not r[1]['parts']]; res = [r for r in res if r[1]['parts']]
    json.dump(dict(v=1, shirts=[r[0] for r in res]), open(OUT + 'index.json', 'w'), separators=(',', ':'))
    json.dump([dict(r[1], id=r[0]['id']) for r in res], open(HERE + '/report.json', 'w'), indent=0)
    kb = sum(r[1]['kb'] for r in res); print(len(res), 'shirts', kb // 1024, 'MB; most:', sorted(((r[1]['kb'], r[0]['id']) for r in res))[-3:], 'same name twice:', dup, 'nothing to draw:', empty)
    print('left out:', {k: sum(k in r[1]['miss'] for r in res) for k in sorted({m for r in res for m in r[1]['miss']})})
    print('verts:', sorted(((r[1]['verts'], r[0]['id']) for r in res))[-5:], 'bodies:', [(r[0]['id'], r[0]['body']) for r in res if 'body' in r[0]][:40])

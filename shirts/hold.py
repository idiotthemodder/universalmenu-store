# HoldablePad .holdable files (PC asset bundles) -> what the gorilla_tag plugin can build on a Quest. Same .bin layout as ../gorillashirts/convert.py, plus sounds, trails, flames and bullets.
# run: ../gt_scene/venv/bin/python -I hold.py      reads repo's own holdables + everything in packs/, writes out/hold.json + out/<hash>.bin + sheet.png
# shortcut: no lights or loose particles (sparks), no skinned meshes. a particle that stands still (the torch's flame) becomes two crossed pictures
import sys, os; HERE = os.path.dirname(os.path.abspath(__file__)); sys.path[:0] = [HERE + '/../gorillashirts']
import convert as C, thumbs as T
import io, re, glob, json, math, struct, hashlib, wave, numpy as np, UnityPy
from PIL import Image
from UnityPy.helpers.MeshHelper import MeshHandler
OUT = HERE + '/out/'; RATE = 22050

def sound(o):
    w = wave.open(io.BytesIO(next(iter(o.read().samples.values())))); assert w.getsampwidth() == 2
    a = np.frombuffer(w.readframes(w.getnframes()), '<i2').reshape(-1, w.getnchannels()).mean(1); n = int(len(a) * RATE / w.getframerate())
    k = max(1, round(w.getframerate() / RATE)); a = np.convolve(a, np.ones(k) / k, 'same')   # smoothed first, or the high notes fold back
    return np.interp(np.arange(n) * len(a) / n, np.arange(len(a)), a)
def looped(a, secs=4, fade=0.3):   # a short piece out of the middle whose end runs into its start
    n, f = int(secs * RATE), int(fade * RATE)
    if len(a) <= n + f: return a
    a = a[(len(a) - n - f) // 2:][:n + f].copy(); r = np.linspace(0, 1, f); a[:f] = a[:f] * r + a[n:] * (1 - r); return a[:n]

def holdable(path):
    e = UnityPy.load(open(path, 'rb').read()); O = [o.assets_file for o in e.objects][0].objects; fid = os.path.basename(path)
    Tr = {p: o.read_typetree() for p, o in O.items() if o.type.name in ('Transform', 'RectTransform')}; GO = {p: o.read_typetree() for p, o in O.items() if o.type.name == 'GameObject'}
    # some files have a second, older copy inside: the one the mod loads has the plain path
    main = min((a, v['asset']['m_PathID']) for o in O.values() if o.type.name == 'AssetBundle' for a, v in o.read_typetree()['m_Container'])[1]
    top = [p for p, t in Tr.items() if t['m_GameObject']['m_PathID'] == main][0]
    comps = lambda p: {O[c['component']['m_PathID']].type.name: O[c['component']['m_PathID']] for c in GO[Tr[p]['m_GameObject']['m_PathID']]['m_Component'] if c['component']['m_PathID'] in O}
    texts = lambda p: comps(p)['MonoBehaviour'].read_typetree()['m_Text'].split('$')
    name, by, _, left = texts(top)[:4]; own = texts(top)[4:5] == ['True']
    info = dict(id=fid, name=re.sub(r'\s*\((L|R|Left|Right)\)\s*$', '', name), by=by, l=left == 'True')
    mats = []; parts = []; snd = []; trail = []; gun = None; blob = bytearray(); tex = {}; heads = []; miss = set()
    def put(b):
        while len(blob) % 4: blob.append(0)
        o = len(blob); blob.extend(b); return o
    def texture(key, img, point, clamp):
        if key not in tex:
            hd, b = C.encode(img, point); hd.update(o=put(b), n=len(b)); tex[key] = len(heads); heads.append(hd)
            if point: hd['p'] = 1
            if clamp: hd['l'] = 1
        return tex[key]
    def mat(**m):
        if m not in mats: mats.append(m)
        return mats.index(m)
    def part(V, N, U, I, m, **more):
        assert len(V) < 65536 and np.isfinite(V).all() and np.isfinite(U).all() and I.max() < len(V), fid
        parts.append(dict(b='palm.01.' + 'RL'[info['l']], m=m, n=len(V), v=put(V.astype('<f4').tobytes()), r=put(N.astype('<f4').tobytes()), u=put(U.astype('<f4').tobytes()), i=put(I.astype('<i4').tobytes()), t=int(I.size), **more))
    def meshes(c, M, **more):
        if not c['MeshRenderer'].read_typetree()['m_Enabled']: return
        me = O.get(c['MeshFilter'].read_typetree()['m_Mesh']['m_PathID'])
        if not me: miss.add('builtin mesh'); return
        h = MeshHandler(me.read()); h.process(); v = np.array(h.m_Vertices, float).reshape(-1, 3); A = M[:3, :3]
        nr = (np.array(h.m_Normals, float).reshape(len(v), -1)[:, :3] if h.m_Normals else np.tile([0., 1, 0], (len(v), 1))) @ np.linalg.inv(A); nr /= np.maximum(np.linalg.norm(nr, axis=1, keepdims=True), 1e-9); uv = np.array(h.m_UV0, float).reshape(len(v), -1)[:, :2] if h.m_UV0 else np.zeros((len(v), 2))
        ms = c['MeshRenderer'].read_typetree()['m_Materials']
        for si, tri in enumerate(h.get_triangles()):
            mo = O.get(ms[min(si, len(ms) - 1)]['m_PathID']) if ms else None
            if not tri or not mo: continue
            m = C.material(mo, O); t = -1
            if m['tex']: x = O[m['tex']].read(); t = texture(m['tex'], x.image, x.m_TextureSettings.m_FilterMode == 0, x.m_TextureSettings.m_WrapU == 1)
            a = np.array(tri, int).reshape(-1, 3); a = a[:, ::-1] if np.linalg.det(A) < 0 else a; use, back = np.unique(a, return_inverse=True)
            part((v @ A.T + M[:3, 3])[use], nr[use], uv[use] * m['st'][:2] + m['st'][2:], back.reshape(-1, 3), mat(t=t, c=m['c'], k=m['k'], u=m['u'], x=m['x'], own=3 if own and not more else 0), **more)   # a bullet keeps its own colour
    def flame(c, M, size):
        m0 = O[c['ParticleSystemRenderer'].read_typetree()['m_Materials'][0]['m_PathID']].read(); q = re.match(r'(.*?)(\d+)$', m0.m_Name); fr = [m0]
        if 'Animator' in c and q: fr = [m for _, m in sorted((int(x.m_Name[len(q[1]):]), x) for x in (o.read() for o in O.values() if o.type.name == 'Material') if re.fullmatch(re.escape(q[1]) + r'\d+', x.m_Name))]
        im = [dict(m.m_SavedProperties.m_TexEnvs)['_BaseMap'].m_Texture.read().image.convert('RGBA').resize((64, 64)) for m in fr]; k = math.ceil(math.sqrt(len(im)))
        sheet = Image.new('RGBA', (64 * k, 64 * k))
        for i, x in enumerate(im): sheet.paste(x, (i % k * 64, i // k * 64))
        mi = mat(t=texture('flame', sheet, False, True), c=[1, 1, 1, 1], k='t', u=0, x=0.5, own=0); s = size * np.linalg.norm(M[:3, 0]) / 2; R = M[:3, :3] / np.linalg.norm(M[:3, :3], axis=0)
        V = np.array([[x * s * (a == 0), x * s * (a == 1), y * s] for a in (0, 1) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]) @ R.T + M[:3, 3]; I = np.array([[0, 1, 2], [0, 2, 3], [4, 5, 6], [4, 6, 7]])
        e = 1 / 128   # half a pixel in, so the next picture doesn't show at the edge
        for i in range(len(im)): x, y = i % k, k - 1 - i // k; U = np.array([[(x + (e if a else 1 - e)) / k, (y + (e if b else 1 - e)) / k] for a, b in ((1, 1), (0, 1), (0, 0), (1, 0))] * 2); part(V, np.tile(R[:, 2], (8, 1)), U, I, mi, f=i)
    def trails(c, at):
        t = c['TrailRenderer'].read_typetree(); q = t['m_Parameters']; cv = q['widthCurve']['m_Curve']; k = q['colorGradient']['key0']; mi = mat(t=-1, c=[k['r'], k['g'], k['b'], round(k['a'] / 2, 3)], k='t', u=0, x=0.5, own=0)
        return dict(at=at, w=round(q['widthMultiplier'] * cv[0]['value'], 4), s=t['m_Time'], m=mi)   # it gets thinner instead of see-through: the game's shader has no colour per corner
    def visit(p, up):
        M = up @ C.local(Tr[p]); c = comps(p); nonlocal gun; nm = GO[Tr[p]['m_GameObject']['m_PathID']]['m_Name']; at = [round(x, 5) for x in M[:3, 3]]
        for k in ('Light', 'SkinnedMeshRenderer', 'SpriteRenderer', 'VideoPlayer'):
            if k in c: miss.add(k)
        if 'AudioSource' in c and c['AudioSource'].read_typetree()['m_audioClip']['m_PathID'] in O:
            a = c['AudioSource'].read_typetree(); s = sound(O[a['m_audioClip']['m_PathID']]); shot = nm == 'UsedBulletSoundEffect'; s = looped(s) if a['Loop'] else s
            snd.append(dict(o=put(np.clip(s, -32768, 32767).astype('<i2').tobytes()), n=len(s), r=RATE, v=round(min(a['m_Volume'], 0.1 if shot else 0.06), 3), k='g' if shot else 'l' if a['Loop'] else 'o'))
        if nm == 'UsedBulletGameObject':
            t = texts(p); B = M.copy(); B[:3, 3] = 0; gun = dict(at=at, v=float(t[0]) * 2, cool=float(t[1]), life=round(float(t[0]) * 0.3, 2)); meshes(c, B, g=1)
            if t[3:4] == ['True']: gun.update(amp=float(t[4]), dur=float(t[5]))
            if 'TrailRenderer' in c: gun['trail'] = trails(c, [0, 0, 0])
            return
        if 'MeshRenderer' in c: meshes(c, M)
        if 'TrailRenderer' in c: trail.append(trails(c, at))
        if 'ParticleSystem' in c:
            i = c['ParticleSystem'].read_typetree()['InitialModule']
            if i['maxNumParticles'] == 1 and not i['startSpeed']['scalar']: flame(c, M, i['startSize']['scalar'])
            else: miss.add('particles')
        for x in Tr[p]['m_Children']:
            if GO[Tr[x['m_PathID']]['m_GameObject']['m_PathID']]['m_IsActive']: visit(x['m_PathID'], M)
    visit(top, np.eye(4)); assert parts, fid
    head = json.dumps(dict(tex=heads, mats=mats, parts=parts, snd=snd, trail=trail, gun=gun), separators=(',', ':')).encode(); head += b' ' * (-(len(head) + 4) % 4)
    data = struct.pack('<I', len(head)) + head + blob; info.update(f=hashlib.sha256(data).hexdigest()[:12], n=len(data)); open(OUT + info['f'] + '.bin', 'wb').write(data)
    print(fid, '%d KB' % (len(data) // 1024), len(parts), 'parts', [(s['k'], round(s['n'] / RATE, 2)) for s in snd], 'trails', len(trail), 'gun', gun, 'left out:', sorted(miss)); return info

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True); [os.remove(x) for x in glob.glob(OUT + '*')]
    L = [holdable(f) for f in sorted(glob.glob(HERE + '/repo/HoldablePad/Resources/Holdables/*.holdable') + glob.glob(HERE + '/packs/**/*.holdable', recursive=True), key=lambda f: os.path.basename(f).lower())]
    assert len({s['id'] for s in L}) == len(L), 'same file name twice'; json.dump(dict(v=1, list=L), open(OUT + 'hold.json', 'w'), separators=(',', ':'))
    # a look at each one in a gorilla's hand, straight at the palm
    gv, gt, rest = T.gorilla(); S = T.S; T.OUT = OUT; W = Image.new('RGB', (S * 4, S * -(-len(L) // 4)))
    for n, s in enumerate(L):
        head, b = T.load(s['f']); arr = lambda o, k, t='<f4': np.frombuffer(b, t, k, o); bone = rest[head['parts'][0]['b']]; mid = bone[:3, 3]; a = math.radians(-50 if s['l'] else 50)
        rot = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]]); P = lambda V: (lambda q: np.stack([S / 2 - q[:, 0] * S / 1.1, S / 2 - q[:, 1] * S / 1.1, -q[:, 2]], 1))((V - mid) @ rot.T)
        img = np.zeros((S, S, 3)) + 0.25; dep = np.full((S, S), 1e9)
        def paint(V, t, **k): n_ = np.cross(V[t[:, 1]] - V[t[:, 0]], V[t[:, 2]] - V[t[:, 0]]); n_ /= np.maximum(np.linalg.norm(n_, axis=1, keepdims=True), 1e-12); T.draw(img, dep, P(V), t, 0.75 + 0.25 * n_[:, 1], **k)
        paint(gv, gt, col=(0.36, 0.27, 0.24, 1))
        for p in sorted(head['parts'], key=lambda p: head['mats'][p['m']]['k']):
            if p.get('f') or p.get('g'): continue
            m = head['mats'][p['m']]; V = arr(p['v'], p['n'] * 3).reshape(-1, 3).astype(float) @ bone[:3, :3].T + bone[:3, 3]
            paint(V, arr(p['i'], p['t'], '<i4').reshape(-1, 3), uv=arr(p['u'], p['n'] * 2).reshape(-1, 2), tex=T.texture(head['tex'][m['t']], b) if m['t'] >= 0 else None, col=np.array(m['c'], float), kind=m['k'], cut=m['x'], cull=m['u'])
        W.paste(Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)), (n % 4 * S, n // 4 * S))
    W.save(HERE + '/sheet.png')

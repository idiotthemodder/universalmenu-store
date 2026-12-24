# draws every converted shirt on a gorilla: out/pics.bin (the pictures in the menu's list, png after png in the list's order) and sheet_*.png
import sys; sys.path.append('/usr/lib/python3.%d/site-packages' % sys.version_info.minor)
import json, os, io, struct, numpy as np, UnityPy
from multiprocessing import Pool
from PIL import Image, ImageDraw
from UnityPy.helpers.MeshHelper import MeshHandler
import astc_encoder as A
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = HERE + '/out/'; GT = HERE + '/../gt_scene/m/'
S = 288

def gorilla():
    env = UnityPy.load(GT + 'level0', GT + 'sharedassets0.assets', GT + 'globalgamemanagers.assets'); O = [v for k, v in env.files.items() if k.endswith('level0')][0].objects
    for o in O.values():
        if o.type.name == 'SkinnedMeshRenderer':
            d = o.read()
            if d.m_GameObject.read().m_Name == 'gorilla' and len(d.m_Bones) == 32: break
    names = [O[O[b.path_id].read().m_GameObject.path_id].read().m_Name for b in d.m_Bones]; me = d.m_Mesh.read(); h = MeshHandler(me); h.process()
    bp = [np.array([[getattr(b, 'e%d%d' % (y, x)) for x in range(4)] for y in range(4)]) for b in me.m_BindPose]; body = bp[names.index('body')]
    rest = {n: body @ np.linalg.inv(bp[i]) for i, n in enumerate(names)}; v = np.array(h.m_Vertices, float).reshape(-1, 3)
    return v @ body[:3, :3].T + body[:3, 3], np.array(sum([list(t) for t in h.get_triangles()], []), int).reshape(-1, 3), rest

def draw(img, dep, P, tri, shade, uv=None, tex=None, col=(1, 1, 1, 1), kind='o', cut=0.5, cull=2):
    for f in range(len(tri)):
        a, b, c = P[tri[f]]; area = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
        if abs(area) < 1e-9 or (cull == 2 and area < 0) or (cull == 1 and area > 0): continue
        x0, x1 = max(0, int(min(a[0], b[0], c[0]))), min(S - 1, int(max(a[0], b[0], c[0])) + 1); y0, y1 = max(0, int(min(a[1], b[1], c[1]))), min(S - 1, int(max(a[1], b[1], c[1])) + 1)
        if x0 > x1 or y0 > y1: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
        w1 = ((X-a[0])*(c[1]-a[1]) - (Y-a[1])*(c[0]-a[0])) / area; w2 = ((b[0]-a[0])*(Y-a[1]) - (b[1]-a[1])*(X-a[0])) / area; w0 = 1 - w1 - w2
        z = w0*a[2] + w1*b[2] + w2*c[2]; D = dep[y0:y1+1, x0:x1+1]; ok = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4) & (z < D)
        if not ok.any(): continue
        rgba = np.ones((*X.shape, 4))
        if tex is not None:
            q = w0[..., None]*uv[tri[f][0]] + w1[..., None]*uv[tri[f][1]] + w2[..., None]*uv[tri[f][2]]; h, w = tex.shape[:2]
            rgba = tex[np.floor(q[..., 1]*h).astype(int) % h, np.floor(q[..., 0]*w).astype(int) % w]
        rgba = rgba * col
        if kind == 'c': ok &= rgba[..., 3] >= cut
        al = rgba[..., 3:4] if kind == 't' else 1.0; I = img[y0:y1+1, x0:x1+1]; new = rgba[..., :3] * shade[f] * al + I * (1 - al)
        I[ok] = new[ok]
        if kind != 't': D[ok] = z[ok]

def load(n):
    d = open(OUT + n + '.bin', 'rb').read(); k = struct.unpack('<I', d[:4])[0]; return json.loads(d[4:4+k]), d[4+k:]
def texture(t, b):
    raw = b[t['o']:t['o'] + t['n']]
    if t['f'] == 4: return np.frombuffer(raw[:t['w']*t['h']*4], np.uint8).reshape(t['h'], t['w'], 4) / 255
    k = {48: 4, 50: 6}[t['f']]; n = -(-t['w'] // k) * -(-t['h'] // k) * 16; im = A.ASTCImage(A.ASTCType.U8, t['w'], t['h'], 1)
    A.ASTCContext(A.ASTCConfig(A.ASTCProfile.LDR_SRGB, k, k, 1, 60)).decompress(raw[:n], im, A.ASTCSwizzle.from_str('RGBA')); return np.frombuffer(im.data, np.uint8).reshape(t['h'], t['w'], 4) / 255

G = None
def one(s):
    global G
    G = G or gorilla(); gv, gt, rest = G; head, b = load(s['f']); arr = lambda o, n, t='<f4': np.frombuffer(b, t, n, o); objs = []
    for p in head['parts']:
        R = rest[p['b']]; V = arr(p['v'], p['n']*3).reshape(-1, 3).astype(float) @ R[:3, :3].T + R[:3, 3]; m = head['mats'][p['m']]
        objs.append((V, arr(p['i'], p['t'], '<i4').reshape(-1, 3), arr(p['u'], p['n']*2).reshape(-1, 2), m))
    face = all(p['b'] == 'head' for p in head['parts']); ang = np.radians(-28 if not face else -18); c, si = np.cos(ang), np.sin(ang); el = np.radians(8); ce, se = np.cos(el), np.sin(el)
    rot = np.array([[1, 0, 0], [0, ce, -se], [0, se, ce]]) @ np.array([[c, 0, si], [0, 1, 0], [-si, 0, c]]); mid = np.array([0, 0.52, 0.05]) if face else np.array([0, 0.17, 0]); scale = S / (0.62 if face else 1.25)
    def proj(V):   # seen from the front (+z), so x is mirrored
        q = (V - mid) @ rot.T; return np.stack([S/2 - q[:, 0]*scale, S/2 - q[:, 1]*scale, -q[:, 2]], 1), q
    def shade(q, t):
        n = np.cross(q[t[:, 1]] - q[t[:, 0]], q[t[:, 2]] - q[t[:, 0]]); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-12); return 0.72 + 0.28 * np.clip(n @ np.array([0.3, 0.75, 0.6]), -1, 1)
    img = np.zeros((S, S, 3)) + [0.13, 0.13, 0.16]; dep = np.full((S, S), 1e9)
    if s.get('body') != -1: P, q = proj(gv); draw(img, dep, P, gt, shade(q, gt), col=(0.36, 0.27, 0.24, 1))
    tint = np.array([0.95, 0.45, 0.75, 1.0])
    for V, t, uv, m in sorted(objs, key=lambda o: 'oct'.index(o[3]['k'])):
        P, q = proj(V); col = np.array(m['c'], float)
        if m['own'] in (1, 3): col = np.append(tint[:3], col[3])
        if m['own'] == 2: col = np.array([0.36, 0.27, 0.24, 1])
        draw(img, dep, P, t, shade(q, t), uv, texture(head['tex'][m['t']], b) if m['t'] >= 0 else None, col, m['k'], m['x'], m['u'])
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((96, 96), Image.LANCZOS); b = io.BytesIO(); im.save(b, 'PNG', optimize=True); return s['id'], im, b.getvalue()
if __name__ == '__main__':
    J = json.load(open(OUT + 'index.json')); L = J['shirts']
    with Pool(6) as pool: R = pool.map(one, L, chunksize=2)
    for k in range(0, len(R), 64):
        sh = Image.new('RGB', (8*140, 8*122), (30, 30, 34)); d = ImageDraw.Draw(sh)
        for i, (n, im) in enumerate([r[:2] for r in R[k:k+64]]): x, y = i % 8 * 140, i // 8 * 122; sh.paste(im, (x + 22, y + 4)); d.text((x + 4, y + 103), n.split('/')[1][:22], fill=(230, 230, 230))
        sh.save(HERE + '/sheet_%d.png' % (k // 64))
    for s, r in zip(L, R): s['p'] = len(r[2])
    J['pics'] = sum(s['p'] for s in L); open(OUT + 'pics.bin', 'wb').write(b''.join(r[2] for r in R)); json.dump(J, open(OUT + 'index.json', 'w'), separators=(',', ':')); print(len(R), J['pics'] // 1024, 'KB')

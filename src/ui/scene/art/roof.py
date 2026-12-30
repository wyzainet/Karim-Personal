"""The roof itself: low wall, plant pots, plastic chairs, coffee, and the string lights. Rendered over nothing (transparent),
one picture per light source, then mixed into a dusk and a night version. Usage: roof.py <out> <W> <H> <samples>"""
import bpy, math, random, sys, os
import numpy as np
from mathutils import Vector
OUT = sys.argv[1]; W, H, SPP = map(int, sys.argv[2:5]); os.makedirs(OUT, exist_ok=True)
FPX, HZ, EYE = 1844, 680, 1.6
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
at = lambda px, py, d: ((px - 1280) / FPX * d, d, EYE + (HZ - py) / FPX * d)     # design pixel at a distance -> world

M = {}
def mat(name, rgb, rough=.7, metal=0, trans=0, bump=0, bs=30, var=0, coat=0, rust=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; b.inputs['Coat Weight'].default_value = coat
    tc = N.new('ShaderNodeTexCoord')
    if bump or var or rust:
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = bs; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = .66; L.new(tc.outputs['Object'], n.inputs['Vector'])
        if bump: bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .01; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
        if var or rust:
            n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = bs * (.22 if not rust else .5); n2.inputs['Detail'].default_value = 8; n2.inputs['Roughness'].default_value = .7; L.new(tc.outputs['Object'], n2.inputs['Vector'])
            r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = (.34, .66) if not rust else (.36, .44); e[0].color = (*(rust or tuple(c * (1 - var) for c in rgb)), 1); e[1].color = (*rgb, 1); L.new(n2.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
    if trans:
        g = N.new('ShaderNodeObjectInfo'); t = N.new('ShaderNodeBsdfTranslucent'); t.inputs[0].default_value = (rgb[0] * 1.6, rgb[1] * 1.6, rgb[2] * .9, 1); mx = N.new('ShaderNodeMixShader'); mx.inputs[0].default_value = trans; L.new(b.outputs[0], mx.inputs[1]); L.new(t.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    M[name] = m; return m
mat('plaster', (.50, .46, .40), .92, bump=.5, bs=26, var=.45); mat('cap', (.58, .53, .45), .8, bump=.35, bs=34, var=.35)
mat('terra', (.44, .17, .085), .85, bump=.3, bs=40, var=.35); mat('soil', (.05, .035, .025), 1); mat('tin_red', (.50, .045, .03), .35, coat=.4, rust=(.13, .05, .02), bs=14, bump=.05); mat('tin_cream', (.66, .56, .34), .4, coat=.3, rust=(.16, .07, .03), bs=16, bump=.05); mat('tin_blue', (.05, .16, .42), .35, coat=.4, rust=(.13, .05, .02), bs=14); mat('tin', (.42, .40, .38), .35, .9, bump=.1)
mat('chair_w', (.74, .74, .72), .38, var=.10, bs=8); mat('chair_b', (.10, .30, .50), .4, var=.15, bs=8)
mat('jas', (.045, .135, .035), .45, trans=.3); mat('jas2', (.075, .19, .05), .45, trans=.35); mat('bas', (.085, .27, .05), .42, trans=.38); mat('bas2', (.13, .36, .07), .42, trans=.4); mat('ger', (.07, .20, .06), .6, trans=.3); mat('petal', (.86, .85, .80), .6, trans=.35); mat('red', (.62, .03, .04), .6, trans=.3); mat('stem', (.10, .10, .04), .8)
mat('wire', (.012, .012, .014), .55); mat('sock', (.02, .02, .022), .4); mat('brass', (.62, .36, .12), .28, 1, bump=.12, bs=50); mat('china', (.78, .76, .72), .2, coat=.6); mat('coffee', (.03, .015, .008), .15); mat('wood', (.16, .08, .04), .5); mat('rim_blue', (.05, .12, .40), .3)
bulb = bpy.data.materials.new('bulb'); bulb.use_nodes = True; nt = bulb.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); lw = nt.nodes.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (1, .80, .46, 1); r.color_ramp.elements[1].color = (1, .36, .08, 1); r.color_ramp.elements[1].position = .85
mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = .16; BULB = nt.nodes.new('ShaderNodeValue'); ml = nt.nodes.new('ShaderNodeMath'); ml.operation = 'MULTIPLY'; o = nt.nodes.new('ShaderNodeOutputMaterial'); gl = nt.nodes.new('ShaderNodeBsdfGlossy'); gl.inputs['Roughness'].default_value = .08; ad = nt.nodes.new('ShaderNodeMixShader'); ad.inputs[0].default_value = .12
nt.links.new(lw.outputs[1], r.inputs[0]); nt.links.new(lw.outputs[1], mr.inputs['Value']); nt.links.new(r.outputs[0], e.inputs[0]); nt.links.new(mr.outputs[0], ml.inputs[0]); nt.links.new(BULB.outputs[0], ml.inputs[1]); nt.links.new(ml.outputs[0], e.inputs[1]); nt.links.new(e.outputs[0], ad.inputs[1]); nt.links.new(gl.outputs[0], ad.inputs[2]); nt.links.new(ad.outputs[0], o.inputs[0]); M['bulb'] = bulb

class MB:
    def __init__(s): s.v, s.f, s.m, s.n = [], [], [], []
    def poly(s, pts, m):
        if m not in s.n: s.n.append(m)
        i = len(s.v); s.v.extend(tuple(map(float, p)) for p in pts); s.f.append(tuple(range(i, i + len(pts)))); s.m.append(s.n.index(m))
    def tube(s, pts, r, m, n=8, cap=True):
        rings = []; pts = [np.array(p, float) for p in pts]
        for i, p in enumerate(pts):
            d = pts[min(i + 1, len(pts) - 1)] - pts[max(0, i - 1)]; d /= np.linalg.norm(d) or 1; u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (0, 1, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); rr = r(i / (len(pts) - 1)) if callable(r) else r
            rings.append([p + rr * (math.cos(t) * u + math.sin(t) * w) for t in np.linspace(0, 2 * math.pi, n, endpoint=False)])
        for a, b in zip(rings, rings[1:]):
            for k in range(n): j = (k + 1) % n; s.poly([a[k], a[j], b[j], b[k]], m)
        if cap: s.poly(rings[-1], m); s.poly(rings[0][::-1], m)
    def lathe(s, c, prof, m, n=40, sq=None):
        """prof: (radius, height) pairs; sq rounds it into a box of half sizes."""
        def pt(r, z, t):
            x, y = math.cos(t), math.sin(t)
            if sq: k = (abs(x) ** 9 + abs(y) ** 9) ** (-1 / 9); x, y = x * k * sq[0], y * k * sq[1]
            return (c[0] + r * x, c[1] + r * y, c[2] + z)
        T = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi / n
        for i, ((r0, z0), (r1, z1)) in enumerate(zip(prof, prof[1:])):
            mm = m[i] if isinstance(m, list) else m
            for k in range(n): s.poly([pt(r0, z0, T[k]), pt(r0, z0, T[(k + 1) % n]), pt(r1, z1, T[(k + 1) % n]), pt(r1, z1, T[k])], mm)
    def leaf(s, p, d, up, l, w, m, fold=.25, curl=.25):
        d = np.array(d, float); d /= np.linalg.norm(d); side = np.cross(d, up); side /= np.linalg.norm(side) or 1; n = np.cross(side, d); p = np.array(p, float)
        a, b, c = p + d * l * .38 + n * l * curl * .12, p + d * l * .72 + n * l * curl * .05, p + d * l - n * l * curl * .3; h = n * w * fold
        for q in (-1, 1): e1, e2 = a + side * q * w * .5 + h, b + side * q * w * .40 + h * .8; s.poly([p, a, e1][::q], m); s.poly([a, b, e2, e1][::q], m); s.poly([b, c, e2][::q], m)
    def add(s, name, smooth=True):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        for n in s.n: me.materials.append(M[n])
        me.polygons.foreach_set('material_index', s.m)
        import bmesh; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bm.to_mesh(me)
        if smooth: me.shade_smooth()
        o = bpy.data.objects.new(name, me); col.objects.link(o)
        if smooth: 
            try:
                bpy.context.view_layer.objects.active = o; o.select_set(True); bpy.ops.object.shade_auto_smooth(angle=math.radians(38)); o.select_set(False)
            except Exception: pass
        return o
G = lambda r, s=1: np.array((r.gauss(0, s), r.gauss(0, s), r.gauss(0, s)))

# ---- the low wall
D = 6.0; TOP = EYE - (1000 - HZ) / FPX * D
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, D + .14, TOP - .60)); w = bpy.context.object; w.scale = (16, .24, 1.08); w.data.materials.append(M['plaster'])
for i in range(-8, 9):
    bpy.ops.mesh.primitive_cube_add(size=1, location=(i * .82 + .1, D + .14, TOP - .032)); w = bpy.context.object; w.scale = (.812, .34, .064); w.data.materials.append(M['cap']); b = w.modifiers.new('b', 'BEVEL'); b.width = .010; b.segments = 3
bpy.ops.object.select_all(action='DESELECT')

# ---- pots
R = random.Random(12)
def pot(x, y, z, r=.10, h=.165):
    b = MB(); b.lathe((x, y, z), [(r * .66, 0), (r * .70, .004), (r * .95, h * .78), (r * 1.12, h * .79), (r * 1.14, h * .83), (r * 1.13, h), (r * 1.0, h), (r * .97, h * .86), (0, h * .86)], ['terra'] * 7 + ['soil']); b.add('pot'); return z + h * .86
def tin(x, y, z, r, h, a, b_, sq=None):
    b = MB(); rib = []
    for i in range(1, 6): t = .30 + .08 * i; rib += [(r * 1.0, h * (t - .02)), (r * 1.018, h * t)]
    prof = [(r * .99, 0), (r * 1.02, .003), (r * 1.02, .009), (r, .012), (r, h * .24)] + rib + [(r, h * .80), (r, h - .012), (r * 1.03, h - .009), (r * 1.03, h), (r * .97, h), (r * .96, h * .9), (0, h * .9)]
    ms = ['tin', 'tin', 'tin', a] + [b_] * (len(rib) + 1) + [a, 'tin', 'tin', 'tin', 'tin', 'soil']; b.lathe((x, y, z), prof, ms, 48, sq); b.add('tin'); return z + h * .9
def basil(x, y, z, rad, n=520):
    r = random.Random(int(x * 1000)); b = MB(); c = np.array((x, y, z + rad * .75))
    for _ in range(26): d = G(r); d[2] = abs(d[2]) + .3; d /= np.linalg.norm(d); b.tube([(x + d[0] * .02, y + d[1] * .02, z), c + d * rad * .45, c + d * rad * .9], .0022, 'stem', 5, False)
    for _ in range(n):
        d = G(r); d /= np.linalg.norm(d); d[2] = d[2] * .9 + .12; k = r.uniform(.62, 1.04) + .09 * math.sin(d[0] * 9 + d[2] * 7); p = c + d * rad * np.array((1.12, 1.12, .92)) * k; f = d + G(r, .55) + np.array((0, 0, .15)); b.leaf(p, f, (0.01, 0, 1), r.uniform(.020, .036), r.uniform(.014, .022), r.choice(['bas', 'bas', 'bas2']), .35, .9)
    b.add('basil')
def jasmine(x, y, z, reach, lean, n=34, seed=1):
    r = random.Random(seed); b = MB()
    for i in range(n):
        a = r.uniform(0, 6.28); h = r.uniform(.4, 1) * reach; dx = math.cos(a) * .7 * reach + lean * r.uniform(.2, 1.3) * reach; dy = math.sin(a) * .35 * reach; dr = r.uniform(.2, 1.25) * reach; P = []
        for k in range(15): t = k / 14; P.append(np.array((x + dx * t * 1.05, y + dy * t - .02 * t, z + h * 1.5 * t - (h * 1.0 + dr * .8) * t * t)) + G(r, .004))
        for q in P:   # leaves hang over the wall rather than through it
            if q[2] < TOP + .012 and q[1] > D - .06: q[1] = min(q[1], D - .06 - .02 * r.random())
        b.tube(P, lambda t: .0030 * (1 - .6 * t), 'stem', 5, False)
        for k in range(2, 15):
            d = P[k] - P[k - 1]; d /= np.linalg.norm(d); s = np.cross(d, (0, 0, 1)); s /= np.linalg.norm(s) or 1; m = r.choice(['jas', 'jas', 'jas2'])
            for q in (-1, 1):   # small feathered leaves
                base = P[k] + d * r.uniform(-.004, .004); ax = s * q * .9 + d * .5 + G(r, .25); ax /= np.linalg.norm(ax)
                for u in range(3):
                    for q2 in (-1, 1): b.leaf(base + ax * (.010 + u * .010), ax * .6 + np.cross(ax, (0, 0, 1)) * q2 * .8 + G(r, .12), (0, 0, 1), .017, .0085, m, .2, .5)
                b.leaf(base + ax * .038, ax, (0, 0, 1), .025, .011, m, .2, .5)
            if r.random() < (.10 + .32 * (k > 9)):
                c = P[k] + G(r, .012) + np.array((0, -.012, .012)); nrm = np.array((r.gauss(0, .4), -1, r.gauss(.45, .4))); nrm /= np.linalg.norm(nrm); u = np.cross(nrm, (0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(u, nrm); t0 = r.uniform(0, 1.2)
                for j in range(5): t = t0 + j * 2 * math.pi / 5; b.leaf(c, u * math.cos(t) + v * math.sin(t) + nrm * .15, nrm, r.uniform(.017, .021), .0125, 'petal', .05, .5)
    b.add('jasmine')
def geranium(x, y, z, rad, seed):
    r = random.Random(seed); b = MB()
    for i in range(62):
        d = G(r); d[2] = abs(d[2]) * .75 + .1; d /= np.linalg.norm(d); p = np.array((x, y, z)) + d * rad * r.uniform(.55, 1.05) * np.array((1.25, 1, 1)); b.tube([(x, y, z), np.array((x, y, z)) + d * rad * .5 + (0, 0, .02), p], .0022, 'stem', 5, False)
        n = d * .6 + np.array((0, -.35, .75)) + G(r, .2); n /= np.linalg.norm(n); u = np.cross(n, (1, 0, 0)); u /= np.linalg.norm(u); v = np.cross(u, n); R_ = r.uniform(.019, .034); ring = [p + (u * math.cos(t) + v * math.sin(t)) * R_ * (1 + .09 * math.cos(7 * t)) + n * (.006 + .005 * math.cos(7 * t)) for t in np.linspace(.35, 5.93, 22)]
        for a, c in zip(ring, ring[1:]): b.poly([p, a, c], 'ger')
    for i in range(7):
        d = G(r); d[2] = abs(d[2]) + 1.1; d /= np.linalg.norm(d); p = np.array((x, y, z)) + d * rad * r.uniform(1.15, 1.5); b.tube([(x, y, z), p], .0024, 'stem', 5, False)
        for _ in range(30): q = G(r); q /= np.linalg.norm(q); q[2] = abs(q[2]) - .25; b.leaf(p + q * .016, q + G(r, .3), (0, .1, 1), .016, .015, 'red', .2, .6)
    b.add('geranium')
X = lambda px: (px - 1280) / FPX * (D + .13)
Y = D + .13; Z = TOP
z = pot(X(392), Y, Z, .115, .18); jasmine(X(392), Y, z, .30, .32, 38, 3)
z = tin(X(548), Y, Z, .072, .135, 'tin_red', 'tin_cream'); basil(X(548), Y, z, .098)
z = pot(X(652), Y + .02, Z, .072, .11); basil(X(652), Y + .02, z, .07, 330)
z = pot(X(120), Y, Z, .12, .19); geranium(X(120), Y, z, .17, 8)
z = pot(X(2172), Y, Z, .115, .175); geranium(X(2172), Y, z, .165, 5)
z = tin(X(2030), Y, Z, .066, .15, 'tin_blue', 'tin_cream', (1.15, .8)); basil(X(2030), Y, z, .092)
z = pot(X(2400), Y, Z, .12, .19); jasmine(X(2400), Y, z, .30, -.3, 34, 9)
# ---- coffee for whoever is watching the sea
b = MB(); cx, cy = X(1745), Y - .02
b.lathe((cx, cy, Z), [(0, 0), (.118, 0), (.126, .010), (.122, .013), (.114, .006), (0, .006)], 'brass', 56)
rx, ry = cx - .045, cy + .01; b.lathe((rx, ry, Z + .007), [(0, 0), (.034, 0), (.037, .006), (.036, .030), (.024, .062), (.030, .080), (.028, .080), (.022, .062), (0, .060)], ['brass'] * 7 + ['coffee'], 40)
b.tube([(rx - .026, ry, Z + .078), (rx - .075, ry, Z + .098), (rx - .135, ry, Z + .118)], .0055, 'wood', 10)
for dx, dy in ((.030, -.045), (.070, .012), (.026, .055)):
    b.lathe((cx + dx, cy + dy, Z + .007), [(0, 0), (.016, 0), (.018, .010), (.0235, .036), (.0245, .042), (.0225, .042), (.020, .034), (0, .034)], ['china', 'china', 'china', 'rim_blue', 'china', 'china', 'coffee'], 32)
b.add('coffee')

# ---- white plastic chairs, seen from behind
def chair(px, d, turn, m):
    nu, nv = 150, 96; keep = np.zeros((nu, nv), bool)
    for i in range(nu):
        for j in range(nv):
            u, v = (i + .5) / nu * 2 - 1, (j + .5) / nv; edge = 1 - .10 * (1 - v); corner = (max(0, abs(u) - .52) / .48) ** 2.4 + (max(0, v - .70) / .30) ** 2.4 < 1; inside = abs(u) < edge and corner
            slot = False
            for k in range(6): c = (-.625 + k * .25) * (.92 + .10 * v); hw = .072; a, t = .16, .80 - .10 * abs(c) ** 2 * 1.4; dv = max(a + .05 - v, v - (t - .05), 0) / .05; slot |= dv < 1 and abs(u - c) < hw * math.sqrt(max(0, 1 - dv * dv))
            keep[i, j] = inside and not slot
    def P(i, j):
        u, v = i / nu * 2 - 1, j / nv; e = 1 - .10 * (1 - v); return (u * e * .245, -.13 * v + .085 * u * u + .02 * math.sin(v * 3.1), .40 + .47 * v)
    b = MB()
    for i in range(nu):
        for j in range(nv):
            if keep[i, j]: b.poly([P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)], m)
    o = b.add('chair', False); o.data.shade_smooth(); s = o.modifiers.new('s', 'SMOOTH'); s.factor = .5; s.iterations = 6; q = o.modifiers.new('q', 'SOLIDIFY'); q.thickness = .012; q.offset = 0; q2 = o.modifiers.new('q2', 'SUBSURF'); q2.levels = q2.render_levels = 1
    b = MB()
    for q in (-1, 1):
        b.tube([(q * .235, .02, .56), (q * .275, .02, .655), (q * .285, .12, .668), (q * .285, .30, .660), (q * .275, .42, .640), (q * .262, .45, .56), (q * .250, .46, .2)], lambda t: .017 + .008 * math.sin(t * 3), m, 10); b.tube([(q * .225, .05, .5), (q * .25, -.02, .0)], .018, m, 8)
    a = b.add('arms'); x = (px - 1280) / FPX * d
    for k in (o, a): k.location = (x, d, 0); k.rotation_euler = (0, 0, turn)
chair(808, 5.15, .20, 'chair_w'); chair(1905, 5.2, -.26, 'chair_w'); chair(1010, 5.35, -.10, 'chair_b')

# ---- string lights
BULBS = []
def string(d, pts, sag, gap, r):
    b = MB()
    for (a, c), s in zip(zip(pts, pts[1:]), sag):
        L_ = abs(c[0] - a[0]); n = 60; P = []
        for i in range(n + 1): t = i / n; P.append(at(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + 4 * s * t * (1 - t), d))
        b.tube(P, .0042, 'wire', 6)
        k = max(2, round(L_ / gap))
        for i in range(k):
            t = (i + .5) / k; p = np.array(at(a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t + 4 * s * t * (1 - t), d)); sw = R.uniform(-.004, .004)
            b.lathe(p - (0, 0, .034), [(0, .036), (.010, .036), (.0125, .028), (.0135, .004), (.012, 0), (0, 0)], 'sock', 14)
            c0 = p - np.array((sw, 0, .034 + r * .92)); prof = [(0, -r)] + [(r * math.sin(a_), -r * math.cos(a_)) for a_ in np.linspace(.25, 2.5, 12)] + [(.0125, r * .97)]; g = MB(); g.lathe(c0, prof, 'bulb', 24); g.add('bulb')
            q = c0; BULBS.append((1280 + q[0] / d * FPX, HZ - (q[2] - EYE) / d * FPX, r / d * FPX))
    b.add('wire')
string(6.0, [(-90, -44), (1000, -34), (1890, -40), (2660, -30)], [112, 98, 100], 96, .034)
string(9.5, [(-60, 6), (640, -22), (1480, 2), (2100, -26), (2640, 8)], [44, 52, 46, 40], 66, .034)

cam = bpy.data.cameras.new('c'); cam.sensor_width = 36; cam.lens = 36 * FPX / 2560; cam.shift_y = (HZ - 540) / 2560; co = bpy.data.objects.new('c', cam); co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); col.objects.link(co); sc.camera = co
world = bpy.data.worlds.new('w'); sc.world = world; world.use_nodes = True; bg = world.node_tree.nodes['Background']; env = world.node_tree.nodes.new('ShaderNodeTexEnvironment'); world.node_tree.links.new(env.outputs[0], bg.inputs[0])
# more strings hang over the roof behind us: a warm glow on everything facing the camera
WARM = []
for x, y, z_, e_ in ((-3.2, 2.2, 3.7, 34), (0, 1.4, 3.9, 30), (3.2, 2.2, 3.7, 34), (-1.6, 4.4, 3.8, 12), (1.8, 4.4, 3.8, 12)):
    l = bpy.data.lights.new('warm', 'AREA'); l.shape = 'DISK'; l.size = 1.4; l.color = (1, .60, .28); l.energy = 0; o = bpy.data.objects.new('warm', l); o.location = (x, y, z_); o.rotation_euler = (Vector((x * .9, 6, .7)) - Vector((x, y, z_))).to_track_quat('-Z', 'Y').to_euler(); o.visible_camera = False; col.objects.link(o); WARM.append((l, e_))
c = sc.cycles; sc.render.engine = 'CYCLES'; c.use_denoising = True; c.samples = SPP; c.max_bounces = 6; c.sample_clamp_indirect = 5; c.use_adaptive_sampling = False
sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.film_transparent = True; sc.render.use_persistent_data = True; sc.view_settings.view_transform = 'Raw'; im = sc.render.image_settings
try: im.media_type = 'IMAGE'
except Exception: pass
im.file_format = 'OPEN_EXR'; im.color_mode = 'RGBA'; im.color_depth = '16'
EW, EH = 512, 256; el, azz = np.meshgrid((np.arange(EH) + .5) / EH * 180 - 90, (0.5 - (np.arange(EW) + .5) / EW) * 360, indexing='ij'); ah = np.abs(np.degrees(np.arctan2(np.sin(np.radians(azz - 90)), np.cos(np.radians(azz - 90)))))
SK = {'west': np.exp(-(ah / 55) ** 2) * np.clip(1 - el / 22, 0, 1) * (el > 0), 'dome': (el > 0) * (1.0 - .5 * np.exp(-(ah / 80) ** 2))}
for name in ('west', 'dome', 'bulbs'):
    bg.inputs[1].default_value = 0; BULB.outputs[0].default_value = 0
    for l, e_ in WARM: l.energy = 0
    if name in SK:
        i = bpy.data.images.new('s' + name, EW, EH, float_buffer=True); i.colorspace_settings.name = 'Non-Color'; px = np.ones((EH, EW, 4), np.float32); px[..., :3] = SK[name][..., None]; i.pixels.foreach_set(px.ravel()); i.update(); env.image = i; bg.inputs[1].default_value = 1
    else:
        BULB.outputs[0].default_value = 14
        for l, e_ in WARM: l.energy = e_
    f = f'{OUT}/r_{name}.exr'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f, check_existing=False); i.colorspace_settings.name = 'Non-Color'; a = np.empty(W * H * 4, np.float32); i.pixels.foreach_get(a); np.save(f'{OUT}/r_{name}.npy', a.reshape(H, W, 4)[::-1].astype(np.float16)); os.remove(f); print('##', name, flush=True)
np.save(f'{OUT}/bulbs_xy.npy', np.array(BULBS)); print('## bulbs', len(BULBS))

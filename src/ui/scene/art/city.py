"""Builds the view from the roof (Beirut, looking west) in Blender and renders one picture per light source.
paint.py then mixes those pictures into the seven skies of the night. See README.md.
Units are metres. The camera looks along +y; +x is north (right)."""
import bpy, math, random, sys, os, time
import numpy as np
from shapely.geometry import Polygon, LineString, Point
from skimage import measure

OUT = sys.argv[1]; W, H, SPP = int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4])
PASSES = sys.argv[5].split(',')
os.makedirs(OUT, exist_ok=True)
EYE = 36.0            # camera height above the sea
FPX, HORIZON = 1844, 680   # focal length in design pixels (2560 wide); horizon row out of 1080
R = random.Random(961)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
col = scene.collection

# ---------------------------------------------------------------- materials
MATS = {}
def mat(name, rgb=(.5, .5, .5), rough=.8, metal=0, grime=0., bump=0., scale=1., sheen=None):
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*rgb, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if grime:
        tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.9 * scale, .9 * scale, .16 * scale)
        n = nt.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.0; n.inputs['Detail'].default_value = 7; n.inputs['Roughness'].default_value = .65
        oi = nt.nodes.new('ShaderNodeObjectInfo'); add = nt.nodes.new('ShaderNodeVectorMath'); add.operation = 'ADD'
        nt.links.new(tc.outputs['Object'], add.inputs[0]); nt.links.new(oi.outputs['Location'], add.inputs[1])
        nt.links.new(add.outputs[0], mp.inputs['Vector']); nt.links.new(mp.outputs[0], n.inputs['Vector'])
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position = .32; r.color_ramp.elements[1].position = .68
        dark = tuple(c * (1 - grime) for c in rgb)
        r.color_ramp.elements[0].color = (*dark, 1); r.color_ramp.elements[1].color = (*rgb, 1)
        hsv = nt.nodes.new('ShaderNodeHueSaturation'); ml = nt.nodes.new('ShaderNodeMapRange')
        ml.inputs['To Min'].default_value = .72; ml.inputs['To Max'].default_value = 1.18
        nt.links.new(oi.outputs['Random'], ml.inputs['Value']); nt.links.new(ml.outputs[0], hsv.inputs['Value'])
        nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], hsv.inputs['Color']); nt.links.new(hsv.outputs[0], b.inputs['Base Color'])
        if bump:
            bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .1
            nt.links.new(n.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
    MATS[name] = m
    return m

def emit(name, rgb, strength, group):
    """A lamp surface that is only on in its own light pass."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    e = nt.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb, 1); e.inputs[1].default_value = 0
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
    MATS[name] = m; GROUPS.append((group, e.inputs[1], strength)); return m
GROUPS = []   # (pass name, socket, strength when on)

for nm, c in dict(cream=(.60, .52, .40), sand=(.52, .42, .29), white=(.66, .64, .59), grey=(.40, .39, .37), rosy=(.56, .42, .34), lemon=(.60, .52, .30), ochre=(.50, .35, .18)).items():
    mat('w_' + nm, c, .88, grime=.5, bump=.25)
mat('slab', (.56, .53, .48), .85, grime=.45); mat('roof', (.30, .28, .26), .92, grime=.5, scale=.7); mat('dark', (.05, .05, .055), .5)
mat('rail', (.10, .10, .11), .45, .3); mat('frame', (.55, .53, .5), .5); mat('shutter_g', (.05, .16, .11), .6); mat('shutter_b', (.08, .16, .26), .6); mat('shutter_w', (.5, .47, .42), .6)
mat('tank_w', (.70, .70, .68), .45); mat('tank_r', (.42, .09, .05), .5); mat('tank_b', (.08, .20, .42), .5); mat('tank_z', (.42, .43, .45), .35, .6)
mat('dish', (.62, .62, .60), .5); mat('steel', (.35, .35, .36), .4, .7); mat('ac', (.62, .61, .57), .6)
mat('asphalt', (.045, .045, .05), .75); mat('pave', (.36, .33, .29), .85, grime=.3); mat('ground', (.12, .105, .085), .95); mat('cliff', (.36, .28, .19), .95, grime=.55, bump=.8, scale=.3)
mat('trunk', (.20, .15, .10), .95); mat('leaf', (.045, .10, .035), .7); mat('frond', (.05, .11, .035), .55); mat('hull', (.5, .5, .5), .5)
mat('stone', (.55, .40, .23), .9, grime=.4, bump=.4, scale=1.6); mat('lh_b', (.025, .025, .028), .6); mat('lh_w', (.72, .71, .68), .7); mat('car', (.12, .12, .13), .25)
mat('sheet_a', (.72, .70, .68), .9); mat('sheet_b', (.45, .20, .18), .9); mat('sheet_c', (.18, .30, .45), .9); mat('solar', (.02, .03, .07), .15)

def tile_mat():
    m = mat('tile', (.40, .115, .055), .8, grime=.5, scale=2); nt = m.node_tree; b = nt.nodes['Principled BSDF']
    uv = nt.nodes.new('ShaderNodeUVMap'); w = nt.nodes.new('ShaderNodeTexWave'); w.wave_type = 'BANDS'; w.bands_direction = 'X'; w.inputs['Scale'].default_value = 1.1
    w2 = nt.nodes.new('ShaderNodeTexWave'); w2.bands_direction = 'Y'; w2.wave_profile = 'SAW'; w2.inputs['Scale'].default_value = .75
    ad = nt.nodes.new('ShaderNodeMath'); ad.operation = 'ADD'
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .9; bp.inputs['Distance'].default_value = .16
    for t in (w, w2): nt.links.new(uv.outputs[0], t.inputs['Vector'])
    nt.links.new(w.outputs[1], ad.inputs[0]); nt.links.new(w2.outputs[1], ad.inputs[1]); nt.links.new(ad.outputs[0], bp.inputs['Height']); nt.links.new(bp.outputs[0], b.inputs['Normal'])
tile_mat()

def awning(name, a, b_, freq):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']
    uv = nt.nodes.new('ShaderNodeUVMap'); w = nt.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = freq; w.bands_direction = 'X'
    r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'; r.color_ramp.elements[0].color = (*a, 1); r.color_ramp.elements[1].color = (*b_, 1); r.color_ramp.elements[1].position = .5
    nt.links.new(uv.outputs[0], w.inputs['Vector']); nt.links.new(w.outputs[1], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = .95
    tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .45
    nt.links.new(r.outputs[0], tr.inputs[0]); o = nt.nodes['Material Output']
    nt.links.new(b.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], o.inputs[0])
    MATS[name] = m
awning('awn_g', (.05, .22, .12), (.60, .58, .50), .9); awning('awn_o', (.52, .17, .05), (.62, .55, .44), .8); awning('awn_b', (.07, .17, .36), (.60, .60, .58), .9)
awning('awn_c', (.50, .42, .28), (.56, .49, .36), .5); awning('awn_r', (.42, .06, .05), (.60, .56, .48), 1.0)
AWN = ['awn_g', 'awn_o', 'awn_b', 'awn_c', 'awn_c', 'awn_r']

def window_mat(name, near, own=False):
    """Glass that is a lit room when its random number falls in the current pass's range."""
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N = nt.nodes; L = nt.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (.018, .022, .028, 1); b.inputs['Roughness'].default_value = .09
    def math_(op, a, c=None, clamp=False):
        n = N.new('ShaderNodeMath'); n.operation = op; n.use_clamp = clamp
        for i, v in enumerate((a, c)):
            if v is None: continue
            if hasattr(v, 'links'): L.new(v, n.inputs[i])
            else: n.inputs[i].default_value = v
        return n.outputs[0]
    a1 = N.new('ShaderNodeAttribute'); a1.attribute_name = 'r1'; a2 = N.new('ShaderNodeAttribute'); a2.attribute_name = 'r2'
    oi = N.new('ShaderNodeObjectInfo'); uv = N.new('ShaderNodeUVMap'); sx = N.new('ShaderNodeSeparateXYZ'); L.new(uv.outputs[0], sx.inputs[0])
    r1 = a1.outputs['Fac'] if own else math_('FRACT', math_('ADD', a1.outputs['Fac'], oi.outputs['Random'])); r2 = math_('FRACT', math_('ADD', a2.outputs['Fac'], math_('MULTIPLY', oi.outputs['Random'], 7.3)))
    lo = N.new('ShaderNodeValue'); hi = N.new('ShaderNodeValue')
    on = math_('MULTIPLY', math_('GREATER_THAN', r1, lo.outputs[0]), math_('LESS_THAN', r1, hi.outputs[0]))
    ramp = N.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
    stops = [(0, (1, .56, .22)), (.30, (1, .64, .30)), (.52, (1, .50, .17)), (.68, (1, .74, .44)), (.82, (1, .86, .66)), (.92, (.80, .90, 1)), (.95, (.42, .60, 1)), (.965, (1, .36, .14)), (.985, (1, .45, .50))]
    e = ramp.color_ramp.elements; e[0].position, e[0].color = stops[0][0], (*stops[0][1], 1); e[1].position, e[1].color = stops[1][0], (*stops[1][1], 1)
    for p, c in stops[2:]: q = e.new(p); q.color = (*c, 1)
    L.new(r2, ramp.inputs[0])
    v = sx.outputs[1]
    # lamp near the ceiling, darker furniture below, soft curtain folds
    glow = math_('ADD', .30, math_('MULTIPLY', math_('POWER', v, 1.6), .95))
    if near:
        cm = N.new('ShaderNodeCombineXYZ'); L.new(math_('MULTIPLY', sx.outputs[0], 5.0), cm.inputs[0]); L.new(math_('MULTIPLY', r1, 91), cm.inputs[2]); L.new(math_('MULTIPLY', v, .5), cm.inputs[1])
        nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 1.6; nz.inputs['Detail'].default_value = 2; L.new(cm.outputs[0], nz.inputs['Vector'])
        folds = math_('ADD', .55, math_('MULTIPLY', nz.outputs[0], .9))
        cm2 = N.new('ShaderNodeCombineXYZ'); L.new(math_('MULTIPLY', sx.outputs[0], 2.3), cm2.inputs[0]); L.new(math_('MULTIPLY', v, 2.0), cm2.inputs[1]); L.new(math_('MULTIPLY', r1, 57), cm2.inputs[2])
        vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 1.7; vo.distance = 'CHEBYCHEV'; L.new(cm2.outputs[0], vo.inputs['Vector'])
        furn = math_('ADD', .35, math_('MULTIPLY', vo.outputs['Color'], .9))
        curtain = math_('GREATER_THAN', math_('FRACT', math_('MULTIPLY', r2, 13.7)), .45)
        tex = math_('ADD', math_('MULTIPLY', curtain, folds), math_('MULTIPLY', math_('SUBTRACT', 1, curtain), furn))
        glow = math_('MULTIPLY', glow, tex)
    amp = math_('ADD', .35, math_('MULTIPLY', math_('POWER', math_('FRACT', math_('MULTIPLY', r2, 31.7)), 2.0), 1.5))
    st = N.new('ShaderNodeValue'); st.outputs[0].default_value = 0
    s = math_('MULTIPLY', math_('MULTIPLY', math_('MULTIPLY', glow, amp), on), st.outputs[0])
    L.new(ramp.outputs[0], b.inputs['Emission Color']); L.new(s, b.inputs['Emission Strength'])
    MATS[name] = m
    WIN.append((lo.outputs[0], hi.outputs[0], st.outputs[0]))
WIN = []
window_mat('win', True); window_mat('winfar', False); window_mat('winarch', True, True)

emit('lamp', (1, .68, .36), 190, 'street'); emit('lampbig', (1, .60, .27), 26, 'street'); emit('lampcool', (.86, .93, 1), 170, 'street')
emit('head', (1, .93, .80), 120, 'street'); emit('tail', (1, .05, .02), 60, 'street'); emit('beacon', (1, .95, .85), 260, 'street'); emit('red', (1, .04, .02), 70, 'street')
emit('party', (1, .62, .26), 130, 'street'); emit('boat', (1, .86, .60), 170, 'street')
for i, c in enumerate([(1, .25, .35), (1, .75, .25), (.3, .8, 1), (.7, .4, 1)]): emit(f'wheel{i}', c, 34, 'street')

# ---------------------------------------------------------------- mesh building
class MB:
    def __init__(s): s.v, s.f, s.m, s.uv, s.r1, s.r2, s.names = [], [], [], [], [], [], []
    def _m(s, n):
        if n not in s.names: s.names.append(n)
        return s.names.index(n)
    def poly(s, pts, m, uv=None, r=None):
        i = len(s.v); s.v.extend(pts); s.f.append(tuple(range(i, i + len(pts)))); s.m.append(s._m(m))
        s.uv.extend(uv or [(0, 0)] * len(pts)); a, b = r or (0, 0); s.r1.append(a); s.r2.append(b)
    def box(s, x0, x1, y0, y1, z0, z1, m, top=None):
        p = [(x0, y0, z0), (x1, y0, z0), (x1, y1, z0), (x0, y1, z0), (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]
        for q in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)): s.poly([p[k] for k in q], m)
        s.poly([p[k] for k in (4, 5, 6, 7)], top or m); s.poly([p[k] for k in (3, 2, 1, 0)], m)
    def cyl(s, c, r0, r1, h, m, n=12, axis='z', caps=True):
        cx, cy, cz = c; ring = []
        for rr, t in ((r0, 0), (r1, h)):
            for k in range(n):
                a = 2 * math.pi * k / n; u, v = rr * math.cos(a), rr * math.sin(a)
                ring.append({'z': (cx + u, cy + v, cz + t), 'x': (cx + t, cy + u, cz + v), 'y': (cx + u, cy + t, cz - v)}[axis])
        for k in range(n): j = (k + 1) % n; s.poly([ring[k], ring[j], ring[n + j], ring[n + k]], m)
        if caps: s.poly(ring[n:], m); s.poly(ring[:n][::-1], m)
    def tube(s, a, b, r, m, n=5):
        a, b = np.array(a, float), np.array(b, float); d = b - a; d /= (np.linalg.norm(d) or 1)
        u = np.cross(d, (0, 0, 1) if abs(d[2]) < .9 else (1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); ring = []
        for p in (a, b):
            for k in range(n): t = 2 * math.pi * k / n; ring.append(tuple(p + r * (math.cos(t) * u + math.sin(t) * w)))
        for k in range(n): j = (k + 1) % n; s.poly([ring[k], ring[j], ring[n + j], ring[n + k]], m)
    def ball(s, c, r, m, seg=8, rings=5, squash=1):
        P = [[(c[0] + r * math.sin(math.pi * i / rings) * math.cos(2 * math.pi * j / seg), c[1] + r * math.sin(math.pi * i / rings) * math.sin(2 * math.pi * j / seg), c[2] + squash * r * math.cos(math.pi * i / rings)) for j in range(seg)] for i in range(rings + 1)]
        for i in range(rings):
            for j in range(seg): k = (j + 1) % seg; s.poly([P[i][j], P[i + 1][j], P[i + 1][k], P[i][k]], m)
    def window(s, face, x0, x1, z0, z1, off, m='win', rng=R):
        """face: 'f' front at y=off, 'l' left side at x=off, 'r' right side at x=off (x0..x1 run along the wall)."""
        uv = [(0, 0), (1, 0), (1, 1), (0, 1)]; r = (rng.random(), rng.random())
        P = {'f': lambda u, z: (u, off, z), 'l': lambda u, z: (off, u, z), 'r': lambda u, z: (off, u, z)}[face]
        pts = [P(x0, z0), P(x1, z0), P(x1, z1), P(x0, z1)]
        s.poly(pts if face != 'l' else pts[::-1], m, uv if face != 'l' else uv[::-1], r)
    def mesh(s, name):
        me = bpy.data.meshes.new(name); me.from_pydata(s.v, [], s.f); me.update()
        for n in s.names: me.materials.append(MATS[n])
        me.polygons.foreach_set('material_index', s.m)
        for k, d in (('r1', s.r1), ('r2', s.r2)): me.attributes.new(k, 'FLOAT', 'FACE').data.foreach_set('value', d)
        u = me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv', np.array(s.uv, dtype=np.float32).ravel())
        return me
    def add(s, name, loc=(0, 0, 0), rot=0, scale=1): return place(s.mesh(name), loc, rot, scale)

def place(me, loc=(0, 0, 0), rot=0, scale=1):
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.rotation_euler = (0, 0, rot); o.scale = (scale,) * 3 if not isinstance(scale, tuple) else scale
    col.objects.link(o); return o

# ---------------------------------------------------------------- buildings
FH = 3.15
def rooftop_clutter(b, x0, x1, y0, y1, z, rng, party=False):
    b.box(x0, x1, y0, y0 + .22, z, z + 1.0, 'slab'); b.box(x0, x1, y1 - .22, y1, z, z + 1.0, 'slab')
    b.box(x0, x0 + .22, y0, y1, z, z + 1.0, 'slab'); b.box(x1 - .22, x1, y0, y1, z, z + 1.0, 'slab')
    w, d = x1 - x0, y1 - y0
    sx = x0 + rng.uniform(.35, .6) * w; sy = y0 + d * .55
    b.box(sx - 1.9, sx + 1.9, sy, sy + 4, z, z + 2.9, rng.choice(['w_grey', 'w_cream', 'w_white']), 'roof'); b.box(sx - 2.1, sx + 2.1, sy - .3, sy + 4.2, z + 2.9, z + 3.08, 'slab')
    b.box(sx - .5, sx + .5, sy - .04, sy, z, z + 2.1, 'dark'); b.box(sx - .12, sx + .12, sy - .12, sy - .03, z + 2.3, z + 2.45, 'lamp')
    for _ in range(rng.randint(3, 6)):   # water tanks on their stands
        tx, ty = rng.uniform(x0 + 1.2, x1 - 2.6), rng.uniform(y0 + 1, y1 - 2.2)
        if abs(tx - sx) < 3 and rng.random() < .6: h = z + 3.08; tx = sx + rng.uniform(-1.2, .8); ty = sy + rng.uniform(.8, 2.6)
        else:
            h = z + rng.choice([.5, .9, 1.4])
            for ox in (-.5, .5):
                for oy in (-.45, .45): b.box(tx + ox - .04, tx + ox + .04, ty + oy - .04, ty + oy + .04, z, h, 'steel')
        k = rng.random()
        if k < .55: b.cyl((tx, ty, h), .62, .62, 1.25, rng.choice(['tank_w', 'tank_w', 'tank_b', 'tank_r']), 14); b.cyl((tx, ty, h + 1.25), .62, .2, .22, 'tank_w', 14)
        elif k < .8: b.cyl((tx - .85, ty, h + .55), .55, .55, 1.7, 'tank_z', 12, 'x')
        else: b.box(tx - .7, tx + .7, ty - .6, ty + .6, h, h + 1.2, 'tank_z')
    for _ in range(rng.randint(2, 6)):   # satellite dishes, all looking south and up
        px, py = rng.uniform(x0 + .5, x1 - .5), rng.choice([y0 + .3, rng.uniform(y0 + .5, y1 - .5)]); base = z + rng.choice([1.0, 1.4]); r = rng.uniform(.38, .72)
        b.tube((px, py, z), (px, py, base), .035, 'steel')
        n = np.array((-.72, rng.uniform(-.45, -.1), .55)); n /= np.linalg.norm(n); u = np.cross(n, (0, 0, 1)); u /= np.linalg.norm(u); v = np.cross(u, n); c = np.array((px, py, base + .35))
        rings = [[tuple(c + n * (.28 * r * t * t - .1) + r * t * (math.cos(a) * u + math.sin(a) * v)) for a in np.linspace(0, 2 * math.pi, 14, endpoint=False)] for t in (.05, .55, 1)]
        for q in range(2):
            for k in range(14): j = (k + 1) % 14; b.poly([rings[q][k], rings[q][j], rings[q + 1][j], rings[q + 1][k]], 'dish')
        b.tube(tuple(c - .8 * r * v), tuple(c + n * r * .95), .018, 'steel', 4)
    for _ in range(rng.randint(1, 3)):   # antennas
        px, py = rng.uniform(x0 + 1, x1 - 1), rng.uniform(y0 + 1, y1 - 1); h = rng.uniform(2.5, 5)
        b.tube((px, py, z), (px, py, z + h), .03, 'steel', 4)
        for q in range(5): b.tube((px - .5 + .06 * q, py, z + h - .15 - q * .22), (px + .5 - .06 * q, py, z + h - .15 - q * .22), .014, 'steel', 3)
    if rng.random() < .5:                # solar water heater
        px, py = rng.uniform(x0 + 1, x1 - 3), y0 + rng.uniform(1.2, 3)
        b.poly([(px, py, z + .3), (px + 2, py, z + .3), (px + 2, py + 1.3, z + 1.5), (px, py + 1.3, z + 1.5)], 'solar'); b.cyl((px, py + 1.4, z + 1.6), .27, .27, 2, 'tank_w', 10, 'x')
    if rng.random() < .55:               # washing on the line
        px, py = rng.uniform(x0 + 1, max(x0 + 1.1, x1 - 6)), rng.uniform(y0 + 1, y1 - 1)
        for q in range(rng.randint(3, 6)): b.box(px + q * .95, px + q * .95 + .8, py, py + .02, z + rng.uniform(.7, 1.0), z + 1.9, rng.choice(['sheet_a', 'sheet_a', 'sheet_b', 'sheet_c']))
        b.tube((px - .4, py, z + 1.9), (px + 6, py, z + 1.9), .01, 'dark', 3)
    if party:                            # someone else's rooftop party
        mx, my = (x0 + x1) / 2, y0 + d * .42; b.tube((mx, my, z), (mx, my, z + 3.9), .05, 'steel')
        for q in range(9):               # strings of bulbs from a pole down to the edges, like a tent
            a = 2 * math.pi * q / 9 + .3; ex = max(x0 + .3, min(x1 - .3, mx + math.cos(a) * w)); ey = max(y0 + .3, min(y1 - .3, my + math.sin(a) * d)); n_ = max(5, int(math.hypot(ex - mx, ey - my) / 1.05))
            for k in range(1, n_ + 1): t = k / n_; b.ball((mx + (ex - mx) * t, my + (ey - my) * t, z + 3.8 - 2.4 * t - 1.5 * t * (1 - t)), .062, 'party', 6, 4)

def apartment(rng, w, d, n, style, step=1, party=False, near=True):
    b = MB(); wall = rng.choice(['w_cream', 'w_sand', 'w_white', 'w_grey', 'w_rosy', 'w_lemon', 'w_cream', 'w_white']); shut = rng.choice(['shutter_g', 'shutter_b', 'shutter_w', 'shutter_w'])
    win = 'win' if near else 'winfar'
    x0, x1, y0 = -w / 2, w / 2, 0.; deep = rng.uniform(1.25, 1.7)
    zb = -14
    b.box(x0, x1, y0, d, zb, 0, wall)
    ground = z = 0
    for k in range(n):
        if step and k >= n - step and k > 2:   # setbacks: the stepped top floors
            if k == n - step or rng.random() < .5:
                inset = rng.uniform(1.4, 2.6); nx0, nx1, ny0 = x0 + inset * rng.choice([0, 1]), x1 - inset * rng.choice([.4, 1]), y0 + rng.uniform(1.8, 2.8)
                b.box(x0, x1, y0, d, z - .15, z, 'slab', 'roof'); b.box(x0, x1, y0, y0 + .12, z, z + .95, 'slab')
                b.box(x0, x0 + .12, y0, d, z, z + .95, 'slab'); b.box(x1 - .12, x1, y0, d, z, z + .95, 'slab')
                if rng.random() < .7:
                    for q in range(rng.randint(2, 5)): b.ball((rng.uniform(x0 + .5, x1 - .5), y0 + .6, z + 1.1), rng.uniform(.3, .6), 'leaf', 7, 5)
                x0, x1, y0 = nx0, nx1, ny0
        b.box(x0, x1, y0, d, z, z + FH, wall)
        ww = x1 - x0; nb = max(2, round(ww / 3.7)); bw = ww / nb
        full = style in ('slab', 'solid')
        if full: b.box(x0 - .02, x1 + .02, y0 - deep, y0, z - .16, z + .04, 'slab')
        else: b.box(x0 - .06, x1 + .06, y0 - .1, y0, z - .14, z + .02, 'slab')
        if style == 'glass': b.box(x0 - .25, x1 + .25, y0 - .5, y0, z - .22, z + .06, 'slab')
        for i in range(nb):
            a = x0 + i * bw; c = a + bw / 2; has = full or (style == 'mix' and (i + (nb % 2)) % 2 == 0)
            if style == 'glass':
                b.window('f', a + .12, a + bw / 2 - .04, z + .35, z + FH - .4, y0 - .03, win, rng); b.window('f', a + bw / 2 + .04, a + bw - .12, z + .35, z + FH - .4, y0 - .03, win, rng); continue
            if has:
                hw = min(bw * .36, 1.3); b.box(c - hw - .09, c + hw + .09, y0 - .05, y0, z + .05, z + 2.45, 'frame'); b.window('f', c - hw, c - .03, z + .1, z + 2.36, y0 - .07, win, rng); b.window('f', c + .03, c + hw, z + .1, z + 2.36, y0 - .07, win, rng)
                if near: 
                    for q in (-1, 1):
                        if rng.random() < .45: e = c + q * (hw + .5); b.box(e - .42, e + .42, y0 - .1, y0, z + .1, z + 2.4, shut)
            else:
                hw = rng.choice([.55, .7, .9]); b.box(c - hw - .1, c + hw + .1, y0 - .09, y0, z + .92, z + 2.45, 'frame'); b.window('f', c - hw, c + hw, z + 1.0, z + 2.38, y0 - .11, win, rng)
                if near and rng.random() < .6:
                    for q in (-1, 1): e = c + q * (hw + .36); b.box(e - .3, e + .3, y0 - .13, y0, z + .95, z + 2.42, shut)
                if near and rng.random() < .3: b.box(c - .42, c + .42, y0 - .42, y0, z + .15, z + .75, 'ac')
            if style == 'mix' and has: b.box(a + .15, a + bw - .15, y0 - deep, y0, z - .14, z + .04, 'slab')
            if has:
                l, r_ = (a, a + bw) if full else (a + .15, a + bw - .15); yy = y0 - deep
                if style == 'solid': b.box(l, r_, yy, yy + .1, z, z + .95, wall if i % 2 else 'slab')
                else:
                    b.box(l, r_, yy, yy + .06, z + .98, z + 1.04, 'rail')
                    if near:
                        k_ = int((r_ - l) / .17)
                        for q in range(k_ + 1): xx = l + (r_ - l) * q / k_; b.box(xx - .012, xx + .012, yy + .02, yy + .04, z + .04, z + .98, 'rail')
                    else: b.box(l, r_, yy + .02, yy + .04, z + .1, z + .9, 'rail')
                if full and i and i % 2 == 0: b.box(a - .08, a + .08, yy + .1, y0, z, z + FH - .16, wall)
                q = rng.random()
                if q < .40:   # the canvas balcony curtain every Beirut building has
                    m = rng.choice(AWN) if rng.random() < .35 else AWN[(n * 3 + int(w)) % len(AWN)]; lo = z + rng.choice([.9, 1.2, 1.7, 2.1]); hi = z + FH - .18; seg = 14; l2 = l if rng.random() < .7 else c - rng.uniform(-.4, .4)
                    for t in range(seg):
                        u0, u1 = t / seg, (t + 1) / seg; f = lambda u: yy - .03 - .07 * math.sin(u * 26 + i)
                        b.poly([(l2 + (r_ - l2) * u0, f(u0) - .12, lo), (l2 + (r_ - l2) * u1, f(u1) - .12, lo), (l2 + (r_ - l2) * u1, f(u1), hi), (l2 + (r_ - l2) * u0, f(u0), hi)], m, [(u0 * (r_ - l2), 0), (u1 * (r_ - l2), 0), (u1 * (r_ - l2), 1), (u0 * (r_ - l2), 1)])
                elif q < .62 and near:   # plants
                    for _ in range(rng.randint(1, 4)): b.ball((rng.uniform(l + .3, r_ - .3), yy + .32, z + .75), rng.uniform(.2, .42), 'leaf', 7, 5)
        for face, xx in (('l', x0), ('r', x1)):   # the side walls
            ns = max(2, int((d - y0) / 3.8))
            for i in range(ns):
                yy = y0 + (i + .5) * (d - y0) / ns; hw = rng.choice([.5, .65, .85]); s_ = -1 if face == 'l' else 1
                if rng.random() < .16: continue
                b.box(min(xx, xx + s_ * .07), max(xx, xx + s_ * .07), yy - hw - .1, yy + hw + .1, z + .92, z + 2.42, 'frame'); b.window(face, yy - hw, yy + hw, z + 1.0, z + 2.35, xx + s_ * .09, win, rng)
                if near and rng.random() < .25: b.box(min(xx, xx + s_ * .4), max(xx, xx + s_ * .4), yy - .42, yy + .42, z + .15, z + .75, 'ac')
        z += FH
    b.box(x0 - .1, x1 + .1, y0 - .15, d + .05, z - .12, z + .06, 'slab', 'roof')
    rooftop_clutter(b, x0, x1, y0, d, z + .06, rng, party)
    return b

def arch_pts(cx, z0, w, h, n=12):
    """A pointed-round Lebanese window: straight sides, then an arc."""
    r = w / 2; s = z0 + h - r * 1.18
    return [(cx - r, z0), (cx + r, z0)] + [(cx + r * math.cos(t), s + 1.18 * r * math.sin(t)) for t in np.linspace(0, math.pi, n)]

def old_house(rng, w=15, d=13, h=8.4, upper=1):
    """Sandstone house, red tile roof, three arches in the middle."""
    b = MB(); wall = rng.choice(['stone', 'stone', 'w_ochre', 'w_rosy']); shut = rng.choice(['shutter_g', 'shutter_b'])
    b.box(-w / 2, w / 2, 0, d, -14, h, wall); b.box(-w / 2 - .12, w / 2 + .12, -.12, d + .12, h / 2 - .12, h / 2 + .1, 'slab'); b.box(-w / 2 - .3, w / 2 + .3, -.3, d + .3, h - .28, h, 'slab')
    e = .75; X, Y0, Y1 = w / 2 + e, -e, d + e; top = h + 3.5; rx = max(.2, (w - d) / 2 + .2); my = d / 2
    A, B_, C, D = (-X, Y0, h), (X, Y0, h), (X, Y1, h), (-X, Y1, h); P, Q = (-rx, my, top), (rx, my, top)
    b.poly([A, B_, Q, P], 'tile', [(-X, 0), (X, 0), (rx, 8), (-rx, 8)]); b.poly([B_, C, Q], 'tile', [(Y0, 0), (Y1, 0), (my, 8)]); b.poly([C, D, P, Q], 'tile', [(X, 0), (-X, 0), (-rx, 8), (rx, 8)]); b.poly([D, A, P], 'tile', [(Y1, 0), (Y0, 0), (my, 8)]); b.poly([D, C, B_, A], 'slab')
    b.tube(P, Q, .16, 'tile', 6)
    for c, q in ((A, P), (B_, Q)): b.tube(c, q, .14, 'tile', 6)
    for lv in range(2):
        z = .45 + lv * h / 2; f = -.03; hh = h / 2 - .95
        aw = 1.35; pan = [(-2.45, z - .05), (2.45, z - .05), (2.45, z + hh + .28), (-2.45, z + hh + .28)]
        b.poly([(x, f - .02, zz) for x, zz in pan], 'slab')
        r = (.02 + .20 * (1 - lv), .05)   # the arches are always among the first lights on
        for cx in (-1.52, 0, 1.52):
            p = arch_pts(cx, z, aw, hh); b.poly([(x, f - .05, zz) for x, zz in p], 'winarch', [((x - cx) / aw + .5, (zz - z) / hh) for x, zz in p], r)
            for q in range(2, len(p) - 1): b.tube((p[q][0], f - .1, p[q][1]), (p[q + 1][0], f - .1, p[q + 1][1]), .07, 'slab', 5)
            b.tube((cx, f - .09, z), (cx, f - .09, z + hh - .1), .03, 'frame', 4); b.tube((cx - aw / 2, f - .09, z + hh * .6), (cx + aw / 2, f - .09, z + hh * .6), .03, 'frame', 4)
        for cx in (-2.28, -.76, .76, 2.28): b.cyl((cx, f - .16, z), .085, .075, hh * .62, 'lh_w', 8); b.box(cx - .15, cx + .15, f - .3, f, z + hh * .62, z + hh * .62 + .14, 'lh_w')
        for cx in (-w / 2 + 1.7, -w / 2 + 3.6, w / 2 - 3.6, w / 2 - 1.7):
            if abs(cx) < 3: continue
            b.box(cx - .55, cx + .55, f - .06, 0, z + .25, z + hh * .86, 'frame'); b.window('f', cx - .46, cx + .46, z + .33, z + hh * .82, f - .09, 'win', rng)
            for q in (-1, 1): b.box(cx + q * .85 - .28, cx + q * .85 + .28, f - .12, 0, z + .28, z + hh * .85, shut)
        if lv:
            b.box(-3, 3, -1.25, 0, h / 2 - .1, h / 2 + .1, 'slab'); b.box(-3, 3, -1.25, -1.2, h / 2 + 1.0, h / 2 + 1.05, 'rail')
            for q in range(41): xx = -3 + 6 * q / 40; b.box(xx - .012, xx + .012, -1.24, -1.21, h / 2 + .1, h / 2 + 1.0, 'rail')
        for face, xx in (('l', -w / 2), ('r', w / 2)):
            s_ = -1 if face == 'l' else 1
            for yy in (2.5, 6.5, 10.5): b.box(min(xx, xx + s_ * .07), max(xx, xx + s_ * .07), yy - .6, yy + .6, z + .25, z + hh * .86, 'frame'); b.window(face, yy - .5, yy + .5, z + .33, z + hh * .82, xx + s_ * .09, 'win', rng)
    return b

# ---------------------------------------------------------------- land, sea wall, road
COAST = [(-1600, 560), (-900, 470), (-520, 372), (-300, 318), (-170, 262), (-60, 238), (20, 232), (74, 238), (108, 262), (126, 310), (134, 390), (142, 500), (176, 640), (226, 790), (300, 940), (420, 1080), (640, 1190), (1000, 1260), (2400, 1300)]
line = LineString(COAST)
def smooth(pts, n=4):
    for _ in range(n):
        q = [pts[0]]
        for a, b in zip(pts, pts[1:]): q += [(a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75)]
        pts = q + [pts[-1]]
    return pts
COAST = smooth(COAST, 3); line = LineString(COAST)
land = Polygon(COAST + [(2400, -60), (-1600, -60)]).buffer(0)
rn = random.Random(5)
def slab_from(poly, z0, z1, side, top, jag=0):
    b = MB()
    for g in (poly.geoms if hasattr(poly, 'geoms') else [poly]):
        c = list(g.exterior.coords)[:-1]
        if not g.exterior.is_ccw: c = c[::-1]
        b.poly([(x, y, z1) for x, y in c], top)
        for i in range(len(c)):
            (x, y), (u, v) = c[i], c[(i + 1) % len(c)]; b.poly([(x, y, z0), (u, v, z0), (u, v, z1), (x, y, z1)], side)
    return b
slab_from(land, -4, 9, 'cliff', 'pave').add('land')
for k, (off, z) in enumerate([(26, 9.6), (150, 14), (260, 20), (380, 28), (520, 36)]):
    p = land.buffer(-off)
    if k >= 1: p = p.intersection(Polygon([(150, 330), (2400, 330), (2400, 1300), (150, 1300)]))
    if not p.is_empty: slab_from(p, 5, z, 'cliff', 'ground').add(f'hill{k}')
def offset(d): 
    g = line.offset_curve(-d); return g if g.length else line
road = Polygon(list(offset(9).coords) + list(offset(23).coords)[::-1]).buffer(0); slab_from(road, 8.5, 9.08, 'pave', 'asphalt').add('road')

def along(d, step, lo, hi):
    g = offset(d); L_ = g.length; s = 0
    while s < L_:
        p = g.interpolate(s); q = g.interpolate(min(L_, s + 1))
        if lo < p.x < hi: yield p.x, p.y, math.atan2(q.y - p.y, q.x - p.x), s
        s += step

# sea-side railing
b = MB()
pr = None
for x, y, a, s in along(1.0, 2.4, -520, 600):
    b.box(x - .05, x + .05, y - .05, y + .05, 9, 10.05, 'tank_w')
    if pr:
        for h in (9.4, 9.75, 10.05): b.tube((*pr, h), (x, y, h), .035, 'tank_w', 4)
    pr = (x, y)
b.add('railing')
# street lamps on both sides of the road
def lamp_mesh(m='lamp'):
    b = MB(); b.cyl((0, 0, 0), .11, .06, 8.2, 'steel', 7); b.tube((0, 0, 8.1), (0, 1.7, 8.5), .05, 'steel'); b.box(-.17, .17, 1.2, 2.0, 8.42, 8.56, 'steel'); b.ball((0, 1.62, 8.32), .27, m, 8, 5); return b.mesh('lamp' + m)
LM = lamp_mesh()
for x, y, a, s in along(6.6, 14.5, -900, 900): place(LM, (x, y, 9), a + math.pi)
for x, y, a, s in along(25, 20, -900, 900): place(LM, (x, y, 9), a)

# ---------------------------------------------------------------- palms and trees
def palm(rng, h):
    b = MB(); lean = rng.uniform(-.7, .7); segs = 9; prev = (0, 0, 0)
    for i in range(1, segs + 1): t = i / segs; p = (lean * t * t, .2 * t, h * t); b.tube(prev, p, .24 - .08 * t + (.05 if i % 2 else 0), 'trunk', 8); prev = p
    top = np.array(prev)
    b.ball(tuple(top - (0, 0, .35)), .45, 'trunk', 8, 5)
    for i in range(30):
        a = i * 2.39996 + rng.uniform(-.2, .2); up = rng.uniform(-.35, 1.15); L_ = rng.uniform(2.9, 3.9); d = np.array((math.cos(a), math.sin(a), 0)); side = np.array((-d[1], d[0], 0)); P = []
        n = 13
        for k in range(n + 1): t = k / n; P.append(top + d * L_ * (t * math.cos(up * .6)) + np.array((0, 0, L_ * (up * .75 * t - 1.05 * t * t))))
        for k in range(n):
            b.tube(tuple(P[k]), tuple(P[k + 1]), .03, 'frond', 3); t = (k + .5) / n; ll = .95 * math.sin(math.pi * min(1, t * .85 + .12)) ** .7; fwd = P[k + 1] - P[k]
            for s_ in (-1, 1):
                for off in (0, .5):
                    r = P[k] + fwd * off; tip = r + side * s_ * ll * .75 + fwd * 1.5 + np.array((0, 0, -.42 * ll)); b.poly([tuple(r), tuple(r + fwd * .34), tuple(tip)], 'frond')
    return b.mesh('palm')
PALMS = [palm(random.Random(i), h) for i, h in enumerate((12, 14.5, 16, 13))]
k = 0
for x, y, a, s in along(5.0, 10.5, -900, 900):
    k += 1
    if k % 2: place(R.choice(PALMS), (x + R.uniform(-.6, .6), y + R.uniform(-.4, .4), 9), R.uniform(0, 6), R.uniform(.85, 1.12))
def tree(rng, pine=False):
    b = MB(); h = rng.uniform(4, 6) if not pine else rng.uniform(9, 12); b.tube((0, 0, -3), (0, 0, h), .2, 'trunk', 6)
    for _ in range(22):
        a, r = rng.uniform(0, 6.3), rng.uniform(0, 2.4 if not pine else 3.4); c = np.array((r * math.cos(a), r * math.sin(a), h + (rng.uniform(-1.2, 1.6) if not pine else rng.uniform(-.2, .8)))); rr = rng.uniform(.7, 1.25)
        b.ball(tuple(c), rr * .7, 'leaf', 6, 4, .8 if not pine else .5)
        for _ in range(110):
            n = np.array((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, .7 if not pine else .45))); n /= np.linalg.norm(n); q = c + n * rr * rng.uniform(.75, 1.1); u = np.array((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))); u /= np.linalg.norm(u); v = np.cross(u, n); v /= (np.linalg.norm(v) or 1); l = .16
            b.poly([tuple(q - u * l), tuple(q + v * l * .6), tuple(q + u * l), tuple(q - v * l * .6)], 'leaf')
    return b.mesh('tree')
TREES = [tree(random.Random(40 + i), i > 2) for i in range(5)]

# ---------------------------------------------------------------- where the buildings stand: x, distance, ground height, width, depth, floors, style, turn
NEAR = [
    # left: tall blocks stepping down towards the sea
    (-86, 92, 14, 24, 16, 13, 'slab', .10), (-51.5, 100, 14, 19, 16, 11, 'slab', -.10), (-72, 150, 12, 21, 17, 15, 'mix', -.06), (-104, 170, 12, 26, 18, 18, 'glass', .02),
    (-60, 196, 10, 17, 15, 11, 'solid', -.12), (-88, 214, 10, 20, 16, 14, 'slab', -.05), (-128, 235, 10, 24, 16, 16, 'mix', .0), (-160, 210, 10, 26, 16, 12, 'slab', .05), (-118, 118, 14, 22, 16, 11, 'mix', .12),
    (-41, 142, 12, 15, 14, 6, 'mix', -.05), (-43, 172, 10, 14, 13, 7, 'slab', -.15),
    # right
    (63, 96, 14, 21, 16, 9, 'mix', .12), (92, 104, 14, 24, 16, 12, 'slab', .02), (60, 146, 10, 18, 15, 3, 'slab', .16), (92, 172, 10, 21, 16, 7, 'solid', .10), (112, 200, 10, 22, 16, 12, 'mix', .16), (120, 146, 12, 24, 16, 13, 'slab', .05), (150, 178, 12, 26, 16, 15, 'glass', .1), (146, 236, 10, 20, 16, 11, 'slab', .3), (68, 190, 8, 16, 13, 3, 'mix', .1),
    # centre: low roofs only, the sea stays open
    (-22, 118, 9, 17, 14, 2, 'mix', .06), (4, 112, 8.5, 18, 14, 2, 'solid', -.03), (26, 122, 9, 16, 14, 2, 'mix', .08), (-9, 146, 5.5, 16, 14, 2, 'mix', -.05), (15, 150, 6.5, 17, 14, 2, 'mix', .02), (-30, 172, 4.6, 16, 13, 2, 'mix', .1), (-4, 176, 3.2, 18, 12, 2, 'solid', 0), (24, 178, 3.6, 15, 12, 2, 'mix', .1),
]
for i, (x, y, z, w, d, n, st, t) in enumerate(NEAR):
    apartment(random.Random(100 + i), w, d, n, st, step=(0 if n < 4 else 1 + i % 3), party=i in (1, 13, 21)).add(f'b{i}', (x, y, z), t)
HOUSES = [(-26, 84, 20.8, 15, 13, 8.2, .16), (38, 99, 18.6, 15.5, 13, 8.4, -.14), (-33, 204, 9.4, 14, 12, 7.6, .05), (47, 172, 9.0, 15, 12, 7.4, .12)]
for i, (x, y, z, w, d, h, t) in enumerate(HOUSES): old_house(random.Random(300 + i), w, d, h).add(f'h{i}', (x, y, z), t)
for i in range(46):
    x, y = R.uniform(-150, 160), R.uniform(80, 205)
    if -30 < x < 40 and y > 105: continue
    if any(abs(x - b_[0]) < b_[3] / 2 + 1.5 and -2.5 < y - b_[1] < b_[4] + 1.5 for b_ in NEAR + [(h[0], h[1], h[2], h[3], h[4]) for h in HOUSES]): continue
    place(R.choice(TREES), (x, y, 12 if y < 150 else 9), R.uniform(0, 6), R.uniform(.8, 1.25))
# warm light from the streets between the buildings
b = MB()
for (x, y, z) in [(-36, 96, 21), (-12, 100, 17), (14, 96, 16), (48, 92, 21), (78, 98, 22), (-70, 96, 22), (-52, 134, 20), (-30, 138, 16), (46, 134, 18), (76, 136, 20), (-66, 180, 18), (-46, 190, 16), (70, 184, 17), (100, 190, 17), (4, 142, 14), (-16, 168, 13), (34, 168, 13), (10, 180, 12), (134, 200, 18), (-110, 200, 18), (-140, 200, 18), (110, 130, 22), (-100, 130, 22)]: b.ball((x, y, z), .55, 'lampbig', 8, 6)
b.add('streets').visible_camera = False

# the headland to the north: hundreds of simpler blocks on rising ground
rf = random.Random(77); FAR = []
def far_block(rng, w, d, n):
    b = MB(); wall = rng.choice(['w_cream', 'w_sand', 'w_white', 'w_grey', 'w_rosy', 'w_white']); h = n * FH
    b.box(-w / 2, w / 2, 0, d, -14, h, wall, 'roof')
    if rng.random() < .6: b.box(-w / 2 + 2, w / 2 - rng.uniform(1, 5), 2.5, d - 1, h, h + FH * rng.choice([1, 1, 2]), wall, 'roof')
    b.box(-1.6, 1.6, d * .5, d * .5 + 4, h, h + 5.5, wall, 'roof')
    for _ in range(4): b.cyl((rng.uniform(-w / 2 + 1, w / 2 - 1), rng.uniform(1, d - 1), h), .7, .7, rng.uniform(1.6, 2.6), 'tank_w', 8)
    nb = max(3, round(w / 3.4))
    for k in range(n):
        z = k * FH; b.box(-w / 2, w / 2, -1.0, 0, z - .1, z + .1, 'slab'); 
        if k % 1 == 0: b.box(-w / 2, w / 2, -1.0, -.94, z, z + .9, 'slab')
        for i in range(nb): a = -w / 2 + (i + .5) * w / nb; b.window('f', a - .85, a + .85, z + .95, z + 2.4, -.04, 'winfar', rng)
        for i in range(max(2, int(d / 4))):
            yy = 2 + i * 4
            for f, xx in (('l', -w / 2 - .04), ('r', w / 2 + .04)): b.window(f, yy - .7, yy + .7, z + .95, z + 2.4, xx, 'winfar', rng)
    return b.mesh('far')
KIT = [far_block(random.Random(900 + i), 13 + (i * 5) % 12, 12 + (i * 3) % 6, 4 + (i * 7) % 10) for i in range(16)]
inner = land.buffer(-34); tries = 0; spots = []
while len(spots) < 330 and tries < 30000:
    tries += 1; x, y = rf.uniform(110, 1500), rf.uniform(262, 1290)
    p = Point(x, y)
    if not inner.contains(p) or any((x - u) ** 2 + (y - v) ** 2 < 23 ** 2 for u, v in spots): continue
    if y < 260 and x < 170: continue
    if abs(x / y - .4145) < .030 and y < 760: continue   # keep the lighthouse in view
    spots.append((x, y))
for x, y in spots:
    e = land.exterior.distance(Point(x, y)); z = 9 + min(27, max(0, (e - 60) * .065)); hh = 1 if e > 80 else .8
    place(rf.choice(KIT), (x, y, z), rf.uniform(-.25, .35) + .35, (1, 1, rf.uniform(.75, 1.25) * hh))
tries = 0; left = []
while len(left) < 60 and tries < 6000:   # and a few on the southern shore, for very wide screens
    tries += 1; x, y = rf.uniform(-1500, -190), rf.uniform(230, 520)
    if inner.contains(Point(x, y)) and all((x - u) ** 2 + (y - v) ** 2 > 24 ** 2 for u, v in left): left.append((x, y)); place(rf.choice(KIT), (x, y, 9), rf.uniform(-.2, .2), (1, 1, rf.uniform(.8, 1.3)))

# lighthouse: the striped tower at Manara
b = MB(); hh = 52; n = 9
for i in range(n): b.cyl((0, 0, i * hh / n), 4.3 - 1.5 * i / n, 4.3 - 1.5 * (i + 1) / n, hh / n, 'lh_b' if i % 2 else 'lh_w', 24, caps=False)
b.cyl((0, 0, hh), 4.0, 4.0, .5, 'lh_w', 24); b.cyl((0, 0, hh + .5), 1.7, 1.7, 3.0, 'beacon', 16); b.cyl((0, 0, hh + 3.5), 2.4, .3, 2.0, 'lh_b', 20); b.tube((0, 0, hh + 5), (0, 0, hh + 9), .1, 'steel'); b.ball((0, 0, hh + 9), .35, 'red')
for a in np.linspace(0, 6.28, 20, endpoint=False): b.tube((3.9 * math.cos(a), 3.9 * math.sin(a), hh + .5), (3.9 * math.cos(a), 3.9 * math.sin(a), hh + 1.6), .06, 'lh_w', 4)
LIGHTHOUSE = (286, 690, 12); b.add('lighthouse', LIGHTHOUSE)

# the little Ferris wheel by the sea (its moving lights are drawn by the page)
WHEEL = (187, 520, 9 + 25, 21.0)
b = MB(); cx, cy, cz, rad = WHEEL; N = 16
pts = [(cx + rad * math.cos(2 * math.pi * k / N), cz + rad * math.sin(2 * math.pi * k / N)) for k in range(N)]
for yy in (cy - 1.2, cy + 1.2):
    for k in range(N):
        a, c = pts[k], pts[(k + 1) % N]; b.tube((a[0], yy, a[1]), (c[0], yy, c[1]), .13, 'lh_w', 4); b.tube((cx, yy, cz), (a[0], yy, a[1]), .07, 'lh_w', 4)
        m = lambda p: (cx + (p[0] - cx) * .72, cz + (p[1] - cz) * .72); b.tube((m(a)[0], yy, m(a)[1]), (m(c)[0], yy, m(c)[1]), .08, 'lh_w', 4)
    for s_ in (-1, 1): b.tube((cx, yy * 1.0, cz), (cx + s_ * 9, yy + (2 if yy > cy else -2), 9), .32, 'lh_w', 6)
b.cyl((cx, cy - 1.6, cz), 1.1, 1.1, 3.2, 'tank_r', 12, 'y')
for k, p in enumerate(pts): b.ball((p[0], cy, p[1] - 1.5), 1.15, ['tank_r', 'awn_c', 'tank_b', 'tank_w'][k % 4], 9, 6)
b.add('wheel')
b = MB()   # the small fairground around it
for _ in range(26): x, y = cx + rf.uniform(-22, 34), cy + rf.uniform(-14, 18); b.ball((x, y, 9 + rf.uniform(2, 5)), .22, f'wheel{rf.randrange(4)}', 6, 4)
b.add('fair')
# cars on the Corniche
b = MB(); s0 = 0
g = offset(12.5); g2 = offset(19.5)
for gg, m, d_ in ((g, 'head', 1), (g2, 'tail', -1)):
    s = 300
    while s < gg.length - 200:
        p, q = gg.interpolate(s), gg.interpolate(s + 1); a = math.atan2(q.y - p.y, q.x - p.x)
        if -500 < p.x < 420:
            c, sn = math.cos(a), math.sin(a); P = lambda u, v: (p.x + u * c - v * sn, p.y + u * sn + v * c)
            for (l, h0, h1) in ((2.1, 9.35, 10.05), (1.1, 10.05, 10.55)):
                qd = [P(-l, -.85), P(l, -.85), P(l, .85), P(-l, .85)]
                b.poly([(*k_, h1) for k_ in qd], 'car')
                for i in range(4): b.poly([(*qd[i], h0), (*qd[(i + 1) % 4], h0), (*qd[(i + 1) % 4], h1), (*qd[i], h1)], 'car')
            for v in (-.6, .6): b.ball((*P(2.15, v), 9.75), .12, 'head', 6, 4); b.ball((*P(-2.15, v), 9.8), .10, 'tail', 6, 4)
        s += rf.choice([14, 19, 26, 38, 52, 70])
b.add('cars')

# ---------------------------------------------------------------- the Raouche rocks
def noise3(shape, cells, seed):
    from scipy.ndimage import zoom
    g = np.random.default_rng(seed).random(tuple(max(2, int(c)) + 3 for c in cells)); z = zoom(g, [s / (c - 2.999) if False else (s + 0.0) / (gs - 3) for s, c, gs in zip(shape, cells, g.shape)], order=3)
    return z[:shape[0], :shape[1], :shape[2]]
def rock(name, xs, hs, prof, seed, arches, loc, res=.5, lean=0):
    """prof: list of (height, left edge, right edge, half depth); the outline seen from the Corniche."""
    zs = np.arange(-3, hs + 4, res); xr = np.arange(xs[0] - 4, xs[1] + 4, res); dmax = max(p[3] for p in prof) + 5; yr = np.arange(-dmax, dmax, res)
    P = np.array(prof, float); lx = np.interp(zs, P[:, 0], P[:, 1]); rx = np.interp(zs, P[:, 0], P[:, 2]); hd = np.interp(zs, P[:, 0], P[:, 3])
    X, Y, Z = np.meshgrid(xr, yr, zs, indexing='ij'); cx, hw = (lx + rx) / 2, np.maximum(.2, (rx - lx) / 2)
    u = (X - cx) / hw; v = (Y - lean * Z) / hd; e = 3.2
    f = (1 - (np.abs(u) ** e + np.abs(v) ** e) ** (1 / e)) * np.minimum(hw, hd)
    topz = np.interp(xr, [p[0] for p in TOP[name]], [p[1] for p in TOP[name]])[:, None, None]
    f = np.minimum(f, topz - Z + 0 * Y)
    S = X.shape; L_ = [s * res for s in S]
    big = sum(noise3(S, (L_[0] / c, L_[1] / c, L_[2] / (c * zf)), seed + i) * a - a / 2 for i, (c, zf, a) in enumerate([(17, 1.5, 7.0), (8, 1.1, 4.6), (3.6, .8, 2.8), (1.7, .6, 1.8), (.95, .7, 1.1)]))
    st_ = noise3(S, (L_[0] / 30, L_[1] / 30, L_[2] / 2.6), seed + 9); strata = (np.clip((st_ - .5) * 3.2, -.5, .5) * 1.9 + (noise3(S, (L_[0] / 22, L_[1] / 22, L_[2] / 7), seed + 10) - .5) * 3.2)   # hard and soft beds
    crack = -np.clip(.10 - np.abs(noise3(S, (L_[0] / 7, L_[1] / 7, L_[2] / 40), seed + 12) - .5), 0, 1) * 34  # vertical fissures
    f = f + big * np.clip((Z + 4) / 10, .35, 1) * np.clip((topz - Z) / 8, .30, 1) + strata + crack
    f -= 2.6 * np.exp(-((Z - 1.2) / 1.7) ** 2)       # the notch the waves cut
    for (ax, aw, ah, ay) in arches:                   # tunnel right through, widening at the sea
        xx = X - ax - ay * Y; r = aw / 2 * (1.12 - .012 * Z) * (1 + .008 * np.abs(Y)); zc = ah - aw * .72
        d = np.where(Z < zc, np.abs(xx) - r, np.sqrt(xx ** 2 + ((Z - zc) / 1.44) ** 2) - r) + (big + strata) * .30
        f = np.minimum(f, d)
    f[0] = f[-1] = -5; f[:, 0] = f[:, -1] = -5; f[:, :, -1] = -5
    vs, fs, _, _ = measure.marching_cubes(np.pad(f, 1, constant_values=-5), 0, spacing=(res,) * 3); vs = vs - res + np.array((xr[0], yr[0], zs[0]))
    lab = measure.label(f > 0); 
    me = bpy.data.meshes.new(name); me.from_pydata(vs.tolist(), [], fs[:, ::-1].tolist()); me.update()
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.materials.append(MATS['rock']); return place(me, loc)
def rock_mat():
    m = bpy.data.materials.new('rock'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; b.inputs['Roughness'].default_value = .93
    tc = N.new('ShaderNodeTexCoord'); g = N.new('ShaderNodeNewGeometry'); s = N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Normal'], s.inputs[0]); p = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], p.inputs[0])
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.16, .16, .07); L.new(tc.outputs['Object'], mp.inputs[0])
    n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = 10; n.inputs['Roughness'].default_value = .68; L.new(mp.outputs[0], n.inputs['Vector'])
    r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[0].color = .30, (.15, .115, .08, 1); e[1].position, e[1].color = .72, (.60, .50, .36, 1); q = e.new(.52); q.color = (.40, .32, .22, 1); L.new(n.outputs[0], r.inputs[0])
    # scrub on the flat top, dark wet band at the waterline
    gr = N.new('ShaderNodeMapRange'); gr.inputs['From Min'].default_value = .62; gr.inputs['From Max'].default_value = .86; L.new(s.outputs[2], gr.inputs['Value'])
    hi = N.new('ShaderNodeMapRange'); hi.inputs['From Min'].default_value = 16; hi.inputs['From Max'].default_value = 30; L.new(p.outputs[2], hi.inputs['Value']); mu = N.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; L.new(gr.outputs[0], mu.inputs[0]); L.new(hi.outputs[0], mu.inputs[1])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; L.new(mu.outputs[0], mx.inputs[0]); L.new(r.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (.10, .13, .05, 1)
    wet = N.new('ShaderNodeMapRange'); wet.inputs['From Min'].default_value = 1.2; wet.inputs['From Max'].default_value = 4.5; wet.inputs['To Min'].default_value = .22; L.new(p.outputs[2], wet.inputs['Value'])
    hs = N.new('ShaderNodeHueSaturation'); L.new(wet.outputs[0], hs.inputs['Value']); L.new(mx.outputs[2], hs.inputs['Color']); L.new(hs.outputs[0], b.inputs['Base Color'])
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = .9; n2.inputs['Detail'].default_value = 9; n2.inputs['Roughness'].default_value = .7; L.new(tc.outputs['Object'], n2.inputs['Vector'])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = .9; bp.inputs['Distance'].default_value = 1.1; L.new(n2.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    MATS['rock'] = m
rock_mat()
TOP = {'big': [(-46, 36), (-41, 45), (-36, 52), (-29, 58), (-20, 62.5), (-9, 63), (0, 59.5), (8, 58), (17, 53), (25, 50.5), (31, 44), (37, 38), (42, 27)],
       'small': [(-17, 20), (-12, 31), (-7, 38), (-1, 41), (4, 38.5), (9, 31), (14, 20)]}
ROCK_D = 402
rock('big', (-46, 42), 62, [(-3, -41, 38, 21), (3, -40, 37, 20), (9, -43, 39, 21), (24, -43, 38, 21), (34, -42, 36, 20), (44, -39, 33, 18), (54, -34, 26, 15), (62, -28, 12, 11)], 21, [(-14, 15, 25, .05)], (21, ROCK_D, 0))
rock('small', (-18, 16), 42, [(-3, -15, 13, 13), (4, -14, 12, 12), (12, -14.5, 12.5, 12), (24, -12, 10, 10.5), (34, -8, 7, 8), (42, -4, 4, 5)], 57, [], (84, ROCK_D + 14, 0), .5, .04)
for i in range(16):   # boulders at the foot of the rocks and the shore
    bx, by, br = [(R.uniform(-30, 105), ROCK_D + R.uniform(-24, 8), R.uniform(.8, 2.2)) if i < 9 else (R.uniform(-150, 90), 0, R.uniform(1, 3))][0]
    if i >= 9: by = next((p[1] for p in COAST if p[0] > bx), 235) + R.uniform(1, 6)
    me = bpy.data.meshes.new('boulder'); import bmesh; bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=br)
    for v in bm.verts: v.co *= 1 + .28 * math.sin(v.co.x * 2.1 / br + i) * math.cos(v.co.y * 2.7 / br) + R.uniform(-.05, .05)
    bm.to_mesh(me); me.materials.append(MATS['rock']); place(me, (bx, by, .1), R.uniform(0, 6), (1.4, 1, .7))
# two fishing boats
b = MB()
for bx, by, t in ((-46, 338, .3), (60, 352, -.5)):
    c, sn = math.cos(t), math.sin(t); P = lambda u, v, z: (bx + u * c - v * sn, by + u * sn + v * c, z)
    ring = [(-3, -.9), (2, -.95), (4, 0), (2, .95), (-3, .9)]
    b.poly([P(u, v, .9) for u, v in ring], 'trunk')
    for i in range(5): j = (i + 1) % 5; b.poly([P(ring[i][0] * .85, ring[i][1] * .7, -.2), P(ring[j][0] * .85, ring[j][1] * .7, -.2), P(*ring[j], 1), P(*ring[i], 1)], ['tank_b', 'tank_w'][int(bx > 0)])
    b.tube(P(-1, 0, .8), P(-1, 0, 3), .05, 'steel'); b.ball(P(-1, 0, 3), .18, 'boat', 8, 5)
b.add('boats')

# ---------------------------------------------------------------- the sea
def sea():
    m = bpy.data.materials.new('sea'); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (.006, .020, .030, 1); b.inputs['Roughness'].default_value = .10; b.inputs['IOR'].default_value = 1.33
    g = N.new('ShaderNodeNewGeometry')
    ng = bpy.data.node_groups.new('waves', 'ShaderNodeTree'); ng.interface.new_socket('P', in_out='INPUT', socket_type='NodeSocketVector'); ng.interface.new_socket('H', in_out='OUTPUT', socket_type='NodeSocketFloat')
    gi, go = ng.nodes.new('NodeGroupInput'), ng.nodes.new('NodeGroupOutput'); H_ = None
    for sc, amp, det, rot in (((.012, .040), 1.7, 2, .12), ((.050, .16), .85, 3, -.22), ((.24, .55), .22, 3, .3), ((1.1, 1.9), .045, 2, -.1)):
        mp = ng.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (*sc, 1); mp.inputs['Rotation'].default_value = (0, 0, rot); ng.links.new(gi.outputs[0], mp.inputs[0])
        n = ng.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1; n.inputs['Detail'].default_value = det; n.inputs['Roughness'].default_value = .5; n.inputs['Distortion'].default_value = .3; ng.links.new(mp.outputs[0], n.inputs['Vector'])
        k = ng.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = amp * 2.0; ng.links.new(n.outputs[0], k.inputs[0])
        if H_ is None: H_ = k.outputs[0]
        else: a = ng.nodes.new('ShaderNodeMath'); ng.links.new(H_, a.inputs[0]); ng.links.new(k.outputs[0], a.inputs[1]); H_ = a.outputs[0]
    ng.links.new(H_, go.inputs[0]); hs = []; DX = .22
    for off in ((0, 0, 0), (DX, 0, 0), (0, DX, 0)):
        v = N.new('ShaderNodeVectorMath'); v.inputs[1].default_value = off; L.new(g.outputs['Position'], v.inputs[0]); q = N.new('ShaderNodeGroup'); q.node_tree = ng; L.new(v.outputs[0], q.inputs[0]); hs.append(q.outputs[0])
    cn = N.new('ShaderNodeCombineXYZ'); cn.inputs[2].default_value = DX
    for i in (1, 2): d = N.new('ShaderNodeMath'); d.operation = 'SUBTRACT'; L.new(hs[0], d.inputs[0]); L.new(hs[i], d.inputs[1]); L.new(d.outputs[0], cn.inputs[i - 1])
    nm = N.new('ShaderNodeVectorMath'); nm.operation = 'NORMALIZE'; L.new(cn.outputs[0], nm.inputs[0]); L.new(nm.outputs[0], b.inputs['Normal'])
    # foam where the water meets rock
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 5.5; ao.samples = 8
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.55, .8, 1); L.new(g.outputs['Position'], mp.inputs[0]); nf = N.new('ShaderNodeTexNoise'); nf.inputs['Scale'].default_value = 1; nf.inputs['Detail'].default_value = 8; nf.inputs['Roughness'].default_value = .7; L.new(mp.outputs[0], nf.inputs['Vector'])
    inv = N.new('ShaderNodeMath'); inv.operation = 'SUBTRACT'; inv.inputs[0].default_value = 1; L.new(ao.outputs['AO'], inv.inputs[1])
    a = N.new('ShaderNodeMath'); a.operation = 'ADD'; L.new(inv.outputs[0], a.inputs[0]); L.new(nf.outputs[0], a.inputs[1])
    mr = N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = .82; mr.inputs['From Max'].default_value = 1.05; mr.clamp = True; L.new(a.outputs[0], mr.inputs['Value'])
    fo = N.new('ShaderNodeBsdfDiffuse'); fo.inputs[0].default_value = (.62, .66, .68, 1); mx = N.new('ShaderNodeMixShader'); L.new(mr.outputs[0], mx.inputs[0]); L.new(b.outputs[0], mx.inputs[1]); L.new(fo.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], N['Material Output'].inputs[0])
    MATS['sea'] = m
    me = bpy.data.meshes.new('sea'); me.from_pydata([(-30000, 150, 0), (30000, 150, 0), (30000, 40000, 0), (-30000, 40000, 0)], [], [(0, 1, 2, 3)]); me.materials.append(m); return place(me)
SEA = sea()

# ---------------------------------------------------------------- camera and lights
cam = bpy.data.cameras.new('cam'); cam.sensor_width = 36; cam.lens = 36 * FPX / 2560; cam.shift_y = (HORIZON - 540) / 2560; cam.clip_end = 60000
if os.environ.get('CROP'):
    a = [float(v) for v in os.environ['CROP'].split(',')]; rd = scene.render; rd.use_border = True; rd.use_crop_to_border = True; rd.border_min_x, rd.border_max_x, rd.border_min_y, rd.border_max_y = a[0], a[2], 1 - a[3], 1 - a[1]
co = bpy.data.objects.new('cam', cam); co.location = (0, 0, EYE); co.rotation_euler = (math.pi / 2, 0, 0); col.objects.link(co); scene.camera = co
world = bpy.data.worlds.new('w'); scene.world = world; world.use_nodes = True; wn = world.node_tree; bg = wn.nodes['Background']; env = wn.nodes.new('ShaderNodeTexEnvironment'); wn.links.new(env.outputs[0], bg.inputs[0])
EW, EH = 1024, 512
elev = (np.arange(EH) + .5) / EH * 180 - 90; az = (0.5 - (np.arange(EW) + .5) / EW) * 360   # degrees, 90 = straight ahead
E_, A_ = np.meshgrid(elev, az, indexing='ij'); ahead = np.arctan2(np.sin(np.radians(A_ - 90)), np.cos(np.radians(A_ - 90))) * 180 / np.pi   # + is left
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
SUN_AZ = 4     # a little left of straight ahead
SKY = {
    'back': ss(75, 115, np.abs(ahead)) * (E_ > 0) * (1 - ss(50, 80, E_)),
    'glow': (1 - ss(1, 9, E_)) * np.exp(-((ahead - SUN_AZ) / 26) ** 2) * (E_ > 0),
    'low': (1 - ss(5, 17, E_)) * (E_ > 0) * np.exp(-((ahead - SUN_AZ) / 80) ** 2) * (1 - ss(75, 115, np.abs(ahead))),
    'mid': ss(5, 17, E_) * (1 - ss(28, 55, E_)) * (.3 + .7 * np.exp(-((ahead - SUN_AZ) / 100) ** 2)) * (1 - ss(75, 115, np.abs(ahead))),
    'high': ss(28, 55, E_),
}
moon = bpy.data.lights.new('moon', 'SUN'); moon.angle = math.radians(1.1); mo = bpy.data.objects.new('moon', moon); col.objects.link(mo)
# the moon sits at (1794, 205) in the 2560x1080 picture, above the open water between the rocks and the headland
d = np.array(((1794 - 1280) / FPX, 1, (HORIZON - 205) / FPX)); d /= np.linalg.norm(d)
from mathutils import Vector
mo.rotation_euler = Vector(-d).to_track_quat('-Z', 'Y').to_euler(); moon.energy = 0
MOON_FILL = bpy.data.lights.new('fill', 'SUN'); MOON_FILL.angle = .5; mf = bpy.data.objects.new('fill', MOON_FILL); col.objects.link(mf); mf.rotation_euler = Vector((.45, .55, -.7)).to_track_quat('-Z', 'Y').to_euler(); MOON_FILL.energy = 0
def spot(loc, target, energy, size, rgb):
    l = bpy.data.lights.new('spot', 'SPOT'); l.energy = 0; l.spot_size = math.radians(size); l.spot_blend = .8; l.color = rgb; l.shadow_soft_size = 1.5; o = bpy.data.objects.new('spot', l); o.location = loc; o.visible_glossy = False; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(o); FLOOD.append((l, energy))
FLOOD = []
spot((-34, 236, 7), (2, ROCK_D, 24), 3.4e6, 46, (1, .70, .40)); spot((58, 236, 7), (34, ROCK_D, 26), 2.0e6, 30, (1, .60, .32)); spot((74, 240, 7), (84, ROCK_D, 18), 4.2e6, 24, (1, .66, .38)); spot((9, 432, 5), (9, 398, 16), 1.5e5, 80, (1, .50, .20))
fw = bpy.data.lights.new('fw', 'POINT'); fw.energy = 0; fw.shadow_soft_size = 26; fo = bpy.data.objects.new('fw', fw); fo.location = (10, 470, 250); col.objects.link(fo)
fw2 = bpy.data.lights.new('fw2', 'POINT'); fw2.energy = 0; fw2.shadow_soft_size = 26; fo2 = bpy.data.objects.new('fw2', fw2); fo2.location = (0, 300, 280); col.objects.link(fo2)

c = scene.cycles; scene.render.engine = 'CYCLES'; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.samples = SPP; c.max_bounces = 5; c.diffuse_bounces = 3; c.glossy_bounces = 3; c.transmission_bounces = 2; c.caustics_reflective = False; c.caustics_refractive = False; c.sample_clamp_indirect = 4; c.use_adaptive_sampling = False
scene.render.resolution_x, scene.render.resolution_y = W, H; scene.render.film_transparent = True; scene.render.use_persistent_data = True
scene.view_settings.view_transform = 'Raw' if 'Raw' in [i.name for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
im = scene.render.image_settings
try: im.media_type = 'IMAGE'
except Exception: pass
im.file_format = 'OPEN_EXR'; im.color_mode = 'RGBA'; im.color_depth = '16'

WINDOWS = {'win1': (0, .13), 'win2': (.13, .24), 'win3': (.24, .36), 'win4': (.36, .52)}
def shoot(name):
    bg.inputs[1].default_value = 0; moon.energy = 0; MOON_FILL.energy = 0; fw.energy = 0; fw2.energy = 0; scene.view_layers[0].material_override = None; SEA.hide_render = False; c.samples = max(8, int(SPP * {'street': 1.3, 'moon': 2.2, 'win1': 1, 'win2': 1, 'win3': 1, 'win4': 1}.get(name, .6))); c.use_denoising = True
    for g, s, v in GROUPS: s.default_value = v if g == name else 0
    for lo, hi, st in WIN: st.default_value = 0
    for l, e in FLOOD: l.energy = 0
    if name in SKY:
        img = bpy.data.images.new('sky_' + name, EW, EH, float_buffer=True, alpha=False); img.colorspace_settings.name = 'Non-Color'
        px = np.ones((EH, EW, 4), np.float32); px[..., :3] = SKY[name][..., None]; img.pixels.foreach_set(px.ravel()); img.update(); env.image = img; bg.inputs[1].default_value = 1
    elif name == 'moon': moon.energy = 1.0; MOON_FILL.energy = .5
    elif name in WINDOWS:
        for lo, hi, st in WIN: lo.default_value, hi.default_value = WINDOWS[name]; st.default_value = 3.0
    elif name == 'flood':
        for l, e in FLOOD: l.energy = e
    elif name == 'fire': fw.energy = 3.2e6; fw2.energy = 1.6e6
    elif name in ('depth', 'sea'):
        c.samples = 24; c.use_denoising = False; m = bpy.data.materials.new('ov_' + name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); e = nt.nodes.new('ShaderNodeEmission'); o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(e.outputs[0], o.inputs[0])
        if name == 'depth': cd = nt.nodes.new('ShaderNodeCameraData'); k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = .001; nt.links.new(cd.outputs['View Z Depth'], k.inputs[0]); nt.links.new(k.outputs[0], e.inputs[1])
        else: g = nt.nodes.new('ShaderNodeNewGeometry'); s = nt.nodes.new('ShaderNodeSeparateXYZ'); k = nt.nodes.new('ShaderNodeMath'); k.operation = 'LESS_THAN'; k.inputs[1].default_value = .02; nt.links.new(g.outputs['Position'], s.inputs[0]); nt.links.new(s.outputs[2], k.inputs[0]); nt.links.new(k.outputs[0], e.inputs[1])
        scene.view_layers[0].material_override = m
    f = f'{OUT}/{name}.exr'; scene.render.filepath = f; t = time.time(); bpy.ops.render.render(write_still=True)
    i = bpy.data.images.load(f, check_existing=False); i.colorspace_settings.name = 'Non-Color'; w_, h_ = i.size; a = np.empty(w_ * h_ * 4, np.float32); i.pixels.foreach_get(a); a = a.reshape(h_, w_, 4)[::-1].astype(np.float16); np.save(f'{OUT}/{name}.npy', a); os.remove(f); bpy.data.images.remove(i)
    print(f'## {name} {time.time() - t:.1f}s max {a[..., :3].max():.2f} mean {a[..., :3].astype(np.float32).mean():.4f}', flush=True)
print('## polys', sum(len(o.data.polygons) for o in col.objects if o.type == 'MESH'), flush=True)
for p in (['back', 'glow', 'low', 'mid', 'high', 'moon', 'win1', 'win2', 'win3', 'win4', 'street', 'flood', 'fire', 'depth', 'sea'] if PASSES == ['all'] else PASSES): shoot(p)

"""The marquee digits: a painted metal letter with a lip, a recessed face and a row of glass bulbs, like an old Hamra cinema sign.
Renders each digit unlit and lit, then writes <digit>-off.png and <digit>-on.png. Usage: digits.py <out> <pixels per unit> <samples> [digits]"""
import bpy, math, random, sys, os
import numpy as np
from mathutils import Vector
from shapely.geometry import LineString, Point
from shapely.ops import unary_union
from PIL import Image
from scipy.ndimage import gaussian_filter
OUT = sys.argv[1]; PPU = int(sys.argv[2]); SPP = int(sys.argv[3]); WHICH = sys.argv[4] if len(sys.argv) > 4 else '0123456789:'; os.makedirs(OUT, exist_ok=True)
SW = .285     # stroke width; a digit is 1 wide and 1.6 high
def arc(cx, cy, rx, ry, a0, a1, n=48): return [(cx + rx * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cy + ry * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]
def curve(p, n=40): # cubic bezier
    p = [np.array(q) for q in p]; return [tuple((1 - t) ** 3 * p[0] + 3 * (1 - t) ** 2 * t * p[1] + 3 * (1 - t) * t * t * p[2] + t ** 3 * p[3]) for t in np.linspace(0, 1, n + 1)]
T, B_, L_, R_ = 1.455, .145, .165, .835
six = curve([(.755, 1.43), (.50, 1.44), (.165, 1.20), (.165, .50)]) + arc(.5, .50, .335, .355, 180, 540)[1:]
PATHS = {
    '0': [[(.5 + .335 * np.sign(math.cos(t)) * abs(math.cos(t)) ** .86, .8 + .655 * np.sign(math.sin(t)) * abs(math.sin(t)) ** .86) for t in np.linspace(0, 2 * math.pi, 120)]],
    '1': [[(.27, 1.17), (.555, T)], [(.555, T), (.555, B_)]],
    '2': [arc(.5, 1.12, .325, .335, 172, -18) + curve([(.809, 1.016), (.74, .80), (.42, .52), (.17, B_)])[1:], [(.17, B_), (.85, B_)]],
    '3': [arc(.48, 1.135, .315, .32, 158, -90) + arc(.48, .48, .355, .335, 90, -158)[1:]],
    '4': [[(.655, .50), (.655, T)], [(.655, .50), (.655, B_)], [(.655, .50), (.13, .50)], [(.655, .50), (.89, .50)], [(.13, .50), (.655, T)]],
    '5': [[(.80, T), (.25, T)], [(.25, T), (.205, .80)] + arc(.475, .50, .355, .355, 128, -152)],
    '6': [six], '9': [[(1 - x, 1.6 - y) for x, y in six]],
    '7': [[(.145, T), (.86, T)], curve([(.86, T), (.66, 1.10), (.47, .70), (.43, B_)])],
    '8': [arc(.5, 1.145, .295, .31, -90, 270), arc(.5, .485, .345, .34, 90, 450)],
    ':': [[(.25, 1.13), (.25, 1.131)], [(.25, .47), (.25, .471)]],
}
def scene_for(ch):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; col = sc.collection
    def paint(name, rgb, rough, chip, metal=0, bump=.12):
        m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; N, L = nt.nodes, nt.links; b = N['Principled BSDF']; b.inputs['Coat Weight'].default_value = .35; b.inputs['Coat Roughness'].default_value = .25
        tc = N.new('ShaderNodeTexCoord'); n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 7; n.inputs['Detail'].default_value = 12; n.inputs['Roughness'].default_value = .72; L.new(tc.outputs['Object'], n.inputs['Vector'])
        ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = .05; ao.samples = 6
        r = N.new('ShaderNodeValToRGB'); e = r.color_ramp.elements; e[0].position, e[1].position = chip, chip + .03; e[0].color = (.13, .055, .025, 1); e[1].color = (*[c * .82 for c in rgb], 1); q = e.new(min(.98, chip + .22)); q.color = (*rgb, 1); L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], b.inputs['Base Color'])
        b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal; bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = .01; L.new(n.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal']); return m
    red = paint('red', (.62, .030, .028), .36, .385); side = paint('side', (.34, .018, .024), .45, .40); lip = paint('lip', (.86, .60, .22), .30, .38, .35); chrome = paint('ring', (.72, .60, .42), .22, .2, .9, 0)
    glass = bpy.data.materials.new('glass'); glass.use_nodes = True; nt = glass.node_tree; nt.nodes.clear(); N, L = nt.nodes, nt.links
    lw = N.new('ShaderNodeLayerWeight'); lw.inputs[0].default_value = .5; r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (1, .84, .52, 1); r.color_ramp.elements[1].color = (1, .42, .10, 1); r.color_ramp.elements[1].position = .9; mr = N.new('ShaderNodeMapRange'); mr.inputs['To Min'].default_value = 1; mr.inputs['To Max'].default_value = .22; P = N.new('ShaderNodeValue'); k = N.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; e = N.new('ShaderNodeEmission')
    b = N.new('ShaderNodeBsdfPrincipled'); b.inputs['Base Color'].default_value = (.62, .56, .46, 1); b.inputs['Roughness'].default_value = .12; b.inputs['Coat Weight'].default_value = 1; b.inputs['Coat Roughness'].default_value = .03; b.inputs['Subsurface Weight'].default_value = .4; ad = N.new('ShaderNodeAddShader'); o = N.new('ShaderNodeOutputMaterial')
    for a, c in ((lw.outputs[1], r.inputs[0]), (lw.outputs[1], mr.inputs['Value']), (r.outputs[0], e.inputs[0]), (mr.outputs[0], k.inputs[0]), (P.outputs[0], k.inputs[1]), (k.outputs[0], e.inputs[1]), (e.outputs[0], ad.inputs[0]), (b.outputs[0], ad.inputs[1]), (ad.outputs[0], o.inputs[0])): L.new(a, c)
    lines = [LineString(p) for p in PATHS[ch]]; shape = unary_union([l.buffer((SW if ch != ':' else SW * 1.28) / 2, quad_segs=24) for l in lines])
    def sheet(geom, z, depth, m, bevel=.004):
        for g in (geom.geoms if hasattr(geom, 'geoms') else [geom]):
            cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'; cu.extrude = depth / 2; cu.bevel_depth = bevel; cu.bevel_resolution = 2; cu.materials.append(m)
            for ring in [g.exterior, *g.interiors]:
                c = list(ring.simplify(.0012).coords)[:-1]; s = cu.splines.new('POLY'); s.points.add(len(c) - 1); s.use_cyclic_u = True
                for p, (x, y) in zip(s.points, c): p.co = (x, y, 0, 1)
            o = bpy.data.objects.new('c', cu); o.location = (0, 0, z + depth / 2); col.objects.link(o)
    sheet(shape.buffer(-.006), -.30, .30, side); sheet(shape.buffer(-.018), 0, .035, red); sheet(shape.difference(shape.buffer(-.022)), -.02, .155, side); sheet(shape.buffer(.004).difference(shape.buffer(-.026)), .135, .014, lip, .006)
    r_ = random.Random(ord(ch)); pts = []
    if ch == ':': pts = [(.25 + (.088 * math.cos(a) if i else 0), cy + (.088 * math.sin(a) if i else 0)) for cy in (1.13, .47) for i, a in enumerate([0] + list(np.linspace(0, 2 * math.pi, 6, endpoint=False)))]; br = .034
    else:
        br = .051; gap = .134
        for l in lines:
            closed = l.is_ring or Point(l.coords[0]).distance(Point(l.coords[-1])) < .01; n = round(l.length / gap); n = n if closed else n + 1
            for i in range(n):
                p = l.interpolate(l.length * i / (n if closed else n - 1)); q = (p.x, p.y)
                if all((q[0] - a) ** 2 + (q[1] - c) ** 2 > (gap * .82) ** 2 for a, c in pts): pts.append(q)
    me_ring = bpy.data.meshes.new('ring'); import bmesh; bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=28, radius1=br * 1.28, radius2=br * .92, depth=.030, cap_ends=True); bm.to_mesh(me_ring); me_ring.materials.append(chrome); me_ring.shade_smooth()
    me_b = bpy.data.meshes.new('bulb'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=28, v_segments=18, radius=br); [setattr(v, 'co', Vector((v.co.x, v.co.y, v.co.z * 1.14))) for v in bm.verts]; bm.to_mesh(me_b); me_b.materials.append(glass); me_b.shade_smooth()
    for x, y in pts:
        a = bpy.data.objects.new('r', me_ring); a.location = (x, y, .052); col.objects.link(a); c = bpy.data.objects.new('b', me_b); c.location = (x + r_.uniform(-.002, .002), y + r_.uniform(-.002, .002), .052 + br * 1.02); col.objects.link(c)
    w = .5 if ch == ':' else 1.0; vw, vh = w + .8, 2.4; cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); dist = 6.2; off = Vector((-.95, -1.05, 0)); c0 = Vector((w / 2, .8, 0)); co.location = c0 + off + Vector((0, 0, dist)); cam.sensor_width = 36; big = max(vw, vh); cam.lens = 36 * (dist - .13) / big; cam.shift_x, cam.shift_y = -off.x * (dist - .13) / dist / big, -off.y * (dist - .13) / dist / big; col.objects.link(co); sc.camera = co
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes['Background']
    lights = []
    for loc, size, en, rgb in (((-2.2, 3.4, 3.4), 2.4, 95, (.72, .78, 1)), ((3.4, .3, 1.6), 1.6, 40, (1, .50, .55)), ((.5, -2.4, 3.0), 3.0, 34, (1, .66, .42))):
        l = bpy.data.lights.new('l', 'AREA'); l.size = size; l.color = rgb; ob = bpy.data.objects.new('l', l); ob.location = loc; ob.rotation_euler = (c0 - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); col.objects.link(ob); lights.append((l, en))
    c = sc.cycles; sc.render.engine = 'CYCLES'; c.samples = SPP; c.use_denoising = True; c.max_bounces = 6; c.sample_clamp_indirect = 6; c.use_adaptive_sampling = False; sc.render.resolution_x, sc.render.resolution_y = int(vw * PPU), int(vh * PPU); sc.render.film_transparent = True; sc.view_settings.view_transform = 'Raw'; im = sc.render.image_settings
    try: im.media_type = 'IMAGE'
    except Exception: pass
    im.file_format = 'OPEN_EXR'; im.color_mode = 'RGBA'; im.color_depth = '16'; res = []
    for on in (0, 1):
        P.outputs[0].default_value = 5.2 * on; bg.inputs[0].default_value = (.13, .12, .32, 1); bg.inputs[1].default_value = .55 * (1 - on)
        for l, en in lights: l.energy = en * (1 - on)
        f = f'{OUT}/x.exr'; sc.render.filepath = f; bpy.ops.render.render(write_still=True); i = bpy.data.images.load(f, check_existing=False); i.colorspace_settings.name = 'Non-Color'; w_, h_ = i.size; a = np.empty(w_ * h_ * 4, np.float32); i.pixels.foreach_get(a); res.append(a.reshape(h_, w_, 4)[::-1].copy()); os.remove(f)
    return res
def tone(img):
    m = np.maximum(img, 0).max(-1, keepdims=True); k = np.where(m > .55, .55 + .45 * (1 - np.exp(-(m - .55) / .55)), m) / np.maximum(m, 1e-6); img = np.maximum(img, 0) * k; return np.clip(img + (1 - img) * np.clip((m - 1.2) / 7, 0, .85), 0, 1)
def save(C, A, name):
    d = tone(C) ** (1 / 2.2); H, W = d.shape[:2]; need = np.maximum(A, d.max(-1, keepdims=True)); y, x = np.mgrid[0:H, 0:W]; edge = np.clip(np.minimum(np.minimum(x, W - 1 - x), np.minimum(y, H - 1 - y)) / (.2 * PPU), 0, 1)[..., None]; edge = edge * edge * (3 - 2 * edge)
    a = np.where(A > .99, 1, need * edge + A * (1 - edge)); Image.fromarray((np.concatenate([np.clip(d / np.maximum(need, 1e-4), 0, 1), a], -1) * 255 + .5).astype('uint8'), 'RGBA').save(f'{OUT}/{name}.png')
for ch in WHICH:
    off, on = scene_for(ch); A = off[..., 3:4]; n = 'colon' if ch == ':' else ch; blur = lambda a, r: np.stack([gaussian_filter(a[..., i], r * PPU) for i in range(3)], -1)
    save(off[..., :3] * .8, A, f'{n}-off'); C = off[..., :3] * np.array((.62, .50, .42)) + np.minimum(on[..., :3], 14) * np.array((.80, .74, .66)); hot = np.minimum(np.maximum(0, C - .75), 5); warm = np.array((1, .66, .30)); C = C + blur(hot, .005) * .25 + blur(hot, .020) * .42 * np.array((1, .82, .55)) + blur(hot, .07) * .34 * warm + blur(hot, .15) * .24 * warm * (1, .85, .8); save(C, A, f'{n}-on'); print('##', ch, flush=True)

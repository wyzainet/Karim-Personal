"""Mixes the light passes from city.py into the seven skies of the night (6 = just after sunset, 0 = midnight),
and paints the sky, clouds, stars, moon, haze and glow. Usage: paint.py <passes folder> <out folder> [levels]"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom
SRC, OUT = sys.argv[1], sys.argv[2]; LEVELS = [int(c) for c in (sys.argv[3] if len(sys.argv) > 3 else '6543210')]
os.makedirs(OUT, exist_ok=True)
load = lambda n: np.load(f'{SRC}/{n}.npy').astype(np.float32)
P = {n: load(n)[..., :3] for n in ('back', 'glow', 'low', 'mid', 'high', 'moon', 'win1', 'win2', 'win3', 'win4', 'street', 'flood', 'depth', 'sea')}
A = load('high')[..., 3:4]
H, W = A.shape[:2]; S = W / 2560; HZ = 680 * S; F = 1844 * S
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32); elev = np.degrees(np.arctan((HZ - yy) / F)); az = np.degrees(np.arctan((W / 2 - xx) / F))   # + is left
lin = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], np.float32)
def ss(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def fbm(u, v, seed, octaves=6, gain=.55, period=64):
    out = 0; amp = 1; tot = 0; rng = np.random.default_rng(seed)
    for _ in range(octaves):
        g = rng.random((period, period)).astype(np.float32); out = out + amp * map_coordinates(g, [v % period, u % period], order=3, mode='grid-wrap'); tot += amp; amp *= gain; u, v = u * 2.03 + 11.3, v * 2.03 + 5.7
    return out / tot

# thin high cloud, drawn on a flat sheet far above so it crowds together towards the horizon
e = np.maximum(elev, .35); dist = 1 / np.tan(np.radians(e + 1.8)); U = -np.tan(np.radians(az)) * dist; V = dist
warp = fbm(U * .5 + 3, V * .5 + 9, 4, 3) - .5
c1 = fbm(U * .75 + V * .35 + warp * 2.2, V * .42 - U * .10 + warp * 1.1, 11, 7, .56); c2 = fbm(U * .22 + 4, V * .22 + 8, 12, 4)
cloud = ss(.50, .74, c1 * .72 + c2 * .34) * ss(-.2, 2.5, elev); cloud *= .30 + .70 * ss(.42, .62, c2)
lit_edge = np.clip(gaussian_filter(cloud, 5 * S) - gaussian_filter(np.roll(cloud, int(-9 * S), 0), 7 * S), -.3, .3)   # brighter underneath
bank = ss(.47, .66, fbm(xx / (330 * S) + 7, yy / (30 * S) + 3, 31, 6, .5)) * np.exp(-((elev - 2.0) / 1.25) ** 2)       # a low streak or two on the horizon

rng = np.random.default_rng(2027)
def stars(n):
    im = np.zeros((H, W, 3), np.float32)
    for _ in range(n):
        x, y = rng.random() * (W - 4) + 2, (rng.random() ** 1.15) * (HZ - 40 * S) + 2; m = rng.random(); b = .05 + 1.0 * m ** 14 + .20 * m ** 4; r = (.50 + .95 * m ** 14) * max(S, .5); t = rng.random()
        c = np.array((1, .86, .70) if t < .16 else (.78, .87, 1) if t < .55 else (1, 1, 1), np.float32); fade = ss(1.5, 9, np.degrees(np.arctan((HZ - y) / F)))
        x0, y0 = int(x), int(y); k = 3
        ya, yb, xa, xb = max(0, y0 - k), min(H, y0 + k + 1), max(0, x0 - k), min(W, x0 + k + 1)
        g = np.exp(-((yy[ya:yb, xa:xb] - y) ** 2 + (xx[ya:yb, xa:xb] - x) ** 2) / (2 * r * r)); im[ya:yb, xa:xb] += g[..., None] * c * b * fade
    return im
STARS = stars(2300)
milky = np.exp(-(((xx - 1650 * S) * .80 + (yy - 200 * S) * .60) / (150 * S)) ** 2) * (.35 + .65 * fbm(xx / (70 * S), yy / (70 * S), 9, 5)) * ss(4, 14, elev)

MX, MY, MR = 1794 * S, 205 * S, 24 * S
def moon():
    d = np.hypot(xx - MX, yy - MY); disc = np.clip(MR - d + .5, 0, 1); u, v = (xx - MX) / MR, (yy - MY) / MR
    z = np.sqrt(np.clip(1 - u * u - v * v, 0, 1)); shade = ss(-.16, .30, u * -.52 + v * .30 + z * .80); mare = ss(.46, .62, fbm(xx / (13 * S) + 2, yy / (13 * S) + 5, 77, 4)); mare2 = fbm(xx / (4 * S), yy / (4 * S), 78, 3)
    face = (1 - .34 * mare) * (.88 + .22 * mare2) * (.35 + .65 * z ** .4)
    halo = .16 * np.exp(-(d / (46 * S)) ** 1.1) + .050 * np.exp(-(d / (190 * S)) ** 1.1)
    return disc, face * shade, halo
MDISC, MFACE, MHALO = moon()

# horizon, 4 degrees up, 9, 14, top of frame
SKY = {6: ('#f07a49', '#d4545c', '#913b7c', '#472a74', '#241755'), 5: ('#e0664f', '#b04069', '#683179', '#352468', '#1b1346'), 4: ('#b9506c', '#883d7d', '#4d2d79', '#291e5e', '#161040'),
       3: ('#70407a', '#4d3179', '#2e2467', '#19154c', '#0e0b31'), 2: ('#43376f', '#2f2a68', '#1e1d56', '#12113e', '#090827'), 1: ('#2f2f63', '#222458', '#161848', '#0d0e33', '#07071f'), 0: ('#262b5d', '#1b2052', '#121542', '#0a0c2e', '#05061a')}
#        clouds stars moon win1-4               street flood windows warm glow over the town
MIX = {6: (.95, .00, .00, (.75, .10, 0, 0), .42, .00, .00), 5: (.85, .02, .00, (1, .55, .05, 0), .65, .05, .10), 4: (.70, .12, .12, (1, 1, .40, 0), .85, .35, .25), 3: (.52, .38, .45, (1, 1, .85, .20), 1, .75, .5),
       2: (.40, .66, .80, (1, 1, 1, .50), 1, 1, .8), 1: (.32, .88, 1, (1, 1, 1, .8), 1, 1, 1), 0: (.20, 1.15, 1.1, (1, 1, 1, 1), 1, 1, 1)}

def lift(rgb, k): return rgb / (1 + rgb.mean(-1, keepdims=True) * k)
for L in LEVELS:
    cl, st, mn, wins, street, flood, town = MIX[L]; stops = [lin(h) for h in SKY[L]]
    pos = np.array([0, 4, 9, 14, 20.5]); t = np.clip(elev, 0, 20.5)
    grad = np.stack([np.interp(t, pos, [s[i] for s in stops]) for i in range(3)], -1); grad = np.stack([gaussian_filter(grad[..., i], (26 * S, 0)) for i in range(3)], -1)
    side = .48 + .52 * np.exp(-((az - 4) / 25) ** 2)                      # the west is brightest where the sun went down
    side = 1 + (side - 1) * (1 - ss(3, 17, elev)) * (.4 + .6 * min(1, L / 4)); cool = np.array((.72, .80, 1.18), np.float32)
    sky = grad * side[..., None]; k = (1 - side)[..., None]; sky = sky * (1 - k) + sky * cool * k
    sun = np.exp(-(((az - 4) / 13) ** 2 + (np.maximum(elev, 0) / 3.4) ** 2))[..., None] * lin('#ffb066') * {6: .36, 5: .20, 4: .06}.get(L, 0); sky += sun
    # clouds take the colour of the sky a little lower down; at night they are only a veil
    under = np.stack([np.interp(np.clip(elev * .45, 0, 20), pos, [s[i] for s in stops]) for i in range(3)], -1) * side[..., None]
    c = (cloud * cl)[..., None]; warm = 1.18 + 2.4 * lit_edge[..., None]; sky = sky * (1 - c * .62) + under * warm * c * .62
    b = (bank * min(1, .35 + cl * .5))[..., None]; sky = sky * (1 - b * .5) + (stops[2] * .55 + stops[3] * .3) * b * .5
    veil = 1 - np.clip(cloud * .8, 0, .8)[..., None]; sky += STARS * st * veil * .80 + milky[..., None] * np.array((.020, .021, .040)) * max(0, st - .3)
    sky += MHALO[..., None] * np.array((.62, .72, 1.0)) * mn * .85; sky = sky * (1 - MDISC[..., None] * min(1, mn * 1.1)) + (MDISC * MFACE)[..., None] * np.array((1.0, .955, .86)) * 1.05 * min(1, mn) + sky * .9 * MDISC[..., None] * min(1, mn * 1.1)
    sky += np.exp(-np.maximum(elev, 0) / 2.6)[..., None] * (ss(6, 26, np.abs(az)) * .8 + .2)[..., None] * np.array((.050, .026, .014)) * town
    # the lit world
    w = lambda i: stops[i]; amb = 1.15
    C = P['glow'] * (w(0) + lin('#ffb066') * {6: .5, 5: .28, 4: .08}.get(L, 0)) + P['low'] * w(1) + P['mid'] * w(2) * 1.15 + P['high'] * (w(3) * .5 + w(4)) * 1.5
    C += P['back'] * (w(3) * .8 + w(4) * .5 + w(2) * .15) * np.array((.80, .95, 1.25)) * 1.05
    C = C * amb
    C += (np.minimum(P['moon'], 6) ** .85) * np.array((.66, .76, 1.0)) * .050 * mn
    for i in range(4): C += P[f'win{i + 1}'] * wins[i] * .40
    C += np.minimum(P['street'], 60) * street * .062 + P['flood'] * flood * 1.5
    # haze: far things melt into the sky just above the horizon
    d = P['depth'][..., :1] * 1000 / np.maximum(A, 1e-3); hz = 1 - np.exp(-np.maximum(0, d - 120) / 2900); hazecol = (stops[0] * .62 + stops[1] * .38) * side[..., None] * .80 + np.array((.012, .008, .008)) * town
    C = C * (1 - hz) + hazecol * hz * A
    img = sky * (1 - A) + C
    # lens bloom around the lamps
    hot = np.maximum(0, img - .55); hot = np.minimum(hot, 6.0)
    for r, a in ((2.2, .30), (7, .16), (22, .085), (60, .035)): img = img + np.stack([gaussian_filter(hot[..., i], r * S) for i in range(3)], -1) * a * (2.2 if r > 5 else 1)
    # soft shoulder that keeps colours rich
    img = np.maximum(img, 0); m = img.max(-1, keepdims=True); k = np.where(m > .5, .5 + .5 * (1 - np.exp(-(m - .5) / .5)), m) / np.maximum(m, 1e-6); img = img * k; img = img + (1 - img) * np.clip((m - 1.1) / 7, 0, .72)
    out = np.clip(img, 0, 1) ** (1 / 2.2) * 255; out += np.random.default_rng(L).normal(0, .45, out.shape); Image.fromarray(np.clip(out + .5, 0, 255).astype('uint8')).save(f'{OUT}/sky{L}.png')
    lum = (np.clip(img, 0, 1) @ np.array((.2126, .7152, .0722))); box = lum[int(.18 * H):int(.80 * H), int(.2 * W):int(.8 * W)]
    print(f'level {L}: middle mean luminance {box.mean():.3f}, 95th pct {np.percentile(box, 95):.3f}, white text contrast there {1.05 / (np.percentile(box, 95) + .05):.1f}:1', flush=True)

"""Mixes roof.py's passes into the see-through foreground strips: string lights (top) and the wall (bottom), at dusk and at night,
plus three glow layers that the page fades in and out so the bulbs twinkle. Usage: paint_roof.py <passes> <out>"""
import sys, os, numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
P = {n: np.load(f'{SRC}/r_{n}.npy').astype(np.float32) for n in ('west', 'dome', 'bulbs')}; A = P['dome'][..., 3:4]; H, W = A.shape[:2]; S = W / 2560
lin = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)], np.float32)
blur = lambda a, r: np.stack([gaussian_filter(a[..., i], r * S) for i in range(3)], -1)
def tone(img):
    m = np.maximum(img, 0).max(-1, keepdims=True); k = np.where(m > .5, .5 + .5 * (1 - np.exp(-(m - .5) / .5)), m) / np.maximum(m, 1e-6); img = np.maximum(img, 0) * k; return np.clip(img + (1 - img) * np.clip((m - 1.1) / 7, 0, .8), 0, 1)
def save(rgb_premul, alpha, y0, y1, name, scale=1):
    """Glow is stored as light with only as much cover as it needs, so it adds to the sky behind it."""
    d = rgb_premul ** (1 / 2.2); a = np.maximum(alpha, d.max(-1, keepdims=True)); fy = np.arange(H)[:, None, None] / S
    a = a * (np.clip((y1 - fy) / 26, 0, 1) if y0 == 0 else np.clip((fy - y0) / 26, 0, 1)); c = np.clip(d / np.maximum(np.maximum(alpha, d.max(-1, keepdims=True)), 1e-4), 0, 1)
    im = Image.fromarray((np.concatenate([c, a], -1) * 255 + .5).astype('uint8')[int(y0 * S):int(y1 * S)], 'RGBA')
    if scale != 1: im = im.resize((int(im.width * scale), int(im.height * scale)), Image.LANCZOS)
    im.save(f'{OUT}/{name}.png')
col = lambda n: P[n][..., :3]
for name, west, dome, bulbs in (('dusk', lin('#ff8f66') * 1.0, lin('#6a4a9a') * .95, .40), ('night', lin('#3a3f78') * .8, lin('#1c1f52') * 1.1, .85)):
    C = col('west') * west + col('dome') * dome + np.minimum(col('bulbs'), 16) * bulbs * .92
    hot = np.minimum(np.maximum(0, C - .7), 5); C = C + blur(hot, 3) * .30 + blur(hot, 9) * .26 * np.array((1, .85, .6)) + blur(hot, 24) * .15 * np.array((1, .70, .35))
    T = tone(C); save(T, A, 0, 216, f'lights-{name}'); save(T, A, 800, 1080, f'wall-{name}')
xy = np.load(f'{SRC}/bulbs_xy.npy'); xy = xy[(xy[:, 0] > -30) & (xy[:, 0] < 2590) & (xy[:, 1] > -30)]; yy, xx = np.mgrid[0:int(216 * S), 0:W].astype(np.float32); rng = np.random.default_rng(3); order = rng.permutation(len(xy))
for g in range(3):
    im = np.zeros((*yy.shape, 3), np.float32)
    for x, y, r in xy[order[g::3]]:
        d = np.hypot(xx - x * S, yy - y * S) / S; im += (np.exp(-(d / (r * 1.0)) ** 2)[..., None] * np.array((1, .82, .5)) * .9 + (.22 * np.exp(-d / (r * 1.5)) + .05 * np.exp(-d / (r * 4)))[..., None] * np.array((1, .56, .2)))
    full = np.zeros((H, W, 3), np.float32); full[:yy.shape[0]] = np.clip(im, 0, 1); save(full, np.zeros_like(A), 0, 216, f'twinkle{g}', .5)

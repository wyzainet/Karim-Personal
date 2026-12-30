"""Works out where the page's few moving things go, from the finished pictures: places.py <looks folder> <city passes folder> <places.ts>"""
import sys, numpy as np
from PIL import Image
LOOKS, PASSES, OUT = sys.argv[1:4]; FPX, HZ, EYE = 1844, 680, 36
at = lambda x, y, z: (round(1280 + FPX * x / y), round(HZ - FPX * (z - EYE) / y))
WHEEL, LH = (187, 520, 34, 21.0), (286, 690, 12 + 54); wx, wy = at(*WHEEL[:3]); bx, by = at(*LH)
sea = np.load(f'{PASSES}/sea.npy')[..., 0].astype(np.float32); A = np.load(f'{PASSES}/high.npy')[..., 3].astype(np.float32); H, W = sea.shape; S = W / 2560; BOTTOM = 960; rows = []
for l in range(7):
    im = np.asarray(Image.open(f'{LOOKS}/sky{l}.png').convert('RGB')).astype(np.float32) / 255; lum = im @ np.array((.3, .59, .11), np.float32); rng = np.random.default_rng(50 + l); y0, y1 = int((HZ + 5) * S), int(BOTTOM * S)
    y, x = np.mgrid[y0:y1, 0:W]; m = (sea[y0:y1] > .97) * lum[y0:y1] ** 1.6 * (.35 + (y - y0) / (y1 - y0)) ** .5; m /= m.sum(); out = []
    for i in rng.choice(m.size, 260, replace=False, p=m.ravel()):
        yy, xx = y0 + i // W, i % W; c = im[yy, xx]; k = c / max(c.max(), .05); c = np.clip(k * .55 + c * .55 + .12, 0, 1); out += [round(xx / S), round(yy / S), int(min(90, 26 + 90 * lum[yy, xx])), int(c[0] * 255) << 16 | int(c[1] * 255) << 8 | int(c[2] * 255)]
    rows.append('[' + ','.join(map(str, out)) + ']')
rng = np.random.default_rng(4); stars = []
for g in range(3):
    d = []
    while len(d) < 11:
        x, y = rng.uniform(340, 2230), rng.uniform(120, 520)
        if A[int(y * S), int(x * S)] < .01 and np.hypot(x - 1794, y - 205) > 90: r = rng.uniform(1.5, 2.6); d.append(f'radial-gradient(circle at {x / 25.6:.2f}% {y / 10.8:.2f}%, rgb(255 255 255 / .95) 0, rgb(210 225 255 / .35) {r * .5:.2f}px, transparent {r:.2f}px)')
    stars.append("  '" + ', '.join(d) + "',")
open(OUT, 'w').write(f'''// Made by art/places.py from the finished pictures. Picture pixels, 2560 x 1080.
export const WHEEL = {{ x: {wx}, y: {wy}, r: {round(FPX * WHEEL[3] / WHEEL[1])} }}
export const BEACON = {{ x: {bx}, y: {by} }}
export const SEA_BOTTOM = {BOTTOM}
/** A few of the painted stars that brighten and dim, in three groups. */
export const STARS = [
{chr(10).join(stars)}
]
/** Where light catches the waves at each level: x, y, strength in hundredths, colour. */
export const GLINTS: number[][] = [
  {(',' + chr(10) + '  ').join(rows)},
]
'''); print('places', wx, wy, bx, by)

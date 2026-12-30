"""Turns the painted PNGs into the small files the page loads. Usage: export.py <looks folder> <digits folder> <city passes folder> <out folder>"""
import sys, os, glob, numpy as np
from PIL import Image
LOOKS, DIGITS, PASSES, OUT = sys.argv[1:5]; os.makedirs(OUT, exist_ok=True); total = 0
def put(im, name, q, **k):
    global total; f = f'{OUT}/{name}.webp'; im.save(f, quality=q, method=6, **k); total += os.path.getsize(f); print(f'{name:14} {im.width}x{im.height} {os.path.getsize(f) // 1024:4} KB')
for i in range(7): put(Image.open(f'{LOOKS}/sky{i}.png'), f'sky{i}', 86, use_sharp_yuv=True)
for n in ('lights-dusk', 'lights-night', 'wall-dusk', 'wall-night'): put(Image.open(f'{LOOKS}/{n}.png'), n, 86, alpha_quality=92)
for n in range(3): put(Image.open(f'{LOOKS}/twinkle{n}.png'), f'twinkle{n}', 60, alpha_quality=80)
for f in sorted(glob.glob(f'{DIGITS}/*-o*.png')): put(Image.open(f), os.path.basename(f)[:-4], 84, alpha_quality=90)
# for the fireworks: how firelight falls on the city, where the water is, and what stands in front of the sky
load = lambda n: np.load(f'{PASSES}/{n}.npy').astype(np.float32)
fire, sea = load('fire'), load('sea'); a = fire[..., 3]; s = np.clip(sea[..., 0], 0, 1); f = np.clip(fire[..., :3] @ np.array((.3, .59, .11), np.float32) * 1.5, 0, 1) ** (1 / 1.6) * np.clip(a - s, 0, 1)
stack = np.concatenate([f, s, np.clip(a - s, 0, 1)]); im = Image.fromarray((stack * 255 + .5).astype('uint8'), 'L').convert('RGB').resize((1280, 1620), Image.LANCZOS); put(im, 'maps', 88)
r = np.random.default_rng(8); g = r.normal(0, 1, (192, 192)); g = np.clip(np.abs(g) * 9, 0, 26) * np.sign(g); Image.fromarray(np.stack([np.where(g > 0, 255, 0)] * 3 + [np.abs(g)], -1).astype('uint8'), 'RGBA').save(f'{OUT}/grain.png', optimize=True); total += os.path.getsize(f'{OUT}/grain.png'); print('all', total // 1024, 'KB')

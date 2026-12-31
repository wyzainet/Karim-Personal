/** Drawing with wool and snow. Everything is drawn once per set of properties and kept, so a screen that comes back costs nothing. */
import type { GameId } from '@/engine/types'
import { image, type Art } from './art'
import { mix, on } from './wool'

export const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }
const ink = (c: HTMLCanvasElement, often = false) => { const g = c.getContext('2d', { willReadFrequently: often })!; g.imageSmoothingQuality = 'high'; return g }
/** The same "random" numbers every time. */
export const seeded = (seed = 1) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }

const kept = new Map<string, HTMLCanvasElement>()
/** Draws once, then remembers. The oldest drawings are dropped after 160. */
export function keep(key: string, f: () => HTMLCanvasElement): HTMLCanvasElement {
  let c = kept.get(key)
  if (c) { kept.delete(key); kept.set(key, c); return c }
  c = f()
  kept.set(key, c)
  if (kept.size > 160) kept.delete(kept.keys().next().value!)
  return c
}

/** White wool dyed in any colour. */
export const tinted = (n: Art, col: string) => keep(`tint|${n}|${col}`, () => {
  const im = image(n)!, c = canvas(im.width, im.height), g = ink(c)
  g.drawImage(im, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height)
  g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.55; g.drawImage(im, 0, 0); g.globalAlpha = 1
  g.globalCompositeOperation = 'lighter'; g.fillStyle = mix('#000000', col, 0.09); g.fillRect(0, 0, c.width, c.height)
  g.globalCompositeOperation = 'destination-in'; g.drawImage(im, 0, 0)
  return c
})
export const sized = (n: Art, col: string, w: number) => keep(`size|${n}|${col}|${Math.round(w)}`, () => { const s = tinted(n, col), c = canvas(w, (w * s.height) / s.width); ink(c).drawImage(s, 0, 0, c.width, c.height); return c })

// ---------- knitting ----------
type Chart = (c: number, r: number) => string | null
const sts = new Map<string, HTMLCanvasElement[]>()
const stitches = (col: string, cw: number) => {
  const k = col + cw; let s = sts.get(k)
  if (!s) { const z = Math.ceil(cw * 1.62); s = (['stitch0', 'stitch1', 'stitch2'] as const).map(n => { const c = canvas(z, z); ink(c).drawImage(tinted(n, col), 0, 0, z, z); return c }); sts.set(k, s) }
  return s
}
const shadow = new Map<string, string>()
const under = (q: string) => { let v = shadow.get(q); if (!v) { v = mix(q, '#0a0612', 0.58); shadow.set(q, v) } return v }
/** Knits a chart (column, row -> colour or null) stitch by stitch. cw = stitch width; a row is 0.8 of that. */
export function work(g: CanvasRenderingContext2D, cols: number, rows: number, cw: number, chart: Chart, x0 = 0, y0 = 0) {
  const ch = cw * 0.8, off = cw * 0.31, oy = cw * 0.41, R = seeded(cols * 31 + rows), grid: (string | null)[] = []
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const q = chart(c, r); grid.push(q); if (q) { g.fillStyle = under(q); g.fillRect(x0 + c * cw - 0.5, y0 + r * ch - 0.5, cw + 1, ch + 1) } }
  for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) { const q = grid[r * cols + c]; if (q) g.drawImage(stitches(q, cw)[(R() * 3) | 0]!, x0 + c * cw - off, y0 + r * ch - oy) }
}
/** The font's capital Y knits up like a T, so draw one with a real fork in it. */
function forkY(g: CanvasRenderingContext2D, l: string, x: number, y: number, H: number) {
  for (let i = 0; i < l.length; i++) if (l[i] === 'Y') {
    const a = x + g.measureText(l.slice(0, i)).width, w = g.measureText('Y').width
    g.save(); g.globalCompositeOperation = 'destination-out'; g.fillRect(a, y - H * 1.12, w * 0.97, H * 1.2); g.restore()
    g.beginPath(); for (const [q, r] of [[0, 1], [0.36, 1], [0.5, 0.68], [0.64, 1], [1, 1], [0.68, 0.38], [0.68, 0], [0.32, 0], [0.32, 0.38]] as const) g.lineTo(a + w * q, y - H * r); g.closePath(); g.fill()
  }
}
/** Letters as a chart. cap = letter height in rows. */
function letters(lines: string[], cap: number, gap = 0.42) {
  const u = 5, vr = 4, font = `400 ${(cap * vr) / 0.73}px 'Rammetto One'`, t = ink(canvas(4, 4)); t.font = font
  const w = Math.ceil(Math.max(...lines.map(l => t.measureText(l).width)) / u) + 2, lh = Math.round(cap * (1 + gap)), low = Math.ceil(cap * 0.3), h = lh * lines.length - Math.round(cap * gap) + low
  const c = canvas(w * u, h * vr), g = ink(c, true); g.font = font; g.textAlign = 'left'; g.textBaseline = 'alphabetic'
  lines.forEach((l, i) => { const x = (w * u - g.measureText(l).width) / 2, y = (i * lh + cap) * vr; g.fillText(l, x, y); forkY(g, l, x, y, cap * vr) })
  const p = g.getImageData(0, 0, c.width, c.height).data, m = new Uint8Array(w * h)
  let last = 0
  for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) { let s = 0; for (let y = 0; y < vr; y++) for (let x = 0; x < u; x++) s += p[((r * vr + y) * c.width + q * u + x) * 4 + 3]!; if (s / (255 * u * vr) > 0.46) { m[r * w + q] = 1; last = r } }
  return { w, h: last + 1, on: (q: number, r: number) => q >= 0 && r >= 0 && q < w && r < h && m[r * w + q] === 1 }
}
function fringeOn(g: CanvasRenderingContext2D, x: number, h: number, a: string, b: string, dir: 1 | -1, len: number) {
  const R = seeded(9), n = Math.max(3, Math.round(h / 11))
  for (let i = 0; i < n; i++) {
    const Y = ((i + 0.5) * h) / n, c = i % 4 === 3 ? b : a, l = len * (0.72 + 0.26 * R()), w = (R() - 0.5) * 12
    for (const [q, lw, ox] of [[mix(c, '#0a0612', 0.5), 11, 1.5], [c, 8, 0], [mix(c, '#ffffff', 0.28), 2.4, -1.6]] as const) { g.strokeStyle = q; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, Y + ox); g.quadraticCurveTo(x + dir * l * 0.5, Y + w + ox, x + dir * l, Y + w * 0.4 + ox); g.stroke() }
  }
}
export interface KnitSpec { lines: string[]; w: number; h?: number; bg: string; fg?: string; trim?: string; fringe?: number; cap?: number; ends?: boolean; edge?: boolean }
export const knitKey = (o: KnitSpec) => `knit|${JSON.stringify(o)}`
/** A knitted banner. The stitch size is worked out so the words fill the width (and height, if given). */
export const knit = (o: KnitSpec) => keep(knitKey(o), () => {
  const fr = o.fringe ?? 0, room = o.w - fr * 2, px = o.ends ? 9 : 5, py = 4
  // long words get coarser letters before the stitches become too fine to see
  let cap = o.cap ?? 14, T = letters(o.lines, cap)
  while (!o.cap && cap > 11 && room / (T.w + px * 2) < 3.9) T = letters(o.lines, --cap)
  let cw = Math.min(14, room / (T.w + px * 2)); if (o.h) cw = Math.min(cw, o.h / ((T.h + py * 2) * 0.8 + 0.5)); cw = Math.max(1.8, Math.floor(cw * 20) / 20)
  const ch = cw * 0.8, cols = Math.max(T.w + 4, Math.round(room / cw)), rows = o.h ? Math.max(T.h + 4, Math.round((o.h - cw * 0.5) / ch)) : T.h + py * 2, x0 = Math.round((cols - T.w) / 2), y0 = Math.round((rows - T.h) / 2)
  const fg = o.fg ?? on(o.bg), tr = o.trim ?? fg, c = canvas(cols * cw + fr * 2, rows * ch + cw * 0.5), g = ink(c)
  if (fr) { fringeOn(g, fr, rows * ch, o.bg, tr, -1, fr); fringeOn(g, c.width - fr, rows * ch, o.bg, tr, 1, fr) }
  work(g, cols, rows, cw, (q, r) => {
    if (T.on(q - x0, r - y0)) return fg
    const e = Math.min(r, rows - 1 - r)
    if (o.edge !== false) {
      if (e === 1) return tr
      if (e === 2 && rows > 24 && q % 4 < 2) return tr
      const s = Math.min(q, cols - 1 - q); if (o.ends && (s === 2 || s === 3 || s === 6)) return tr
    }
    return o.bg
  }, fr, cw * 0.2)
  return c
})
/** A striped scarf with diamonds, w wide: the bars on the leaderboard. */
export const bar = (col: string, w: number, h: number) => keep(`bar|${col}|${w}|${h}`, () => {
  const dk = mix(col, on(col), 0.62), c = canvas(w, h), g = ink(c), cw = h / 10.4, cols = Math.floor((w - h * 0.48) / cw), rs = 12
  work(g, cols, rs, cw, (q, k) => { const z = (cols - q) % 22; if (z < 2 || z === 4) return dk; if (z > 9 && z < 18 && Math.abs(z - 13.5) + Math.abs(k - 5.5) < 3.2) return dk; return col }, 0, 2)
  for (let i = 0; i < 9; i++) { const y = h * (0.07 + i * 0.107); g.strokeStyle = i % 3 ? col : dk; g.lineWidth = h * 0.07; g.lineCap = 'round'; g.beginPath(); g.moveTo(cols * cw, y); g.lineTo(w - 6 - ((i * 7) % 13), y + ((i * 5) % 7) - 3); g.stroke() }
  return c
})

// ---------- the seven knitted patches ----------
type G = CanvasRenderingContext2D
const dot = (g: G, x: number, y: number, r: number) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
const oval = (g: G, x: number, y: number, a: number, b: number, t = 0) => { g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.fill() }
const W = '#fff6e6', R = '#c23a2e', A = '#ffc24d', N = '#17223f', O = '#e8842e', S = '#dcebf7'
const EMBLEM: Record<GameId, [string, (g: G) => void]> = {
  likely: ['#2f5f9e', g => { g.fillStyle = W; dot(g, 50, 74, 21); dot(g, 50, 45, 14.5); g.fillStyle = R; g.fillRect(35, 27, 30, 6.5); g.beginPath(); g.moveTo(37, 28); g.quadraticCurveTo(50, 6, 63, 28); g.fill(); g.fillStyle = A; dot(g, 50, 13, 5); g.fillStyle = O; g.fillRect(50, 45, 13, 4.5); g.fillStyle = N; g.fillRect(43, 39, 4, 4); g.fillRect(53, 39, 4, 4); g.fillRect(48, 64, 4, 4); g.fillRect(48, 74, 4, 4); g.fillStyle = R; g.fillRect(36, 56, 28, 5); g.fillRect(56, 60, 6, 12) }],
  imposter: ['#4a3578', g => { g.fillStyle = N; oval(g, 50, 88, 32, 22); g.fillStyle = W; dot(g, 50, 52, 21); g.fillStyle = N; g.fillRect(22, 32, 56, 8); g.fillRect(33, 10, 34, 24); g.fillStyle = R; g.fillRect(33, 26, 34, 6); g.fillStyle = N; g.fillRect(29, 45, 42, 12); g.fillStyle = W; g.fillRect(37, 48, 7, 6); g.fillRect(56, 48, 7, 6); g.fillStyle = R; g.beginPath(); g.moveTo(50, 76); g.lineTo(42, 88); g.lineTo(58, 88); g.fill() }],
  clash: ['#23573f', g => { g.strokeStyle = A; g.lineWidth = 6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(14, 72); g.lineTo(70, 72); g.quadraticCurveTo(88, 70, 84, 50); g.stroke(); g.fillStyle = R; g.fillRect(18, 50, 54, 8); g.fillStyle = W; g.fillRect(24, 58, 5, 13); g.fillRect(46, 58, 5, 13); g.fillRect(64, 58, 5, 13); dot(g, 46, 27, 9); g.fillStyle = O; g.fillRect(34, 35, 22, 16); g.fillRect(14, 33, 22, 5); g.fillRect(50, 44, 16, 6) }],
  who: ['#d99a2b', g => { g.fillStyle = R; g.beginPath(); g.moveTo(22, 86); g.lineTo(25, 45); g.quadraticCurveTo(28, 15, 50, 15); g.quadraticCurveTo(72, 15, 75, 45); g.lineTo(78, 86); g.fill(); g.fillStyle = W; oval(g, 50, 45, 22, 12); g.fillStyle = N; g.fillRect(37, 41, 7, 8); g.fillRect(55, 41, 7, 8); g.fillStyle = W; for (let i = 0; i < 6; i++) g.fillRect(26 + i * 8.6, 70, 4.5, 4.5) }],
  act: ['#1f6f78', g => { for (const [x, s] of [[28, 1], [72, -1]] as const) { g.save(); g.translate(x, 52); g.scale(s, 1); g.rotate(0.16); g.fillStyle = A; oval(g, 0, -8, 13, 22); oval(g, 14, 2, 5.5, 12, 0.5); g.fillStyle = R; g.fillRect(-11, 14, 22, 13); g.restore() } g.fillStyle = W; g.fillRect(48, 12, 4, 12); g.fillRect(36, 15, 4, 8); g.fillRect(60, 15, 4, 8) }],
  bluff: ['#7fb6d6', g => { g.fillStyle = N; oval(g, 50, 74, 34, 13); g.strokeStyle = W; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 60); g.lineTo(8, 46); g.moveTo(80, 60); g.lineTo(94, 50); g.stroke(); g.save(); g.translate(50, 44); g.rotate(-1.1); g.fillStyle = R; oval(g, 4, 0, 25, 13); g.beginPath(); g.moveTo(-16, 0); g.lineTo(-32, -14); g.lineTo(-32, 14); g.fill(); g.fillStyle = A; g.fillRect(0, -10, 5, 20); g.fillStyle = W; dot(g, 17, -4, 5); g.fillStyle = N; g.fillRect(16, -6, 4, 4); g.restore() }],
  doodle: ['#8a3324', g => { g.fillStyle = A; g.fillRect(16, 14, 68, 72); g.fillStyle = S; g.fillRect(23, 21, 54, 58); g.strokeStyle = N; g.lineWidth = 5.4; g.beginPath(); g.arc(50, 50, 20, 0, 7); g.stroke(); g.fillStyle = N; g.fillRect(40, 42, 6, 7); g.fillRect(56, 38, 6, 9); g.beginPath(); g.arc(50, 54, 9, 0.1, 2.7); g.stroke(); g.fillStyle = R; g.fillRect(47, 22, 4, 12); g.fillRect(53, 24, 4, 9) }],
}
const three = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16))
export const patch = (id: GameId, size: number) => keep(`patch|${id}|${Math.round(size)}`, () => {
  const n = 40, rows = 50, cw = size / (n + 1), [bg, draw] = EMBLEM[id], q = canvas(400, 400), g = ink(q, true); g.fillStyle = bg; g.fillRect(0, 0, 400, 400); g.scale(4, 4); draw(g)
  const p = g.getImageData(0, 0, 400, 400).data, pal = [bg, W, R, A, N, O, S], pr = pal.map(three), c = canvas(size, size)
  work(ink(c), n, rows, cw, (a, b) => {
    const x = (a + 0.5) / n, y = (b + 0.5) / rows, d = Math.hypot(x - 0.5, y - 0.5) * 2
    if (d > 1) return null
    if (d > 0.94) return W
    if (d > 0.88) return mix(bg, '#0a0612', 0.3)
    const i = (Math.min(399, (y * 400) | 0) * 400 + Math.min(399, (x * 400) | 0)) * 4
    let m = 1e9, k = 0; pr.forEach((v, j) => { const e = (v[0]! - p[i]!) ** 2 + (v[1]! - p[i + 1]!) ** 2 + (v[2]! - p[i + 2]!) ** 2; if (e < m) { m = e; k = j } })
    return pal[k]!
  }, cw / 2, cw / 2)
  return c
})

// ---------- snow ----------
/** A low drift of real snow. */
export const mound = (w: number, h: number, seed = 0) => keep(`mound|${w}|${h}|${seed}`, () => {
  const c = canvas(w, h), g = ink(c), im = image('bank')!, r = seeded(seed + 3), n = 9
  g.beginPath(); g.moveTo(0, h); let px = 0, py = h
  for (let i = 0; i <= n; i++) { const u = i / n, X = u * w, Y = h * (1 - Math.sin(Math.PI * u) ** 0.42 * (0.8 + r() * 0.16)) + 1; g.quadraticCurveTo(px, py, (px + X) / 2, (py + Y) / 2); px = X; py = Y }
  g.lineTo(w, h); g.closePath(); g.clip()
  const s = im.width * 0.34; g.drawImage(im, (0.08 + (seed % 4) * 0.15) * im.width, im.height * 0.12, s, Math.min(im.height * 0.8, ((s * h) / w) * 1.6), 0, 0, w, h)
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, 'rgba(240,246,255,.55)'); q.addColorStop(0.5, 'rgba(210,224,250,.12)'); q.addColorStop(1, 'rgba(46,66,120,.45)'); g.fillStyle = q; g.fillRect(0, 0, w, h)
  return c
})
export const mug = (col: string, size: number) => keep(`mug|${col}|${Math.round(size)}`, () => {
  const c = canvas(size, size), g = ink(c), k = size / 250; g.drawImage(tinted('mug_n', col), 0, 0, size, size)
  // the marshmallows stay white
  g.beginPath(); g.ellipse(104 * k, 47 * k, 86 * k, 23 * k, 0, 0, 7); g.clip(); g.drawImage(image('mug_n')!, 0, 0, size, size)
  return c
})
/** A picture made small and soft once, so nothing has to be blurred while the show runs. */
export const soft = (n: Art) => keep(`soft|${n}`, () => { const a = canvas(120, 68), c = canvas(480, 270), g = ink(c); ink(a).drawImage(image(n)!, 0, 0, 120, 68); g.filter = 'blur(5px)'; g.drawImage(a, -10, -6, 500, 282); return c })
export const flake = (r: number, blurry: boolean) => keep(`flake|${r}|${blurry}`, () => {
  const c = canvas(r * 2 + 2, r * 2 + 2), g = ink(c), q = g.createRadialGradient(r + 1, r + 1, 0, r + 1, r + 1, r)
  q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(blurry ? 0.25 : 0.55, `rgba(248,251,255,${blurry ? 0.55 : 0.9})`); q.addColorStop(1, 'rgba(235,243,255,0)'); g.fillStyle = q; g.fillRect(0, 0, c.width, c.height)
  return c
})
/** One broken piece of packed snow; five shapes. */
export const chunk = (k: number) => keep(`chunk|${k}`, () => {
  const c = canvas(72, 72), g = ink(c), r = seeded(k + 21), n = 7 + (k % 3), P = Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + r() * 0.5, d = 20 + r() * 13; return [36 + Math.cos(a) * d, 36 + Math.sin(a) * d * 0.86] as const })
  const way = (Q: readonly (readonly [number, number])[]) => { g.beginPath(); Q.forEach(([x, y]) => g.lineTo(x, y)); g.closePath() }
  g.lineJoin = 'round'; way(P); const q = g.createLinearGradient(14, 8, 58, 66); q.addColorStop(0, '#ffffff'); q.addColorStop(0.45, '#dbe6fa'); q.addColorStop(1, '#7f93c4'); g.fillStyle = q; g.strokeStyle = q; g.lineWidth = 6; g.fill(); g.stroke()
  g.globalAlpha = 0.5; way(P.map(([x, y]) => [(x - 36) * 0.55 + 31, (y - 36) * 0.5 + 28] as const)); g.fillStyle = '#ffffff'; g.fill()
  return c
})

// ---------- the enormous Fair Isle scarf that sweeps between screens ----------
const CEDARS = ['....#....', '...###...', '..#####..', '....#....', '..#####..', '.#######.', '....#....', '.#######.', '#########', '....#....', '....#....']
const FLAKES = ['#..#..#..', '.#.#.#...', '..###....', '#######..', '..###....', '.#.#.#...', '#..#..#..']
const GOATS = ['.#.....#...', '..#....##..', '..#######..', '.#.#####...', '...#####...', '...#...#...', '...#...#...']
const BANDS = [['#b8322a', '#fbe8c6', '#22497e', '#ffc24d'], ['#22573f', '#fbe8c6', '#b8322a', '#ffc24d'], ['#23477c', '#fbe8c6', '#b8322a', '#9fcbe4']]
export const SCARF_W = 2300
export const scarf = (k: number) => keep(`scarf|${k % 3}`, () => {
  const [a, b, c, e] = BANDS[k % 3] as [string, string, string, string], cw = 20, cols = 100, rows = 70, f = 150, cv = canvas(cols * cw + f * 2, 1110), g = ink(cv)
  fringeOn(g, f, 1110, a, b, -1, f); fringeOn(g, cv.width - f, 1110, a, b, 1, f)
  const M = (A: string[], q: number, r: number, w: number, x0 = 0) => A[r]?.[(((q + x0) % w) + w) % w] === '#'
  work(g, cols, rows, cw, (q, y) => {
    if (y < 2) return b
    if (y < 9) return M(FLAKES, q, y - 2, 9) ? b : a
    if (y === 10 || y === 13 || y === 29 || y === 41) return e
    if (y === 11 || y === 12) return (q + (y === 12 ? 1 : 0)) % 2 ? c : e
    if (y >= 16 && y < 27) return M(CEDARS, q, y - 16, 13, 2) ? b : c
    if (y > 13 && y < 29) return c
    if (y > 29 && y < 41) return y > 31 && y < 39 && M(GOATS, q, y - 32, 14) ? b : a
    if (y === 43 || y === 46 || y === 47 || y === 61) return b
    if (y === 44 || y === 45) return (q >> 1) % 2 ? b : c
    if (y > 47 && y < 60) return y >= 49 && M(CEDARS, q, y - 49, 13, 8) ? e : c
    if (y > 62) return M(FLAKES, q, y - 63, 9, 4) ? b : a
    return a
  }, f, 0)
  return cv
})
/** The shortest way to break words over n lines. */
export function split(s: string, n = 2): string[] {
  const w = s.trim().split(/\s+/); if (w.length <= n) return w
  let best: string[] = [s], m = 1e9
  const go = (i: number, a: string[]) => {
    if (a.length === n - 1) { const L = [...a, w.slice(i).join(' ')], q = Math.max(...L.map(x => x.length)); if (q < m) { m = q; best = L } return }
    for (let j = i + 1; j <= w.length - (n - 1 - a.length); j++) go(j, [...a, w.slice(i, j).join(' ')])
  }
  go(0, []); return best
}

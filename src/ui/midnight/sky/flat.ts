import type { Frame, Painter } from './gl'
import type { Pictures } from './pictures'
import { BULBS } from './places'
import { cedar, heart, snowflake, type Shell } from './shells'
import { GROUND, LINES, WIDE, WIND, seeded, type RGB } from './units'

/** The plain version, for a computer whose graphics card can't run the real one: the same village, clock and shells, with fewer sparks and no smoke. */
export class FlatPainter implements Painter {
  lost = false
  private g: CanvasRenderingContext2D
  private still = document.createElement('canvas'); private key = ''
  private dirs: number[][]; private flakes: number[][]
  private dots = { snowflake: snowflake(), cedar: cedar(), heart: heart() }
  constructor(private canvas: HTMLCanvasElement, private art: Pictures) {
    this.g = canvas.getContext('2d', { alpha: false })!; const r = seeded(4)
    this.dirs = Array.from({ length: 96 }, () => { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, .85 + r() * .3] })
    this.flakes = Array.from({ length: 220 }, () => [r(), r(), r() ** 2, r()])
  }
  resize(w: number, h: number) { this.canvas.width = w; this.canvas.height = h; this.key = '' }
  write() {}
  dispose() {}

  /** Sky, mountains and village change slowly, so they are only painted again when more windows come on. */
  private scene(f: Frame) {
    const { width: w, height: h } = this.canvas, key = `${w}|${h}|${Math.round(f.mood.awake * 60)}|${Math.round(f.mood.strings * 20)}`
    if (key === this.key) return
    this.key = key; const s = this.still; s.width = w; s.height = h; const g = s.getContext('2d')!, k = Math.max(w / 1920, h / 1080), W = 1920 * k, H = 1080 * k, x = (w - W) / 2, y = (h - H) / 2
    // the village first, by itself: its mask cuts out the sky
    const cut = document.createElement('canvas'); cut.width = w; cut.height = h; const c = cut.getContext('2d')!
    c.drawImage(this.art.village, x, y, W, H); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, f.mood.awake * 1.05); c.drawImage(this.amber ??= amberOf(this.art.windows), x, y, W, H)
    const night = g.createLinearGradient(0, 0, 0, h * .62); night.addColorStop(0, '#0a1024'); night.addColorStop(1, '#26365f'); g.fillStyle = night; g.fillRect(0, 0, w, h)
    const r = seeded(8); g.fillStyle = '#cfdcff'; for (let i = 0; i < 190; i++) { g.globalAlpha = .15 + .7 * r() ** 3; const q = .6 + r(); g.fillRect(r() * w, r() * h * .45, q, q) }
    const mx = x + W * .232, my = y + H * .148, halo = g.createRadialGradient(mx, my, 0, mx, my, H * .24); for (let i = 0; i <= 8; i++) halo.addColorStop(i / 8, `rgb(190 210 255 / ${(.5 * (1 - i / 8) ** 2.6).toFixed(3)})`)
    g.globalAlpha = 1; g.fillStyle = halo; g.fillRect(0, 0, w, h); g.fillStyle = '#f3efe2'; g.beginPath(); g.arc(mx, my, H * .032, 0, 7); g.fill()
    // the pictures have a black sky, so adding them would do; screening keeps the mountains solid enough
    g.globalCompositeOperation = 'source-over'; this.solid ??= alphaOf(this.art.mask); c.globalCompositeOperation = 'destination-in'; c.globalAlpha = 1; c.drawImage(this.solid, x, y, W, H); g.drawImage(cut, 0, 0)
    g.globalCompositeOperation = 'lighter'
    if (f.mood.strings > 0) BULBS.forEach((b, i) => { if (i / BULBS.length > f.mood.strings) return; g.fillStyle = ['#ffc070', '#ff5a40', '#64ff80', '#ffd27a'][b[3] - 1] ?? '#ffc070'; const q = 150 / b[2] * k; g.globalAlpha = .9; g.beginPath(); g.arc(x + b[0] * W, y + b[1] * H, q, 0, 7); g.fill(); g.globalAlpha = .13; g.beginPath(); g.arc(x + b[0] * W, y + b[1] * H, q * 4, 0, 7); g.fill() })
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  private solid?: HTMLCanvasElement; private amber?: HTMLCanvasElement

  draw(f: Frame) {
    this.scene(f)
    const g = this.g, { width: w, height: h } = this.canvas, k = Math.max(w / WIDE, h / LINES), X = (x: number) => w / 2 + x * k, Y = (y: number) => h / 2 - (y - LINES / 2) * k
    const css = (c: RGB, m: number) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v ** (1 / 2.2) * m))).join(' ')})`
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.drawImage(this.still, 0, 0)
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'
    const glow = (x: number, y: number, r: number, c: string, a: number) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, c); q.addColorStop(1, 'rgb(0 0 0 / 0)'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2) }
    for (const l of f.lights.slice(0, 5)) glow(X(l.x), Y(l.y), 230 * k, css([l.r, l.g, l.b], 1), .16)
    glow(w / 2, h * f.mood.at, h * .6, 'rgb(255 190 110)', .10 * f.mood.warm + .42 * f.mood.breath)
    if (f.mood.ring >= 0) { const far = f.mood.ring / (f.t >= 0 ? 2.6 : 1); g.strokeStyle = '#ffc27a'; for (const [wide, a] of [[.05, .05], [.012, .16]] as const) { g.globalAlpha = a * f.mood.strength * (1 - far); g.lineWidth = wide * h; g.beginPath(); g.arc(w / 2, h * f.mood.at, h * (.2 + .9 * far ** .78), 0, 7); g.stroke() } }
    for (const s of f.shells) { const a = f.t - s.at; if (a < 0) this.rise(g, s, 1 + a / s.rise, X, Y, k); else if (s.kind !== 'comet') this.flower(g, s, a, f.quality, X, Y, k, css) }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#e9f0ff'
    for (let i = 0; i < this.flakes.length * (f.calm ? .5 : 1); i++) { const [a, b, z, r] = this.flakes[i] as [number, number, number, number], y = (b + f.t * (.03 + .07 * z)) % 1, x = (a + f.t * .006 + Math.sin(f.t * (.2 + .3 * r) + r * 40) * .006 + 40) % 1; g.globalAlpha = .3 + .5 * z; g.beginPath(); g.arc(x * w, ((y + 1) % 1) * h, (.8 + 2.2 * z) * k * .9, 0, 7); g.fill() }
    g.globalAlpha = 1
  }
  private rise(g: CanvasRenderingContext2D, s: Shell, u: number, X: (x: number) => number, Y: (y: number) => number, k: number) {
    const h = 1 - (1 - u) ** 2, x = s.from + (s.x - s.from) * (u + h) / 2, y = GROUND + (s.y - GROUND) * h
    g.globalAlpha = .8; g.strokeStyle = '#ffcf8a'; g.lineWidth = 1.3 * k; g.beginPath(); g.moveTo(X(x), Y(y)); g.lineTo(X(x), Y(Math.max(GROUND, y - 26 * (1 - u) - 4))); g.stroke()
  }
  private flower(g: CanvasRenderingContext2D, s: Shell, age: number, quality: number, X: (x: number) => number, Y: (y: number) => number, k: number, css: (c: RGB, m: number) => string) {
    const shape = s.kind === 'snowflake' || s.kind === 'cedar' || s.kind === 'heart' ? this.dots[s.kind] : null, from = s.shape === 5 ? GROUND : s.y, a = age / s.life, back = Math.min(age, s.trail)
    const at = (x: number, y: number, m: number, t: number) => { const e = (1 - Math.exp(-s.drag * t)) / s.drag, v = s.reach * s.drag * m; return [X(s.x + x * v * e + WIND * (t - e)), Y(from + y * v * e - s.gravity / s.drag * (t - e))] as const }
    const full = Math.max(0, Math.min(1, (1.05 - a) * 1.8)), wide = Math.max(1, s.width * 1.6 * k)
    for (const part of shape ? [0, 1] : [0]) {
      const trail = new Path2D(), head = new Path2D()   // the trail is thin and faint, the star at its end bright
      g.strokeStyle = css(a < .05 ? [1, 1, .9] : part || a > .55 ? s.c2 : s.c1, 1.05)
      const n = shape ? shape.length : Math.round(this.dirs.length * quality)
      for (let i = 0; i < n; i++) {
        const d = shape ? shape[i]! : this.dirs[i]!; if (shape && d[2] !== part) continue
        const m = shape ? 1 : d[2]!, x = s.shape === 5 ? d[0]! * .3 : s.shape === 2 ? Math.cos(i / n * 6.283) : d[0]!, y = s.shape === 5 ? Math.abs(d[1]!) : s.shape === 2 ? Math.sin(i / n * 6.283) * .6 : d[1]!, p = at(x, y, m, age), h = at(x, y, m, age - back * .22), q = at(x, y, m, age - back); trail.moveTo(q[0], q[1]); trail.lineTo(h[0], h[1]); head.moveTo(h[0], h[1]); head.lineTo(p[0], p[1] + .1)
      }
      g.globalAlpha = full * .42; g.lineWidth = wide * .7; g.stroke(trail); g.globalAlpha = full; g.lineWidth = wide; g.stroke(head)
    }
  }
}
/** The windows' light, warmer: by itself it is nearly white. */
function amberOf(img: HTMLImageElement) {
  const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d')!
  g.drawImage(img, 0, 0); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#ffc067'; g.fillRect(0, 0, c.width, c.height); return c
}
/** The mask's red channel as see-through and solid. */
function alphaOf(mask: HTMLImageElement) {
  const c = document.createElement('canvas'); c.width = mask.naturalWidth; c.height = mask.naturalHeight; const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(mask, 0, 0)
  const d = g.getImageData(0, 0, c.width, c.height); for (let i = 0; i < d.data.length; i += 4) d.data[i + 3] = d.data[i]!; g.putImageData(d, 0, 0); return c
}

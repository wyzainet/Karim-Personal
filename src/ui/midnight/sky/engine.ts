import { ease, mood } from '../clock'
import { FlatPainter } from './flat'
import { GLPainter, type Frame, type Light, type Painter } from './gl'
import { Pace } from './pace'
import { pictures, type Pictures } from './pictures'
import { type Shell } from './shells'
import { Programme, SMOKE } from './show'

/** A firework just opened, or (`launch`) just left the ground: how big it is and how much later its sound arrives. */
export interface Boom { size: number; delayMs: number; launch?: boolean }
export interface Options { now: () => number; midnightAt: number; onBoom?: (b: Boom) => void; /** 0.3 to 1: keep this quality instead of finding out what the computer can do */ quality?: number }

/**
 * Draws the scene for whatever the show's clock says. It keeps nothing from one frame to the next except the clock and the quality,
 * so a reload, a sleeping laptop or a jump in time always lands on the right picture.
 */
export class Engine {
  /** The last second, for the demo page and tests. */
  readonly stats = { fps: 0, cpuMs: 0, worstMs: 0, quality: 1, shells: 0, plain: false, shots: 0 }
  private painter?: Painter
  private canvas = document.createElement('canvas'); private art?: Pictures
  private programme: Programme
  private raf = 0; private gone = false
  private t = NaN; private read = NaN; private last = 0; private still = 0; private drawn = 0
  private pace = new Pace()
  private n = 0; private cpu = 0; private worst = 0; private since = 0
  private smoke: Shell[] = []; private wash = new Float32Array(9); private pool: Light[] = Array.from({ length: 48 }, () => ({ x: 0, y: 0, r: 0, g: 0, b: 0 })); private lights: Light[] = []
  private dots?: Float32Array
  /** the words stand on a stage of 1920 x 1080, the picture covers the whole screen: how much smaller the stage is than the picture */ private fit = 1
  private calm: MediaQueryList
  private watch = new ResizeObserver(() => this.resize())

  constructor(private host: HTMLElement, private o: Options) {
    this.canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; this.canvas.setAttribute('aria-hidden', 'true'); host.prepend(this.canvas)
    this.calm = matchMedia('(prefers-reduced-motion: reduce)'); this.calm.addEventListener('change', this.onCalm); this.programme = new Programme(this.calm.matches)
    if (o.quality) this.pace.quality = o.quality
    void this.begin()
  }
  private async begin() {
    for (let wait = 500; !this.gone; wait = Math.min(8000, wait * 2)) {
      try {
        const art = await pictures(); if (this.gone) return
        this.art = art; const gl = new URLSearchParams(location.search).has('plain') ? null : GLPainter.create(this.canvas, art)
        if (gl) this.painter = gl; else this.plain()
        this.watch.observe(this.host); addEventListener('resize', this.soon); this.resize(); document.addEventListener('visibilitychange', this.onSeen); this.onSeen(); return
      } catch { await new Promise((r) => setTimeout(r, wait)) }   // no connection yet
    }
  }
  /** The version for a computer without a graphics card. A canvas that has once been asked for WebGL can't be drawn on in the plain way, so it gets a new one. */
  private plain() {
    this.painter?.dispose(); const c = this.canvas.cloneNode() as HTMLCanvasElement; this.canvas.replaceWith(c); this.canvas = c
    this.painter = new FlatPainter(c, this.art!); this.stats.plain = true; const q = this.o.quality; this.pace = new Pace(); if (q) this.pace.quality = q
  }
  private onCalm = () => { this.programme = new Programme(this.calm.matches) }
  private onSeen = () => { cancelAnimationFrame(this.raf); this.raf = 0; if (!document.hidden && !this.gone) { this.last = 0; this.raf = requestAnimationFrame(this.frame) } }
  private soon = () => requestAnimationFrame(() => this.resize())   // after the stage has found its new size
  /** One pixel for each of the screen's, up to full HD; the letters are drawn separately and stay sharp on any screen. */
  private resize() {
    const b = this.host.getBoundingClientRect(); if (!b.width || !b.height || !this.painter) return
    const k = Math.min(devicePixelRatio || 1, 1920 / b.width, 1080 / b.height) * (this.pace.quality > .5 ? 1 : .72)
    this.painter.resize(Math.round(b.width * k), Math.round(b.height * k)); this.still = 0
    const wide = b.width / b.height / (16 / 9); this.fit = Math.min(wide, 1 / wide); this.pen()
    // a new size wipes the picture: draw it again before anybody can see the hole
    if (Number.isFinite(this.t) && !this.painter.lost) this.painter.draw(this.picture(this.t, this.programme.at(this.t)))
  }
  /** Dots of the year's shape, for the sparks that write it: x, y (lines from the middle of the stage, up), when (seconds after midnight), a random number. */
  write(dots: Float32Array) { this.dots = dots; this.pen() }
  private pen() { this.still = 0; if (this.dots) this.painter?.write(this.dots.map((v, i) => i % 4 === 0 ? v * this.fit : i % 4 === 1 ? 270 + v * this.fit : v)) }
  dispose() { this.gone = true; cancelAnimationFrame(this.raf); this.watch.disconnect(); removeEventListener('resize', this.soon); document.removeEventListener('visibilitychange', this.onSeen); this.calm.removeEventListener('change', this.onCalm); this.painter?.dispose(); this.canvas.remove() }

  /** Follows the show's clock smoothly: small corrections are spread out, big jumps are taken at once. */
  private clock(dt: number) {
    const real = (this.o.now() - this.o.midnightAt) / 1000
    if (real === this.read) this.t = real   // a clock that stands still (photos)
    else { const next = this.t + dt, off = real - next; this.t = !Number.isFinite(next) || Math.abs(off) > .25 ? real : next + off * .06 }
    this.read = real; return this.t
  }

  private frame = (now: number) => {
    this.raf = requestAnimationFrame(this.frame)
    const gap = this.last ? now - this.last : 16.7, start = performance.now(); this.last = now
    const before = this.t, t = this.clock(gap / 1000), painter = this.painter!
    if (painter.lost) return
    if (t !== before && t < -12 && (++this.drawn === 60 || (before < -14 && t >= -14))) this.rehearse()
    if (t !== before) this.still = 0; else if (++this.still > 3) return   // a clock that stands still, for photos
    const shells = this.programme.at(t), near = t > -3 && this.o.onBoom && t > before && t - before < 1.5
    // Real booms trail the light by three seconds for each kilometre. These are about 500 m away, softened so that the two still feel joined.
    if (near) {
      this.programme.opened(before, t, (s) => { if (s.kind !== 'comet') this.o.onBoom!({ size: s.size * (s.near ? 1 : .6), delayMs: Math.round(Math.hypot(s.near ? 420 : 900, s.x * .55, s.y * .8) / 343 * 340) }) })
      this.programme.launched(before, t, (s) => this.o.onBoom!({ size: s.size, delayMs: s.near ? 200 : 700, launch: true }))
    }
    painter.draw(this.picture(t, shells)); this.stats.shots++
    this.measure(gap, performance.now() - start, now, shells.length)
  }
  private picture(t: number, shells: readonly Shell[]): Frame {
    this.smoke.length = 0; if (t > 0) this.programme.opened(t - SMOKE, t, this.keep)
    this.light(t, shells)
    const m = mood(t, this.calm.matches); m.at = .5 + (m.at - .5) * this.fit; m.wide *= this.fit
    return { t, mood: m, shells, smoke: this.smoke, lights: this.lights, wash: this.wash, quality: this.pace.quality, calm: this.calm.matches }
  }
  /** Graphics cards prepare each kind of drawing when it is first used, which can take a moment. So two pictures of the show are drawn early and covered at once by the real one: nobody sees them, and midnight doesn't stutter. */
  private rehearse() { for (const t of [3, 55]) this.painter!.draw(this.picture(t, this.programme.at(t))); this.last = 0 }
  private keep = (s: Shell) => { if (this.smoke.length < 34) this.smoke.push(s) }

  /** How much each flower lights the valley. Bright ones flare up in a tenth of a second and fade; `soft` ones only swell. The sum has a soft ceiling. */
  private light(t: number, shells: readonly Shell[]) {
    const L = this.lights, W = this.wash; L.length = 0; W.fill(0); let sum = 0
    for (const s of shells) {
      const a = t - s.at; if (a < 0 || L.length >= this.pool.length) continue
      const fade = Math.max(0, 1 - a / s.life), i = s.glow * s.size * (s.near ? 1 : .35) * fade ** 1.7 * (s.soft ? .42 * Math.min(1, a * 2.6) : (.55 + .70 * Math.exp(-a * 4.5)) * ease(0, .12, a))
      if (i < .008) continue
      const m = Math.min(1, a / (s.life * .6)), hot = Math.exp(-a * 9), l = this.pool[L.length]!
      l.x = s.x; l.y = s.shape === 5 ? 230 : s.y - a * a * 4; l.r = (s.c1[0] + (s.c2[0] - s.c1[0]) * m + hot * .5) * i; l.g = (s.c1[1] + (s.c2[1] - s.c1[1]) * m + hot * .45) * i; l.b = (s.c1[2] + (s.c2[2] - s.c1[2]) * m + hot * .4) * i
      L.push(l); sum += Math.max(l.r, l.g, l.b)
    }
    const k = 1.5 / Math.max(1.5, sum)
    for (const l of L) { l.r *= k; l.g *= k; l.b *= k; const u = Math.min(1, Math.max(-1, l.x / 330)), w = [Math.max(0, -u), 1 - Math.abs(u), Math.max(0, u)]; for (let i = 0; i < 3; i++) { W[i * 3]! += l.r * w[i]!; W[i * 3 + 1]! += l.g * w[i]!; W[i * 3 + 2]! += l.b * w[i]! } }
    L.sort((p, q) => q.r + q.g + q.b - p.r - p.g - p.b)
  }

  private measure(gap: number, cpu: number, now: number, shells: number) {
    if (!this.o.quality) { const was = this.pace.quality; this.pace.frame(gap); if (this.pace.hopeless && !this.stats.plain) { this.plain(); this.resize() } else if ((was > .5) !== (this.pace.quality > .5)) this.resize() }
    this.n++; this.cpu += cpu; this.worst = Math.max(this.worst, cpu)
    if (now - this.since > 1000) { Object.assign(this.stats, { fps: Math.round(this.n * 1000 / (now - this.since)), cpuMs: this.cpu / this.n, worstMs: this.worst, quality: this.pace.quality, shells }); this.n = 0; this.cpu = 0; this.worst = 0; this.since = now }
  }
}

/**
 * Fireworks over the sea.
 *
 * Nothing is simulated step by step: where a spark is at time t is a formula (launch speed, drag, gravity, wind), worked out on the
 * graphics card. The main thread only decides what to launch and when, so a finale costs it a fraction of a millisecond per frame.
 *
 * Internal units: picture pixels at 540 lines high; x from the middle, y up from the horizon.
 */
import { GLRenderer } from './fireworks-gl'
import { FlatRenderer } from './fireworks-2d'
import { HZ, LINES, seeded } from './stage'

export type ShellKind = 'peony' | 'chrysanthemum' | 'willow' | 'palm' | 'ring' | 'heart' | 'crossette' | 'crackle' | 'mine'
export type ShowKind = 'small' | 'podium' | 'midnight'
export interface LaunchOptions {
  /** 0 left edge, 1 right edge of a 16:9 picture */ x?: number
  /** where it bursts: 0 top, 1 bottom; the horizon is at 0.63 */ y?: number
  kind?: ShellKind
  /** hex colours: main, then what it turns into, then the heart of the flower */ colors?: string[]
  /** 1 is a normal shell, 1.6 a very big one */ size?: number
}
export interface BurstEvent { x: number; size: number; delayMs: number }

export type RGB = [number, number, number]
export interface Recipe { n: number; radius: number; drag: number; gravity: number; life: number; trail: number; width: number; core: number; glitter: number; shape: number; split: number; pops: number; glow: number }
export interface Burst extends Recipe { t0: number; x: number; y: number; size: number; seed: number; c1: RGB; c2: RGB; c3: RGB }
export interface Rise { t0: number; dur: number; x0: number; x1: number; y1: number; seed: number; tail: number; color: RGB; shell: Burst }
export interface Light { x: number; y: number; r: number; g: number; b: number }
export interface Puff { t0: number; x: number; y: number; size: number; seed: number }
export interface Frame { t: number; bursts: Burst[]; rises: Rise[]; lights: Light[]; puffs: Puff[]; quality: number; scene: number }
export interface Renderer { resize(w: number, h: number): void; draw(f: Frame): void; clear(): void; dispose(): void; readonly lost: boolean }

//                 stars reach drag gravity life trail width core glitter shape split pops glow
const r = (n: number, radius: number, drag: number, gravity: number, life: number, trail: number, width: number, core: number, glitter: number, shape: number, split = 0, pops = 0, glow = 1): Recipe =>
  ({ n, radius, drag, gravity, life, trail, width, core, glitter, shape, split, pops, glow })
const RECIPES: Record<ShellKind, Recipe> = {
  peony: r(250, 124, 2.3, 34, 1.75, .15, 1.15, .24, 0, 0),
  chrysanthemum: r(210, 132, 1.9, 32, 2.35, .62, .95, 0, .35, 0, 0, 0, 1.1),
  willow: r(190, 140, 1.25, 50, 4.3, 1.55, .85, 0, 1, 0, 0, 0, .9),
  palm: r(120, 128, 1.45, 48, 2.5, 1.0, 1.35, 0, .55, 1, 0, 0, 1),
  ring: r(90, 118, 2.2, 26, 1.95, .13, 1.45, 0, 0, 2, 0, 0, .8),
  heart: r(110, 116, 2.2, 22, 2.2, .13, 1.45, 0, 0, 3, 0, 0, .8),
  crossette: r(112, 120, 1.2, 30, 1.75, .42, 1.25, 0, .15, 4, .72, 0, .8),
  crackle: r(150, 120, 1.9, 36, 1.7, .5, .9, 0, .6, 0, 0, 420, 1),
  mine: r(110, 190, 1.05, 105, 2.0, .42, 1.2, 0, .3, 5, 0, 0, .8),
}

// Salt colours as they really burn: strontium, barium, copper, sodium, magnesium.
export const C = { red: '#ff3a2a', green: '#3dff6a', blue: '#4a7dff', gold: '#ffb84a', silver: '#fff1dc', violet: '#b45cff', orange: '#ff7f27', pink: '#ff5fa8', aqua: '#4fe3ff', lemon: '#ffe45a' }
const PALETTES: string[][] = [[C.red, C.red, C.silver], [C.green, C.green, C.red], [C.blue, C.silver, C.gold], [C.violet, C.aqua, C.lemon], [C.gold, C.red, C.aqua], [C.pink, C.violet, C.silver], [C.aqua, C.blue, C.pink], [C.orange, C.green, C.silver], [C.lemon, C.pink, C.blue]]
const GOLDEN: string[] = [C.gold, '#ff9a3c', C.silver]

export const rgb = (hex: string): RGB => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) / 255) ** 2.2, (((n >> 8) & 255) / 255) ** 2.2, ((n & 255) / 255) ** 2.2] }

interface Cue { t: number; o: LaunchOptions; now?: boolean }

export class FireworksEngine {
  onBurst?: (e: BurstEvent) => void
  /** Fewer, slower shells and no lighting of the scene, for people who ask for less motion. */
  gentle = false
  /** Last second, for the dev page. */
  readonly stats = { fps: 0, cpuMs: 0, worstCpuMs: 0, quality: 1, sparks: 0 }

  private view: Renderer
  private raf = 0
  private clock = 0
  private last = 0
  private bursts: Burst[] = []
  private rises: Rise[] = []
  private puffs: Puff[] = []
  private cues: Cue[] = []
  private flashes: number[] = []
  private scene = 0
  private encore = -1
  private rand = seeded(2027)
  private quality = 1
  private slow = 0
  private smooth = 0
  private n = 0; private cpu = 0; private worst = 0; private since = 0
  private blank = true

  constructor(private canvas: HTMLCanvasElement) {
    this.view = GLRenderer.create(canvas) ?? new FlatRenderer(canvas)
    this.resize()
  }

  /** Match the canvas to the shape it is shown at. It is always 540 lines high, and never wider than the painted scene. */
  resize() {
    const box = this.canvas.getBoundingClientRect(), wide = box.height > 0 ? box.width / box.height : 16 / 9
    this.view.resize(Math.round(LINES * Math.min(64 / 27, Math.max(.5, wide))), LINES)
  }
  start() { if (!this.raf) { this.last = 0; this.raf = requestAnimationFrame(this.tick) } }
  stop() {
    cancelAnimationFrame(this.raf); this.raf = 0; this.cues = []; this.bursts = []; this.rises = []; this.puffs = []; this.encore = -1; this.scene = 0; this.view.clear(); this.blank = true
  }
  dispose() { this.stop(); this.view.dispose() }

  launch(o: LaunchOptions = {}) { this.send(o); this.start() }

  show(kind: ShowKind) {
    this.rand = seeded(kind === 'midnight' ? 2027 : kind === 'podium' ? 71 : Math.floor(this.clock * 1000) + 5)
    const cues = kind === 'midnight' ? midnight(this.rand) : kind === 'podium' ? podium(this.rand) : small(this.rand)
    this.cues = cues.filter((_, i) => !this.gentle || i % 4 === 0).map((c) => ({ ...c, t: c.t + this.clock })).sort((a, b) => a.t - b.t)
    this.encore = kind === 'midnight' ? this.clock + 62 : -1
    this.start()
  }

  private between(a: number, b: number) { return a + (b - a) * this.rand() }
  private pick<T>(list: readonly T[]) { return list[Math.floor(this.rand() * list.length)]! }

  private send(o: LaunchOptions) {
    const kind = o.kind ?? this.pick<ShellKind>(['peony', 'peony', 'chrysanthemum', 'willow', 'palm', 'ring', 'crossette', 'crackle'])
    const size = (o.size ?? this.between(.8, 1.15)) * (this.gentle ? .9 : 1), base = RECIPES[kind], golden = kind === 'willow' || kind === 'palm' || kind === 'crackle'
    const c = o.colors?.length ? o.colors : golden ? GOLDEN : this.pick(PALETTES)
    const x1 = ((o.x ?? this.between(.2, .8)) - .5) * 960, y1 = HZ - (o.y ?? this.between(.12, .34)) * LINES
    const shell: Burst = {
      ...base, t0: 0, x: x1, y: y1, size, seed: this.rand() * 100, radius: base.radius * size, life: base.life * (.86 + .14 * size), n: Math.round(base.n * Math.min(1.35, .55 + .45 * size)), pops: Math.round(base.pops * size),
      width: base.width * (.8 + .2 * size), c1: rgb(c[0]!), c2: rgb(c[1] ?? c[0]!), c3: rgb(c[2] ?? c[0]!),
    }
    if (kind === 'mine') { shell.t0 = this.clock; shell.y = -3; this.burst(shell); return }   // fired straight from the water
    const far = 1.05 + (y1 / HZ) * .75
    this.rises.push({ t0: this.clock, dur: far * (this.gentle ? 1.3 : 1), x0: x1 * .93 + this.between(-26, 26), x1, y1, seed: this.rand() * 100, tail: golden || this.rand() < .45 ? 1 : .35, color: golden ? rgb(C.gold) : rgb('#ffcf8a'), shell })
  }

  private burst(b: Burst) {
    this.bursts.push(b)
    const puffs = Math.min(5, Math.round(2 + 2 * b.size))
    for (let i = 0; i < puffs && this.puffs.length < 64; i++) { const a = this.rand() * 6.283, d = this.rand() * b.radius * .45; this.puffs.push({ t0: b.t0, x: b.x + Math.cos(a) * d, y: b.y + Math.sin(a) * d * .8 + (b.shape === 5 ? 20 : 0), size: b.radius * this.between(.42, .75), seed: this.rand() * 100 }) }
    // Real booms trail the light by three seconds per kilometre. These are about 500 m off, softened so the two still feel joined.
    const metres = Math.hypot(420, b.x * .55, b.y * .8)
    this.onBurst?.({ x: Math.min(1, Math.max(0, b.x / 960 + .5)), size: b.size, delayMs: Math.round(metres / 343 * 1000 * .34) })
  }

  /**
   * How much each burst lights the city and sky. Kept safe for photosensitive guests: at most three bursts in any second may brighten
   * the whole scene; any others only glow. The total also rises gradually and never goes above a soft ceiling.
   */
  private light(dt: number): Light[] {
    const t = this.clock; this.flashes = this.flashes.filter((f) => t - f < 1)
    const out: Light[] = []; let sum = 0
    for (const b of this.bursts) {
      const a = t - b.t0; if (a < 0) continue
      const lit = b as Burst & { flash?: boolean }
      if (lit.flash === undefined) { lit.flash = this.flashes.length < 3 && !this.gentle; if (lit.flash) this.flashes.push(t) }
      const fade = Math.max(0, 1 - a / b.life), i = b.glow * b.size * fade * fade * (lit.flash ? .55 + .75 * Math.exp(-a * 5) : .42 * Math.min(1, a * 3)) * Math.min(1, a / .07)
      if (i < .01) continue
      sum += i; const m = Math.min(1, a / (b.life * .6)), hot = Math.exp(-a * 9)
      out.push({ x: b.x, y: b.y, r: (b.c1[0] + (b.c2[0] - b.c1[0]) * m + hot * .6) * i, g: (b.c1[1] + (b.c2[1] - b.c1[1]) * m + hot * .55) * i, b: (b.c1[2] + (b.c2[2] - b.c1[2]) * m + hot * .45) * i })
    }
    out.sort((p, q) => q.r + q.g + q.b - p.r - p.g - p.b); out.length = Math.min(8, out.length)
    const want = sum > 1.5 ? 1.5 / sum : 1                                  // soft ceiling
    this.scene += Math.max(-dt * 6, Math.min(dt * 5, want - this.scene))    // and no sudden jumps
    return out
  }

  private tick = (now: number) => {
    this.raf = requestAnimationFrame(this.tick)
    const gap = this.last ? now - this.last : 16.7; this.last = now
    const dt = Math.min(gap, 50) / 1000; this.clock += dt   // after a pause the show carries on, it doesn't jump
    if (this.view.lost) return
    const t0 = performance.now(), t = this.clock
    while (this.cues.length && this.cues[0]!.t <= t) this.send(this.cues.shift()!.o)
    if (this.encore > 0 && t > this.encore) { this.send({ x: this.between(.18, .82), size: this.between(.8, 1.25) }); if (this.rand() < .3) this.cues.push({ t: t + .5, o: { x: this.between(.2, .8) } }); this.encore = t + this.between(2.2, 4.4) }
    for (let i = this.rises.length - 1; i >= 0; i--) { const s = this.rises[i]!; if (t >= s.t0 + s.dur) { if (s.shell.t0 === 0) { s.shell.t0 = t; this.burst(s.shell) } if (t > s.t0 + s.dur + .8) this.rises.splice(i, 1) } }
    this.bursts = this.bursts.filter((b) => t - b.t0 < b.life * 1.18 + b.trail + (b.pops ? .8 : 0)); this.puffs = this.puffs.filter((p) => t - p.t0 < 11)
    if (this.bursts.length || this.rises.length || this.puffs.length) { this.view.draw({ t, bursts: this.bursts, rises: this.rises, lights: this.light(dt), puffs: this.puffs, quality: this.quality, scene: this.scene }); this.blank = false }
    else if (!this.blank) { this.view.clear(); this.blank = true }
    this.watch(gap, performance.now() - t0, now)
  }

  /** If frames keep arriving late, draw fewer sparks; if there is room again, bring them back slowly. */
  private watch(gap: number, cpu: number, now: number) {
    if (gap < 250) { if (gap > 21) { this.slow++; this.smooth = 0 } else { this.smooth++; if (this.smooth > 20) this.slow = 0 } }
    if (this.slow >= 10) { this.quality = Math.max(.3, this.quality * .8); this.slow = 0 } else if (this.smooth > 600 && this.quality < 1) { this.quality = Math.min(1, this.quality * 1.15); this.smooth = 0 }
    this.n++; this.cpu += cpu; this.worst = Math.max(this.worst, cpu)
    if (now - this.since > 1000) { Object.assign(this.stats, { fps: Math.round(this.n * 1000 / (now - this.since)), cpuMs: this.cpu / this.n, worstCpuMs: this.worst, quality: this.quality, sparks: Math.round(this.bursts.reduce((s, b) => s + b.n + b.pops, 0) * this.quality) }); this.n = 0; this.cpu = 0; this.worst = 0; this.since = now }
  }
}

// ------------------------------------------------------------------------------------------------ the shows

function small(rand: () => number): Cue[] {
  const k: ShellKind[] = ['peony', 'ring', 'chrysanthemum', 'crackle', 'peony']
  return k.map((kind, i) => ({ t: i * .55 + rand() * .2, o: { kind, x: .25 + ((i * 2) % 5) * .125 + rand() * .05, y: .16 + rand() * .14, size: .75 + rand() * .25 } }))
}

function podium(rand: () => number): Cue[] {
  const q: Cue[] = [], add = (t: number, o: LaunchOptions) => q.push({ t, o })
  for (const x of [.24, .5, .76]) add(0, { kind: 'mine', x, colors: [C.gold, C.silver], size: .8 })
  add(.2, { kind: 'chrysanthemum', x: .5, y: .17, colors: [C.gold, C.silver], size: 1.35 })
  for (let i = 0; i < 4; i++) { const p = PALETTES[(i * 2) % PALETTES.length]!; add(2 + i * 1.3, { kind: 'peony', x: .2 + rand() * .15, y: .2 + rand() * .1, colors: p }); add(2.25 + i * 1.3, { kind: i % 2 ? 'ring' : 'peony', x: .65 + rand() * .15, y: .16 + rand() * .1, colors: p }) }
  add(7.4, { kind: 'heart', x: .5, y: .2, colors: [C.pink, C.red], size: 1.2 }); add(8.6, { kind: 'crossette', x: .3, y: .22, colors: [C.aqua, C.silver] }); add(8.9, { kind: 'crossette', x: .7, y: .22, colors: [C.lemon, C.silver] })
  for (const [i, x] of [.2, .8, .35, .65, .5].entries()) add(10.4 + i * .28, { kind: i === 4 ? 'willow' : 'crackle', x, y: .14 + rand() * .1, size: i === 4 ? 1.5 : 1.05 })
  return q
}

/** One minute over the rocks: openers, colour, gold, a breath, and a finale. */
function midnight(rand: () => number): Cue[] {
  const q: Cue[] = [], add = (t: number, o: LaunchOptions) => q.push({ t, o }), j = (a: number) => (rand() - .5) * a
  // 0-9 s: openers. One great flower, then red, white and green.
  add(0, { kind: 'chrysanthemum', x: .56, y: .17, colors: [C.gold, C.silver, C.silver], size: 1.65 })
  for (const x of [.40, .72]) add(1.9, { kind: 'mine', x, colors: [C.silver, C.gold], size: .9 })
  add(2.6, { kind: 'peony', x: .28, y: .24, colors: [C.red, C.red, C.silver], size: 1.15 }); add(3.0, { kind: 'peony', x: .55, y: .16, colors: [C.silver, C.silver, C.gold], size: 1.25 }); add(3.4, { kind: 'peony', x: .80, y: .24, colors: [C.green, C.green, C.silver], size: 1.15 })
  add(5.4, { kind: 'palm', x: .40, y: .22, size: 1.2 }); add(6.0, { kind: 'palm', x: .70, y: .20, size: 1.2 }); add(7.6, { kind: 'chrysanthemum', x: .5, y: .15, colors: [C.violet, C.silver], size: 1.4 })
  // 9-26 s: colour volleys, three at a time, crossing the sky
  for (let v = 0; v < 8; v++) {
    const t = 9.4 + v * 2.05, p = PALETTES[(v * 4 + 2) % PALETTES.length]!, p2 = PALETTES[(v * 4 + 5) % PALETTES.length]!, dir = v % 2 ? 1 : -1
    for (let i = 0; i < 3; i++) add(t + i * .26, { kind: v % 4 === 3 ? 'ring' : v % 4 === 1 && i === 1 ? 'crossette' : 'peony', x: .5 + dir * (i - 1) * .25 + j(.05), y: .18 + (i % 2) * .08 + j(.05), colors: i % 2 ? p2 : p, size: .85 + rand() * .3 })
    if (v % 2 === 0) add(t + .9, { kind: 'mine', x: .5 - dir * .22 + j(.06), colors: [p[0]!, C.silver], size: .75 })
  }
  add(21, { kind: 'heart', x: .52, y: .17, colors: [C.pink, C.red], size: 1.3 })
  // 26-38 s: gold willows that hang and fall
  for (const [i, [x, y, s]] of ([[.32, .2, 1.2], [.66, .17, 1.35], [.48, .13, 1.6], [.22, .22, 1.15], [.80, .2, 1.25], [.55, .14, 1.55]] as const).entries()) add(26.6 + i * 1.75, { kind: 'willow', x, y, size: s, colors: i % 3 === 2 ? [C.silver, C.gold] : GOLDEN })
  add(33, { kind: 'palm', x: .4, y: .24, size: 1 })
  // 38-44 s: a breath
  add(39.4, { kind: 'crossette', x: .42, y: .2, colors: [C.aqua, C.silver], size: 1 }); add(41.2, { kind: 'crackle', x: .64, y: .2, size: .95 }); add(43, { kind: 'ring', x: .52, y: .18, colors: [C.silver, C.blue], size: 1 })
  // 44-60 s: finale, quicker and quicker
  let t = 44.8, i = 0
  while (t < 57) {
    const u = (t - 44.8) / 12.2, p = PALETTES[i % PALETTES.length]!, k: ShellKind = i % 7 === 6 ? 'crackle' : i % 5 === 4 ? 'chrysanthemum' : i % 6 === 3 ? 'palm' : 'peony'
    add(t, { kind: k, x: .5 + (((i * 5) % 9) / 8 - .5) * .72 + j(.04), y: .12 + rand() * .18, colors: k === 'crackle' || k === 'palm' ? GOLDEN : p, size: .9 + u * .35 })
    if (i % 5 === 0) for (const x of [.3, .5, .72]) add(t + .1, { kind: 'mine', x: x + j(.05), colors: [p[0]!, C.silver], size: .8 + u * .3 })
    t += .82 - u * .47; i++
  }
  for (const [n, [x, y, s]] of ([[.5, .13, 1.75], [.28, .18, 1.45], [.74, .17, 1.5], [.14, .24, 1.15], [.88, .23, 1.2]] as const).entries()) add(57.4 + n * .22, { kind: 'willow', x, y, size: s, colors: n ? GOLDEN : [C.silver, C.gold] })
  add(58.2, { kind: 'crackle', x: .4, y: .15, size: 1.3 }); add(58.5, { kind: 'crackle', x: .62, y: .14, size: 1.35 })
  return q
}

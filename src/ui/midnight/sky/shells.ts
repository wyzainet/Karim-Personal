import { rgb, type RGB } from './units'

export type Kind = 'peony' | 'chrysanthemum' | 'willow' | 'palm' | 'ring' | 'crossette' | 'crackle' | 'strobe' | 'dahlia' | 'mine' | 'comet' | 'snowflake' | 'cedar' | 'heart'

/**
 * How a kind of firework flies. Nothing is simulated step by step: where a star is at a given age is a formula
 * (launch speed, drag, gravity, wind) worked out on the graphics card, so any second can be shown at once.
 */
export interface Recipe {
  /** how many stars */ n: number
  /** how far they reach, in lines */ reach: number
  drag: number; gravity: number
  /** seconds a star burns */ life: number
  /** seconds of sparks behind it */ trail: number
  width: number
  /** share of stars that form the heart of the flower */ core: number
  /** how much the trail glitters */ glitter: number
  /** stars blink white near the end */ blink: number
  /** 0 ball, 1 palm fronds, 2 ring, 3 a drawn shape, 4 stars that split, 5 fan from the ground */ shape: 0 | 1 | 2 | 3 | 4 | 5
  /** seconds until stars split */ split: number
  /** little crackling pops at the end */ pops: number
  /** how much it lights the valley */ glow: number
}
//                 stars reach drag grav life trail width core glitter blink shape split pops glow
const r = (n: number, reach: number, drag: number, gravity: number, life: number, trail: number, width: number, core: number, glitter: number, blink: number, shape: Recipe['shape'], split = 0, pops = 0, glow = 1): Recipe =>
  ({ n, reach, drag, gravity, life, trail, width, core, glitter, blink, shape, split, pops, glow })
export const RECIPES: Record<Kind, Recipe> = {
  peony: r(340, 122, 2.3, 32, 1.9, .17, .82, .22, 0, 0, 0),
  dahlia: r(120, 128, 2.0, 36, 2.1, .30, 1.35, .15, .1, 0, 0),
  chrysanthemum: r(300, 130, 1.9, 32, 2.5, .72, .70, 0, .35, 0, 0, 0, 0, 1.1),
  willow: r(260, 138, 1.2, 46, 4.9, 1.75, .62, 0, 1, 0, 0, 0, 0, .95),
  palm: r(150, 126, 1.45, 46, 2.7, 1.05, 1.0, 0, .55, 0, 1),
  ring: r(96, 112, 2.2, 24, 2.1, .13, 1.1, 0, 0, .3, 2, 0, 0, .75),
  crossette: r(112, 118, 1.2, 28, 1.85, .45, .95, 0, .15, 0, 4, .74, 0, .8),
  crackle: r(200, 118, 1.9, 34, 1.7, .5, .66, 0, .6, 0, 0, 0, 520),
  strobe: r(230, 124, 1.7, 22, 3.3, .10, .95, 0, 0, 1, 0, 0, 0, .8),
  mine: r(120, 170, 1.15, 100, 1.9, .42, .85, 0, .3, 0, 5, 0, 0, .55),
  comet: r(0, 0, 1, 1, .4, 0, 1, 0, 0, 0, 0, 0, 0, .3),
  snowflake: r(0, 112, 2.7, 11, 3.5, .10, 1.0, 0, 0, .35, 3, 0, 0, .8),
  cedar: r(0, 116, 2.7, 11, 3.6, .10, 1.0, 0, 0, .12, 3, 0, 0, .8),
  heart: r(0, 104, 2.7, 11, 3.4, .13, 1.1, 0, 0, .12, 3, 0, 0, .8),
}

// Salts as they really burn: strontium, barium, copper, sodium, magnesium.
export const C = { red: '#ff3527', green: '#38ff68', blue: '#4676ff', gold: '#ffb347', amber: '#ff9436', silver: '#fff2de', violet: '#b058ff', orange: '#ff7a24', pink: '#ff5aa4', aqua: '#4be0ff', lemon: '#ffe25a', ice: '#bfe6ff' }

/** One shell in the sky. `at` is when it opens, in seconds after midnight. */
export interface Shell extends Recipe {
  kind: Kind; at: number; rise: number; x: number; y: number; from: number; size: number; seed: number
  /** in front of the mountains, or a distant one behind them */ near: boolean
  /** a slow brightening only, so the whole valley never flashes more than three times in a second */ soft: boolean
  /** how strongly its climb glitters */ tail: number
  c1: RGB; c2: RGB; c3: RGB; lift: RGB
}

/** Points of the drawn shapes: x, y (1 is the reach) and which colour. */
export type Dots = [number, number, 0 | 1][]
const walk = (dots: Dots, x0: number, y0: number, x1: number, y1: number, n: number, c: 0 | 1 = 0) => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1); dots.push([x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, c]) } }
export function snowflake(): Dots {
  const d: Dots = []
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 2 + k * Math.PI / 3, X = Math.cos(a), Y = Math.sin(a)
    walk(d, X * .06, Y * .06, X, Y, 17)
    for (const [at, long] of [[.42, .24], [.64, .30], [.84, .16]] as const) for (const s of [-1, 1]) { const b = a + s * Math.PI / 3; walk(d, X * at + Math.cos(b) * .055, Y * at + Math.sin(b) * .055, X * at + Math.cos(b) * long, Y * at + Math.sin(b) * long, Math.round(long * 18), 1) }
  }
  return d
}
export function heart(): Dots {
  const at = (a: number) => [Math.sin(a) ** 3 * 1.02, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16 + .10] as const
  // evenly spaced along the outline, not along the angle
  const fine = Array.from({ length: 721 }, (_, i) => at(i / 720 * Math.PI * 2)), d: Dots = []
  let sum = 0, next = 0; const all = fine.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - fine[i]![0], p[1] - fine[i]![1]), 0)
  for (let i = 1; i < fine.length; i++) { const p = fine[i]!, q = fine[i - 1]!; sum += Math.hypot(p[0] - q[0], p[1] - q[1]); while (sum >= next && next < all) { d.push([p[0], p[1], 0]); next += all / 92 } }
  for (let i = 0; i < 46; i++) { const p = at(i / 46 * Math.PI * 2); d.push([p[0] * .62, p[1] * .62 + .01, 1]) }
  return d
}
/** The cedar of the flag: wide, flat clouds of branches, one above the other, on a strong trunk. */
export function cedar(): Dots {
  const d: Dots = []
  for (const [y, w, h] of [[-.34, 1.0, .19], [-.02, .86, .18], [.27, .67, .17], [.53, .45, .15], [.75, .22, .15]] as const) {
    const n = Math.round(w * 34)
    for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; d.push([u * w, y - .035 * Math.cos(u * 9) * (1 - u * u), 0]) }                                   // the flat underside
    const m = Math.round(w * 30); for (let i = 1; i < m; i++) { const u = i / m * 2 - 1; d.push([u * w * .97, y + h * Math.sqrt(1 - Math.abs(u) ** 2.4) * (.86 + .14 * Math.cos(u * 14 * w)), 0]) }   // and the rounded top
  }
  walk(d, -.05, -.42, -.07, -.72, 7, 1); walk(d, .05, -.42, .07, -.72, 7, 1); walk(d, -.09, -.76, -.24, -.86, 4, 1); walk(d, .09, -.76, .24, -.86, 4, 1)
  return d
}

let n = 0
/** Fills in a shell from the few things a choreographer cares about. */
export function shell(kind: Kind, at: number, x: number, y: number, o: { c?: string[]; size?: number; near?: boolean; rise?: number; from?: number; seed?: number } = {}): Shell {
  const b = RECIPES[kind], size = o.size ?? 1, c = o.c ?? [C.gold, C.amber, C.silver], golden = kind === 'willow' || kind === 'palm' || kind === 'crackle' || kind === 'chrysanthemum'
  const seed = o.seed ?? (++n * 7.31) % 97
  return {
    ...b, kind, at, x: (x - .5) * 960, y: (1 - y) * 540, size, seed, near: o.near ?? true, soft: false,
    reach: b.reach * size, life: b.life * (.84 + .16 * size), n: Math.round(b.n * Math.min(1.4, .5 + .5 * size)), pops: Math.round(b.pops * size), width: b.width * (.8 + .2 * size),
    rise: o.rise ?? (kind === 'mine' ? 0 : 1.15 + (1 - y) * .55), from: ((o.from ?? x + (.5 - x) * .10) - .5) * 960,
    tail: golden ? 1 : kind === 'comet' ? 1.3 : .5, c1: rgb(c[0]!), c2: rgb(c[1] ?? c[0]!), c3: rgb(c[2] ?? c[1] ?? c[0]!), lift: rgb(golden || kind === 'comet' ? c[0]! : '#ffcf8a'),
  }
}

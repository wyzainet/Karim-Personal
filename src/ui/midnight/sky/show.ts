import { C, shell, type Kind, type Shell } from './shells'
import { seeded } from './units'

/**
 * The show, one minute long. Times are seconds after midnight and mean "it opens now". The number and the wish stand in the middle,
 * so the flowers open beside and above them; only gold rain may fall past them.
 */
export function midnightShow(): Shell[] {
  const q: Shell[] = [], rand = seeded(2027), j = (a: number) => (rand() - .5) * a
  const add = (kind: Kind, at: number, x: number, y: number, o: Parameters<typeof shell>[4] = {}) => { q.push(shell(kind, at, x, y, { seed: rand() * 97, ...o })) }
  const pair = (kind: Kind, at: number, x: number, y: number, c: string[], size = 1, gap = .12) => { add(kind, at, x, y, { c, size }); add(kind, at + gap, 1 - x, y + j(.02), { c, size }) }
  /** comets fanned out from the square */
  const fan = (at: number, n: number, c: string[], high = .34) => { for (let i = 0; i < n; i++) { const u = n === 1 ? 0 : i / (n - 1) * 2 - 1; add('comet', at + Math.abs(u) * .28, .5 + u * .40, high + .10 * Math.abs(u) + j(.015), { c, from: .5 + u * .10, rise: 1.25 }) } }
  /** a shell of small shells */
  const cluster = (at: number, x: number, y: number, cs: string[][], size = 1) => {
    add('palm', at, x, y, { c: [C.gold, C.amber], size: size * .62 })
    for (let i = 0; i < 8; i++) { const a = i * 2.39996 + rand(), d = .35 + .65 * Math.sqrt((i + .5) / 8); add('peony', at + .82 + rand() * .34, x + Math.cos(a) * d * .125 * size, y + Math.sin(a) * d * .20 * size, { c: cs[i % cs.length]!, size: .40 * size, rise: 0 }) }
  }
  const GOLD = [C.gold, C.amber, C.silver], WHITE = [C.silver, C.ice, C.gold]

  // 0 to 9 s: three great golden flowers, then red, white and green
  pair('chrysanthemum', 1.05, .17, .25, GOLD, 1.25, .10); add('chrysanthemum', 1.95, .5, .13, { c: WHITE, size: 1.05 })
  fan(2.0, 7, [C.gold])
  add('peony', 3.35, .12, .21, { c: [C.red, C.red, C.silver], size: 1.15 }); add('peony', 3.65, .88, .21, { c: [C.green, C.green, C.silver], size: 1.15 }); add('dahlia', 3.95, .36, .12, { c: [C.silver, C.silver], size: .9 }); add('dahlia', 4.1, .64, .12, { c: [C.silver, C.silver], size: .9 })
  pair('palm', 5.6, .23, .22, GOLD, 1.15, .35); add('strobe', 6.9, .5, .11, { c: WHITE, size: .95 }); pair('peony', 7.7, .09, .26, [C.violet, C.aqua, C.lemon], 1.05, .3); pair('mine', 7.3, .30, .66, [C.aqua, C.silver], .8, .05)

  // 9 to 17 s: colour, answering from side to side
  const VOLLEY: [Kind, string[], string[]][] = [['peony', [C.blue, C.silver, C.gold], [C.aqua, C.blue, C.silver]], ['ring', [C.lemon, C.orange], [C.pink, C.violet]], ['crossette', [C.red, C.gold], [C.gold, C.silver]], ['peony', [C.orange, C.red, C.green], [C.lemon, C.green, C.pink]]]
  VOLLEY.forEach(([k, a, b], v) => {
    const t = 9.2 + v * 2, s = v % 2 ? 1 : -1, X = (u: number) => .5 + s * u
    add(k, t, X(-.37), .23 + j(.04), { c: a, size: 1.05 }); add('peony', t + .32, X(-.17), .12 + j(.02), { c: b, size: .85 }); add(k, t + .64, X(.33), .20 + j(.05), { c: b, size: 1.1 }); add(k === 'ring' ? 'peony' : 'ring', t + 1.0, X(.18), .13 + j(.02), { c: a, size: .8 })
    if (v % 2 === 0) { add('mine', t + .5, X(-.26), .66, { c: [a[0]!, C.silver], size: .8 }); add('mine', t + .7, X(.26), .66, { c: [b[0]!, C.silver], size: .8 }) }
  })
  // 17 to 26 s: a snowflake, two hearts, a cedar
  add('snowflake', 17.6, .5, .160, { c: [C.ice, C.silver], size: .92 }); pair('crackle', 18.6, .14, .24, GOLD, .9, .4)
  pair('heart', 20.4, .17, .23, [C.red, C.pink], 1.05, .45); add('strobe', 21.6, .5, .12, { c: [C.pink, C.silver], size: .7 })
  add('cedar', 23.4, .5, .175, { c: ['#2cff5c', '#ff9a3a'], size: .96 }); pair('snowflake', 24.6, .16, .23, [C.silver, C.aqua], .9, .3)

  // 27 to 37 s: golden willows that hang and fall past the peaks
  for (const [i, [x, y, s]] of ([[.17, .20, 1.25], [.83, .18, 1.3], [.5, .10, 1.15], [.10, .27, 1.05], [.90, .26, 1.1], [.30, .13, 1.2], [.72, .12, 1.25]] as const).entries()) add('willow', 27.4 + i * 1.45, x, y, { c: i % 3 === 2 ? [C.silver, C.gold] : [C.gold, C.amber], size: s })
  pair('mine', 31.2, .36, .66, [C.gold, C.silver], .7, .1)

  // 38 to 44 s: a breath. Far away, small and slow
  add('peony', 38.6, .17, .37, { c: [C.pink, C.violet], size: .5, near: false }); add('peony', 39.5, .85, .35, { c: [C.aqua, C.blue], size: .5, near: false }); add('strobe', 40.6, .20, .20, { c: WHITE, size: 1.0 }); add('ring', 41.4, .80, .20, { c: [C.violet, C.ice], size: .95 }); add('peony', 42.4, .79, .37, { c: [C.gold, C.red], size: .45, near: false })
  fan(43.6, 9, [C.silver], .30)

  // 44 to 61 s: the finale, quicker and quicker
  const ALL = [[C.red, C.gold, C.silver], [C.aqua, C.blue, C.silver], [C.lemon, C.green, C.pink], [C.violet, C.pink, C.lemon], [C.orange, C.red, C.aqua], [C.green, C.silver, C.red], [C.pink, C.silver, C.blue]]
  cluster(44.8, .20, .24, [ALL[0]!, ALL[1]!, ALL[2]!], 1.1); cluster(46.0, .80, .23, [ALL[3]!, ALL[4]!, ALL[5]!], 1.1)
  const X = [.13, .86, .30, .70, .07, .93, .22, .78, .42, .58]
  let t = 47.4, i = 0
  while (t < 56.6) {
    const u = (t - 47.4) / 9.2, k: Kind = i % 11 === 9 ? 'willow' : i % 8 === 7 ? 'crackle' : i % 5 === 4 ? 'chrysanthemum' : i % 6 === 3 ? 'dahlia' : i % 9 === 5 ? 'palm' : 'peony', x = X[i % 10]! + j(.05), mid = x > .28 && x < .72
    add(k, t, x, mid ? .10 + rand() * .04 : .14 + rand() * .15, { c: k === 'crackle' || k === 'palm' || k === 'willow' ? GOLD : ALL[i % 7]!, size: (mid ? .85 : 1.05) + u * .25 })
    if (i % 6 === 0) for (const m of [.12, .30, .70, .88]) add('mine', t + .12, m + j(.03), .66, { c: [ALL[i % 7]![0]!, C.silver], size: .8 + u * .25 })
    t += .50 - u * .27; i++
  }
  cluster(51.0, .5, .12, [ALL[2]!, ALL[6]!, ALL[1]!], .85); fan(54.6, 11, [C.gold], .26)
  // and everything ends in gold
  for (const [k, [x, y, s]] of ([[.5, .09, 1.35], [.24, .15, 1.45], [.76, .15, 1.45], [.08, .24, 1.25], [.92, .24, 1.25]] as const).entries()) add('willow', 57.5 + k * .24, x, y, { c: k ? [C.gold, C.amber] : [C.silver, C.gold], size: s })
  pair('crackle', 58.7, .33, .13, GOLD, 1.15, .22); pair('crackle', 59.2, .13, .20, WHITE, 1.25, .22); add('strobe', 60.0, .5, .12, { c: WHITE, size: 1.2 })
  return safe(q)
}

/** At most three openings in any second may light up the whole valley; the others brighten slowly. That keeps it kind to people whose eyes can't stand flashes. */
function safe(q: Shell[]): Shell[] {
  q.sort((a, b) => a.at - b.at)
  const hard: number[] = []
  for (const s of q) { const busy = hard.filter((t) => s.at - t < 1).length >= 3 || s.kind === 'comet' || s.size < .6; s.soft = busy; if (!busy) hard.push(s.at) }
  return q
}

const SLOT = 6.4, SHOW = 65
const LOOKS: [Kind, string[], number][] = [['chrysanthemum', [C.gold, C.amber, C.silver], 1.1], ['peony', [C.red, C.pink, C.silver], 1.05], ['willow', [C.gold, C.amber], 1.2], ['strobe', [C.silver, C.ice], 1], ['peony', [C.aqua, C.blue, C.silver], 1.05], ['palm', [C.gold, C.amber], 1.1], ['ring', [C.violet, C.aqua], 1], ['dahlia', [C.green, C.silver], 1], ['heart', [C.red, C.pink], .95], ['willow', [C.silver, C.gold], 1.15], ['snowflake', [C.ice, C.silver], .9], ['cedar', ['#2cff5c', '#ff9a3a'], .95]]
/** After the show: one now and then, for as long as the family wants to look. Slot `k` always holds the same one. */
export function afterglow(k: number): Shell[] {
  if (k < 0) return []
  const r = seeded(4000 + k * 77), [kind, c, size] = LOOKS[(k * 5 + Math.floor(k / LOOKS.length)) % LOOKS.length]!, side = k % 2 ? 1 : -1, at = SHOW + 2.5 + k * SLOT + r() * 2.2, middle = k % 5 === 4 && kind !== 'willow'
  const out = [shell(kind, at, middle ? .5 + (r() - .5) * .12 : .5 + side * (.27 + r() * .14), middle ? .14 : .17 + r() * .12, { c, size: size * (middle ? .8 : 1), seed: r() * 97 })]
  if (k % 4 === 3) out.push(shell('peony', at + 1.1 + r(), .5 - side * (.2 + r() * .2), .36, { c: [C.gold, C.silver], size: .45, near: false, seed: r() * 97 }))
  return out
}
export const slotAt = (t: number) => Math.floor((t - SHOW) / SLOT)

/** Which shells are in the air at `t`. Works for any second, in any order. */
export class Programme {
  private show = midnightShow()
  private extra: Shell[] = []; private slot = -99
  private out: Shell[] = []
  constructor(private calm = false) { if (calm) this.show = this.show.filter((s, i) => i % 5 === 0 && s.kind !== 'mine' && s.kind !== 'comet').map((s) => ({ ...s, soft: true })) }
  at(t: number): Shell[] {
    const out = this.out; out.length = 0
    const k = slotAt(t); if (k !== this.slot) { this.slot = k; this.extra = k < -2 ? [] : [k - 1, k, k + 1].flatMap(afterglow); if (this.calm) for (const s of this.extra) s.soft = true }
    for (const list of [this.show, this.extra]) for (const s of list) if (t >= s.at - s.rise && t < s.at + s.life * 1.25 + s.trail + (s.pops ? .9 : 0)) out.push(s)
    return out
  }
  /** Shells that opened after `from` and no later than `to`. */
  opened(from: number, to: number, tell: (s: Shell) => void) { for (const list of [this.show, this.extra]) for (const s of list) if (s.at > from && s.at <= to) tell(s) }
  /** Shells that left the ground after `from` and no later than `to`. */
  launched(from: number, to: number, tell: (s: Shell) => void) { for (const list of [this.show, this.extra]) for (const s of list) if (s.rise > 0 && s.at - s.rise > from && s.at - s.rise <= to) tell(s) }
}
/** Smoke hangs for this many seconds after a shell has opened. */
export const SMOKE = 11

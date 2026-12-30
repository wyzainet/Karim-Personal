/** A tiny music notation, so the tunes can be written and read as text. Time is counted in sixteenth notes ("steps"). */
import { clamp } from './dsp'
import { instrument, recording, type Inst } from './instruments'
import type { Fx } from './effects'

export interface Ev {
  /** steps from the start of the section */
  t: number
  i: Inst | 'fx'
  /** which recording to play, and how far to shift it in semitones */
  key: string
  shift: number
  v: number
  /** length in steps; missing means let it ring */
  d?: number
  /** slide in from this many semitones away */
  g?: number
  /** human timing, in seconds */
  off: number
}
interface Chord { root: number; bass: number; tones: number[] }

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7, 12], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], M7: [0, 4, 7, 11], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9],
  sus: [0, 5, 7], '7sus': [0, 5, 7, 10], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], M9: [0, 4, 7, 11, 14], 9: [0, 4, 7, 10, 14], dim: [0, 3, 6, 9],
}
const pitchClass = (s: string) => (PC[s[0]!.toLowerCase()]! + (s[1] === '#' ? 1 : s[1] === 'b' ? -1 : 0) + 12) % 12
function chord(s: string): Chord {
  const m = /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(s), q = m && QUALITY[m[2]!]
  if (!m || !q) throw new Error(`Unknown chord ${s}`)
  const root = pitchClass(m[1]!)
  return { root, bass: m[3] ? pitchClass(m[3]) : root, tones: q }
}
/** "f#5" to a MIDI number */
export function note(s: string): number {
  const m = /^([a-g])([#b]?)(\d)$/.exec(s)
  if (!m) throw new Error(`Unknown note ${s}`)
  return PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12 * (Number(m[3]) + 1)
}
/** place a pitch class in the octave closest to `mid`, so chords move by small steps */
const near = (pc: number, mid: number) => mid - 6 + (((pc - mid + 6) % 12) + 12) % 12

/** How strictly each player sticks to the beat (seconds of drift) */
const LOOSE: Partial<Record<Inst | 'fx', number>> = { oud: 0.006, qan: 0.005, nay: 0.01, clap: 0.007, ka: 0.004, riq: 0.004, hey: 0.008, str: 0.004, kick: 0, bass: 0.002, hit: 0, crash: 0, timp: 0.001, dum: 0.002, tek: 0.003 }

export interface MelodyOptions { from?: number; oct?: number; v?: number; /** another player doubling the tune */ with?: [Inst, number, number][]; short?: number; slide?: boolean }
export class Section {
  ev: Ev[] = []
  private chords: Chord[] = []
  private per = 16
  private takes = new Map<string, number>()
  constructor(readonly bars: number, readonly pass: number, readonly rand: () => number) {}

  put(t: number, i: Inst, n: number, v: number, d?: number, g?: number) {
    if (t < 0 || t >= this.bars * 16 || v <= 0) return
    const { key, shift } = recording(i, n), l = LOOSE[i] ?? 0.003
    this.ev.push({ t, i, key, shift, v: v * (0.93 + this.rand() * 0.14), d, g, off: (this.rand() + this.rand() - 1) * l * 1.4 })
  }
  /** next take of a drum, so no two hits in a row are the same recording */
  take(i: Inst) { const k = this.takes.get(i) ?? 0; this.takes.set(i, k + 1); return k % (instrument(i).takes ?? 1) }
  fx(t: number, name: Fx, v: number) { this.ev.push({ t, i: 'fx', key: `fx:${name}`, shift: 0, v, off: 0 }) }

  /**
   * Darbuka line. D dum, T tek, K ka, S slap; small letters are soft ghost notes; r is a fast double; dot is silence.
   * The pattern repeats from bar `from` until bar `to`.
   */
  darbuka(pattern: string, o: { from?: number; to?: number; v?: number; soft?: boolean } = {}) {
    const p = pattern.replace(/[ |]/g, ''), v0 = o.v ?? 1, a = (o.from ?? 0) * 16, z = (o.to ?? this.bars) * 16
    for (let t = a; t < z; t++) {
      const c = p[(t - a) % p.length]!, beat = t % 4 === 0 ? 1.06 : 1
      const hit = (i: Inst, v: number, at = t) => this.put(at, i, this.take(i), v * v0 * beat)
      if (c === 'D') hit('dum', 1)
      else if (c === 'd') hit('dum', 0.5)
      else if (c === 'T') hit('tek', 0.92)
      else if (c === 't') hit('tek', 0.4)
      else if (c === 'K') hit('ka', 0.75)
      else if (c === 'k') { if (this.rand() < 0.93) hit('ka', 0.26 + this.rand() * 0.14) }
      else if (c === 'S') hit('slap', 1)
      else if (c === 'r') { hit('tek', 0.42); hit('ka', 0.34, t + 0.5) }
      else if (c !== '.') throw new Error(`Unknown stroke ${c}`)
    }
    return this
  }
  /** Any other percussion: digits 1 to 9 are strength, dot is silence. */
  hit(i: Inst, pattern: string, o: { from?: number; to?: number; v?: number; n?: number } = {}) {
    const p = pattern.replace(/[ |]/g, ''), a = (o.from ?? 0) * 16, z = (o.to ?? this.bars) * 16
    for (let t = a; t < z; t++) {
      const c = p[(t - a) % p.length]!
      if (c !== '.') this.put(t, i, o.n ?? this.take(i), (Number(c) / 9) * (o.v ?? 1))
    }
    return this
  }
  /** Chords, one per bar ("Gm Eb Bb F") or two ("Gm,Eb"). They repeat to the end of the section. */
  harmony(s: string) {
    const bars = s.trim().split(/\s+/), halves = bars.some((b) => b.includes(','))
    this.per = halves ? 8 : 16
    this.chords = bars.flatMap((b) => { const c = b.split(',').map(chord); return halves ? [c[0]!, c[1] ?? c[0]!] : c })
    return this
  }
  private at(t: number) { return this.chords[Math.floor(t / this.per) % this.chords.length]! }
  /** Held chords in the middle of the range `mid`. */
  hold(i: Inst, o: { v?: number; mid?: number; from?: number; to?: number; notes?: number } = {}) {
    const z = (o.to ?? this.bars) * 16
    for (let t = (o.from ?? 0) * 16; t < z;) {
      const c = this.at(t)
      let e = t + this.per
      while (e < z && this.at(e) === c) e += this.per
      const same = (e - t) / 16
      // rich chords leave their root to the bass: the notes sit wider apart and nothing grinds
      const tones = c.tones.length > 3 && !o.notes ? c.tones.slice(1) : c.tones.slice(0, o.notes ?? 4)
      for (const n of new Set(tones.map((x) => near((c.root + x) % 12, o.mid ?? 62)))) this.put(t, i, n, o.v ?? 1, same * 16)
      t = e
    }
    return this
  }
  /** Chord hits on a rhythm. */
  stab(i: Inst, pattern: string, o: { v?: number; mid?: number; from?: number; to?: number; len?: number; notes?: number } = {}) {
    const p = pattern.replace(/[ |]/g, ''), a = (o.from ?? 0) * 16, z = (o.to ?? this.bars) * 16
    for (let t = a; t < z; t++) {
      const c = p[(t - a) % p.length]!
      if (c === '.') continue
      const h = this.at(t)
      h.tones.slice(0, o.notes ?? 3).forEach((x, k) => this.put(t, i, near((h.root + x) % 12, o.mid ?? 65), (Number(c) / 9) * (o.v ?? 1) * (1 - k * 0.06), o.len ?? 1.5))
    }
    return this
  }
  /** Broken chords: digits pick chord notes from low to high, starting near `low`. */
  arp(i: Inst, pattern: string, o: { v?: number; low?: number; from?: number; to?: number; len?: number } = {}) {
    const p = pattern.replace(/[ |]/g, ''), a = (o.from ?? 0) * 16, z = (o.to ?? this.bars) * 16, low = o.low ?? 62
    for (let t = a; t < z; t++) {
      const c = p[(t - a) % p.length]!
      if (c === '.') continue
      const h = this.at(t), up = h.tones.map((x) => low + (((h.root + x - low) % 12) + 12) % 12).sort((x, y) => x - y), k = Number(c)
      this.put(t, i, up[k % up.length]! + 12 * Math.floor(k / up.length), (o.v ?? 1) * (t % 4 === 0 ? 1 : 0.78), o.len ?? 4)
    }
    return this
  }
  /** Bass line that follows the chords. R root, 5 fifth, 8 octave, 3 third, 7 seventh, < a half step below the next root; dash is silence. "R:3 -:1 5:4" */
  bass(pattern: string, o: { v?: number; i?: Inst; low?: number; from?: number; to?: number } = {}) {
    const z = (o.to ?? this.bars) * 16, low = o.low ?? 31, toks = pattern.trim().split(/\s+/).map((x) => { const [k, d] = x.split(':'); return [k!, Number(d ?? 4)] as const })
    for (let t = (o.from ?? 0) * 16, k = 0; t < z; k++) {
      const [w, d] = toks[k % toks.length]!, h = this.at(t), root = low + (((h.bass - low) % 12) + 12) % 12
      const next = this.at(Math.min(z - 1, t + d)), third = h.tones[1]!, seventh = h.tones[3] ?? 10
      const n = w === 'R' ? root : w === '5' ? root + (root > low + 7 && h.bass === h.root ? -5 : 7) : w === '8' ? root + 12 : w === '3' ? root + third : w === '7' ? root + seventh : w === '<' ? low + (((next.bass - low) % 12) + 12) % 12 - 1 : -1
      if (n > 0) this.put(t, o.i ?? 'bass', n, (o.v ?? 1) * (t % 8 === 0 ? 1 : 0.86), d * 0.94)
      t += d
    }
    return this
  }
  /**
   * A tune. "d5:4 eb5:2 -:2 f#5" is note:length; the length carries over when left out; bars may be separated by |.
   * After a note: ~ tremolo, % a quick turn to the scale note above, < slide up into it, ' short, ! louder.
   */
  tune(i: Inst, s: string, o: MelodyOptions = {}) {
    let t = (o.from ?? 0) * 16, d = 4, last = 0
    const start = t, bars = s.split('|')
    bars.forEach((bar, b) => {
      for (const tok of bar.trim().split(/\s+/)) {
        const m = /^(-|[a-g][#b]?\d)(?::([\d.]+))?([~%<'!]*)$/.exec(tok)
        if (!m) throw new Error(`Unknown note ${tok}`)
        if (m[2]) d = Number(m[2])
        if (m[1] !== '-') {
          const f = m[3]!, v = (o.v ?? 1) * (f.includes('!') ? 1.15 : 1) * (t % 4 === 0 ? 1 : 0.9)
          for (const [who, up, k] of [[i, o.oct ?? 0, 1] as [Inst, number, number], ...(o.with ?? [])]) this.sing(who, t, note(m[1]!) + up, d, v * k, f, o, last ? last + up : 0)
          last = note(m[1]!)
        } else last = 0
        t += d
      }
      if (bars.length > 1 && t !== start + (b + 1) * 16) throw new Error(`Bar ${b + 1} of "${s.slice(0, 30)}" has ${t - start - b * 16} steps`)
    })
    return this
  }
  private sing(i: Inst, t: number, n: number, d: number, v: number, flags: string, o: MelodyOptions, last: number) {
    const picked = i === 'oud' || i === 'qan' || i === 'pizz' || i === 'mar' || i === 'kal' || i === 'cel'
    const len = flags.includes("'") ? Math.min(d, 1) * 0.7 : d * (o.short ?? 1)
    if (flags.includes('~') && picked) {
      // tremolo: the plectrum runs back and forth, swelling
      for (let k = 0, m = Math.floor(d * 2); k < m; k++) this.put(t + k / 2, i, n, v * (k === 0 ? 1 : 0.42 + 0.3 * Math.sin((k / m) * Math.PI)) * (k % 2 ? 0.86 : 1), k === m - 1 ? 3 : 1)
      return
    }
    if (flags.includes('%') && d >= 2) {
      const q = 0.5
      this.put(t, i, n, v, q); this.put(t + q, i, n + (n % 12 === 2 || n % 12 === 6 || n % 12 === 9 ? 1 : 2), v * 0.7, q); this.put(t + 2 * q, i, n, v * 0.85, len - 2 * q)
      return
    }
    const slide = flags.includes('<') ? -1.5 : o.slide && last && Math.abs(last - n) <= 5 && last !== n ? clamp(last - n, -2, 2) : undefined
    this.put(t, i, n, v, len, picked ? undefined : slide)
  }
}
export interface Track {
  bpm: number
  /** lateness of every second sixteenth, as a part of a step */
  swing?: number
  /** lateness of every second eighth note, as a part of a step */
  swing8?: number
  gain: number
  mix?: Partial<Record<Inst, number>>
  /** first section of the loop; anything before it is an introduction. -1 plays once. */
  loop: number
  parts: { bars: number; play: (s: Section) => void }[]
}
/** Seconds from the start of a section to a step, with the track's swing. */
export function clock(track: Track, step: number) {
  const s = 15 / track.bpm, k = Math.floor(step), frac = step - k
  const late = (x: number) => (x % 2 ? (track.swing ?? 0) : 0) + (x % 4 === 2 ? (track.swing8 ?? 0) : x % 4 === 3 || x % 4 === 1 ? (track.swing8 ?? 0) / 2 : 0)
  const a = k + late(k), b = k + 1 + late(k + 1)
  return (a + (b - a) * frac) * s
}

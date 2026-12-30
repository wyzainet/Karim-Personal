/**
 * The band. Each entry renders one hit or one note, once; the player only plays the finished recordings.
 * Tuned instruments are keyed by MIDI note ("oud:62"), drums by variant ("tek:1") so repeats never sound copied.
 */
import { SR, TAU, Biquad, buf, clamp, curve, ensemble, gain, hp, hz, level, lp, mix, pan, pk, pluckEnv, pluck, reverb, rng, saw, tidy, voice, warm, type Pcm } from './dsp'

export interface Instrument {
  make: (n: number) => Pcm
  /** drums: how many different takes to rotate through */
  takes?: number
  /** tuned: only every n-th semitone is recorded, the rest are shifted by one */
  every?: number
  /** sustained instruments: fade in and out, in seconds */
  a?: number
  r?: number
}
const HALF = SR / 2
const mono = (x: Float32Array, sr = SR): Pcm => ({ sr, ch: [x] })
const seed = (name: string, n: number) => { let h = 7; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h + n * 101 }

/** Ringing body: [frequency, strength, fall time] */
function modes(y: Float32Array, list: [number, number, number][], sr = SR, a = 0.0006) {
  for (const [f, g, d] of list) {
    if (f > sr * 0.46) continue
    const w = TAU * f / sr, k = Math.exp(-6.9 / (d * sr)), at = Math.max(1, a * sr)
    // rotating phasor: far cheaper than a sine per sample
    let re = 0, im = g
    const c = Math.cos(w) * k, s = Math.sin(w) * k, n = Math.min(y.length, Math.ceil(d * sr * 1.6))
    for (let i = 0; i < n; i++) {
      y[i]! += re * (i < at ? i / at : 1)
      const t = re * c + im * s
      im = im * c - re * s
      re = t
    }
  }
  return y
}
function burst(y: Float32Array, r: () => number, f: Biquad, g: number, d: number, at = 0, a = 0.0004) {
  const o = Math.round(at * SR), n = Math.min(y.length - o, Math.ceil(d * SR * 1.3))
  for (let i = 0; i < n; i++) y[o + i]! += f.tick(r() * 2 - 1) * g * pluckEnv(i / SR, a, d)
  return y
}
/** Falling-pitch thump, the heart of every low drum. */
function thump(y: Float32Array, from: number, to: number, drop: number, g: number, d: number) {
  let p = 0
  for (let i = 0; i < y.length; i++) {
    const t = i / SR
    p += (to + (from - to) * Math.exp(-t / drop)) / SR
    y[i]! += Math.sin(TAU * p) * g * pluckEnv(t, 0.0015, d)
  }
  return y
}
const drum = (x: Float32Array | Float32Array[], target = -14): Pcm => { const ch = Array.isArray(x) ? x : [x]; return { sr: SR, ch: level(tidy(ch, 0.2, 15), target, 0.2) } }

/** Small brass cymbals of a riq or tambourine. */
function jingles(y: Float32Array, r: () => number, g: number, d: number, at = 0) {
  const o = Math.round(at * SR)
  for (let k = 0; k < 5; k++) {
    const base = 3900 + r() * 2300, z = new Float32Array(y.length - o), hitAt = r() * 0.012
    modes(z, [[base, 0.7, d * (0.7 + r() * 0.5)], [base * 1.47, 0.8, d * 0.8], [base * 1.83, 0.6, d * 0.6], [base * 2.41, 0.4, d * 0.4]])
    mix(y, z, at + hitAt, g * (0.5 + r() * 0.5) * 0.3)
  }
  return y
}
function plucked(name: string, n: number, o: { sec: number; t60: number; soft: number; pick: number; slope: number; cut: number; strings: number[]; body: (x: Float32Array) => Float32Array; attack?: (y: Float32Array, r: () => number) => void }): Pcm {
  const y = buf(o.sec), f = hz(n), s = seed(name, n), r = rng(s)
  o.strings.forEach((cents, k) => {
    // the plectrum crosses the strings of one course a moment apart
    const x = pluck(f * 2 ** (cents / 1200), { sec: o.sec, t60: o.t60 * (1 - k * 0.12), soft: o.soft, pick: o.pick, slope: o.slope, cut: o.cut, seed: s + k * 17 })
    mix(y, x, k * 0.0009, 1 / o.strings.length)
  })
  o.attack?.(y, r)
  o.body(y)
  for (let i = 0; i < y.length; i++) y[i]! *= Math.min(1, (o.sec - i / SR) / (o.sec * 0.4))
  return { sr: SR, ch: level(tidy([y], 0.3, 40), -16) }
}
/** Longer, softer fall for low notes; short for high ones, as on real strings. */
const ring = (n: number, at60: number) => clamp(at60 * 2 ** ((60 - n) / 16), at60 * 0.35, at60 * 1.8)

const claps = (n: number): Pcm => {
  const r = rng(seed('clap', n)), ch = [buf(0.42), buf(0.42)]
  for (let k = 0; k < 7; k++) {
    const y = buf(0.2), f = 900 + r() * 1500, at = k === 0 ? 0.004 : r() * 0.02
    burst(y, r, new Biquad('bp', f, 1.6 + r()), 1.3, 0.035 + r() * 0.03)
    burst(y, r, new Biquad('bp', f * 2.3, 1.2), 0.6, 0.014)
    pan(ch, y, at, 0.6 + r() * 0.4, (k / 6 - 0.5) * 1.5)
  }
  for (const c of ch) hp(c, 450)
  return drum(reverb(ch, { time: 0.35, wet: 0.28, damp: 0.5 }), -14)
}
const metal = (r: () => number, y: Float32Array, d: number, lo: number, hi: number, count: number) => {
  const list: [number, number, number][] = []
  for (let k = 0; k < count; k++) { const f = lo * (hi / lo) ** r(); list.push([f, 0.6 + r() * 0.6, d * (0.4 + 0.8 * r()) * (lo / f) ** 0.35]) }
  return modes(y, list, SR, 0.002)
}
const cymbal = (sec: number, s: number) => {
  const r = rng(s)
  return [0, 1].map(() => {
    const y = metal(r, buf(sec), sec * 0.9, 420, 9000, 46)
    gain([y], 0.05)
    const a = new Biquad('hp', 3200, 0.6), b = new Biquad('hp', 6500, 0.6)
    for (let i = 0; i < y.length; i++) { const t = i / SR, w = r() * 2 - 1; y[i]! += a.tick(w) * 0.5 * pluckEnv(t, 0.001, sec * 0.35) + b.tick(w) * 0.35 * pluckEnv(t, 0.001, sec * 0.8) }
    return hp(y, 380)
  })
}
/** Men, women and children together, for shouts and sing-alongs. */
const crowdPitch = (r: () => number) => [120, 145, 210, 235, 262, 330][Math.floor(r() * 6)]! * (0.94 + r() * 0.12)

export const INSTRUMENTS = {
  // ---- Darbuka: the goblet drum that carries every Lebanese rhythm
  dum: { takes: 3, make: (n) => {
    const r = rng(seed('dum', n)), y = buf(0.55), f = 96 * (1 + (n - 1) * 0.012)
    thump(y, f * 1.55, f, 0.018, 0.8, 0.4)
    thump(y, f * 2.7, f * 2.08, 0.014, 0.85, 0.3)
    modes(y, [[f * 3.1, 0.42, 0.2], [f * 4.6, 0.26, 0.12], [f * 7.1, 0.16, 0.07], [f * 10.4, 0.1, 0.04]])
    burst(y, r, new Biquad('bp', 1300, 0.7), 0.8, 0.02)
    return drum(warm(y, 1.6))
  } },
  tek: { takes: 4, make: (n) => {
    const r = rng(seed('tek', n)), y = buf(0.3), k = 1 + (n - 1.5) * 0.02
    modes(y, [[418 * k, 0.12, 0.08], [792 * k, 0.5, 0.14], [1310 * k, 0.55, 0.12], [1935 * k, 0.6, 0.1], [2660 * k, 0.6, 0.08], [3480 * k, 0.5, 0.06], [4620 * k, 0.45, 0.045], [6100 * k, 0.3, 0.03]])
    burst(y, r, new Biquad('hp', 2600, 0.7), 0.8, 0.028)
    return drum(y)
  } },
  ka: { takes: 4, make: (n) => {
    const r = rng(seed('ka', n)), y = buf(0.24), k = 0.87 + n * 0.018
    modes(y, [[400 * k, 0.2, 0.06], [775 * k, 0.65, 0.09], [1270 * k, 0.55, 0.07], [1870 * k, 0.42, 0.05], [2590 * k, 0.34, 0.038], [3700 * k, 0.2, 0.025]])
    burst(y, r, new Biquad('bp', 2600, 0.6), 0.6, 0.022)
    return drum(y)
  } },
  slap: { takes: 2, make: (n) => {
    const r = rng(seed('slap', n)), y = buf(0.25)
    modes(y, [[330, 0.4, 0.05], [905, 0.5, 0.045], [1540, 0.5, 0.035]])
    burst(y, r, new Biquad('bp', 1750 + n * 150, 0.8), 1.5, 0.07)
    burst(y, r, new Biquad('hp', 4200, 0.7), 0.5, 0.025)
    return drum(warm(y, 1.4))
  } },
  /** wide frame drum with a skin that blooms */
  daf: { takes: 2, make: (n) => {
    const r = rng(seed('daf', n)), y = buf(0.9), f = 70 * (1 + n * 0.015)
    thump(y, f * 1.5, f, 0.03, 0.9, 0.75)
    thump(y, f * 2.6, f * 2.15, 0.02, 0.8, 0.45)
    modes(y, [[f * 3.1, 0.45, 0.32], [f * 4.3, 0.34, 0.22], [f * 6.2, 0.2, 0.12]])
    burst(y, r, new Biquad('bp', 800, 0.6), 1, 0.04)
    jingles(y, r, 0.14, 0.16, 0.004)
    return drum(warm(y, 1.3))
  } },
  riq: { takes: 3, make: (n) => {
    const r = rng(seed('riq', n)), y = buf(0.34)
    jingles(y, r, 1, 0.2)
    burst(y, r, new Biquad('hp', 5200, 0.7), 0.22, 0.05)
    modes(y, [[620, 0.12, 0.04], [1180, 0.1, 0.03]])
    return drum(hp(y, 500), -18)
  } },
  shake: { takes: 3, make: (n) => {
    const r = rng(seed('shake', n)), y = buf(0.16), a = new Biquad('bp', 6200 + n * 400, 0.8)
    for (let i = 0; i < y.length; i++) { const t = i / SR; y[i] = a.tick(r() * 2 - 1) * (t < 0.022 ? (t / 0.022) ** 2 : Math.exp(-(t - 0.022) / 0.018)) }
    return drum(y, -20)
  } },
  hat: { takes: 2, make: (n) => { const r = rng(seed('hat', n)), y = buf(0.12); burst(y, r, new Biquad('hp', 7600, 0.7), 1, 0.05 + n * 0.02); metal(r, y, 0.04, 6000, 11000, 8); return drum(hp(y, 5000), -20) } },
  clap: { takes: 3, make: claps },
  snap: { takes: 2, make: (n) => {
    const r = rng(seed('snap', n)), y = buf(0.3)
    burst(y, r, new Biquad('bp', 1900 + n * 180, 3), 1, 0.02)
    burst(y, r, new Biquad('bp', 2350 + n * 180, 5), 2.6, 0.05, 0.007)
    return drum(reverb([y], { time: 0.4, wet: 0.3 }), -17)
  } },
  kick: { takes: 1, make: () => {
    const r = rng(5), y = buf(0.5)
    thump(y, 190, 49, 0.022, 1, 0.42)
    thump(y, 360, 104, 0.02, 0.55, 0.2)
    burst(y, r, new Biquad('bp', 2600, 0.7), 0.7, 0.012)
    return drum(warm(y, 2), -13)
  } },
  snare: { takes: 3, make: (n) => {
    const r = rng(seed('snare', n)), y = buf(0.34)
    modes(y, [[188, 0.7, 0.11], [331, 0.45, 0.08], [512, 0.2, 0.05]])
    burst(y, r, new Biquad('bp', 3600, 0.5), 1.1, 0.15)
    burst(y, r, new Biquad('hp', 6000, 0.7), 0.4, 0.09)
    return drum(y)
  } },
  wood: { takes: 2, make: (n) => { const y = buf(0.18), f = n ? 1180 : 860; modes(y, [[f, 1, 0.07], [f * 2.71, 0.4, 0.035], [f * 5.1, 0.15, 0.015]]); burst(y, rng(9 + n), new Biquad('bp', 3000, 0.8), 0.25, 0.008); return drum(y, -17) } },
  crash: { takes: 1, make: () => drum(cymbal(2.8, 31), -15) },
  /** a cymbal played backwards: pulls you into the next bar */
  swell: { takes: 1, make: () => { const c = cymbal(2, 77); for (const x of c) { x.reverse(); for (let i = 0; i < x.length; i++) x[i]! *= (i / x.length) ** 1.5 } return drum(c, -17) } },
  /** film-trailer impact */
  hit: { takes: 1, make: () => {
    const r = rng(12), y = buf(2.4)
    thump(y, 120, 38, 0.05, 1, 1.5)
    thump(y, 260, 76, 0.03, 0.6, 0.7)
    burst(y, r, new Biquad('lp', 900, 0.7), 1.6, 0.5)
    burst(y, r, new Biquad('bp', 2400, 0.6), 0.5, 0.12)
    return drum(reverb([warm(y, 1.8)], { time: 1.6, wet: 0.35, low: 90 }), -13)
  } },
  /** ten seconds of wind that climbs all the way to midnight */
  rise: { takes: 1, make: () => {
    const ch = [0, 1].map((s) => {
      const r = rng(50 + s), n = 10 * HALF, y = new Float32Array(n), a = new Biquad('bp', 300, 2.2, 0, HALF), b = new Biquad('bp', 500, 5, 0, HALF)
      for (let i = 0; i < n; i++) {
        const u = i / n
        if (i % 64 === 0) { a.set(260 * 22 ** u, 1.8); b.set(420 * 16 ** u, 6) }
        const w = r() * 2 - 1
        y[i] = (a.tick(w) + b.tick(w) * 1.5) * (0.03 + 0.97 * u ** 2.2) * (1 - 0.35 * u * (0.5 + 0.5 * Math.cos(TAU * 8 * i / HALF)))
      }
      return y
    })
    return { sr: HALF, ch: level(tidy(ch, 5, 12, HALF), -16, 0.4, 0.8, HALF) }
  } },
  timp: { make: (n) => {
    const y = buf(1.7), f = hz(n)
    modes(y, [[f, 1, 1.5], [f * 1.504, 0.8, 1.2], [f * 2, 0.7, 0.95], [f * 2.494, 0.45, 0.65], [f * 2.98, 0.3, 0.45], [f * 4.2, 0.15, 0.2], [f * 0.5, 0.2, 0.3]], SR, 0.003)
    burst(y, rng(n), new Biquad('lp', 600, 0.7), 0.9, 0.07)
    return drum(warm(y, 1.4), -14)
  } },
  hey: { takes: 3, make: (n) => {
    const r = rng(seed('hey', n)), ch = [buf(0.8), buf(0.8)]
    for (let k = 0; k < 16; k++) {
      const f = crowdPitch(r) * 1.15, long = 0.2 + r() * 0.1, small = f > 200 ? 1.13 : 1
      const e = curve([[0, 0], [0.025, 1], [long * 0.6, 0.85], [long, 0]])
      pan(ch, voice({ sec: 0.36, seed: r() * 1e6, rough: 0.5, breath: 0.12, amp: e, pitch: curve([[0, f * 0.92], [0.06, f * 1.12], [long, f * 0.82]]),
        mouth: (t) => { const u = clamp(t / long, 0, 1); return [(610 - 190 * u) * small, (1750 + 420 * u) * small, 2700 * small] } }), r() * 0.028, 0.4, r() * 1.8 - 0.9)
    }
    return drum(reverb(ch.map((c) => hp(c, 160)), { time: 0.5, wet: 0.25 }), -14)
  } },

  // ---- Strings you pluck
  oud: { r: 0.12, make: (n) => plucked('oud', n, {
    sec: 1.9, t60: ring(n, 1.7), soft: 0.3, pick: 0.19, slope: 0.75, cut: 3000, strings: [0, 3.5],
    attack: (y, r) => { burst(y, r, new Biquad('bp', 1500, 0.8), 0.25, 0.012); burst(y, r, new Biquad('bp', 260, 1.2), 0.5, 0.05) },
    body: (y) => { pk(y, 118, 2.2, 5); pk(y, 235, 2.5, 5); pk(y, 430, 2, 4); pk(y, 1900, 0.8, -3); return lp(hp(y, 65), 5200) },
  }) },
  qan: { r: 0.2, make: (n) => plucked('qan', n, {
    sec: 2, t60: ring(n, 2.6), soft: 0.13, pick: 0.13, slope: 0.7, cut: 5200, strings: [-2.4, 0, 2.8],
    attack: (y, r) => { burst(y, r, new Biquad('hp', 3000, 0.7), 0.16, 0.008) },
    body: (y) => { pk(y, 320, 2, 3); pk(y, 750, 1.8, 3); pk(y, 2600, 1.2, 2); return lp(hp(y, 130), 9000) },
  }) },
  pizz: { r: 0.1, make: (n) => plucked('pizz', n, {
    sec: 0.75, t60: ring(n, 0.62), soft: 0.42, pick: 0.27, slope: 0.95, cut: 2200, strings: [-5, 0, 6],
    attack: (y, r) => { burst(y, r, new Biquad('bp', 420, 1), 0.4, 0.03) },
    body: (y) => { pk(y, 280, 1.8, 4); pk(y, 520, 1.6, 3); return lp(hp(y, 70), 3800) },
  }) },
  bass: { r: 0.07, make: (n) => {
    const sec = 1.7, y = buf(sec), f = hz(n), top = ([[1, 1, 2.4], [2, 0.9, 2], [3, 0.55, 1.4], [4, 0.36, 0.8], [5, 0.24, 0.5], [6, 0.16, 0.34], [7, 0.1, 0.25], [9, 0.06, 0.14]] as [number, number, number][]).map(([h, g, d]) => [f * h, g, d] as [number, number, number])
    modes(y, top, SR, 0.004)
    burst(y, rng(n), new Biquad('bp', 700, 0.8), 0.18, 0.018)
    warm(y, 1.4)
    for (let i = 0; i < y.length; i++) y[i]! *= Math.min(1, (sec - i / SR) / 0.6)
    return mono(level(tidy([y], 0.5, 30), -15)[0]!)
  } },

  // ---- Things you strike
  mar: { r: 0.3, make: (n) => { const f = hz(n), y = buf(1.1), d = ring(n, 0.75); modes(y, [[f, 1, d], [f * 3.98, 0.32, d * 0.35], [f * 9.6, 0.1, d * 0.12]], SR, 0.0012); burst(y, rng(n), new Biquad('bp', 1100, 0.8), 0.18, 0.012); return { sr: SR, ch: level(tidy([y], 0.3, 60), -16) } } },
  kal: { r: 0.4, make: (n) => { const f = hz(n), y = buf(1.5), d = ring(n, 1.4); modes(y, [[f, 1, d], [f * 1.003, 0.4, d * 0.8], [f * 2.01, 0.1, d * 0.5], [f * 5.6, 0.16, d * 0.16], [f * 9.1, 0.05, 0.05]], SR, 0.0015); burst(y, rng(n), new Biquad('bp', 900, 1), 0.2, 0.012); return { sr: SR, ch: level(tidy([y], 0.3, 60), -16) } } },
  cel: { r: 0.5, make: (n) => { const f = hz(n), y = buf(1.6), d = ring(n, 2.2); modes(y, [[f, 1, d], [f * 2.0, 0.22, d * 0.5], [f * 2.76, 0.14, d * 0.3], [f * 5.4, 0.12, d * 0.16], [f * 8.93, 0.05, d * 0.07]], SR, 0.001); for (let i = 0; i < y.length; i++) y[i]! *= Math.min(1, (1.6 - i / SR) / 0.7); return { sr: SR, ch: level(tidy([y], 0.3, 60), -17) } } },
  ep: { r: 0.25, make: (n) => {
    const f = hz(n), sec = 2.6, m = Math.round(sec * HALF), y = new Float32Array(m), w = TAU * f / HALF
    for (let i = 0; i < m; i++) {
      const t = i / HALF, e = pluckEnv(t, 0.003, 4.2)
      y[i] = (Math.sin(w * i + 0.9 * Math.exp(-t * 3.2) * Math.sin(w * i + 0.4)) + 0.1 * Math.sin(w * 7.02 * i) * Math.exp(-t * 14) * (f * 7 < 9000 ? 1 : 0)) * e * Math.min(1, (sec - t) / 0.8)
    }
    return { sr: HALF, ch: level(tidy([y], 0.5, 40, HALF), -17, 0.4, 0.8, HALF) }
  } },

  // ---- Breath and voices
  nay: { a: 0.012, r: 0.12, make: (n) => {
    const f = hz(n), sec = 3.2, m = Math.round(sec * HALF), y = new Float32Array(m), r = rng(seed('nay', n)), air = new Biquad('bp', f * 1.01, 9, 0, HALF), air2 = new Biquad('bp', f * 2.02, 7, 0, HALF), hiss = new Biquad('hp', 2600, 0.6, 0, HALF)
    let p = 0
    for (let i = 0; i < m; i++) {
      const t = i / HALF, deep = clamp((t - 0.28) / 0.5, 0, 1), vib = Math.sin(TAU * 5.1 * t + 0.6 * Math.sin(t * 2.3))
      p += f * 2 ** ((-55 * Math.exp(-t / 0.035) + 15 * deep * vib) / 1200) / HALF
      const w = r() * 2 - 1, e = Math.min(1, t / 0.055) * (1 + 0.14 * deep * vib), puff = 1 + 1.6 * Math.exp(-t / 0.05), q = TAU * p
      y[i] = (Math.sin(q) + 0.3 * Math.sin(2 * q + 0.7) + 0.2 * Math.sin(3 * q + 0.2) + 0.06 * Math.sin(4 * q) + (air.tick(w) * 0.9 + air2.tick(w) * 0.4 + hiss.tick(w) * 0.05) * puff) * e
    }
    return { sr: HALF, ch: level(tidy([y], 1, 60, HALF), -16, 0.4, 0.8, HALF) }
  } },
  whi: { a: 0.01, r: 0.08, make: (n) => {
    const f = hz(n), sec = 2, m = Math.round(sec * HALF), y = new Float32Array(m), r = rng(seed('whi', n)), air = new Biquad('bp', f, 5, 0, HALF)
    let p = 0
    for (let i = 0; i < m; i++) {
      const t = i / HALF, vib = Math.sin(TAU * 6 * t) * clamp((t - 0.12) / 0.2, 0, 1)
      p += f * 2 ** ((-90 * Math.exp(-t / 0.03) + 22 * vib) / 1200) / HALF
      y[i] = (Math.sin(TAU * p) + 0.05 * Math.sin(2 * TAU * p) + air.tick(r() * 2 - 1) * 0.35) * Math.min(1, t / 0.03) * (1 + 0.12 * vib)
    }
    return { sr: HALF, ch: level(tidy([y], 1, 60, HALF), -17, 0.4, 0.8, HALF) }
  } },
  /** twin reed pipes of the dabke line: two pipes a hair apart, nasal and proud */
  mij: { a: 0.006, r: 0.03, make: (n) => {
    const f = hz(n), sec = 1.3, m = Math.round(sec * SR), y = new Float32Array(m), a = new Biquad('pk', 1150, 1.3, 9), b = new Biquad('pk', 2700, 2, 6), c = new Biquad('lp', 4600, 0.7), d = new Biquad('hp', 420, 0.7)
    const ph = [0.1, 0.6]
    for (let i = 0; i < m; i++) {
      const t = i / SR, bend = 2 ** ((40 * Math.exp(-t / 0.012) + 5 * Math.sin(TAU * 6.3 * t)) / 1200)
      let s = 0
      for (let k = 0; k < 2; k++) {
        const dp = f * bend * (k ? 1.0042 : 0.9964) / SR
        ph[k] = (ph[k]! + dp) % 1
        s += saw(ph[k]!, dp) - saw((ph[k]! + 0.36) % 1, dp)
      }
      y[i] = d.tick(c.tick(b.tick(a.tick(s)))) * Math.min(1, t / 0.006)
    }
    return { sr: SR, ch: level(tidy([y], 0.5, 40), -16) }
  } },
  brs: { a: 0.004, r: 0.09, make: (n) => {
    const f = hz(n), sec = 1.9, m = Math.round(sec * SR), y = new Float32Array(m), r = rng(seed('brs', n)), a = new Biquad('lp', 900, 0.9), b = new Biquad('lp', 900, 0.6), c = new Biquad('pk', 1250, 1.2, 4)
    const ph = [r(), r(), r(), r()], det = [-7, -2, 3, 8]
    for (let i = 0; i < m; i++) {
      const t = i / SR
      if (i % 32 === 0) { const e = Math.min(1, t / 0.035) * (0.5 + 0.5 * Math.exp(-t / 0.25)), cut = Math.min(9000, f * 1.6 + 4600 * e); a.set(cut, 0.9); b.set(cut * 1.3, 0.6) }
      let s = 0
      for (let k = 0; k < 4; k++) {
        const dp = f * 2 ** ((det[k]! - 45 * Math.exp(-t / 0.022) + 7 * Math.sin(TAU * 5.2 * t + k) * clamp((t - 0.25) / 0.3, 0, 1)) / 1200) / SR
        ph[k] = (ph[k]! + dp) % 1
        s += saw(ph[k]!, dp)
      }
      y[i] = c.tick(b.tick(a.tick(s))) * Math.min(1, t / 0.028) * (0.78 + 0.22 * Math.exp(-t / 0.2))
    }
    return { sr: SR, ch: level(tidy([hp(y, 110)], 0.5, 60), -16) }
  } },

  // ---- Sections that hold a chord; every third semitone is recorded and shifted by one
  str: { a: 0.07, r: 0.16, every: 3, make: (n) => {
    const e = ensemble(hz(n), (h, f) => h ** -1.05 * (1 + 1.2 * Math.exp(-(((f - 480) / 260) ** 2)) + 0.9 * Math.exp(-(((f - 1250) / 500) ** 2)) + 1.1 * Math.exp(-(((f - 2700) / 700) ** 2))) / (1 + (f / 4300) ** 4), { cents: 17, seed: seed('str', n) })
    e.ch = level(e.ch, -17, 0.4, 0.85, e.sr)
    return e
  } },
  pad: { a: 0.5, r: 0.7, every: 3, make: (n) => {
    const e = ensemble(hz(n), (h, f) => h ** -1.5 * (h % 2 ? 1 : 0.6) / (1 + (f / 1100) ** 3), { cents: 22, seed: seed('pad', n) })
    e.ch = level(e.ch, -20, 0.4, 0.85, e.sr)
    return e
  } },
  cho: { a: 0.12, r: 0.3, every: 3, make: (n) => {
    const up = n > 64 ? 1.14 : 1, F = (f: number, c: number, w: number) => 1 / (1 + ((f - c * up) / w) ** 2)
    const e = ensemble(hz(n), (h, f) => h ** -0.9 * (F(f, 740, 90) + 0.65 * F(f, 1180, 110) + 0.22 * F(f, 2750, 180) + 0.1 * F(f, 3600, 260) + 0.02), { cents: 26, seed: seed('cho', n) })
    e.ch = level(e.ch, -18, 0.4, 0.85, e.sr)
    return e
  } },
} satisfies Record<string, Instrument>

export type Inst = keyof typeof INSTRUMENTS
export const instrument = (i: Inst): Instrument => INSTRUMENTS[i]
/** Which recording a note uses, and how many semitones it must be shifted. */
export function recording(i: Inst, n: number): { key: string; shift: number } {
  const every = instrument(i).every ?? 1, base = every === 1 ? n : Math.round((n - 1) / every) * every + 1
  return { key: `${i}:${base}`, shift: n - base }
}

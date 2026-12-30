/**
 * Every effect of the show, rendered once to a stereo recording.
 * All pitched effects are built on D and A, the two notes that every music track shares, so an effect can
 * land on top of any track without a sour note.
 */
import { SR, TAU, Biquad, buf, clamp, curve, gain, hp, hz, level, lp, mix, pan, pluckEnv, reverb, rng, saw, tidy, voice, warm, type Pcm } from './dsp'
import { INSTRUMENTS } from './instruments'

export type Fx =
  | 'pop' | 'whoosh' | 'slam' | 'gong' | 'tick' | 'allin' | 'buzzer' | 'ding' | 'drumroll' | 'tada' | 'wahwah' | 'boing'
  | 'slideUp' | 'slideDown' | 'count' | 'stamp' | 'snap' | 'cheer' | 'firework' | 'bell' | 'reveal' | 'pageflip' | 'sparkle' | 'zaghrouta' | 'laugh'

type Pair = Float32Array[]
const pair = (sec: number): Pair => [buf(sec), buf(sec)]
const D3 = 50, A3 = 57, D4 = 62, Fs4 = 66, G4 = 67, A4 = 69, D5 = 74, Fs5 = 78, A5 = 81, D6 = 86

/** Play a recording from the band into an effect. */
function play(dst: Pair, inst: keyof typeof INSTRUMENTS, n: number, at: number, g: number, p = 0, len = 9) {
  const src = (INSTRUMENTS[inst].make as (n: number) => Pcm)(n), up = SR / src.sr
  src.ch.forEach((x, side) => {
    let y = x
    if (up !== 1) { y = new Float32Array(Math.floor(x.length * up)); for (let i = 0; i < y.length; i++) { const u = i / up, k = Math.floor(u); y[i] = x[k]! + ((x[k + 1] ?? x[k]!) - x[k]!) * (u - k) } }
    if (len < y.length / SR) { y = y.slice(0, Math.round((len + 0.08) * SR)); for (let i = 0, z = Math.round(0.08 * SR); i < z; i++) y[y.length - 1 - i]! *= i / z }
    if (src.ch.length === 1) pan(dst, y, at, g, p); else mix(dst[side]!, y, at, g)
  })
}
/** A sine whose pitch and loudness follow curves. */
function glide(sec: number, f: (t: number) => number, a: (t: number) => number, shape: (phase: number) => number = (q) => Math.sin(TAU * q)) {
  const y = buf(sec)
  let p = 0
  for (let i = 0; i < y.length; i++) { const t = i / SR; p += f(t) / SR; y[i] = shape(p) * a(t) }
  return y
}
/** Noise through a moving band. */
function wind(sec: number, s: number, f: (t: number) => number, q: number, a: (t: number) => number) {
  const y = buf(sec), r = rng(s), b = new Biquad('bp', 1000, q)
  for (let i = 0; i < y.length; i++) { const t = i / SR; if (i % 32 === 0) b.set(f(t), q); y[i] = b.tick(r() * 2 - 1) * a(t) }
  return y
}
const bells = (sec: number, f: number, parts: [number, number, number][]) => {
  const y = buf(sec)
  for (const [r, g, d] of parts) for (let i = 0, n = Math.min(y.length, Math.ceil(d * SR * 1.5)), w = TAU * f * r / SR; i < n; i++) y[i]! += Math.sin(w * i) * g * pluckEnv(i / SR, 0.0015, d)
  return y
}
const swell = (sec: number, top: number) => (t: number) => (t < top ? Math.sin((t / top) * Math.PI / 2) ** 2 : Math.max(0, Math.cos(((t - top) / (sec - top)) * Math.PI / 2)) ** 2)

/** A burst in the sky. `far` 0 is overhead, 1 is out over the sea. Thump, crack, then the echo off the buildings. */
function blast(s: number, sec: number): Pair {
  const r = rng(s), ch = pair(sec), body = buf(sec), f = 58 + r() * 14
  let p = 0
  for (let i = 0; i < body.length; i++) { const t = i / SR; p += (f + 95 * Math.exp(-t / 0.035)) / SR; body[i] = (Math.sin(TAU * p) + 0.55 * Math.sin(2 * TAU * p + 0.5) * Math.exp(-t * 3)) * pluckEnv(t, 0.003, 0.7) * 0.8 }
  const low = wind(sec, s + 1, (t) => 190 + 700 * Math.exp(-t / 0.07), 0.5, (t) => pluckEnv(t, 0.002, 0.95) * 3.2)
  mix(body, low)
  mix(body, wind(sec, s + 2, () => 1700, 0.5, (t) => pluckEnv(t, 0.0008, 0.12) * 1.8))
  warm(body, 1.7)
  pan(ch, body, 0, 1, 0)
  // the city answers: a few soft, dull echoes from different sides
  const dull = lp(body.slice(), 420)
  for (let k = 0; k < 5; k++) pan(ch, dull, 0.11 + k * 0.1 + r() * 0.07, 0.34 * 0.72 ** k, r() * 1.8 - 0.9)
  const rumble = wind(sec, s + 3, (t) => 260 - 110 * t / sec, 0.5, (t) => (t < 0.12 ? t / 0.12 : Math.exp(-(t - 0.12) / (sec * 0.21))) * 0.5)
  pan(ch, rumble, 0, 0.8, 0)
  return reverb(ch, { time: 1.7, wet: 0.3, damp: 0.6, low: 60 })
}
function crackle(s: number, sec: number, count: number, when: (u: number) => number): Pair {
  const r = rng(s), ch = pair(sec)
  for (let k = 0; k < count; k++) {
    const y = buf(0.03), f = 2300 + r() * 3800, b = new Biquad('bp', f, 1.4), d = 0.006 + r() * 0.012
    for (let i = 0; i < y.length; i++) y[i] = b.tick(r() * 2 - 1) * pluckEnv(i / SR, 0.0002, d)
    pan(ch, y, when(r()) * (sec - 0.05), 0.25 + r() ** 2 * 1.2, r() * 1.8 - 0.9)
  }
  return reverb(ch, { time: 0.9, wet: 0.25, low: 500 })
}
/** One woman's ululation: tongue flicking about eleven times a second on a high, proud note that lifts at the end. */
function trill(s: number, sec: number, f0: number) {
  const r = rng(s), speed = 11 + r() * 1.6, v = 5 + r()
  const lift = curve([[0, 0.9], [0.18, 1], [sec * 0.55, 1.03], [sec * 0.84, 1.1], [sec, 0.93]])
  const flick = (t: number) => { const u = 0.5 + 0.5 * Math.sin(TAU * speed * t); return u * u * (3 - 2 * u) }
  const end = sec * 0.86
  return voice({
    sec, seed: s, breath: 0.09, rough: 0.12,
    pitch: (t) => f0 * lift(t) * (1 + (t < end ? 0.055 * (flick(t) - 0.5) : 0) + 0.008 * Math.sin(TAU * v * t)),
    amp: (t) => Math.min(1, t / 0.05) * Math.min(1, (sec - t) / 0.12) * (t < end ? 0.22 + 0.78 * flick(t) : 0.8),
    mouth: (t) => { const u = t < end ? flick(t) : 0.15, F = f0 * lift(t); return [Math.max(880, F * 1.02) * (0.92 + 0.12 * u), 1650 + 500 * u, 3100 + 250 * u] },
  })
}
function crowd(sec: number, s: number, people: number): Pair {
  const r = rng(s), ch = pair(sec)
  for (let k = 0; k < people; k++) {
    const high = r() < 0.6, f = (high ? 290 + r() * 190 : 150 + r() * 80), at = r() ** 1.6 * 0.4, len = clamp(0.8 + r() * 1.3, 0.5, sec - at - 0.25), k1 = high ? 1.13 : 1
    const woo = r() < 0.38, up = 1.15 + r() * 0.35
    const y = voice({
      sec: len, seed: s + k * 13, breath: 0.14, rough: 0.55,
      pitch: curve([[0, f], [len * 0.25, f * up], [len * 0.6, f * up * 0.97], [len, f * 0.8]]),
      amp: curve([[0, 0], [0.07, 1], [len * 0.55, 0.8], [len, 0]]),
      mouth: (t) => { const u = clamp(t / len, 0, 1); return woo ? [390 * k1, (820 + 120 * u) * k1, 2500 * k1] : [(480 + 330 * Math.min(1, u * 5)) * k1, (1900 - 640 * Math.min(1, u * 4)) * k1, 2650 * k1] },
    })
    pan(ch, y, at, (0.3 + r() * 0.7) * (woo ? 1.5 : 1), r() * 1.9 - 0.95)
  }
  return ch
}
function applause(ch: Pair, s: number, from: number, to: number, count: number, g: number) {
  const r = rng(s)
  const takes = Array.from({ length: 14 }, () => { const y = buf(0.05), f = 800 + r() * 1700, a = new Biquad('bp', f, 1.3), b = new Biquad('bp', f * 2.2, 1); for (let i = 0; i < y.length; i++) { const t = i / SR, w = r() * 2 - 1; y[i] = a.tick(w) * pluckEnv(t, 0.0004, 0.032) + b.tick(w) * 0.5 * pluckEnv(t, 0.0003, 0.012) } return y })
  for (let k = 0; k < count; k++) {
    const u = r(), at = from + u * (to - from), fade = Math.min(1, (at - from) / 0.25) * Math.min(1, (to - at) / (0.45 * (to - from)))
    pan(ch, takes[Math.floor(r() * takes.length)]!, at, g * (0.25 + r() * 0.75) * fade, r() * 1.9 - 0.95)
  }
}

interface Def {
  /** perceived level of the loudest moment, in dB below full scale */
  at: number
  /** the loudness window: short for blips, longer for swells */
  win?: number
  make: () => Pair
  /** keep the end hard, for effects that stop dead on purpose */
  hard?: boolean
}
export const EFFECTS: Record<Fx, Def> = {
  /** a character lands: a soft bubble */
  pop: { at: -19, win: 0.2, make: () => {
    const ch = pair(0.32), y = glide(0.2, (t) => 330 + (hz(D5) * 1.5 - 330) * (1 - Math.exp(-t / 0.016)), (t) => pluckEnv(t, 0.002, 0.13), (q) => Math.sin(TAU * q) + 0.12 * Math.sin(2 * TAU * q))
    mix(y, wind(0.03, 3, () => 1500, 1, (t) => pluckEnv(t, 0.0005, 0.012) * 0.5))
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.35, wet: 0.16 })
  } },
  whoosh: { at: -19, win: 0.2, make: () => {
    const sec = 0.62, ch = pair(sec), a = swell(sec - 0.05, 0.27)
    const y = wind(sec, 5, (t) => 300 * 11 ** Math.min(1, t / 0.4), 1.1, a), air = wind(sec, 6, (t) => 2500 + 5000 * t, 0.7, (t) => a(t) * 0.35), low = wind(sec, 8, (t) => 160 + 300 * t, 0.9, (t) => a(t) * 0.7)
    mix(y, air); mix(y, low)
    for (let i = 0; i < y.length; i++) { const q = clamp(i / SR / 0.5, 0, 1) * Math.PI / 2; ch[0]![i] = y[i]! * (0.35 + 0.9 * Math.cos(q)); ch[1]![i] = y[i]! * (0.35 + 0.9 * Math.sin(q)) }
    return ch
  } },
  /** a title hits the wall: deep drum, wood, and an open fifth from the brass */
  slam: { at: -13, make: () => {
    const ch = pair(1.4)
    play(ch, 'hit', 0, 0, 0.5, 0, 0.7); play(ch, 'daf', 0, 0, 0.6); play(ch, 'dum', 1, 0.004, 0.55); play(ch, 'slap', 0, 0, 0.7); play(ch, 'snare', 0, 0, 0.5); play(ch, 'clap', 0, 0.002, 0.4)
    ;[D3, A3, D4, A4].forEach((n, k) => play(ch, 'brs', n, 0.004, 0.6, [-0.4, 0.3, -0.2, 0.5][k], 0.32))
    return reverb(ch, { time: 0.9, wet: 0.22 })
  } },
  /** the clock number: a big gong that blooms */
  gong: { at: -15, make: () => {
    const sec = 3.6, f = hz(D3), ch = pair(sec)
    const parts: [number, number, number, number][] = [[1, 1, 3.4, 0], [1.503, 0.4, 2.4, 0.02], [2.0, 0.55, 2.8, 0.03], [2.67, 0.4, 2.2, 0.06], [3.01, 0.7, 2.2, 0.08], [3.98, 0.6, 2, 0.1], [5.03, 0.62, 1.8, 0.13], [6.1, 0.5, 1.6, 0.16], [7.55, 0.42, 1.4, 0.18], [9.2, 0.36, 1.2, 0.2], [11.3, 0.3, 1, 0.24], [14.2, 0.24, 0.9, 0.28], [17.9, 0.18, 0.75, 0.3], [23.1, 0.12, 0.6, 0.32]]
    for (const [ratio, g, d, bloom] of parts) for (const side of [0, 1]) {
      const w = TAU * f * ratio * (1 + (side ? 0.0011 : -0.0009)), y = ch[side]!
      for (let i = 0; i < y.length; i++) { const t = i / SR; y[i]! += Math.sin(w * t) * g * (1 - Math.exp(-t / (0.003 + bloom * 0.5))) * Math.exp(-6.9 * t / d) }
    }
    const hit = buf(0.2); mix(hit, wind(0.2, 4, () => 420, 0.7, (t) => pluckEnv(t, 0.002, 0.08) * 2.2)); pan(ch, hit, 0, 1, 0)
    return reverb(ch, { time: 1.6, wet: 0.15 })
  } },
  /** the last five seconds: a wooden clock */
  tick: { at: -18, win: 0.2, make: () => {
    const ch = pair(0.26), y = bells(0.2, hz(A5), [[1, 1, 0.075], [2.68, 0.55, 0.035], [5.2, 0.2, 0.015], [0.5, 0.5, 0.06]])
    mix(y, wind(0.03, 8, () => 3600, 0.9, (t) => pluckEnv(t, 0.0003, 0.009) * 1.6))
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.3, wet: 0.14 })
  } },
  allin: { at: -16, make: () => {
    const ch = pair(1.3)
    ;[A4, D5, Fs5, A5].forEach((n, k) => { play(ch, 'mar', n, k * 0.07, 0.8, k * 0.3 - 0.45); play(ch, 'cel', n + 12, k * 0.07, 0.4, 0.45 - k * 0.3) })
    play(ch, 'riq', 0, 0.21, 0.35, 0.3)
    return reverb(ch, { time: 0.8, wet: 0.2 })
  } },
  /** time's up: rude but friendly */
  buzzer: { at: -16, make: () => {
    const sec = 0.85, ch = pair(sec), f = curve([[0, 118], [0.06, 112], [0.5, 109], [0.7, 96]]), a = (t: number) => Math.min(1, t / 0.008) * clamp((0.68 - t) / 0.06, 0, 1)
    for (const side of [0, 1]) {
      const y = buf(sec)
      for (const m of [1, 1.0595, 2.01]) { const k = m * (1 + (side ? 0.003 : -0.002)); let p = side * 0.3; for (let i = 0; i < y.length; i++) { const t = i / SR, dp = f(t) * k / SR; p = (p + dp) % 1; y[i]! += saw(p, dp) * a(t) * (m > 2 ? 0.4 : 0.7) } }
      mix(ch[side]!, lp(warm(y, 1.6), 2300, 0.8))
    }
    return reverb(ch, { time: 0.4, wet: 0.12 })
  } },
  /** right answer */
  ding: { at: -17, make: () => {
    const ch = pair(1.5)
    play(ch, 'cel', A5, 0, 0.6, -0.15); play(ch, 'cel', D6, 0.085, 0.95, 0.15); play(ch, 'mar', D5, 0.085, 0.35, 0); play(ch, 'cel', D6 + 12, 0.085, 0.14, 0.3)
    return reverb(ch, { time: 0.9, wet: 0.2 })
  } },
  /** 2.2 seconds, then it stops dead so the reveal lands in silence */
  drumroll: { at: -15, hard: true, make: () => {
    const sec = 2.2, ch = pair(sec), r = rng(21)
    const hits = [0, 1, 2].map((n) => hp(INSTRUMENTS.snare.make(n).ch[0]!, 330)), low = INSTRUMENTS.timp.make(D3 - 12).ch[0]!
    for (let t = 0, k = 0; t < sec - 0.03; k++) { const u = t / sec; pan(ch, hits[k % 3]!, t, (0.16 + 0.84 * u ** 1.7) * (k % 2 ? 0.75 : 1) * (0.88 + r() * 0.24), k % 2 ? 0.22 : -0.22); t += (0.052 - 0.014 * u) * (0.94 + r() * 0.12) }
    for (let t = 0, k = 0; t < sec - 0.05; k++) { const u = t / sec; pan(ch, low, t, (0.03 + 0.16 * u ** 2) * (0.85 + r() * 0.3), k % 2 ? 0.4 : -0.4); t += 0.088 - 0.02 * u }
    return ch
  } },
  /** ta-daaa: pick-up, then a bright D major chord with cymbal and drum */
  tada: { at: -13, make: () => {
    const ch = pair(2.5)
    ;[A3, D4, Fs4, A4].forEach((n, k) => play(ch, 'brs', n, 0, 0.42, k * 0.3 - 0.45, 0.07))
    ;[D3, A3, D4, Fs4, A4, D5].forEach((n, k) => play(ch, 'brs', n, 0.17, 0.46, [0, -0.5, 0.4, -0.3, 0.5, 0.1][k], 0.95))
    play(ch, 'snare', 0, 0, 0.5); play(ch, 'snare', 1, 0.085, 0.35); play(ch, 'kick', 0, 0.17, 0.7); play(ch, 'timp', D3 - 12, 0.17, 0.8); play(ch, 'crash', 0, 0.17, 0.75)
    ;[D6, Fs5 + 12, A5 + 12].forEach((n, k) => play(ch, 'cel', n, 0.17 + k * 0.05, 0.3, k * 0.5 - 0.5))
    return reverb(ch, { time: 1.2, wet: 0.24 })
  } },
  /** the sad trombone, played with a plunger */
  wahwah: { at: -16, make: () => {
    const sec = 2.5, ch = pair(sec), y = buf(sec)
    ;([[62, 0, 0.3], [61, 0.36, 0.3], [60, 0.72, 0.3], [59, 1.08, 1.05]] as const).forEach(([n, at, len], k) => {
      const last = k === 3, z = buf(len + 0.1), f1 = new Biquad('bp', 600, 2.4), f2 = new Biquad('lp', 1500, 0.8)
      let p = 0
      for (let i = 0; i < z.length; i++) {
        const t = i / SR, wob = last ? Math.sin(TAU * 5.4 * t) : 0
        const f = hz(n) * 2 ** ((-120 * Math.exp(-t / 0.03) + (last ? 28 * wob * clamp(t / 0.3, 0, 1) - 190 * clamp((t - 0.45) / 0.6, 0, 1) ** 2 : 0)) / 1200)
        const open = last ? 0.55 + 0.45 * wob : Math.sin(Math.PI * clamp(t / len, 0, 1)), dp = f / SR
        if (i % 32 === 0) { f1.set(420 + 950 * open, 2.4); f2.set(700 + 2300 * open, 0.8) }
        p = (p + dp) % 1
        const s = saw(p, dp)
        z[i] = (f1.tick(s) * 1.5 + f2.tick(s) * 0.6) * Math.min(1, t / 0.025) * clamp((len - t) / 0.06, 0, 1) * (last ? 1 - 0.45 * t / len : 1)
      }
      mix(y, z, at)
    })
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.8, wet: 0.2 })
  } },
  /** a spring let go */
  boing: { at: -17, make: () => {
    const sec = 0.95, ch = pair(sec)
    let q = 0
    const w = (t: number) => { q = TAU * (9 * t + 9 * t * t); return Math.sin(q) }
    const y = glide(sec, (t) => 196 * (1 + 0.5 * (1 - Math.exp(-t / 0.05))) * (1 + 0.34 * Math.exp(-t / 0.28) * w(t)), (t) => pluckEnv(t, 0.002, 0.85), (p) => Math.sin(TAU * p) + 0.45 * Math.sin(2 * TAU * p + 0.6) + 0.3 * Math.sin(3 * TAU * p) + 0.16 * Math.sin(5 * TAU * p))
    const b = new Biquad('pk', 1200, 2, 10)
    for (let i = 0; i < y.length; i++) { if (i % 32 === 0) b.set(1100 + 600 * w(i / SR), 2.2, 10); y[i] = b.tick(y[i]!) }
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.35, wet: 0.12 })
  } },
  slideUp: { at: -18, make: () => slide(curve([[0, hz(A4)], [0.12, hz(A4) * 1.04], [0.66, hz(A5) * 1.335], [0.78, hz(D6)]]), 0.8) },
  slideDown: { at: -18, make: () => slide(curve([[0, hz(D6)], [0.1, hz(D6) * 0.98], [0.7, hz(D4) * 1.03], [0.84, hz(D4) * 0.94]]), 0.86) },
  /** 0.9 seconds of points rolling up, then a tiny bell */
  count: { at: -18, make: () => {
    const ch = pair(1.5), scale = [0, 2, 4, 7, 9]
    for (let k = 0; k < 17; k++) { const n = D5 + scale[k % 5]! + 12 * Math.floor(k / 5) - 5; play(ch, 'mar', n, 0.87 * (k / 17) ** 0.9, 0.35 + 0.02 * k, (k % 2 ? 0.25 : -0.25), 0.1) }
    play(ch, 'cel', D6 + 12, 0.9, 0.5); play(ch, 'cel', A5 + 12, 0.9, 0.35)
    return reverb(ch, { time: 0.5, wet: 0.15 })
  } },
  /** rubber stamp on a wooden desk */
  stamp: { at: -14, win: 0.2, make: () => {
    const ch = pair(0.6), y = buf(0.4)
    mix(y, glide(0.35, (t) => 92 + 150 * Math.exp(-t / 0.02), (t) => pluckEnv(t, 0.001, 0.2)))
    mix(y, bells(0.2, 240, [[1, 0.75, 0.12], [1.9, 0.6, 0.08], [3.4, 0.4, 0.05], [5.7, 0.25, 0.03]]))
    mix(y, wind(0.12, 14, () => 1500, 0.7, (t) => pluckEnv(t, 0.0005, 0.07) * 3))
    // the handle rattles just after
    mix(y, wind(0.05, 15, () => 2700, 2, (t) => pluckEnv(t, 0.0005, 0.02) * 0.7), 0.075)
    pan(ch, warm(y, 1.7), 0, 1, 0)
    return reverb(ch, { time: 0.45, wet: 0.2 })
  } },
  /** a door thrown open: latch, then wood */
  snap: { at: -16, win: 0.2, make: () => {
    const ch = pair(0.5), y = buf(0.3)
    mix(y, bells(0.06, 1850, [[1, 0.7, 0.02], [1.7, 0.5, 0.014], [2.9, 0.3, 0.01]]))
    mix(y, wind(0.04, 17, () => 3400, 1.2, (t) => pluckEnv(t, 0.0003, 0.014) * 1.3))
    mix(y, bells(0.2, 310, [[1, 0.7, 0.08], [1.63, 0.5, 0.06], [2.7, 0.4, 0.045], [4.4, 0.25, 0.03]]), 0.07)
    mix(y, wind(0.09, 18, () => 1300, 0.8, (t) => pluckEnv(t, 0.0005, 0.05) * 1.6), 0.07)
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.4, wet: 0.22 })
  } },
  /** the whole terrace */
  cheer: { at: -14, make: () => {
    const sec = 3.4, ch = crowd(sec, 900, 46)
    for (const c of ch) new Biquad('hs', 1500, 0.7, 8).run(hp(c, 220))
    gain(ch, 0.5)
    applause(ch, 41, 0.12, 3, 420, 0.95)
    // two people who can whistle through their fingers
    for (const [at, f, p] of [[0.35, 1900, -0.6], [0.95, 2250, 0.7]] as const) pan(ch, glide(0.62, curve([[0, f * 0.75], [0.16, f * 1.12], [0.32, f * 0.92], [0.58, f * 1.45]]), (t) => Math.min(1, t / 0.03) * clamp((0.6 - t) / 0.05, 0, 1)), at, 0.07, p)
    return reverb(ch, { time: 1.1, wet: 0.24, damp: 0.5 })
  } },
  /** a small one: climbs, bursts, crackles */
  firework: { at: -15, make: () => {
    const ch = pair(3)
    pan(ch, glide(0.62, (t) => 620 * 2.9 ** (t / 0.6) * (1 + 0.012 * Math.sin(TAU * 27 * t)), (t) => Math.min(1, t / 0.12) * clamp((0.6 - t) / 0.06, 0, 1) * 0.09), 0, 1, -0.2)
    pan(ch, wind(0.62, 61, (t) => 900 + 2600 * t, 1.2, (t) => Math.min(1, t / 0.2) * clamp((0.62 - t) / 0.08, 0, 1) * 0.16), 0, 1, -0.2)
    const b = blast(62, 2.3), c = crackle(63, 1.7, 90, (u) => u ** 1.7)
    b.forEach((x, s) => mix(ch[s]!, x, 0.62, 0.55)); c.forEach((x, s) => mix(ch[s]!, x, 0.95, 0.5))
    return ch
  } },
  /** midnight */
  bell: { at: -14, make: () => {
    const sec = 6, ch = pair(sec), f = hz(D4)
    // bell partials with a major third, so it sounds glad and not like a funeral
    const parts: [number, number, number][] = [[0.5, 0.34, 6], [1, 0.62, 4.6], [1.26, 0.34, 3.2], [1.5, 0.3, 2.8], [2, 0.85, 3.4], [2.52, 0.36, 2.2], [2.99, 0.5, 2.2], [4.02, 0.46, 1.6], [5.35, 0.34, 1.1], [6.75, 0.26, 0.8], [8.4, 0.18, 0.55], [10.2, 0.12, 0.4]]
    for (const side of [0, 1]) for (const [q, g, d] of parts) {
      const y = ch[side]!, w = TAU * f * q, beat = 0.7 + q * 0.35
      for (let i = 0, n = Math.min(y.length, Math.ceil(d * SR * 1.3)); i < n; i++) { const t = i / SR; y[i]! += (Math.sin(w * t) + 0.4 * Math.sin((w + beat) * t + side)) * g * pluckEnv(t, 0.002, d) }
    }
    pan(ch, wind(0.1, 71, () => 2400, 0.8, (t) => pluckEnv(t, 0.0005, 0.05) * 1.5), 0, 1, 0)
    return reverb(ch, { time: 2.4, wet: 0.24, damp: 0.3 })
  } },
  /** the answer appears: harp run into an open, glowing chord */
  reveal: { at: -15, make: () => {
    const ch = pair(2.6)
    ;[62, 66, 69, 74, 76, 78, 81, 86].forEach((n, k) => play(ch, 'qan', n, k * 0.026, 0.42 + k * 0.03, k / 4 - 0.9))
    ;[62, 69, 74, 78].forEach((n, k) => play(ch, 'cel', n + 12, 0.2 + k * 0.012, 0.42, k * 0.5 - 0.75))
    play(ch, 'mar', D4, 0.2, 0.6); play(ch, 'bass', D3 - 12, 0.2, 0.6, 0, 1); play(ch, 'crash', 0, 0.2, 0.3)
    return reverb(ch, { time: 1.5, wet: 0.3 })
  } },
  pageflip: { at: -19, win: 0.2, make: () => {
    const sec = 0.46, ch = pair(sec), r = rng(33)
    const env = (t: number) => 0.8 * Math.exp(-(((t - 0.09) / 0.05) ** 2)) + 0.55 * Math.exp(-(((t - 0.23) / 0.045) ** 2)) + 1.1 * Math.exp(-(((t - 0.33) / 0.013) ** 2))
    let k = 1
    const y = wind(sec, 34, (t) => 1700 + 4200 * t / sec, 0.6, (t) => env(t))
    for (let i = 0; i < y.length; i++) { if (i % 60 === 0) k = 0.45 + r() * 0.8; y[i]! *= k }
    for (let i = 0; i < y.length; i++) { const q = i / y.length * Math.PI / 2; ch[0]![i] = y[i]! * (0.4 + 0.8 * Math.sin(q)); ch[1]![i] = y[i]! * (0.4 + 0.8 * Math.cos(q)) }
    return reverb(ch, { time: 0.25, wet: 0.12 })
  } },
  sparkle: { at: -20, make: () => {
    const ch = pair(1.9), r = rng(44), notes = [86, 90, 93, 98, 95, 100, 102, 98, 105, 93, 110, 102, 107, 98]
    notes.forEach((n, k) => pan(ch, bells(1, hz(n), [[1, 1, 0.55], [2.76, 0.18, 0.2], [2.003, 0.2, 0.35]]), k * 0.058 + r() * 0.03, 0.35 + r() * 0.5, r() * 1.8 - 0.9))
    return reverb(ch, { time: 1.4, wet: 0.35, damp: 0.15 })
  } },
  /** three women, one starting before the others */
  zaghrouta: { at: -16, make: () => {
    const ch = pair(3.7)
    pan(ch, trill(81, 2.7, 930), 0, 1, -0.15); pan(ch, trill(82, 2.3, 1040), 0.42, 0.62, 0.55); pan(ch, trill(83, 2.1, 850), 0.75, 0.5, -0.65)
    for (const c of ch) { new Biquad('hs', 1500, 0.7, 9).run(hp(c, 450)); lp(c, 7500) }
    return reverb(ch, { time: 1.3, wet: 0.3 })
  } },
  /** the mascot's cheeky chuckle */
  laugh: { at: -17, make: () => {
    const ch = pair(1.7), y = buf(1.5), f0 = [400, 470, 440, 415, 385, 350, 310]
    let at = 0
    f0.forEach((f, k) => {
      const len = k === 0 ? 0.13 : 0.1 + 0.008 * k
      mix(y, wind(0.05, 90 + k, () => 1500, 0.7, (t) => Math.sin(Math.PI * clamp(t / 0.05, 0, 1)) * 0.16), at)
      mix(y, voice({ sec: len + 0.03, seed: 300 + k, breath: 0.12, rough: 0.35, pitch: curve([[0, f * 1.16], [len * 0.4, f * 1.05], [len, f * 0.8]]), amp: curve([[0, 0], [0.018, 1], [len * 0.5, 0.75], [len, 0]]), mouth: () => [880 - k * 14, 1700 + k * 40, 3200] }), at + 0.028, 1 - k * 0.09)
      at += 0.152 + k * 0.007
    })
    pan(ch, y, 0, 1, 0)
    return reverb(ch, { time: 0.4, wet: 0.16 })
  } },
}
/** slide whistle: a sliding pitch, a little breath and a wide wobble */
function slide(f: (t: number) => number, sec: number): Pair {
  const ch = pair(sec + 0.35), a = (t: number) => Math.min(1, t / 0.03) * clamp((sec - t) / 0.07, 0, 1), v = (t: number) => f(t) * (1 + 0.013 * Math.sin(TAU * 7 * t))
  const y = glide(sec, v, a, (q) => Math.sin(TAU * q) + 0.1 * Math.sin(2 * TAU * q) + 0.14 * Math.sin(3 * TAU * q))
  mix(y, wind(sec, 26, v, 5, (t) => a(t) * 0.5))
  pan(ch, y, 0, 1, 0)
  return reverb(ch, { time: 0.5, wet: 0.18 })
}
/** Three explosions and three crackling tails, mixed freshly for each firework by `boom`. */
export const BOOMS = 3
export const blastTake = (n: number): Pcm => ({ sr: SR, ch: level(tidy(blast(500 + n * 7, 3), 0.3, 250), -13) })
export const crackleTake = (n: number): Pcm => ({ sr: SR, ch: level(tidy(crackle(600 + n * 7, 2.4, 150 + n * 40, (u) => 0.02 + 0.95 * u ** 1.5), 1, 200), -21) })

export function renderFx(name: Fx): Pcm {
  const d = EFFECTS[name], ch = d.make()
  return { sr: SR, ch: level(tidy(ch, 0.3, d.hard ? 12 : 120), d.at, d.win) }
}

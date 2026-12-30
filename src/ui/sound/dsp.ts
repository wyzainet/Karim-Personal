/**
 * Small synthesis toolkit. Everything here is plain arithmetic on Float32Arrays, so it runs in a
 * worker (never on the thread that draws the show) and gives the same result every time.
 */
export const SR = 48000
export interface Pcm {
  sr: number
  /** one array for mono, two for stereo */
  ch: Float32Array[]
  /** the end joins the start perfectly */
  loop?: boolean
}
export const TAU = Math.PI * 2
export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const db = (d: number) => 10 ** (d / 20)
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)

/** Repeatable random numbers from 0 to 1. */
export function rng(seed: number): () => number {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export const buf = (sec: number, sr = SR) => new Float32Array(Math.max(1, Math.round(sec * sr)))

/** Second-order filter (standard audio-cookbook shapes). `set` may be called while it runs. */
export class Biquad {
  private b0 = 1; private b1 = 0; private b2 = 0; private a1 = 0; private a2 = 0
  private z1 = 0; private z2 = 0
  constructor(type: 'lp' | 'hp' | 'bp' | 'pk' | 'hs', f: number, q = 0.707, gainDb = 0, private sr = SR) { this.type = type; this.set(f, q, gainDb) }
  private type: 'lp' | 'hp' | 'bp' | 'pk' | 'hs'
  set(f: number, q = 0.707, gainDb = 0) {
    const w = TAU * clamp(f, 5, this.sr * 0.49) / this.sr, c = Math.cos(w), al = Math.sin(w) / (2 * q)
    let b0: number, b1: number, b2: number, a0: number, a1: number, a2: number
    if (this.type === 'lp') { b1 = 1 - c; b0 = b2 = b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (this.type === 'hp') { b1 = -(1 + c); b0 = b2 = -b1 / 2; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (this.type === 'bp') { b0 = al; b1 = 0; b2 = -al; a0 = 1 + al; a1 = -2 * c; a2 = 1 - al }
    else if (this.type === 'pk') {
      const A = 10 ** (gainDb / 40)
      b0 = 1 + al * A; b1 = -2 * c; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * c; a2 = 1 - al / A
    } else {
      const A = 10 ** (gainDb / 40), s = 2 * Math.sqrt(A) * al
      b0 = A * (A + 1 + (A - 1) * c + s); b1 = -2 * A * (A - 1 + (A + 1) * c); b2 = A * (A + 1 + (A - 1) * c - s)
      a0 = A + 1 - (A - 1) * c + s; a1 = 2 * (A - 1 - (A + 1) * c); a2 = A + 1 - (A - 1) * c - s
    }
    this.b0 = b0 / a0; this.b1 = b1 / a0; this.b2 = b2 / a0; this.a1 = a1 / a0; this.a2 = a2 / a0
    return this
  }
  tick(x: number) {
    const y = this.b0 * x + this.z1
    this.z1 = this.b1 * x - this.a1 * y + this.z2
    this.z2 = this.b2 * x - this.a2 * y
    return y
  }
  run(x: Float32Array) { for (let i = 0; i < x.length; i++) x[i] = this.tick(x[i]!); return x }
}
export const lp = (x: Float32Array, f: number, q?: number, sr = SR) => new Biquad('lp', f, q, 0, sr).run(x)
export const hp = (x: Float32Array, f: number, q?: number, sr = SR) => new Biquad('hp', f, q, 0, sr).run(x)
export const bp = (x: Float32Array, f: number, q?: number, sr = SR) => new Biquad('bp', f, q, 0, sr).run(x)
export const pk = (x: Float32Array, f: number, q: number, g: number, sr = SR) => new Biquad('pk', f, q, g, sr).run(x)

/** Rise for `a` seconds, then fall by 60 dB in `d` seconds. */
export const pluckEnv = (t: number, a: number, d: number) => (t < 0 ? 0 : (a > 0 && t < a ? t / a : Math.exp(-6.9 * (t - a) / d)))

/** Band-limited sawtooth step: call with a phase in 0..1 and the phase increment. */
export function saw(p: number, dp: number) {
  let v = 2 * p - 1
  if (p < dp) { const t = p / dp; v -= t + t - t * t - 1 }
  else if (p > 1 - dp) { const t = (p - 1) / dp; v -= t * t + t + t + 1 }
  return v
}

/** Mix `src` into `dst`, starting at `at` seconds. */
export function mix(dst: Float32Array, src: Float32Array, at = 0, gain = 1, sr = SR) {
  const o = Math.round(at * sr), n = Math.min(src.length, dst.length - o)
  for (let i = Math.max(0, -o); i < n; i++) dst[o + i]! += src[i]! * gain
  return dst
}
/** Mix a mono sound into a stereo pair. pan: -1 left to 1 right, equal power. */
export function pan(dst: Float32Array[], src: Float32Array, at: number, gain: number, p: number) {
  const a = (clamp(p, -1, 1) + 1) * Math.PI / 4
  mix(dst[0]!, src, at, gain * Math.cos(a) * Math.SQRT2)
  mix(dst[1]!, src, at, gain * Math.sin(a) * Math.SQRT2)
}
/** Gentle saturation that keeps small signals untouched. */
export function warm(x: Float32Array, drive: number) {
  const k = 1 / Math.tanh(drive)
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i]! * drive) * k
  return x
}
export function peak(ch: Float32Array[]) {
  let p = 0
  for (const x of ch) for (let i = 0; i < x.length; i++) { const a = Math.abs(x[i]!); if (a > p) p = a }
  return p
}
export function gain(ch: Float32Array[], g: number) { for (const x of ch) for (let i = 0; i < x.length; i++) x[i]! *= g; return ch }

/**
 * Perceived level in dB: the loudest `win` seconds after the broadcast-standard ear weighting
 * (a high shelf at 1.7 kHz and a low cut at 38 Hz). Used to make every sound sit at a chosen level.
 */
export function loudness(ch: Float32Array[], win = 0.4, sr = SR) {
  const n = ch[0]!.length, w = Math.min(n, Math.round(win * sr)), pw = new Float32Array(n)
  for (const x of ch) {
    const a = new Biquad('hs', 1681, 0.707, 4, sr), b = new Biquad('hp', 38, 0.5, 0, sr)
    for (let i = 0; i < n; i++) { const y = b.tick(a.tick(x[i]!)); pw[i]! += y * y }
  }
  if (ch.length === 1) for (let i = 0; i < n; i++) pw[i]! *= 2
  let s = 0, best = 0
  for (let i = 0; i < n; i++) { s += pw[i]!; if (i >= w) s -= pw[i - w]!; if (s > best) best = s }
  return -0.691 + 10 * Math.log10(best / (win * sr) + 1e-12)
}
/** Set the perceived level, but never let a single sample go above `top`. */
export function level(ch: Float32Array[], target: number, win = 0.4, top = 0.89, sr = SR) {
  const g = db(target - loudness(ch, win, sr))
  return gain(ch, Math.min(g, top / (peak(ch) || 1)))
}
/** Remove any constant offset and round off both ends so nothing can click. */
export function tidy(ch: Float32Array[], inMs = 0.5, outMs = 20, sr = SR) {
  for (const x of ch) {
    const a = Math.max(1, Math.round(inMs * sr / 1000)), z = Math.min(x.length, Math.round(outMs * sr / 1000))
    new Biquad('hp', 18, 0.6, 0, sr).run(x)
    for (let i = 0; i < a; i++) x[i]! *= i / a
    for (let i = 0; i < z; i++) x[x.length - 1 - i]! *= (i / z) ** 2
  }
  return ch
}

/** Room sound: eight damped echoes into four diffusers per ear, slightly different left and right. */
export function reverb(ch: Float32Array[], o: { time: number; wet: number; damp?: number; pre?: number; low?: number }) {
  const n = ch[0]!.length, pre = Math.round((o.pre ?? 0.012) * SR), damp = o.damp ?? 0.35
  const src = new Float32Array(n), L = ch[0]!, R = ch[1] ?? ch[0]!
  for (let i = pre; i < n; i++) src[i] = (L[i - pre]! + R[i - pre]!) * 0.5
  hp(src, o.low ?? 180)
  const out = [0, 1].map((side) => {
    const wet = new Float32Array(n)
    for (const len of [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617]) {
      const N = Math.round((len + side * 23) * SR / 44100), d = new Float32Array(N), fb = 10 ** (-3 * N / SR / o.time)
      let p = 0, z = 0
      for (let i = 0; i < n; i++) {
        const y = d[p]!
        z = y * (1 - damp) + z * damp
        d[p] = src[i]! + z * fb
        wet[i]! += y * 0.125
        if (++p === N) p = 0
      }
    }
    for (const len of [556, 441, 341, 225]) {
      const N = Math.round((len + side * 23) * SR / 44100), d = new Float32Array(N)
      let p = 0
      for (let i = 0; i < n; i++) {
        const b = d[p]!, x = wet[i]!
        wet[i] = b - x * 0.5
        d[p] = x + b * 0.5
        if (++p === N) p = 0
      }
    }
    return wet
  })
  return [0, 1].map((s) => { const x = ch[s] ?? ch[0]!, w = out[s]!, y = new Float32Array(n); for (let i = 0; i < n; i++) y[i] = x[i]! + w[i]! * o.wet; return y })
}

/**
 * Plucked string (Karplus-Strong): one period of a wave circulates in a delay line and loses its highs a little
 * on each trip. An all-pass sets the fraction of a sample, so it is in tune. The first period is built harmonic by
 * harmonic (where the string is plucked decides which are strong), so every note of an instrument has the same colour.
 */
export function pluck(f: number, o: { sec: number; t60: number; soft: number; pick: number; slope: number; cut: number; seed: number }) {
  const n = Math.round(o.sec * SR), r = rng(o.seed), w = TAU * f / SR, b = o.soft
  const lag = Math.atan2(b * Math.sin(w), 1 - b + b * Math.cos(w)) / w
  let N = Math.floor(SR / f - lag - 0.35), frac = SR / f - lag - N
  if (frac < 0.35) { N--; frac++ }
  // all-pass coefficient that is exact at this pitch, not only at low frequencies
  const c = Math.sin((1 - frac) * w / 2) / Math.sin((1 + frac) * w / 2)
  const g = Math.min(0.99995, 10 ** (-3 / (f * o.t60)) / Math.sqrt((1 - b) ** 2 + b * b + 2 * b * (1 - b) * Math.cos(w)))
  const d = new Float32Array(N)
  for (let h = 1; h < N / 2 && h * f < 12000; h++) {
    const a = (0.12 + Math.abs(Math.sin(Math.PI * h * o.pick))) * h ** -o.slope / (1 + (h * f / o.cut) ** 2)
    if (a < 0.0015) continue
    const k = TAU * h / N, q = (r() * 2 - 1) * 1.1
    for (let i = 0; i < N; i++) d[i]! += a * Math.sin(k * i + q)
  }
  const y = new Float32Array(n)
  let p = 0, z = d[N - 1]!, ax = 0, ay = 0
  for (let i = 0; i < n; i++) {
    const s = d[p]!
    y[i] = s
    const lo = (1 - b) * s + b * z
    z = s
    const a = c * (lo - ay) + ax
    ax = lo; ay = a
    d[p] = a * g
    if (++p === N) p = 0
  }
  return y
}

/** In-place FFT, length a power of two. */
export function fft(re: Float32Array, im: Float32Array, inverse = false) {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { const a = re[i]!; re[i] = re[j]!; re[j] = a; const b = im[i]!; im[i] = im[j]!; im[j] = b }
  }
  const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2)
  for (let i = 0; i < n / 2; i++) { cos[i] = Math.cos(TAU * i / n); sin[i] = Math.sin(TAU * i / n) * (inverse ? 1 : -1) }
  for (let len = 2; len <= n; len <<= 1) {
    const h = len >> 1, st = n / len
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < h; k++) {
        const wr = cos[k * st]!, wi = sin[k * st]!, a = i + k, b = a + h
        const xr = re[b]! * wr - im[b]! * wi, xi = re[b]! * wi + im[b]! * wr
        re[b] = re[a]! - xr; im[b] = im[a]! - xi; re[a]! += xr; im[a]! += xi
      }
    }
  }
}
/**
 * A whole section playing one note: every harmonic is smeared over a small range of pitches with random
 * phases, which is what many players in unison look like. The result loops with no seam at all.
 */
export function ensemble(f: number, amp: (harmonic: number, freq: number) => number, o: { cents: number; seed: number; bits?: number; sr?: number; top?: number }): Pcm {
  const sr = o.sr ?? SR / 2, n = 2 ** (o.bits ?? 16), r = rng(o.seed), mag = new Float32Array(n / 2)
  for (let h = 1; h * f < Math.min(o.top ?? 9000, sr * 0.45); h++) {
    const a = amp(h, h * f)
    if (a < 1e-5) continue
    const bw = Math.max(1.2, (2 ** (o.cents / 1200) - 1) * f * h ** 0.9 / sr * n), mid = h * f / sr * n
    for (let i = Math.max(1, Math.floor(mid - bw * 3.5)); i <= mid + bw * 3.5 && i < n / 2; i++) mag[i]! += a * Math.exp(-(((i - mid) / bw) ** 2)) / Math.sqrt(bw)
  }
  const ch = [0, 1].map(() => {
    const re = new Float32Array(n), im = new Float32Array(n)
    for (let i = 1; i < n / 2; i++) {
      const p = r() * TAU, m = mag[i]!
      re[i] = m * Math.cos(p); im[i] = m * Math.sin(p); re[n - i] = re[i]!; im[n - i] = -im[i]!
    }
    fft(re, im, true)
    return re
  })
  return { sr, ch, loop: true }
}

/** One sung or shouted voice. All shapes are functions of time in seconds. */
export function voice(o: {
  sec: number
  pitch: (t: number) => number
  /** loudness 0..1 */
  amp: (t: number) => number
  /** first three resonances of the mouth in Hz */
  mouth: (t: number) => [number, number, number]
  breath?: number
  /** 0 smooth to 1 rough */
  rough?: number
  seed: number
}) {
  const n = Math.round(o.sec * SR), y = new Float32Array(n), r = rng(o.seed)
  const fs = [0, 1, 2].map(() => new Biquad('bp', 1000, 5)), tilt = new Biquad('lp', 2600, 0.6), air = new Biquad('hp', 2500, 0.7)
  let p = r(), jit = 0, f = 200, a = 0
  for (let i = 0; i < n; i++) {
    if (i % 32 === 0) {
      const t = i / SR
      jit += (r() * 2 - 1) * 0.006 * (1 + 3 * (o.rough ?? 0)) - jit * 0.12
      f = o.pitch(t) * (1 + jit)
      a = o.amp(t)
      const m = o.mouth(t)
      fs[0]!.set(m[0], 6); fs[1]!.set(m[1], 9); fs[2]!.set(m[2], 10)
    }
    const dp = f / SR
    p += dp
    if (p >= 1) p -= 1
    const no = r() * 2 - 1, src = tilt.tick(saw(p, dp)) + no * (o.breath ?? 0.05) * (0.3 + 0.7 * (1 - p))
    y[i] = (fs[0]!.tick(src) * 1.5 + fs[1]!.tick(src) * 1.1 + fs[2]!.tick(src) * 0.7 + src * 0.08 + air.tick(no) * (o.breath ?? 0.05) * 0.25) * a
  }
  return y
}
/** Follow points [time, value] with smooth curves between them. */
export function curve(pts: [number, number][]) {
  return (t: number) => {
    if (t <= pts[0]![0]) return pts[0]![1]
    for (let i = 1; i < pts.length; i++) {
      const [t1, v1] = pts[i]!
      if (t < t1) { const [t0, v0] = pts[i - 1]!, u = (t - t0) / (t1 - t0); return v0 + (v1 - v0) * u * u * (3 - 2 * u) }
    }
    return pts[pts.length - 1]![1]
  }
}

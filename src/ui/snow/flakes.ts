/** Moving snow, drawn on canvases that stop when there is nothing to draw. */
import { chunk, flake, seeded } from './draw'

export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * Falling snow with slow gusts. Every flake's place follows from the clock alone, so when a new screen puts up its own snowfall
 * the flakes carry on where they were. Returns the function that stops it.
 */
export function snowfall(c: HTMLCanvasElement, n: number, far: boolean): () => void {
  const g = c.getContext('2d')!, k = c.width / 1920, R = seeded(5)
  const F = Array.from({ length: n }, () => { const z = R() ** 1.7, near = z > 0.86 && !far, r = near ? 9 + R() * 9 : 1.8 + z * 5; return { x: R() * 2020, y: R() * 1140, z, r, v: 34 + z * 130, p: R() * 6.3, s: 0.5 + R(), a: near ? 0.34 : 0.45 + z * 0.5, im: flake(Math.round(r) + 1, r > 8) } })
  let raf = 0
  const draw = (now: number) => {
    const T = now / 1000, wind = 14 * T - 81 * Math.cos(T * 0.27) - 17 * Math.cos(T * 0.71)
    g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 1920, 1080)
    for (const f of F) {
      const y = ((f.y + f.v * T) % 1140) - 30, x = ((((f.x + wind * (0.3 + f.z) - (16 / f.s) * Math.cos(T * f.s + f.p)) % 2020) + 2020) % 2020) - 50
      g.globalAlpha = f.a; g.drawImage(f.im, x - f.r, y - f.r, f.r * 2, f.r * 2)
    }
  }
  const step = (t: number) => { draw(t); raf = requestAnimationFrame(step) }
  if (calm()) draw(50_000)
  else raf = requestAnimationFrame(step)
  return () => cancelAnimationFrame(raf)
}

interface Bit { x: number; y: number; vx: number; vy: number; g: number; d: number; r: number; a: number; l: number; t: number; soft: boolean; lump: boolean; ck: number; sp: number; floor: number }
export interface PuffOpts { /** how wide the thing was that landed */ w?: number; /** how high the thing was that broke */ h?: number; /** number of flakes */ n?: number; /** pieces of packed snow that fly off */ lumps?: number; fog?: number }
/** Powder on one canvas: burst(x, y, power). Draws only while something is in the air. */
export function powder(c: HTMLCanvasElement, W: number, H: number) {
  const g = c.getContext('2d')!, k = c.width / W, L: Bit[] = []
  let raf = 0, last = 0
  const step = (now: number) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); last = now
    g.setTransform(k, 0, 0, k, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H)
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i]!; p.t += dt
      if (p.t > p.l) { L.splice(i, 1); continue }
      const u = p.t / p.l, dr = Math.exp(-p.d * dt)
      p.vx *= dr; p.vy = p.vy * dr + p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt
      if (p.floor && p.y > p.floor) { p.y = p.floor; p.vy *= -0.2; p.vx *= 0.5 }
      const r = p.r * (p.soft ? 0.5 + u * 1.6 : 1)
      if (p.lump) { g.globalAlpha = Math.min(1, (1 - u) * 4); g.save(); g.translate(p.x, p.y); g.rotate(p.sp * p.t + p.sp); g.drawImage(chunk(p.ck), -r, -r, r * 2, r * 2); g.restore(); continue }
      g.globalAlpha = p.a * (1 - u) * Math.min(1, u * 14); g.drawImage(p.soft ? flake(40, true) : flake(5, false), p.x - r, p.y - r, r * 2, r * 2)
    }
    raf = L.length ? requestAnimationFrame(step) : 0
  }
  return {
    burst(x: number, y: number, pw = 1, o: PuffOpts = {}) {
      if (calm()) return
      const n = Math.round((o.n ?? 46) * Math.min(1.7, pw)), w = o.w ?? 200, h = o.h ?? 26, rnd = Math.random
      for (let i = 0; i < n + (o.lumps ?? 0); i++) {
        const lump = i >= n, s = rnd() * 2 - 1, soft = !lump && i < n * 0.4, a = -Math.PI / 2 + s * 1.35, v = (soft ? 190 : lump ? 520 : 440) * pw * (0.35 + rnd())
        L.push({ x: x + s * w * 0.5, y: y - rnd() * h, vx: Math.cos(a) * v * (soft ? 1.3 : 1), vy: Math.sin(a) * v * (soft ? 0.5 : 1), g: soft ? -14 : lump ? 1500 : 900, d: soft ? 2.6 : lump ? 0.3 : 1.1, r: soft ? (24 + rnd() ** 2 * 90) * Math.min(1.3, pw) : lump ? 9 + rnd() ** 2 * 40 : 2.5 + rnd() * 6, a: soft ? (0.16 + rnd() * 0.3) * (o.fog ?? 1) : 0.95, l: soft ? 0.7 + rnd() : lump ? 1.1 + rnd() * 0.5 : 0.6 + rnd() * 0.7, t: 0, soft, lump, ck: i % 5, sp: rnd() * 12 - 6, floor: soft ? 0 : y + 30 + rnd() * 40 })
      }
      if (!raf) { last = performance.now(); raf = requestAnimationFrame(step) }
    },
    stop() { cancelAnimationFrame(raf); raf = 0; L.length = 0 },
  }
}

import type { Frame, Renderer, RGB } from './fireworks'
import { HZ, LINES, WIND, seeded } from './stage'

/** The plain version, for a computer whose graphics card can't run the real one: same shells and timing, fewer sparks, no smoke. */
export class FlatRenderer implements Renderer {
  lost = false
  private g: CanvasRenderingContext2D | null
  private dirs: number[][]
  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d'); const r = seeded(4)
    this.dirs = Array.from({ length: 90 }, () => { const y = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, .85 + r() * .3, r()] })
  }
  resize(w: number, h: number) { this.canvas.width = w; this.canvas.height = h }
  clear() { this.g?.clearRect(0, 0, this.canvas.width, this.canvas.height) }
  dispose() {}
  draw(f: Frame) {
    const g = this.g; if (!g) return
    const cx = this.canvas.width / 2, css = (c: RGB, k: number) => `rgb(${c.map((v) => Math.round(255 * Math.min(1, v ** (1 / 2.2) * k))).join(' ')})`
    this.clear(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round'
    for (const l of f.lights) {
      const r = g.createRadialGradient(cx + l.x, HZ - l.y, 0, cx + l.x, HZ - l.y, 240); r.addColorStop(0, css([l.r, l.g, l.b], .4)); r.addColorStop(1, 'rgb(0 0 0 / 0)')
      g.globalAlpha = .22 * f.scene; g.fillStyle = r; g.fillRect(0, 0, this.canvas.width, LINES)
    }
    for (const s of f.rises) { const u = (f.t - s.t0) / s.dur; if (u > 1) continue; const h = 1 - (1 - u) ** 2.1, y = s.y1 * h, x = s.x0 + (s.x1 - s.x0) * h; g.globalAlpha = .8; g.strokeStyle = '#ffcf8a'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(cx + x, HZ - y); g.lineTo(cx + x, HZ - y + 26 * (1 - u) + 3); g.stroke() }
    for (const b of f.bursts) {
      const age = f.t - b.t0; if (age < 0) continue
      const at = (d: number[], t: number) => { const e = (1 - Math.exp(-b.drag * t)) / b.drag, v = b.radius * b.drag * d[2]!; return [cx + b.x + d[0]! * v * e + WIND * (t - e), HZ - b.y - d[1]! * v * e + (b.gravity / b.drag) * (t - e)] as const }
      const a = age / b.life, back = Math.min(age, b.trail); g.globalAlpha = Math.max(0, Math.min(1, (1.05 - a) * 1.8)); g.lineWidth = b.width * 1.3; g.strokeStyle = css(a < .06 ? [1, 1, .9] : a > .55 ? b.c2 : b.c1, a < .06 ? 1 : 1.05); g.beginPath()
      const n = Math.round(this.dirs.length * f.quality); for (let i = 0; i < n; i++) { const d = this.dirs[i]!, p = at(d, age), q = at(d, age - back); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]) }
      g.stroke(); g.globalAlpha *= .22; g.save(); g.beginPath(); g.rect(0, HZ, this.canvas.width, LINES); g.clip(); g.translate(0, HZ * 1.55); g.scale(1, -.55); g.beginPath()
      for (let i = 0; i < n; i += 2) { const d = this.dirs[i]!, p = at(d, age), q = at(d, Math.max(0, age - back - .1)); g.moveTo(q[0], q[1]); g.lineTo(p[0], p[1]) }
      g.stroke(); g.restore()
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  }
}

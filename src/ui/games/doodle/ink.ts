/** Putting ink on a canvas: the same lines on the phone while you draw, in small pictures, and on the TV stroke by stroke. */
import { BRUSH, COLORS, decode, H, W, type Stroke } from '@/engine/games/doodle/strokes'
import { sturdy } from '../../live/sturdy'

/**
 * Where the curve at point i begins and ends. Gentle turns become one smooth line; a sharp corner stays a corner,
 * because a stored drawing keeps few points and the corner of a house must not turn into a balloon.
 */
function bend(p: number[], i: number): [number, number, number, number] {
  const x = p[i * 3]!, y = p[i * 3 + 1]!, ax = p[i * 3 - 3]! - x, ay = p[i * 3 - 2]! - y, bx = p[i * 3 + 3]! - x, by = p[i * 3 + 4]! - y, a = Math.hypot(ax, ay) || 1, b = Math.hypot(bx, by) || 1
  const cos = -(ax * bx + ay * by) / (a * b), soft = Math.max(0, Math.min(1, (cos - 0.35) / 0.4)), r = 7 + soft * 1000, f = Math.min(0.5, r / a), g = Math.min(0.5, r / b)
  return [x + ax * f, y + ay * f, x + bx * g, y + by * g]
}

/** The person asked their device for less movement. */
export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export const paint = (s: Stroke) => { const c = COLORS[s.c] ?? COLORS[0], w = BRUSH[s.b] ?? BRUSH[0]; return { c, w } }
function pen(g: CanvasRenderingContext2D, s: Stroke) { const { c, w } = paint(s); g.strokeStyle = g.fillStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round' }
const dot = (g: CanvasRenderingContext2D, s: Stroke) => { g.beginPath(); g.arc(s.p[0]!, s.p[1]!, paint(s).w / 2, 0, 7); g.fill() }

/** Draws the part of a stroke between two points: everything, or only what is new since the last call. `open`: the pen is still down, so the last bit waits for the next point. */
export function ink(g: CanvasRenderingContext2D, s: Stroke, from = 0, open = false) {
  const { p } = s, n = p.length / 3
  pen(g, s)
  if (n === 1) { if (!from) dot(g, s); return }
  g.beginPath()
  const first = Math.max(0, from - 2)
  if (first === 0) g.moveTo(p[0]!, p[1]!); else { const q = bend(p, first); g.moveTo(q[2], q[3]) }
  for (let i = first + 1; i < n - 1; i++) { const q = bend(p, i); g.lineTo(q[0], q[1]); g.quadraticCurveTo(p[i * 3]!, p[i * 3 + 1]!, q[2], q[3]) }
  if (!open) g.lineTo(p[n * 3 - 3]!, p[n * 3 - 2]!)
  g.stroke()
}

/** Sets a canvas up so that 1000 x 1250 paper units fill it. */
export function page(c: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const pw = Math.max(1, Math.round(w)), ph = Math.max(1, Math.round(h)), g = c.getContext('2d')!
  if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph }
  g.setTransform(pw / W, 0, 0, ph / H, 0, 0); g.clearRect(0, 0, W, H)
  return g
}
export const all = (g: CanvasRenderingContext2D, strokes: Stroke[]) => { for (const s of strokes) ink(g, s) }

// ---------- stroke by stroke ----------
/** A stroke as many short steps, with how far along each one is. */
interface Trail { s: Stroke; xy: number[]; at: number[]; len: number; /** its share of the time, from and to, 0 to 1 */ t0: number; t1: number }
function trail(s: Stroke): Trail {
  const { p } = s, n = p.length / 3, xy = [p[0]!, p[1]!], at = [0]
  let len = 0
  const to = (x: number, y: number) => {
    const X = xy[xy.length - 2]!, Y = xy[xy.length - 1]!, d = Math.hypot(x - X, y - Y), k = Math.max(1, Math.ceil(d / 14))
    if (d < 0.01) return
    for (let i = 1; i <= k; i++) { xy.push(X + ((x - X) * i) / k, Y + ((y - Y) * i) / k); at.push(len + (d * i) / k) }
    len += d
  }
  for (let i = 1; i < n - 1; i++) {
    const [ax, ay, bx, by] = bend(p, i), x = p[i * 3]!, y = p[i * 3 + 1]!, k = Math.max(2, Math.min(12, Math.ceil(Math.hypot(bx - ax, by - ay) / 10)))
    to(ax, ay)
    for (let j = 1; j <= k; j++) { const u = j / k, v = 1 - u; to(v * v * ax + 2 * u * v * x + u * u * bx, v * v * ay + 2 * u * v * y + u * u * by) }
  }
  if (n > 1) to(p[n * 3 - 3]!, p[n * 3 - 2]!)
  return { s, xy, at, len, t0: 0, t1: 1 }
}
export interface Reel { trails: Trail[] }
/** Shares out the time: long strokes take longer, but filling in a whole face doesn't eat it all, and there is a small hop between strokes. */
export function reel(strokes: Stroke[]): Reel {
  const trails = strokes.map(trail), cost = trails.map(t => (70 + t.len) ** 0.7), hop = 6, total = cost.reduce((a, c) => a + c + hop, 0) || 1
  let t = 0
  trails.forEach((x, i) => { x.t0 = t / total; t += cost[i]!; x.t1 = t / total; t += hop })
  return { trails }
}
/** How far the last frame got. */
export interface Head { i: number; d: number }
/** Adds the ink between the last frame and `t` (0 to 1). Returns where the pen is now. */
export function roll(g: CanvasRenderingContext2D, r: Reel, head: Head, t: number): { x: number; y: number; down: boolean } | null {
  let out: { x: number; y: number; down: boolean } | null = null
  while (head.i < r.trails.length) {
    const T = r.trails[head.i]!
    if (t < T.t0) {
      // hopping to the next stroke
      const P = r.trails[head.i - 1], u = P ? Math.max(0, Math.min(1, (t - P.t1) / Math.max(1e-6, T.t0 - P.t1))) : 1, X = P ? P.xy[P.xy.length - 2]! : T.xy[0]!, Y = P ? P.xy[P.xy.length - 1]! : T.xy[1]!
      return { x: X + (T.xy[0]! - X) * u, y: Y + (T.xy[1]! - Y) * u, down: false }
    }
    const u = Math.min(1, (t - T.t0) / Math.max(1e-6, T.t1 - T.t0)), d = u * T.len
    pen(g, T.s)
    if (T.len === 0) { if (head.d === 0) dot(g, T.s) } else if (d > head.d || head.d === 0) {
      let k = lower(T.at, head.d)
      g.beginPath(); const a = point(T, head.d); g.moveTo(a[0], a[1])
      for (; k < T.at.length && T.at[k]! < d; k++) g.lineTo(T.xy[k * 2]!, T.xy[k * 2 + 1]!)
      const b = point(T, d); g.lineTo(b[0], b[1]); g.stroke()
    }
    const at = point(T, d); out = { x: at[0], y: at[1], down: true }
    if (u < 1) { head.d = Math.max(d, 0.001); return out }
    head.i++; head.d = 0
  }
  return out
}
const lower = (a: number[], d: number) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m]! > d) hi = m; else lo = m + 1 } return lo }
function point(T: Trail, d: number): [number, number] {
  const k = Math.min(T.at.length - 1, lower(T.at, d)), j = Math.max(0, k - 1), a = T.at[j]!, b = T.at[k]!, u = b > a ? Math.max(0, Math.min(1, (d - a) / (b - a))) : 0
  return [T.xy[j * 2]! + (T.xy[k * 2]! - T.xy[j * 2]!) * u, T.xy[j * 2 + 1]! + (T.xy[k * 2 + 1]! - T.xy[j * 2 + 1]!) * u]
}

// ---------- fetching ----------
const known = new Map<string, Promise<Stroke[]>>(), here = new Map<string, Stroke[]>()
/** The drawing if it has been fetched before: then it can be painted at once, without a blink. */
export const peek = (id: string | undefined) => (id ? here.get(id) : undefined)
const wait = (ms: number) => new Promise(r => setTimeout(r, ms))
/** A finished drawing from the shelf, asked for once and kept. Tries again when the connection blinks; an empty sheet if it isn't there. */
export function fetchDrawing(id: string): Promise<Stroke[]> {
  let p = known.get(id)
  if (!p) {
    p = (async () => {
      for (let i = 0; i < 7; i++) {
        try {
          const r = await sturdy(`/api/media/${id}?done=1`, { signal: AbortSignal.timeout(6000) })
          if (r.ok) { const d = decode(await r.text()); here.set(id, d); if (here.size > 200) here.delete(here.keys().next().value!); return d }
          if (r.status === 404 && i > 2) break
        } catch { /* again */ }
        await wait([250, 500, 1000, 2000, 3000, 4000][i] ?? 0)
      }
      known.delete(id)
      return []
    })()
    known.set(id, p)
    if (known.size > 200) known.delete(known.keys().next().value!)
  }
  return p
}

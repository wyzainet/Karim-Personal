/**
 * How a drawing is stored: small, readable, the same on every screen.
 * The paper is 1000 wide and 1250 high. One stroke = colour, brush, when it began, and points as x, y, ms since the point before.
 */
export interface Stroke { c: number; b: number; t: number; p: number[] }
export interface Sheet { v: 1; w: number; h: number; s: Stroke[] }

export const W = 1000
export const H = 1250
/** ink, brown, skin, red, pink, yellow, green, blue */
export const COLORS = ['#1d1d1f', '#7d4a28', '#eba873', '#d2382b', '#f07fae', '#f4b41c', '#2a8f58', '#2467c9'] as const
export const COLOR_NAMES = ['Black', 'Brown', 'Skin', 'Red', 'Pink', 'Yellow', 'Green', 'Blue'] as const
/** line width of the two brushes, on the 1000-wide paper */
export const BRUSH = [15, 42] as const

/** The biggest a saved drawing may get, in bytes. */
export const MAX_BYTES = 58_000

/** Leaves out points that lie on the line between their neighbours (Douglas-Peucker), and keeps the time they took. */
export function thin(p: number[], eps: number): number[] {
  const n = p.length / 3
  if (n <= 2 || eps <= 0) return p
  const keep = new Uint8Array(n)
  keep[0] = keep[n - 1] = 1
  const todo: [number, number][] = [[0, n - 1]]
  while (todo.length) {
    const [a, b] = todo.pop()!
    const ax = p[a * 3]!, ay = p[a * 3 + 1]!, dx = p[b * 3]! - ax, dy = p[b * 3 + 1]! - ay, len = Math.hypot(dx, dy)
    let far = 0, at = -1
    for (let i = a + 1; i < b; i++) {
      const x = p[i * 3]! - ax, y = p[i * 3 + 1]! - ay
      // a loop starts and ends in the same place: then the distance to that place counts
      const d = len < 1 ? Math.hypot(x, y) : Math.abs(x * dy - y * dx) / len
      if (d > far) { far = d; at = i }
    }
    if (far > eps) { keep[at] = 1; todo.push([a, at], [at, b]) }
  }
  const out: number[] = []
  let ms = 0
  for (let i = 0; i < n; i++) {
    ms += p[i * 3 + 2]!
    if (keep[i]) { out.push(p[i * 3]!, p[i * 3 + 1]!, ms); ms = 0 }
  }
  return out
}

const round = (s: Stroke, eps: number): Stroke => ({ c: s.c, b: s.b, t: Math.round(s.t), p: thin(s.p, eps).map(Math.round) })

/** The drawing as text, always under MAX_BYTES: the fuller the paper, the more it is smoothed. */
export function encode(strokes: Stroke[]): string {
  let out = ''
  for (const eps of [1.4, 2.5, 5, 9, 16, 30]) {
    out = JSON.stringify({ v: 1, w: W, h: H, s: strokes.map(s => round(s, eps)) })
    if (out.length < MAX_BYTES) return out
  }
  // wild scribbling: leave out points, then the oldest strokes
  let last = strokes.map(s => round(s, 30))
  while (out.length >= MAX_BYTES) {
    const long = last.some(s => s.p.length > 9)
    last = long ? last.map(s => ({ ...s, p: s.p.filter((_, i) => { const k = Math.floor(i / 3); return k % 2 === 0 || k === s.p.length / 3 - 1 }) })) : last.slice(Math.ceil(last.length / 5))
    out = JSON.stringify({ v: 1, w: W, h: H, s: last })
  }
  return out
}

const num = (x: unknown) => typeof x === 'number' && Number.isFinite(x)
/** Reads a saved drawing. Anything odd is left out, so a strange file can't break a screen. */
export function decode(body: unknown): Stroke[] {
  const o = (typeof body === 'string' ? safe(body) : body) as Partial<Sheet> | null
  if (!o || !Array.isArray(o.s)) return []
  return o.s.filter(s => s && Array.isArray(s.p) && s.p.length >= 3 && s.p.every(num)).map(s => ({
    c: num(s.c) && COLORS[s.c] ? s.c : 0, b: num(s.b) && BRUSH[s.b] ? s.b : 0, t: num(s.t) ? s.t : 0, p: s.p.slice(0, s.p.length - (s.p.length % 3)),
  }))
}
function safe(t: string): unknown { try { return JSON.parse(t) } catch { return null } }

/** ms the pen touched the paper */
export const penMs = (strokes: Stroke[]) => Math.round(strokes.reduce((a, s) => { let t = 0; for (let i = 2; i < s.p.length; i += 3) t += s.p[i]!; return a + t }, 0))

/** A drawing worth showing: a couple of real strokes, or one long one. */
export const usable = (d: { n: number; ms: number }) => d.n >= 3 || d.ms >= 2000

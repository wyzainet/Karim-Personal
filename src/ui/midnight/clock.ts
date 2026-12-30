/** Everything on this screen is worked out from one number: the milliseconds left until midnight (below zero once it has passed). */

/** What the timer shows: 1:42:07, 12:07, 0:42, then 10 … 1. Empty once it is midnight. */
export function timer(left: number): string {
  const s = Math.ceil(left / 1000)
  if (s <= 0) return ''
  if (s <= 10) return String(s)
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = (n: number) => String(n).padStart(2, '0')
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`
}

/** The quiet line under the timer. */
export function line(left: number, year: number): string {
  const s = Math.ceil(left / 1000)
  return s > 60 ? `until ${year}` : s > 20 ? 'Everyone up' : 'Find someone to hug'
}

/** The year that begins: a rehearsal a few days earlier shows the same one. */
export const newYear = (midnightAt: number) => new Date(midnightAt + 20 * 864e5).getUTCFullYear()

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const ease = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const along = (points: [number, number][], v: number) => {
  if (v <= points[0]![0]) return points[0]![1]
  for (let i = 1; i < points.length; i++) { const [a, x] = points[i - 1]!, [b, y] = points[i]!; if (v <= b) return x + (y - x) * (v - a) / (b - a) }
  return points[points.length - 1]![1]
}

/** How the picture stands at `t` seconds after midnight (before it: negative). */
export interface Mood {
  /** share of the windows with a light on */ awake: number
  /** string lights, 0 to 1: they come on one after the other */ strings: number
  /** the camera moving in, 0 to 1 */ push: number
  /** snow swirling a little */ swirl: number
  /** the ring of light of the last ten seconds: seconds since it left the number, or -1 */ ring: number; strength: number
  /** the held breath of light at zero */ breath: number
  /** warm light the numbers throw into the air */ warm: number
  /** where that light sits, 0 top to 1 bottom, and how wide it is */ at: number; wide: number
}
export function mood(t: number, calm = false): Mood {
  const left = -t, tail = t > 0 ? t : 0
  const second = Math.ceil(left), beat = left > 0 && left <= 10 ? second - left : t >= 0 && t < 2.6 ? t : -1
  return {
    awake: left > 0 ? along([[0, 1], [10, .97], [60, .86], [600, .5], [3600, .2], [7200, .12]], left) : 1,
    strings: ease(600, 588, left),
    push: calm ? 0 : t > 0 ? 1 - .55 * ease(64, 90, t) : ease(60, 0, left) ** 1.2,
    swirl: calm ? 0 : ease(62, 40, left) * (.45 + .55 * ease(12, 0, left)) * (1 - ease(4, 14, tail)),
    ring: calm ? -1 : beat, strength: beat < 0 || calm ? 0 : t >= 0 ? 1.5 : .62 + .05 * (10 - second) + (second <= 3 ? .18 : 0),
    breath: t < -.35 ? 0 : t < 0 ? .25 * ease(-.35, 0, t) : (.25 + .75 * ease(0, .55, t)) * (1 - ease(.8, 2.5, t)),
    warm: .5 + .5 * ease(12, 9, left) - .15 * ease(0, 1, t) - .45 * ease(62, 72, t),
    at: .5 - .115 * ease(62, 72, t), wide: .33 - .17 * ease(10.6, 9.6, left) + .08 * ease(0, 1.2, t) - .08 * ease(62, 72, t),
  }
}

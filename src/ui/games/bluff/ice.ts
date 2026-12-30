import { split } from '../../snow'

/** Where every slab of ice lies on the stage: close together while people choose, further apart once they climb onto them. */
export interface Spot { x: number; y: number; w: number; h: number }
export const CELL = 900
const COLS = [50, 970], TOP = 386

/** While people choose, everything has to stay above the crowd at the bottom. */
export function pickSpots(n: number): Spot[] {
  const row = n <= 4 ? 172 : n === 5 ? 156 : n === 6 ? 132 : 116
  return Array.from({ length: n }, (_, i) => ({ x: COLS[i % 2]!, y: TOP + Math.floor(i / 2) * row, w: CELL, h: row - 8 }))
}
/** The free place for "Find the truth" and the board that counts the answers. */
export const signSpot = (n: number) => (n % 2 ? { x: 970, y: pickSpots(n).at(-1)!.y } : { x: 516, y: pickSpots(n).at(-1)!.y + pickSpots(n).at(-1)!.h + 6 })

/** On the reveal each slab gets a cell of water with room for the people standing on it. */
export interface Cell extends Spot { /** the slab's height; it lies at the bottom of its cell */ slab: number; /** size of a face standing on it */ face: number }
export function cells(n: number): Cell[] {
  const rows = Math.ceil(n / 2), h = Math.floor(690 / rows)
  const slab = rows === 2 ? 164 : rows === 3 ? 124 : 104, face = rows === 2 ? 150 : rows === 3 ? 108 : 78
  return Array.from({ length: n }, (_, i) => ({ x: COLS[i % 2]!, y: TOP + Math.floor(i / 2) * h, w: CELL, h, slab, face }))
}

export interface Caps { px: number; lines: string[]; font: 'num' | 'body' }
const FACE = { num: "400 100px 'Rammetto One', Georgia, serif", body: "700 100px 'Averia Serif Libre', Georgia, serif" }
const known = new Map<string, Caps[]>()
/**
 * The largest capitals that fit, on one line or two, all in the same letters: the fat ones, or the narrower ones when somebody wrote a long lie.
 * Measured once, so a slab and its broken pieces look exactly the same.
 */
export function capitals(texts: string[], w: number, h: number, max: number): Caps[] {
  const key = [...texts, w, h, max].join('|'), old = known.get(key)
  if (old) return old
  const g = document.createElement('canvas').getContext('2d')!
  const fit = (font: Caps['font']) => {
    g.font = FACE[font]
    return texts.map(t => [[t], split(t, 2)].map((lines): Caps => ({ font, lines, px: Math.floor(Math.min(max, (w / Math.max(...lines.map(l => g.measureText(l).width))) * 100, h / (lines.length * 1.04))) })).sort((a, b) => b.px - a.px)[0]!)
  }
  const fat = fit('num'), out = Math.min(...fat.map(c => c.px)) >= 40 ? fat : fit('body')
  known.set(key, out)
  return out
}

/** How a slab breaks: the cuts from left to right, in % of its width, upper and lower end of each. */
const CUTS = [[0, 0], [15, 19], [33, 28], [47, 52], [64, 59], [80, 85], [100, 100]] as const
export const PIECES = CUTS.slice(1).map((b, i) => {
  const a = CUTS[i]!, m = (c: readonly [number, number], k: number) => (c[0] === c[1] ? c[0] : (c[0] + c[1]) / 2 + k)
  return { clip: `polygon(${a[0]}% 0%, ${b[0]}% 0%, ${m(b, 2.2)}% 48%, ${b[1]}% 100%, ${a[1]}% 100%, ${m(a, 2.2)}% 48%)`, tilt: [-13, 9, -7, 11, -9, 14][i]!, wait: [60, 0, 90, 30, 110, 50][i]!, x: `${(a[0] + b[0]) / 2}%` }
})
/** The same cuts as lines, drawn in three goes before anything breaks. viewBox 0 0 100 100. */
export const LINES = [[3], [1, 5], [2, 4]].map(set => set.map(i => { const [a, b] = CUTS[i]!; return `M${a} 0L${(a + b) / 2 + 2.2} 48L${b} 100` }).join(''))
export const CROSS = ['M47 48L36 56L28 52', 'M52 48L61 41L70 50', 'M83 46L92 54L98 49M17 48L9 56L2 50']

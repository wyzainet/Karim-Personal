/** Colours and small sums about them. Nothing here touches the page, so phones may import it. */
export const NIGHT = '#13204a', CREAM = '#fbe8c6', RED = '#b8322a', CEDAR = '#23573f', BLUE = '#23508c', AMBER = '#ffc24d', INK = '#17223f'

const rgb = (h: string) => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) as [number, number, number]
export const mix = (a: string, b: string, t: number) => { const B = rgb(b); return '#' + rgb(a).map((v, i) => Math.round(v + (B[i]! - v) * t).toString(16).padStart(2, '0')).join('') }
export const lum = (h: string) => { const [r, g, b] = rgb(h); return (0.3 * r + 0.59 * g + 0.11 * b) / 255 }
/** The ink that can be read on this wool. */
export const on = (h: string) => (lum(h) > 0.55 ? INK : '#fff3da')

/** Yarn rings and bobble hats exist as ready-made pictures in these colours (public/snow/wool). */
export const RINGS = { red: '#ff5d4d', blue: '#7d92ff', yellow: '#ffe23b', white: '#e3f1fa', green: '#2ee6a8', pink: '#f08cc0', cream: '#fbe8c6', amber: '#ffc24d', slate: '#5b6c9c' }
export const HATS = { red: '#c23a2e', blue: '#2b5a9c', cedar: '#2a6b4c', amber: '#ffc24d', cream: '#fbe8c6', teal: '#2a8490', plum: '#8259a6', rose: '#e07ea8', silver: '#cfd8e6', copper: '#c98a52' }
export type HatColour = keyof typeof HATS

const seen = new Map<string, string>()
/** The ready-made picture closest to any colour: a name from the list, or a hex colour. */
export function nearest(set: Record<string, string>, c: string): string {
  if (c in set) return c
  const key = Object.keys(set).length + c
  let best = seen.get(key)
  if (!best) {
    const hex = /^#[0-9a-f]{6}$/i.test(c) ? c : /^#[0-9a-f]{3}$/i.test(c) ? '#' + [...c.slice(1)].map(x => x + x).join('') : CREAM
    const v = rgb(hex)
    best = Object.entries(set).map(([n, h]) => [n, rgb(h).reduce((s, x, i) => s + (x - v[i]!) ** 2, 0)] as const).sort((a, b) => a[1] - b[1])[0]![0]
    seen.set(key, best)
  }
  return best
}
/** A hat for the n-th person in a row, so neighbours never match. */
export const hatFor = (n: number): HatColour => (['red', 'blue', 'amber', 'cedar', 'cream', 'teal', 'plum', 'rose'] as const)[((n % 8) + 8) % 8]!

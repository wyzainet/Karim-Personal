import type { PhoneView } from '@/engine/show'
import type { Phase, Team } from '@/engine/types'
import type { Look, Tint } from '../critter/looks'
import { nearest } from '../snow/wool'

/** The six yarns the phone pictures in public/snow/m were made in, one per team. */
export type Yarn = 'red' | 'blue' | 'yellow' | 'white' | 'green' | 'pink'
const YARNS = ['red', 'blue', 'yellow', 'white', 'green', 'pink']
export const yarnOf = (t: Pick<Team, 'colorName'> | undefined): Yarn => { const c = t?.colorName.toLowerCase() ?? ''; return (YARNS.includes(c) ? c : 'red') as Yarn }
export const pic = (name: string) => `/snow/m/${name}.webp`

const BY_TINT: Record<Tint, Yarn> = { tomato: 'red', butter: 'yellow', sky: 'blue', mint: 'green', pink: 'pink', plum: 'pink', orange: 'yellow', snow: 'white' }
/** Everyone has their own bobble hat for the night. */
export const hatOf = (l: Look): Yarn => BY_TINT[l.tint]
/** The one tint per yarn that the hat picker offers. */
export const HAT_TINTS: { yarn: Yarn; tint: Tint; hex: string }[] = [
  { yarn: 'red', tint: 'tomato', hex: '#b8322a' }, { yarn: 'blue', tint: 'sky', hex: '#2a5fa8' }, { yarn: 'yellow', tint: 'butter', hex: '#f0ae35' },
  { yarn: 'white', tint: 'snow', hex: '#eef0f4' }, { yarn: 'green', tint: 'mint', hex: '#2a7350' }, { yarn: 'pink', tint: 'pink', hex: '#e87fa6' },
]
const NAMED: Record<string, Yarn> = { red: 'red', blue: 'blue', cedar: 'green', amber: 'yellow', cream: 'white', teal: 'blue', plum: 'pink', rose: 'pink', silver: 'white', copper: 'yellow', yellow: 'yellow', white: 'white', green: 'green', pink: 'pink' }
/** Any hat colour a game asks for, as one of the six yarns. */
export const hatYarn = (c: string): Yarn => NAMED[c] ?? (nearest(Object.fromEntries(HAT_TINTS.map(h => [h.yarn, h.hex])), c) as Yarn)

/** What this screen paid me, as one number. */
export const paid = (v: PhoneView) => (v.earned ?? []).reduce((a, e) => a + e.points, 0)
/** The moment (ms from the screen's start) when the TV has said it and phones may show it. */
export const shownAt = (p: Phase) => (p.kind === 'board' && !p.punch ? 3600 : p.punch + 300)
export const ordinal = (n: number) => `${n}${n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`
export const num = (n: number) => n.toLocaleString('en')

const got = new Set<string>()
/** Fetches pictures a little early, so the hat is there when it has to drop. */
export function preload(...names: string[]) {
  for (const n of names) if (!got.has(n)) { got.add(n); const i = new Image(); i.decoding = 'async'; i.src = pic(n) }
}
/** The same person on the same screen always gets the same line. */
export function choose<T>(list: readonly T[], seed: string): T {
  let h = 2166136261
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619)
  return list[(h >>> 0) % list.length]!
}

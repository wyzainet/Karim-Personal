import { describe, expect, it } from 'vitest'
import { GAMES } from '@/engine/registry'
import type { PhoneView, TvView } from '@/engine/show'
import type { GameId } from '@/engine/types'
import { Night } from './night'

/** Whole evenings, from the door to the goodbye, with everything counted a second time by hand. */
const SIZES = (process.env.SIZES ?? '3,6,7,20,33,60').split(',').map(Number)
const words = (x: unknown): string => JSON.stringify(x) ?? ''

async function evening(n: number, o: { short?: boolean; leave?: boolean; join?: boolean; quiet?: boolean } = {}) {
  const night = Night.memory()
  const v = await night.open()
  for (let i = 0; i < n; i++) await night.join(`${i} ${['Christopher Mou', 'Al', 'Grandma May', 'Jean-Pierre', 'Rima'][i % 5]}`, undefined, i ? undefined : (v as TvView).hostKey!)
  if (o.short) for (const game of Object.keys(GAMES) as GameId[]) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game, short: true } })
  const time: Record<string, number> = {}, screens: Record<string, number> = {}, biggest = { phone: 0, tv: 0, kind: '' }
  const views: string[] = []
  let left: string | null = null, guests = [...night.ids], shown = 0
  const paid: Record<string, number> = {}
  let last = ''
  for (let i = 0; i < 2500; i++) {
    const before = await night.state(), p = before.state.phase, game = p.kind.split('.')[0]!
    const from = Math.max(night.t, p.startsAt)
    screens[p.kind] = (screens[p.kind] ?? 0) + 1
    // what every device would see right now
    const tv = (await night.svc.hello(night.tv)).view as TvView
    biggest.tv = Math.max(biggest.tv, words(tv).length)
    const sample = n > 20 ? guests.filter((_, k) => k % 7 === i % 7) : guests
    for (const id of sample) {
      const ph = (await night.svc.hello(night.pass[id]!)).view as PhoneView
      const size = words(ph).length
      if (size > biggest.phone) { biggest.phone = size; biggest.kind = p.kind }
      if (ph.sealed && ph.total !== null) throw new Error(`${p.kind}: a total is visible while the scores are secret`)
      if (!p.practice && ph.earned && p.id !== last) shown += ph.earned.reduce((a, e) => a + e.points, 0)
      for (const e of ph.earned ?? []) { if (e.points % 50) throw new Error(`${p.kind}: ${e.points} points`); if (!e.label || /undefined|null|NaN/.test(e.label)) throw new Error(`${p.kind}: label ${e.label}`) }
      if (/undefined|NaN|\[object/.test(words(ph.data))) throw new Error(`${p.kind}: broken text on a phone: ${words(ph.data).slice(0, 300)}`)
    }
    if (/undefined|NaN|\[object/.test(words(tv.data))) throw new Error(`${p.kind}: broken text on the TV: ${words(tv.data).slice(0, 300)}`)
    last = p.id
    if (p.kind === 'after') break
    if (o.leave && i === 60) { left = guests[2]!; guests = guests.filter(x => x !== left) }
    if (o.join && i === 90) { guests.push(await night.join('Latecomer Lina')) }
    await night.step(o.quiet ? guests.slice(0, 1) : guests)
    time[game] = (time[game] ?? 0) + Math.max(0, night.t - from)
    views.push(p.kind)
  }
  const end = await night.state()
  expect(end.state.phase.kind).toBe('after')
  const room = [...(night.store as any).rooms.values()][0]
  const book = [...room.awards.values()] as { player: string; points: number; game: string }[]
  for (const a of book) { expect([0, 50, 100]).toContain(a.points); paid[a.player] = (paid[a.player] ?? 0) + a.points }
  // the board the family saw is the plain sum of the score book
  const total: Record<string, number> = {}
  for (const r of end.state.results) for (const id in r.points) total[id] = (total[id] ?? 0) + r.points[id]!
  for (const id of guests) expect(total[id] ?? 0).toBe(paid[id] ?? 0)
  return { night, end, time, screens, biggest, views, guests, book, shown }
}

describe('whole evenings', () => {
  for (const n of SIZES) for (const short of [false, true]) it(`${n} people, ${short ? 'short' : 'full'} games`, async () => {
    const e = await evening(n, { short })
    const mins = Object.fromEntries(Object.entries(e.time).filter(([k]) => k in GAMES || k.startsWith('finale')).map(([k, ms]) => [k, Math.round(ms / 6000) / 10]))
    const all = Math.round(Object.values(e.time).reduce((a, b) => a + b, 0) / 60_000)
    console.log(`${n} ${short ? 'short' : 'full '} total ${all} min`, JSON.stringify(mins), 'games', e.end.state.results.map(r => r.game).join(), 'biggest message', JSON.stringify(e.biggest))
    expect(e.biggest.phone).toBeLessThan(24_000)
    expect(e.biggest.tv).toBeLessThan(60_000)
    if (n >= 6) expect(e.end.state.results.length).toBe(Object.keys(GAMES).length)
  })
  it('someone leaves in the middle and someone comes late', async () => { await evening(12, { leave: true, join: true }) })
  it('only one person ever answers', async () => { await evening(9, { quiet: true }) })
})

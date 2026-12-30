import { describe, expect, it } from 'vitest'
import { AWARDS, giveTitles, pickAwards, type Night as Facts } from '@/engine/awards'
import { FINALE_SECS, finaleOf, podium, type FinaleState } from '@/engine/finale'
import { handOut } from '@/engine/matching'
import { makeRng } from '@/engine/rng'
import { standings } from '@/engine/score'
import { active, etaMs, type PhoneView, type TvView } from '@/engine/show'
import type { Note, Player } from '@/engine/types'
import { keepToken, OPENS_AT, readKeepToken } from '@/server/keepsake'
import { Night } from './night'

const party = async (n: number, rehearsal = false) => {
  const night = Night.memory(), v = await night.open(rehearsal)
  for (let i = 0; i < n; i++) await night.join(`P${i + 1}`, undefined, i ? undefined : v.hostKey!)
  return night
}
type Seen = { kind: string; tv: TvView; phones: PhoneView[]; f: FinaleState | null; at: number }
/** Plays a night and keeps everything that was sent during the finale. */
async function finaleOfNight(n: number) {
  const night = await party(n), seen: Seen[] = []
  const look = async (kind: string) => {
    if (!kind.startsWith('finale.') && kind !== 'after') return
    const l = await night.state()
    seen.push({ kind, f: finaleOf(l.state), at: l.state.phase.startsAt, tv: (await night.svc.hello(night.tv)).view as TvView, phones: await Promise.all(night.ids.map(async id => (await night.svc.hello(night.pass[id]!)).view as PhoneView)) })
  }
  await night.playAll(night.ids, look)
  return { night, seen }
}
const keysOf = (x: unknown): string[] => (x && typeof x === 'object' ? Object.entries(x).flatMap(([k, v]) => [...(Array.isArray(x) ? [] : [k]), ...keysOf(v)]) : [])

const person = (id: string, more: Partial<Player> = {}): Player => ({ id, name: id.toUpperCase(), look: { animal: 'cat', hat: 'party', tint: 'red' } as any, photo: null, gen: 'grownups', team: 0, secrets: [], host: false, bot: false, removed: false, joinedAt: 1, seenAt: 1, hidden: false, ...more })
const facts = (ids: string[], o: Partial<Facts> & { notes?: Note[]; pace?: any; spot?: any; results?: any; attend?: any } = {}): Facts => ({
  players: ids.map(id => person(id)), present: ids, sums: [], state: { notes: o.notes ?? [], pace: o.pace ?? {}, spot: o.spot ?? {}, results: o.results ?? [], attend: o.attend ?? {} }, ...(o.players ? { players: o.players } : {}), ...(o.sums ? { sums: o.sums } : {}),
})
const rng = () => makeRng(1, 'test')

describe('handing out prizes', () => {
  it('finds the best way, as good as trying everything', () => {
    const r = makeRng(7, 'hand')
    for (let t = 0; t < 200; t++) {
      const P = 1 + r.int(4), N = 1 + r.int(4), k = 1 + r.int(4), w = Array.from({ length: P }, () => Array.from({ length: N }, () => (r() < 0.35 ? null : 1000 + r.int(200))))
      const best = (a: number, free: number[], left: number): number => (a === P || !left ? 0 : Math.max(best(a + 1, free, left), ...free.filter(b => w[a]![b] !== null).map(b => w[a]![b]! + best(a + 1, free.filter(x => x !== b), left - 1))))
      const got = handOut(w, k)
      expect(new Set(got.map(g => g.person)).size).toBe(got.length)
      expect(got.reduce((a, g) => a + w[g.prize]![g.person]!, 0)).toBe(best(0, Array.from({ length: N }, (_, i) => i), k))
    }
  })
})

describe('the funny awards', () => {
  it('there are plenty, each with a name, a line and its own trophy', () => {
    const onTv = AWARDS.filter(a => !a.card)
    expect(onTv.length).toBeGreaterThanOrEqual(16)
    expect(new Set(AWARDS.map(a => a.id)).size).toBe(AWARDS.length)
    for (const a of onTv) { expect(a.title.length).toBeLessThanOrEqual(24); expect(a.line.length).toBeGreaterThan(10); expect(a.line.length).toBeLessThanOrEqual(50) }
    for (const a of AWARDS) expect(JSON.stringify([a.title, a.line, a.find.toString()])).not.toMatch(/[\u2013\u2014]/)
  })
  it('one lie, one honest soul and one bad drawing go to the right people, with the true number', () => {
    const n = facts(['a', 'b', 'c', 'd'], {
      notes: [
        { game: 'bluff', kind: 'lie', players: ['a'], n: 7, text: 'A FLYING GOAT', id: 'x' }, { game: 'bluff', kind: 'lie', players: ['b'], n: 3, text: 'SOUP', id: 'y' },
        { game: 'doodle', kind: 'disaster', players: ['c'], n: 5, text: 'a camel on a bus', id: 'd1' },
      ],
      sums: [{ game: 'bluff', reason: 'wrotetruth', player: 'd', n: 2, points: 0 }],
    })
    const won = pickAwards(n, [], rng())
    expect(won.find(w => w.award === 'stone')).toMatchObject({ id: 'a', n: 7, why: '7 people believed this:', quote: 'A FLYING GOAT' })
    expect(won.find(w => w.award === 'melted')).toMatchObject({ id: 'c', n: 5, art: 'd1', quote: 'a camel on a bus' })
    expect(won.find(w => w.award === 'halo')).toMatchObject({ id: 'd', why: 'Was asked for a lie and wrote the truth, twice' })
  })
  it('a drawing somebody wants to keep private is never shown', () => {
    const n = facts(['a', 'b'], { notes: [{ game: 'doodle', kind: 'portrait', players: ['a', 'b'], n: 4, id: 'd1', text: 'B' }, { game: 'doodle', kind: 'masterpiece', players: ['a'], n: 5, id: 'd1', text: 'B' }, { game: 'doodle', kind: 'private', players: ['b'], n: 1, id: 'd1' }] })
    const w = pickAwards(n, [], rng()).find(x => x.award === 'palette')!
    expect(w).toMatchObject({ id: 'a', quote: 'A portrait of B' })
    expect(w.art).toBeUndefined()
  })
  it('nobody wins twice while somebody else could still win something', () => {
    const pace = { a: [20, 9, 6, 0], b: [20, 9, 5, 0], c: [20, 9, 0, 5], d: [3, 9, 0, 0] }
    const sums = [['quick', 3], ['match', 5], ['near', 3], ['travel', 6], ['referee', 2]].map(([reason, n]) => ({ game: 'clash', reason, player: 'a', n, points: 0 })) as any
    const won = pickAwards(facts(['a', 'b', 'c', 'd'], { pace, sums }), [], rng())
    expect(new Set(won.slice().map(w => w.id))).toEqual(new Set(['a', 'b', 'c', 'd']))
    expect(new Set(won.map(w => w.award)).size).toBe(won.length)
  })
  it('the teasing ones go to a grown-up first', () => {
    const players = [person('kid', { gen: 'kids' }), person('teta', { gen: 'legends' }), person('uncle')]
    const won = pickAwards(facts([], { players, pace: { kid: [12, 9, 0, 6], teta: [12, 9, 0, 6], uncle: [12, 9, 0, 5] } }), [], rng())
    expect(won.find(w => w.award === 'snail')?.id).toBe('uncle')
  })
  it('everybody gets a title with a reason, even somebody who did nothing at all', () => {
    const ids = Array.from({ length: 40 }, (_, i) => `p${i}`)
    const t = giveTitles(facts(ids, { pace: Object.fromEntries(ids.slice(0, 30).map((id, i) => [id, [1 + (i % 9), 9, i === 3 ? 4 : 0, i === 5 ? 4 : 0]])) }), [], rng())
    for (const id of ids) { expect(t[id]!.title.length).toBeGreaterThan(3); expect(t[id]!.why.length).toBeGreaterThan(8) }
  })
})

describe('the finale', () => {
  for (const n of [3, 6, 9, 24]) it(`${n} people: eight awards, everybody a card, and at most four minutes`, async () => {
    const { night, seen } = await finaleOfNight(n)
    const f = seen[0]!.f!, winners = new Set(f.awards.map(a => a.id))
    expect(f.awards.length).toBe(8)
    expect(winners.size).toBe(Math.min(8, n))
    expect(seen.filter(s => s.kind === 'finale.award').length).toBe(8)
    const kinds = [...new Set(seen.map(s => s.kind))]
    expect(kinds.slice(0, 4)).toEqual(['finale.open', 'finale.award', 'finale.cabinet', 'finale.team'])
    expect(kinds.slice(-3)).toEqual(['finale.first', 'finale.photo', 'after'])
    expect((seen.at(-1)!.at - seen[0]!.at) / 1000).toBeLessThan(240)
    for (const p of seen.at(-1)!.phones) { const { card } = p.data as any; expect(card.title).toBeTruthy(); expect(card.why).toBeTruthy(); expect(card.of).toBe(n); expect(card.place).toBe(p.place); expect(card.total).toBe(p.total) }
    expect(night.kinds.length).toBeGreaterThan(20)
  }, 30_000)

  it('no message gives a total or a place away before the winner is on the podium', async () => {
    const { night, seen } = await finaleOfNight(9)
    const l = await night.state(), rows = standings(active(l.players), l.state.results, l.state.fix)
    for (const s of seen) {
      if (['finale.photo', 'after'].includes(s.kind)) { expect(s.phones.every(p => p.total !== null && p.place !== null)).toBe(true); continue }
      for (const p of s.phones) { expect([p.total, p.place, p.right, p.sealed]).toEqual([null, null, 0, true]); expect(keysOf(p.data).filter(k => ['total', 'place', 'points', 'rows', 'third', 'second', 'first', 'card'].includes(k))).toEqual([]) }
      if (s.kind === 'finale.first') { expect((s.tv.data as any).first).toEqual(podium({ players: active(l.players), state: l.state }).first.map(r => r.id)); continue }
      expect(keysOf(s.tv.data).filter(k => ['total', 'place', 'points', 'rows', 'first', 'gap', 'titles', 'card'].includes(k))).toEqual([])
      const said = JSON.stringify(s.tv.data)
      for (const r of rows.filter(r => r.total >= 500)) expect(said).not.toMatch(new RegExp(`[:\\[,]${r.total}[,\\]}]`))
      if (s.kind === 'finale.third') expect('second' in s.tv.data).toBe(false)
    }
  }, 30_000)

  it('a phone only hears about its own award, and only the winner hears it', async () => {
    const { night, seen } = await finaleOfNight(9)
    for (const s of seen.filter(s => s.kind === 'finale.award')) {
      const { award } = s.tv.data as any
      s.phones.forEach((p, i) => expect(!!(p.data as any).award).toBe(night.ids[i] === award.id))
    }
  }, 30_000)

  it('shared places share a step, and an empty step is left out', () => {
    const players = ['a', 'b', 'c', 'd'].map(id => person(id)), at = (points: Record<string, number>, right: Record<string, number> = {}) => podium({ players, state: { results: [{ points, right, topPlayers: [] }], fix: {} } as any })
    const ids = (p: ReturnType<typeof podium>) => [p.first, p.second, p.third].map(l => l.map(r => r.id))
    expect(ids(at({ a: 300, b: 200, c: 200, d: 100 }))).toEqual([['a'], ['b', 'c'], []])
    expect(ids(at({ a: 300, b: 300, c: 100, d: 100 }))).toEqual([['a', 'b'], [], ['c', 'd']])
    expect(ids(at({ a: 300, b: 200, c: 0, d: 0 }))).toEqual([['a'], ['b'], []])
    expect(ids(at({ a: 300, b: 300 }, { b: 1 }))).toEqual([['b'], ['a'], []])
  })

  it('the host can press Next and Skip through all of it, and jump to it without a single game', async () => {
    const night = await party(4)
    await night.step()
    await night.svc.host({ pass: night.tv, cmd: { c: 'finale' } })
    const kinds: string[] = []
    for (let i = 0; i < 30; i++) {
      const { state } = await night.state(); kinds.push(state.phase.kind)
      if (state.phase.kind === 'after') break
      night.t += 1500
      await night.svc.host({ pass: night.tv, cmd: { c: i % 2 ? 'skip' : 'next' }, phaseId: state.phase.id })
    }
    expect(kinds[0]).toBe('finale.open')
    expect(kinds.at(-1)).toBe('after')
    expect(kinds).not.toContain('finale.first')
  })

  it('the estimate for the finish time knows how long it takes', async () => {
    const { seen } = await finaleOfNight(9), real = (seen.at(-1)!.at - seen[0]!.at) / 1000
    expect(FINALE_SECS).toBeGreaterThan(real - 5)
    expect(FINALE_SECS).toBeLessThanOrEqual(240)
    expect(etaMs({ plan: [], breakTaken: true } as any, 9, 0)).toBe(FINALE_SECS * 1000)
  }, 30_000)
})

const JPEG = `/9j/${'A'.repeat(400)}`
describe('the group photo', () => {
  it('waits while the camera is open, goes on the TV, stays for the goodbye, and only the host can take it', async () => {
    const night = await party(6)
    let done = false
    await night.playAll(night.ids, async kind => {
      if (kind !== 'finale.photo' || done) return
      done = true
      const [host, guest] = night.ids.map(id => night.pass[id]!), p = (await night.state()).state.phase
      night.t = p.startsAt + 20_000
      expect((await night.svc.send({ pass: guest!, phaseId: p.id, key: 'hold', value: true })).result).toBe('closed')
      expect((await night.svc.send({ pass: host!, phaseId: p.id, key: 'hold', value: true })).result).toBe('ok')
      expect((await night.state()).state.phase.endsAt! - night.t).toBeGreaterThan(40_000)
      await expect(night.svc.group({ pass: guest!, large: JPEG })).rejects.toThrow('Only the host')
      await expect(night.svc.group({ pass: host!, large: '<svg>' })).rejects.toThrow('did not work')
      night.t += 44_000
      await night.svc.group({ pass: host!, large: JPEG })
      const l = await night.state(), id = finaleOf(l.state)!.photo!
      expect(((await night.svc.hello(night.tv)).view as TvView).data.photo).toBe(id)
      expect(l.state.phase.closesAt! - night.t).toBeGreaterThan(9000)
      expect(await night.svc.media(id)).toMatchObject({ kind: 'group', body: JPEG })
    })
    expect(done).toBe(true)
    expect(((await night.svc.hello(night.tv)).view as TvView).data.photo).toBeTruthy()
  }, 30_000)
})

describe('the time capsule', () => {
  it('keeps a wish for the person who wrote it and nobody else', async () => {
    const night = await party(4), [a, b] = night.ids.map(id => night.pass[id]!)
    expect((await night.svc.wish({ pass: a! })).text).toBe(null)
    await night.svc.wish({ pass: a!, text: '  Less traffic,\nmore figs  ' })
    await night.svc.wish({ pass: a!, text: 'More figs' })
    expect((await night.svc.wish({ pass: a! })).text).toBe('More figs')
    expect((await night.svc.wish({ pass: b! })).text).toBe(null)
    const kept = await night.store.listMedia(night.code, ['wish'])
    expect(kept.length).toBe(1)
    expect(JSON.stringify(kept)).not.toContain('figs')
    expect(await night.svc.media(kept[0]!.id)).toBe(null)
    await expect(night.svc.wish({ pass: night.tv, text: 'hello' })).rejects.toThrow()
    await expect(night.svc.wish({ pass: a!, text: 'x' })).rejects.toThrow('few words')
  })
})

describe('the keepsake page', () => {
  it('has an address nobody can guess, and says nothing until the show is over', async () => {
    const t = keepToken('s', 'ABCD')
    expect(t).toMatch(/^[0-9a-f]{40}$/)
    expect(t).not.toContain(Buffer.from('ABCD').toString('hex'))
    expect(readKeepToken('s', t)).toBe('ABCD')
    expect(readKeepToken('other', t)).toBe(null)
    expect(readKeepToken('s', `${t.slice(0, -1)}${t.endsWith('0') ? 1 : 0}`)).toBe(null)
    const night = await party(4)
    expect((await night.svc.keepsake({ pass: night.tv })).path).toBe(null)
    expect(await night.svc.keepsakePage(keepToken('test-secret', night.code))).toBe('early')
    expect(await night.svc.keepsakePage('0'.repeat(40))).toBe('none')
  })
  it('works from what was stored, and keeps the capsule shut until 31 December 2027', async () => {
    const night = await party(8)
    await night.svc.wish({ pass: night.pass[night.ids[2]!]!, text: 'A very quiet donkey' })
    await night.playAll()
    const { path } = await night.svc.keepsake({ pass: night.pass[night.ids[3]!]! }), token = path!.split('/').at(-1)!
    const k = await night.svc.keepsakePage(token)
    if (typeof k === 'string') throw new Error(k)
    expect(k.podium[0]!.place).toBe(1)
    expect(k.podium[0]!.total).toBeGreaterThan(0)
    expect(k.awards.length).toBe(8)
    expect(k.games.length).toBe(6)
    expect(k.drawings.length).toBeGreaterThan(3)
    expect(k.capsule).toMatchObject({ n: 1, wishes: null })
    const all = JSON.stringify(k), l = await night.state()
    for (const secret of ['donkey', l.state.pin, l.state.hostKey]) expect(all).not.toContain(`"${secret}`)
    expect(all).not.toContain('donkey')
    for (const n of l.state.notes.filter(n => n.kind === 'private')) expect(k.drawings.some(d => d.id === n.id)).toBe(false)
    night.t = OPENS_AT + 1000
    const later = await night.svc.keepsakePage(token)
    if (typeof later === 'string') throw new Error(later)
    expect(later.capsule.wishes).toEqual([{ by: night.ids[2], text: 'A very quiet donkey' }])
  }, 30_000)
})

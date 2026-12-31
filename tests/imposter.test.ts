import { describe, expect, it } from 'vitest'
import { IMPOSTER } from '@/content/imposter'
import { imposter, impostersFor, type ImposterState } from '@/engine/games/imposter/engine'
import type { PhoneView, TvView } from '@/engine/show'
import type { MemoryStore } from '@/server/memory'
import { GAME_ORDER } from '@/engine/types'
import { isRude } from '@/server/text'
import { Night } from './night'

const party = async (n: number, short = false) => {
  const night = Night.memory(); await night.open()
  for (let i = 0; i < n; i++) { night.t += 10; await night.join(`P${i}`) }
  for (const game of GAME_ORDER) if (game !== 'imposter') await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game, skip: true } })
  if (short) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: 'imposter', short: true } })
  return night
}
const st = async (n: Night) => (await n.state()).state
const game = async (n: Night) => (await st(n)).game as ImposterState
const phone = async (n: Night, id: string) => (await n.svc.hello(n.pass[id]!)).view as PhoneView
const tv = async (n: Night) => (await n.svc.hello(n.tv)).view as TvView
/** until this screen of the real game, not of its practice round */
const until = async (n: Night, kind: string) => { for (let i = 0; i < 300; i++) { const s = await st(n); if (s.phase.kind === kind && !s.practice) return s; await n.step() } throw new Error(`never came to ${kind}`) }
const send = async (n: Night, id: string, value: unknown) => { const p = (await st(n)).phase; n.t = Math.max(n.t, p.opensAt + 50); return n.svc.send({ pass: n.pass[id]!, phaseId: p.id, key: 'a', value, at: n.t }) }
const next = async (n: Night) => { const p = (await st(n)).phase; n.t = Math.max(n.t, p.closesAt!) + 60; await n.svc.advance({ pass: n.tv, phaseId: p.id }) }
/** everybody votes for this one, who votes for somebody else */
const allVote = async (n: Night, who: string) => { const g = await game(n), other = g.circles[g.i]!.find(id => id !== who && !g.out.includes(id))!; for (const id of n.ids) if (!(g.imposters.includes(id) && g.out.includes(id))) await send(n, id, id === who ? other : who); if ((await st(n)).phase.kind === 'imposter.vote') await next(n) }
const room = (n: Night) => (n.store as MemoryStore).rooms.get(n.code)!
const total = async (n: Night, id: string) => [...room(n).awards.values()].filter(a => a.player === id).reduce((x, a) => x + a.points, 0)

describe('The Imposter', () => {
  it('has clean words, none twice', () => {
    expect(IMPOSTER.length).toBeGreaterThanOrEqual(60)
    for (const f of [(w: typeof IMPOSTER[0]) => w.id, (w: typeof IMPOSTER[0]) => w.word.toLowerCase()]) expect(new Set(IMPOSTER.map(f)).size).toBe(IMPOSTER.length)
    for (const w of IMPOSTER) { expect(isRude(w.word)).toBe(false); expect(w.word.length).toBeLessThanOrEqual(16) }
  })
  it.each([6, 9, 14, 20, 27, 45])('%i people: right number of imposters, everybody speaks once a lap, an imposter never first', async people => {
    const n = await party(people), s = await until(n, 'imposter.deal'), g = s.game as ImposterState
    expect(g.circles[0]!.length).toBeLessThanOrEqual(20)
    expect(g.imposters).toHaveLength(impostersFor(g.circles[0]!.length))
    expect([...g.order].sort()).toEqual([...g.circles[0]!].sort())
    expect(g.imposters).not.toContain(g.order[0])
    // everybody is in a circle: all of them twice, or once each
    expect([...new Set(g.circles.flat())].sort()).toEqual([...n.ids].sort())
  })
  it('tells the word to everybody but the imposters, and tells neither the TV nor an imposter anything', async () => {
    const n = await party(9); await until(n, 'imposter.deal')
    const g = await game(n), word = IMPOSTER.find(w => w.id === g.words[g.i])!.word
    for (let k = 0; k < 40; k++) {
      const s = await st(n); if (['imposter.out', 'imposter.end'].includes(s.phase.kind)) break
      const t = JSON.stringify((await tv(n)).data)
      expect(t).not.toContain(word); expect(t).not.toContain('imposters')
      for (const id of n.ids) {
        const d = (await phone(n, id)).data as { bad: boolean; word: string | null }
        expect(d.bad).toBe(g.imposters.includes(id)); expect(d.word).toBe(d.bad ? null : word)
        if (d.bad) expect(JSON.stringify(await phone(n, id))).not.toContain(word)
        expect(JSON.stringify(d)).not.toContain('imposters')
      }
      await n.step([])
    }
  })
  it('goes on when the speaker says so, and nobody else can', async () => {
    const n = await party(8); await until(n, 'imposter.clue')
    const g = await game(n), [first, second] = g.order
    expect((await send(n, second!, true)).result).not.toBe('ok')
    expect((await phone(n, first!)).data).toMatchObject({ speaker: first, turns: 0 })
    expect((await phone(n, second!)).data).toMatchObject({ turns: 1 })
    expect((await send(n, first!, true)).result).toBe('ok')
    n.t += 1300; const p = (await st(n)).phase; await n.svc.advance({ pass: n.tv, phaseId: p.id })
    expect((await game(n)).at).toBe(1)
  })
  it('the family wins when every imposter is out and guesses wrong; good votes are worth 100', async () => {
    const n = await party(9, true); await until(n, 'imposter.vote')
    const g = await game(n), [a, b] = g.imposters as [string, string], good = n.ids.find(i => !g.imposters.includes(i))!
    await allVote(n, a); expect((await st(n)).phase.kind).toBe('imposter.out'); expect((await tv(n)).data).toMatchObject({ who: a, caught: true, more: 1 })
    await next(n); expect((await st(n)).phase.kind).toBe('imposter.guess')
    expect((await send(n, good, 'x')).result).not.toBe('ok')
    await send(n, a, 'something else'); expect((await tv(n)).data).toMatchObject({ right: false, who: a })
    await until(n, 'imposter.vote'); expect((await phone(n, a)).data).toMatchObject({ may: false, gone: true })
    await allVote(n, b); await next(n); await next(n)
    // nothing typed is no guess
    await next(n); const s = await st(n)
    expect(s.phase.kind).toBe('imposter.end'); expect((s.game as ImposterState).won).toBe('family')
    expect((await tv(n)).data).toMatchObject({ won: 'family', imposters: [a, b] })
    expect(await total(n, good)).toBe(250); expect(await total(n, a)).toBe(0); expect(await total(n, b)).toBe(100)
  })
  it.each(['  the PIZZA ', 'Pizzas', 'بيتزا'])('a caught imposter who writes "%s" wins it for the imposters', async text => {
    const n = await party(9, true); await until(n, 'imposter.vote')
    const s0 = await st(n), g = s0.game as ImposterState
    room(n).state = JSON.stringify({ ...s0, game: { ...g, words: ['pizza'] } })
    const a = g.imposters[0]!
    await allVote(n, a); await next(n); await send(n, a, text); await next(n)
    const s = await st(n); expect([s.phase.kind, (s.game as ImposterState).won]).toEqual(['imposter.end', 'imposters'])
    expect(await total(n, a)).toBe(150); expect(await total(n, g.imposters[1]!)).toBe(150)
  })
  it('the imposters win when the votes run out, and an innocent who is voted out keeps voting', async () => {
    const n = await party(6, true); await until(n, 'imposter.vote')
    const g = await game(n), a = g.imposters[0]!, good = n.ids.filter(i => i !== a)
    await allVote(n, good[0]!); await next(n)
    // a small circle says new words before it votes again
    expect((await st(n)).phase.kind).toBe('imposter.clue'); expect((await game(n)).order).not.toContain(good[0])
    await until(n, 'imposter.vote'); expect((await phone(n, good[0]!)).data).toMatchObject({ may: true })
    await allVote(n, good[1]!); await next(n)
    const s = await st(n); expect([s.phase.kind, (s.game as ImposterState).won]).toEqual(['imposter.end', 'imposters'])
    expect(await total(n, a)).toBe(250)
  })
  it('nobody votes, somebody leaves, the host skips: it always goes on', async () => {
    const n = await party(9); await until(n, 'imposter.clue')
    let g = await game(n); const speaker = g.order[0]!
    await n.svc.host({ pass: n.tv, cmd: { c: 'remove', id: speaker } }); n.ids = n.ids.filter(i => i !== speaker)
    for (let i = 0; i < 400 && (await st(n)).phase.kind !== 'winners'; i++) {
      const s = await st(n); g = s.game as ImposterState
      if (s.phase.kind === 'imposter.clue' && i % 3 === 0) { n.t = Math.max(n.t + 700, s.phase.opensAt + 700); await n.svc.host({ pass: n.tv, cmd: { c: 'skip' }, phaseId: s.phase.id }) } else await next(n)
    }
    expect((await st(n)).phase.kind).toBe('winners')
  })
  it('an imposter who leaves counts as gone', async () => {
    const n = await party(6, true); await until(n, 'imposter.vote')
    const g = await game(n), a = g.imposters[0]!
    await n.svc.host({ pass: n.tv, cmd: { c: 'remove', id: a } }); n.ids = n.ids.filter(i => i !== a)
    await allVote(n, n.ids[0]!); await next(n)
    expect((await st(n)).phase.kind).toBe('imposter.end'); expect((await game(n)).won).toBe('family')
  })
  it.each([6, 12, 27])('takes about as long as it says with %i people', async people => {
    const n = await party(people); await until(n, 'imposter.deal'); const from = n.t
    for (let i = 0; i < 400 && (await st(n)).phase.kind !== 'winners'; i++) await n.step()
    const min = (n.t - from) / 60_000; expect(min).toBeGreaterThan(2); expect(min).toBeLessThan(18)
    expect(imposter.estimate(people, 0, false) / 60).toBeGreaterThan(min * 0.5); expect(imposter.estimate(people, 0, false) / 60).toBeLessThan(min * 2)
  })
})

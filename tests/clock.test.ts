import { describe, expect, it } from 'vitest'
import { partyMidnight } from '@/engine/midnight'
import { etaMs, fitClock } from '@/engine/show'
import { teamStandings } from '@/engine/score'
import type { RoomState } from '@/engine/types'
import type { TvView } from '@/engine/show'
import { Night } from './night'

/** The evening against the clock: late starts, long breaks, laptops that die and midnight at the wrong moment. */
const party = async (n: number, at?: number) => {
  const night = Night.memory(); if (at) night.t = at
  const r = (await night.svc.create(at ? {} : { midnightAt: night.t + 5 * 3600_000 })) as unknown as { pass: string; view: TvView }
  night.tv = r.pass; night.code = r.view.code
  await night.join('Host', 'grownups', r.view.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  night.t += 5000
  return night
}
const st = async (n: Night) => (await n.state()).state
const host = (n: Night, cmd: any) => n.svc.host({ pass: n.tv, cmd })
const check = (n: Night) => n.svc.check({ pass: n.tv, v: 0 })
const NYE = Date.UTC(2026, 11, 31, 22)

describe('which midnight', () => {
  it("is New Year's, also for a show that is opened the evening before", () => {
    for (const at of [Date.UTC(2026, 11, 30, 20), Date.UTC(2026, 11, 30, 23), Date.UTC(2026, 11, 31, 8), Date.UTC(2026, 11, 31, 21, 59)]) expect(partyMidnight(at)).toBe(NYE)
    expect(partyMidnight(Date.UTC(2026, 11, 31, 22, 30))).toBe(NYE + 86400_000)
    expect(partyMidnight(Date.UTC(2026, 6, 10, 12))).toBe(Date.UTC(2026, 6, 10, 21))
  })
  it('a show opened the evening before counts down on the right night, with full games', async () => {
    const n = await party(20, Date.UTC(2026, 11, 30, 21))
    n.t = Date.UTC(2026, 11, 31, 20); await check(n)
    await host(n, { c: 'next' })
    const s = await st(n)
    expect(s.midnightAt).toBe(NYE)
    expect(s.plan.some(p => p.short || p.skip)).toBe(false)
  })
  it('a show left in the lobby for days gets a fresh midnight', async () => {
    const n = await party(5, Date.UTC(2026, 11, 26, 18))
    expect((await st(n)).midnightAt).toBe(Date.UTC(2026, 11, 26, 22))
    n.t = Date.UTC(2026, 11, 31, 20); await check(n)
    expect([(await st(n)).midnightAt, (await st(n)).finishBy]).toEqual([NYE, NYE - 15 * 60_000])
  })
})

describe('midnight at a bad moment', () => {
  it('finds the family still in the lobby: they get the countdown too', async () => {
    const n = await party(8)
    n.t = (await st(n)).midnightAt - 39_000; await check(n)
    expect((await st(n)).midnight?.mode).toBe('auto')
    n.t = (await st(n)).midnightAt + 120_000; await host(n, { c: 'midnight', on: false })
    const s = await st(n)
    expect([s.midnight, s.phase.kind, s.phase.pausedAt, s.phase.resumeAt]).toEqual([null, 'lobby', null, null])
  })
  it('the space bar cannot take the countdown away in the last seconds, and ends it for good after midnight', async () => {
    const n = await party(8); await host(n, { c: 'next' })
    const { midnightAt } = await st(n)
    n.t = midnightAt - 20_000; await check(n)
    for (const c of ['resume', 'next']) { await host(n, { c }).catch(() => {}); expect((await st(n)).midnight).not.toBe(null) }
    n.t = midnightAt + 180_000; await host(n, { c: 'resume' })
    expect((await st(n)).midnight).toBe(null)
    n.t += 5000; await check(n)
    expect([(await st(n)).midnight, (await st(n)).phase.pausedAt]).toEqual([null, null])
  })
  it.each(['finale', 'endgame', 'break'])('"%s" after the fireworks is shown, not played behind them', async c => {
    const n = await party(8); await host(n, { c: 'next' })
    for (let i = 0; i < 40 && !(await st(n)).phase.kind.startsWith('likely.'); i++) await n.step(n.ids)
    const { midnightAt } = await st(n)
    n.t = midnightAt - 30_000; await check(n)
    expect((await st(n)).midnight).not.toBe(null)
    n.t = midnightAt + 240_000; await host(n, { c })
    n.t += 3000; await check(n)
    const s = await st(n)
    expect([s.midnight, s.phase.pausedAt, s.phase.kind.startsWith('likely.')]).toEqual([null, null, false])
  })
  it('a TV that comes back just then shows the countdown at once, not the game first', async () => {
    const n = await party(8); await host(n, { c: 'next' })
    const l = await n.state()
    await n.store.commit(n.code, l.v, { state: { ...l.state, phase: { ...l.state.phase, pausedAt: n.t, pauseWhy: 'tv' } }, awards: [] })
    n.t = l.state.midnightAt - 20_000
    const v = (await n.svc.hello(n.tv)).view as TvView
    expect([v.midnight?.mode, v.phase.pausedAt !== null]).toEqual(['auto', true])
    n.t = l.state.midnightAt + 120_000; await host(n, { c: 'midnight', on: false }); await check(n)
    expect([(await st(n)).midnight, (await st(n)).phase.pausedAt]).toEqual([null, null])
  })
  it('a TV that comes back during the countdown does not start the game underneath it', async () => {
    const n = await party(8); await host(n, { c: 'next' })
    const l = await n.state()
    await n.store.commit(n.code, l.v, { state: { ...l.state, midnight: { mode: 'auto', since: n.t }, phase: { ...l.state.phase, pausedAt: n.t, pauseWhy: 'tv' } }, awards: [] })
    n.t += 5000; await n.svc.hello(n.tv)
    expect((await st(n)).phase.pausedAt).not.toBe(null)
  })
})

describe('another laptop', () => {
  it('carries on with the four letters and the four numbers, and with nothing less', async () => {
    const n = await party(5); await host(n, { c: 'next' })
    const { pin } = await st(n)
    await expect(n.svc.tv({ code: n.code, pin: String((Number(pin) + 1) % 10000) })).rejects.toThrow(/fit together/)
    await expect(n.svc.tv({ code: 'ZZZZ', pin })).rejects.toThrow(/fit together/)
    const r = await n.svc.tv({ code: ` ${n.code.toLowerCase()}`, pin }) as any
    expect([r.view.who, r.view.phase.kind, r.view.people.length]).toEqual(['tv', 'welcome', 5])
    await expect(n.svc.host({ pass: r.pass, cmd: { c: 'pause' } })).resolves.toMatchObject({ result: 'ok' })
  })
})

it('a correction that arrives twice counts once', async () => {
  const n = await party(5), id = n.ids[1]!
  await host(n, { c: 'next' })
  for (const k of ['a', 'a', 'b']) await host(n, { c: 'fix', id, points: 50, k })
  expect((await st(n)).fix[id]).toBe(100)
})

it('a correction made between a skip and its undo is kept', async () => {
  const n = await party(5), id = n.ids[1]!
  await host(n, { c: 'next' })
  for (let i = 0; i < 40 && (await st(n)).phase.kind !== 'likely.vote'; i++) await n.step(n.ids)
  n.t += 1000; await host(n, { c: 'skip' })
  n.t += 1000; await host(n, { c: 'fix', id, points: 50, k: 'x' })
  n.t += 1000; await host(n, { c: 'undo' })
  expect([(await st(n)).phase.kind, (await st(n)).fix[id]]).toEqual(['likely.vote', 50])
})

it('equally full mugs share the first place', () => {
  const r = (teamPts: number[], topTeams: number[]) => ({ game: 'likely', topPlayers: [], topTeams, teamPts }) as any
  expect(teamStandings([r([3, 1, 2], [0]), r([1, 3, 2], [1]), r([1, 1, 1], [])], 3).map(x => x.place)).toEqual([1, 1, 1])
})

// Bluff pays a team's lie to everybody in the team, so there they count
it.each([['likely', 16], ['bluff', 18]] as const)('a lit phone on a table does not pull its team down: %s', async (game, counted) => {
  const n = await party(18)
  for (const g of ['likely', 'imposter', 'clash', 'who', 'act', 'bluff', 'doodle']) if (g !== game) await host(n, { c: 'plan', game: g, short: false, skip: true })
  await host(n, { c: 'next' })
  const away = (await n.state()).players.filter(p => p.team === 0).slice(0, 2).map(p => p.id), rest = n.ids.filter(i => !away.includes(i))
  for (const id of away) await host(n, { c: 'away', id })
  for (let i = 0; i < 200 && (await st(n)).results.length < 1; i++) { await n.keepAlive(); await n.step(rest); await n.keepAlive() }
  const s = await st(n)
  expect(s.results[0]!.game).toBe(game)
  expect(Object.values(s.attend[game]!.by).filter(x => x > 0).length).toBe(counted)
})

describe('running late', () => {
  const at = (s: RoomState, left: number) => fitClock(s, 35, s.midnightAt - left * 60_000)
  const out = (s: RoomState) => s.plan.filter(p => p.skip).map(p => p.game)
  it('leaves games out before it lets midnight come before the winners', async () => {
    const s = { ...await st(await party(3)) }; s.finishBy = s.midnightAt - 15 * 60_000
    expect(out(at(s, 120))).toEqual([])
    const late = at(s, 60)
    expect(late.plan.filter(p => p.skip).every(p => p.late)).toBe(true)
    expect(out(late)).toContain('bluff'); expect(out(late)).not.toContain('imposter')
    expect(etaMs(late, 35, s.midnightAt - 60 * 60_000)).toBeLessThanOrEqual(s.midnightAt - 4 * 60_000)
    // time again after all: everything comes back
    expect(out(at(late, 120))).toEqual([])
    // the host wants it: it stays
    expect(out(at({ ...s, plan: s.plan.map(p => (p.game === 'bluff' ? { ...p, lock: true } : p)) }, 60))).not.toContain('bluff')
    // after midnight nothing more is left out, and nothing comes back by surprise
    expect(out(at(s, -30))).toEqual([])
    expect(out(at(late, -30))).toEqual(out(late))
    // one game always stays
    expect(at(s, 3).plan.filter(p => !p.skip).length).toBeGreaterThan(0)
  })
  it('looks at the clock again when the food took longer', async () => {
    const n = await party(35)
    await host(n, { c: 'next' }); await host(n, { c: 'break' }).catch(() => {})
    const l = await n.state(), late = l.state.midnightAt - 50 * 60_000
    await n.store.commit(n.code, l.v, { state: { ...l.state, gi: 2, phase: { ...l.state.phase, kind: 'break', endsAt: null, closesAt: null, startsAt: late - 60_000 }, frame: { until: late - 25 * 60_000 }, breakTaken: true, plan: l.state.plan.map((p, i) => ({ ...p, done: i < 3, short: false })) }, awards: [] })
    n.t = late; await host(n, { c: 'next' })
    const s = await st(n)
    expect([s.phase.kind, s.plan[3]!.short]).toEqual(['title', true])
  })
  it('counts the rest of the break in the finish time', async () => {
    const s = await st(await party(3)), t = s.midnightAt - 60 * 60_000
    const b = (m: number) => ({ ...s, gi: 2, breakTaken: true, phase: { ...s.phase, kind: 'break' }, frame: { until: t + m * 60_000 } }) as RoomState
    expect(etaMs(b(15), 35, t) - etaMs(b(0), 35, t)).toBe(15 * 60_000)
  })
})

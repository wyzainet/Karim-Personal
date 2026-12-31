import { describe, expect, it } from 'vitest'
import { Night } from './night'
import type { PhoneView, TvView } from '@/engine/show'

const party = async (n: number) => {
  const night = Night.memory()
  const v = await night.open()
  await night.join('Host', 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  return night
}

describe('a whole night', () => {
  for (const n of [6, 7, 20, 27, 33, 40, 60]) it(`works with ${n} people and every score adds up`, async () => {
    const night = await party(n)
    await night.playAll()
    const l = await night.state()
    expect(l.state.results.map(r => r.game)).toEqual(l.state.plan.map(p => p.game))
    // recompute every game from the raw score book, independently of the app's own sums
    const store = night.store as unknown as { rooms: Map<string, { awards: Map<string, { game: string; player: string; points: number }> }> }
    const lines = [...store.rooms.get(night.code)!.awards.values()]
    for (const r of l.state.results) {
      const raw: Record<string, number> = Object.fromEntries(night.ids.map(i => [i, 0]))
      for (const a of lines) if (a.game === r.game) raw[a.player]! += a.points
      expect(r.points).toEqual(raw)
      expect(Math.max(...Object.values(raw))).toBeGreaterThan(0)
    }
    // one points language: nothing but 100 and 50, and the total is simply the sum
    expect(lines.every(a => [0, 50, 100].includes(a.points))).toBe(true)
    for (const id of night.ids.slice(0, 5)) expect(((await night.svc.hello(night.pass[id]!)).view as PhoneView).total).toBe(lines.filter(a => a.player === id).reduce((a, x) => a + x.points, 0))
    const sizes = l.state.teams.map((_, t) => l.players.filter(p => p.team === t).length)
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1)
  })
})

describe('a rehearsal', () => {
  const start = (n: Night) => n.svc.host({ pass: n.tv, cmd: { c: 'next' } })
  const rehearse = async (people: number, bots = 0) => {
    const n = Night.memory(), v = await n.open(true)
    for (let i = 0; i < people; i++) await n.join(`P${i}`, 'grownups', i ? undefined : v.hostKey!)
    if (bots) await n.svc.host({ pass: n.tv, cmd: { c: 'bots', n: bots } })
    n.t += 5000
    return n
  }
  const count = async (n: Night) => { const l = await n.state(); return [l.players.filter(p => !p.bot).length, l.players.filter(p => p.bot).length, l.state.phase.kind] }

  it('starts with one person, and pretend guests take the empty chairs', async () => {
    const n = await rehearse(1); await start(n)
    expect(await count(n)).toEqual([1, 11, 'welcome'])
  })
  it('leaves the guests the host called in, and a real crowd, as they are', async () => {
    for (const [people, bots, want] of [[1, 5, 5], [8, 0, 0], [3, 0, 9], [1, 1, 11]] as const) { const n = await rehearse(people, bots); await start(n); expect(await count(n)).toEqual([people, want, 'welcome']) }
  })
  it('two taps at once do not fill the house twice', async () => {
    const n = await rehearse(1); await Promise.allSettled([start(n), start(n), start(n)])
    expect((await count(n)).slice(0, 2)).toEqual([1, 11])
  })
  it('a phone cannot start a show that is no longer on a TV', async () => {
    const n = await rehearse(1), host = n.pass[n.ids[0]!]!, go = () => n.svc.host({ pass: host, cmd: { c: 'next' } })
    n.t += 60_000; await n.store.seen(n.code, n.ids[0]!, false)
    await expect(go()).rejects.toThrow(/not on the TV/)
    expect(await count(n)).toEqual([1, 0, 'lobby'])
    await n.store.seen(n.code, 'tv', false); await go()
    expect(await count(n)).toEqual([1, 11, 'welcome'])
  })
  it('does not start without a real person, and tonight never gets pretend guests', async () => {
    await expect(start(await rehearse(0))).rejects.toThrow(/at least 3/)
    const n = await party(2); n.t += 5000
    await expect(start(n)).rejects.toThrow(/at least 3/)
    expect((await n.state()).players.length).toBe(2)
  })
})

describe('things that go wrong at parties', () => {
  it('two devices asking for the next screen only move it once', async () => {
    const night = await party(8)
    night.t += 5000
    await night.svc.host({ pass: night.tv, cmd: { c: 'next' } })
    night.t += 60_000; await night.keepAlive()
    const { phase } = (await night.state()).state
    await Promise.all([1, 2, 3].map(() => night.svc.advance({ pass: night.tv, phaseId: phase.id })))
    expect((await night.state()).state.phase.n).toBe(phase.n + 1)
  })

  const toVote = async (n = 8) => {
    const night = await party(n)
    for (let i = 0; i < 20; i++) { const p = await night.step(); if (p.kind === 'likely.vote' && !p.practice) return night }
    throw new Error('no vote')
  }

  it('keeps the first answer, and a repeat gives the saved one back', async () => {
    const night = await toVote()
    const { phase } = (await night.state()).state
    night.t = phase.opensAt + 1000
    const [a, b, c] = night.ids
    const send = (value: string) => night.svc.send({ pass: night.pass[a!]!, phaseId: phase.id, key: 'a', value, at: night.t })
    expect((await send(b!)).saved).toBe(b)
    expect((await send(c!)).saved).toBe(b)
    expect((await night.state()).subs.filter(s => s.player === a).length).toBe(1)
  })

  it('refuses answers before opening, after closing, and during a pause; a pause loses no time', async () => {
    const night = await toVote()
    const { phase } = (await night.state()).state
    const [a, b] = night.ids
    const send = () => night.svc.send({ pass: night.pass[a!]!, phaseId: phase.id, key: 'a', value: b, at: night.t })
    night.t = phase.opensAt - 2000
    expect((await send()).result).toBe('early')
    night.t = phase.opensAt + 5000
    await night.svc.host({ pass: night.tv, cmd: { c: 'pause' } })
    expect((await send()).result).toBe('paused')
    night.t += 120_000
    await night.svc.host({ pass: night.tv, cmd: { c: 'resume' } })
    const p2 = (await night.state()).state.phase
    expect(p2.id).toBe(phase.id)
    expect(p2.endsAt! - (night.t + 3000)).toBe(phase.endsAt! - (phase.opensAt + 5000))
    night.t = p2.closesAt! + 500
    expect((await send()).result).toBe('closed')
  })

  it('ends early once everyone here has answered, and never waits for someone who left', async () => {
    const night = await toVote()
    const { phase } = (await night.state()).state
    const gone = night.ids.at(-1)!
    const rest = night.ids.slice(0, -1)
    const l = await night.state()
    // three and a half minutes ago the last phone went quiet
    ;(night.store as any).rooms.get(night.code).players.get(gone).seenAt = l.now - 210_000
    night.t = phase.opensAt + 2000
    for (const id of rest) { await night.store.seen(night.code, id, false); await night.svc.send({ pass: night.pass[id]!, phaseId: phase.id, key: 'a', value: rest[0], at: night.t }) }
    expect((await night.state()).state.phase.kind).toBe('likely.reveal')
  })

  it('holds the show when the TV disappears and carries on when it returns', async () => {
    const night = await toVote()
    const { phase } = (await night.state()).state
    night.t = phase.closesAt! + 12_000
    const r = await night.svc.advance({ pass: night.pass[night.ids[1]!]!, phaseId: phase.id })
    expect(r.held).toBe(true)
    expect((await night.state()).state.phase.pauseWhy).toBe('tv')
    night.t += 30_000
    await night.svc.hello(night.tv)
    expect((await night.state()).state.phase.pausedAt).toBe(null)
  })

  it('a skipped question scores nothing and can be brought back', async () => {
    const night = await toVote()
    const { phase } = (await night.state()).state
    night.t = phase.opensAt + 1000
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    const s = await night.state()
    expect(s.sums).toEqual([])
    expect((s.state.game as any).i).toBe(1)
    night.t += 2000
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    const back = await night.state()
    expect((back.state.game as any).i).toBe(0)
    expect(back.state.phase.kind).toBe('likely.vote')
    expect(back.state.phase.id).not.toBe(phase.id)
  })

  it('midnight takes over by itself, and the game waits', async () => {
    const night = await toVote()
    const l = await night.state()
    night.t = l.state.midnightAt - 80_000
    await night.svc.check({ pass: night.tv, v: 0 })
    // still some time: let the question finish first
    expect((await night.state()).state.midnight).toBe(null)
    night.t = l.state.midnightAt - 39_000
    await night.svc.check({ pass: night.tv, v: 0 })
    const m = await night.state()
    expect(m.state.midnight?.mode).toBe('auto')
    expect(m.state.phase.pauseWhy).toBe('midnight')
    night.t = l.state.midnightAt + 60_000
    await night.svc.host({ pass: night.tv, cmd: { c: 'midnight', on: false } })
    const back = await night.state()
    expect(back.state.midnight).toBe(null)
    expect(back.state.midnightDone).toBe(true)
    await night.svc.check({ pass: night.tv, v: 0 })
    expect((await night.state()).state.midnight).toBe(null)
  })

  it('close to midnight, the countdown starts at the next change of screen', async () => {
    const night = await toVote()
    const l = await night.state()
    night.t = l.state.midnightAt - 85_000
    await night.keepAlive()
    await night.svc.advance({ pass: night.tv, phaseId: l.state.phase.id })
    const m = await night.state()
    expect(m.state.midnight?.mode).toBe('auto')
    expect(m.state.phase.n).toBe(l.state.phase.n + 1)
    expect(m.state.phase.pauseWhy).toBe('midnight')
  })

  it('hides every total from the end of the last game until the podium', async () => {
    const night = await party(9)
    const totals: Record<string, (number | null)[]> = {}
    await night.playAll(night.ids, async kind => { (totals[kind] ??= []).push(((await night.svc.hello(night.pass[night.ids[1]!]!)).view as PhoneView).total) })
    expect(totals.winners?.at(-1)).toBe(null)
    // the last part of the finale is everybody's own card: by then the winner has stood on the podium
    for (const k in totals) if (k.startsWith('finale.') && k !== 'finale.photo') expect(totals[k]!.every(t => t === null)).toBe(true)
    expect(totals.after?.[0] ?? -1).toBeGreaterThanOrEqual(0)
  })

  it('the trophy screen after every game, the last one included, sends its winners and nothing else', async () => {
    const night = await party(9)
    const seen: any[] = []
    await night.playAll(night.ids, async kind => { if (kind === 'winners') seen.push((await night.svc.hello(night.tv)).view!.data) })
    expect(seen.length).toBeGreaterThan(0)
    for (const d of seen) {
      expect(Object.keys(d).sort()).toEqual(['game', 'info', 'last', 'result'])
      expect(Object.keys(d.result).sort().filter(k => k !== 'extra')).toEqual(['topPlayers', 'topTeams'])
      expect(d.result.topPlayers.length).toBeGreaterThan(0)
    }
    expect(seen.at(-1).last).toBe(true)
  })

  it('a latecomer never lowers the team average', async () => {
    const { gameResult } = await import('@/engine/score')
    const p = (id: string, team: number) => ({ id, team, removed: false }) as any
    const sums = [['a', 800], ['b', 800], ['c', 900], ['late', 100]].map(([player, points]) => ({ game: 'clash', reason: 'correct', player, points, n: 1 })) as any
    const r = gameResult('clash', sums, [p('a', 0), p('b', 0), p('late', 0), p('c', 1)], 2, { n: 8, by: { a: 8, b: 8, c: 8, late: 1 } })
    expect(r.teamAvg[0]).toBe(800)
    expect(r.teamPts).toEqual([1, 2])
  })

  it('the same points: more right answers first, and the same again shares the place', async () => {
    const { standings } = await import('@/engine/score')
    const p = (id: string) => ({ id, team: 0, removed: false }) as any
    const r = standings([p('a'), p('b'), p('c'), p('d')], [{ points: { a: 300, b: 300, c: 300, d: 100 }, right: { a: 2, b: 3, c: 2, d: 1 }, topPlayers: [] } as any])
    expect(r.map(x => [x.id, x.place])).toEqual([['b', 1], ['a', 2], ['c', 2], ['d', 4]])
  })

  it('a team game is ranked by its own count, and the whole winning team takes the trophy', async () => {
    const { gameResult } = await import('@/engine/score')
    const p = (id: string, team: number) => ({ id, team, removed: false }) as any
    const r = gameResult('act', [{ game: 'act', reason: 'bet', player: 'c', points: 500, n: 1 }] as any, [p('a', 0), p('b', 0), p('c', 1)], 2, undefined, { teamScore: [7, 4] })
    expect(r.topPlayers).toEqual(['a', 'b'])
    expect(r.teamPts).toEqual([2, 1])
  })

  it('practice comes first in every game, pays nothing, and shows what it would have paid', async () => {
    const night = await party(12)
    const kinds: string[] = []
    let shown = 0
    await night.playAll(night.ids, async kind => {
      const l = await night.state()
      kinds.push(`${kind}${l.state.phase.practice ? '*' : ''}`)
      if (l.state.phase.practice && l.state.phase.kind === 'likely.reveal') for (const id of night.ids) { const v = (await night.svc.hello(night.pass[id]!)).view as PhoneView; shown += (v.earned ?? []).reduce((a, x) => a + x.points, 0); expect(v.total).toBe(null) }
    })
    expect(kinds.indexOf('likely.vote*')).toBe(kinds.indexOf('tutorial') + 1)
    expect(kinds.indexOf('likely.vote')).toBe(kinds.indexOf('ready') + 1)
    expect(shown).toBeGreaterThan(0)
    expect(kinds.filter(k => k === 'likely.vote').length).toBe(8)
  })

  it('goes to the live countdown by itself after the finale, and to the goodbye when the host moves on', async () => {
    const night = await party(8)
    await night.playAll()
    const l = await night.state()
    expect(l.state.phase.kind).toBe('after')
    expect(l.state.midnight?.mode).toBe('auto')
    expect(l.state.midnightAt).toBeGreaterThan(night.t)
    night.t = l.state.midnightAt + 90_000
    await night.svc.host({ pass: night.tv, cmd: { c: 'next' } })
    const m = await night.state()
    expect([m.state.midnight, m.state.midnightDone, m.state.phase.pausedAt, m.state.phase.kind]).toEqual([null, true, null, 'after'])
  })

  it('someone joining mid-game gets the smallest team and plays the next question', async () => {
    const night = await toVote(13)
    const id = await night.join('Late Cousin', 'twenties')
    const l = await night.state()
    const p = l.players.find(p => p.id === id)!
    expect(p.team).not.toBe(null)
    night.t = l.state.phase.opensAt + 500
    expect((await night.svc.send({ pass: night.pass[id]!, phaseId: l.state.phase.id, key: 'a', value: night.ids[0], at: night.t })).result).toBe('ok')
  })

  it('only the host has the buttons, and only the TV sees the host key', async () => {
    const night = await party(6)
    const guest = (await night.svc.hello(night.pass[night.ids[2]!]!)).view as PhoneView
    expect(guest.host).toBe(null)
    expect(JSON.stringify(guest)).not.toContain((await night.state()).state.pin)
    await expect(night.svc.host({ pass: night.pass[night.ids[2]!]!, cmd: { c: 'next' } })).rejects.toThrow('Only the host')
    expect(((await night.svc.hello(night.tv)).view as TvView).hostKey).toBe(null)
    await expect(night.svc.hello(`${night.code}.${night.ids[2]}.00000000000000000000000000000000`)).rejects.toThrow('join again')
  })

  it('refuses a name that is taken, whatever the capitals', async () => {
    const night = await party(4)
    await expect(night.join('p1')).rejects.toThrow('already')
  })

  it('a correction from the host changes the total everywhere', async () => {
    const night = await party(6)
    await night.playAll()
    const id = night.ids[3]!
    const before = ((await night.svc.hello(night.pass[id]!)).view as PhoneView).total!
    await night.svc.host({ pass: night.tv, cmd: { c: 'fix', id, points: 150 } })
    expect(((await night.svc.hello(night.pass[id]!)).view as PhoneView).total).toBe(before + 150)
  })

  it('messages to phones stay small', async () => {
    const night = await party(40)
    let max = 0
    await night.playAll(night.ids, async () => { for (const m of night.seen.splice(0)) if (m.event === 'view') max = Math.max(max, JSON.stringify(m.payload).length) })
    expect(max).toBeLessThan(24_000)
  })

  it('a join whose answer got lost can be repeated and gives the same seat', async () => {
    const night = Night.memory()
    const v = await night.open()
    const b = { code: v.code, name: 'Rima', gen: 'grownups' as const, ticket: 'a-long-random-ticket-1' }
    const [one, two] = await Promise.all([night.svc.join(b), night.svc.join(b)])
    const three = await night.svc.join(b)
    expect([two.id, three.id]).toEqual([one.id, one.id])
    expect((await night.state()).players.length).toBe(1)
    await expect(night.svc.join({ ...b, ticket: 'somebody-elses-ticket' })).rejects.toThrow('already')
  })

  it('knows the real midnight in Lebanon from the server clock, summer and winter', async () => {
    const { beirutMidnight } = await import('@/engine/midnight')
    expect(new Date(beirutMidnight(Date.UTC(2026, 11, 31, 20, 0))).toISOString()).toBe('2026-12-31T22:00:00.000Z')
    expect(new Date(beirutMidnight(Date.UTC(2026, 11, 31, 21, 59, 58))).toISOString()).toBe('2026-12-31T22:00:00.000Z')
    expect(new Date(beirutMidnight(Date.UTC(2026, 6, 10, 12, 0))).toISOString()).toBe('2026-07-10T21:00:00.000Z')
    const night = Night.memory()
    night.t = Date.UTC(2026, 11, 31, 19, 30)
    const r = (await night.svc.create({})) as any
    expect(r.view.midnightAt).toBe(Date.UTC(2026, 11, 31, 22))
  })
})

import { describe, expect, it } from 'vitest'
import { LIKELY } from '@/content/likely'
import { beats, FLOP } from '@/engine/games/likely/beats'
import { REPLIES, type LikelyState } from '@/engine/games/likely/engine'
import type { PhoneView, TvView } from '@/engine/show'
import type { Award } from '@/engine/types'
import { Night } from './night'

const party = async (n: number, rehearsal = false) => {
  const night = Night.memory()
  const v = await night.open(rehearsal)
  await night.join('Host', 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  return night
}
const game = async (n: Night) => (await n.state()).state.game as LikelyState
const book = (n: Night) => [...(n.store as unknown as { rooms: Map<string, { awards: Map<string, Award> }> }).rooms.get(n.code)!.awards.values()]
const phone = async (n: Night, id: string) => (await n.svc.hello(n.pass[id]!)).view as PhoneView
const tv = async (n: Night) => (await n.svc.hello(n.tv)).view as TvView
/** plays on until the first question that counts, or the practice one */
const toVote = async (n: number, practice = false) => {
  const night = await party(n)
  for (let i = 0; i < 20; i++) { const p = await night.step(); if (p.kind === 'likely.vote' && p.practice === practice) return night }
  throw new Error('no vote')
}
/** ballots[i] is the number of the person that person i votes for; null is somebody who never answers */
const cast = async (night: Night, ballots: (number | null)[]) => {
  const { phase } = (await night.state()).state
  night.t = phase.opensAt + 500
  await night.keepAlive()
  for (const [i, to] of ballots.entries()) if (to !== null) await night.svc.send({ pass: night.pass[night.ids[i]!]!, phaseId: phase.id, key: 'a', value: night.ids[to], at: night.t })
  if ((await night.state()).state.phase.id !== phase.id) return
  night.t = phase.closesAt! + 60
  await night.keepAlive()
  await night.svc.advance({ pass: night.tv, phaseId: phase.id })
}
const end = async (night: Night) => {
  const { phase } = (await night.state()).state
  night.t = phase.closesAt! + 60
  await night.keepAlive()
  await night.svc.advance({ pass: night.tv, phaseId: phase.id })
  return (await night.state()).state.phase
}
const points = (night: Night, i: number) => book(night).filter(a => a.player === night.ids[i]).reduce((a, x) => a + x.points, 0)

describe('Most Likely To', () => {
  it('pays 100 for the top pick, 50 for second place, nothing for third', async () => {
    const night = await toVote(10)
    // four for person 1, three for person 2, two for person 3, one for person 4
    await cast(night, [1, 1, 1, 1, 2, 2, 2, 3, 3, 4])
    const s = await game(night), id = (i: number) => night.ids[i]!
    expect(s.places).toEqual([{ votes: 4, ids: [id(1)] }, { votes: 3, ids: [id(2)] }, { votes: 2, ids: [id(3)] }])
    expect(s.crowned).toEqual([id(1)])
    expect(night.ids.map((_, i) => points(night, i))).toEqual([100, 100, 100, 100, 50, 50, 50, 0, 0, 0])
    const [first, second, third] = [await phone(night, id(0)), await phone(night, id(4)), await phone(night, id(7))]
    expect(first.data.result).toMatchObject({ mood: 'right', line: 'The family picked P1.' })
    expect(first.earned).toMatchObject([{ reason: 'match', points: 100 }])
    expect(second.data.result).toMatchObject({ mood: 'close', line: 'The family picked P1. Yours came second.' })
    expect(third.data.result).toMatchObject({ mood: 'wrong', line: 'The family picked P1. Yours came third.' })
    expect(third.earned).toEqual([])
    // the crowned person voted for themselves, which is allowed and pays like any other vote
    expect((await phone(night, id(1))).data.result).toEqual({ mood: 'star', title: "It's you!", line: '4 people picked you. One of them was you.' })
  })

  it('a tie for first crowns them all and pays everyone who picked one of them; the next number is second', async () => {
    const night = await toVote(9)
    await cast(night, [1, 1, 1, 2, 2, 2, 3, 3, 4])
    const s = await game(night)
    expect(new Set(s.crowned)).toEqual(new Set([night.ids[1], night.ids[2]]))
    expect(night.ids.map((_, i) => points(night, i))).toEqual([100, 100, 100, 100, 100, 100, 50, 50, 0])
    expect((await phone(night, night.ids[6]!)).data.result?.line).toMatch(/^The family picked P1 and P2\./)
  })

  it('two people with single votes are not a second place', async () => {
    const night = await toVote(6)
    await cast(night, [1, 1, 1, 2, 3, null])
    expect((await game(night)).places.length).toBe(1)
    expect(night.ids.map((_, i) => points(night, i))).toEqual([100, 100, 100, 0, 0, 0])
    expect((await phone(night, night.ids[5]!)).data.result?.mood).toBe('wrong')
  })

  it('nobody agrees: nobody is crowned, nobody is paid, and there is no speech', async () => {
    const night = await toVote(6)
    await cast(night, [0, 1, 2, 3, 4, 5])
    const l = await night.state()
    expect(l.state.phase).toMatchObject({ kind: 'likely.reveal', punch: FLOP.fall })
    expect((await game(night)).crowned).toEqual([])
    expect(book(night)).toEqual([])
    const v = await phone(night, night.ids[0]!)
    expect([v.data.result?.title, v.earned]).toEqual(['Nobody agrees!', []])
    expect((await end(night)).kind).toBe('likely.vote')
    expect((await game(night)).i).toBe(1)
  })

  it('nobody votes at all: the room is told, and the game goes on', async () => {
    const night = await toVote(6)
    await cast(night, [])
    expect((await tv(night)).data).toMatchObject({ step: 'reveal', silent: true, places: [] })
    expect((await phone(night, night.ids[0]!)).data.result?.title).toBe('Nobody voted!')
    expect((await end(night)).kind).toBe('likely.vote')
  })

  it('gives the winner time to say something, and only the winner', async () => {
    const night = await toVote(6)
    await cast(night, [1, 1, 1, 1, 1, 1])
    expect((await end(night)).kind).toBe('likely.speech')
    const { phase } = (await night.state()).state
    night.t = phase.startsAt + 3000
    const say = (i: number, value: unknown) => night.svc.send({ pass: night.pass[night.ids[i]!]!, phaseId: phase.id, key: 'speech', value })
    expect((await phone(night, night.ids[1]!)).data).toMatchObject({ iAmCrowned: true, replies: REPLIES[0], said: null })
    const other = (await phone(night, night.ids[2]!)).data
    expect(other.replies).toBe(undefined)
    expect(other.result).toBe(undefined)
    expect((await say(2, 0)).result).toBe('closed')
    expect((await say(1, 7)).result).toBe('closed')
    expect((await say(1, 1)).result).toBe('ok')
    expect((await say(1, 2)).result).toBe('closed')
    expect((await tv(night)).data.speech).toEqual({ [night.ids[1]!]: 'Guilty. No regrets.' })
    // the reply is read, and then nobody waits for an empty clock
    const after = (await night.state()).state.phase
    expect(after.endsAt).toBe(night.t + 3800)
    expect((await end(night)).kind).toBe('likely.vote')
  })

  it('a last-second reply still stays up long enough to read', async () => {
    const night = await toVote(6)
    await cast(night, [1, 1, 1, 2, 2, 2])
    await end(night)
    const { phase } = (await night.state()).state
    expect(phase.kind).toBe('likely.speech')
    night.t = phase.endsAt! - 200
    await night.keepAlive()
    await night.svc.send({ pass: night.pass[night.ids[2]!]!, phaseId: phase.id, key: 'speech', value: 0 })
    expect((await night.state()).state.phase.endsAt).toBe(night.t + 3800)
  })

  it('four people sharing the crown give no speech', async () => {
    const night = await toVote(8)
    await cast(night, [1, 1, 2, 2, 3, 3, 4, 4])
    expect((await game(night)).crowned.length).toBe(4)
    expect(night.ids.every((_, i) => points(night, i) === 100)).toBe(true)
    expect((await phone(night, night.ids[7]!)).data.result?.line).toBe('4 people share the hat.')
    expect((await end(night)).kind).toBe('likely.vote')
  })

  it('someone the host removes in the middle of a vote is out of it, and so are the votes for them', async () => {
    const night = await toVote(7)
    const { phase } = (await night.state()).state
    night.t = phase.opensAt + 500
    for (const [i, to] of [1, 1, 1, 2, 2].entries()) await night.svc.send({ pass: night.pass[night.ids[i]!]!, phaseId: phase.id, key: 'a', value: night.ids[to], at: night.t })
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: night.ids[1]! } })
    night.t = phase.closesAt! + 60
    await night.svc.advance({ pass: night.tv, phaseId: phase.id })
    expect((await game(night)).places).toEqual([{ votes: 2, ids: [night.ids[2]] }])
    expect(night.ids.map((_, i) => points(night, i))).toEqual([0, 0, 0, 100, 100, 0, 0])
  })

  it('practice: one question from the end of the list, no speech, no points, then for real', async () => {
    const night = await toVote(6, true)
    const s = await game(night)
    expect(s.prompts.length).toBe(1)
    expect(LIKELY.slice(-6).map(p => p.id)).toContain(s.prompts[0])
    await cast(night, [1, 1, 1, 1, 2, 2])
    expect((await phone(night, night.ids[0]!)).earned).toMatchObject([{ reason: 'match', points: 100 }])
    expect((await end(night)).kind).toBe('ready')
    expect(book(night)).toEqual([])
    expect((await end(night)).practice).toBe(false)
    const real = await game(night)
    expect(real.prompts.length).toBe(8)
    expect(real.prompts).not.toContain(s.prompts[0])
  })

  it('keeps the winner secret until the reveal, and who voted for whom for ever', async () => {
    const night = await toVote(6)
    const before = await tv(night), s = await game(night), crown = LIKELY.find(p => p.id === s.prompts[s.i])!.crown
    expect(JSON.stringify(before.data)).not.toContain(crown)
    expect(Object.keys(before.data).sort()).toEqual(['i', 'n', 'step', 'text'])
    await cast(night, [1, 1, 1, 2, 2, 2])
    expect((await tv(night)).data).not.toHaveProperty('votes')
    expect((await phone(night, night.ids[3]!)).data).not.toHaveProperty('votes')
  })

  it('the reveal leaves time to enjoy it after the hat has landed', () => {
    for (const n of [1, 2, 3]) {
      const b = beats(n)
      expect(b.end - b.hat).toBeGreaterThanOrEqual(5000)
      expect(b.end - b.pay).toBeGreaterThanOrEqual(3000)
      expect([b.hunt, b.rise, b.hat, b.line, b.pay, b.end]).toEqual([b.hunt, b.rise, b.hat, b.line, b.pay, b.end].sort((x, y) => x - y))
    }
    expect(FLOP.end - FLOP.line).toBeGreaterThan(3500)
  })

  // somebody arrives late, somebody leaves, and every question is counted again by hand
  for (const n of [6, 20, 33, 40, 60]) it(`plays a whole game with ${n} people`, async () => {
    const night = await toVote(n)
    const want: Record<string, number> = {}
    const seen = new Set<string>()
    let rounds = 0
    for (let guard = 0; guard < 60; guard++) {
      const l = await night.state()
      if (l.state.phase.kind !== 'likely.vote') { if (l.state.phase.kind === 'winners') break; await night.step(); continue }
      rounds++
      if (rounds === 3) await night.join('Late Cousin', 'twenties')
      const who = rounds > 4 ? night.ids.slice(1) : night.ids
      const s = await game(night)
      seen.add(s.prompts[s.i]!)
      // the same steps as Night.step, with a look at the ballots before they are counted
      await night.keepAlive(who)
      await night.act(who)
      const now = await night.state()
      const ballots = now.state.phase.id === l.state.phase.id ? Object.fromEntries(now.subs.filter(x => x.key === 'a').map(x => [x.player, x.value as string])) : (now.state.game as LikelyState).votes!
      if (now.state.phase.id === l.state.phase.id) { night.t = Math.max(night.t, now.state.phase.closesAt!) + 60; await night.keepAlive(who); await night.svc.advance({ pass: night.tv, phaseId: l.state.phase.id }) }
      const count: Record<string, number> = {}
      for (const v of Object.values(ballots)) count[v] = (count[v] ?? 0) + 1
      const [top = 0, next = 0] = [...new Set(Object.values(count))].filter(v => v > 1).sort((a, b) => b - a)
      for (const [p, v] of Object.entries(ballots)) want[p] = (want[p] ?? 0) + (top && count[v] === top ? 100 : next && count[v] === next ? 50 : 0)
    }
    expect(rounds).toBe(8)
    expect(seen.size).toBe(8)
    const got: Record<string, number> = {}
    for (const a of book(night)) got[a.player] = (got[a.player] ?? 0) + a.points
    for (const id of night.ids) expect([id, got[id] ?? 0]).toEqual([id, want[id] ?? 0])
    expect((await night.state()).state.results[0]!.topPlayers.length).toBeGreaterThan(0)
  })

  it('a short game has four questions', async () => {
    const night = await party(6)
    await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: 'likely', short: true } })
    let votes = 0
    await night.playAll(night.ids, async kind => { if (kind === 'likely.vote' && !(await night.state()).state.phase.practice) votes++ })
    expect(votes).toBe(4)
  })

  it('every question reads well on the wall and on a phone', () => {
    expect(new Set(LIKELY.map(p => p.id)).size).toBe(LIKELY.length)
    for (const p of LIKELY) {
      expect(p.text).not.toMatch(/[.!?]$/)
      expect(`Who is most likely to ${p.text}?`.length).toBeLessThanOrEqual(100)
      expect(p.crown.length).toBeLessThanOrEqual(60)
    }
    for (const r of REPLIES) for (const t of r) expect(t.length).toBeLessThanOrEqual(26)
    expect(new Set(REPLIES.flat()).size).toBe(REPLIES.flat().length)
  })
})

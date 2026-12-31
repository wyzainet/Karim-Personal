import { describe, expect, it } from 'vitest'
import { Night } from './night'
import { NONSENSE, PRACTICE, WORDS } from '@/content/act'
import { turnSecs, type ActState, type Hit } from '@/engine/games/act/state'
import type { PhoneView, TvView } from '@/engine/show'
import { apply, type Tap } from '@/ui/games/act/taps'

/** A night with nothing but Act It Out, standing at the first screen of the game. */
async function open(n: number, o: { practice?: boolean; short?: boolean; rehearsal?: boolean } = {}) {
  const night = Night.memory(), v = await night.open(o.rehearsal)
  await night.join('Host', 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  const host = (cmd: object) => night.svc.host({ pass: night.tv, cmd: cmd as any })
  for (const game of ['likely', 'imposter', 'clash', 'who', 'bluff', 'doodle']) await host({ c: 'plan', game, skip: true })
  if (o.short) await host({ c: 'plan', game: 'act', short: true })
  if (!o.practice) await host({ c: 'practice', on: false })
  for (let i = 0; i < 12; i++) if ((await night.step()).kind.startsWith('act.')) return night
  throw new Error('no Act It Out')
}
const load = async (night: Night) => { const l = await night.state(); return { l, s: l.state.game as ActState, phase: l.state.phase, players: l.players } }
const see = async (night: Night, id: string) => (await night.svc.hello(night.pass[id]!)).view as PhoneView & { data: any }
const tvSees = async (night: Night) => (await night.svc.hello(night.tv)).view as TvView & { data: any }
const send = async (night: Night, id: string, key: string, value: unknown) => night.svc.send({ pass: night.pass[id]!, phaseId: (await night.state()).state.phase.id, key, value, at: night.t })
const tap = async (night: Night, word: number, hit: Hit, by?: string) => { const { s } = await load(night); night.t += 900; return send(night, by ?? s.cast.ref!, 'ref', { turn: s.cast.n, word, hit }) }
/** goes on to that screen; one that waits for people is ready for taps once its line has been spoken, however long the recording is */
const until = async (night: Night, kind: string) => { for (let i = 0; i < 60; i++) { const p = (await night.state()).state.phase; if (p.kind === kind) { if (p.endsAt === null) night.t = Math.max(night.t, p.opensAt); return load(night) } await skipAhead(night) } throw new Error(`never reached ${kind}`) }
/** end this screen without anybody touching anything */
const skipAhead = async (night: Night) => {
  const { phase } = await load(night)
  await night.keepAlive()
  if (phase.endsAt === null) { night.t = Math.max(night.t, phase.startsAt) + 9000; await night.keepAlive(); await night.svc.host({ pass: night.tv, cmd: { c: 'next' }, phaseId: phase.id }) } else { night.t = Math.max(night.t, phase.closesAt!) + 60; await night.keepAlive(); await night.svc.advance({ pass: night.tv, phaseId: phase.id }) }
}
const start = async (night: Night) => { const { s, phase } = await until(night, 'act.ready'); night.t = Math.max(night.t, phase.startsAt + 8200); await night.keepAlive(); if (s.cast.kind === 3) await send(night, s.cast.actor, 'turned', true); await send(night, s.cast.actor, 'start', true); const x = await load(night); expect(x.phase.kind).toBe('act.turn'); night.t = x.phase.opensAt + 500; await night.keepAlive(); return x }
const lines = (night: Night) => [...(night.store as any).rooms.get(night.code).awards.values()] as { game: string; key: string; player: string; points: number; reason: string }[]
const wordText = (id: string) => [...WORDS, ...PRACTICE].find(w => w.id === id)!.word

describe('the words', () => {
  it('show the referee the same words, with something in capitals', () => {
    for (const w of [...WORDS, ...PRACTICE]) {
      expect(w.ref.toLowerCase()).toBe(w.word.toLowerCase())
      expect(w.ref).toMatch(/[A-Z]{2}/)
    }
    expect(new Set([...WORDS, ...PRACTICE].map(w => w.id)).size).toBe(WORDS.length + PRACTICE.length)
    expect(new Set([...WORDS, ...PRACTICE].map(w => w.word.toLowerCase())).size).toBe(WORDS.length + PRACTICE.length)
  })
})

describe('a whole game', () => {
  for (const n of [6, 7, 20, 33, 40, 60]) it(`is fair with ${n} people, and every point adds up`, async () => {
    const night = await open(n)
    const turns: { n: number; kind: number; team: number; actor: string; ref: string; words: string[]; silly: string[] | null; log: Hit[] }[] = []
    const mine: Record<string, number> = Object.fromEntries(night.ids.map(i => [i, 0]))
    let announced: any = null
    await (async () => {
      for (let i = 0; i < 400; i++) {
        const { s, phase, players } = await load(night)
        if (!phase.kind.startsWith('act.')) return
        const tv = await tvSees(night)
        if (phase.kind === 'act.ready') {
          if (announced) expect([s.cast.team, s.cast.actor, s.cast.ref]).toEqual(announced)
          announced = null
        }
        if (phase.kind === 'act.turn') {
          announced = s.deck && [s.deck.team, s.deck.actor, s.deck.ref]
          expect((phase.endsAt! - phase.opensAt) / 1000).toBe(turnSecs(tv.teams.length))
          const team = players.filter(p => p.team === s.cast.team), now = wordText(s.words[0]!)
          // nobody who guesses gets the word on their phone, in no form
          for (const p of team) if (s.cast.kind === 3 || p.id !== s.cast.actor) for (const w of s.words) expect(JSON.stringify((await see(night, p.id)).data)).not.toContain(wordText(w))
          if (s.cast.kind !== 3) { expect((await see(night, s.cast.actor)).data.words[0].word).toBe(now); expect(JSON.stringify(tv.data)).not.toContain(now) } else expect(tv.data.secret).toBe(now)
          expect((await see(night, s.cast.ref!)).data.cards[0].toLowerCase()).toBe(now.toLowerCase())
          const kid = players.find(p => p.id === s.cast.actor)!.gen === 'kids'
          if (kid) s.words.forEach((w, i) => expect(WORDS.find(x => x.id === w)).toMatchObject(i < 10 ? { kids: true, level: 'easy' } : { kids: true }))
          if (s.cast.kind === 3) for (const w of s.words) expect(WORDS.find(x => x.id === w)!.group).toBe(true)
        }
        if (phase.kind === 'act.recap') {
          const got = s.log.filter(h => h === 'got').length, { cast } = s
          turns.push({ n: cast.n, kind: cast.kind, team: cast.team, actor: cast.actor, ref: cast.ref!, words: s.words.slice(0, s.log.length), silly: s.silly, log: s.log })
          // my own sum: 50 a word for the team, 50 for the actor, 50 for the referee, 50 for a perfect bet
          for (const p of players) if (p.team === cast.team) mine[p.id]! += 50 * got
          if (got) mine[cast.actor]! += 50
          mine[cast.ref!]! += 50
          for (const id in s.bets) { expect(players.find(p => p.id === id)!.team).not.toBe(cast.team); expect(id).not.toBe(cast.ref); if (s.bets[id] === got) mine[id]! += 50 }
        }
        await night.step()
      }
      throw new Error('the game never ended')
    })()
    const l = await night.state(), T = l.state.teams.length, res = l.state.results.at(-1)!
    expect(res.points).toEqual(mine)
    expect(turns.length).toBe(3 * T)
    for (const kind of [1, 2, 3]) expect(turns.filter(t => t.kind === kind).map(t => t.team).sort()).toEqual(Array.from({ length: T }, (_, i) => i))
    turns.forEach((t, i) => {
      if (i) expect(t.team).not.toBe(turns[i - 1]!.team)
      expect(l.players.find(p => p.id === t.ref)!.team).not.toBe(t.team)
      expect(l.players.find(p => p.id === t.ref)!.gen).not.toBe('kids')
      expect(t.silly === null).toBe(t.kind !== 2)
    })
    // everyone takes turns: nobody is on stage twice before the whole team has been, and refereeing goes round too
    for (let t = 0; t < T; t++) { const who = turns.filter(x => x.team === t).map(x => x.actor), size = l.players.filter(p => p.team === t).length; expect(new Set(who).size).toBe(Math.min(3, size)) }
    const refs = turns.map(t => t.ref), grown = l.players.filter(p => p.gen !== 'kids').length
    expect(Math.max(...refs.map(r => refs.filter(x => x === r).length))).toBeLessThanOrEqual(Math.ceil((3 * T) / grown) + 1)
    // no word and no silly word twice in a night
    const all = turns.flatMap(t => t.words); expect(new Set(all).size).toBe(all.length)
    const silly = turns.flatMap(t => t.silly ?? []); expect(new Set(silly).size).toBe(silly.length); for (const x of silly) expect(NONSENSE.flat()).toContain(x)
    // the trophy goes to the whole team with the most words
    const by = Array.from({ length: T }, (_, t) => turns.filter(x => x.team === t).reduce((a, x) => a + x.log.filter(h => h === 'got').length, 0)), top = Math.max(...by)
    expect(res.teamScore).toEqual(by)
    expect(res.topPlayers.sort()).toEqual(l.players.filter(p => by[p.team!] === top).map(p => p.id).sort())
    const best = l.state.notes.find(x => x.game === 'act' && x.kind === 'turn')!, star = l.state.notes.find(x => x.game === 'act' && x.kind === 'actor')!
    expect(best.n).toBe(Math.max(...turns.map(t => t.log.filter(h => h === 'got').length)))
    expect(best.text).toBe(l.state.teams[l.players.find(p => p.id === best.players[0])!.team!]!.name)
    expect(star.n).toBeLessThanOrEqual(2 * best.n)
  }, 60_000)

  it('every team gets the same mix of easy, medium and hard', async () => {
    const night = await open(24), mixes = new Set<string>()
    for (let i = 0; i < 6; i++) { const { s, players } = await start(night); if (players.find(p => p.id === s.cast.actor)!.gen !== 'kids') mixes.add(s.words.slice(0, 18).map(w => WORDS.find(x => x.id === w)!.level[0]).join('')); await skipAhead(night) }
    expect([...mixes]).toEqual(['eememheememheememh'])
  })

  it('short: rounds 1 and 3 only', async () => {
    const night = await open(12, { short: true }), kinds: number[] = []
    for (let i = 0; i < 40; i++) { const { s, phase } = await load(night); if (!phase.kind.startsWith('act.')) break; if (phase.kind === 'act.turn') kinds.push(s.cast.kind); await night.step() }
    expect(kinds).toEqual([1, 1, 3, 3])
  })

  it('practice is one silent turn of 20 seconds without bets, pays nothing, and shows what it would have paid', async () => {
    const night = await open(12, { practice: true })
    const { s, phase } = await load(night)
    expect([phase.kind, phase.practice, s.cast.kind, s.deck]).toEqual(['act.ready', true, 1, null])
    const watcher = night.ids.find(id => (s.cast.ref !== id) && (id !== s.cast.actor)) as string
    expect((await send(night, watcher, 'bet', 3)).result).toBe('closed')
    const t = await start(night)
    expect(t.phase.endsAt! - t.phase.opensAt).toBe(20_000)
    for (const w of t.s.words) expect(PRACTICE.some(p => p.id === w)).toBe(true)
    await tap(night, 0, 'got')
    await until(night, 'act.points')
    expect((await see(night, t.s.cast.actor)).earned).toMatchObject([{ reason: 'word', points: 50 }, { reason: 'actor', points: 50 }])
    await skipAhead(night)
    expect((await night.state()).state.phase.kind).toBe('ready')
    expect(lines(night)).toEqual([])
    await skipAhead(night)
    const real = await load(night)
    expect(real.phase.kind).toBe('act.round')
    if (real.s.cast.team === t.s.cast.team) expect(real.s.cast.actor).not.toBe(t.s.cast.actor)
  })
})

describe('before the turn', () => {
  it('starts only for the actor or the host, and not in the first eight seconds', async () => {
    const night = await open(12), { s, phase, players } = await until(night, 'act.ready')
    night.t = phase.startsAt + 3000
    expect((await send(night, s.cast.actor, 'start', true)).result).toBe('refused')
    night.t = phase.startsAt + 8100
    const other = players.find(p => p.team === s.cast.team && p.id !== s.cast.actor && !p.host)!.id
    expect((await send(night, other, 'start', true)).result).toBe('refused')
    // two taps at the same moment start one turn
    await Promise.all([send(night, s.cast.actor, 'start', true), send(night, s.cast.actor, 'start', true)])
    const now = await load(night)
    expect([now.phase.kind, now.phase.n]).toEqual(['act.turn', phase.n + 1])
  })

  it('bets close at Start, can be changed before, and never come from the team or the referee', async () => {
    const night = await open(12), { s, players } = await until(night, 'act.ready')
    night.t += 1000
    const guest = players.find(p => p.team !== s.cast.team && p.id !== s.cast.ref)!.id, mate = players.find(p => p.team === s.cast.team)!.id
    expect((await send(night, guest, 'bet', 4)).result).toBe('ok')
    expect((await send(night, guest, 'bet', 2)).result).toBe('ok')
    for (const bad of [-1, 16, 2.5, '3', null]) expect((await send(night, guest, 'bet', bad)).result).toBe('refused')
    expect((await send(night, mate, 'bet', 2)).result).toBe('closed')
    expect((await send(night, s.cast.ref!, 'bet', 2)).result).toBe('closed')
    await start(night)
    expect((await send(night, guest, 'bet', 9)).result).toBe('closed')
    await tap(night, 0, 'got'); await tap(night, 1, 'foul'); await tap(night, 2, 'got')
    await until(night, 'act.points')
    expect((await see(night, guest)).earned).toMatchObject([{ reason: 'bet', points: 50 }])
    expect((await see(night, guest)).data.result.mood).toBe('star')
  })

  it('"Someone else": another person of the team, no one twice, and whoever passed is not asked again first', async () => {
    const night = await open(18), { s, players } = await until(night, 'act.ready'), team = players.filter(p => p.team === s.cast.team).map(p => p.id), seen = [s.cast.actor]
    expect(team.length).toBeGreaterThan(3)
    for (let i = 1; i < team.length; i++) { await send(night, seen.at(-1)!, 'swap', 'actor'); const a = (await load(night)).s.cast.actor; expect(team).toContain(a); expect(seen).not.toContain(a); seen.push(a) }
    // everybody has said no: it starts again, and never leaves the stage empty
    await send(night, seen.at(-1)!, 'swap', 'actor')
    expect(team).toContain((await load(night)).s.cast.actor)
    const ref = s.cast.ref!
    await send(night, ref, 'swap', 'ref')
    const now = (await load(night)).s.cast
    expect(now.ref).not.toBe(ref)
    expect(players.find(p => p.id === now.ref)!.team).not.toBe(now.team)
    const stranger = players.find(p => p.team !== s.cast.team && !p.host && p.id !== now.ref)!.id
    expect((await send(night, stranger, 'swap', 'actor')).result).toBe('refused')
  })

  it('after 35 seconds a teammate may find someone else too', async () => {
    const night = await open(18), { s, phase, players } = await until(night, 'act.ready')
    const mate = players.find(p => p.team === s.cast.team && p.id !== s.cast.actor && !p.host)!.id
    night.t = phase.startsAt + 20_000
    expect((await send(night, mate, 'swap', 'actor')).result).toBe('refused')
    night.t = phase.startsAt + 36_000
    expect((await send(night, mate, 'swap', 'actor')).result).toBe('ok')
  })

  it('round 3 waits until the guesser has turned round, then anyone in the team may start', async () => {
    const night = await open(12, { short: true })
    let x = await until(night, 'act.ready')
    while (x.s.cast.kind !== 3) { await skipAhead(night); x = await until(night, 'act.ready') }
    const mate = x.players.find(p => p.team === x.s.cast.team && p.id !== x.s.cast.actor && !p.host)!.id
    night.t = x.phase.startsAt + 8200
    expect((await send(night, mate, 'start', true)).result).toBe('refused')
    expect(JSON.stringify((await tvSees(night)).data)).not.toContain('secret')
    expect((await send(night, mate, 'turned', true)).result).toBe('closed')
    expect((await send(night, x.s.cast.actor, 'turned', true)).result).toBe('ok')
    expect((await send(night, mate, 'start', true)).result).toBe('ok')
    expect((await load(night)).phase.kind).toBe('act.turn')
  })
})

describe("the referee's buttons", () => {
  it('two taps at the same moment give one result, and an old word is ignored', async () => {
    const night = await open(12); await start(night)
    const { s } = await load(night), ref = s.cast.ref!
    const r = await Promise.all((['got', 'skip', 'got'] as Hit[]).map(hit => send(night, ref, 'ref', { turn: s.cast.n, word: 0, hit })))
    expect(r.filter(x => x.result === 'ok').length).toBe(1)
    expect((await load(night)).s.log.length).toBe(1)
    await tap(night, 1, 'got')
    expect((await tap(night, 0, 'foul')).result).toBe('refused')
    expect((await tap(night, 5, 'got')).result).toBe('closed')
    expect((await load(night)).s.log.length).toBe(2)
    // a tap for another turn, or something that isn't a result
    expect((await send(night, ref, 'ref', { turn: 7, word: 2, hit: 'got' })).result).toBe('closed')
    for (const bad of [null, 'got', { turn: s.cast.n, word: 2, hit: 'no' }, { turn: s.cast.n, word: 2 }]) expect((await send(night, ref, 'ref', bad)).result).toBe('closed')
    // nobody else has the buttons
    expect((await tap(night, 2, 'got', s.cast.actor)).result).toBe('refused')
  })

  it('three skips, and "Undo last" gives a skip and its word back', async () => {
    const night = await open(12), { s } = await start(night), ref = s.cast.ref!
    for (let i = 0; i < 3; i++) expect((await tap(night, i, 'skip')).result).toBe('ok')
    const no = await tap(night, 3, 'skip')
    expect([no.result, no.message]).toEqual(['refused', 'No skips left.'])
    const undo = (word: number) => send(night, ref, 'undo', { turn: s.cast.n, word })
    expect((await undo(1)).result).toBe('closed')
    expect((await undo(2)).result).toBe('ok')
    // the same tap arriving twice takes back one word, not two
    expect((await undo(2)).message).toBe('Already counted.')
    const now = await load(night)
    expect(now.s.log).toEqual(['skip', 'skip'])
    expect((await see(night, s.cast.actor)).data.words[0].word).toBe(wordText(now.s.words[2]!))
    expect((await tap(night, 2, 'got')).result).toBe('ok')
  })

  it('after the buzzer one last result counts for two seconds, and no more', async () => {
    const night = await open(12), { s, phase } = await start(night)
    await tap(night, 0, 'got')
    night.t = phase.endsAt! + 300 - 900
    expect((await tap(night, 1, 'got')).result).toBe('ok')
    expect((await tap(night, 2, 'got')).result).toBe('closed')
    // it was a slip: taken back and given again
    expect((await send(night, s.cast.ref!, 'undo', { turn: s.cast.n, word: 1 })).result).toBe('ok')
    expect((await tap(night, 1, 'foul')).result).toBe('closed') // 2.1 s after the buzzer
    await until(night, 'act.recap')
    expect((await load(night)).s.log).toEqual(['got', 'no'])
  })

  it('nothing is counted before the whistle or during a pause', async () => {
    const night = await open(12), { s, phase } = await start(night)
    night.t = phase.startsAt + 100 - 900
    expect((await tap(night, 0, 'got')).result).toBe('closed')
    night.t = phase.opensAt + 1000
    await night.svc.host({ pass: night.tv, cmd: { c: 'pause' } })
    expect((await tap(night, 0, 'got')).result).toBe('paused')
    expect(s.log).toEqual([])
  })

  it('a team that finishes every word ends its turn', async () => {
    const night = await open(12), { s } = await start(night)
    for (let i = 0; i < s.words.length; i++) await tap(night, i, 'got')
    const now = await load(night)
    expect([now.phase.kind, now.s.log.length]).toEqual(['act.recap', s.words.length])
  })

  it('the words shown on the TV are only the ones that were guessed', async () => {
    const night = await open(12), { s } = await start(night)
    await tap(night, 0, 'got'); await tap(night, 1, 'skip'); await tap(night, 2, 'foul')
    const d = (await tvSees(night)).data, all = JSON.stringify(d)
    expect(d.log).toEqual([{ hit: 'got', word: wordText(s.words[0]!) }, { hit: 'skip', word: null }, { hit: 'foul', word: null }])
    for (const w of s.words.slice(1)) expect(all).not.toContain(wordText(w))
  })
})

describe('people come and go', () => {
  it('an actor who left before the turn is replaced; one who leaves during it can be swapped without losing the word', async () => {
    const night = await open(18)
    let { s } = await until(night, 'act.recap')
    const gone = s.deck!.actor, team = s.deck!.team
    // whoever goes home may be the host, so somebody else is one too
    const second = night.ids.find(id => id !== gone && id !== night.ids[0])!
    await night.svc.host({ pass: night.tv, cmd: { c: 'makeHost', id: second } })
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: gone } })
    const next = await until(night, 'act.ready')
    expect(next.s.cast.team).toBe(team)
    expect(next.s.cast.actor).not.toBe(gone)
    ;({ s } = await start(night))
    await tap(night, 0, 'got')
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: s.cast.actor } })
    const host = [night.ids[0]!, second].find(id => id !== gone && id !== s.cast.actor)!
    expect((await send(night, host, 'swap', 'actor')).result).toBe('ok')
    const now = await load(night)
    expect(now.s.log).toEqual(['got'])
    expect((await see(night, now.s.cast.actor)).data.words[0].word).toBe(wordText(now.s.words[1]!))
    await until(night, 'act.points')
    expect(lines(night).filter(a => a.key === `act:${s.cast.n}:actor`).map(a => a.player)).toEqual([now.s.cast.actor])
  })

  it('a referee whose phone went dark: another guest takes the buttons, but not while the referee is there', async () => {
    const night = await open(18), { s, players } = await start(night)
    const guest = players.find(p => p.team !== s.cast.team && p.id !== s.cast.ref && !p.host)!.id, mate = players.find(p => p.team === s.cast.team)!.id
    expect((await send(night, guest, 'swap', 'me')).result).toBe('refused')
    await night.store.seen(night.code, s.cast.ref!, true)
    expect((await send(night, mate, 'swap', 'me')).result).toBe('refused')
    expect((await send(night, guest, 'swap', 'me')).result).toBe('ok')
    expect((await tap(night, 0, 'got')).result).toBe('ok')
    expect((await load(night)).s.cast.ref).toBe(guest)
    // the first referee comes back and taps: told politely, nothing counted twice
    expect((await tap(night, 1, 'got', s.cast.ref!)).message).toBe('Someone else is the referee now.')
    await until(night, 'act.points')
    expect(lines(night).filter(a => a.reason === 'referee' && a.key === `act:${s.cast.n}:referee`).map(a => a.player)).toEqual([guest])
  })

  it('someone who joins the team during the turn is paid with it; someone who was taken off the list is not', async () => {
    const night = await open(12), { s, players } = await start(night)
    await tap(night, 0, 'got')
    const id = await night.join('Late Cousin', 'twenties'), gone = players.find(p => p.team === s.cast.team && p.id !== s.cast.actor && !p.host)!.id
    await night.svc.host({ pass: night.tv, cmd: { c: 'team', id, team: s.cast.team } })
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: gone } })
    await until(night, 'act.points')
    const paid = lines(night).filter(a => a.reason === 'word').map(a => a.player)
    expect(paid).toContain(id)
    expect(paid).not.toContain(gone)
  })

  it('a team of one: the whole room guesses, so nobody may peek or bet', async () => {
    const night = await open(6)
    const { s, players } = await until(night, 'act.ready')
    for (const p of players.filter(p => p.team === s.cast.team && p.id !== s.cast.actor)) await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: p.id } })
    await send(night, s.cast.ref!, 'swap', 'ref')
    for (let i = 0; i < 5; i++) await skipAhead(night)
    let x = await until(night, 'act.ready')
    for (let i = 0; i < 6 && !x.s.cast.alone; i++) { await skipAhead(night); x = await until(night, 'act.ready') }
    expect(x.s.cast.alone).toBe(true)
    const guest = x.players.find(p => !p.removed && p.team !== x.s.cast.team && p.id !== x.s.cast.ref)!.id
    expect((await send(night, guest, 'bet', 2)).result).toBe('closed')
    await start(night)
    expect((await see(night, guest)).data.peek).toBe(undefined)
  })

  it('a small team plays last', async () => {
    const night = await open(18)
    const { s, players } = await until(night, 'act.ready'), first = s.orders[0]![0]!
    for (const p of players.filter(p => p.team === first).slice(0, -2)) await night.svc.host({ pass: night.tv, cmd: { c: 'away', id: p.id } })
    let x = await until(night, 'act.ready')
    while (x.s.cast.kind !== 2) { await skipAhead(night); x = await until(night, 'act.ready') }
    expect(x.s.orders[1]!.at(-1)).toBe(first)
    expect([...x.s.orders[1]!].sort()).toEqual([...x.s.orders[0]!].sort())
  })
})

describe('after the turn', () => {
  it('the host corrects a word; the points follow, once', async () => {
    const night = await open(12), { s, players } = await start(night), host = night.ids[0]!
    await tap(night, 0, 'got'); await tap(night, 1, 'foul'); await tap(night, 2, 'got')
    const { phase } = await until(night, 'act.recap'), fix = (word: number, got: boolean, by = host) => send(night, by, 'fix', { turn: s.cast.n, word, got })
    expect((await load(night)).s.log).toEqual(['got', 'foul', 'got', 'no'])
    expect((await see(night, host)).earned).toBe(null)
    night.t = phase.endsAt! - 500
    const guest = players.find(p => !p.host)!.id
    expect((await fix(1, true, guest)).result).toBe('closed')
    expect((await fix(1, true)).result).toBe('ok')
    expect((await fix(1, true)).message).toBe('Already counted.')
    expect((await fix(3, true)).result).toBe('ok')
    // the screen stays long enough to see it
    expect((await load(night)).phase.endsAt).toBe(night.t + 3500)
    expect((await tvSees(night)).data.got).toBe(4)
    await fix(0, false)
    await until(night, 'act.points')
    expect(lines(night).filter(a => a.reason === 'word' && a.player === s.cast.actor).map(a => a.key).sort()).toEqual([1, 2, 3].map(i => `act:${s.cast.n}:word${i}`))
    expect((await fix(2, false)).result).toBe('closed')
    expect((await see(night, s.cast.actor)).earned).toMatchObject([{ reason: 'word', times: 3, points: 150 }, { reason: 'actor', points: 50 }])
  })

  it('nothing guessed: the referee is thanked, the actor gets nothing', async () => {
    const night = await open(12), { s } = await start(night)
    await until(night, 'act.points')
    expect(lines(night).map(a => [a.reason, a.player])).toEqual([['referee', s.cast.ref]])
    expect((await see(night, s.cast.actor)).data.result.mood).toBe('wrong')
  })

  it('a skipped turn pays nothing, can be brought back, and its words are not used again', async () => {
    const night = await open(12), { s, phase } = await start(night)
    await tap(night, 0, 'got')
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    const x = await load(night)
    expect([x.phase.kind, x.s.cast.n, lines(night).length]).toEqual(['act.ready', 1, 0])
    expect(x.l.state.used.act).toEqual(s.words.slice(0, 2))
    night.t += 2000
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    const back = await load(night)
    expect([back.phase.kind, back.s.cast.n, back.s.log.length]).toEqual(['act.turn', 0, 1])
    expect(back.phase.id).not.toBe(phase.id)
    expect((await tap(night, 1, 'got')).result).toBe('ok')
  })

  it('ending the game early still pays the counted turn and gives the trophy to a team', async () => {
    const night = await open(12), { s } = await start(night)
    await tap(night, 0, 'got'); await tap(night, 1, 'got')
    await until(night, 'act.recap')
    await night.svc.host({ pass: night.tv, cmd: { c: 'endgame' } })
    const l = await night.state(), res = l.state.results.at(-1)!
    expect(l.state.phase.kind).toBe('winners')
    expect(res.teamScore![s.cast.team]).toBe(2)
    expect(res.topPlayers.sort()).toEqual(l.players.filter(p => p.team === s.cast.team).map(p => p.id).sort())
    expect(res.points[s.cast.actor]).toBe(150)
  })

  it('a reload in the middle of a turn finds everything as it was', async () => {
    const night = await open(12), { s } = await start(night)
    await tap(night, 0, 'got'); await tap(night, 1, 'skip')
    const v = await see(night, s.cast.ref!)
    expect([v.data.role, v.data.log, v.data.skips, v.data.cards.length]).toEqual(['ref', ['got', 'skip'], 2, s.words.length])
    expect((await see(night, s.cast.actor)).data.words[0].i).toBe(2)
  })

  it("the referee's phone runs ahead of the network and never counts a tap twice", () => {
    const log: Hit[] = ['got', 'skip'], hit = (word: number, h: Hit = 'got'): Tap => ({ key: 'ref', word, hit: h }), undo = (word: number): Tap => ({ key: 'undo', word })
    // two taps still on their way show at once
    expect(apply(log, [hit(2), hit(3, 'foul')])).toEqual(['got', 'skip', 'got', 'foul'])
    // the first has arrived but its answer has not: still one word
    expect(apply([...log, 'got'], [hit(2), hit(3, 'foul')])).toEqual(['got', 'skip', 'got', 'foul'])
    // undo, before and after the server heard of it
    expect(apply(log, [hit(2), undo(2)])).toEqual(log)
    expect(apply([...log, 'got'], [undo(2)])).toEqual(log)
    expect(apply(log, [undo(2)])).toEqual(log)
    // taken back and judged again
    expect(apply([...log, 'got'], [undo(2), hit(2, 'foul')])).toEqual(['got', 'skip', 'foul'])
    // a refused tap: the queue is emptied, and the server's list is what counts
    expect(apply(log, [])).toEqual(log)
  })
})

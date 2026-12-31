import { describe, expect, it } from 'vitest'
import { BLUFFS, PRACTICE_BLUFF } from '@/content/bluff'
import { isBlank, isTruth, MAX, same, shout, tidy } from '@/engine/games/bluff/answers'
import type { BluffState } from '@/engine/games/bluff/engine'
import { revealPlan } from '@/engine/games/bluff/reveal'
import type { PhoneView, TvView } from '@/engine/show'
import { GAME_ORDER, type Award } from '@/engine/types'
import { isRude } from '@/server/text'
import { Night } from './night'

const fact = (id: string) => BLUFFS.find(f => f.id === id)!
const sent = new WeakMap<Night, { who: string; kind: string; round: string; key: string; value: unknown }[]>()

/** A party where only Bluff is played. Everything the guests send is written down, for our own count of the points. */
async function party(n: number, short = false) {
  const night = Night.memory()
  const v = await night.open()
  await night.join('Host', 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  for (const game of GAME_ORDER) if (game !== 'bluff') await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game, skip: true } })
  if (short) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: 'bluff', short: true } })
  const log: { who: string; kind: string; round: string; key: string; value: unknown }[] = []
  sent.set(night, log)
  const send = night.svc.send.bind(night.svc)
  night.svc.send = async b => {
    const { state } = await night.state()
    const r = await send(b)
    if (r.result === 'ok') log.push({ who: night.ids.find(id => night.pass[id] === b.pass)!, kind: state.phase.kind, round: (state.game as BluffState | null)?.facts?.[(state.game as BluffState).i] ?? '', key: b.key, value: r.saved ?? b.value })
    return r
  }
  return night
}
const game = async (night: Night) => (await night.state()).state.game as BluffState
const phase = async (night: Night) => (await night.state()).state.phase
const lines = (night: Night) => [...(night.store as unknown as { rooms: Map<string, { awards: Map<string, Award> }> }).rooms.get(night.code)!.awards.values()]
const phone = async (night: Night, id: string) => (await night.svc.hello(night.pass[id]!)) as unknown as { view: PhoneView & { data: any }; live: any }
const tv = async (night: Night) => ((await night.svc.hello(night.tv)).view as TvView & { data: any })
/** first real writing screen, past the practice round */
async function toWrite(n: number) {
  const night = await party(n)
  for (let i = 0; i < 30; i++) { const p = await night.step(); if (p.kind === 'bluff.write' && !p.practice) { night.t = p.opensAt + 500; await night.keepAlive(); return night } }
  throw new Error('never got there')
}
const teamMates = async (night: Night) => { const l = await night.state(); return l.state.teams.map((_, t) => l.players.filter(p => p.team === t).map(p => p.id)) }
async function say(night: Night, id: string, key: string, value: unknown) {
  night.t += 40
  return night.svc.send({ pass: night.pass[id]!, phaseId: (await phase(night)).id, key, value, at: night.t })
}
/** the timer runs out */
async function timeUp(night: Night) {
  const p = await phase(night)
  night.t = Math.max(night.t, p.closesAt!) + 60
  await night.keepAlive()
  await night.svc.advance({ pass: night.tv, phaseId: p.id })
  const q = await phase(night)
  night.t = Math.max(night.t, q.opensAt + 100)
  await night.keepAlive()
  return q.kind
}

describe('is it the truth, is it the same lie', () => {
  const garlic = { truth: 'garlic', accept: ['raw garlic'] }, hamster = { truth: 'hamster', accept: [] }
  it('ignores capitals, punctuation, articles, accents and a final s', () => {
    for (const t of ['Garlic', ' the GARLIC!! ', 'garlics', 'gárlic', 'Raw  garlic.', 'some garlic']) expect(isTruth(garlic, t), t).toBe(true)
    expect(isTruth(fact('welsh-sign'), 'Out of Office Reply')).toBe(true)
    expect(isTruth(fact('colombia-midnight'), 'their empty suitcases')).toBe(true)
    expect(same('tooth brush', 'Toothbrushes')).toBe(false)
    expect(same('tooth brush', 'a toothbrush')).toBe(true)
  })
  it('forgives one slip in a long word, never in a short one, and never in the first letter', () => {
    for (const t of ['hampster', 'hamstar', 'hamsterr', 'hasmter', 'hamster']) expect(isTruth(hamster, t), t).toBe(true)
    for (const t of ['gamster', 'hamburger', 'hmaster s', 'monster', 'hampstar']) expect(isTruth(hamster, t), t).toBe(false)
    expect(isTruth(garlic, 'garlec')).toBe(false)
    expect(same('cat', 'car')).toBe(false)
    expect(same('', '')).toBe(false)
  })
  it('makes every answer look alike', () => {
    expect(tidy('  "a lion."  ')).toBe('a lion')
    expect(tidy('cold fries 🍟!!!')).toBe('cold fries')
    expect(tidy('(a lion)')).toBe('a lion')
    expect(tidy('a lion (big)')).toBe('a lion (big)')
    expect(shout("grandma's slippers…")).toBe("GRANDMA'S SLIPPERS")
    expect(shout('x'.repeat(80)).length).toBe(MAX)
    expect(isBlank(tidy('the')) && isBlank(tidy('?!')) && isBlank(tidy('🍟'))).toBe(true)
    expect(isBlank(tidy('ثوم'))).toBe(false)
  })
  it('every fact has enough fakes, one gap, and nothing that is secretly the truth', () => {
    for (const f of [PRACTICE_BLUFF, ...BLUFFS]) {
      expect(f.text.split('____').length, f.id).toBe(2)
      expect(shout(f.truth).length).toBe(f.truth.length)
      expect(f.fakes.length, f.id).toBeGreaterThanOrEqual(6)
      for (const [i, k] of f.fakes.entries()) {
        expect(isTruth(f, k), `${f.id}: ${k}`).toBe(false)
        expect(k.length).toBeLessThanOrEqual(MAX)
        expect(isRude(k)).toBe(false)
        expect(f.fakes.slice(i + 1).some(o => same(o, k)), `${f.id}: ${k}`).toBe(false)
      }
    }
    expect(new Set([PRACTICE_BLUFF, ...BLUFFS].map(f => f.id)).size).toBe(BLUFFS.length + 1)
  })
})

describe('the order in which the ice cracks', () => {
  const slab = (id: string, n: number, truth = false) => ({ id, n, truth })
  it('empty slabs first and together, the best lie last, the truth is what is left', () => {
    const p = revealPlan([slab('a', 4), slab('t', 3, true), slab('b', 0), slab('c', 9), slab('d', 0), slab('e', 1)], 4000)
    expect(p.cracks.map(c => c.ids)).toEqual([['b', 'd'], ['e'], ['a'], ['c']])
    expect(p.truthAt).toBeGreaterThan(p.cracks.at(-1)!.at)
    expect(p.cracks.every((c, i) => !i || c.at > p.cracks[i - 1]!.at)).toBe(true)
  })
  it('never drags on', () => {
    for (let n = 0; n <= 6; n++) for (let e = 0; e <= 6 - n; e++) {
      const p = revealPlan([slab('t', 1, true), ...Array.from({ length: n }, (_, i) => slab(`n${i}`, i + 1)), ...Array.from({ length: e }, (_, i) => slab(`e${i}`, 0))], 6000)
      expect(p.ms).toBeLessThanOrEqual(22_200)
      expect(p.ms - p.truthAt).toBeGreaterThanOrEqual(4500)
    }
  })
})

describe('one round, step by step', () => {
  it('pays the truth 100, the best lie 100 for its whole team, a working lie 50, and its writer 50 more', async () => {
    const night = await toWrite(18)
    const [a, b, c] = (await teamMates(night)) as [string[], string[], string[]]
    await say(night, a[0]!, 'a', 'purple sandwiches')
    await say(night, b[0]!, 'a', 'Seven lazy uncles.')
    await say(night, c[0]!, 'a', 'a wet blanket')
    // one idea at most in every team: nothing to vote on
    expect(await timeUp(night)).toBe('bluff.pick')
    const { options } = await game(night)
    expect(options.length).toBe(4)
    const id = (t: string) => options.find(o => o.text === t)!.id, truth = options.find(o => o.truth)!.id
    // three believe team A, one believes team B, nobody believes team C, two find the truth
    for (const w of [b[0]!, b[1]!, c[0]!]) expect((await say(night, w, 'a', id('PURPLE SANDWICHES'))).result).toBe('ok')
    await say(night, a[1]!, 'a', id('SEVEN LAZY UNCLES'))
    for (const w of [a[0]!, c[1]!]) await say(night, w, 'a', truth)
    expect(await timeUp(night)).toBe('bluff.reveal')
    const want: Record<string, number> = Object.fromEntries(night.ids.map(i => [i, 0]))
    for (const p of a) want[p]! += 100
    want[a[0]!]! += 50 + 100
    for (const p of b) want[p]! += 50
    want[b[0]!]! += 50
    want[c[1]!]! += 100
    const got: Record<string, number> = Object.fromEntries(night.ids.map(i => [i, 0]))
    for (const x of lines(night)) got[x.player]! += x.points
    expect(got).toEqual(want)
    expect(lines(night).filter(x => x.reason === 'bitten').map(x => x.player).sort()).toEqual([b[0]!, b[1]!, c[0]!, a[1]!].sort())
    const { notes } = (await night.state()).state
    expect(notes).toEqual([
      { game: 'bluff', kind: 'lie', players: [a[0]], n: 3, text: 'PURPLE SANDWICHES', id: (await game(night)).facts[0] },
      { game: 'bluff', kind: 'lie', players: [b[0]], n: 1, text: 'SEVEN LAZY UNCLES', id: (await game(night)).facts[0] },
    ].sort((x, y) => options.findIndex(o => o.text === x.text) - options.findIndex(o => o.text === y.text)))
    const mood = async (w: string) => (await phone(night, w)).view.data.result
    expect((await mood(a[2]!)).mood).toBe('star')
    expect((await mood(c[1]!)).mood).toBe('right')
    expect(await mood(c[0]!)).toMatchObject({ mood: 'fooled', line: expect.stringContaining("Host's team".replace('Host', (await night.state()).players.find(p => p.id === a[0])!.name)) })
    expect((await mood(c[2]!)).mood).toBe('wrong')
  })

  it('takes a typed truth without a word, keeps it out of the lies, and pays it once', async () => {
    const night = await toWrite(12)
    const [a, b] = (await teamMates(night)) as [string[], string[]]
    const f = fact((await game(night)).facts[0]!)
    const r = await say(night, a[0]!, 'a', `${f.truth.toUpperCase()}!`)
    expect(r.result).toBe('ok')
    expect(r.message).toBeUndefined()
    await say(night, a[1]!, 'a', 'grumpy penguins')
    // her own phone shows it like any idea; the rest of the team never sees it, or everybody would know
    expect((await phone(night, a[0]!)).live.ideas.map((i: any) => i.id).sort()).toEqual([a[0], a[1]].sort())
    expect((await phone(night, a[2]!)).live.ideas.map((i: any) => i.id)).toEqual([a[1]])
    expect((await say(night, a[2]!, 'like', a[0])).result).toBe('refused')
    await say(night, b[0]!, 'a', 'tiny umbrellas')
    expect(await timeUp(night)).toBe('bluff.pick')
    const g = await game(night)
    expect(g.options.filter(o => isTruth(f, o.text)).length).toBe(1)
    expect(g.options.find(o => o.teams.includes(0))!.text).toBe('GRUMPY PENGUINS')
    await say(night, a[0]!, 'a', g.options.find(o => o.truth)!.id)
    await timeUp(night)
    const mine = lines(night).filter(x => x.player === a[0])
    expect(mine.map(x => x.reason).sort()).toEqual(['truth', 'wrotetruth'])
    expect((await tv(night)).data.wrote).toEqual([a[0]])
    expect((await phone(night, a[0]!)).view.data.result.title).toBe('You wrote the truth!')
    expect((await phone(night, a[0]!)).view.earned!.reduce((s, e) => s + e.points, 0)).toBe(100)
  })

  it('shows the same lie from two teams once, and pays both', async () => {
    const night = await toWrite(18)
    const [a, b, c] = (await teamMates(night)) as [string[], string[], string[]]
    await say(night, a[0]!, 'a', 'the angry goats')
    await say(night, b[1]!, 'a', 'Angry goat')
    await timeUp(night)
    const g = await game(night), shared = g.options.find(o => o.teams.length === 2)!
    expect(shared.teams).toEqual([0, 1])
    expect(g.options.length).toBe(4)
    expect((await say(night, a[2]!, 'a', shared.id)).result).toBe('refused')
    expect((await say(night, b[2]!, 'a', shared.id)).result).toBe('refused')
    await say(night, c[0]!, 'a', shared.id)
    await timeUp(night)
    const paid = lines(night).filter(x => x.reason === 'bestlie').map(x => x.player).sort()
    expect(paid).toEqual([...a, ...b].sort())
    expect(lines(night).filter(x => x.reason === 'writer').map(x => x.player).sort()).toEqual([a[0], b[1]].sort())
    expect((await phone(night, c[0]!)).view.data.result.line).toContain('Two teams made that up')
  })

  it("uses the game's own fakes when nobody writes, and pays nobody for them", async () => {
    const night = await toWrite(36)
    expect(await timeUp(night)).toBe('bluff.pick')
    const g = await game(night)
    expect(g.options.length).toBe(7)
    const fake = g.options.find(o => !o.truth)!
    await say(night, night.ids[3]!, 'a', fake.id)
    await timeUp(night)
    expect(lines(night).filter(x => x.points > 0)).toEqual([])
    expect((await phone(night, night.ids[3]!)).view.data.result.line).toContain('The game made that up')
    expect((await night.state()).state.notes).toEqual([])
  })

  it('goes on when nobody picks anything', async () => {
    const night = await toWrite(7)
    await say(night, night.ids[0]!, 'a', 'wet socks')
    await timeUp(night)
    expect(await timeUp(night)).toBe('bluff.reveal')
    const d = (await tv(night)).data
    expect(d.plan.cracks.length).toBe(1)
    expect((await night.state()).state.earned).toEqual({})
    expect(await timeUp(night)).toBe('bluff.write')
  })

  it('lets a team choose: most likes win, then the earliest idea; likes from the writing screen still count', async () => {
    const night = await toWrite(12)
    const [a, b] = (await teamMates(night)) as [string[], string[]]
    await say(night, a[0]!, 'a', 'first idea')
    await say(night, a[1]!, 'a', 'second idea')
    await say(night, a[2]!, 'a', 'third idea')
    await say(night, a[3]!, 'a', 'Second idea!')
    await say(night, b[0]!, 'a', 'one thing')
    await say(night, b[1]!, 'a', 'other thing')
    expect((await say(night, a[0]!, 'like', a[0])).result).toBe('refused')
    expect((await say(night, b[2]!, 'like', a[0])).result).toBe('refused')
    await say(night, a[4]!, 'like', a[2])
    expect((await phone(night, a[5]!)).live.ideas.map((i: any) => [i.text, i.likes.length, i.by.length])).toEqual([['first idea', 0, 1], ['second idea', 0, 2], ['third idea', 1, 1]])
    // taking a like back
    await say(night, a[5]!, 'like', a[2]); await say(night, a[5]!, 'like', null)
    expect(await timeUp(night)).toBe('bluff.vote')
    const v = await phone(night, a[4]!)
    expect(v.view.data.ideas.find((i: any) => i.id === a[2]).likes).toEqual([a[4]])
    expect((await say(night, a[0]!, 'a', a[3])).result).toBe('ok')
    expect((await say(night, a[5]!, 'a', a[1])).result).toBe('ok')
    expect(await timeUp(night)).toBe('bluff.pick')
    const { options } = await game(night)
    expect(options.find(o => o.teams.includes(0))).toMatchObject({ text: 'SECOND IDEA', by: [a[1], a[3]] })
    expect(options.find(o => o.teams.includes(1))).toMatchObject({ text: 'ONE THING', by: [b[0]] })
  })

  it('an idea can be changed until the time is up, and only the last version counts', async () => {
    const night = await toWrite(6)
    await say(night, night.ids[1]!, 'a', 'old socks')
    await say(night, night.ids[1]!, 'a', 'new socks')
    const p = await phase(night)
    // the draft that a phone sends by itself at zero still makes it
    night.t = p.endsAt! + 900
    expect((await night.svc.send({ pass: night.pass[night.ids[2]!]!, phaseId: p.id, key: 'a', value: 'late thought', at: night.t })).result).toBe('ok')
    await timeUp(night)
    const texts = (await game(night)).ideas.map(i => i.text)
    expect(texts.sort()).toEqual(['late thought', 'new socks'])
  })

  it('refuses rude and empty ideas kindly, and your own team\'s lie', async () => {
    const night = await toWrite(8)
    expect(await say(night, night.ids[1]!, 'a', 'holy shit')).toMatchObject({ result: 'refused', message: expect.stringContaining('family-friendly') })
    expect((await say(night, night.ids[1]!, 'a', ' ... ')).result).toBe('refused')
    expect((await say(night, night.ids[1]!, 'a', 'the')).result).toBe('refused')
    await say(night, night.ids[1]!, 'a', 'a jealous camel')
    await timeUp(night)
    const g = await game(night), mine = g.options.find(o => o.text === 'A JEALOUS CAMEL')!
    expect((await phone(night, night.ids[1]!)).view.data.options.find((o: any) => o.id === mine.id).mine).toBe(true)
    expect(await say(night, night.ids[1]!, 'a', mine.id)).toMatchObject({ result: 'refused' })
    // a double tap keeps the first answer
    const [x, y] = g.options.filter(o => o !== mine)
    expect((await say(night, night.ids[1]!, 'a', x!.id)).saved).toBe(x!.id)
    expect((await say(night, night.ids[1]!, 'a', y!.id)).saved).toBe(x!.id)
  })

  it('someone who sits out the writing is still waited for when it is time to pick', async () => {
    const night = await toWrite(12)
    const before = (await night.state()).state.missed, quiet = night.ids.slice(1).find(id => !before[id])!
    for (const id of night.ids) if (id !== quiet) await say(night, id, 'a', `idea of ${id}`)
    expect(await timeUp(night)).toBe('bluff.vote')
    expect((await night.state()).state.missed[quiet]).toBe(1)
    await timeUp(night)
    const l = await night.state()
    expect(l.state.missed[quiet]).toBe(1)
    for (const id of night.ids) if (id !== quiet) await say(night, id, 'a', (await game(night)).options.find(o => o.truth)!.id)
    expect((await phase(night)).kind).toBe('bluff.pick')
    await say(night, quiet, 'a', (await game(night)).options.find(o => o.truth)!.id)
    expect((await phase(night)).kind).toBe('bluff.reveal')
  })

  it('a skip before the reveal pays nobody, and undo brings the slabs back', async () => {
    const night = await toWrite(9)
    await say(night, night.ids[1]!, 'a', 'a jealous camel')
    await timeUp(night)
    const before = await game(night)
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    expect((await game(night)).i).toBe(1)
    expect(lines(night)).toEqual([])
    night.t += 1500
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    expect((await game(night)).options).toEqual(before.options)
    expect((await phase(night)).kind).toBe('bluff.pick')
  })

  it('works when a team has left and when someone arrives in the middle', async () => {
    const night = await toWrite(12)
    const [a, b] = (await teamMates(night)) as [string[], string[]]
    for (const id of b) await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id } })
    const late = await night.join('Late Cousin')
    expect((await night.state()).players.find(p => p.id === late)!.team).toBe(1)
    await night.keepAlive([...a, late])
    expect((await say(night, late, 'a', 'missing luggage')).result).toBe('ok')
    await timeUp(night)
    expect((await game(night)).options.find(o => o.teams.includes(1))!.text).toBe('MISSING LUGGAGE')
  })
})

describe('whole games', () => {
  for (const n of [6, 12, 20, 33, 40, 60]) it(`every point can be explained, with ${n} people`, async () => {
    const night = await party(n)
    const log = sent.get(night)!
    const kinds: string[] = []
    const awards: { round: string; lines: Award[] }[] = []
    await night.playAll(night.ids, async kind => {
      const l = await night.state()
      if (!kind.startsWith('bluff.')) return
      kinds.push(kind)
      const g = l.state.game as BluffState, data = (await tv(night)).data, f = [PRACTICE_BLUFF, ...BLUFFS].find(f => f.id === g.facts[g.i])!
      if (kind === 'bluff.reveal') { awards.push({ round: f.id, lines: lines(night).filter(x => x.key.startsWith(`bluff:${f.id}:`)) }); return }
      // before the reveal nothing in the TV's or the phones' data says which one is true or who wrote what
      if (kind === 'bluff.pick') {
        const d = data
        expect(d.options.length).toBe(Math.max(4, l.state.teams.length + 1))
        for (const o of d.options) { expect(Object.keys(o).sort()).toEqual(['id', 'text']); expect(o.text.length).toBeLessThanOrEqual(MAX); expect(o.text).toBe(shout(o.text)) }
        for (const [i, o] of d.options.entries()) for (const q of d.options.slice(i + 1)) expect(same(o.text, q.text), `${o.text} / ${q.text}`).toBe(false)
        for (const id of night.ids.slice(0, 6)) for (const o of (await phone(night, id)).view.data.options) expect(Object.keys(o).sort()).toEqual(['id', 'mine', 'text'])
      }
      expect(Object.keys(data).filter(k => !['i', 'n', 'text', 'step', 'choosing', 'caught', 'options'].includes(k))).toEqual([])
      for (const id of night.ids.slice(0, 6)) expect(JSON.stringify((await phone(night, id)).view)).not.toContain('"truth"')
    })
    expect(kinds.filter(k => k === 'bluff.reveal').length).toBe(6)
    const players = (await night.state()).players, teams = (await night.state()).state.teams.length
    // our own count, from nothing but what the guests sent
    for (const { round, lines: got } of awards) {
      if (round === PRACTICE_BLUFF.id) { expect(got).toEqual([]); continue }
      const f = fact(round), mine = log.filter(x => x.round === round), last = (kind: string, key: string) => new Map(mine.filter(x => x.kind === kind && x.key === key).map(x => [x.who, x.value as string]))
      const wrote = last('bluff.write', 'a'), likes = new Map([...last('bluff.write', 'like'), ...last('bluff.vote', 'a')])
      const lies: { text: string; teams: number[]; by: string[] }[] = []
      for (let t = 0; t < teams; t++) {
        const order = mine.filter(x => x.kind === 'bluff.write' && x.key === 'a' && players.find(p => p.id === x.who)!.team === t && !isTruth(f, wrote.get(x.who)!))
        const best = order.map(x => ({ text: wrote.get(x.who)!, by: order.filter(y => same(wrote.get(y.who)!, wrote.get(x.who)!)).map(y => y.who) })).map(x => ({ ...x, n: [...likes].filter(([v, w]) => x.by.includes(w) && !x.by.includes(v)).length }))
        const top = best.filter(b => b.n === Math.max(...best.map(b => b.n)))[0]
        if (!top) continue
        const twin = lies.find(l => same(l.text, top.text))
        if (twin) { twin.teams.push(t); twin.by.push(...top.by) } else lies.push({ text: shout(top.text), teams: [t], by: top.by })
      }
      const g = JSON.parse(JSON.stringify(mine.filter(x => x.kind === 'bluff.pick')))
      const shown = seenOptions.get(`${n}|${round}`)!
      const picked = new Map(g.map((x: any) => [x.who, shown.find(o => o.id === x.value)!.text]))
      const fell = (text: string) => [...picked.values()].filter(t => t === text).length
      const top = Math.max(0, ...lies.map(l => fell(l.text)))
      const want: string[] = []
      for (const p of players) {
        if (picked.get(p.id) === shout(f.truth) || (wrote.has(p.id) && isTruth(f, wrote.get(p.id)!))) want.push(`${p.id} truth 100`)
        if (wrote.has(p.id) && isTruth(f, wrote.get(p.id)!)) want.push(`${p.id} wrotetruth 0`)
        if (picked.has(p.id) && picked.get(p.id) !== shout(f.truth)) want.push(`${p.id} bitten 0`)
        const own = lies.find(l => l.teams.includes(p.team!))
        if (own && fell(own.text)) want.push(`${p.id} ${fell(own.text) === top ? 'bestlie 100' : 'lie 50'}`)
        if (lies.some(l => l.by.includes(p.id) && fell(l.text))) want.push(`${p.id} writer 50`)
      }
      expect(got.map(a => `${a.player} ${a.reason} ${a.points}`).sort()).toEqual(want.sort())
    }
  })
  const seenOptions = new Map<string, { id: string; text: string }[]>()
  const push = Night.prototype.act
  Night.prototype.act = async function (this: Night, ids) {
    const l = await this.state()
    if (l.state.phase.kind === 'bluff.pick') { const g = l.state.game as BluffState; seenOptions.set(`${this.ids.length}|${g.facts[g.i]}`, ((await this.svc.hello(this.tv)).view as any).data.options) }
    return push.call(this, ids)
  }

  it('the short version has three facts', async () => {
    const night = await party(10, true)
    let n = 0
    await night.playAll(night.ids, async k => { if (k === 'bluff.reveal' && !(await phase(night)).practice) n++ })
    expect(n).toBe(3)
  })
})

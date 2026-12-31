import { describe, expect, it } from 'vitest'
import { Night } from './night'
import { SCENES } from '@/content/doodle'
import { makeRng } from '@/engine/rng'
import { PRETEND, pretend } from '@/engine/games/doodle/pretend'
import { decode, encode, MAX_BYTES, penMs, thin, usable, type Stroke } from '@/engine/games/doodle/strokes'
import type { DoodleState, Paper } from '@/engine/games/doodle/engine'
import type { PhoneView, TvView } from '@/engine/show'

const party = async (n: number, only = true) => {
  const night = Night.memory()
  const v = await night.open()
  await night.join('Host', 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`)
  if (only) for (const game of ['likely', 'imposter', 'clash', 'who', 'act', 'bluff']) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: game as any, skip: true } })
  return night
}
const game = async (night: Night) => (await night.state()).state.game as DoodleState
const phone = async (night: Night, id: string) => (await night.svc.hello(night.pass[id]!)).view as PhoneView
const tv = async (night: Night) => (await night.svc.hello(night.tv)).view as TvView
const send = async (night: Night, id: string, key: string, value: unknown) => night.svc.send({ pass: night.pass[id]!, phaseId: (await night.state()).state.phase.id, key, value, at: night.t })
const scribble = (n = 5) => ({ body: encode(Array.from({ length: n }, (_, i) => ({ c: 0, b: 0, t: i * 900, p: [100, 100 + i * 50, 0, 800, 120 + i * 50, 700] }))), n, ms: n * 700 })
/** plays with pretend guests until this screen of the real game (or the practice) is on */
const until = async (night: Night, kind: string, o: { practice?: boolean; round?: number; ids?: string[] } = {}) => {
  for (let i = 0; i < 80; i++) {
    const { phase } = (await night.state()).state
    if (phase.kind === kind && phase.practice === !!o.practice && (!o.round || (await game(night)).round === o.round)) return phase
    await night.step(o.ids)
  }
  throw new Error(`never reached ${kind}`)
}
/** the current screen runs out of time; nobody does anything any more */
const over = async (night: Night, ids = night.ids) => {
  const { phase } = (await night.state()).state
  night.t = Math.max(night.t, phase.closesAt!) + 60
  await night.keepAlive(ids)
  await night.svc.advance({ pass: night.tv, phaseId: phase.id })
  return (await night.state()).state.phase
}
const open = async (night: Night, ms = 1000) => { night.t = Math.max(night.t, (await night.state()).state.phase.opensAt + ms); await night.keepAlive() }
type Line = { game: string; key: string; player: string; points: number; reason: string }
const book = (night: Night): Line[] => [...(night.store as any).rooms.get(night.code).awards.values()]

describe('the drawing format', () => {
  it('thins points, keeps the time and the ends', () => {
    const line = Array.from({ length: 100 }, (_, i) => [i * 5, i * 5, i ? 10 : 0]).flat()
    expect(thin(line, 1.4)).toEqual([0, 0, 0, 495, 495, 990])
    const loop = Array.from({ length: 60 }, (_, i) => [500 + 200 * Math.cos((i / 59) * 6.283), 500 + 200 * Math.sin((i / 59) * 6.283), 16]).flat()
    expect(thin(loop, 1.4).length).toBeGreaterThan(30)
    expect(thin([5, 5, 0], 2)).toEqual([5, 5, 0])
  })
  it('stays under the limit however much somebody scribbles', () => {
    const r = makeRng(1)
    const mad = (strokes: number, points: number): Stroke[] => Array.from({ length: strokes }, (_, i) => ({ c: i % 8, b: i % 2, t: i * 30, p: Array.from({ length: points }, () => [r.int(1000), r.int(1250), 16]).flat() }))
    for (const s of [mad(5000, 1), mad(1, 30_000), mad(300, 60)]) { const body = encode(s); expect(body.length).toBeLessThan(MAX_BYTES); expect(body.length).toBeLessThan(60_000); expect(decode(body).length).toBeGreaterThan(0) }
  })
  it('survives rubbish', () => {
    for (const x of ['', '{', 'null', '{"s":3}', '{"s":[null,{"p":[1]},{"p":[1,2,"x"]},{"c":99,"b":9,"p":[1,2,3,4]}]}', null, 7]) expect(Array.isArray(decode(x))).toBe(true)
    expect(decode('{"s":[{"c":99,"b":9,"p":[1,2,3,4]}]}')).toEqual([{ c: 0, b: 0, t: 0, p: [1, 2, 3] }])
  })
  it('pretend drawings are real ones, and there are enough of them', () => {
    let n = 0
    for (const kind of ['cat', 'portrait', 'scene'] as const) PRETEND[kind].forEach((_, i) => {
      n++
      const d = pretend(kind, makeRng(kind, i), i), s = decode(d.body)
      expect(s.length).toBe(d.n); expect(usable(d)).toBe(true); expect(d.ms).toBe(penMs(s)); expect(d.body.length).toBeLessThan(12_000)
      for (const q of s) for (let k = 0; k < q.p.length; k += 3) { expect(q.p[k]).toBeGreaterThanOrEqual(0); expect(q.p[k]).toBeLessThanOrEqual(1000); expect(q.p[k + 1]).toBeLessThanOrEqual(1250) }
    })
    expect(n).toBeGreaterThanOrEqual(12)
  })
})

describe('Doodle Disaster', () => {
  for (const n of [6, 7, 20, 33, 40, 60]) it(`plays from practice to the gift with ${n} people, and pays by the rules`, async () => {
    const night = await party(n)
    const pay: Record<string, number> = {}, add = (id: string, x: number) => (pay[id] = (pay[id] ?? 0) + x)
    const kinds: string[] = []
    let seen: { by: string; team: number | null }[] = []
    for (let i = 0; i < 80; i++) {
      const before = await night.state(), s0 = before.state.game as DoodleState, k0 = before.state.phase.kind
      const p = await night.step(), l = await night.state(), s = l.state.game as DoodleState
      kinds.push(`${p.kind}${p.practice ? '*' : ''}`)
      if (p.kind === 'winners') break
      if (!p.kind.startsWith('doodle.') || p.practice) continue
      if (p.kind === 'doodle.draw' && s.round === 1) {
        expect(new Set(s.papers.map(q => q.what)).size).toBe(n)
        for (const q of s.papers) if (l.players.find(x => x.id === q.by)!.gen === 'kids') expect(SCENES.find(x => x.id === q.what)!.kids).toBe(true)
      }
      if (p.kind === 'doodle.draw' && s.round === 2) {
        // everybody draws one other person and is drawn once
        expect(new Set(s.papers.map(q => q.by)).size).toBe(n)
        expect(new Set(s.papers.map(q => q.what)).size).toBe(n)
        expect(s.papers.every(q => q.by !== q.what)).toBe(true)
        seen = []
      }
      if (p.kind.startsWith('doodle.')) expect(new Set(s.papers.map(q => q.id)).size).toBe(s.papers.length)
      if (p.kind === 'doodle.reveal' && k0 === 'doodle.guess') {
        const q = s.papers.find(x => x.id === s.shown[s.i])!, g = Object.entries(s.guesses)
        expect(q.n >= 3 || q.ms >= 2000).toBe(true)
        expect(g.some(([id]) => id === q.by)).toBe(false)
        const hits = g.filter(([, v]) => v === s0.right)
        hits.forEach(([id]) => add(id, 100))
        if (g.length >= 3 && hits.length >= g.length / 2) add(q.by, 100)
        seen.push({ by: q.by, team: l.players.find(x => x.id === q.by)!.team })
      }
      if (p.kind === 'doodle.vote') {
        expect(new Set(seen.map(x => x.by)).size).toBe(seen.length)
        // featured artists come from as many teams as possible
        const teams = new Set(s.papers.filter(q => q.n >= 3).map(q => l.players.find(x => x.id === q.by)!.team)).size
        expect(new Set(seen.map(x => x.team)).size).toBe(Math.min(teams, seen.length))
      }
      if (p.kind === 'doodle.crown') {
        const count: Record<string, number> = {}
        for (const [voter, id] of Object.entries(s.votes)) { expect(s.papers.find(q => q.id === id)!.by).not.toBe(voter); count[id] = (count[id] ?? 0) + 1 }
        const top = Math.max(0, ...Object.values(count))
        for (const id in count) if (count[id] === top && top >= 2) add(s.papers.find(q => q.id === id)!.by, 100)
      }
    }
    const short = kinds.filter(k => k === 'doodle.guess').length
    expect(kinds.slice(0, 12)).toContain('doodle.draw*')
    expect(kinds).toContain('doodle.cats*')
    expect(kinds.filter(k => k.endsWith('*'))).toEqual(['doodle.draw*', 'doodle.cats*'])
    expect(short).toBeGreaterThanOrEqual(n >= 10 ? 6 : 4)
    expect(kinds.filter(k => k === 'doodle.vote').length).toBe(2)
    expect(kinds.at(-2)).toBe('doodle.gift')
    const mine: Record<string, number> = {}
    for (const a of book(night)) { expect(a.game).toBe('doodle'); expect(a.points).toBe(100); mine[a.player] = (mine[a.player] ?? 0) + a.points }
    expect(mine).toEqual(pay)
  })

  it('never tells the TV or anyone else the answer or the artist before the reveal', async () => {
    const night = await party(9)
    for (const round of [1, 2]) {
      await until(night, 'doodle.draw', { round })
      const s = await game(night)
      const wall = JSON.stringify(await tv(night))
      for (const p of s.papers) { expect(wall).not.toContain(p.id); if (round === 1) expect(wall).not.toContain(SCENES.find(x => x.id === p.what)!.prompt) }
      for (const id of night.ids) {
        const text = JSON.stringify((await phone(night, id)).data), mine = s.papers.find(p => p.by === id)!
        expect(text).toContain(mine.id)
        for (const p of s.papers) if (p !== mine) expect(text).not.toContain(p.id)
      }
      await until(night, 'doodle.guess', { round })
      const g = await game(night), p = g.papers.find(q => q.id === g.shown[0])!
      expect((await tv(night)).data).toEqual({ step: 'guess', round, kind: round === 1 ? 'scene' : 'portrait', i: 0, n: g.shown.length, id: p.id, choices: g.choices })
      expect(g.choices.length).toBe(4); expect(new Set(g.choices).size).toBe(4)
      const guesser = night.ids.find(id => id !== p.by)!
      const d = (await phone(night, guesser)).data
      expect(Object.keys(d).sort()).toEqual(['choices', 'i', 'kind', 'n', 'people', 'round', 'step'])
      expect((await phone(night, p.by)).data).toMatchObject({ yours: true })
      await until(night, 'doodle.vote', { round })
      const v = JSON.stringify((await phone(night, guesser)).data.wall), t = JSON.stringify((await tv(night)).data)
      expect(v).not.toContain('"by"'); expect(t).not.toContain('"by"')
    }
  })

  it('the artist and the voter cannot cheat', async () => {
    const night = await party(8)
    await until(night, 'doodle.guess')
    await open(night)
    let s = await game(night)
    const by = s.papers.find(p => p.id === s.shown[0])!.by, other = night.ids.find(id => id !== by)!
    expect((await send(night, by, 'a', s.right)).result).toBe('refused')
    expect((await send(night, other, 'a', 9)).result).toBe('refused')
    expect((await send(night, other, 'a', 1)).saved).toBe(1)
    expect((await send(night, other, 'a', 2)).saved).toBe(1)
    await until(night, 'doodle.vote')
    await open(night)
    s = await game(night)
    const own = s.wall[0]!, artist = s.papers.find(p => p.id === own)!.by
    expect((await send(night, artist, 'a', own)).message).toContain('your own')
    expect((await send(night, artist, 'a', 'nonsense')).result).toBe('refused')
    expect((await send(night, artist, 'a', s.wall[1])).result).toBe('ok')
  })

  it('keeps a drawing on the shelf while it grows, collects it when the time is up, and never touches it again', async () => {
    const night = await party(6)
    await until(night, 'doodle.draw')
    const [a] = night.ids, id = (await game(night)).papers.find(p => p.by === a)!.id
    night.t = (await night.state()).state.phase.opensAt - 2000
    expect((await send(night, a!, 'draw', scribble())).result).toBe('early')
    await open(night, 4000)
    expect((await send(night, a!, 'draw', scribble(2))).result).toBe('ok')
    expect((await phone(night, a!)).mine).toEqual({ d: { n: 2, ms: 1400 } })
    expect(decode((await night.svc.media(id))!.body).length).toBe(2)
    await open(night, 8000)
    await send(night, a!, 'draw', scribble(6))
    const { phase } = (await night.state()).state
    night.t = phase.endsAt! + 1500
    expect((await send(night, a!, 'draw', scribble(7))).result).toBe('ok')
    await over(night)
    expect((await send(night, a!, 'draw', scribble(1))).result).toBe('closed')
    expect(decode((await night.svc.media(id))!.body).length).toBe(7)
    expect((await game(night)).papers.find(p => p.id === id)).toMatchObject({ n: 7, ms: 4900 })
    await expect(send(night, a!, 'draw', { body: 'x'.repeat(100), n: 1, ms: 1 })).resolves.toMatchObject({ result: 'closed' })
  })

  it('"I am done" ends the screen early, unless somebody went back to their drawing', async () => {
    const night = await party(6)
    await until(night, 'doodle.draw')
    await open(night, 9000)
    for (const id of night.ids) await send(night, id, 'draw', scribble())
    const [a, ...rest] = night.ids
    await send(night, a!, 'a', true); await send(night, a!, 'again', true)
    for (const id of rest) await send(night, id, 'a', true)
    expect((await night.state()).state.phase.kind).toBe('doodle.draw')
    night.t += 50_000; await night.keepAlive(); await night.svc.check({ pass: night.tv, v: 0 })
    expect((await night.state()).state.phase.kind).toBe('doodle.draw')
    await send(night, a!, 'again', false)
    await night.svc.check({ pass: night.tv, v: 0 })
    expect((await night.state()).state.phase.kind).toBe('doodle.guess')
  })

  it('nobody draws, nobody guesses, nobody votes: the show goes on', async () => {
    const night = await party(6)
    await until(night, 'doodle.draw')
    let p = await over(night)
    // nothing to show: straight to the portraits, then on to the winners
    expect(p.kind).toBe('doodle.draw'); expect((await game(night)).round).toBe(2)
    // two people doodle something, the others are only watching
    await open(night)
    const [a, b] = night.ids
    await send(night, a!, 'draw', scribble()); await send(night, b!, 'draw', { ...scribble(1), ms: 300 })
    p = await over(night)
    expect(p.kind).toBe('doodle.guess'); expect((await game(night)).shown.length).toBe(1)
    p = await over(night)
    expect(p.kind).toBe('doodle.reveal'); expect((await tv(night)).data).toMatchObject({ hits: 0, all: 0 })
    expect((await phone(night, night.ids[3]!)).earned).toEqual([])
    p = await over(night)
    // one drawing is not a vote
    expect(p.kind).toBe('doodle.gift')
    p = await over(night)
    expect(p.kind).toBe('winners')
    expect(book(night)).toEqual([])
  })

  it('a vote without two for the same drawing crowns nobody; a tie crowns both', async () => {
    for (const tie of [false, true]) {
      const night = await party(6)
      await until(night, 'doodle.vote')
      await open(night)
      const s = await game(night), by = (id: string) => s.papers.find(p => p.id === id)!.by
      const [x, y, z] = s.wall as [string, string, string]
      const want: Record<string, string> = {}
      if (tie) { const free = night.ids.filter(id => ![by(x), by(y)].includes(id)); want[free[0]!] = x; want[free[1]!] = x; want[free[2]!] = y; want[free[3]!] = y }
      else for (const [i, w] of [x, y, z].entries()) want[night.ids.filter(id => by(w) !== id && !want[id])[i % 2]!] = w
      for (const id in want) await send(night, id, 'a', want[id])
      const p = await over(night)
      expect(p.kind).toBe('doodle.crown')
      const crowned = (await tv(night)).data.winners as { id: string; votes: number }[]
      expect(crowned.map(w => w.id).sort()).toEqual(tie ? [x, y].sort() : [])
      expect(book(night).filter(l => l.reason === 'disaster').map(l => l.player).sort()).toEqual(tie ? [by(x), by(y)].sort() : [])
      const notes = (await night.state()).state.notes.filter(n => n.kind === 'disaster')
      expect(notes.length).toBe(tie ? 2 : 0)
      if (tie) expect(notes[0]).toMatchObject({ game: 'doodle', n: 2, id: expect.any(String), text: expect.any(String) })
    }
  })

  it('someone joining late gets paper at once: a scene, or the person nobody is drawing', async () => {
    const night = await party(8)
    await until(night, 'doodle.draw')
    await open(night, 6000)
    const late = await night.join('Late Cousin', 'kids')
    expect((await phone(night, late)).data.paper).toBe(null)
    expect((await send(night, late, 'draw', scribble())).result).toBe('closed')
    expect((await send(night, late, 'paper', true)).result).toBe('ok')
    const s = await game(night), mine = s.papers.at(-1)!
    expect(mine).toMatchObject({ by: late, kind: 'scene' })
    expect(s.papers.filter(p => p.what === mine.what || p.id === mine.id).length).toBe(1)
    expect((await send(night, late, 'paper', true)).result).toBe('refused')
    expect((await send(night, late, 'draw', scribble())).result).toBe('ok')
    // round 2: one artist's phone goes dark for good, so the latecomer draws the person they had
    await until(night, 'doodle.draw', { round: 2 })
    const s2 = await game(night), sleeper = night.ids.find(id => id !== late)!, left = s2.papers.find(p => p.by === sleeper)!.what
    night.t += 9500
    await night.keepAlive(night.ids.filter(id => id !== sleeper))
    const later = await night.join('Later Aunt', 'grownups')
    await send(night, later, 'paper', true)
    expect((await game(night)).papers.at(-1)).toMatchObject({ by: later, kind: 'portrait', what: left })
  })

  it('someone who is finished can draw the person nobody is drawing, and everyone here gets a portrait', async () => {
    const night = await party(8)
    await until(night, 'doodle.draw', { round: 2 })
    const s = await game(night), sleeper = night.ids[5]!, left = s.papers.find(p => p.by === sleeper)!.what, awake = night.ids.filter(id => id !== sleeper)
    await open(night, 500); night.t += 9000; await night.keepAlive(awake)
    const helper = awake.find(id => id !== left)!
    expect((await send(night, helper, 'paper', true)).result).toBe('refused')
    for (const id of awake) await send(night, id, 'draw', scribble())
    const r = await send(night, helper, 'a', true)
    expect(r.live).toMatchObject({ help: { id: left } })
    expect((await send(night, helper, 'paper', true)).result).toBe('ok')
    const second = (await game(night)).papers.at(-1)!
    expect(second).toMatchObject({ by: helper, what: left, extra: true })
    expect((await phone(night, helper)).data.paper).toMatchObject({ id: second.id, extra: true })
    night.t += 1000
    // the others being done doesn't cut the helper short
    for (const id of awake) await send(night, id, 'a', true)
    night.t += 40_000; await night.keepAlive(awake); await night.svc.check({ pass: night.tv, v: 0 })
    expect((await night.state()).state.phase.kind).toBe('doodle.draw')
    await send(night, helper, 'draw', scribble(4))
    await send(night, helper, 'again', false)
    await over(night, awake)
    const c = await game(night)
    expect(c.papers.filter(p => p.by === helper).map(p => p.n)).toEqual([5, 4])
    await until(night, 'doodle.gift', { ids: awake })
    expect(Object.keys((await game(night)).gifts).sort()).toEqual(night.ids.slice().sort())
    expect((await phone(night, left)).data.gift).toEqual({ id: second.id, by: helper })
  })

  it('gives everyone their own portrait and nobody else\'s, and remembers which are private', async () => {
    const night = await party(10)
    await until(night, 'doodle.gift')
    await open(night, 500)
    const s = await game(night)
    for (const id of night.ids) if (s.gifts[id]) {
      const v = await phone(night, id)
      expect(s.papers.find(p => p.id === (v.data.gift as any).id)!.what).toBe(id)
      expect(v.people.map(p => p.id).sort()).toEqual([id, (v.data.gift as any).by].sort())
    }
    const [a, b] = Object.keys(s.gifts)
    await send(night, a!, 'private', true); await send(night, b!, 'private', true); await send(night, b!, 'private', false)
    expect((await phone(night, a!)).mine).toEqual({ private: true })
    await over(night)
    const { notes } = (await night.state()).state
    expect(notes.filter(n => n.kind === 'private')).toEqual([{ game: 'doodle', kind: 'private', players: [a], n: 1, id: s.gifts[a!] }])
    // the keepsake page can tell what every drawing was
    for (const p of s.papers.filter(usable)) expect(notes.find(n => n.id === p.id && n.kind === 'portrait')).toMatchObject({ players: [p.by, p.what], n: p.n })
    const scenes = notes.filter(n => n.kind === 'scene')
    expect(scenes.length).toBeGreaterThan(2)
    for (const n of scenes) { expect(SCENES.map(x => x.prompt)).toContain(n.text); expect((await night.store.getMedia(n.id!))!.owner).toBe(n.players[0]) }
  })

  it('a portrait kept private stays private when the host ends the game on that screen', async () => {
    const night = await party(8)
    await until(night, 'doodle.gift')
    await open(night, 500)
    const s = await game(night), a = Object.keys(s.gifts)[0]!
    await send(night, a, 'private', true)
    await night.svc.host({ pass: night.tv, cmd: { c: 'endgame' } })
    expect((await night.state()).state.notes.filter(n => n.kind === 'private').map(n => n.id)).toEqual([s.gifts[a]])
  })

  it('a removed artist or model disappears from the show', async () => {
    const night = await party(7)
    await until(night, 'doodle.draw', { round: 2 })
    await open(night)
    for (const id of night.ids) await send(night, id, 'draw', scribble())
    const gone = night.ids[4]!
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: gone } })
    const rest = night.ids.filter(id => id !== gone)
    await over(night, rest)
    const s = await game(night), bad = s.papers.filter(p => p.by === gone || p.what === gone).map(p => p.id)
    expect(s.shown.some(id => bad.includes(id))).toBe(false)
    expect(s.shown.length).toBe(5)
    expect(s.choices).not.toContain(gone)
  })

  it('short night: three and three. Skip and undo bring the same drawing back', async () => {
    const night = await party(12)
    await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: 'doodle', short: true } })
    await until(night, 'doodle.guess')
    await open(night)
    const before = await game(night)
    expect(before.shown.length).toBe(3)
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    expect((await game(night)).i).toBe(1)
    expect(book(night)).toEqual([])
    night.t += 1000
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    expect(await game(night)).toEqual(before)
    await until(night, 'doodle.guess', { round: 2 })
    expect((await game(night)).shown.length).toBe(3)
  })

  it('a skipped drawing round can be undone, and the same paper is still there', async () => {
    const night = await party(6)
    await until(night, 'doodle.draw')
    await open(night)
    const [a] = night.ids, id = (await game(night)).papers.find(p => p.by === a)!.id
    await send(night, a!, 'draw', scribble())
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    expect((await game(night)).round).toBe(2)
    night.t += 1000
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    expect((await phone(night, a!)).data.paper).toMatchObject({ id })
    night.t += 5000
    expect((await send(night, a!, 'draw', scribble(6))).result).toBe('ok')
    expect(decode((await night.svc.media(id))!.body).length).toBe(6)
  })

  it('messages to phones stay small, and pretend guests in a rehearsal draw once', async () => {
    const night = Night.memory()
    await night.open(true)
    const host = await night.join('Host', 'grownups', (await tv(night)).hostKey!)
    for (const g of ['likely', 'imposter', 'clash', 'who', 'act', 'bluff']) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: g as any, skip: true } })
    await night.svc.host({ pass: night.tv, cmd: { c: 'bots', n: 40 } })
    await until(night, 'doodle.draw')
    const { phase } = (await night.state()).state
    let saved = 0
    const put = night.store.putMedia.bind(night.store)
    night.store.putMedia = async (...a) => { saved++; return put(...a) }
    for (let t = 0; t < 70_000; t += 5000) { night.t = phase.opensAt + t; await night.keepAlive([host]); await night.svc.bots({ pass: night.tv }) }
    expect(saved).toBeGreaterThan(30); expect(saved).toBeLessThanOrEqual(40)
    for (const kind of ['doodle.vote', 'doodle.gift']) {
      for (let i = 0; i < 30 && (await night.state()).state.phase.kind !== kind; i++) { const p = (await night.state()).state.phase; night.t = p.endsAt! - 10; await night.keepAlive([host]); await night.svc.bots({ pass: night.tv }); if ((await night.state()).state.phase.id === p.id) await over(night, [host]) }
      expect(JSON.stringify(await phone(night, host)).length).toBeLessThan(24_000)
    }
  })
})

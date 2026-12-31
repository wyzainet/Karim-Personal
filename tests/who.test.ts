import { describe, expect, it } from 'vitest'
import { SECRETS } from '@/content/secrets'
import type { PhoneView, TvView } from '@/engine/show'
import { ctx } from '@/engine/show'
import { who, type WhoState } from '@/engine/games/who/engine'
import { isUsable, leftoverAnswers, namesWriter, unused, usableAnswers } from '@/engine/games/who/answers'
import { PRACTICE, revealBeats, SUSPECTS } from '@/engine/games/who/words'
import type { GameCtx, Player, Sub } from '@/engine/types'
import { makeRng } from '@/engine/rng'
import { Night } from './night'

const Q = SECRETS.map(s => s.id)
/** Three different answers each, all of them good; nobody else writes the same. */
const three = (i: number) => [0, 1, 2].map(k => ({ q: Q[(i * 3 + k) % Q.length]!, a: `Number ${i} hides the spoons ${k}` }))

/** A night with only this game in the plan. `wrote` says who answered what in the lobby. */
async function party(n: number, wrote: (i: number) => { q: string; a: string }[] = three, rehearsal = false) {
  const night = Night.memory(), v = await night.open(rehearsal)
  for (let i = 0; i < n; i++) {
    const id = await night.join(i ? `P${i}` : 'Host', undefined, i ? undefined : v.hostKey!)
    await night.svc.profile({ pass: night.pass[id]!, secrets: wrote(i) })
  }
  for (const game of ['likely', 'imposter', 'clash', 'act', 'bluff', 'doodle'] as const) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game, skip: true } })
  return night
}
const until = async (night: Night, ok: (p: { kind: string; practice: boolean }) => boolean) => { for (let i = 0; i < 40; i++) { const p = await night.step([]); if (ok(p)) return (await night.state()) } throw new Error('never came') }
const toAsk = (night: Night) => until(night, p => p.kind === 'who.ask' && !p.practice)
const game = async (night: Night) => (await night.state()).state.game as WhoState
const say = (night: Night, id: string, value: unknown, phaseId: string) => night.svc.send({ pass: night.pass[id]!, phaseId, key: 'a', value, at: night.t })
const phone = async (night: Night, id: string) => (await night.svc.hello(night.pass[id]!)).view as PhoneView
const tv = async (night: Night) => (await night.svc.hello(night.tv)).view as TvView
/** The people answer; then the clock runs out if they weren't all in. */
async function round(night: Night, picks: Record<string, string>) {
  await night.keepAlive()
  const { phase } = (await night.state()).state
  night.t = phase.opensAt + 1000
  for (const [id, v] of Object.entries(picks)) await say(night, id, v, phase.id)
  if ((await night.state()).state.phase.id === phase.id) { night.t = phase.closesAt! + 60; await night.keepAlive(); await night.svc.advance({ pass: night.tv, phaseId: phase.id }) }
  return night.state()
}
const onward = async (night: Night) => { const { phase } = (await night.state()).state; night.t = phase.closesAt! + 60; await night.keepAlive(); await night.svc.advance({ pass: night.tv, phaseId: phase.id }) }

describe('which answers are good enough', () => {
  it('refuses non-answers in English, French and Lebanese', () => {
    for (const t of ['idk', 'IDK!!', 'idk lol', 'Nothing', 'nothing really', 'nothing at all', 'no', 'Nooooo', 'no no no', 'nope', 'ma ba3rif', 'Ma Ba3ref', 'mab3ref', 'maba3rif', 'ma3rafesh', 'ma3rafsh', 'walla ma ba3rif', 'test', 'Test test', 'testing', 'asdf', 'asdfgh', 'asdasd', 'qwerty', 'lkjh', '???', '...', '', '  ', 'a', 'ab', '12345', 'aaaaaa', 'haha', 'hahahaha lol', "I don't know", 'i dont know', 'no idea', 'wala shi', 'ma fi', 'je sais pas', 'ما بعرف', 'ولا شي', '😂😂😂', 'N/A', 'skip'])
      expect([t, isUsable(t, 'Rima')]).toEqual([t, false])
  })
  it('keeps short, odd and Lebanese answers that somebody can be recognised by', () => {
    for (const t of ['Why?', 'Later!', 'Yalla', 'Wallah!', 'Sorry', 'Where are my glasses?', 'Bus', 'Everything', 'No, no, I already ate.', 'Nothing beats my kibbeh', 'I test every cookie', 'Khalas', 'سكّروا الباب!', 'Pigeons. They know something.', 'I know nothing about parsley', 'Marbles', 'DVDs'])
      expect([t, isUsable(t, 'Rima')]).toEqual([t, true])
    for (const s of SECRETS) expect([s.example, isUsable(s.example, 'Rima')]).toEqual([s.example, true])
  })
  it('refuses the name of the person who wrote it', () => {
    expect(namesWriter("Rima's kibbeh is the best", 'Rima')).toBe(true)
    expect(namesWriter('Everyone calls RIMA!', 'Khalto Rima')).toBe(true)
    expect(namesWriter('the best driver', 'The Boss')).toBe(false)
    expect(namesWriter('Primary school', 'Rima')).toBe(false)
    expect(namesWriter('Rima took my charger', 'Ziad')).toBe(false)
    expect(isUsable('Ask Jo', 'Jo')).toBe(false)
  })
  const p = (id: string, ...a: string[]) => ({ id, name: `N${id}`, secrets: a.map((t, i) => ({ q: Q[i]!, a: t })), removed: false }) as Player
  it('treats the same text as one, ignoring capitals and punctuation', () => {
    const all = usableAnswers([p('a', 'Spiders!', 'My socks'), p('b', 'spiders', 'A cape'), p('c', 'idk')])
    expect(new Set(all.map(a => a.key)).size).toBe(3)
    expect(unused(all, [`b:${Q[0]}`]).map(a => a.text)).toEqual(['My socks', 'A cape'])
  })
  it('gives the food break what was never shown, each text once, as typed', () => {
    const left = leftoverAnswers([p('a', 'Spiders!', 'My socks'), p('b', 'spiders', 'A cape'), { ...p('d', 'Hidden thing'), removed: true }], [`a:${Q[1]}`])
    expect(left.map(l => l.text)).toEqual(['Spiders!', 'A cape'])
    expect(left[0]).toEqual({ id: `a:${Q[0]}`, player: 'a', q: Q[0], show: SECRETS[0]!.show, text: 'Spiders!' })
    expect(leftoverAnswers([p('c', 'idk')])).toEqual([])
  })
})

describe('Who Said That', () => {
  it('is left out with fewer than four good answers, or when one person wrote them all', async () => {
    const skipped = async (wrote: (i: number) => { q: string; a: string }[]) => (await until(await party(8, wrote), p => p.kind === 'title' || p.kind.startsWith('finale.'))).state.phase.kind !== 'title'
    expect(await skipped(i => (i < 3 ? [three(i)[0]!] : [{ q: Q[0]!, a: 'idk' }]))).toBe(true)
    expect(await skipped(i => (i === 0 ? Q.slice(0, 5).map((q, k) => ({ q, a: `Only me here ${k}` })) : []))).toBe(true)
    expect(await skipped(i => (i < 4 ? [three(i)[0]!] : []))).toBe(false)
  })

  it('has a third of the people as rounds, 8 to 12, and 5 when short', async () => {
    for (const [people, short, want] of [[6, false, 8], [20, false, 8], [27, false, 9], [33, false, 11], [40, false, 12], [60, false, 12], [27, true, 5]] as const) {
      const night = await party(people)
      if (short) await night.svc.host({ pass: night.tv, cmd: { c: 'plan', game: 'who', short: true } })
      expect([people, ((await toAsk(night)).state.game as WhoState).n]).toEqual([people, want])
    }
    const few = await party(20, i => (i < 5 ? [three(i)[0]!] : []))
    expect(((await toAsk(few)).state.game as WhoState).n).toBe(5)
  }, 30_000)

  it('uses nobody twice before everyone who wrote something had a turn, never repeats an answer, and spreads the questions', async () => {
    for (const people of [6, 13, 30]) {
      const night = await party(people), authors: string[] = [], answers: string[] = [], qs: string[] = []
      await toAsk(night)
      for (;;) {
        const l = await night.state()
        if (l.state.phase.kind === 'who.ask') { const g = l.state.game as WhoState; authors.push(g.author); answers.push(g.text); qs.push(g.q) }
        if (!l.state.phase.kind.startsWith('who.')) break
        await onward(night)
      }
      expect(answers.length).toBe(people === 30 ? 10 : 8)
      expect(new Set(answers).size).toBe(answers.length)
      expect(new Set(authors).size).toBe(Math.min(people, authors.length))
      if (people > 6) expect(new Set(qs).size).toBeGreaterThanOrEqual(answers.length - 1)
    }
  }, 30_000)

  it('prefers people who have not been in the spotlight', () => {
    const p = (id: string) => ({ id, name: `N${id}`, gen: 'kids', team: 0, secrets: [{ q: Q[0]!, a: `Answer of ${id}` }] }) as unknown as Player
    const ps = ['a1', 'b1', 'c1', 'd1', 'e1'].map(p)
    const c = (seed: number) => ({ now: 0, rng: makeRng(seed), players: ps, present: ps, here: ps, used: () => new Set(), spot: { a1: 1, b1: 2, c1: 1, e1: 1 }, subs: [], short: false, practice: false, rehearsal: false, teams: [], phase: {} }) as unknown as GameCtx
    for (let i = 0; i < 20; i++) expect((who.start(c(i)).s as WhoState).author).toBe('d1')
  })

  it('shows four different names with the author among them, and only people who are present', async () => {
    const night = await party(14)
    const gone = night.ids.slice(9)
    await toAsk(night)
    // five people went home before the next question
    const rooms = (night.store as any).rooms.get(night.code)
    for (let k = 0; k < 6; k++) {
      night.t += 400_000
      for (const id of night.ids) rooms.players.get(id).seenAt = gone.includes(id) ? 0 : night.t
      await night.store.seen(night.code, 'tv', false)
      const { phase } = (await night.state()).state
      await night.svc.advance({ pass: night.tv, phaseId: phase.id })
      const l = await night.state()
      if (l.state.phase.kind !== 'who.ask') continue
      const g = l.state.game as WhoState
      expect(new Set(g.names).size).toBe(4)
      expect(g.names).toContain(g.author)
      expect(g.names.some(id => gone.includes(id))).toBe(false)
    }
  })

  it('works with very few people: fewer names, no crash', async () => {
    const night = await party(3)
    await toAsk(night)
    expect((await game(night)).names.length).toBe(3)
    const two = await party(3, i => (i ? three(i) : []))
    const l = await toAsk(two)
    const room = (two.store as any).rooms.get(two.code)
    room.players.get(two.ids[0]!).seenAt = 0
    const c = ctx({ now: two.t, state: { ...l.state, used: {} }, players: [...room.players.values()], subs: [], sums: [] })
    expect((who.start(c).s as WhoState).names.length).toBe(2)
  })

  it('never puts somebody who wrote the same thing on a stocking', async () => {
    // P1, P2 and P3 all wrote "Pigeons"
    const night = await party(8, i => (i >= 1 && i <= 3 ? [{ q: 'silly-fear', a: ['Pigeons!', 'pigeons', 'PIGEONS...'][i - 1]! }] : three(i)))
    await toAsk(night)
    const twins = night.ids.slice(1, 4)
    let shown = 0
    for (let k = 0; k < 40; k++) {
      const l = await night.state()
      if (!l.state.phase.kind.startsWith('who.')) break
      const g = l.state.game as WhoState
      if (g.step === 'ask' && g.q === 'silly-fear' && twins.includes(g.author)) { shown++; expect(g.names.filter(id => twins.includes(id))).toEqual([g.author]) }
      await onward(night)
    }
    expect(shown).toBeLessThanOrEqual(1)
  })

  it('pays 100 for the right person and nothing for a wrong one; the author never scores with a tap', async () => {
    const night = await party(9)
    await toAsk(night)
    const g = await game(night), others = night.ids.filter(id => id !== g.author), wrong = g.names.find(id => id !== g.author)!
    // six of eight know it
    const l = await round(night, { [g.author]: g.author, ...Object.fromEntries(others.map((id, i) => [id, i < 6 ? g.author : wrong])) })
    expect(l.state.phase.kind).toBe('who.reveal')
    expect(l.sums.map(s => [s.player, s.reason, s.points]).sort()).toEqual(others.slice(0, 6).map(id => [id, 'correct', 100]).sort())
    const t = (await tv(night)).data as any
    expect([t.of, t.right, t.author, t.share[g.author], t.share[wrong]]).toEqual([8, 6, g.author, 75, 25])
    expect((await phone(night, others[0]!)).earned).toEqual([{ reason: 'correct', label: 'Right answer', points: 100, times: 1 }])
    expect((await phone(night, others[7]!)).earned).toEqual([])
    expect((await phone(night, g.author)).data.result).toEqual({ mood: 'star', title: 'They know you too well', line: '6 of 8 knew it was you.' })
    expect(l.state.notes).toEqual([{ game: 'who', kind: 'fooled', players: [g.author], n: 2, text: g.text, id: g.q }])
  })

  it('pays the author 100 when at least half of the others were wrong, from three answers on', async () => {
    const play = async (right: number, wrongs: number, authorTaps: boolean) => {
      const night = await party(9)
      await toAsk(night)
      const g = await game(night), others = night.ids.filter(id => id !== g.author), wrong = g.names.find(id => id !== g.author)!
      const l = await round(night, { ...(authorTaps ? { [g.author]: wrong } : {}), ...Object.fromEntries(others.slice(0, right + wrongs).map((id, i) => [id, i < right ? g.author : wrong])) })
      return { got: l.sums.find(s => s.player === g.author)?.points ?? 0, view: await phone(night, g.author) }
    }
    expect((await play(4, 4, true)).got).toBe(100)
    expect((await play(5, 3, true)).got).toBe(0)
    // the author's own wrong tap must not tip the balance
    expect((await play(2, 1, true)).got).toBe(0)
    expect((await play(1, 2, false)).got).toBe(100)
    // two answers are not enough to call it fooling the family
    expect((await play(0, 2, true)).got).toBe(0)
    const all = await play(0, 8, true)
    expect(all.got).toBe(100)
    expect(all.view.earned!.map(e => e.reason)).toEqual(['author'])
    expect(all.view.data.result!.title).toBe('They never knew')
  })

  it('tells only the author, and keeps the answer off the TV until the mask comes off', async () => {
    const night = await party(8)
    await toAsk(night)
    const g = await game(night), t = await tv(night)
    expect(Object.keys(t.data).sort()).toEqual(['i', 'lead', 'made', 'n', 'names', 'step', 'text'])
    for (const id of night.ids) {
      const v = await phone(night, id)
      expect(v.data.you).toBe(id === g.author)
      expect(v.data).not.toHaveProperty('author')
      expect(v.people.map(p => p.id).sort()).toEqual([...new Set([...g.names, id])].sort())
    }
    // the same keys for everybody, so nobody sees a difference over a shoulder
    const keys = await Promise.all(night.ids.map(async id => Object.keys((await phone(night, id)).data).sort().join()))
    expect(new Set(keys).size).toBe(1)
    expect(t.phase.say).toEqual([`who-${g.q}`])
  })

  it('counts the author like everyone else, waits for them a little, and then goes on without them', async () => {
    const night = await party(6)
    let l = await toAsk(night)
    const g = await game(night), others = night.ids.filter(id => id !== g.author), id = l.state.phase.id
    expect((await tv(night)).waiting).toBe(6)
    await night.keepAlive()
    night.t = l.state.phase.opensAt + 2000
    await say(night, g.author, g.names[0], id)
    expect((await tv(night)).answered).toEqual([g.author])
    for (const o of others) await say(night, o, g.author, id)
    expect((await night.state()).state.phase.kind).toBe('who.reveal')

    await onward(night)
    l = await night.state()
    const g2 = await game(night), rest = night.ids.filter(x => x !== g2.author)
    await night.keepAlive()
    night.t = l.state.phase.opensAt + 2000
    for (const o of rest) await say(night, o, g2.author, l.state.phase.id)
    expect((await night.state()).state.phase.kind).toBe('who.ask')
    night.t = l.state.phase.opensAt + 9500
    await night.keepAlive()
    await night.svc.check({ pass: night.tv, v: 0 })
    expect((await night.state()).state.phase.kind).toBe('who.reveal')
  })

  it('refuses a name that is not on a stocking, and a second tap changes nothing', async () => {
    const night = await party(9)
    const l = await toAsk(night), g = await game(night), id = l.state.phase.id
    night.t = l.state.phase.opensAt + 1000
    const me = night.ids.find(x => x !== g.author)!, stranger = night.ids.find(x => !g.names.includes(x))!
    expect((await say(night, me, stranger, id)).result).toBe('refused')
    expect((await say(night, me, 'goat', id)).result).toBe('refused')
    expect((await say(night, me, g.names[1], id)).saved).toBe(g.names[1])
    expect((await say(night, me, g.names[2], id)).saved).toBe(g.names[1])
  })

  it('unmasks the author even if nobody answers', async () => {
    const night = await party(7)
    await toAsk(night)
    const g = await game(night), l = await round(night, {})
    expect(l.state.phase.kind).toBe('who.reveal')
    expect(l.sums).toEqual([])
    const t = (await tv(night)).data as any
    expect([t.of, t.right, t.author, t.drops.length]).toEqual([0, 0, g.author, 2])
    expect((await phone(night, night.ids.find(x => x !== g.author)!)).earned).toEqual([])
    expect((await phone(night, g.author)).data.result!.title).toBe('Your secret is safe')
    expect(l.state.notes).toEqual([])
  })

  it('drops the least suspected faces and keeps the author for last', async () => {
    const night = await party(9)
    await toAsk(night)
    const g = await game(night), wrong = g.names.filter(x => x !== g.author), others = night.ids.filter(x => x !== g.author)
    await round(night, Object.fromEntries(others.map((id, i) => [id, i < 4 ? wrong[0]! : i < 6 ? wrong[1]! : g.author])))
    expect(((await tv(night)).data as any).drops).toEqual([wrong[2], wrong[1]])
  })

  it('practice: the goat and friends, nobody real, no points, one round', async () => {
    const night = await party(8)
    const l = await until(night, p => p.kind === 'who.ask')
    expect(l.state.phase.practice).toBe(true)
    const g = l.state.game as WhoState
    expect(g.author).toBe('goat')
    expect([...g.names].sort()).toEqual(SUSPECTS.map(x => x.id).sort())
    expect(l.state.used.who).toBeUndefined()
    for (const id of night.ids) expect((await phone(night, id)).data.you).toBe(false)
    const r = await round(night, Object.fromEntries(night.ids.map((id, i) => [id, i % 2 ? 'goat' : 'cat'])))
    expect(r.state.phase.kind).toBe('who.reveal')
    expect(r.sums).toEqual([])
    expect(r.state.notes).toEqual([])
    expect(r.state.spot).toEqual({})
    expect((await phone(night, night.ids[1]!)).earned![0]!.points).toBe(100)
    expect((await phone(night, night.ids[0]!)).data.result!.line).toBe('It was the goat.')
    await onward(night)
    expect((await night.state()).state.phase.kind).toBe('ready')
    const re = await until(await party(8, three, true), p => p.kind === 'who.ask')
    expect((re.state.game as WhoState).author).not.toBe('goat')
    for (const p of PRACTICE) { expect(Q).toContain(p.q); expect(SUSPECTS.some(x => x.id === p.author)).toBe(true) }
  })

  it('moves on without points when the host skips, and when the author is taken off the list', async () => {
    const night = await party(8)
    await toAsk(night)
    const g = await game(night)
    await night.svc.host({ pass: night.tv, cmd: { c: 'skip' } })
    const g2 = await game(night)
    expect(g2.i).toBe(1)
    expect(g2.text).not.toBe(g.text)
    await night.svc.host({ pass: night.tv, cmd: { c: 'undo' } })
    expect((await game(night)).text).toBe(g.text)
    await night.svc.host({ pass: night.tv, cmd: { c: 'remove', id: g.author } })
    await onward(night)
    const l = await night.state()
    expect([l.state.phase.kind, (l.state.game as WhoState).i, l.sums.length]).toEqual(['who.ask', 1, 0])
    expect((l.state.game as WhoState).names).not.toContain(g.author)
  })

  it('a phone that reloads finds the same question and its own answer', async () => {
    const night = await party(8)
    const l = await toAsk(night), g = await game(night), me = night.ids.find(x => x !== g.author)!
    night.t = l.state.phase.opensAt + 1000
    const before = await phone(night, me)
    await say(night, me, g.names[0], l.state.phase.id)
    const after = await phone(night, me)
    expect(after.data).toEqual(before.data)
    expect(after.mine).toEqual({ a: g.names[0] })
  })

  it('beats: every reveal leaves at least four seconds after the mask flies off', () => {
    for (const n of [1, 2, 3, 4]) { const b = revealBeats(n); expect(b.drops.length).toBe(Math.max(0, n - 2)); expect(b.end - b.punch).toBeGreaterThan(6000); expect(b.line).toBeLessThan(b.end - 4000); expect(b.punch).toBeGreaterThan(b.roll) }
  })

  it('pretend players answer believably: some right, some wrong, nobody crashes', async () => {
    const night = await party(20)
    await toAsk(night)
    const subs: Sub[][] = []
    for (let k = 0; k < 40; k++) {
      const l = await night.state()
      if (!l.state.phase.kind.startsWith('who.')) break
      if (l.state.phase.kind === 'who.ask') { await night.act(night.ids); subs.push((await night.state()).subs) }
      if ((await night.state()).state.phase.id === l.state.phase.id) await onward(night)
    }
    const l = await night.state()
    expect(l.state.results.at(-1)!.game).toBe('who')
    expect(Object.values(l.state.results.at(-1)!.points).some(p => p >= 200)).toBe(true)
    expect(l.sums.some(s => s.reason === 'author')).toBe(true)
  })
})

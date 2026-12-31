import { describe, expect, it } from 'vitest'
import type { PhoneView, TvView } from '@/engine/show'
import type { GameId } from '@/engine/types'
import { decoys } from '@/engine/pick'
import { makeRng } from '@/engine/rng'
import { SECRETS } from '@/content/secrets'
import { cleanName, isRude } from '@/server/text'
import { Night } from './night'

/** Things that go wrong in a room full of relatives. Every one of these once spoiled a pretend evening. */
const ALL: GameId[] = ['likely', 'imposter', 'clash', 'who', 'act', 'bluff', 'doodle']
const party = async (n: number, gen?: (i: number) => any, answers = true) => {
  const night = Night.memory(), v = await night.open()
  const orig = night.svc.profile.bind(night.svc)
  if (!answers) (night.svc as any).profile = async () => ({})
  await night.join('Host', gen?.(0) ?? 'grownups', v.hostKey!)
  for (let i = 1; i < n; i++) await night.join(`P${i}`, gen?.(i))
  ;(night.svc as any).profile = orig
  return night
}
const st = async (n: Night) => (await n.state()).state
const host = (n: Night, cmd: any, phaseId?: string) => n.svc.host({ pass: n.tv, cmd, phaseId })
const only = async (n: Night, ...keep: GameId[]) => { for (const game of ALL) if (!keep.includes(game)) await host(n, { c: 'plan', game, skip: true }) }
const until = async (n: Night, f: (kind: string, s: any) => boolean, ids = n.ids) => {
  for (let i = 0; i < 900; i++) { await n.step(ids); const s = await st(n); if (f(s.phase.kind + (s.practice ? '*' : ''), s)) return s }
  throw new Error('not reached')
}
const end = async (n: Night, ids = n.ids) => {
  const p = (await st(n)).phase
  n.t = Math.max(n.t, p.closesAt ?? n.t) + 60; await n.keepAlive(ids)
  if (p.closesAt !== null) await n.svc.advance({ pass: n.tv, phaseId: p.id }); else await host(n, { c: 'next' })
  return (await st(n)).phase
}
const send = async (n: Night, id: string, key: string, value: unknown) => n.svc.send({ pass: n.pass[id]!, phaseId: (await st(n)).phase.id, key, value, at: n.t })
const phone = async (n: Night, id: string) => (await n.svc.hello(n.pass[id]!)).view as PhoneView
const tv = async (n: Night) => (await n.svc.hello(n.tv)).view as TvView

describe('the host taps something at a bad moment', () => {
  it.each(['title', 'tutorial', 'who.ask*', 'ready'])('a food break during "%s" brings the same game back', async at => {
    const n = await party(8); await until(n, (k, s) => s.gi === 3 && k === at)
    n.t += 2000; await n.keepAlive(); await host(n, { c: 'break' }); expect((await st(n)).phase.kind).toBe('break')
    n.t += 60_000; await n.keepAlive(); await host(n, { c: 'next' })
    const s = await st(n); expect([s.phase.kind, s.plan[s.gi]!.game, s.practice]).toEqual(['title', 'who', false])
  })
  it('a food break in the middle of a game counts that game as it stands', async () => {
    const n = await party(8); await until(n, (k, s) => k === 'who.reveal' && s.game.i === 1)
    n.t += 2000; await n.keepAlive(); await host(n, { c: 'break' })
    expect((await st(n)).results.map(r => r.game)).toEqual(['likely', 'imposter', 'clash', 'who'])
    n.t += 60_000; await n.keepAlive(); await host(n, { c: 'next' }); expect((await st(n)).phase.kind).toBe('title')
    await until(n, k => k === 'board'); const rows = (await tv(n)).data.rows as { id: string; total: number }[]
    for (const id of n.ids) expect((await phone(n, id)).total).toBe(rows.find(r => r.id === id)!.total)
  })
  it('there is no break to take before the first game or once the awards have begun', async () => {
    const n = await party(4); await expect(host(n, { c: 'break' })).rejects.toThrow()
    await only(n, 'likely'); await until(n, k => k === 'finale.open'); await expect(host(n, { c: 'break' })).rejects.toThrow()
  })
  it('a quick second tap on Next leaves the new question open for answers', async () => {
    const n = await party(8); await only(n, 'clash'); await until(n, k => k === 'clash.reveal')
    n.t += 2000; await n.keepAlive(); await host(n, { c: 'next' }); expect((await st(n)).phase.kind).toBe('clash.ask')
    n.t += 400; await expect(host(n, { c: 'next' })).rejects.toThrow()
    n.t = (await st(n)).phase.opensAt + 2000; await n.keepAlive(); expect((await send(n, n.ids[2]!, 'a', 1)).result).toBe('ok')
  })
  it('two hosts skipping the same question skip it once', async () => {
    const n = await party(8); await only(n, 'clash'); await until(n, k => k === 'clash.ask'); n.t += 3000
    const s = await st(n), i = (s.game as any).i
    await host(n, { c: 'skip' }, s.phase.id); n.t += 200; await host(n, { c: 'skip' }, s.phase.id)
    expect(((await st(n)).game as any).i).toBe(i + 1)
  })
  it('undoing a skip gives everybody the full time again', async () => {
    const n = await party(8); await only(n, 'likely'); const p = (await until(n, k => k === 'likely.vote')).phase
    n.t = p.endsAt! - 2500; await n.keepAlive(); await host(n, { c: 'skip' }); n.t += 5000; await n.keepAlive(); await host(n, { c: 'undo' })
    const q = (await st(n)).phase; expect(q.kind).toBe('likely.vote'); expect(q.endsAt! - q.resumeAt!).toBeGreaterThanOrEqual(p.endsAt! - p.opensAt - 50)
  })
  it('skipping the word check of a turn pays it, and that cannot be undone', async () => {
    const n = await party(9); await only(n, 'act'); await until(n, k => k === 'act.recap')
    n.t += 1500; await n.keepAlive(); await host(n, { c: 'skip' }); n.t += 1000; await expect(host(n, { c: 'undo' })).rejects.toThrow()
  })
  it('ending a game in its practice round leaves the game out', async () => {
    const n = await party(8); await until(n, k => k === 'clash.ask*'); n.t += 2000; await n.keepAlive(); await host(n, { c: 'endgame' })
    const s = await st(n); expect([s.phase.kind, s.plan[s.gi]!.game]).toEqual(['title', 'who']); expect(s.results.map(r => r.game)).toEqual(['likely', 'imposter'])
  })
  it('a pause does not make a slow answer quick', async () => {
    const n = await party(8); await only(n, 'clash'); const s = await until(n, k => k === 'clash.ask'), me = n.ids[3]!
    n.t = s.phase.opensAt + 12_000; await n.keepAlive()
    await send(n, me, 'a', (s.game as any).orders[(s.game as any).i].indexOf(0))
    await host(n, { c: 'pause' }); n.t += 4000; await n.keepAlive(); await host(n, { c: 'resume' })
    while ((await st(n)).phase.kind === 'clash.ask') await end(n)
    expect(((await phone(n, me)).earned ?? []).map(x => x.reason)).not.toContain('quick')
  })
})

describe('people come and go', () => {
  it('removing somebody whose portrait is still to come does not stop the show', async () => {
    const n = await party(8); await only(n, 'doodle'); const s = await until(n, (k, x) => k === 'doodle.guess' && x.game.round === 2 && x.game.i === 0)
    const g = s.game as any, list = g.shown.slice(1).map((id: string) => g.papers.find((p: any) => p.id === id).what), v = list.find((id: string) => id !== n.ids[0])!
    await host(n, { c: 'remove', id: v }); n.ids = n.ids.filter(i => i !== v)
    let kind = ''; for (let i = 0; i < 30 && kind !== 'winners'; i++) kind = (await end(n)).kind
    expect(kind).toBe('winners')
  })
  it('everybody gets to act, also with their phone in a pocket', async () => {
    const n = await party(24); await only(n, 'act'); const awake = n.ids.slice(0, 9), acted: Record<string, number> = {}
    await until(n, k => k === 'act.round', awake)
    for (let i = 0; i < 300; i++) { const p = await n.step(awake); const s = await st(n); if (p.kind === 'winners') break; if (p.kind === 'act.turn' && !s.practice) { const a = (s.game as any).cast.actor; acted[a] = (acted[a] ?? 0) + 1 } }
    expect(Math.max(...Object.values(acted))).toBe(1)
  })
  it('a team that has gone home gets no turn', async () => {
    const n = await party(9); await only(n, 'act'); await until(n, k => k === 'act.round')
    const l = await n.state(), gone = 1 - l.players.find(p => p.host)!.team!, stay = l.players.filter(p => p.team !== gone).map(p => p.id)
    n.t += 26 * 60_000; await n.keepAlive(stay)
    const first = (l.state.game as any).cast.n
    for (let i = 0; i < 80; i++) { const p = await n.step(stay); const s = await st(n); if (p.kind === 'winners') return; if (p.kind === 'act.ready' && (s.game as any).cast.n > first) expect((s.game as any).cast.team).not.toBe(gone) }
    throw new Error('the game never ended')
  })
  it('a guest who joins while a result is up is welcomed, not told off', async () => {
    const n = await party(8); await only(n, 'clash'); await until(n, k => k === 'clash.reveal'); n.t += 1500
    const id = await n.join('Late'); expect((await phone(n, id)).data.result?.title).toBe('Welcome!')
  })
  it('a guest who joins at the very moment of Start gets a team', async () => {
    const n = await party(8), store = (n.svc as any).store, add = store.addPlayer.bind(store)
    store.addPlayer = async (code: string, p: any) => { store.addPlayer = add; n.t += 2000; await host(n, { c: 'next' }); return add(code, { ...p, team: null }) }
    const id = await n.join('Racer'); expect((await n.state()).players.find(p => p.id === id)!.team).not.toBeNull()
  })
  it('a drawing is not cut off after ten quiet seconds', async () => {
    const n = await party(8); await only(n, 'doodle'); const p = (await until(n, k => k === 'doodle.draw')).phase, slow = n.ids[4]!
    n.t = p.opensAt + 5000; await n.keepAlive(); for (const id of n.ids) if (id !== slow) await n.svc.send({ pass: n.pass[id]!, phaseId: p.id, key: 'a', value: true, at: n.t }).catch(() => {})
    const at = p.opensAt + 0.7 * (p.endsAt! - p.opensAt); n.t = at - 10_000; await n.keepAlive([slow]); n.t = at; await n.keepAlive(n.ids.filter(i => i !== slow))
    await n.svc.advance({ pass: n.tv, phaseId: p.id }).catch(() => {}); expect((await st(n)).phase.kind).toBe('doodle.draw')
  })
  it('Who Said That? comes back when people answer their questions during the first game', async () => {
    const n = await party(8, undefined, false); await until(n, k => k === 'title')
    for (const [i, id] of n.ids.entries()) await n.svc.profile({ pass: n.pass[id]!, secrets: [0, 1].map(k => ({ q: SECRETS[k]!.id, a: `Number ${i} and ${k}` })) })
    await until(n, (k, s) => k === 'title' && s.gi === 2)
  })
})

describe('late starts', () => {
  it.each([[22, 45], [23, 15]])('a show that starts at %i:%i is short from the first game on, with a shorter break', async (h, m) => {
    const n = await party(33); const mid = (await st(n)).midnightAt
    n.t = mid - ((23 - h) * 60 + 60 - m) * 60_000; await n.keepAlive(); await host(n, { c: 'next' })
    expect((await st(n)).plan.some(p => p.short)).toBe(true)
    const s = await until(n, k => k === 'break'), left = (s.frame as any).until - n.t
    expect(left).toBeLessThanOrEqual(15 * 60_000); expect(left).toBeGreaterThan(4.9 * 60_000)
  })
})

describe('fair names', () => {
  it('the only grandparent in a line-up is not always the answer', () => {
    const people = Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, team: i % 4, gen: i < 2 ? 'legends' : 'grownups' })) as any[], rng = makeRng('names')
    let mixed = 0, theirs = 0
    for (let k = 0; k < 4000; k++) {
      const t = people[Math.floor(rng() * 20)], line = [t, ...decoys(t, people, rng)], old = line.filter(p => p.gen === 'legends')
      if (line.length !== 4 || new Set(line).size !== 4) throw new Error('not four different names')
      if (old.length) { mixed++; if (old.includes(t)) theirs++ }
    }
    expect(theirs / mixed).toBeLessThan(0.75)
  })
  it('knows rude words in both alphabets and lets names through', () => {
    for (const w of ['\u0634\u0631\u0645\u0648\u0637\u0629', '\u062E\u0631\u0627', '\u0643\u0633', '\u0625\u064A\u0631\u064A']) expect(isRude(w), w).toBe(true)
    for (const w of ['\u062D\u0633\u0646', '\u0643\u0631\u064A\u0645', '\u0633\u0627\u0631\u0629', '\u0632\u064A\u0646\u0628', '\u0646\u0648\u0631', '\u0627\u0644\u064A\u0633\u0627', '\u0645\u0646\u0649', 'Hassan', 'Zeinab', 'Assaad']) expect(isRude(w), w).toBe(false)
  })
  it('never cuts an emoji in half', () => {
    const t = cleanName('Alexandrina M\u{1F600}\u{1F600}'); expect(JSON.parse(JSON.stringify(t))).toBe(t); expect(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])/.test(t)).toBe(false)
  })

  it("the host's phone sees every guest come in, so the show can start", async () => {
    const n = await party(1), id = n.ids[0]!, topic = [...n.seen].reverse().find(m => m.event === 'view')?.topic
    expect(topic).toBeTruthy()
    await n.join('Second'); await n.join('Third')
    const told = n.seen.filter(m => m.topic === topic && m.event === 'view').at(-1)!.payload as { v: number; view: PhoneView }
    expect(told.view.me.id).toBe(id)
    expect(told.view.host!.crew).toHaveLength(3)
    // and if that message gets lost, the phone's own question a moment later brings it
    const v = (await n.state()).v
    expect((await n.svc.check({ pass: n.pass[id]!, v })).view).toBeUndefined()
    expect(((await n.svc.check({ pass: n.pass[id]!, v, full: true })).view as PhoneView).host!.crew).toHaveLength(3)
  })

  it('the food break shows answers nobody has seen yet, never one the game already used or still needs', async () => {
    const n = await party(8); await only(n, 'who', 'act')
    await until(n, k => k === 'board'); await host(n, { c: 'break' })
    const s = await st(n); expect(s.phase.kind).toBe('break')
    const tv = (await n.svc.check({ pass: n.tv, v: 0 })).view as TvView, told = tv.data.secrets as { q: string; a: string }[]
    expect(told.length).toBeGreaterThan(0)
    const ps = (await n.state()).players, shown = s.used.who.map((id: string) => { const [p, q] = id.split(':'); return ps.find((x: any) => x.id === p)!.secrets.find((x: any) => x.q === q)!.a.toLowerCase() })
    expect(told.filter(x => shown.includes(x.a.toLowerCase()))).toEqual([])
    const phone = (await n.svc.check({ pass: n.pass[n.ids[0]!]!, v: 0 })).view as PhoneView
    expect(phone.data.secrets).toBeUndefined()
    const m = await party(8); await only(m, 'likely', 'who')
    await until(m, k => k === 'board'); await host(m, { c: 'break' })
    expect(((await m.svc.check({ pass: m.tv, v: 0 })).view as TvView).data.secrets).toEqual([])
  })

  it('every picture a phone gets shows the total from the score book, the new points included', async () => {
    const n = await party(9); let checked = 0, paid = 0
    for (let i = 0; i < 900; i++) {
      n.seen.length = 0
      await n.step()
      const l = await n.state()
      for (const m of n.seen) {
        const { v, view } = m.payload as { v: number; view: PhoneView }
        if (m.event !== 'view' || view.who !== 'phone' || v !== l.v || view.total === null) continue
        const book = l.sums.reduce((a, s) => (s.player === view.me.id ? a + s.points : a), 0)
        expect([view.phase.kind, view.total]).toEqual([view.phase.kind, book]); checked++
        const now = (view.earned ?? []).reduce((a, e) => a + e.points, 0)
        if (now && !view.phase.practice) { paid++; expect(view.total).toBeGreaterThanOrEqual(now) }
      }
      if (l.state.phase.kind.startsWith('finale.')) break
    }
    expect(checked).toBeGreaterThan(300); expect(paid).toBeGreaterThan(40)
  })
})

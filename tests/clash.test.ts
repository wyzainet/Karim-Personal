import { describe, expect, it } from 'vitest'
import { Night } from './night'
import { CLASH, CLASH_PRACTICE } from '@/content/clash'
import { best, cupWinners, makeGroups, remark } from '@/engine/games/clash/race'
import type { ClashState } from '@/engine/games/clash/engine'
import type { PhoneView, TvView } from '@/engine/show'
import type { Generation } from '@/content/types'

const find = (id: string) => [...CLASH, CLASH_PRACTICE].find(q => q.id === id)!
const G: Record<string, Generation> = { k: 'kids', t: 'twenties', g: 'grownups', l: 'legends' }

/** A night that goes straight to this game. `mix` is one letter per person: "kkttggll". */
async function open(mix: string, o: { practice?: boolean; short?: boolean; rehearsal?: boolean } = {}) {
  const night = Night.memory()
  const v = await night.open(o.rehearsal)
  for (let i = 0; i < mix.length; i++) await night.join(`P${i}`, G[mix[i]!], i ? undefined : v.hostKey!)
  const cmd = (c: any) => night.svc.host({ pass: night.tv, cmd: c })
  for (const p of (await night.state()).state.plan) if (p.game !== 'clash') await cmd({ c: 'plan', game: p.game, skip: true })
  await cmd({ c: 'plan', game: 'clash', short: !!o.short, skip: false })
  await cmd({ c: 'practice', on: !!o.practice })
  for (let i = 0; i < 20; i++) if ((await night.step()).kind === 'clash.ask') return night
  throw new Error('the game never came')
}
const game = async (n: Night) => (await n.state()).state.game as ClashState
const view = async (n: Night, id: string) => (await n.svc.hello(n.pass[id]!)).view as PhoneView
const tv = async (n: Night) => (await n.svc.hello(n.tv)).view as TvView
const total = (v: PhoneView) => (v.earned ?? []).reduce((a, x) => a + x.points, 0)

/** One answer, `ms` after opening. `ok`: the right one, or a wrong one. */
async function answer(n: Night, who: number, ok: boolean, ms: number) {
  const { phase } = (await n.state()).state, s = await game(n), right = s.orders[s.i]!.indexOf(0)
  n.t = Math.max(n.t, phase.opensAt + ms)
  await n.keepAlive()
  return n.svc.send({ pass: n.pass[n.ids[who]!]!, phaseId: phase.id, key: 'a', value: ok ? right : (right + 1) % 4, at: phase.opensAt + ms })
}
async function close(n: Night) {
  const { phase } = (await n.state()).state
  n.t = Math.max(n.t, phase.closesAt!) + 60
  await n.keepAlive()
  await n.svc.advance({ pass: n.tv, phaseId: phase.id })
  return (await n.state()).state
}

describe('Generation Clash', () => {
  it('asks 12 questions: every world three times, easy to hard, never twice in a row; short is 8', async () => {
    for (const short of [false, true]) for (let r = 0; r < 6; r++) {
      const n = await open('kkkttttggggglll', { short }), qs = (await game(n)).qs.map(find)
      expect(qs.length).toBe(short ? 8 : 12)
      for (const w of Object.values(G)) expect(qs.filter(q => q.world === w).length).toBe(short ? 2 : 3)
      expect(new Set(qs.map(q => q.id)).size).toBe(qs.length)
      qs.forEach((q, i) => { if (i) { expect(q.world).not.toBe(qs[i - 1]!.world); expect(q.level).toBeGreaterThanOrEqual(qs[i - 1]!.level) } })
    }
  })

  it('a rehearsal never spoils a question of the real night', async () => {
    const real = new Set<string>(), practised = new Set<string>()
    for (let r = 0; r < 8; r++) { for (const q of (await game(await open('kktgl'))).qs) real.add(q); for (const q of (await game(await open('kktgl', { rehearsal: true }))).qs) practised.add(q) }
    expect([...practised].filter(q => real.has(q))).toEqual([])
  })

  it('pays 100 for right, 50 more for quick and 50 more for somebody else\'s world', async () => {
    const n = await open('kktttgggll')
    const s = await game(n), world = find(s.qs[0]!).world
    const home = 'kktttgggll'.split('').findIndex(x => G[x] === world), away = 'kktttgggll'.split('').map((x, i) => (G[x] === world ? -1 : i)).filter(i => i >= 0)
    await answer(n, home, true, 3000)
    await answer(n, away[0]!, true, 6900)
    await answer(n, away[1]!, false, 7000)
    await answer(n, away[2]!, true, 7200)
    await close(n)
    const got = async (i: number) => (await view(n, n.ids[i]!)).earned!.map(e => e.points)
    expect((await got(home)).reduce((a, b) => a + b, 0)).toBe(150)
    expect(await got(away[0]!)).toEqual([100, 50, 50])
    expect(await got(away[1]!)).toEqual([])
    expect(await got(away[2]!)).toEqual([100, 50])
    expect(await got(away[3]!)).toEqual([])
  })

  it('a pause neither gives nor takes the quick bonus', async () => {
    const n = await open('kktttgggll')
    const pause = async () => { await n.svc.host({ pass: n.tv, cmd: { c: 'pause' } }); n.t += 60_000; await n.keepAlive(); await n.svc.host({ pass: n.tv, cmd: { c: 'resume' } }); n.t += 3000 }
    await answer(n, 0, true, 2000)
    await answer(n, 1, true, 11_000)
    await pause()
    await close(n)
    const q = (await game(n)).last!.quick
    expect(q).toEqual([n.ids[0]])
  })

  it('keeps the first tap, refuses nonsense, and moves on as soon as everybody has answered', async () => {
    const n = await open('kktggl')
    const { phase } = (await n.state()).state
    await answer(n, 0, true, 1000)
    await answer(n, 0, false, 2000)
    expect((await n.svc.send({ pass: n.pass[n.ids[1]!]!, phaseId: phase.id, key: 'a', value: 7, at: n.t })).result).toBe('refused')
    expect((await n.state()).subs.length).toBe(1)
    for (let i = 1; i < 6; i++) await answer(n, i, false, 2500 + i)
    const st = await n.state()
    expect(st.state.phase.kind).toBe('clash.reveal')
    expect((await game(n)).last!.knew).toEqual([n.ids[0]])
    expect((await view(n, n.ids[0]!)).data.result!.mood).toBe('star')
  })

  it('no device learns the answer before the reveal', async () => {
    const n = await open('kktttgggll')
    for (let k = 0; k < 24; k++) {
      const st = await n.state(), s = await game(n)
      if (st.state.phase.kind === 'clash.ask') {
        const q = find(s.qs[s.i]!)
        for (const v of [await tv(n), await view(n, n.ids[1]!), await view(n, n.ids[6]!)]) {
          expect(Object.keys(v.data)).not.toContain('right')
          expect(JSON.stringify(v)).not.toContain(q.fact.slice(0, 25))
          expect((v.data.choices as string[]).slice().sort()).toEqual([...q.choices].sort())
        }
      }
      await n.step()
      if ((await n.state()).state.phase.kind === 'winners') break
    }
  })

  it('ids that travel with the question do not contain the answer', () => {
    const common = new Set(['which', 'their', 'with', 'from', 'that', 'your', 'this', 'they', 'nothing'])
    for (const q of CLASH) for (const w of q.choices[0].toLowerCase().match(/[a-z]{4,}/g) ?? []) if (!common.has(w) && !q.text.toLowerCase().includes(w)) expect(`${q.id}: ${q.id.includes(w.replace(/s$/, '')) ? w : ''}`).toBe(`${q.id}: `)
  })

  it('small generations share a sledge, decided once', () => {
    const groups = (mix: string) => makeGroups({ players: mix.split('').map((x, i) => ({ id: `${i}`, gen: G[x] })) as any })
    const names = (mix: string) => groups(mix).map(g => g.name)
    expect(names('kkktttggglll')).toEqual(['Kids', 'Teens & Twenties', 'Grown-ups', 'Legends'])
    expect(names('kktttttggglll')).toEqual(['Young Ones', 'Grown-ups', 'Legends'])
    expect(names('kkttttttggggl')).toEqual(['Young Ones', 'Wise Ones'])
    expect(names('ttttttgggggg')).toEqual(['Teens & Twenties', 'Grown-ups'])
    expect(names('gggggg')).toEqual(['Grown-ups'])
    // a kid who turns up later rides with the twenties
    expect(groups('ttttttgggggg')[0]!.gens).toEqual(['twenties', 'kids'])
  })

  it('the best percentage takes the star, ties take one each, and nobody wins with zero', () => {
    expect(best([{ right: 1, of: 2 }, { right: 3, of: 5 }, { right: 0, of: 3 }])).toEqual([1])
    expect(best([{ right: 1, of: 3 }, { right: 2, of: 6 }, { right: 0, of: 0 }])).toEqual([0, 1])
    expect(best([{ right: 0, of: 3 }, { right: 0, of: 6 }])).toEqual([])
    expect(best([{ right: 3, of: 3 }])).toEqual([])
    const r = (right: number, of: number) => ({ right, of })
    expect(cupWinners([3, 5, 4], [r(9, 9), r(1, 9), r(9, 9)])).toEqual([1])
    expect(cupWinners([5, 5, 4], [r(6, 9), r(5, 9), r(9, 9)])).toEqual([0])
    expect(cupWinners([5, 5, 4], [r(2, 4), r(4, 8), r(9, 9)])).toEqual([0, 1])
    expect(cupWinners([0, 0], [r(0, 4), r(0, 8)])).toEqual([])
    expect(cupWinners([7], [r(7, 7)])).toEqual([])
  })

  it('always has something to say about the race', () => {
    const groups = makeGroups({ players: 'kkktttggglll'.split('').map((x, i) => ({ id: `${i}`, gen: G[x] })) as any })
    const base = { groups, knew: ['a', 'b'], here: 12, nameOf: () => 'Sam', answers: 9, world: 'legends' as const }
    const say = (n: number[], more = {}) => [0, 1, 2].map(i => { const runs = n.map(right => ({ right, of: 3 })); return remark({ ...base, i, runs, best: best(runs), ...more }) })
    expect(say([0, 1, 2, 3])[0]).toBe('The Legends defend their world.')
    expect(say([3, 1, 2, 1])[0]).toBe('The Kids beat the Legends in their own world. Ouch.')
    expect(say([3, 1, 2, 0])[0]).toBe('Legends, this was YOUR question.')
    expect(say([2, 2, 1, 0])[0]).toBe('Kids and Teens & Twenties arrive together. A star each.')
    expect(say([0, 0, 0, 0], { knew: [] })[1]).toContain('goat')
    expect(say([0, 1, 0, 0], { knew: ['a'] })[0]).toBe('Only Sam knew it. Take a bow.')
    expect(say([3, 3, 3, 3], { knew: Array(12).fill('a') })[0]).toContain('Everybody')
    expect(say([0, 0, 0, 0], { knew: [], answers: 0 })[0]).toContain('food')
  })

  it('counts only people who are here, and the cup, the streak and the hardest question are right', async () => {
    const mix = 'kkktttggggll', n = await open(mix)
    const s0 = await game(n)
    expect(s0.groups.map(g => g.name)).toEqual(['Kids', 'Teens & Twenties', 'Wise Ones'])
    const riders = ['kkk', 'ttt', 'ggggll'].map(x => mix.split('').flatMap((m, i) => (x.includes(m) ? [i] : [])))
    // who is right on question i: person 4 always, the last question nobody but person 0
    const ok = (p: number, i: number) => (i === 11 ? p === 0 : p === 4 || (p * 7 + i * 5) % 11 < 4)
    const stars = [0, 0, 0], sums = [0, 0, 0], points: Record<string, number> = {}
    for (let i = 0; i < 12; i++) {
      const world = find((await game(n)).qs[i]!).world
      for (let p = 0; p < mix.length; p++) { await answer(n, p, ok(p, i), 8000 + p); if (ok(p, i)) points[n.ids[p]!] = (points[n.ids[p]!] ?? 0) + 100 + (G[mix[p]!] === world ? 0 : 50) }
      const share = riders.map(r => r.filter(p => ok(p, i)).length / r.length), top = Math.max(...share)
      riders.forEach((r, g) => { sums[g]! += r.filter(p => ok(p, i)).length / r.length; if (share[g] === top) stars[g]!++ })
      const s = await game(n), d = (await tv(n)).data as any
      expect(s.stars).toEqual(stars)
      expect(d.race.map((r: any) => r.pct)).toEqual(share.map(x => Math.round(x * 100)))
      expect(!!d.cup).toBe(i === 11)
      await close(n)
    }
    const { state } = await n.state(), r = state.results.find(x => x.game === 'clash')!
    expect(state.phase.kind).toBe('winners')
    const most = Math.max(...stars), at = [0, 1, 2].filter(g => stars[g] === most), bestSum = Math.max(...at.map(g => sums[g]!))
    expect(r.extra).toEqual({ title: 'Generation Cup', text: at.filter(g => Math.abs(sums[g]! - bestSum) < 1e-9).map(g => ['Kids', 'Teens & Twenties', 'Wise Ones'][g]).join(' and ') })
    for (const id of n.ids) expect(r.points[id]).toBe(points[id] ?? 0)
    const streak = state.notes.find(x => x.kind === 'streak')!, hard = state.notes.find(x => x.kind === 'stumped')!
    expect([streak.players, streak.n]).toEqual([[n.ids[4]], 11])
    expect([hard.players, hard.n, hard.text]).toEqual([[n.ids[0]], 1, find(hard.id!).text])
  })

  it('somebody whose phone is away is not counted against their sledge', async () => {
    const n = await open('kkktttggg')
    const all = n.ids.slice(), gone = all[1]!
    for (let i = 0; i < 3; i++) {
      for (let p = 0; p < 9; p++) if (p !== 1) await answer(n, p, true, 1000 + p)
      if ((await n.state()).state.phase.kind === 'clash.ask') await close(n)
      if (i === 2) expect((await game(n)).last!.runs[0]).toEqual({ right: 2, of: 2 })
      else expect((await game(n)).last!.runs[0]!.of).toBe(i === 0 ? 3 : 2)
      await close(n)
    }
    expect((await view(n, gone)).data.group).toBe('Kids')
  })

  it('nobody answers: no points, no star, no dead end', async () => {
    const n = await open('kkktttggg')
    const st = await close(n), d = (await tv(n)).data as any
    expect(st.phase.kind).toBe('clash.reveal')
    expect([d.knew, d.race.some((r: any) => r.star), d.remark]).toEqual([0, false, 'No answers? Is everybody at the food?'])
    expect((await n.state()).sums).toEqual([])
    expect((await view(n, n.ids[2]!)).earned).toEqual([])
    expect((await close(n)).phase.kind).toBe('clash.ask')
  })

  it('practice is one easy question that shows all three ways to earn, and pays nothing', async () => {
    const n = await open('ggggllttt', { practice: true })
    expect((await game(n)).qs).toEqual([CLASH_PRACTICE.id])
    for (let p = 0; p < 9; p++) await answer(n, p, true, 1500 + p)
    const st = await n.state()
    expect([st.state.phase.kind, st.state.phase.practice, st.sums.length]).toEqual(['clash.reveal', true, 0])
    expect(total(await view(n, n.ids[0]!))).toBe(200)
    expect(((await tv(n)).data as any).cup).toBe(null)
    expect((await close(n)).phase.kind).toBe('ready')
    expect((await n.step()).kind).toBe('clash.ask')
    expect((await game(n)).qs.length).toBe(12)
  })

  it('a skipped question pays nothing, and the last one still ends the game with its cup', async () => {
    const n = await open('kkktttggg', { short: true })
    for (let i = 0; i < 7; i++) { for (let p = 0; p < 9; p++) await answer(n, p, p < 3, 9000 + p); await close(n) }
    expect((await game(n)).i).toBe(7)
    n.t += 1500
    await n.svc.host({ pass: n.tv, cmd: { c: 'skip' } })
    const { state } = await n.state()
    expect(state.phase.kind).toBe('winners')
    expect(state.results.at(-1)!.extra).toEqual({ title: 'Generation Cup', text: 'Kids' })
  })

  it('plays to the end with every size and mix of family', async () => {
    for (const mix of ['gggggg', 'kttggl', 'ktgl', 'kkkttttttggggggggllll', 'kkkkkttttttttttggggggggggggggllllllllll', 'ttttttttttttttttttttttttttttttggggggggggggggggggggggggggllll']) {
      const n = await open(mix)
      for (let i = 0; i < 40; i++) { const p = await n.step(); if (p.kind === 'winners') break }
      const { state } = await n.state(), r = state.results.at(-1)!
      expect(state.phase.kind).toBe('winners')
      expect(Math.max(...Object.values(r.points))).toBeGreaterThan(300)
      if (mix === 'gggggg') expect(r.extra).toBe(undefined)
    }
  })

  it('somebody of a generation that was not there yet rides along', async () => {
    const n = await open('ttttgggg')
    const id = await n.join('Late Kid', 'kids')
    expect((await view(n, id)).data.group).toBe('Teens & Twenties')
    await answer(n, 8, true, 2000)
    for (let p = 0; p < 8; p++) await answer(n, p, false, 2100 + p)
    expect((await game(n)).last!.runs[0]).toEqual({ right: 1, of: 5 })
  })
})

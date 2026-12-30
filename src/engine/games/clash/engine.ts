import { CLASH, CLASH_PRACTICE } from '@/content/clash'
import { GENERATIONS, type ClashQuestion, type Generation } from '@/content/types'
import { deal } from '../../pick'
import { give } from '../../points'
import { readFor } from '../../phase'
import type { Award, GameCtx, GameModule, Note, Over, PhoneScreen, Player, PlayerId, Step } from '../../types'
import { BEATS } from './beats'
import { best, cupText, cupWinners, makeGroups, pct, remark, WORLD, type Group, type Run } from './race'

/** Game 5. Questions from four worlds, one per generation; after each one the generations race down the piste. */
export interface ClashState {
  i: number
  /** question ids, and for each the order its choices are shown in (0 is the right one) */
  qs: string[]
  orders: number[][]
  step: 'ask' | 'reveal'
  /** the sledges, decided once at the start */
  groups: Group[]
  /** stars so far, and right answers over the whole game */
  stars: number[]
  sums: Run[]
  /** right answers in a row: now, and the longest */
  row: Record<PlayerId, [now: number, best: number]>
  /** the question the fewest people knew */
  hardest: { id: string; knew: PlayerId[]; of: number } | null
  /** how the question on screen went */
  last: { picks: Record<PlayerId, number>; quick: PlayerId[]; runs: Run[]; best: number[]; knew: PlayerId[]; here: number } | null
}

const SECS = 20
/** the snowflake on the clock has melted after this long */
export const QUICK_MS = 7000
/** what is stored for an answer: the choice, and how long after opening it arrived */
interface Pick { c: number; t: number }

const ALL: ClashQuestion[] = [...CLASH, CLASH_PRACTICE]
const ask = (s: ClashState) => ALL.find(q => q.id === s.qs[s.i])!
const choices = (s: ClashState) => s.orders[s.i]!.map(k => ask(s).choices[k]!)
const rightAt = (s: ClashState) => s.orders[s.i]!.indexOf(0)
const groupOf = (s: ClashState, g: Generation) => s.groups.findIndex(x => x.gens.includes(g))

/** One question from each world, then again but harder: every world comes up equally, and never twice in a row. */
function draw(c: GameCtx): ClashQuestion[] {
  if (c.practice) return [CLASH_PRACTICE]
  const out: ClashQuestion[] = []
  for (const level of (c.short ? [1, 2] : [1, 2, 3]) as (1 | 2 | 3)[]) {
    let order = c.rng.shuffle(GENERATIONS)
    if (order[0] === out.at(-1)?.world) order = [...order.slice(1), order[0]!]
    for (const w of order) out.push(deal(c, 'clash', CLASH.filter(q => q.world === w && q.level === level), 1)[0]!)
  }
  return out
}

function question(c: GameCtx, s: ClashState): Step<ClashState> {
  const id = s.qs[s.i]!
  return { s: { ...s, step: 'ask', last: null }, phase: { kind: 'clash.ask', secs: SECS, accept: true, readMs: readFor(ask(s).text), say: [`clash-${id}`] }, used: { clash: [id] } }
}

function finish(c: GameCtx, s: ClashState): Over<ClashState> {
  const known = new Set(c.players.map(p => p.id)), notes: Note[] = []
  const rows = Object.entries(s.row).filter(([id]) => known.has(id)), top = Math.max(0, ...rows.map(([, r]) => r[1]))
  if (top >= 3) notes.push({ game: 'clash', kind: 'streak', players: rows.filter(([, r]) => r[1] === top).map(([id]) => id), n: top })
  const h = s.hardest
  if (h && h.of >= 4 && h.knew.length <= h.of * 0.34) notes.push({ game: 'clash', kind: 'stumped', players: h.knew.filter(id => known.has(id)), n: h.knew.length, text: ALL.find(q => q.id === h.id)!.text, id: h.id })
  const won = cupWinners(s.stars, s.sums)
  return { over: true, s, notes, ...(won.length ? { extra: { title: 'Generation Cup', text: cupText(s.groups, won) } } : {}) }
}

export const clash: GameModule<ClashState> = {
  id: 'clash',
  start(c) {
    const qs = draw(c), groups = makeGroups(c)
    return question(c, {
      i: 0, qs: qs.map(q => q.id), orders: qs.map(() => c.rng.shuffle([0, 1, 2, 3])), step: 'ask', groups,
      stars: groups.map(() => 0), sums: groups.map(() => ({ right: 0, of: 0 })), row: {}, hardest: null, last: null,
    })
  },
  next(c, s) {
    if (s.step !== 'ask') return this.skip(c, s)
    const q = ask(s), right = rightAt(s), key = `clash:${q.id}`
    // the host may have removed somebody in the middle of the question
    const who = new Map(c.players.map(p => [p.id, p]))
    const subs = c.subs.filter(x => x.key === 'a' && who.has(x.player))
    const picks: Record<PlayerId, number> = {}, quick: PlayerId[] = [], knew: PlayerId[] = [], awards: Award[] = []
    for (const x of subs) {
      const v = x.value as Pick, t = x.at - c.phase.opensAt
      picks[x.player] = v.c
      if (v.c !== right) continue
      knew.push(x.player)
      awards.push(give('clash', `${key}:right`, x.player, 'correct'))
      // after a pause the clock has moved on, so an answer from before it uses the time noted when it arrived
      if ((c.phase.resumeAt !== null ? v.t : t) <= QUICK_MS) { quick.push(x.player); awards.push(give('clash', `${key}:quick`, x.player, 'quick')) }
      if (who.get(x.player)!.gen !== q.world) awards.push(give('clash', `${key}:travel`, x.player, 'travel'))
    }
    // only the people who are really here count for their sledge
    const here = new Set([...c.present.map(p => p.id), ...Object.keys(picks)]), won = new Set(knew)
    const runs = s.groups.map(g => { const m = [...here].filter(id => g.gens.includes(who.get(id)!.gen)); return { right: m.filter(id => won.has(id)).length, of: m.length } })
    const top = best(runs)
    const row = { ...s.row }
    for (const id of who.keys()) { const [n, b] = row[id] ?? [0, 0], m = won.has(id) ? n + 1 : 0; if (m || row[id]) row[id] = [m, Math.max(b, m)] }
    const hard = s.hardest, share = (h: { knew: PlayerId[]; of: number }) => h.knew.length / Math.max(1, h.of)
    const mine = { id: q.id, knew, of: here.size }
    const st: ClashState = {
      ...s, step: 'reveal', row,
      stars: s.stars.map((n, i) => n + (top.includes(i) ? 1 : 0)), sums: s.sums.map((r, i) => ({ right: r.right + runs[i]!.right, of: r.of + runs[i]!.of })),
      hardest: subs.length && (!hard || share(mine) <= share(hard)) ? mine : hard,
      last: { picks, quick, runs, best: top, knew, here: here.size },
    }
    return { s: st, phase: { kind: 'clash.reveal', secs: (showsCup(c, st) ? BEATS.cupEnd : BEATS.end) / 1000, punch: BEATS.right }, awards }
  },
  skip(c, s) {
    if (s.i + 1 >= s.qs.length) return finish(c, s)
    return question(c, { ...s, i: s.i + 1 })
  },
  waitFor: (c, s) => (s.step === 'ask' ? c.present.map(p => p.id) : []),
  submit(c, s, _me, key, value) {
    if (s.step !== 'ask' || key !== 'a') return { error: 'closed' }
    if (![0, 1, 2, 3].includes(value as number)) return { error: 'Tap one of the four answers.' }
    return { store: { key: 'a', value: { c: value, t: Math.max(0, c.now - c.phase.opensAt) }, mode: 'first' } }
  },
  tv(c, s) {
    const q = ask(s)
    const base = { i: s.i, n: s.qs.length, step: s.step, text: q.text, world: WORLD[q.world], sled: GENERATIONS.indexOf(q.world), choices: choices(s) }
    if (s.step === 'ask' || !s.last) return base
    const { picks, runs, best, knew, here } = s.last, picked: PlayerId[][] = [[], [], [], []]
    for (const [id, k] of Object.entries(picks)) picked[k]!.push(id)
    const nameOf = (id: PlayerId) => c.players.find(p => p.id === id)?.name ?? 'Somebody'
    const won = showsCup(c, s) ? cupWinners(s.stars, s.sums) : null
    return {
      ...base, right: rightAt(s), picked, fact: q.fact, knew: knew.length, here,
      race: runs.map((r, i) => ({ name: s.groups[i]!.name, sled: s.groups[i]!.sled, pct: pct(r), of: r.of, star: best.includes(i), stars: s.stars[i]! })),
      hero: knew.length === 1 && here >= 5 ? knew[0] : null,
      remark: remark({ i: s.i, world: q.world, groups: s.groups, runs, best, knew, here, nameOf, answers: Object.keys(picks).length }),
      cup: won && { rows: s.groups.map((g, i) => ({ name: g.name, sled: g.sled, stars: s.stars[i]!, pct: pct(s.sums[i]!), won: won.includes(i) })), text: cupText(s.groups, won) },
    }
  },
  phone(c, s, me) {
    const q = ask(s), g = groupOf(s, me.gen)
    const base = { i: s.i, n: s.qs.length, step: s.step, text: q.text, world: WORLD[q.world], mine: me.gen === q.world, choices: choices(s), group: s.groups[g]?.name ?? null, people: [] }
    if (s.step === 'ask' || !s.last) return base
    const run = s.last.runs[g]
    return {
      ...base, lookUp: true, picked: s.last.picks[me.id] ?? null, right: rightAt(s), result: resultOf(s, me, q),
      sledge: run && s.groups.length > 1 ? { pct: pct(run), star: s.last.best.includes(g) } : null,
      cup: showsCup(c, s) ? { mine: cupWinners(s.stars, s.sums).includes(g), text: cupText(s.groups, cupWinners(s.stars, s.sums)) } : null,
    }
  },
  bot(_c, s, me, rng) {
    if (s.step !== 'ask' || rng() < 0.03) return [] // somebody is always getting a drink
    const q = ask(s), right = rightAt(s)
    const sure = me.gen === q.world ? 0.86 - 0.08 * q.level : [0.8, 0.52, 0.34][q.level - 1]!
    return [{ key: 'a', value: rng() < sure ? right : (right + 1 + rng.int(3)) % 4, at: rng() < 0.03 ? 0.93 : 0.12 + 0.6 * rng() ** 1.4 }]
  },
  estimate: (_n, _t, short) => (short ? 8 : 12) * (5.5 + SECS * 0.7 + BEATS.end / 1000) + 7,
}

/** The last reveal goes on to the Generation Cup, unless there was nobody to race against. */
const showsCup = (c: GameCtx, s: ClashState) => !c.practice && s.i + 1 >= s.qs.length && cupWinners(s.stars, s.sums).length > 0

const RIGHT = ['You knew it!', 'Exactly right', 'Look at you!', 'Somebody paid attention', 'Too easy for you']
const QUICK = ['Lightning!', 'Quick and right', 'You barely blinked']
const OLDER = ['An old soul!', 'Wise for your age', 'Were you there?']
const YOUNGER = ['Young at heart!', 'Still cool', 'How do you know that?']
const WRONG = ['Not this time', 'Nice try', 'So sure. So wrong.', 'It was worth a try']
const OWN = ['But this was your world!', 'We will tell nobody']
const LATE = ['The time ran away', 'Too slow this time']
const ROW = ['', '', '', 'Three in a row!', 'Four in a row!', 'Five in a row!', 'Six in a row!', 'Seven in a row!', 'Eight in a row!', 'Nine in a row!', 'Ten in a row!', 'Eleven in a row!', 'All twelve!']

/** The words on this phone. Neighbours get different ones, so nobody reads the same thing off the next screen. */
function resultOf(s: ClashState, me: Player, q: ClashQuestion): NonNullable<PhoneScreen['result']> {
  const { picks, quick, knew, here } = s.last!, pick = picks[me.id]
  const vary = (list: string[]) => list[(s.i + me.joinedAt + me.name.length) % list.length]!
  const line = q.choices[0], was = `It was: ${line}`
  if (pick === undefined) return { mood: 'wrong', title: vary(LATE), line: was }
  if (!knew.includes(me.id)) return { mood: 'wrong', title: vary(me.gen === q.world ? OWN : WRONG), line: was }
  if (knew.length === 1 && here >= 5) return { mood: 'star', title: 'Only you knew it!', line }
  const run = s.row[me.id]?.[0] ?? 0
  if (run >= 3) return { mood: 'right', title: ROW[Math.min(run, 12)]!, line }
  const far = GENERATIONS.indexOf(q.world) - GENERATIONS.indexOf(me.gen)
  return { mood: 'right', title: vary(far > 0 ? OLDER : far < 0 ? YOUNGER : quick.includes(me.id) ? QUICK : RIGHT), line }
}

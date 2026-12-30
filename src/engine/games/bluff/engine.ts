import { BLUFFS, PRACTICE_BLUFF } from '@/content/bluff'
import { isRude } from '@/server/text'
import { deal } from '../../pick'
import { give } from '../../points'
import { readFor } from '../../phase'
import type { Award, GameCtx, GameModule, Note, PhaseSpec, Player, PlayerId, Step } from '../../types'
import { isBlank, isTruth, same, shout, tidy } from './answers'
import { botLie } from './bots'
import { revealPlan, type RevealPlan } from './reveal'
import { resultFor } from './result'

/** One lie of a team. Two people who wrote the same thing share it. */
export interface Idea { id: PlayerId; by: PlayerId[]; team: number; text: string; at: number }
/** One slab of ice. `teams` is empty for the truth and for the game's own fakes. */
export interface Option { id: string; text: string; truth: boolean; teams: number[]; by: PlayerId[] }

/** Game 2. Every team invents a lie to fill the gap; everyone looks for the truth among them. */
export interface BluffState {
  i: number
  facts: string[]
  step: 'write' | 'vote' | 'pick' | 'reveal'
  ideas: Idea[]
  /** who likes whose idea: voter → writer */
  likes: Record<PlayerId, PlayerId>
  /** they typed the truth, and what exactly. Nobody hears about it before the reveal */
  wrote: Record<PlayerId, string>
  options: Option[]
  /** who picked which option, known from the reveal on */
  picks: Record<PlayerId, string>
  plan: RevealPlan | null
}

const ROUNDS = 5
const ROUNDS_SHORT = 3
const WRITE_SECS = 45, VOTE_SECS = 12, PICK_SECS = 25
export const PRACTICE_WRITE_SECS = 25

export const factOf = (s: BluffState) => [PRACTICE_BLUFF, ...BLUFFS].find(f => f.id === s.facts[s.i])!
const teamOf = (c: GameCtx, id: PlayerId) => c.players.find(p => p.id === id)?.team ?? null
const count = <K,>(ks: K[]) => ks.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map<K, number>())

/** What each team has come up with so far, in the order it arrived. Typed truths are kept apart. */
function gather(c: GameCtx, s: BluffState): Pick<BluffState, 'ideas' | 'wrote'> {
  const ideas: Idea[] = [], wrote: BluffState['wrote'] = {}
  for (const x of c.subs.filter(x => x.key === 'a').sort((a, b) => a.at - b.at)) {
    const team = teamOf(c, x.player), text = String(x.value)
    if (team === null) continue
    if (isTruth(factOf(s), text)) { wrote[x.player] = text; continue }
    const twin = ideas.find(i => i.team === team && same(i.text, text))
    if (twin) twin.by.push(x.player); else ideas.push({ id: x.player, by: [x.player], team, text, at: x.at })
  }
  return { ideas, wrote }
}
/** Likes sent on this screen, on top of the ones given earlier. */
const likesNow = (c: GameCtx, s: BluffState, key: string) => ({ ...s.likes, ...Object.fromEntries(c.subs.filter(x => x.key === key).map(x => [x.player, x.value as PlayerId])) })
const fansOf = (i: Idea, likes: Record<PlayerId, PlayerId>, c: GameCtx) => Object.keys(likes).filter(v => i.by.includes(likes[v]!) && !i.by.includes(v) && teamOf(c, v) === i.team)
/** Most likes, then the earliest. */
export const favourite = (c: GameCtx, ideas: Idea[], likes: Record<PlayerId, PlayerId>) =>
  ideas.reduce<Idea | null>((best, i) => (!best || fansOf(i, likes, c).length > fansOf(best, likes, c).length ? i : best), null)
const choosing = (ideas: Idea[]) => [...count(ideas.map(i => i.team))].filter(([, n]) => n > 1).map(([t]) => t)

/** Every team's lie, the truth, and the game's own fakes until there are enough. The same lie from two teams is one slab. */
export function makeOptions(c: GameCtx, s: BluffState): Option[] {
  const f = factOf(s)
  const lies: Omit<Option, 'id'>[] = []
  for (let t = 0; t < c.teams.length; t++) {
    const mine = favourite(c, s.ideas.filter(i => i.team === t), s.likes)
    if (!mine) continue
    const twin = lies.find(l => same(l.text, mine.text))
    if (twin) { twin.teams.push(t); twin.by.push(...mine.by) } else lies.push({ text: shout(mine.text), truth: false, teams: [t], by: [...mine.by] })
  }
  const want = Math.max(4, c.teams.length + 1) - 1
  for (const fake of c.rng.shuffle(f.fakes)) {
    if (lies.length >= want) break
    if (!isTruth(f, fake) && !lies.some(l => same(l.text, fake))) lies.push({ text: shout(fake), truth: false, teams: [], by: [] })
  }
  return c.rng.shuffle([...lies, { text: shout(f.truth), truth: true, teams: [], by: [] }]).map((o, i) => ({ id: String(i), ...o }))
}

const spec = (kind: string, secs: number, o: Partial<PhaseSpec> = {}): PhaseSpec => ({ kind: `bluff.${kind}`, secs, accept: true, ...o })

function write(c: GameCtx, s: BluffState): Step<BluffState> {
  const st: BluffState = { ...s, step: 'write', ideas: [], likes: {}, wrote: {}, options: [], picks: {}, plan: null }
  const f = factOf(st)
  return { s: st, phase: spec('write', c.practice ? PRACTICE_WRITE_SECS : WRITE_SECS, { slow: true, readMs: readFor(f.text), say: [`bluff-${f.id}`] }), counts: true, used: { bluff: [f.id] } }
}
function pick(c: GameCtx, s: BluffState): Step<BluffState> {
  const options = makeOptions(c, s)
  // the slabs slide in one after another; answers open when the last one has landed
  return { s: { ...s, step: 'pick', options }, phase: spec('pick', PICK_SECS, { readMs: 1300 + options.length * 220, say: [`bluff-pick-${1 + (s.i % 3)}`] }), counts: false }
}

function reveal(c: GameCtx, s0: BluffState): Step<BluffState> {
  const f = factOf(s0), key = `bluff:${f.id}`
  const picks = Object.fromEntries(c.subs.filter(x => x.key === 'a').map(x => [x.player, x.value as string]))
  const fell = count(Object.values(picks)), n = (o: Option) => fell.get(o.id) ?? 0
  const plan = revealPlan(s0.options.map(o => ({ id: o.id, truth: o.truth, n: n(o) })), readFor(f.fact))
  const s: BluffState = { ...s0, step: 'reveal', picks, plan }
  const awards: Award[] = [], notes: Note[] = []
  const truth = s.options.find(o => o.truth)!
  const lies = s.options.filter(o => o.teams.length && n(o) > 0), best = Math.max(0, ...lies.map(n))
  for (const p of c.players) {
    const mine = picks[p.id]
    // writing the truth is finding it, and it pays only once
    if (mine === truth.id || p.id in s.wrote) awards.push(give('bluff', `${key}:truth`, p.id, 'truth'))
    if (p.id in s.wrote) awards.push(give('bluff', `${key}:wrote`, p.id, 'wrotetruth'))
    if (mine !== undefined && mine !== truth.id) awards.push(give('bluff', `${key}:bitten`, p.id, 'bitten'))
    const lie = lies.find(o => o.teams.includes(p.team ?? -1))
    if (lie) awards.push(give('bluff', `${key}:lie`, p.id, n(lie) === best ? 'bestlie' : 'lie'))
    if (lies.some(o => o.by.includes(p.id))) awards.push(give('bluff', `${key}:writer`, p.id, 'writer'))
  }
  for (const o of lies) notes.push({ game: 'bluff', kind: 'lie', players: o.by, n: n(o), text: o.text, id: f.id })
  return { s, phase: { kind: 'bluff.reveal', secs: plan.ms / 1000, punch: plan.truthAt }, awards, notes }
}

export const bluff: GameModule<BluffState> = {
  id: 'bluff',
  start(c) {
    const facts = c.practice ? [PRACTICE_BLUFF.id] : deal(c, 'bluff', BLUFFS, c.short ? ROUNDS_SHORT : ROUNDS).map(f => f.id)
    return write(c, { i: 0, facts, step: 'write', ideas: [], likes: {}, wrote: {}, options: [], picks: {}, plan: null })
  },
  next(c, s) {
    if (s.step === 'write') {
      const st: BluffState = { ...s, ...gather(c, s), likes: likesNow(c, s, 'like') }
      // every team has one lie at most: nothing to choose
      if (!choosing(st.ideas).length) return pick(c, st)
      return { s: { ...st, step: 'vote' }, phase: spec('vote', VOTE_SECS, { readMs: 900, say: [`bluff-vote-${1 + (s.i % 2)}`] }), counts: false }
    }
    if (s.step === 'vote') return pick(c, { ...s, likes: likesNow(c, s, 'a') })
    if (s.step === 'pick') return reveal(c, s)
    return this.skip(c, s)
  },
  skip(c, s) {
    if (s.i + 1 >= s.facts.length) return { over: true, s }
    return write(c, { ...s, i: s.i + 1 })
  },
  waitFor(c, s) {
    if (s.step === 'write' || s.step === 'pick') return c.present.map(p => p.id)
    if (s.step !== 'vote') return []
    // only people who wrote something and still have a favourite to choose; the others must not lose their place for sitting this one out
    const teams = choosing(s.ideas)
    return c.present.filter(p => p.team !== null && teams.includes(p.team) && s.ideas.some(i => i.by.includes(p.id)) && !s.ideas.some(i => i.by.includes(s.likes[p.id]!))).map(p => p.id)
  },
  submit(c, s, me, key, value) {
    if (s.step === 'write' && key === 'a') {
      const text = tidy(value)
      if (!text || isBlank(text)) return { error: 'Write a word or two first.' }
      if (isRude(text)) return { error: 'Keep it clean enough for teta to read out loud.' }
      // the truth is taken like any other idea, without a hint
      return { store: { key: 'a', value: text, mode: 'last' } }
    }
    if ((s.step === 'write' && key === 'like') || (s.step === 'vote' && key === 'a')) {
      const ideas = s.step === 'write' ? gather(c, s).ideas : s.ideas
      if (value === null && s.step === 'write') return { store: { key, value, mode: 'last' } }
      const idea = ideas.find(i => i.team === me.team && i.by.includes(value as string))
      if (!idea) return { error: 'That idea just changed. Pick again.' }
      if (idea.by.includes(me.id)) return { error: "Pick a teammate's idea, not your own." }
      return { store: { key, value: idea.id, mode: 'last' } }
    }
    if (s.step === 'pick' && key === 'a') {
      const o = s.options.find(o => o.id === value)
      if (!o) return { error: 'Pick one of the answers.' }
      if (me.team !== null && o.teams.includes(me.team)) return { error: "That one is your own team's lie." }
      return { store: { key: 'a', value: o.id, mode: 'first' } }
    }
    return { error: 'closed' }
  },
  tv(c, s) {
    const f = factOf(s)
    const base = { i: s.i, n: s.facts.length, text: f.text, step: s.step }
    if (s.step === 'write') return base
    if (s.step === 'vote') return { ...base, choosing: choosing(s.ideas), caught: c.teams.map((_, t) => [...s.ideas.flatMap(i => i.by), ...Object.keys(s.wrote)].filter(id => teamOf(c, id) === t).length) }
    if (s.step === 'pick') return { ...base, options: s.options.map(o => ({ id: o.id, text: o.text })) }
    return { ...base, plan: s.plan, fact: f.fact, wrote: Object.keys(s.wrote), options: s.options.map(o => ({ ...o, picked: Object.keys(s.picks).filter(id => s.picks[id] === o.id) })) }
  },
  phone(c, s, me) {
    const base = { i: s.i, n: s.facts.length, text: factOf(s).text, step: s.step }
    const team = c.players.filter(p => p.team === me.team).map(p => p.id)
    if (s.step === 'write') return { ...base, ideas: ideasFor(c, s, me), people: team }
    if (s.step === 'vote') return { ...base, ideas: ideasFor(c, s, me), people: team, choose: choosing(s.ideas).includes(me.team ?? -1) }
    if (s.step === 'pick') return { ...base, people: [], options: s.options.map(o => ({ id: o.id, text: o.text, mine: me.team !== null && o.teams.includes(me.team) })) }
    return { ...base, people: [], lookUp: true, truth: shout(factOf(s).truth), fact: factOf(s).fact, result: resultFor(c, s, me) }
  },
  live(c, s, who) {
    // the TV counts the ideas itself, from who has answered
    if (who === 'tv') return null
    return s.step === 'write' || s.step === 'vote' ? { ideas: ideasFor(c, s, who) } : null
  },
  bot(c, s, me, rng) {
    if (s.step === 'write') {
      const text = botLie(factOf(s), rng), at = 0.12 + 0.75 * rng()
      const other = rng.shuffle(gather(c, s).ideas.filter(i => i.team === me.team && !i.by.includes(me.id)))[0]
      return [...(text ? [{ key: 'a', value: text, at }] : []), ...(other && rng() < 0.6 ? [{ key: 'like', value: other.id, at: Math.min(0.97, at + 0.1 + 0.3 * rng()) }] : [])]
    }
    if (s.step === 'vote') {
      const others = s.ideas.filter(i => i.team === me.team && !i.by.includes(me.id))
      return others.length && choosing(s.ideas).includes(me.team!) && rng() < 0.85 ? [{ key: 'a', value: rng.pick(others).id, at: 0.15 + 0.6 * rng() }] : []
    }
    if (s.step === 'pick' && rng() < 0.97) {
      const ok = s.options.filter(o => !o.teams.includes(me.team ?? -1))
      return [{ key: 'a', value: (rng() < 0.22 ? ok.find(o => o.truth)! : rng.pick(ok)).id, at: rng() < 0.08 ? 0.96 : 0.15 + 0.65 * rng() }]
    }
    return []
  },
  /** measured over whole evenings; the 45 is what its practice round takes longer than the others' */
  estimate: (n, teams, short) => (short ? ROUNDS_SHORT : ROUNDS) * (33 + (WRITE_SECS + VOTE_SECS + PICK_SECS) * (n > 14 ? 1 : 0.8) + teams * 2) + 45,
}

export interface TeamIdea { id: PlayerId; by: PlayerId[]; text: string; likes: PlayerId[]; mine: boolean }
/** My team's ideas and who likes them. A typed truth is seen only by the person who typed it, or the whole team would know. */
function ideasFor(c: GameCtx, s: BluffState, me: Player): TeamIdea[] {
  const now = s.step === 'write' ? gather(c, s) : s, likes = likesNow(c, s, s.step === 'write' ? 'like' : 'a')
  const ideas: TeamIdea[] = now.ideas.filter(i => i.team === me.team).map(i => ({ id: i.id, by: i.by, text: i.text, likes: fansOf(i, likes, c), mine: i.by.includes(me.id) }))
  return me.id in now.wrote ? [...ideas, { id: me.id, by: [me.id], text: now.wrote[me.id]!, likes: [], mine: true }] : ideas
}

import { LIKELY } from '@/content/likely'
import { deal } from '../../pick'
import { readFor } from '../../phase'
import type { Award, GameCtx, GameModule, PlayerId, Step } from '../../types'

/** Game 6. Everyone votes for one person; the family's top pick is crowned. */
export interface LikelyState {
  i: number
  prompts: string[]
  step: 'vote' | 'reveal' | 'speech'
  /** after the vote: every counted person, most votes first */
  tally: { id: PlayerId; votes: number }[]
  crowned: PlayerId[]
  points: Record<PlayerId, number>
  speech: 'defend' | 'guilty' | 'recount' | null
}

const ROUNDS = 8
const ROUNDS_SHORT = 5
const prompt = (s: LikelyState) => LIKELY.find(p => p.id === s.prompts[s.i])!
const voteSecs = (n: number) => (n <= 24 ? 20 : n <= 40 ? 25 : 30)
const REVEAL_SECS = 9
const SPEECH_SECS = 9

function vote(c: GameCtx, s: LikelyState): Step<LikelyState> {
  const st: LikelyState = { ...s, step: 'vote', tally: [], crowned: [], points: {}, speech: null }
  return { s: st, phase: { kind: 'likely.vote', secs: voteSecs(c.present.length), accept: true, readMs: readFor(prompt(st).text), say: [`likely-${st.prompts[st.i]}`] }, used: { likely: [st.prompts[st.i]!] } }
}

export const likely: GameModule<LikelyState> = {
  id: 'likely',
  start(c) {
    const n = c.short ? ROUNDS_SHORT : ROUNDS
    return vote(c, { i: 0, prompts: deal(c, 'likely', LIKELY, n).map(p => p.id), step: 'vote', tally: [], crowned: [], points: {}, speech: null })
  },
  next(c, s) {
    if (s.step === 'vote') {
      const votes = c.subs.filter(x => x.key === 'a')
      const count = new Map<PlayerId, number>()
      for (const v of votes) count.set(v.value as string, (count.get(v.value as string) ?? 0) + 1)
      const tally = [...count].map(([id, v]) => ({ id, votes: v })).sort((a, b) => b.votes - a.votes)
      if (!tally.length) return this.skip(c, s)
      const crowned = tally.filter(t => t.votes === tally[0]!.votes).map(t => t.id)
      const awards: Award[] = []
      const key = `likely:${s.prompts[s.i]}`
      for (const v of votes) if (crowned.includes(v.value as string)) awards.push({ game: 'likely', key: `${key}:match`, player: v.player, points: 100, reason: 'match' })
      for (const id of crowned) awards.push({ game: 'likely', key: `${key}:crown`, player: id, points: 50, reason: 'crowned' })
      const points: Record<PlayerId, number> = {}
      for (const a of awards) points[a.player] = (points[a.player] ?? 0) + a.points
      return { s: { ...s, step: 'reveal', tally, crowned, points }, phase: { kind: 'likely.reveal', secs: REVEAL_SECS, punch: 4450 }, awards, spot: crowned.slice(0, 3) }
    }
    // a crown shared by many people has no single speech
    if (s.step === 'reveal' && s.crowned.length <= 3) {
      return { s: { ...s, step: 'speech' }, phase: { kind: 'likely.speech', secs: SPEECH_SECS, say: [`likely-speech-${1 + (s.i % 4)}`] } }
    }
    return this.skip(c, s)
  },
  skip(c, s) {
    if (s.i + 1 >= s.prompts.length) return { over: true, s }
    return vote(c, { ...s, i: s.i + 1 })
  },
  waitFor: (c, s) => (s.step === 'vote' ? c.present.map(p => p.id) : []),
  submit(c, s, me, key, value) {
    if (s.step === 'vote' && key === 'a') {
      if (!c.players.some(p => p.id === value)) return { error: 'Pick someone from the list.' }
      return { store: { key: 'a', value, mode: 'first' } }
    }
    if (s.step === 'speech' && key === 'speech' && s.crowned.includes(me.id) && !s.speech && ['defend', 'guilty', 'recount'].includes(value as string)) {
      return { state: { ...s, speech: value as LikelyState['speech'] } }
    }
    return { error: 'closed' }
  },
  tv(c, s) {
    const p = prompt(s)
    const base = { i: s.i, n: s.prompts.length, text: p.text, step: s.step }
    if (s.step === 'vote') return base
    return { ...base, crown: p.crown, tally: s.tally.slice(0, 8), crowned: s.crowned, voters: Object.values(s.points).filter(v => v >= 100).length, speech: s.speech }
  },
  phone(c, s, me) {
    const p = prompt(s)
    const base = { i: s.i, n: s.prompts.length, text: p.text, step: s.step }
    if (s.step === 'vote') return { ...base, people: 'all' }
    return {
      ...base, lookUp: true, people: s.crowned.slice(0, 4), crowned: s.crowned.slice(0, 4), iAmCrowned: s.crowned.includes(me.id),
      points: s.points[me.id] ?? 0, votesForMe: s.tally.find(t => t.id === me.id)?.votes ?? 0, speech: s.speech,
    }
  },
  bot(c, s, me, rng) {
    if (s.step === 'vote') return [{ key: 'a', value: rng() < 0.45 ? c.players[Math.floor(c.players.length * ((s.i * 0.37) % 1))]!.id : rng.pick(c.players).id, at: 0.15 + 0.5 * rng() }]
    if (s.step === 'speech' && s.crowned.includes(me.id)) return [{ key: 'speech', value: rng.pick(['defend', 'guilty', 'recount']), at: 0.2 }]
    return []
  },
  estimate: (n, _t, short) => (short ? ROUNDS_SHORT : ROUNDS) * (4 + voteSecs(n) * 0.75 + REVEAL_SECS + SPEECH_SECS),
}

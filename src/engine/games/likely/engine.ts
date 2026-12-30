import { LIKELY } from '@/content/likely'
import { deal } from '../../pick'
import { give } from '../../points'
import { readFor } from '../../phase'
import type { Award, GameCtx, GameModule, PhoneScreen, PlayerId, Step } from '../../types'

/** Game 6. Everyone votes for one person; the family's top pick is crowned. */
export interface LikelyState {
  i: number
  prompts: string[]
  step: 'vote' | 'reveal' | 'speech'
  /** after the vote: every counted person, most votes first */
  tally: { id: PlayerId; votes: number }[]
  /** first, second and third place. A place needs at least two votes; ties share it */
  places: { votes: number; ids: PlayerId[] }[]
  crowned: PlayerId[]
  /** who picked whom, kept so each phone can say how it went */
  votes?: Record<PlayerId, PlayerId>
  speech: 'defend' | 'guilty' | 'recount' | null
}

const ROUNDS = 8
const ROUNDS_SHORT = 4
const prompt = (s: LikelyState) => LIKELY.find(p => p.id === s.prompts[s.i])!
const voteSecs = (n: number) => (n <= 24 ? 20 : n <= 40 ? 25 : 30)
const REVEAL_SECS = 9
const SPEECH_SECS = 9

function vote(c: GameCtx, s: LikelyState): Step<LikelyState> {
  const st: LikelyState = { ...s, step: 'vote', tally: [], places: [], crowned: [], speech: null }
  return { s: st, phase: { kind: 'likely.vote', secs: voteSecs(c.present.length), accept: true, readMs: readFor(prompt(st).text), say: [`likely-${st.prompts[st.i]}`] }, used: { likely: [st.prompts[st.i]!] } }
}

export const likely: GameModule<LikelyState> = {
  id: 'likely',
  start(c) {
    const n = c.practice ? 1 : c.short ? ROUNDS_SHORT : ROUNDS
    return vote(c, { i: 0, prompts: deal(c, 'likely', LIKELY, n).map(p => p.id), step: 'vote', tally: [], places: [], crowned: [], speech: null })
  },
  next(c, s) {
    if (s.step === 'vote') {
      const votes = c.subs.filter(x => x.key === 'a')
      const count = new Map<PlayerId, number>()
      for (const v of votes) count.set(v.value as string, (count.get(v.value as string) ?? 0) + 1)
      const tally = [...count].map(([id, v]) => ({ id, votes: v })).sort((a, b) => b.votes - a.votes)
      if (!tally.length) return this.skip(c, s)
      const places = [...new Set(tally.map(t => t.votes))].filter(v => v >= 2).slice(0, 3).map(v => ({ votes: v, ids: tally.filter(t => t.votes === v).map(t => t.id) }))
      const crowned = places[0]?.ids ?? []
      const awards: Award[] = []
      const key = `likely:${s.prompts[s.i]}`
      for (const v of votes) { const at = places.findIndex(p => p.ids.includes(v.value as string)); if (at === 0 || at === 1) awards.push(give('likely', `${key}:vote`, v.player, at === 0 ? 'match' : 'near')) }
      // worth no points, but counted for the awards at the end
      for (const id of crowned) awards.push(give('likely', `${key}:crown`, id, 'crowned'))
      return { s: { ...s, step: 'reveal', tally, places, crowned, votes: Object.fromEntries(votes.map(v => [v.player, v.value as PlayerId])) }, phase: { kind: 'likely.reveal', secs: crowned.length ? REVEAL_SECS : 5, punch: crowned.length ? 4450 : 900 }, awards, spot: crowned.slice(0, 3), notes: crowned.length === 1 ? [{ game: 'likely', kind: 'crown', players: crowned, n: places[0]!.votes, text: prompt(s).text }] : [] }
    }
    // a crown shared by many people has no single speech, and a practice round needs none
    if (s.step === 'reveal' && !c.practice && s.crowned.length && s.crowned.length <= 3) {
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
    return { ...base, crown: p.crown, places: s.places, crowned: s.crowned, speech: s.speech }
  },
  phone(c, s, me) {
    const p = prompt(s)
    const base = { i: s.i, n: s.prompts.length, text: p.text, step: s.step }
    if (s.step === 'vote') return { ...base, people: 'all' }
    const mine = c.phase.kind === 'likely.reveal' ? s.votes?.[me.id] : undefined
    const at = s.places.findIndex(p => mine !== undefined && p.ids.includes(mine))
    const top = s.crowned.map(id => c.players.find(p => p.id === id)?.name).filter(Boolean)
    const iAmCrowned = s.crowned.includes(me.id), votesForMe = s.tally.find(t => t.id === me.id)?.votes ?? 0
    const picked = top.length > 2 ? `${top.length} people share it.` : `The family picked ${top.join(' and ')}.`
    const result: PhoneScreen['result'] = iAmCrowned ? { mood: 'star', title: "It's you!", line: votesForMe === 1 ? 'One person said so.' : `${votesForMe} people said so.` }
      : !s.crowned.length ? { mood: 'watch', title: 'Nobody agrees!', line: 'So nobody gets the points.' }
        : at === 0 ? { mood: 'right', title: 'You know this family', line: picked }
          : at === 1 ? { mood: 'close', title: 'So close', line: `${picked} Yours came second.` }
            : { mood: 'wrong', title: mine ? 'Not this time' : 'Too slow this time', line: picked }
    return { ...base, lookUp: true, people: s.crowned.slice(0, 4), crowned: s.crowned.slice(0, 4), iAmCrowned, votesForMe, speech: s.speech, result }
  },
  bot(c, s, me, rng) {
    if (s.step === 'vote') return [{ key: 'a', value: rng() < 0.45 ? c.players[Math.floor(c.players.length * ((s.i * 0.37) % 1))]!.id : rng.pick(c.players).id, at: 0.15 + 0.5 * rng() }]
    if (s.step === 'speech' && s.crowned.includes(me.id)) return [{ key: 'speech', value: rng.pick(['defend', 'guilty', 'recount']), at: 0.2 }]
    return []
  },
  estimate: (n, _t, short) => (short ? ROUNDS_SHORT : ROUNDS) * (4 + voteSecs(n) * 0.75 + REVEAL_SECS + SPEECH_SECS),
}

import { LIKELY } from '@/content/likely'
import { deal } from '../../pick'
import { give } from '../../points'
import { readFor } from '../../phase'
import type { Award, GameCtx, GameModule, PhoneScreen, PlayerId, Step } from '../../types'
import { beats, FLOP } from './beats'

/** Game 6. Everyone votes for one person; the family's top pick gets the woolly hat. */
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
  /** what each crowned person answers to the family; an index in REPLIES[i] */
  speech: Record<PlayerId, number>
}

const ROUNDS = 8
const ROUNDS_SHORT = 4
const SPEECH_SECS = 9
/** a reply stays on the TV at least this long */
const REPLY_MS = 3800
/** more people than this share a crown without a speech */
const SPEAKERS = 3
/** "What do you say for yourself?" Three new replies every round: a denial, a confession, something silly. */
export const REPLIES: [string, string, string][] = [
  ['I can explain!', 'Guilty. No regrets.', 'I demand a recount!'],
  ['Who told you?', "Yes, and I'll do it again.", 'Ask my lawyer.'],
  ['It was one time!', 'I learned from the best.', 'That was my twin.'],
  ['Lies! All lies!', 'Finally, you noticed.', 'I blame the cat.'],
  ['You have no proof.', "I'm proud of it.", 'Can I keep the hat?'],
  ['You all do it too!', 'Fine. It was me.', 'No more questions.'],
  ['Me? Never!', 'Obviously me.', 'I would like to call teta.'],
  ['This was a setup.', 'Thank you, thank you.', 'I was hungry.'],
]
const RIGHT = ['You know this family', 'You read their minds', 'Exactly right', 'You saw it coming']
const WRONG = ['Not this time', 'Good guess, wrong cousin', 'The family disagrees', 'Bold choice']
const LATE = ['Too slow this time', 'Your vote missed the bus']

const prompt = (s: LikelyState) => LIKELY.find(p => p.id === s.prompts[s.i])!
const voteSecs = (n: number) => (n <= 24 ? 20 : n <= 40 ? 25 : 30)
const and = (names: string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

function vote(c: GameCtx, s: LikelyState): Step<LikelyState> {
  const st: LikelyState = { ...s, step: 'vote', tally: [], places: [], crowned: [], votes: undefined, speech: {} }
  const id = st.prompts[st.i]!
  return { s: st, phase: { kind: 'likely.vote', secs: voteSecs(c.present.length), accept: true, readMs: readFor(`Who is most likely to ${prompt(st).text}`), say: [`likely-${id}`] }, used: { likely: [id] } }
}

export const likely: GameModule<LikelyState> = {
  id: 'likely',
  start(c) {
    const n = c.practice ? 1 : c.short ? ROUNDS_SHORT : ROUNDS
    // the practice question comes from the end of the list, so it never costs a good one
    const from = c.practice ? LIKELY.slice(-6) : LIKELY
    return vote(c, { i: 0, prompts: deal(c, 'likely', from, n).map(p => p.id), step: 'vote', tally: [], places: [], crowned: [], speech: {} })
  },
  next(c, s) {
    if (s.step === 'vote') {
      // the host may have removed somebody in the middle of the vote
      const known = new Set(c.players.map(p => p.id))
      const votes = c.subs.filter(x => x.key === 'a' && known.has(x.player) && known.has(x.value as string))
      const count = new Map<PlayerId, number>()
      for (const v of votes) count.set(v.value as string, (count.get(v.value as string) ?? 0) + 1)
      const tally = [...count].map(([id, v]) => ({ id, votes: v })).sort((a, b) => b.votes - a.votes)
      const places = [...new Set(tally.map(t => t.votes))].filter(v => v >= 2).slice(0, 3).map(v => ({ votes: v, ids: tally.filter(t => t.votes === v).map(t => t.id) }))
      const crowned = places[0]?.ids ?? []
      const awards: Award[] = []
      const key = `likely:${s.prompts[s.i]}`
      for (const v of votes) { const at = places.findIndex(p => p.ids.includes(v.value as string)); if (at === 0 || at === 1) awards.push(give('likely', `${key}:vote`, v.player, at === 0 ? 'match' : 'near')) }
      // worth no points, but counted for the awards at the end
      for (const id of crowned) awards.push(give('likely', `${key}:crown`, id, 'crowned'))
      const b = beats(places.length)
      return {
        s: { ...s, step: 'reveal', tally, places, crowned, votes: Object.fromEntries(votes.map(v => [v.player, v.value as PlayerId])) },
        phase: crowned.length ? { kind: 'likely.reveal', secs: b.end / 1000, punch: b.hat } : { kind: 'likely.reveal', secs: FLOP.end / 1000, punch: FLOP.fall },
        awards, spot: crowned.slice(0, SPEAKERS), notes: crowned.length === 1 ? [{ game: 'likely', kind: 'crown', players: crowned, n: places[0]!.votes, text: prompt(s).text }] : [],
      }
    }
    // a crown shared by many people has no speech, and a practice round needs none
    if (s.step === 'reveal' && !c.practice && s.crowned.length && s.crowned.length <= SPEAKERS) {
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
    if (s.step === 'speech' && key === 'speech' && s.crowned.includes(me.id) && s.speech[me.id] === undefined && [0, 1, 2].includes(value as number)) {
      const speech = { ...s.speech, [me.id]: value as number }
      // once everybody has spoken the room gets time to laugh, and then the show moves on
      const done = s.crowned.every(id => speech[id] !== undefined || !c.here.some(p => p.id === id)), end = c.phase.endsAt ?? 0
      const endsAt = done ? Math.max(c.phase.startsAt + 5500, c.now + REPLY_MS) : Math.max(end, c.now + REPLY_MS)
      return { state: { ...s, speech }, spec: { endsAt, closesAt: endsAt } }
    }
    return { error: 'closed' }
  },
  tv(c, s) {
    const p = prompt(s)
    const base = { i: s.i, n: s.prompts.length, text: p.text, step: s.step }
    if (s.step === 'vote') return base
    return {
      ...base, id: p.id, crown: p.crown, places: s.places, crowned: s.crowned, silent: !s.tally.length, spread: s.tally.length,
      speech: Object.fromEntries(Object.entries(s.speech).map(([id, k]) => [id, REPLIES[s.i % REPLIES.length]![k]])),
    }
  },
  phone(c, s, me) {
    const p = prompt(s)
    const base = { i: s.i, n: s.prompts.length, text: p.text, step: s.step }
    if (s.step === 'vote') return { ...base, people: 'all' }
    const iAmCrowned = s.crowned.includes(me.id)
    if (s.step === 'speech') {
      const replies = REPLIES[s.i % REPLIES.length]!, mine = s.speech[me.id]
      return { ...base, lookUp: true, people: s.crowned.slice(0, SPEAKERS), crowned: s.crowned, iAmCrowned, ...(iAmCrowned ? { replies, said: mine === undefined ? null : replies[mine] } : {}) }
    }
    const mine = s.votes?.[me.id], self = mine === me.id
    const at = s.places.findIndex(p => mine !== undefined && p.ids.includes(mine))
    const top = s.crowned.map(id => c.players.find(p => p.id === id)?.name).filter(n => n !== undefined)
    const votesForMe = s.tally.find(t => t.id === me.id)?.votes ?? 0
    // every phone picks its own words, so neighbours don't all read the same thing
    const vary = (list: string[]) => list[(s.i + me.joinedAt) % list.length]!
    const picked = top.length > SPEAKERS ? `${top.length} people share the hat.` : `The family picked ${and(top)}.`
    const result: PhoneScreen['result'] = iAmCrowned ? { mood: 'star', title: "It's you!", line: `${votesForMe} people picked you.${self ? ' One of them was you.' : ''}` }
      : !s.tally.length ? { mood: 'watch', title: 'Nobody voted!', line: 'Is everybody at the food?' }
        : !s.crowned.length ? { mood: 'watch', title: 'Nobody agrees!', line: 'Nobody got two votes, so nobody gets points.' }
          : at === 0 ? { mood: 'right', title: vary(RIGHT), line: picked }
            : at === 1 ? { mood: 'close', title: 'So close', line: `${picked} Yours came second.` }
              : { mood: 'wrong', title: vary(mine ? WRONG : LATE), line: `${picked}${at === 2 ? ' Yours came third.' : ''}` }
    // a few votes, but no hat: worth a smile
    const also = !iAmCrowned && votesForMe > 0 ? (votesForMe === 1 ? 'Psst: one person picked you.' : `Psst: ${votesForMe} people picked you.`) : undefined
    return { ...base, lookUp: true, people: s.crowned.slice(0, SPEAKERS), crowned: s.crowned.slice(0, SPEAKERS), iAmCrowned, votesForMe, also, result }
  },
  bot(c, s, me, rng) {
    if (s.step === 'vote') {
      if (rng() < 0.04) return [] // somebody is always getting a drink
      return [{ key: 'a', value: rng() < 0.45 ? c.players[Math.floor(c.players.length * ((s.i * 0.37) % 1))]!.id : rng.pick(c.players).id, at: 0.1 + 0.6 * rng() ** 1.5 }]
    }
    if (s.step === 'speech' && s.crowned.includes(me.id)) return [{ key: 'speech', value: Math.floor(3 * rng()), at: 0.25 + 0.2 * rng() }]
    return []
  },
  estimate: (n, _t, short) => (short ? ROUNDS_SHORT : ROUNDS) * (4.5 + voteSecs(n) * 0.75 + beats(3).end / 1000 + SPEECH_SECS),
}

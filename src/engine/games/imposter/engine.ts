import { IMPOSTER } from '@/content/imposter'
import { deal, fairOrder } from '../../pick'
import { give } from '../../points'
import type { Award, GameCtx, GameModule, PhoneScreen, Player, PlayerId, Step } from '../../types'
import { cleanText, isRude } from '@/server/text'
import { isTruth } from '../bluff/answers'
import { OUT, SAID, THE_END } from './beats'

/**
 * The Imposter, played like the game Mr White. Everybody gets the same secret word, except for a few people: their phone says they
 * are the imposter. One after the other says one word about it, the family votes somebody out, and a caught imposter gets one guess at the word.
 */
export interface ImposterState {
  /** which circle is playing. Up to 20 people play all together; more are split, so that everybody gets a turn to speak */
  i: number
  circles: PlayerId[][]
  words: string[]
  step: 'deal' | 'clue' | 'vote' | 'out' | 'guess' | 'said' | 'end'
  imposters: PlayerId[]
  /** who speaks in this lap, and whose turn it is */
  order: PlayerId[]
  at: number
  /** voted out in this circle */
  out: PlayerId[]
  votes: { by: Record<PlayerId, PlayerId>; out: PlayerId | null; n: number; tie: boolean; /** imposters who were still in the dark after this vote */ hidden: PlayerId[] }[]
  left: number
  guess?: { who: PlayerId; text: string; right: boolean } | null
  won?: 'family' | 'imposters' | null
  /** how often each person has been an imposter */
  was: Record<PlayerId, number>
}

export const CIRCLE = 20
const PRACTICE_CIRCLE = 4
/** with this few people a vote is always about new words, so everybody speaks again before the next one */
const LAPS = 8
export const impostersFor = (n: number) => (n <= 6 ? 1 : n <= 14 ? 2 : 3)
const DEAL_SECS = 20, CLUE_SECS = 15, GUESS_SECS = 30
const voteSecs = (n: number) => (n <= 12 ? 40 : 50)

const wordOf = (s: ImposterState) => IMPOSTER.find(w => w.id === s.words[s.i])!
const inPlay = (c: GameCtx, s: ImposterState) => s.circles[s.i]!.filter(id => !s.out.includes(id) && c.players.some(p => p.id === id))
const hiding = (c: GameCtx, s: ImposterState) => s.imposters.filter(id => !s.out.includes(id) && c.players.some(p => p.id === id))
/** everybody who may vote: the circle, those voted out, and those who watch. A caught imposter has had their turn */
const voters = (c: GameCtx, s: ImposterState) => c.players.filter(p => !(s.imposters.includes(p.id) && s.out.includes(p.id)))

function dealCards(c: GameCtx, s: ImposterState): Step<ImposterState> {
  const circle = c.players.filter(p => s.circles[s.i]!.includes(p.id))
  // somebody whose phone is asleep would never find out
  const awake = circle.filter(p => c.here.includes(p)), pool = awake.length >= 3 ? awake : circle
  const imposters = fairOrder(pool, s.was, {}, c.rng).slice(0, c.practice ? 1 : impostersFor(circle.length)).map(p => p.id)
  const was = { ...s.was }
  for (const id of imposters) was[id] = (was[id] ?? 0) + 1
  const st: ImposterState = { ...s, step: 'deal', imposters, was, out: [], votes: [], at: 0, guess: null, won: null, left: c.practice ? 1 : imposters.length + 1, order: lap(c, circle.map(p => p.id), imposters) }
  return { s: st, phase: { kind: 'imposter.deal', secs: DEAL_SECS, accept: true, readMs: 0 }, counts: false, used: { imposter: [s.words[s.i]!] } }
}

/** A new order of speaking. An imposter never has to go first. */
function lap(c: GameCtx, ids: PlayerId[], imposters: PlayerId[]): PlayerId[] {
  const mixed = c.rng.shuffle(ids), k = mixed.findIndex(id => !imposters.includes(id))
  return k > 0 ? [mixed[k]!, ...mixed.filter((_, i) => i !== k)] : mixed
}

const speak = (s: ImposterState, at: number): Step<ImposterState> => ({ s: { ...s, step: 'clue', at }, phase: { kind: 'imposter.clue', secs: CLUE_SECS, accept: true, readMs: 0 }, counts: false, spot: [s.order[at]!] })
const ballot = (c: GameCtx, s: ImposterState): Step<ImposterState> => ({ s: { ...s, step: 'vote' }, phase: { kind: 'imposter.vote', secs: c.practice ? 25 : voteSecs(inPlay(c, s).length), accept: true, readMs: 0 } })

/** The next one in the circle who is still in the room, or the vote. */
function nextTurn(c: GameCtx, s: ImposterState, from: number): Step<ImposterState> {
  for (let k = from; k < s.order.length; k++) if (c.players.some(p => p.id === s.order[k])) return speak(s, k)
  return ballot(c, s)
}

/** After a vote and a guess: is it over, or does the family try again? */
function goOn(c: GameCtx, s: ImposterState): Step<ImposterState> {
  if (!hiding(c, s).length) return finish(c, s, 'family')
  if (s.left <= 0 || inPlay(c, s).length < 3) return finish(c, s, 'imposters')
  return s.circles[s.i]!.length <= LAPS ? nextTurn(c, { ...s, order: lap(c, inPlay(c, s), s.imposters) }, 0) : ballot(c, s)
}

/** Points are paid at the end of a circle. Paid any earlier, your own phone would tell you that your vote was right. */
function pay(c: GameCtx, s: ImposterState, won: ImposterState['won']): Award[] {
  const key = `imposter:${s.i}:${s.words[s.i]}`, known = new Set(c.players.map(p => p.id)), out: Award[] = []
  s.votes.forEach((v, k) => {
    for (const id in v.by) if (known.has(id) && s.imposters.includes(v.by[id]!) && !s.imposters.includes(id)) out.push(give('imposter', `${key}:v${k}`, id, 'spotted'))
    for (const id of v.hidden) if (known.has(id)) out.push(give('imposter', `${key}:h${k}`, id, 'hidden'))
  })
  if (s.guess?.right && known.has(s.guess.who)) out.push(give('imposter', `${key}:g`, s.guess.who, 'guessed'))
  if (won === 'imposters') for (const id of s.imposters) if (known.has(id)) out.push(give('imposter', `${key}:s`, id, 'side'))
  if (won === 'family') for (const p of c.players) if (!s.imposters.includes(p.id) && (s.circles[s.i]!.includes(p.id) || s.votes.some(v => p.id in v.by))) out.push(give('imposter', `${key}:s`, p.id, 'side'))
  return out
}
function finish(c: GameCtx, s: ImposterState, won: 'family' | 'imposters'): Step<ImposterState> {
  const caught = s.out.filter(id => s.imposters.includes(id)).length
  return {
    s: { ...s, step: 'end', won }, phase: { kind: 'imposter.end', secs: THE_END.end / 1000, punch: THE_END.won }, awards: pay(c, s, won),
    notes: won === 'imposters' && caught === 0 ? [{ game: 'imposter', kind: 'hidden', players: s.imposters, n: s.votes.length, text: wordOf(s).word }] : [],
  }
}

function count(c: GameCtx, s: ImposterState): Step<ImposterState> {
  const may = new Set(voters(c, s).map(p => p.id)), can = new Set(inPlay(c, s)), by: Record<PlayerId, PlayerId> = {}, tally = new Map<PlayerId, { n: number; last: number }>()
  for (const v of c.subs) if (v.key === 'a' && may.has(v.player) && can.has(v.value as string)) {
    by[v.player] = v.value as string
    const t = tally.get(v.value as string) ?? { n: 0, last: 0 }
    tally.set(v.value as string, { n: t.n + 1, last: Math.max(t.last, v.at) })
  }
  // equal votes: whoever had them first
  const ranked = [...tally].sort((a, b) => b[1].n - a[1].n || a[1].last - b[1].last), top = ranked[0]
  const out = top ? top[0] : null, st: ImposterState = { ...s, step: 'out', left: s.left - 1, out: out ? [...s.out, out] : s.out }
  st.votes = [...s.votes, { by, out, n: top?.[1].n ?? 0, tie: ranked.length > 1 && ranked[1]![1].n === top![1].n, hidden: hiding(c, st) }]
  return { s: st, phase: { kind: 'imposter.out', secs: OUT.end / 1000, punch: OUT.verdict } }
}

export const imposter: GameModule<ImposterState> = {
  id: 'imposter',
  start(c) {
    const people = c.rng.shuffle(c.family), base = { i: 0, step: 'deal' as const, imposters: [], order: [], at: 0, out: [], votes: [], left: 0, was: {} }
    if (c.practice) {
      // a few people show everybody else how it works
      const few = fairOrder(c.here.length >= 3 ? c.here : people, {}, c.spot, c.rng).slice(0, PRACTICE_CIRCLE).map(p => p.id)
      return dealCards(c, { ...base, circles: [few], words: deal(c, 'imposter', IMPOSTER.slice(-8), 1).map(w => w.id) })
    }
    const k = Math.ceil(people.length / CIRCLE)
    // everybody together: two words, or one on a late evening. A big family: one word for each circle
    const circles = k > 1 ? Array.from({ length: k }, (_, i) => people.filter((_, j) => j % k === i).map(p => p.id)) : Array.from({ length: c.short ? 1 : 2 }, () => people.map(p => p.id))
    return dealCards(c, { ...base, circles, words: deal(c, 'imposter', IMPOSTER, circles.length).map(w => w.id) })
  },
  next(c, s) {
    switch (s.step) {
      case 'deal': return nextTurn(c, s, 0)
      case 'clue': return nextTurn(c, s, s.at + 1)
      case 'vote': return count(c, s)
      case 'out': {
        const who = s.votes.at(-1)!.out
        if (who && s.imposters.includes(who) && c.players.some(p => p.id === who)) return { s: { ...s, step: 'guess', guess: null }, phase: { kind: 'imposter.guess', secs: GUESS_SECS, accept: true, slow: true, readMs: 0 }, counts: false }
        return goOn(c, s)
      }
      case 'guess': {
        const who = s.votes.at(-1)!.out!, x = c.subs.find(v => v.player === who && v.key === 'a')?.value, text = typeof x === 'string' ? x : ''
        return { s: { ...s, step: 'said', guess: { who, text, right: !!text && fits(s, text) } }, phase: { kind: 'imposter.said', secs: SAID.end / 1000, punch: SAID.verdict } }
      }
      // a right guess wins it for all of them, like in the real game
      case 'said': return s.guess?.right ? finish(c, s, 'imposters') : goOn(c, s)
      case 'end': {
        if (s.i + 1 >= s.circles.length) return { over: true, s }
        return dealCards(c, { ...s, i: s.i + 1 })
      }
    }
  },
  skip(c, s) {
    if (c.practice) return { over: true, s }
    if (s.step === 'vote') return goOn(c, { ...s, left: s.left - 1 })
    if (s.step === 'guess') return goOn(c, s)
    return this.next(c, s)
  },
  end: (c, s) => ({ over: true, s, awards: s.step === 'end' ? [] : pay(c, s, null) }),
  waitFor(c, s) {
    const here = new Set(c.present.map(p => p.id))
    if (s.step === 'deal') return s.circles[s.i]!.filter(id => here.has(id))
    if (s.step === 'clue') return c.players.some(p => p.id === s.order[s.at]) ? [s.order[s.at]!] : []
    if (s.step === 'vote') return voters(c, s).filter(p => here.has(p.id)).map(p => p.id)
    return s.step === 'guess' ? [s.votes.at(-1)!.out!] : []
  },
  submit(c, s, me, key, value) {
    if (key !== 'a') return { error: 'closed' }
    if (s.step === 'deal') return { store: { key: 'a', value: true, mode: 'first' } }
    if (s.step === 'clue') return s.order[s.at] === me.id ? { store: { key: 'a', value: true, mode: 'first' } } : { error: 'It is not your turn.' }
    if (s.step === 'vote') {
      if (!voters(c, s).some(p => p.id === me.id)) return { error: 'You have been caught. Watch the others!' }
      if (value === me.id) return { error: "You can't vote for yourself." }
      return inPlay(c, s).includes(value as string) ? { store: { key: 'a', value, mode: 'last' } } : { error: 'Pick someone from the list.' }
    }
    if (s.step === 'guess' && s.votes.at(-1)!.out === me.id) {
      const text = typeof value === 'string' ? cleanText(value, 30) : ''
      if (isRude(text)) return { error: 'Please keep it family-friendly.' }
      return text ? { store: { key: 'a', value: text, mode: 'last' } } : { error: 'Type a word first.' }
    }
    return { error: 'closed' }
  },
  tv(c, s) {
    const v = s.votes.at(-1)
    const base = { step: s.step, i: s.i, n: s.circles.length, all: s.circles[s.i]!.length >= c.family.length, circle: s.circles[s.i]!, out: s.out, count: s.imposters.length, found: s.out.filter(id => s.imposters.includes(id)) }
    switch (s.step) {
      case 'deal': return base
      case 'clue': return { ...base, order: s.order, at: s.at, again: s.votes.length > 0 }
      case 'vote': return { ...base, in: inPlay(c, s), left: s.left }
      case 'out': return { ...base, who: v!.out, votes: v!.n, tie: v!.tie, caught: !!v!.out && s.imposters.includes(v!.out), more: hiding(c, s).length, left: s.left }
      case 'guess': return { ...base, who: v!.out }
      case 'said': return { ...base, who: s.guess!.who, text: s.guess!.text, right: s.guess!.right, more: hiding(c, s).length, left: s.left }
      case 'end': return { ...base, word: wordOf(s).word, imposters: s.imposters, won: s.won, guess: s.guess?.right ? s.guess.who : null }
    }
  },
  phone(c, s, me) {
    const bad = s.imposters.includes(me.id), v = s.votes.at(-1), plays = s.circles[s.i]!.includes(me.id)
    // the word goes to everybody but the imposters, and an imposter only ever learns how many there are
    const base = { step: s.step, i: s.i, n: s.circles.length, plays, bad, word: bad ? null : wordOf(s).word, count: s.imposters.length, gone: s.out.includes(me.id) }
    const name = (id?: PlayerId | null) => c.players.find(p => p.id === id)?.name ?? 'Somebody'
    switch (s.step) {
      case 'deal': return { ...base, people: [] }
      case 'clue': return { ...base, people: s.order.slice(s.at, s.at + 2), speaker: s.order[s.at], next: s.order[s.at + 1] ?? null, turns: s.order.indexOf(me.id) - s.at }
      case 'vote': return { ...base, people: inPlay(c, s).filter(id => id !== me.id), left: s.left, may: voters(c, s).some(p => p.id === me.id) }
      case 'out': {
        const mine = v!.by[me.id], caught = !!v!.out && s.imposters.includes(v!.out)
        const result: PhoneScreen['result'] = !v!.out ? { mood: 'watch', title: 'Nobody voted!', line: 'So nobody is out.' }
          : v!.out === me.id ? (caught ? { mood: 'fooled', title: 'They caught you!', line: 'But you get one guess at the word. Get ready to type.' } : { mood: 'star', title: 'They voted you out!', line: 'You were innocent. You can still vote.' })
            : caught ? (mine === v!.out ? { mood: 'right', title: 'You got one!', line: `${name(v!.out)} is an imposter.` } : { mood: 'watch', title: 'Caught!', line: `${name(v!.out)} is an imposter.` })
              : { mood: 'watch', title: 'Oops!', line: `${name(v!.out)} is innocent.` }
        return { ...base, lookUp: true, people: v!.out ? [v!.out] : [], result }
      }
      case 'guess': return { ...base, people: [v!.out!], who: v!.out, mine: v!.out === me.id }
      case 'said': return { ...base, lookUp: true, people: [s.guess!.who], who: s.guess!.who }
      case 'end': {
        const won = (s.won === 'imposters') === bad
        const names = s.imposters.map(name), list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
        const result: PhoneScreen['result'] = bad ? (won ? { mood: 'right', title: 'You fooled them!', line: `The word was ${wordOf(s).word}.` } : { mood: 'wrong', title: 'The family wins', line: `The word was ${wordOf(s).word}.` })
          : won ? { mood: 'right', title: 'The family wins!', line: `You caught ${list}.` } : { mood: 'fooled', title: s.imposters.length > 1 ? 'The imposters win!' : 'The imposter wins!', line: `It was ${list}.` }
        return { ...base, word: wordOf(s).word, lookUp: true, people: s.imposters.slice(0, 6), result }
      }
    }
  },
  bot(c, s, me: Player, rng) {
    if (s.step === 'deal') return s.circles[s.i]!.includes(me.id) ? [{ key: 'a', value: true, at: 0.12 + 0.2 * rng() }] : []
    if (s.step === 'clue') return s.order[s.at] === me.id ? [{ key: 'a', value: true, at: 0.22 + 0.15 * rng() }] : []
    if (s.step === 'guess') return s.votes.at(-1)!.out === me.id ? [{ key: 'a', value: rng() < 0.25 ? wordOf(s).word : rng.pick(IMPOSTER).word, at: 0.3 + 0.2 * rng() }] : []
    if (s.step !== 'vote' || !voters(c, s).some(p => p.id === me.id)) return []
    const list = inPlay(c, s).filter(id => id !== me.id), bad = hiding(c, s).filter(id => id !== me.id)
    if (!list.length) return []
    return [{ key: 'a', value: !s.imposters.includes(me.id) && bad.length && rng() < 0.4 ? rng.pick(bad) : rng.pick(list), at: 0.2 + 0.5 * rng() }]
  },
  estimate(n, _t, short) {
    const k = Math.ceil(n / CIRCLE), circles = k > 1 ? k : short ? 1 : 2, each = Math.ceil(n / k), votes = impostersFor(each) + 0.5
    return circles * (12 + each * 7.5 * (each <= LAPS ? 1.7 : 1) + votes * (voteSecs(each) * 0.8 + OUT.end / 1000) + impostersFor(each) * 0.6 * (GUESS_SECS * 0.6 + SAID.end / 1000) + THE_END.end / 1000)
  },
}

const flat = (t: string) => t.normalize('NFKC').replace(/[\u064B-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/^ال/, '').trim().toLowerCase()
/** The same word, whatever the capitals, the plural, one slip in a long word, or the language. */
function fits(s: ImposterState, t: string) {
  const w = wordOf(s), all = [w.word, ...(w.also ?? [])]
  return all.some(a => flat(a) === flat(t)) || (/[a-z]/i.test(t) && isTruth({ truth: w.word, accept: (w.also ?? []).filter(a => /[a-z]/i.test(a)) }, t))
}

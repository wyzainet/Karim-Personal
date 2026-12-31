import { give } from '../../points'
import type { Award, GameCtx, GameModule, Note, Over, Player, Step, SubmitResult } from '../../types'
import { castFor, orderFor, pickActor, pickReferee } from './cast'
import { dealSilly, dealWords } from './deal'
import { bot } from './bot'
import { phone, tv } from './views'
import { COUNT_IN, DONE, gotIn, MAX_BET, POINTS_AT, PRACTICE_SECS, recapSecs, skipsLeft, turnSecs, UNLOCK, WAITING, wordsBy, type ActState, type Cast, type Hit, type Round } from './state'

/**
 * Game 3. One person acts out the secret word. Their team shouts guesses. Every secret word they get is 50 points for the whole team.
 *
 * A turn is four screens: ready (who acts, bets), turn, recap (the host may correct a word) and points.
 * Points are given on the way from recap to points, so a correction is always in them and phones show them exactly once.
 */
type S = ActState
const secsOf = (c: GameCtx) => (c.practice ? PRACTICE_SECS : turnSecs(c.teams.length))

// ---------- whose turn ----------

/** The turn after `cast`, with its people already chosen. */
function deckAfter(c: GameCtx, s: S, cast: Cast): S {
  const orders = s.orders.map(o => [...o])
  let at = { r: cast.r, k: cast.k + 1 }
  if (at.k >= orders[at.r]!.length) at = { r: at.r + 1, k: 0 }
  if (c.practice || at.r >= s.rounds.length) return { ...s, cast, deck: null }
  orders[at.r] ??= orderFor(c, at.r, orders[at.r - 1])
  const team = orders[at.r]![at.k]!
  return { ...s, orders, cast, deck: castFor(c, s, { ...at, n: cast.n + 1, kind: s.rounds[at.r]!, team }, cast) }
}

/** Someone announced a turn ago may have gone home since. */
function stillHere(c: GameCtx, s: S, cast: Cast): Cast {
  const here = (id: string | null) => c.present.some(p => p.id === id), on = c.players.filter(p => p.team === cast.team)
  const actor = here(cast.actor) && on.some(p => p.id === cast.actor) ? cast.actor : pickActor(c, s, cast.team, cast.ref ? [cast.ref] : []) ?? cast.actor
  const ref = here(cast.ref) && !on.some(p => p.id === cast.ref) ? cast.ref : pickReferee(c, s, cast.team, [actor], [actor])
  return { ...cast, actor, ref, alone: on.length < 2 }
}

function round(c: GameCtx, s: S): Step<S> {
  return { s: { ...s, step: 'round' }, phase: { kind: 'act.round', secs: 7.5, say: [`act-round-${s.cast.kind}`] }, counts: false }
}
function ready(c: GameCtx, s: S): Step<S> {
  const kind = s.cast.kind, silly = kind === 2 ? dealSilly(c) : null
  const say = c.practice ? 'act-practice' : kind === 3 ? 'act-next-all' : `act-next-${1 + (s.cast.n % 3)}`
  return {
    s: { ...s, step: 'ready', passed: [], turned: false, silly, words: [], log: [], late: false, bets: {} },
    phase: { kind: 'act.ready', secs: null, accept: true, readMs: 0, say: [say] }, counts: false, ...(silly ? { used: { nonsense: [silly[0]!] } } : {}),
  }
}
function play(c: GameCtx, s: S): Step<S> {
  const { cast } = s, kid = c.players.find(p => p.id === cast.actor)?.gen === 'kids'
  const bets = Object.fromEntries(c.subs.filter(x => x.key === 'bet').map(x => [x.player, x.value as number]))
  return {
    s: { ...s, step: 'turn', words: dealWords(c, cast.kind, kid, secsOf(c)), log: [], late: false, bets, since: 0 },
    phase: { kind: 'act.turn', secs: secsOf(c), accept: true, readMs: COUNT_IN, graceMs: 2000 }, spot: [cast.actor],
  }
}

// ---------- after the buzzer ----------

function recap(c: GameCtx, s: S): Step<S> {
  const { cast } = s, end = c.phase.endsAt ?? c.now
  // the word they were still acting is listed too, unless it had only just come up
  const open = !s.late && s.words.length > s.log.length && end - (s.since || c.phase.opensAt) > 1500
  const log: Hit[] = open ? [...s.log, 'no'] : s.log
  const acted = { ...s.acted, [cast.actor]: (s.acted[cast.actor] ?? 0) + 1 }, reffed = cast.ref ? { ...s.reffed, [cast.ref]: (s.reffed[cast.ref] ?? 0) + 1 } : s.reffed
  return { s: { ...s, step: 'recap', log, acted, reffed }, phase: { kind: 'act.recap', secs: recapSecs(log.length) }, used: { act: s.words.slice(0, log.length) } }
}

/** Everything the family has seen or shouted, the word in play included. The rest goes back in the box. */
const played = (s: S) => s.words.slice(0, s.log.length + 1)

/** Who earned what in the turn that has just been checked. */
function pay(c: GameCtx, s: S): Award[] {
  const { cast } = s, key = `act:${cast.n}`, got = gotIn(s.log), out: Award[] = []
  const add = (id: string | null, k: string, reason: 'word' | 'actor' | 'referee' | 'bet') => { if (id && c.players.some(p => p.id === id)) out.push(give('act', `${key}:${k}`, id, reason)) }
  s.log.forEach((h, i) => { if (h === 'got') for (const p of c.players) if (p.team === cast.team) add(p.id, `word${i}`, 'word') })
  if (got) add(cast.actor, 'actor', 'actor')
  add(cast.ref, 'referee', 'referee')
  for (const id in s.bets) if (s.bets[id] === got && mayBet(c, s, id)) add(id, 'bet', 'bet')
  return out
}
const mayBet = (c: GameCtx, s: S, id: string) => !c.practice && !s.cast.alone && id !== s.cast.ref && c.players.find(p => p.id === id)?.team !== s.cast.team

function points(c: GameCtx, s: S): Step<S> {
  const got = gotIn(s.log), { n, kind, team, actor } = s.cast
  const say = got === 0 ? [`act-zero-${1 + (n % 2)}`] : got >= 10 ? [`act-wow-${1 + (n % 2)}`] : []
  return { s: { ...s, step: 'points', past: [...s.past, { n, kind, team, actor, got }] }, phase: { kind: 'act.points', secs: 7.5, punch: POINTS_AT, say }, awards: pay(c, s) }
}

/** The next turn, the next round's card, or the end. */
function onward(c: GameCtx, s: S): Step<S> | Over<S> {
  if (c.practice) return { over: true, s }
  // a team that has gone home altogether is passed over
  const home = (team: number) => !c.family.some(p => p.team === team)
  for (let t = s; ;) {
    if (!t.deck) return { s: { ...t, step: 'total' }, phase: { kind: 'act.total', secs: 9, say: ['act-total'] } }
    t = deckAfter(c, t, stillHere(c, t, t.deck))
    if (!home(t.cast.team)) return t.cast.r === s.cast.r ? ready(c, t) : round(c, t)
  }
}

function over(c: GameCtx, s: S, awards?: Award[]): Over<S> {
  return { over: true, s, awards, teamScore: wordsBy(s.past, c.teams.length), notes: notes(c, s) }
}
/** For the finale: the best turn of the night, and whoever got the most words out of their team alone on the stage. */
function notes(c: GameCtx, s: S): Note[] {
  const out: Note[] = [], best = [...s.past].sort((a, b) => b.got - a.got)[0]
  if (best?.got) out.push({ game: 'act', kind: 'turn', players: c.players.filter(p => p.team === best.team).map(p => p.id), n: best.got, text: c.teams[best.team]!.name })
  const by: Record<string, number> = {}
  for (const t of s.past) if (t.kind !== 3) by[t.actor] = (by[t.actor] ?? 0) + t.got
  const top = Math.max(0, ...Object.values(by)), stars = c.players.filter(p => by[p.id] === top).map(p => p.id)
  if (top) out.push({ game: 'act', kind: 'actor', players: stars, n: top })
  return out
}

// ---------- buttons ----------

const ok = (state: S, more: { next?: boolean; spec?: { endsAt: number; closesAt: number } } = {}): SubmitResult<S> => ({ state, ...more })
const isHere = (c: GameCtx, id: string | null) => c.here.some(p => p.id === id)

function swap(c: GameCtx, s: S, me: Player, what: unknown): SubmitResult<S> {
  const { cast } = s, waited = c.now >= c.phase.startsAt + WAITING, live = s.step === 'turn'
  if (what === 'actor') {
    if (!me.host && me.id !== cast.actor && !(s.step === 'ready' && waited && me.team === cast.team)) return { error: 'Only the host can swap people.' }
    const passed = [...s.passed, cast.actor]
    const to = pickActor(c, s, cast.team, cast.ref ? [cast.ref] : [], passed) ?? pickActor(c, s, cast.team, [], [cast.actor])
    if (!to) return { error: 'There is nobody else in this team.' }
    // whoever passes goes to the back of the queue, so they aren't asked again next round
    return ok({ ...s, passed, turned: live && s.turned, acted: { ...s.acted, [cast.actor]: (s.acted[cast.actor] ?? 0) + 1 }, cast: { ...cast, actor: to } })
  }
  if (what === 'ref') {
    if (!me.host && me.id !== cast.ref) return { error: 'Only the host can swap people.' }
    const to = pickReferee(c, s, cast.team, s.deck ? [s.deck.actor] : [], [cast.actor, ...(cast.ref ? [cast.ref] : [])])
    return to ? ok({ ...s, cast: { ...cast, ref: to } }) : { error: 'There is nobody else to ask.' }
  }
  // the referee's phone went dark in the middle of a turn: whoever notices takes the buttons
  if (what === 'me' && live) {
    if (me.team === cast.team) return { error: 'The referee comes from another team.' }
    if (me.id === cast.ref) return { error: DONE }
    if (!me.host && isHere(c, cast.ref)) return { error: 'The referee is still on it.' }
    return ok({ ...s, cast: { ...cast, ref: me.id } })
  }
  return { error: 'closed' }
}

function tap(c: GameCtx, s: S, me: Player, key: string, value: unknown): SubmitResult<S> {
  const v = value as { turn?: unknown; word?: unknown; hit?: unknown } | null, { cast } = s, end = c.phase.endsAt ?? Infinity
  if (me.id !== cast.ref && !(cast.ref === null && me.host)) return { error: 'Someone else is the referee now.' }
  if (!v || v.turn !== cast.n || typeof v.word !== 'number' || c.now < c.phase.opensAt - 250) return { error: 'closed' }
  if (key === 'undo') {
    if (v.word === s.log.length) return { error: DONE }
    if (v.word !== s.log.length - 1) return { error: 'closed' }
    return ok({ ...s, log: s.log.slice(0, -1), late: false, since: 0 })
  }
  const hit = v.hit as Hit
  if (!['got', 'skip', 'foul'].includes(hit)) return { error: 'closed' }
  // this word has its result: from this tap sent twice, from a second phone, or from a tap that crossed with another
  if (v.word < s.log.length) return { error: DONE }
  if (v.word > s.log.length || c.now > (c.phase.closesAt ?? Infinity) || (s.late && c.now > end)) return { error: 'closed' }
  if (hit === 'skip' && skipsLeft(s.log) <= 0) return { error: 'No skips left.' }
  const log = [...s.log, hit]
  return ok({ ...s, log, late: c.now > end, since: c.now }, log.length >= s.words.length ? { next: true } : {})
}

function submit(c: GameCtx, s: S, me: Player, key: string, value: unknown): SubmitResult<S> {
  const { cast } = s
  if (key === 'swap' && (s.step === 'ready' || s.step === 'turn')) return swap(c, s, me, value)
  if (s.step === 'ready') {
    const mine = me.id === cast.actor || me.host
    if (key === 'bet') {
      if (!mayBet(c, s, me.id)) return { error: 'closed' }
      return Number.isInteger(value) && (value as number) >= 0 && (value as number) <= MAX_BET ? { store: { key: 'bet', value, mode: 'last' } } : { error: 'Pick a number.' }
    }
    if (key === 'turned' && cast.kind === 3 && mine) return s.turned ? { error: DONE } : ok({ ...s, turned: true })
    if (key === 'start') {
      if (!mine && !(cast.kind === 3 && me.team === cast.team)) return { error: 'Only the actor or the host can start.' }
      if (c.now < c.phase.startsAt + UNLOCK - 300) return { error: 'One moment, people are still walking.' }
      if (cast.kind === 3 && !s.turned && !me.host) return { error: 'The guesser has to turn round first.' }
      return ok({ ...s, turned: true }, { next: true })
    }
  }
  if (s.step === 'turn' && (key === 'ref' || key === 'undo')) return tap(c, s, me, key, value)
  if (s.step === 'recap' && key === 'fix' && me.host) {
    const v = value as { turn?: unknown; word?: unknown; got?: unknown } | null, i = v?.word as number
    if (!v || v.turn !== cast.n || !(i in s.log) || c.now > (c.phase.closesAt ?? Infinity)) return { error: 'closed' }
    if ((s.log[i] === 'got') === !!v.got) return { error: DONE }
    // everybody gets three seconds to see the new count before the points are given
    const until = Math.max(c.phase.endsAt!, c.now + 3500)
    return ok({ ...s, log: s.log.map((h, k): Hit => (k === i ? (v.got ? 'got' : 'no') : h)) }, { spec: { endsAt: until, closesAt: until } })
  }
  return { error: 'closed' }
}

export const act: GameModule<S> = {
  id: 'act',
  start(c) {
    const rounds: Round[] = c.practice ? [1] : c.short ? [1, 3] : [1, 2, 3], order = orderFor(c, 0)
    const empty = { rounds, orders: [order], step: 'round' as const, deck: null, acted: {}, reffed: {}, passed: [], turned: false, silly: null, words: [], log: [], since: 0, late: false, bets: {}, past: [] }
    const cast = castFor(c, empty, { r: 0, k: 0, n: 0, kind: 1, team: order[0]! })
    const s = deckAfter(c, { ...empty, cast }, cast)
    return c.practice ? ready(c, s) : round(c, s)
  },
  next(c, s) {
    switch (s.step) {
      case 'round': return ready(c, s)
      case 'ready': return play(c, s)
      case 'turn': return recap(c, s)
      case 'recap': return points(c, s)
      case 'points': return onward(c, s)
      default: return over(c, s)
    }
  },
  skip(c, s) {
    if (s.step === 'round') return ready(c, s)
    if (s.step === 'total') return over(c, s)
    // the words have been counted on the TV already, so they are paid
    if (s.step === 'recap') { const p = points(c, s); return { ...onward(c, p.s), awards: p.awards } }
    const on = onward(c, s)
    return s.step === 'turn' && !on.over ? { ...on, used: { ...on.used, act: played(s) } } : on
  },
  /** the host ends the game: a turn that has been counted is paid, and the trophy still goes to a team */
  end(c, s) {
    if (s.step !== 'recap') return over(c, s)
    const p = points(c, s)
    return over(c, p.s, p.awards)
  },
  waitFor: () => [],
  submit, tv, phone, bot,
  live: (c, s, who) => (who === 'tv' && s.step === 'ready' ? { bets: c.subs.filter(x => x.key === 'bet').length } : null),
  estimate: (_n, teams, short) => (short ? 2 : 3) * (8 + teams * (turnSecs(teams) + COUNT_IN / 1000 + 2 + 13 + 9 + 8)) + 9,
}

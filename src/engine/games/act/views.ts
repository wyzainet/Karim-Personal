import type { GameCtx, PhoneScreen, Player } from '../../types'
import { wordOf } from './deal'
import { gotIn, skipsLeft, turnSecs, UNLOCK, WAITING, wordsBy, PRACTICE_SECS, type ActState } from './state'

type S = ActState
const word = (s: S, i: number) => (s.words[i] ? wordOf(s.words[i]!).word : null)
/** Every word of the turn with its result, once nobody has to guess any more. */
const list = (s: S) => s.log.map((hit, i) => ({ word: word(s, i)!, hit }))
/** After the turn: everybody whose bet was exactly right. */
const perfect = (c: GameCtx, s: S, got: number) => Object.keys(s.bets).filter(id => s.bets[id] === got && id !== s.cast.ref && c.players.some(p => p.id === id && p.team !== s.cast.team))

const base = (c: GameCtx, s: S) => {
  const { r, n, kind, team, actor, ref, alone } = s.cast, paid = s.step === 'points' || s.step === 'total'
  return {
    step: s.step, r, rounds: s.rounds.length, kind, turn: n, team, actor, ref, alone, silly: s.silly, turned: s.turned, unlock: UNLOCK, waiting: WAITING,
    secs: c.practice ? PRACTICE_SECS : turnSecs(c.teams.length),
    deck: s.deck && { team: s.deck.team, actor: s.deck.actor, ref: s.deck.ref, kind: s.deck.kind, newRound: s.deck.r !== r },
    /** words per team before this turn, and after it once it has been counted */
    totals: wordsBy(paid ? s.past.filter(p => p.n !== n) : s.past, c.teams.length), now: wordsBy(s.past, c.teams.length),
  }
}

/** The room sees this, the guessing team too. So: never the word in play, except in round 3, where only the guesser has their back to it. */
export function tv(c: GameCtx, s: S): Record<string, unknown> {
  const b = base(c, s), got = gotIn(s.log)
  if (s.step === 'turn') return {
    ...b, got, late: s.late, secret: s.cast.kind === 3 ? word(s, s.log.length) : null,
    // a skipped word may come back with "Undo last", so the TV keeps quiet about it
    log: s.log.map((hit, i) => ({ hit, word: hit === 'got' ? word(s, i) : null })),
  }
  if (s.step === 'recap') return { ...b, got, log: list(s) }
  if (s.step === 'points') return { ...b, got, perfect: perfect(c, s, got), betters: Object.keys(s.bets).length }
  return b
}

const PRAISE = ['What a team', 'Loud and right', 'You read minds', 'Beautiful shouting']

export function phone(c: GameCtx, s: S, me: Player): PhoneScreen {
  const { cast, deck } = s, mine = me.team === cast.team, got = gotIn(s.log), i = s.log.length
  const role = me.id === cast.actor ? (cast.kind === 3 ? 'guesser' : 'actor') : me.id === cast.ref || (!cast.ref && me.host) ? 'ref' : mine ? 'team' : 'watch'
  const next = deck && (deck.actor === me.id ? 'actor' : deck.ref === me.id ? 'ref' : deck.team === me.team ? 'team' : null)
  const people = [cast.actor, cast.ref, deck?.actor, deck?.ref].filter(id => !!id) as string[]
  const { totals: _t, now: _n, ...b } = base(c, s)
  const out: PhoneScreen = { ...b, role, next, people, canBet: role === 'watch' && !c.practice && !cast.alone, bet: s.bets[me.id] ?? null, got }

  if (s.step === 'turn') {
    out.at = i
    out.over = s.late || i >= s.words.length
    // two ahead, so the next word is already in the actor's hand when the referee taps
    if (role === 'actor') out.words = s.words.slice(i, i + 3).map((id, k) => ({ i: i + k, word: wordOf(id).word }))
    else if (role === 'ref') { out.cards = s.words.map(id => wordOf(id).ref); out.log = s.log; out.skips = skipsLeft(s.log) }
    // whoever is not playing may know; the phone hides it behind "Tap to peek"
    else if (role === 'watch' && !cast.alone) out.peek = word(s, i)
    return out
  }
  if (s.step === 'recap') return { ...out, log: list(s), fix: me.host }
  if (s.step === 'points') {
    const n = `${got} ${got === 1 ? 'word' : 'words'}`, bet = s.bets[me.id]
    const result: PhoneScreen['result'] = role === 'actor' ? (got ? { mood: 'star', title: 'What an actor!', line: `You got ${n} out of them.` } : { mood: 'wrong', title: 'Too deep for this family', line: 'Not one word. True art is never understood.' })
      : role === 'guesser' ? (got ? { mood: 'star', title: 'You read them well!', line: `You guessed ${n}.` } : { mood: 'wrong', title: 'What were they doing?', line: 'Not one word. We blame the actors.' })
        : role === 'ref' ? { mood: 'right', title: 'Thank you, referee', line: 'Nobody argued. Almost nobody.' }
          : role === 'team' ? (got ? { mood: 'right', title: `${PRAISE[(cast.n + me.id.charCodeAt(0)) % PRAISE.length]}!`, line: `Your team got ${n}.` } : { mood: 'wrong', title: 'Zero words', line: 'We will never speak of this again.' })
            : bet === undefined || c.practice || cast.alone ? { mood: 'watch', title: `They got ${n}`, line: next === 'actor' ? 'You are up next.' : undefined }
              : bet === got ? { mood: 'star', title: 'You called it!', line: `You said ${bet}, and they got ${got}.` }
                : Math.abs(bet - got) === 1 ? { mood: 'close', title: 'One off!', line: `You said ${bet}. They got ${got}.` }
                  : { mood: 'wrong', title: bet > got ? 'You believed in them' : 'They surprised you', line: `You said ${bet}. They got ${got}.` }
    return { ...out, lookUp: true, result }
  }
  return { ...out, lookUp: s.step !== 'ready' }
}

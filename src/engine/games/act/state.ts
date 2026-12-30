import type { PlayerId } from '../../types'

/** 1 silent, 2 only three silly words, 3 the whole team acts and one person guesses. */
export type Round = 1 | 2 | 3
/** `no`: the word was still being acted when time ran out, or the host took it back. */
export type Hit = 'got' | 'skip' | 'foul' | 'no'

/** One turn: where it is in the game, and who does what. */
export interface Cast {
  /** place in `rounds`, place in that round's order, and the number of the turn */
  r: number; k: number; n: number
  kind: Round
  team: number
  /** acts in rounds 1 and 2, guesses in round 3 */
  actor: PlayerId
  ref: PlayerId | null
  /** nobody else is left in this team, so the whole room guesses for them */
  alone: boolean
}
export interface Turn { n: number; kind: Round; team: number; actor: PlayerId; got: number }

export interface ActState {
  rounds: Round[]
  /** the order of the teams, one list per round, made when the round comes into sight */
  orders: number[][]
  step: 'round' | 'ready' | 'turn' | 'recap' | 'points' | 'total'
  cast: Cast
  /** the turn after this one, so people know a turn ahead */
  deck: Cast | null
  acted: Record<PlayerId, number>
  reffed: Record<PlayerId, number>
  /** who said "someone else, please" on this turn */
  passed: PlayerId[]
  /** round 3: the guesser stands with their back to the TV */
  turned: boolean
  silly: string[] | null
  /** ids of the words of this turn, and how each one went, in order. The word in play is words[log.length] */
  words: string[]
  log: Hit[]
  /** when the word in play came up */
  since: number
  /** the one result that may still come in after the buzzer has come in */
  late: boolean
  bets: Record<PlayerId, number>
  past: Turn[]
}

export const SKIPS = 3
export const MAX_BET = 15
/** ms before Start works, so nobody starts while the last turn is still being cheered */
export const UNLOCK = 8000
/** ms before the TV says who everyone is waiting for */
export const WAITING = 35_000
/** 3-2-1 */
export const COUNT_IN = 3400
export const POINTS_AT = 700
/** the last tap was already counted: not a mistake, just the same news twice */
export const DONE = 'Already counted.'

export const turnSecs = (teams: number) => (teams <= 3 ? 75 : teams === 4 ? 70 : teams === 5 ? 60 : 50)
export const PRACTICE_SECS = 20
/** The TV turns the words over one by one; everything else on that screen follows from this. */
export const recapBeat = (i: number) => 700 + 300 * i
export const recapSecs = (n: number) => Math.min(16, (recapBeat(n) + 5500) / 1000)

export const gotIn = (log: Hit[]) => log.filter(h => h === 'got').length
export const skipsLeft = (log: Hit[]) => SKIPS - log.filter(h => h === 'skip').length
/** Words per team so far, without the turn that is being played. */
export const wordsBy = (past: Turn[], teams: number) => Array.from({ length: teams }, (_, t) => past.reduce((a, p) => (p.team === t ? a + p.got : a), 0))

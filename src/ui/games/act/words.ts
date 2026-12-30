import type { Hit, Round } from '@/engine/games/act/state'

/** What each round is called and its one rule. The TV, the phones and the host's voice all say it the same way. */
export const ROUND: Record<Round, { name: string; rule: string; short: string }> = {
  1: { name: 'Silent', rule: 'Act out the word. No talking, no sounds.', short: 'No talking, no sounds.' },
  2: { name: 'Nonsense', rule: 'Act it out. You may talk, but only with three silly words.', short: 'You may only say these three words.' },
  3: { name: 'Everybody acts', rule: 'The whole team acts. One person guesses, with their back to the TV.', short: 'The whole team acts. One person guesses.' },
}
/** Written next to a word that didn't count. */
export const WHY: Record<Hit, string> = { got: '', skip: 'skipped', foul: 'foul', no: 'not guessed' }
export const words = (n: number) => `${n} ${n === 1 ? 'word' : 'words'}`

/** The part of the show's data that every screen of this game has. */
export interface Deck { team: number; actor: string; ref: string | null; kind: Round; newRound: boolean }
export interface Base {
  step: 'round' | 'ready' | 'turn' | 'recap' | 'points' | 'total'
  r: number; rounds: number; kind: Round; turn: number; team: number; actor: string; ref: string | null; alone: boolean
  silly: string[] | null; turned: boolean; unlock: number; waiting: number; secs: number; deck: Deck | null
}
/** And what one phone gets on top of it. */
export interface Data extends Base {
  role: 'actor' | 'guesser' | 'ref' | 'team' | 'watch'
  next: 'actor' | 'ref' | 'team' | null
  canBet: boolean; bet: number | null; got: number
  /** the turn */ at?: number; over?: boolean; words?: { i: number; word: string }[]; cards?: string[]; skips?: number; peek?: string | null
  /** the referee's list of results, or after the turn every word with its result */ log?: (Hit | { word: string; hit: Hit })[]
  fix?: boolean
}

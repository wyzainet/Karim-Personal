import type { GameId } from './types'

/** Names and colours only, so phones don't have to download the rules or the questions. */
export const GAME_INFO: Record<GameId, { number: number; title: string; rule: string; color: string }> = {
  likely: { number: 7, title: 'Most Likely To', rule: 'Pick the person it fits best', color: '#FFC93C' },
  imposter: { number: 6, title: 'The Imposter', rule: 'Who does not know the secret word?', color: '#C9A2FF' },
  clash: { number: 5, title: 'Trivia Race', rule: 'Which team knows the most?', color: '#6FC3FF' },
  who: { number: 4, title: 'Who Said That?', rule: 'Your secrets are about to come out', color: '#FF86B3' },
  act: { number: 3, title: 'Act It Out', rule: 'Can your team guess the secret word?', color: '#FF8A45' },
  bluff: { number: 2, title: 'Bluff', rule: 'Invent a lie they will believe', color: '#2EE6A8' },
  doodle: { number: 1, title: 'Doodle Disaster', rule: 'The worse the drawing, the better.', color: '#B79CFF' },
}
/** "likely.vote" belongs to a game; "board" does not. */
export const gameOf = (kind: string): GameId | null => { const g = kind.split('.')[0] as GameId; return kind.includes('.') && g in GAME_INFO ? g : null }

/** One person is enough to try the show out: this many pretend guests take the empty chairs when a rehearsal starts. Guests the host already called in stay as they are. */
export const fillers = (players: { bot: boolean }[]): number => (players.some(p => !p.bot) && (players.length < 3 || (players.length < 8 && !players.some(p => p.bot))) ? 12 - players.length : 0)

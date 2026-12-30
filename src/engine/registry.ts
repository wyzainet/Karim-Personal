import type { GameId, GameModule } from './types'
import { likely } from './games/likely/engine'

/** The six games. A game that isn't built yet is left out of the plan. */
export const GAMES: Partial<Record<GameId, GameModule>> = { likely }

export const GAME_INFO: Record<GameId, { number: number; title: string; rule: string; color: string }> = {
  likely: { number: 6, title: 'Most Likely To', rule: 'Pick the person it fits best', color: '#FFC93C' },
  clash: { number: 5, title: 'Generation Clash', rule: 'Whose world do you really know?', color: '#6FC3FF' },
  who: { number: 4, title: 'Who Said That?', rule: 'Your secrets are about to come out', color: '#FF86B3' },
  act: { number: 3, title: 'Act It Out', rule: 'Teams, stand up!', color: '#FF8A45' },
  bluff: { number: 2, title: 'Bluff', rule: 'Invent a lie they will believe', color: '#2EE6A8' },
  doodle: { number: 1, title: 'Doodle Disaster', rule: 'Nobody here can draw. Perfect.', color: '#B79CFF' },
}

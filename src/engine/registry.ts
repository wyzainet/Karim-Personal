import type { GameId, GameModule } from './types'
import { likely } from './games/likely/engine'
export { GAME_INFO } from './info'

/** The six games. A game that isn't built yet is left out of the plan. */
export const GAMES: Partial<Record<GameId, GameModule>> = { likely }

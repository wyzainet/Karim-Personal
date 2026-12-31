import type { GameId, GameModule } from './types'
import { likely } from './games/likely/engine'
import { imposter } from './games/imposter/engine'
import { clash } from './games/clash/engine'
import { who } from './games/who/engine'
import { act } from './games/act/engine'
import { bluff } from './games/bluff/engine'
import { doodle } from './games/doodle/engine'
export { GAME_INFO } from './info'

/** The seven games. A game that isn't built yet is left out of the plan. */
export const GAMES: Partial<Record<GameId, GameModule>> = { likely, imposter, clash, who, act, bluff, doodle }

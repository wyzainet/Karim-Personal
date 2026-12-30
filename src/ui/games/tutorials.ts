import type { GameId } from '@/engine/types'
import type { GameTutorial } from './types'
import { tutorial as likely } from './likely/Tutorial'

export const TUTORIALS: Partial<Record<GameId, GameTutorial>> = { likely }

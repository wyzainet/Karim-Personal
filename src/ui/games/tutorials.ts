import type { GameId } from '@/engine/types'
import type { GameTutorial } from './types'
import { tutorial as likely } from './likely/Tutorial'
import { tutorial as imposter } from './imposter/Tutorial'
import { tutorial as clash } from './clash/Tutorial'
import { tutorial as who } from './who/Tutorial'
import { tutorial as act } from './act/Tutorial'
import { tutorial as bluff } from './bluff/Tutorial'
import { tutorial as doodle } from './doodle/Tutorial'

export const TUTORIALS: Partial<Record<GameId, GameTutorial>> = { likely, imposter, clash, who, act, bluff, doodle }

import type { ComponentType } from 'react'
import type { GameId } from '@/engine/types'
import { Tv as likely } from './likely/Tv'
import { Tv as imposter } from './imposter/Tv'
import { Tv as clash } from './clash/Tv'
import { Tv as who } from './who/Tv'
import { Tv as bluff } from './bluff/Tv'
import { Tv as act } from './act/Tv'
import { Tv as doodle } from './doodle/Tv'

export const TVS: Partial<Record<GameId, ComponentType>> = { likely, imposter, clash, who, bluff, act, doodle }

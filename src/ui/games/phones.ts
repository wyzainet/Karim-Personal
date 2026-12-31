import type { ComponentType } from 'react'
import type { GameId } from '@/engine/types'
import { Phone as likely } from './likely/Phone'
import { Phone as imposter } from './imposter/Phone'
import { Phone as clash } from './clash/Phone'
import { Phone as who } from './who/Phone'
import { Phone as act } from './act/Phone'
import { Phone as bluff } from './bluff/Phone'
import { Phone as doodle } from './doodle/Phone'

export const PHONES: Partial<Record<GameId, ComponentType>> = { likely, imposter, clash, who, act, bluff, doodle }

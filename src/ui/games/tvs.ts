import type { ComponentType } from 'react'
import type { GameId } from '@/engine/types'
import { Tv as likely } from './likely/Tv'

export const TVS: Partial<Record<GameId, ComponentType>> = { likely }

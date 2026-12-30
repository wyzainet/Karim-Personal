import type { ComponentType } from 'react'
import type { GameId } from '@/engine/types'
import { Phone as likely } from './likely/Phone'

export const PHONES: Partial<Record<GameId, ComponentType>> = { likely }

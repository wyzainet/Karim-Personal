'use client'
import type { ComponentType } from 'react'
import { useTv } from '../live/useShow'
import { Award, Open } from './finale/Awards'
import { GroupPhoto } from './finale/Photo'
import { Podium } from './finale/Podium'
import { Cabinet, TeamNight } from './finale/Shelf'

const PARTS: Record<string, ComponentType> = { open: Open, award: Award, cabinet: Cabinet, team: TeamNight, third: Podium, second: Podium, first: Podium, photo: GroupPhoto }
/** The end of the show: funny awards, the trophy cabinet, the team of the night, the podium and the family photo. */
export function Finale() {
  const Part = PARTS[useTv().view!.phase.kind.split('.')[1]!]
  return Part ? <Part /> : null
}

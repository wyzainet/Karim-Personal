import { memo } from 'react'
import type { PublicPlayer, Team } from '@/engine/types'
import { CROWN, Critter, HatArt } from '../critter/Critter'
import { TINT_HEX, type Mood } from '../critter/looks'
import s from './kit.module.css'

export interface FaceProps {
  p: Pick<PublicPlayer, 'look' | 'photo' | 'name'> & { team?: number | null }
  size: number
  mood?: Mood
  crowned?: boolean
  /** ring colour; the team's colour by default when teams are given */
  ring?: string
  teams?: Team[]
  /** use the big picture; for faces over about 150 px on the TV */
  big?: boolean
  /** a picture still on this phone, shown before it has finished uploading */
  local?: string | null
}

/** A guest: their selfie in a party hat, or an animal if they'd rather. Moves as one piece. */
export const Face = memo(function Face({ p, size, mood, crowned, ring, teams, big, local }: FaceProps) {
  const color = ring ?? (teams && p.team != null ? teams[p.team]?.color : undefined) ?? '#fff'
  const src = local ?? (p.photo ? `/api/media/${p.photo}-${big ? 'l' : 's'}` : null)
  return (
    <span className={s.face} style={{ width: size, ['--w' as string]: `${size}px`, ['--ring' as string]: color }}>
      {src ? (
        <>
          <span className={s.photo}><img src={src} alt="" draggable={false} decoding="async" /></span>
          <svg viewBox="-2 -12 124 134" aria-hidden><g transform="translate(7 2) scale(.88)">{crowned ? CROWN : <HatArt hat={p.look.hat} c={TINT_HEX[p.look.tint]} />}</g></svg>
        </>
      ) : <Critter look={p.look} mood={mood} crowned={crowned} size={size} />}
    </span>
  )
})

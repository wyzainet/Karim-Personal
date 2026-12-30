import { memo } from 'react'
import type { PublicPlayer, Team } from '@/engine/types'
import { Critter } from '../critter/Critter'
import type { Mood } from '../critter/looks'
import { HATS, nearest, RINGS } from '../snow/wool'
import s from '../snow/face.module.css'

export interface FaceProps {
  p: Pick<PublicPlayer, 'look' | 'photo' | 'name'> & { team?: number | null }
  /** width and height in px. A hat sticks out above the box by about half of it: leave that room. */
  size: number
  /** the animal's mood; a selfie keeps its own */
  mood?: Mood
  /** wears the winner's bobble hat: amber with a cream pom */
  crowned?: boolean
  /** a knitted bobble hat: red blue cedar amber cream teal plum rose silver copper, or any hex (the closest is used) */
  hat?: string
  /** wool of the ring, as a hex colour or a name from RINGS; the team's colour by default when teams are given */
  ring?: string
  teams?: Team[]
  /** always use the big pictures; for faces over about 130 px on the TV */
  big?: boolean
  /** a picture still on this phone, shown before it has finished uploading */
  local?: string | null
}

const WOOL = '/snow/wool/'
/** The browser takes the small picture on lists and the large one when the face is big or the screen is sharp. */
const pic = (n: string, size: number, big?: boolean) => (big ? { src: `${WOOL}${n}-480.webp` } : { src: `${WOOL}${n}-144.webp`, srcSet: `${WOOL}${n}-144.webp 144w, ${WOOL}${n}-480.webp 480w`, sizes: `${Math.round(size)}px` })

/** A guest: their selfie, or an animal if they'd rather, inside a knitted ring in the team's colour. Moves as one piece. */
export const Face = memo(function Face({ p, size, mood, crowned, hat, ring, teams, big: b, local }: FaceProps) {
  const color = ring ?? (teams && p.team != null ? teams[p.team]?.color : undefined) ?? 'cream'
  const big = b || size > 150
  const src = local ?? (p.photo ? `/api/media/${p.photo}-${big ? 'l' : 's'}` : null)
  const wool = crowned ? 'amber' : hat ? nearest(HATS, hat) : null
  return (
    <span className={s.face} style={{ width: size, ['--w' as string]: `${size}px` }}>
      <span className={`${s.ph} ${wool ? s.low : ''}`}>{src ? <img src={src} alt="" draggable={false} decoding="async" /> : <Critter look={p.look} mood={mood} bare={!!wool} size="118%" />}</span>
      <img className={s.ring} {...pic(`ring-${nearest(RINGS, color)}`, size, big)} alt="" draggable={false} />
      {wool && <img className={s.hat} {...pic(`hat-${wool}`, size, big)} alt="" draggable={false} />}
    </span>
  )
})

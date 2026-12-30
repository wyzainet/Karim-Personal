'use client'
import { memo } from 'react'
import { Critter } from '../critter/Critter'
import type { FaceProps } from '../kit/Face'
import s from '../snow/face.module.css'
import { nearest, RINGS } from '../snow/wool'
import { hatYarn, pic } from './wool'

const ALSO: Record<string, string> = { amber: 'yellow', slate: 'cream' }

/** The same guest as on the TV, with pictures a tenth of the weight. `bare`: an animal without its party hat, because a bobble hat is coming. */
export const PhoneFace = memo(function PhoneFace({ p, size, mood, crowned, hat, ring, teams, local, bare }: FaceProps & { bare?: boolean }) {
  const r = nearest(RINGS, ring ?? (teams && p.team != null ? teams[p.team]?.color : undefined) ?? 'cream')
  const big = size > 70, src = local ?? (p.photo ? `/api/media/${p.photo}-${big ? 'l' : 's'}` : null)
  const h = crowned ? 'yellow' : hat ? hatYarn(hat) : null
  return (
    <span className={s.face} style={{ width: size, ['--w' as string]: `${size}px` }}>
      <span className={`${s.ph} ${h ? s.low : ''}`}>{src ? <img src={src} alt="" draggable={false} decoding="async" /> : <Critter look={p.look} mood={mood} bare={bare || !!h} size="118%" />}</span>
      <img className={s.ring} src={pic(`ring-${ALSO[r] ?? r}${big ? '' : '-s'}`)} alt="" draggable={false} />
      {h && <img className={s.hat} src={pic(`hat-${h}`)} alt="" draggable={false} />}
    </span>
  )
})

'use client'
import { useEffect, useState } from 'react'
import { useClient, usePhone } from '../live/useShow'
import { Reacts } from './parts'
import s from './phone.module.css'

/** The last minute on a phone. Stands in until src/ui/midnight has its own. */
export function MidnightPhone() {
  const { view } = usePhone()
  const c = useClient()
  const [, tick] = useState(0)
  const left = Math.ceil((view!.midnightAt - c.now()) / 1000)
  useEffect(() => { const t = setTimeout(() => tick(x => x + 1), ((view!.midnightAt - c.now()) % 1000 + 1000) % 1000 + 5); return () => clearTimeout(t) })
  const on = left <= 0
  useEffect(() => { if (on) navigator.vibrate?.([200, 80, 200, 80, 400]) }, [on])
  return (
    <>
      <div className={s.center}>{on ? <><div className={s.huge}>Happy New Year!</div><p>Put the phone down and hug somebody.</p></> : <><div className={s.huge} style={{ fontFamily: 'var(--num)', fontSize: left <= 10 ? '8rem' : '4rem', fontVariantNumeric: 'tabular-nums' }}>{left <= 60 ? left : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</div><p>{left <= 10 ? 'Shout it!' : 'Stand up. Everyone to the TV.'}</p></>}</div>
      <Reacts />
    </>
  )
}

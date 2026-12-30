'use client'
import { useEffect, useRef, useState } from 'react'
import { useClient, useTv } from '../live/useShow'
import { Face, Sign } from '../kit'
import { BulbNumber } from '../scene/BulbNumber'
import { Fireworks } from '../scene/Fireworks'
import { sound } from '../sound/sound'
import s from './tv.module.css'

/** Everything here is worked out from the shared clock, so a reload lands on the right second. */
export function Midnight() {
  const { view } = useTv()
  const c = useClient()
  const [, tick] = useState(0)
  const ms = view!.midnightAt - c.now(), left = Math.ceil(ms / 1000)
  useEffect(() => { const t = setTimeout(() => tick(x => x + 1), ((ms % 1000) + 1000) % 1000 + 6); return () => clearTimeout(t) })
  const said = useRef<number | null>(null)
  const over = left <= 0
  const late = useRef(ms < -5000)
  useEffect(() => { if (left > 11) sound.music(left > 60 ? 'break' : 'finale') }, [left > 60, left > 11]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (said.current === left) return
    said.current = left
    if (left <= 60 && left > 10) sound.fx('tick', { gain: 0.35 })
    if (left === 11) sound.music('final10')
    if (left <= 10 && left > 0) { sound.fx('slam', { pitch: 10 - left }); void sound.say(`/voice/count-${left}.mp3`).catch(() => {}) }
    if (left === 0 && !late.current) { sound.music(null, { fadeMs: 50 }); sound.fx('bell'); sound.fx('cheer'); sound.fx('zaghrouta', { at: 700 }); sound.fx('cheer', { at: 2200 }); void sound.say('/voice/happy-new-year.mp3').catch(() => {}) }
    if (left === -14) sound.music('party')
  }, [left])
  const people = view!.people
  const w = Math.min(130, Math.floor(1820 / people.length))
  const crowd = (jump: boolean) => (
    <div className={s.strip} style={{ bottom: 20 }}>{people.map((p, i) => <div key={p.id} style={{ margin: '0 -4px', transformOrigin: '50% 100%', transition: 'transform 380ms var(--out)', transform: jump ? undefined : left <= 10 ? `scale(${1.04}, ${0.62 + left * 0.035})` : undefined }}><div className={i < 12 || jump ? s.bob : undefined} style={{ ['--d' as string]: `${-(i * 310) % 2600}ms`, animationDuration: jump ? '620ms' : undefined }}><Face p={p} size={w} teams={view!.teams} mood={jump ? 'love' : 'wow'} /></div></div>)}</div>
  )
  if (over) return (
    <div className={`${s.scene} ${s.center}`} style={{ justifyContent: 'flex-start', paddingTop: 90 }}>
      <Fireworks show="midnight" onBurst={e => sound.boom(e.delayMs, e.size)} />
      <div style={{ position: 'relative', textAlign: 'center' }}>
        <div className={s.slam} style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>{[...'2027'].map((d, i) => <BulbNumber key={i} value={d} size={330} lit />)}</div>
        <div className={s.up} style={{ ['--d' as string]: '900ms', fontSize: 92, marginTop: 24 }}><Sign>Happy New Year!</Sign></div>
      </div>
      {crowd(true)}
    </div>
  )
  if (left <= 10) return <div className={`${s.scene} ${s.center}`} style={{ paddingBottom: 200 }}><div key={left} className={s.pop}><BulbNumber value={left === 10 ? '10' : String(left)} size={760} lit /></div>{crowd(false)}</div>
  const m = Math.floor(left / 60), sec = String(left % 60).padStart(2, '0')
  return (
    <div className={`${s.scene} ${s.center}`} style={{ gap: 30, paddingBottom: 190 }}>
      <div className={`${s.display} ${s.shade}`} style={{ fontSize: 80 }}>{left > 60 ? 'Midnight is coming. Everyone up!' : 'Find someone to hug'}</div>
      <div style={{ display: 'flex', gap: 10 }}>{[...(left >= 60 ? `${m}:${sec}` : String(left))].map((d, i) => <BulbNumber key={i} value={d} size={left >= 60 ? 420 : 520} lit />)}</div>
      {crowd(false)}
    </div>
  )
}

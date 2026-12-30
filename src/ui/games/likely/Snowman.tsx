'use client'
import type { ReactNode } from 'react'
import type { PublicPlayer, Team } from '@/engine/types'
import type { Mood } from '../../critter/looks'
import { Face } from '../../kit/Face'
import { RED, Sprite } from '../../snow'
import w from '../../snow/snow.module.css'
import { useStart } from '../../tv/parts'
import s from './likely.module.css'

export interface SnowmanProps {
  /** the point on the ground between its feet, if it had any */
  x: number; y: number
  /** 1 is enormous: 1080 px from the ground to the top of the hat */
  k: number
  /** whose face it wears; without one it has a question mark */
  p?: PublicPlayer
  teams?: Team[]
  mood?: Mood
  /** the hat is on, or falls from the sky at this moment of the scene (ms, when it lands) */
  hat?: boolean; hatAt?: number
  /** the face bursts out of the question mark at this moment (ms) */
  born?: number
  /** how big each of the three balls is, 0 to 1 */
  grow?: [number, number, number]
  /** falls to pieces at this moment (ms) */
  fallAt?: number
  /** a class for the whole snowman: how it arrives, or how it moves */
  className?: string; at?: number
  /** held in front of the mouth, for example a megaphone */
  children?: ReactNode
}

const COAL = [20, 88, 190, 262]

/** The snowman of this game: three snowballs, stick arms, a scarf in the team's colour, and a guest's face. */
export function Snowman({ x, y, k, p, teams, mood = 'happy', hat, hatAt, born, grow = [1, 1, 1], fallAt, className, at: when = 0, children }: SnowmanProps) {
  const at = useStart()
  const full = grow.every(g => g === 1), scarf = (p && teams && p.team != null ? teams[p.team]?.color : undefined) ?? RED
  const ball = (g: number, base: string) => ({ transform: `scale(${g ? 0.25 + 0.75 * g : 0})`, transformOrigin: base })
  const off = fallAt === undefined ? undefined : at(fallAt)
  return (
    <div className={s.man} style={{ left: x, top: y, transform: `scale(${k})` }}>
      <div className={className} style={at(when)}><div style={{ position: 'absolute' }}>
        {full && <><Sprite n="stick" w={104} x={132} y={-714} className={off && w.out} style={{ ...off, rotate: '38deg', transformOrigin: '50% 100%' }} /><Sprite n="stick" w={104} x={-240} y={-714} flip className={off && w.out} style={{ ...off, rotate: '-38deg', transformOrigin: '50% 100%' }} /></>}
        <div className={off && s.sag} style={{ left: -235, top: -470, position: 'absolute', ...off }}><Sprite n="ball" w={470} className={s.ball} style={ball(grow[0], '50% 90%')} /></div>
        <div className={off && s['mid-off']} style={{ left: -165, top: -692, position: 'absolute', ...off }}><Sprite n="ball" w={330} className={s.ball} style={ball(grow[1], '50% 110%')} /></div>
        {full && <svg className={off && w.out} style={{ position: 'absolute', left: -30, top: -570, ...off }} width="60" height="320" viewBox="0 0 60 320" aria-hidden>{COAL.map(c => <g key={c}><circle cx="30" cy={c} r="13" fill="#141a2e" /><circle cx="26" cy={c - 4} r="4" fill="#7f8db6" /></g>)}</svg>}
        {p ? <div className={born !== undefined ? w.pop : undefined} style={{ position: 'absolute', left: -152, top: -898, lineHeight: 0, animationDuration: '420ms', ...at(born ?? 0) }}><div className={hatAt !== undefined ? w.squash : undefined} style={at(hatAt ?? 0)}><Face p={p} size={304} teams={teams} mood={mood} crowned={hat} big /></div></div>
          : <div className={off && s['head-off']} style={{ position: 'absolute', left: -118, top: -874, ...off }}><Sprite n="ball" w={236} className={s.ball} style={ball(grow[2], '50% 130%')}>{full && <span className={s.ask} style={{ position: 'absolute', left: 0, top: 26 }}>?</span>}</Sprite></div>}
        {full && <Sprite n="neck" w={300} x={-150} y={p ? -640 : -702} tint={scarf} className={off && w.out} style={off} />}
        {/* the same picture and the same place as the hat a Face wears, so nothing jumps when it takes over */}
        {p && hatAt !== undefined && !hat && <img className={s.hat} src="/snow/wool/hat-amber-480.webp" alt="" draggable={false} style={{ position: 'absolute', left: -152 + 304 * 0.03, top: -898 - 304 * 0.61, width: 304 * 0.94, ...at(hatAt - 440) }} />}
        {children}
      </div></div>
    </div>
  )
}

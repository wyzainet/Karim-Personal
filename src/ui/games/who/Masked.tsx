'use client'
import type { CSSProperties, ReactNode } from 'react'
import type { Mood } from '../../critter/looks'
import { useBeat } from '../../live/useShow'
import { ratio } from '../../snow/art'
import { CREAM, Sprite } from '../../snow'
import { useStart } from '../../tv/parts'
import { Somebody } from './Stockings'
import s from './who.module.css'

/** Where the middle of the masked person is, and the wool of mask, bobble and jumper: four outfits, a new one every round. */
export const MID = 1558
const OUTFITS = [['#c23a2e', CREAM, '#3b2a5c'], ['#2b5a9c', '#ffc24d', '#7a2620'], ['#2a7350', '#e87fa6', '#23407c'], ['#8259a6', CREAM, '#24603f']] as const

export interface MaskedProps {
  round: number
  /** how many have answered: the bobble jumps each time */
  answers?: number
  /** the last seconds: shivering, sweating, staring */
  nervous?: boolean
  /** who is under there. Only known on the reveal screen */
  author?: string; mood?: Mood
  /** ms: when both hands grab the mask, and when it flies off */
  pull?: number; off?: number
}

/** Somebody by the fire who hopes that nobody recognises them. */
export function Masked({ round, answers = 0, nervous, author, mood, pull = 1e9, off = 1e9 }: MaskedProps) {
  const at = useStart()
  const [wool, bobble, jumper] = OUTFITS[round % OUTFITS.length]!
  const pulling = useBeat(pull), free = useBeat(off), still = author !== undefined
  const ms = (t: number) => (at(t) as Record<string, string>)['--d']!
  const up = free ? 148 : 167
  return (
    <div className={still ? undefined : s.sneak} style={{ ...at(500), position: 'absolute', inset: 0 }}>
      <Sprite n="torso" w={430} tint={jumper} x={MID - 215} y={600} />
      {still && <div style={{ position: 'absolute', left: MID - 190, top: 268, lineHeight: 0 }}><div className={s.face} style={at(off)}><div className={free ? s.wobble : undefined}><Somebody id={author} size={380} ring="amber" mood={mood} /></div></div></div>}
      <div style={{ position: 'absolute', left: MID - 240, top: 214 }}>
        <div className={still ? s.mask : nervous ? s.shiver : s.wobble} style={still ? { ...at(pull), ['--e' as string]: ms(off) } : undefined}>
          <Sprite n="balaclava" w={480} tint={wool}>
            <span key={answers} className={answers ? s.pom : undefined} style={{ position: 'absolute', left: 175, top: -72 }}><Sprite n="pom" w={130} tint={bobble} /></span>
            <Eyes wide={nervous || pulling} sweat={nervous} />
          </Sprite>
        </div>
      </div>
      {/* like the mask, the arms know from the start when to pull: a class added later would count its delay twice */}
      <Arms at={at(pull)} tint={jumper} angle={pulling ? up : 32} className={free ? s.party : still ? s.heave : undefined} />
    </div>
  )
}

function Eyes({ wide, sweat }: { wide?: boolean; sweat?: boolean }) {
  return (
    <svg style={{ position: 'absolute', left: 120, top: 150, overflow: 'visible' }} width="240" height="110" viewBox="0 0 240 110" aria-hidden>
      <g className={wide ? s.wide : s.lids}>
        <ellipse cx="72" cy="52" rx="30" ry="34" fill="#fffaf0" /><ellipse cx="168" cy="52" rx="30" ry="34" fill="#fffaf0" />
        <g className={wide ? undefined : s.pupils}>{[72, 168].map(x => <g key={x}><circle cx={x} cy="54" r={wide ? 11 : 16} fill="#1a1024" /><circle cx={x + (wide ? 4 : 6)} cy={wide ? 50 : 47} r={wide ? 3.6 : 5} fill="#fff" /></g>)}</g>
      </g>
      {sweat && <path className={s.sweat} d="M262 -26 Q286 10 262 18 Q238 10 262 -26Z" fill="#9fd8ff" stroke="#fff" strokeWidth="4" />}
    </svg>
  )
}

const Arms = ({ at, tint, angle, className }: { at: CSSProperties; tint: string; angle: number; className?: string }) => (
  <div className={className} style={{ ...at, position: 'absolute', inset: 0 }}>
    <Arm x={MID - 205} tint={tint} angle={angle} /><Arm x={MID + 67} tint={tint} angle={-angle} right />
  </div>
)
const Arm = ({ x, tint, angle, right }: { x: number; tint: string; angle: number; right?: boolean }): ReactNode => (
  <span className={s.arm} style={{ left: x, top: 700, width: 138, height: 138 * ratio('arm'), transform: `rotate(${angle}deg)` }}>
    <Sprite n="arm" w={138} tint={tint} flip={right} /><Sprite n="mitten" w={156} tint={CREAM} flip={!right} x={-9} y={138 * ratio('arm') * 0.74} style={{ transform: 'rotate(180deg)' }} />
  </span>
)

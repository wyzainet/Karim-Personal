import type { CSSProperties } from 'react'
import { Board, useArt } from '../../snow'
import { ANSWER, useStart } from '../../tv/parts'
import { CROSS, LINES, PIECES, type Caps } from './ice'
import s from './bluff.module.css'

export interface SlabProps { letter: number; caps: Caps; w: number; h: number; gold?: boolean }

/** A block of ice with an answer on it. */
export function Slab({ letter, caps, w, h, gold }: SlabProps) {
  const disc = Math.round(Math.min(92, h * 0.6))
  return (
    <Board kind="slab" fit={false} w={w} h={h} pad={42} className={gold ? s.gold : undefined} style={{ filter: 'none' }}>
      <span className={s.label}>
        <b style={{ width: disc, height: disc, fontSize: disc * 0.6, background: ANSWER[letter % ANSWER.length] }}>{'ABCDEFG'[letter]}</b>
        <span style={{ fontFamily: `var(--${caps.font})`, fontWeight: caps.font === 'num' ? 400 : 700, fontSize: caps.px }}>{caps.lines.map(l => <i key={l}>{l}</i>)}</span>
      </span>
    </Board>
  )
}
/** Room for the words on a slab of this size. */
export const wordRoom = (w: number, h: number) => [w - 84 - Math.round(Math.min(92, h * 0.6)) - 44, h * 0.62] as const

/** The slab lies there until `at`, gets three cracks, and goes to pieces half a second later. The pieces tip over and sink. */
export function Breaking({ at: when, ...p }: SlabProps & { at: number }) {
  const at = useStart()
  useArt('slab')
  const later = (ms: number, more?: Record<string, string>) => ({ ...at(when + ms), ...more }) as CSSProperties
  return (
    <>
      <div className={s.whole} style={later(BREAK)}>
        <div className={s.tremble} style={later(0)}>
          <Slab {...p} />
          <svg className={s.cracks} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
            {LINES.map((l, i) => <g key={i} className={s.crack} style={later(i * 150)}><path d={l + CROSS[i]} className={s.light} /><path d={l + CROSS[i]} /></g>)}
          </svg>
        </div>
      </div>
      {PIECES.map((q, i) => <div key={i} className={s.piece} style={{ ...later(BREAK + q.wait, { '--rot': `${q.tilt}deg` }), clipPath: q.clip, transformOrigin: `${q.x} 60%` }}><Slab {...p} /></div>)}
    </>
  )
}
/** From the first crack to the splash. */
export const BREAK = 520

'use client'
import { useEffect } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { Board, Fit, Sprite } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { useCues, useStart } from '../../tv/parts'
import { STAND } from './Reveal'
import { Snowman } from './Snowman'
import type { LikelyTv } from './Tv'
import s from './likely.module.css'

/** "What do you say for yourself?" The winner gets the megaphone, and their phone puts the words in the bubble. */
export function Speech({ d }: { d: LikelyTv }) {
  const { view } = useTv()
  const who = usePeople()
  const at = useStart()
  const ps = d.crowned.map(who).filter((p): p is PublicPlayer => !!p), one = ps.length === 1
  const stand = STAND[Math.max(1, Math.min(3, ps.length)) as 1 | 2 | 3]
  const quiet = useBeat(7200)
  useCues([[0, () => sound.music('likely')], [250, () => sound.fx('pop')]])
  return (
    <>
      {ps.map((p, i) => <Snowman key={p.id} {...stand[i]!} p={p} teams={view!.teams} hat mood={d.speech[p.id] ? 'smug' : 'wow'} className={d.speech[p.id] ? s.laugh : s.live} at={-i * 700}>{one && <Megaphone loud={!!d.speech[p.id]} />}</Snowman>)}
      <Sprite n="bank" w={2000} x={-40} y={956} />
      {!one && ps.map((p, i) => <Board key={p.id} kind="tag" font="display" x={stand[i]!.x - (ps.length > 2 ? 120 : 165)} y={958} w={ps.length > 2 ? 240 : 330} h={104} size={56}>{p.name}</Board>)}
      <div className={snow.drop} style={{ ...at(0), position: 'absolute', left: 90, top: 448 }}><Board kind="plank" w={1000} h={136} size={62} lines={1}>{one ? `${ps[0]!.name}, what do you say to the family?` : 'What do you say to the family?'}</Board></div>
      {one ? <Bubble key={d.speech[ps[0]!.id] ?? (quiet ? 'quiet' : 'wait')} x={70} y={620} w={1050} h={380} max={150} text={d.speech[ps[0]!.id] ?? (quiet ? 'No comment.' : undefined)} />
        : ps.map((p, i) => <div key={p.id}><div style={{ position: 'absolute', left: 60, top: 604 + i * 150, lineHeight: 0 }}><Face p={p} size={130} teams={view!.teams} /></div><Bubble key={d.speech[p.id] ?? (quiet ? 'quiet' : 'wait')} x={230} y={606 + i * 150} w={850} h={128} max={74} text={d.speech[p.id] ?? (quiet ? 'No comment.' : undefined)} left /></div>)}
    </>
  )
}

function Bubble({ x, y, w, h, max, text, left }: { x: number; y: number; w: number; h: number; max: number; text?: string; /** the tail points left, at a face beside it */ left?: boolean }) {
  // a new text is a new bubble, so this plays once for each
  useEffect(() => { if (text) { sound.fx('slam', { gain: 0.6 }); sound.fx('laugh', { at: 500 }) } }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // two short sentences read best under each other
  const parts = left ? [] : text?.match(/[^.!?]+[.!?]+/g) ?? []
  return (
    <div className={text ? snow.slam : snow.pop} style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      <div className={s.bubble} style={{ inset: 0, borderRadius: h * 0.28 }}>
        <svg className={s.tail} style={left ? { left: -40, top: h * 0.32, width: 50, height: 50, transform: 'scaleX(-1)' } : { right: -128, top: h * 0.1, width: 150, height: 120 }} viewBox="0 0 150 120" aria-hidden><path d="M0 20 C60 30 110 24 150 0 C130 60 70 104 0 110 Z" fill="#f1f6ff" /></svg>
        {text ? <Fit max={max} w={w - 90} h={h - 40} lines={left ? 1 : 2}>{parts.length === 2 ? <>{parts[0]!.trim()}<br />{parts[1]!.trim()}</> : text}</Fit> : <span className={s.dots}><i /><i /><i /></span>}
      </div>
    </div>
  )
}

/** Drawn at the snowman's mouth, wide end towards the bubble. */
const Megaphone = ({ loud }: { loud: boolean }) => (
  <svg style={{ position: 'absolute', left: -372, top: -800, overflow: 'visible' }} width="250" height="190" viewBox="0 0 250 190" aria-hidden>
    <defs><linearGradient id="mega" x2="0" y2="1"><stop offset="0" stopColor="#e4584a" /><stop offset=".55" stopColor="#b8322a" /><stop offset="1" stopColor="#7d1b16" /></linearGradient></defs>
    <g transform="rotate(8 200 90)">
      {loud && <g stroke="#ffc24d" strokeWidth="12" strokeLinecap="round" fill="none"><path d="M-14 20 L-50 -4M-22 88H-66M-14 156 L-50 180" /></g>}
      <path d="M150 122 L160 182 H196 L190 122Z" fill="#5a3218" />
      <path d="M40 14 L186 58 V126 L40 170Z" fill="url(#mega)" /><path d="M60 24 L184 62 V74 L60 48Z" fill="#fff" opacity=".28" />
      <ellipse cx="40" cy="92" rx="26" ry="80" fill="#fbe8c6" /><ellipse cx="42" cy="92" rx="17" ry="66" fill="#5c120e" />
      <path d="M186 54 H214 Q224 54 224 64 V120 Q224 130 214 130 H186Z" fill="#ffc24d" /><path d="M224 74 H240 Q246 74 246 80 V104 Q246 110 240 110 H224Z" fill="#22305f" />
    </g>
  </svg>
)

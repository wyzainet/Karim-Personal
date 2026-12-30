'use client'
import { Fragment, useEffect, useState } from 'react'
import { Fit } from '../../snow'
import { Tag, useStart } from '../../tv/parts'
import type { WhoTv } from './Tv'
import s from './who.module.css'

/** The handwriting comes with this game only, so the words are measured again once it has arrived. */
function useHand() {
  const [on, set] = useState(() => typeof document !== 'undefined' && document.fonts.check("80px 'Note Hand'"))
  useEffect(() => { let live = true; void document.fonts.load("80px 'Note Hand'").then(() => { if (live) set(true) }, () => {}); return () => { live = false } }, [])
  return on
}

/** "Mnaaaaaaaaaeeeeesh" may break anywhere; a normal word never does */
const LONG = { maxWidth: '100%', overflowWrap: 'anywhere' } as const

/** The secret on its paper note: our sentence, and below it what they typed, letter for letter. The words appear one by one while the host reads the line above. */
export function Paper({ lead, text, words: from = 1250, still }: { lead: string; text: string; /** when the first of their words appears */ words?: number; still?: boolean }) {
  const at = useStart(), hand = useHand()
  const two = lead.length > 44, h = two ? 206 : 256, words = text.trim().split(/\s+/)
  return (
    <div className={`${s.note} ${still ? '' : s.fall}`} style={at(100)}>
      <div className={s.shade} />
      <div className={s.sheet}>
        <Fit max={46} w={978} h={two ? 104 : 54} lines={two ? 2 : 1} style={{ justifyContent: 'flex-start', textAlign: 'left', color: '#8a3a1c' }}>{lead}</Fit>
        <Fit key={String(hand)} className={s.hand} max={116} min={48} w={978} h={h} style={{ justifyContent: 'flex-start', marginTop: 8 }}>
          <span className={s.words} dir="auto">{words.map((t, i) => <Fragment key={i}><span style={{ ...(t.length > 20 ? LONG : {}), ...(still ? { animation: 'none' } : at(from + i * Math.min(110, 1100 / words.length))) }}>{t}</span>{' '}</Fragment>)}</span>
        </Fit>
      </div>
      <i className={s.pin} />
    </div>
  )
}

/** Top left: which secret this is. */
export const Where = ({ d }: { d: WhoTv }) => <Tag>{d.made ? 'A made-up secret' : `Secret ${d.i + 1} of ${d.n}`}</Tag>

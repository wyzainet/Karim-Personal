'use client'
import { useState, type ReactNode } from 'react'
import type { SendResult } from '../live/client'
import { useOpen, usePhone } from '../live/useShow'
import { CHOICE } from '../kit'
import { mix } from '../snow/wool'
import { useNote, whyNot } from './parts'
import s from './phone.module.css'

export interface ChoicesProps {
  options: { id: string; label: ReactNode; /** a second, smaller line */ sub?: ReactNode }[]
  /** what this person picked: `sent.a` */
  mine?: string
  /** return the promise of `c.send(...)` and the reason is shown by itself when an answer doesn't count */
  onPick: (id: string) => void | Promise<SendResult | void>
  /** default: closed until the question has been read, and again when time is up */
  disabled?: boolean
  /** can't be picked, for example your own team's lie */
  off?: string[]
  offNote?: string
  /** after the reveal */
  right?: string | string[]
  /** the line under the boards once something is picked; null for none */
  locked?: ReactNode
}

/** Two to seven answers as painted boards. The first tap counts: it locks at once and the others step back. */
export function Choices({ options, mine, onPick, disabled, off, offNote = 'Not this one', right, locked = 'Locked in. Eyes on the TV.' }: ChoicesProps) {
  const { view } = usePhone()
  const open = useOpen()
  const [note, say] = useNote()
  const [now, setNow] = useState<string | null>(null)
  const shut = disabled ?? !open, picked = mine !== undefined, key = view!.phase.id
  const good = right === undefined ? null : Array.isArray(right) ? right : [right]
  const long = Math.max(...options.map(o => (typeof o.label === 'string' ? o.label.length : 0)))
  const pick = async (id: string) => {
    if (picked || shut) return
    setNow(key + id); navigator.vibrate?.(15)
    const r = await onPick(id)
    if (r && r.result !== 'ok') say(whyNot(r))
  }
  return (
    <>
      <div className={s.boards} data-n={options.length} data-long={long > 60 || (long > 34 && options.length > 4) || undefined} data-picked={(picked && !good) || undefined} data-shown={good ? true : undefined} data-shut={(shut && !picked && !good) || undefined}>
        {options.map((o, i) => {
          const k = CHOICE[i % CHOICE.length]!, is = mine === o.id, no = off?.includes(o.id)
          return (
            <button key={o.id} type="button" className={s.board} aria-pressed={is} disabled={no || shut || picked || !!good} data-mine={is || undefined} data-off={no || undefined} data-right={good?.includes(o.id) || undefined} data-new={now === key + o.id || undefined}
              style={{ ['--c' as string]: k.color, ['--hi' as string]: mix(k.color, '#ffffff', 0.18), ['--lo' as string]: mix(k.color, '#000000', 0.22), ['--edge' as string]: mix(k.color, '#000000', 0.5) }} onClick={() => void pick(o.id)}>
              <span className={s.letter} aria-hidden>{good?.includes(o.id) ? <Tick /> : k.letter}</span>
              <span className={s.words}>{o.label}{(no || o.sub) && <small>{no ? offNote : o.sub}</small>}</span>
              {is && good && <span className={s.you}>You</span>}
            </button>
          )
        })}
      </div>
      {locked !== null && <p className={s.lockedLine} data-on={(picked && !good) || undefined} aria-live="polite">{picked && !good ? locked : ' '}</p>}
      {note}
    </>
  )
}
const Tick = () => <svg viewBox="0 0 24 24" width="62%" aria-label="Right"><path d="M4 13l5.5 5.5L20 6.5" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" /></svg>

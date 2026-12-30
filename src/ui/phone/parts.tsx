'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { useBeat, useClient, usePhone } from '../live/useShow'
import { TimerBar } from '../kit'
import s from './phone.module.css'

export const REACTIONS = ['😂', '👏', '😱', '❤️', '🔥', '🙈']

/** Six quick reactions that float up on the TV. */
export function Reacts() {
  const c = useClient()
  return <div className={s.reacts}>{REACTIONS.map((e, i) => <button key={e} type="button" aria-label={`React ${e}`} onClick={() => { if (c.react(i)) navigator.vibrate?.(12) }}>{e}</button>)}</div>
}

/**
 * During a reveal the phone goes dark so everyone watches the TV together.
 * Whatever is inside appears only after the TV's punchline has landed.
 */
export function LookUp({ children, text = 'Look up!' }: { children?: ReactNode; text?: string }) {
  const { view } = usePhone()
  const hit = useBeat(view!.phase.punch + 300)
  return (
    <>
      <div className={s.center}>{hit && children ? children : <><div className={s.huge}>{text}</div><p className={s.small}>It's happening on the TV.</p></>}</div>
      <Reacts />
    </>
  )
}

/** The question at the top and the answers below, with the timer on top. */
export function Ask({ q, hint, children }: { q: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return <><div className={s.bar}><TimerBar /></div><div className={s.q}>{q}</div>{hint && <p className={s.small} style={{ margin: '-6px 0 12px' }}>{hint}</p>}{children}</>
}

/** Shown after answering, while the others finish. */
export function Locked({ title = 'Locked in!', children }: { title?: ReactNode; children?: ReactNode }) {
  return <div className={s.center}><div className={s.big}>{title}</div>{children}</div>
}
export const Points = ({ n }: { n: number }) => <span className={s.pts}>+{n}</span>

/** A short message at the bottom, gone after a moment. */
export function useNote(): [ReactNode, (t: string) => void] {
  const [t, set] = useState<string | null>(null)
  useEffect(() => { if (!t) return; const x = setTimeout(() => set(null), 2600); return () => clearTimeout(x) }, [t])
  return [t ? <div className={s.note} role="status">{t}</div> : null, set]
}
/** Tells people plainly why an answer didn't count. */
export const whyNot = (r: { result: string; message?: string }) =>
  r.result === 'closed' || r.result === 'moved' ? 'Time was up before that arrived.' : r.result === 'paused' ? 'The show is paused. Try again in a moment.' : r.result === 'lost' ? 'No connection. That answer did not arrive.' : r.message ?? 'That did not work. Try again.'

'use client'
import { ApiError } from '../live/client'
import { useEffect, useState, type ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, useClient, usePhone } from '../live/useShow'
import { Face, TimerBar } from '../kit'
import { pic, shownAt, yarnOf } from './wool'
import s from './phone.module.css'

export { Choices } from './Choices'
export { Result } from './Result'
export { Field, Sheet } from './Sheet'
export { hatOf } from './wool'

export const REACTIONS = ['😂', '👏', '😱', '❤️', '🔥', '🙈']

/** Six quick reactions that float up on the TV. */
export function Reacts() {
  const c = useClient()
  return <div className={s.reacts}>{REACTIONS.map((e, i) => <button key={e} type="button" aria-label={`React ${e}`} onClick={() => { if (c.react(i)) navigator.vibrate?.(12) }}><span>{e}</span></button>)}</div>
}

/** The mitten that points at the TV. */
export function Mitten() {
  const { view } = usePhone()
  // red like the frame until the teams have been called out on the TV
  const t = view!.me.team === null || ['welcome', 'teams'].includes(view!.phase.kind) ? undefined : view!.teams[view!.me.team]
  return <img className={s.mitten} src={pic(`mitten-${yarnOf(t)}`)} width={105} height={123} alt="" draggable={false} />
}

/**
 * During a reveal the phone goes dark so everyone watches the TV together.
 * Whatever is inside appears only after the TV's punchline has landed.
 */
export function LookUp({ children, text = 'Look up!', sub = "It's happening on the TV." }: { children?: ReactNode; text?: ReactNode; sub?: ReactNode }) {
  const { view } = usePhone()
  const hit = useBeat(shownAt(view!.phase))
  return (
    <>
      <div className={s.center} aria-live="polite">{hit && children ? children : <><Mitten /><div className={s.huge}>{text}</div>{sub && <p className={s.small}>{sub}</p>}</>}</div>
      <Reacts />
    </>
  )
}

/** The question at the top and the answers below, with the timer on top. */
export function Ask({ q, hint, children }: { q: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return <><div className={s.bar}><TimerBar /></div><div className={s.ask}><h1 className={s.q}>{q}</h1>{hint && <p className={s.hint}>{hint}</p>}</div>{children}</>
}

/** Shown after answering, while the others finish. */
export function Locked({ title = 'Locked in!', children }: { title?: ReactNode; children?: ReactNode }) {
  return <><div className={s.bar}><TimerBar /></div><div className={s.center}><div className={s.big}>{title}</div>{children}</div></>
}

/** Between things: one friendly line, with a face if it is about somebody. */
export function Waiting({ who, text, sub, children }: { who?: PublicPlayer | null; text: ReactNode; sub?: ReactNode; children?: ReactNode }) {
  const { view } = usePhone()
  return <div className={s.center}>{who && <Face p={who} size={118} teams={view!.teams} />}<div className={s.big}>{text}</div>{sub && <p className={s.small}>{sub}</p>}{children}</div>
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
/** The server's own sentence, or one about the connection. Never the browser's words. */
export const plain = (e: unknown) => (e instanceof ApiError && e.status < 500 ? e.message : 'No connection. That did not arrive, try again.')

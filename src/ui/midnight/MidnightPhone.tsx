'use client'
import '@fontsource/gloock/latin-400.css'
import { useEffect, useRef, useState } from 'react'
import { Btn } from '../kit'
import { useClient, usePhone } from '../live/useShow'
import { Reacts } from '../phone/parts'
import { newYear, timer } from './clock'
import s from './phone.module.css'

/** Milliseconds left until midnight, looked at again just after each full second. */
function useLeft(midnightAt: number) {
  const c = useClient(), [left, set] = useState(() => midnightAt - c.now())
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>
    const look = () => { const l = midnightAt - c.now(); set(l); if (l > -62_000) t = setTimeout(look, l - Math.floor(l / 1000) * 1000 + 4) }
    look(); document.addEventListener('visibilitychange', look)
    return () => { clearTimeout(t); document.removeEventListener('visibilitychange', look) }
  }, [c, midnightAt])
  return left
}

/** The last hours, the last ten seconds and midnight on a phone. Only CSS: no pictures, no sound. */
export function MidnightPhone() {
  const { view } = usePhone(), c = useClient(), left = useLeft(view!.midnightAt), over = left <= 0, text = timer(left), last = !over && left <= 10_000, felt = useRef('')
  useEffect(() => {
    if (felt.current === text) return
    const first = felt.current === ''; felt.current = text || 'over'
    if (last) navigator.vibrate?.(left <= 3000 ? 90 : 45); else if (over && !first) navigator.vibrate?.([160, 80, 160, 80, 420])
  }, [text]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className={s.sky} aria-hidden><i /><i /><i />{over && <div className={s.confetti}>{Array.from({ length: 16 }, (_, i) => <b key={i} />)}</div>}</div>
      {over ? (
        <div className={s.middle}>
          <div className={s.year}>{newYear(view!.midnightAt)}</div>
          <h1 className={s.wish}>Happy New Year</h1>
          <p className={s.text}>Put the phone down and hug somebody.</p>
          {/* not in the first minute: a slip of the thumb would end the fireworks for everybody */}
          {view!.host && view!.phase.kind !== 'after' && left <= -60_000 && <Btn kind="main" onClick={() => void c.host({ c: 'midnight', on: false }).catch(() => {})}>Back to the show</Btn>}
        </div>
      ) : (
        <div className={s.middle} role="timer" aria-label={`${text} left`}>
          {!last && <p className={s.text}>{left > 60_000 ? `until ${newYear(view!.midnightAt)}` : left > 20_000 ? 'Everyone up' : 'Find someone to hug'}</p>}
          {last ? <div key={text} className={s.ten} data-end={left <= 3000 || undefined}>{text}</div> : <div className={s.timer} data-long={text.length > 5 || undefined}>{[...text].map((c, i) => <span key={text.length - i} data-c={c} data-colon={c === ':' || undefined}><em key={c}>{c}</em></span>)}</div>}
          {!last && <p className={s.small}>Come to the TV. This is the one to watch together.</p>}
        </div>
      )}
      <Reacts />
    </>
  )
}

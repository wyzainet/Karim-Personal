import { useEffect, useRef, useState } from 'react'
import type { TeamIdea } from '@/engine/games/bluff/engine'
import { useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face, TimerBar } from '../../kit'
import { Field, useNote, whyNot } from '../../phone/parts'
import p from '../../phone/phone.module.css'
import { Fact, Heart, type BluffPhone } from './Phone'
import s from './phone.module.css'
import { useKeyboard } from './useKeyboard'

const MAX = 30

/** Type a lie, see what the team comes up with, and like the good ones. What is in the box when time runs out is sent by itself. */
export function Write({ d }: { d: BluffPhone }) {
  const { view, live, sent } = usePhone()
  const c = useClient(), open = useOpen(), keyboard = useKeyboard()
  const [text, setText] = useState('')
  const [oops, setOops] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const stored = sent.a as string | undefined, words = text.trim(), fresh = !!words && words !== stored
  // the newest words, for the moments when nobody presses the button
  const now = useRef({ words, stored, tried: '' }); now.current.words = words; now.current.stored = stored
  const line = useRef<Promise<unknown>>(Promise.resolve())

  /** One at a time, so an older version can never arrive after a newer one. */
  const send = (byHand: boolean) => {
    const { words, stored, tried } = now.current
    if (!words || words === stored || (!byHand && words === tried)) return
    now.current.tried = words
    if (byHand) { setBusy(true); (document.activeElement as HTMLElement | null)?.blur(); navigator.vibrate?.(15) }
    line.current = line.current.then(async () => { const r = await c.send('a', words); setBusy(false); if (r.result !== 'ok') setOops(whyNot(r)) })
  }
  const { endsAt, pausedAt } = view!.phase
  useEffect(() => {
    if (endsAt === null || pausedAt !== null) return
    const left = endsAt - c.now(), ts = [left - 1200, left].filter(ms => ms > -1500).map(ms => setTimeout(() => send(false), Math.max(0, ms)))
    const away = () => { if (document.visibilityState === 'hidden') send(false) }
    document.addEventListener('visibilitychange', away)
    return () => { ts.forEach(clearTimeout); document.removeEventListener('visibilitychange', away) }
  }, [endsAt, pausedAt]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={s.write} data-tight={keyboard ? true : undefined} style={keyboard ? { top: keyboard.top, height: keyboard.height } : undefined}>
      <div className={p.bar}><TimerBar /></div>
      <h1 className={`${p.q} ${s.fact}`}><Fact text={d.text} word={text} /></h1>
      <div className={s.box}>
        <Field name="lie" max={MAX} placeholder="Write a lie" start={stored} disabled={!open && c.now() > (endsAt ?? Infinity)} onChange={t => { setText(t); setOops(null) }} onEnter={() => open && send(true)} />
        {oops ? <p className={s.oops} role="alert">{oops}</p> : <p className={s.state} aria-live="polite">{fresh || !stored ? '' : 'Sent. You can still change it.'}</p>}
      </div>
      <Btn kind="main" className={s.send} disabled={!open || !fresh || busy} onClick={() => send(true)}>{busy ? 'Sending' : stored && !fresh ? 'Sent' : stored ? 'Change my lie' : 'Send my lie'}</Btn>
      {!keyboard && <Ideas ideas={(live.ideas as TeamIdea[] | undefined) ?? d.ideas} />}
    </div>
  )
}

/** What the rest of the team wrote, as it comes in. */
function Ideas({ ideas }: { ideas: TeamIdea[] }) {
  const { view, sent } = usePhone()
  const c = useClient(), who = usePeople(), open = useOpen()
  const [note, say] = useNote()
  const me = view!.me.id, liked = sent.like as string | null | undefined
  const tap = async (i: TeamIdea, on: boolean) => { navigator.vibrate?.(12); const r = await c.send('like', on ? null : i.id); if (r.result !== 'ok') say(whyNot(r)) }
  const others = ideas.filter(i => !i.mine), mine = ideas.find(i => i.mine)
  return (
    <div className={s.ideas}>
      {!others.length && <p className={p.small}>{mine ? 'Now wait for the rest of your team.' : "Your team's ideas show up here."}</p>}
      {others.map(i => {
        const on = liked === undefined ? i.likes.includes(me) : i.by.includes(liked ?? ''), n = i.likes.filter(id => id !== me).length + (on ? 1 : 0)
        return (
          <div key={i.id} className={s.row}>
            <Face p={who(i.by[0])!} size={36} teams={view!.teams} />
            <span className={s.words}>{i.text}</span>
            <button type="button" className={s.like} aria-pressed={on} aria-label={`Like ${i.text}`} disabled={!open} onClick={() => void tap(i, on)}><Heart on={on} n={n} /></button>
          </div>
        )
      })}
      {mine && mine.likes.length > 0 && <p className={p.small}>{mine.likes.length === 1 ? `${who(mine.likes[0])?.name} likes your lie.` : `${mine.likes.length} people like your lie.`}</p>}
      {note}
    </div>
  )
}

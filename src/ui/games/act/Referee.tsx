'use client'
import { useEffect, useRef, useState } from 'react'
import { DONE, SKIPS, type Hit } from '@/engine/games/act/state'
import { useBeat, useClient, usePhone } from '../../live/useShow'
import { Btn, TimerBar } from '../../kit'
import { useNote } from '../../phone/parts'
import s from '../../phone/phone.module.css'
import { apply, type Tap } from './taps'
import type { Data } from './words'
import css from './phone.module.css'

/** After a tap the buttons sleep this long, so a double tap can't give away the next word. */
const DEAD = 600

/**
 * The referee's three buttons. Every word is already on this phone, so the next one comes up at the tap itself.
 * The taps are sent one after another in the background, and again if the connection blinked. If one is refused, the list goes back to what the server has.
 */
export function Referee({ d, count }: { d: Data; count: number | null }) {
  const c = useClient()
  const { view } = usePhone()
  const p = view!.phase
  const [note, say] = useNote()
  const [taps, setTaps] = useState<Tap[]>([]), list = useRef<Tap[]>([]), sending = useRef(false), at = useRef(0), [dead, sleep] = useState(false), alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => { if (!dead) return; const t = setTimeout(() => sleep(false), DEAD); return () => clearTimeout(t) }, [dead])
  const set = (t: Tap[]) => { list.current = t; if (alive.current) setTaps(t) }

  const pump = async () => {
    if (sending.current) return
    sending.current = true
    while (list.current.length) {
      const t = list.current[0]!, r = await c.send(t.key, { turn: d.turn, word: t.word, ...(t.key === 'ref' ? { hit: t.hit } : {}) })
      if (r.result === 'ok' || r.message === DONE) { set(list.current.slice(1)); continue }
      if (r.result === 'busy' || r.result === 'early') { await new Promise(x => setTimeout(x, 250)); continue }
      // the turn is over, somebody else is the referee now, or the show is paused: trust the server's list
      set([])
      if (alive.current && r.result !== 'moved') { say(r.result === 'closed' ? 'That one came too late.' : r.result === 'paused' ? 'The show is paused.' : r.result === 'lost' ? 'No connection. Tap it again.' : r.message ?? 'That did not work.'); void c.check() }
    }
    sending.current = false
  }

  const log = apply(d.log as Hit[], taps), i = log.length, card = d.cards![i], left = SKIPS - log.filter(h => h === 'skip').length, got = log.filter(h => h === 'got').length
  const over = useBeat(p.endsAt! - p.startsAt), before = useRef(i)
  if (!over) before.current = i
  // one last tap may still come after the buzzer, but not for a word nobody has had time to act
  const last = over && i === before.current && !d.over && p.endsAt! - at.current > 700
  const shut = p.pausedAt !== null || count !== null || !card || (over && !last)
  const tap = (t: Tap, buzz: number[]) => {
    if (dead) return
    navigator.vibrate?.(buzz); at.current = c.now(); sleep(true)
    set([...list.current, t]); void pump()
  }
  if (count) return <><div className={s.bar}><TimerBar /></div><div className={s.center}><div className={css.shout} key={count}>{count}</div><p className={css.line}>The word and your buttons come here.</p></div></>
  if (shut && p.pausedAt === null) return <><div className={s.bar}><TimerBar /></div><div className={s.center}><div className={css.shout}>Time!</div><p className={css.line}>Thank you, referee.</p></div>{note}</>
  const size = card!.length > 24 ? 's' : card!.length > 13 ? 'm' : 'l'
  return (
    <div className={css.ref}>
      <div className={s.bar}><TimerBar /></div>
      <div className={css.top}>
        <span>{over ? 'Time! Did they get it?' : `${got} so far`}</span>
        <button type="button" disabled={!i || dead || over} onClick={() => tap({ key: 'undo', word: i - 1 }, [40])}>Undo last</button>
      </div>
      <div className={css.card} key={i} data-size={size}>{card}</div>
      <div className={s.row} style={{ flex: 'none' }}>
        <Btn kind="soft" className={css.small} disabled={dead || left <= 0} onClick={() => tap({ key: 'ref', word: i, hit: 'skip' }, [20])}><span>Skip<small>{left ? `${left} left` : 'none left'}</small></span></Btn>
        <Btn kind="danger" className={css.small} disabled={dead} onClick={() => tap({ key: 'ref', word: i, hit: 'foul' }, [70])}><span>Foul<small>they talked</small></span></Btn>
      </div>
      <button type="button" className={css.gotIt} disabled={dead} onClick={() => tap({ key: 'ref', word: i, hit: 'got' }, [30, 40, 30])}>Got it</button>
      {note}
    </div>
  )
}

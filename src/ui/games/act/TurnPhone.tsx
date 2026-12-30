'use client'
import { useEffect, useRef, useState } from 'react'
import { useBeat, useClient, usePeople, usePhone, useSecondsLeft } from '../../live/useShow'
import { Btn, TimerBar } from '../../kit'
import { useNote, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'
import { Referee } from './Referee'
import { words, type Data } from './words'
import css from './phone.module.css'

export const Silly = ({ list }: { list: string[] }) => <div className={css.silly}>{list.map(w => <span key={w}>{w}</span>)}</div>
/** 3, 2, 1, then null while the clock runs. */
function useCountIn(): number | null {
  const p = usePhone().view!.phase, left = useSecondsLeft(), open = useBeat(p.opensAt - p.startsAt)
  return open || left === null ? null : Math.min(3, Math.max(1, left - Math.round((p.endsAt! - p.opensAt) / 1000)))
}

/** Everybody's phone while a team is playing. Only the actor, the referee and people who aren't playing ever have the word on it. */
export function TurnPhone({ d }: { d: Data }) {
  const { view } = usePhone()
  const who = usePeople()
  const p = view!.phase, count = useCountIn(), end = useBeat(p.endsAt! - p.startsAt), name = who(d.actor)?.name ?? 'The actor'
  if (d.role === 'ref') return <Referee key={d.turn} d={d} count={count} />
  return (
    <>
      <div className={s.bar}><TimerBar /></div>
      {d.role === 'actor' ? <Word d={d} count={count} end={end || !!d.over} />
        : end ? <Big title="Time!" sub="Look at the TV." />
          : d.role === 'guesser' ? <Big title={count ? `${count}` : 'Guess!'} sub="Back to the TV. Shout whatever comes to mind." got={d.got} />
            : d.role === 'team' ? (d.kind === 3 ? <Big title={count ? `${count}` : 'Act!'} sub={`The word is on the TV. Show ${name}, all of you.`} got={d.got} /> : <Big title={count ? `${count}` : 'Shout!'} sub={`Say everything you see. ${name} can't tell you.`} got={d.got} />)
              : d.alone ? <Big title={count ? `${count}` : 'Shout!'} sub={`Everybody guesses for ${name}.`} got={d.got} /> : <Watch d={d} name={name} />}
    </>
  )
}

const Big = ({ title, sub, got }: { title: string; sub: string; got?: number }) => <div className={s.center}><div className={css.shout} key={title}>{title}</div><p className={css.line}>{sub}</p>{!!got && <p className={css.got} key={got}>{words(got)} so far</p>}</div>

/** The actor: nothing but the word, as large as it goes. The next two are already here, so it changes without waiting. */
function Word({ d, count, end }: { d: Data; count: number | null; end: boolean }) {
  const w = d.words?.[0]
  const last = useRef(d.at)
  useEffect(() => { if (last.current !== d.at) navigator.vibrate?.([30, 40, 30]); last.current = d.at }, [d.at])
  if (count) return <Big title={`${count}`} sub="The secret word comes here." />
  if (end || !w) return <Big title="Time!" sub="Take a bow." />
  return (
    <div className={s.center}>
      <div key={w.i} className={css.word} data-size={w.word.length > 20 ? 's' : w.word.length > 11 || w.word.split(' ').some(x => x.length > 9) ? 'm' : 'l'}>{w.word.split(' ').map((x, i) => <span key={i}>{i ? ' ' : ''}<span style={{ whiteSpace: 'nowrap' }}>{x}</span></span>)}</div>
      {d.silly ? <><p className={css.line}>You may only say:</p><Silly list={d.silly} /></> : <p className={css.line}>No talking, no sounds.</p>}
      {!!d.got && <p className={css.got}>{words(d.got)} so far</p>}
    </div>
  )
}

const PEEK = 3000, ASLEEP = 20_000
function Watch({ d, name }: { d: Data; name: string }) {
  const c = useClient()
  const [open, set] = useState(false), [still, setStill] = useState(false)
  const [note, say] = useNote()
  useEffect(() => { if (!open) return; const t = setTimeout(() => set(false), PEEK); return () => clearTimeout(t) }, [open])
  // no result for a long while: the referee's phone may have gone to sleep, and anyone who isn't playing may take over
  useEffect(() => { setStill(false); const t = setTimeout(() => setStill(true), ASLEEP); return () => clearTimeout(t) }, [d.at])
  const take = async () => { const r = await c.send('swap', 'me'); if (r.result !== 'ok') say(r.message ?? whyNot(r)) }
  return (
    <div className={s.center}>
      <button type="button" className={css.peek} data-open={open || undefined} onClick={() => { navigator.vibrate?.(12); set(true) }}>{open ? <b>{d.peek ?? '…'}</b> : <><b>Tap to peek</b><small>Don't say it out loud!</small></>}</button>
      <p className={css.got} key={d.got}>{words(d.got)} so far</p>
      <p className={css.line}>{d.bet !== null ? `You said ${d.bet}.` : `Keep the secret from ${name}'s team.`}</p>
      {still && <Btn kind="soft" onClick={() => void take()}>Is the referee missing? I'll do it</Btn>}
      {note}
    </div>
  )
}

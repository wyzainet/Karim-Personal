'use client'
import { useEffect, useRef, useState } from 'react'
import { useBeat, useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face, PersonPicker, TimerBar } from '../../kit'
import { Ask, Field, LookUp, Result, useNote, Waiting, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'
import m from './phone.module.css'

interface Data {
  step: 'deal' | 'clue' | 'vote' | 'out' | 'guess' | 'said' | 'end'; i: number; n: number
  /** in this circle; an imposter; voted out */
  plays: boolean; bad: boolean; gone: boolean
  /** the secret word, never for an imposter */
  word: string | null; count: number
  speaker?: string; next?: string | null; /** how many turns until mine; negative: I have spoken */ turns?: number
  left?: number; may?: boolean; who?: string; mine?: boolean
}
const useData = () => usePhone().view!.data as unknown as Data
const imps = (n: number) => (n === 1 ? 'There is 1 imposter.' : `There are ${n} imposters.`)

export function Phone() {
  const d = useData()
  switch (d.step) {
    case 'deal': return <Deal d={d} />
    case 'clue': return <Clue d={d} />
    case 'vote': return <Vote d={d} />
    case 'guess': return d.mine ? <Guess /> : <Guessing d={d} />
    case 'said': return <LookUp text="Look up!" sub="Is it the right word?" />
    default: return <Result />
  }
}

/** The secret card. Word or imposter, it has the same size and the same colours, so nobody can tell from across the sofa. */
function Card({ d, up }: { d: Data; up: boolean }) {
  return (
    <span className={m.card} data-up={up || undefined}>
      {!up ? <><b className={m.q}>?</b><span className={m.tap}>Hide your screen, then tap here</span></>
        : d.bad ? <><small>You don't get the word</small><b className={m.word}>You are the imposter</b><small>Listen, and blend in.</small></>
          : <><small>The secret word is</small><b className={m.word}>{d.word}</b><small>Don't say it out loud.</small></>}
    </span>
  )
}

function Deal({ d }: { d: Data }) {
  const { sent } = usePhone()
  const c = useClient()
  const [up, setUp] = useState(false), [note, say] = useNote()
  const seen = sent.a !== undefined
  const done = async () => { navigator.vibrate?.(15); setUp(false); const r = await c.send('a', true); if (r.result !== 'ok') say(whyNot(r)) }
  return (
    <>
      <div className={s.bar}><TimerBar /></div>
      <div className={s.center}>
        <div className={s.big}>{d.plays ? 'Your secret card' : 'You are a detective this time'}</div>
        <button type="button" className={m.flip} aria-label={up ? 'Hide my card' : 'Show my card'} onClick={() => { navigator.vibrate?.(12); setUp(x => !x) }}><Card d={d} up={up} /></button>
        <p className={s.small}>{d.plays ? imps(d.count) : 'Another group speaks. You know the word, so listen well and vote.'}</p>
      </div>
      {d.plays && <Btn kind="main" disabled={!up && !seen} onClick={() => void done()}>{seen ? 'Good. Now look innocent' : 'Got it, hide it'}</Btn>}
      {note}
    </>
  )
}

/** Hold to look at the card again. Letting go hides it, so it never stays open on the table. */
function Peek({ d }: { d: Data }) {
  const [up, setUp] = useState(false)
  useEffect(() => { if (!up) return; const off = () => setUp(false), t = setTimeout(off, 4000); window.addEventListener('pointerup', off); window.addEventListener('blur', off); return () => { clearTimeout(t); window.removeEventListener('pointerup', off); window.removeEventListener('blur', off) } }, [up])
  return (
    <button type="button" className={m.peek} data-up={up || undefined} onPointerDown={() => setUp(true)} onContextMenu={e => e.preventDefault()} onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') setUp(true) }}>
      {up ? (d.bad ? 'You are the imposter' : d.word) : 'Hold to see my card'}
    </button>
  )
}

function Clue({ d }: { d: Data }) {
  const { view, sent } = usePhone()
  const c = useClient(), who = usePeople(), [note, say] = useNote()
  const ready = useBeat(900)
  const mine = d.speaker === view!.me.id, p = who(d.speaker), next = who(d.next ?? undefined)
  useEffect(() => { if (mine) navigator.vibrate?.([60, 60, 60]) }, [mine])
  if (mine) return (
    <>
      <div className={s.bar}><TimerBar /></div>
      <div className={s.center}>
        <div className={s.huge}>Your turn!</div>
        <div className={s.big}>{d.bad ? 'Say one word out loud. Pretend you know.' : 'Say one word about it, out loud.'}</div>
        <p className={s.small}>{d.bad ? 'Think of what the others said.' : 'Not too easy: the imposters are listening.'}</p>
        <Peek d={d} />
      </div>
      <Btn kind="main" disabled={!ready || sent.a !== undefined} onClick={() => { navigator.vibrate?.(15); void c.send('a', true).then(r => { if (r.result !== 'ok') say(whyNot(r)) }) }}>I said it</Btn>
      {note}
    </>
  )
  const t = d.turns ?? -1
  return (
    <Waiting who={p} text={<>Listen to {p?.name ?? 'the next one'}</>} sub={d.gone || !d.plays ? 'Who sounds like they are guessing?' : t === 1 ? "You're next! Think of one word." : t > 1 ? `You speak in ${t} turns. Think of one word.` : next ? `Then it's ${next.name}.` : 'Then you vote.'}>
      <Peek d={d} />
    </Waiting>
  )
}

function Vote({ d }: { d: Data }) {
  const { view, sent } = usePhone()
  const c = useClient(), open = useOpen(), who = usePeople(), [note, say] = useNote()
  const [again, setAgain] = useState(false)
  if (!d.may) return <LookUp text="You've been caught" sub="Now watch the family look for the others." />
  const mine = who(sent.a as string | undefined)
  if (mine && !again) return (
    <>
      <div className={s.bar}><TimerBar /></div>
      <div className={s.center}><div className={s.big}>You voted for {mine.name}.</div><Face p={mine} size={140} teams={view!.teams} mood="wow" /><p className={s.small}>Keep talking until everybody has voted.</p><Peek d={d} /></div>
      <Btn kind="soft" onClick={() => setAgain(true)}>Change my vote</Btn>{note}
    </>
  )
  const vote = async (id: string) => { navigator.vibrate?.([18, 40, 30]); const r = await c.send('a', id); if (r.result !== 'ok') say(whyNot(r)); else setAgain(false) }
  return <Ask q="Who is the imposter?" hint={d.bad ? 'You are one. Blame somebody else!' : 'Talk about it first, then vote.'}><PersonPicker people={view!.people.filter(p => p.id !== view!.me.id)} disabled={!open} verb={n => `Vote for ${n}`} onPick={vote} />{note}</Ask>
}

/** Caught, with one chance to win it all. What is in the box when time runs out is sent by itself. */
function Guess() {
  const { view, sent } = usePhone()
  const c = useClient(), open = useOpen(), [note, say] = useNote()
  const [text, setText] = useState(''), [busy, setBusy] = useState(false)
  const now = useRef({ text: '', sent: '' }); now.current.text = text.trim(); now.current.sent = (sent.a as string | undefined) ?? ''
  const send = async () => { const t = now.current.text; if (!t || t === now.current.sent) return; setBusy(true); const r = await c.send('a', t); setBusy(false); if (r.result !== 'ok') say(whyNot(r)) }
  const { endsAt, pausedAt } = view!.phase
  useEffect(() => {
    if (endsAt === null || pausedAt !== null) return
    const left = endsAt - c.now(), t = setTimeout(() => void send(), Math.max(0, left - 600))
    return () => clearTimeout(t)
  }, [endsAt, pausedAt]) // eslint-disable-line react-hooks/exhaustive-deps
  if (sent.a !== undefined) return <LookUp text={<>You said "{String(sent.a)}"</>} sub="Look up!" />
  return (
    <>
      <div className={s.bar}><TimerBar /></div>
      <div className={s.stack} style={{ gap: 14, paddingTop: 10 }}>
        <div className={s.big} style={{ textAlign: 'center' }}>What is the secret word?</div>
        <p style={{ textAlign: 'center' }}>One guess. If you are right, you win.</p>
        <Field name="guess" max={30} placeholder="The secret word" disabled={!open} onChange={setText} onEnter={() => void send()} />
        <Btn kind="main" disabled={!open || busy || !text.trim()} onClick={() => void send()}>{busy ? 'Sending' : 'That is my guess'}</Btn>
      </div>
      {note}
    </>
  )
}
function Guessing({ d }: { d: Data }) {
  const who = usePeople(), p = who(d.who)
  return <Waiting who={p} text={<>{p?.name ?? 'The imposter'} gets one guess</>} sub="Don't help! If the guess is right, the imposters win."><></></Waiting>
}

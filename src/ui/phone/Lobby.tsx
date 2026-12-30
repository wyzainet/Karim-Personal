'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useClient, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { AnimalPicker, HatPicker, Selfie, useLocalSelfie } from './Selfie'
import s from './phone.module.css'

interface Q { id: string; ask: string; example: string }
/** Three secret questions, dealt to this phone; "another question" swaps one that doesn't fit. */
export function Secrets({ onDone }: { onDone: () => void }) {
  const c = useClient()
  const { view } = usePhone()
  const [qs, setQs] = useState<Q[]>([])
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const done = view!.me.secrets
  useEffect(() => { void c.op('secrets', {}).then(r => setQs(r.questions)).catch(() => {}) }, [c])
  const open = useMemo(() => qs.filter(q => !done.some(d => d.q === q.id)), [qs, done])
  const q = open[i % Math.max(1, open.length)]
  if (!qs.length) return <div className={s.center}><p className={s.small}>Finding you some questions…</p></div>
  if (done.length >= 3 || !q) { queueMicrotask(onDone); return null }
  const enough = text.trim().length >= 3
  const save = async () => {
    setBusy(true); setErr(null)
    try { await c.op('profile', { secrets: [...done, { q: q.id, a: text }] }); setText(''); setI(0) } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  return (
    <form className={s.stack} onSubmit={e => { e.preventDefault(); if (enough && !busy) void save() }}>
      <div className={s.small}>Question {done.length + 1} of 3</div>
      <div className={s.q} style={{ margin: 0 }}>{q.ask}</div>
      <input key={q.id} className={s.field} value={text} maxLength={60} autoComplete="off" enterKeyHint="send" placeholder={q.example} onChange={e => setText(e.target.value)} aria-label="Your answer" />
      <Btn kind="main" type="submit" disabled={!enough || busy}>{busy ? 'Saving…' : 'Save my answer'}</Btn>
      {err && <div className={s.err} role="alert">{err}</div>}
      <p className={s.small}>The whole family will see your answer tonight and guess who wrote it. Short and funny wins.</p>
      <div className={s.row}>
        {open.length > 1 && <Btn kind="soft" type="button" onClick={() => { setI(i + 1); setText('') }}>Another question</Btn>}
        {done.length > 0 && <Btn kind="soft" type="button" onClick={onDone}>That's enough</Btn>}
      </div>
    </form>
  )
}

/** Waiting for the show: selfie, then questions, then "look at the TV". Everything can be changed until the start. */
export function Lobby({ children, onHelper }: { children?: ReactNode; onHelper?: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const me = view!.me
  const local = useLocalSelfie()
  const [step, setStep] = useState<'selfie' | 'animal' | 'secrets' | 'ready' | 'hat'>(() => (me.photo || (typeof localStorage !== 'undefined' && localStorage.getItem('show-animal') === me.id) || local ? (me.secrets.length ? 'ready' : 'secrets') : 'selfie'))
  if (step === 'selfie') return <Selfie onDone={() => setStep(me.secrets.length ? 'ready' : 'secrets')} onSkip={() => setStep('animal')} />
  if (step === 'animal') return <AnimalPicker onDone={() => { try { localStorage.setItem('show-animal', me.id) } catch { /* fine */ } setStep(me.secrets.length ? 'ready' : 'secrets') }} />
  if (step === 'secrets') return <Secrets onDone={() => setStep('ready')} />
  if (step === 'hat') return <div className={s.center}><Face p={me} local={local} size={170} /><HatPicker look={me.look} onPick={look => void c.op('profile', { look }).catch(() => {})} /><Btn kind="main" onClick={() => setStep('ready')}>Done</Btn></div>
  return (
    <><div className={s.center}>
      <Face p={me} local={local} size={170} />
      <div className={s.big}>You're in, {me.name}!</div>
      <p className={s.small}>Find yourself on the TV. The show starts when everybody is here.</p>
      <div className={s.stack} style={{ width: '100%' }}>
        {me.secrets.length < 3 && <Btn kind="main" onClick={() => setStep('secrets')}>Answer {3 - me.secrets.length} more secret question{me.secrets.length === 2 ? '' : 's'}</Btn>}
        <div className={s.row}><Btn kind="soft" onClick={() => setStep('selfie')}>{me.photo || local ? 'New selfie' : 'Add a selfie'}</Btn><Btn kind="soft" onClick={() => setStep('hat')}>Change hat</Btn></div>
      </div>
    </div>{children}</>
  )
}

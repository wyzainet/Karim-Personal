'use client'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useClient, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { AnimalPicker, HatPicker, Selfie, useLocalSelfie } from './Selfie'
import { plain } from './parts'
import { Field } from './Sheet'
import { hatOf } from './wool'
import s from './phone.module.css'
import f from './frames.module.css'

interface Q { id: string; ask: string; example: string }
/** Three secret questions, dealt to this phone; "another question" swaps one that doesn't fit. */
export function Secrets({ onDone }: { onDone: () => void }) {
  const c = useClient()
  const { view } = usePhone()
  const [qs, setQs] = useState<Q[] | null>(null)
  const [i, setI] = useState(0)
  const [text, setText] = useState('')
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const done = view!.me.secrets
  useEffect(() => {
    let stop = false
    // on a slow connection the questions may need a second try; nobody should be stuck here
    const get = (n: number): void => { void c.op('secrets', {}).then(r => { if (!stop) setQs(r.questions ?? []) }).catch(() => { if (stop) return; if (n < 4) setTimeout(() => get(n + 1), 1500); else setQs([]) }) }
    get(0)
    return () => { stop = true }
  }, [c])
  const open = useMemo(() => (qs ?? []).filter(q => !done.some(d => d.q === q.id)), [qs, done])
  const q = open[i % Math.max(1, open.length)], over = qs !== null && (done.length >= 3 || !q)
  useEffect(() => { if (over) onDone() }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!qs) return <div className={s.center}><p className={s.small}>Finding you some questions…</p></div>
  if (over || !q) return null
  const enough = text.trim().length >= 3
  const save = async () => {
    if (!enough || busy) return
    setBusy(true); setErr(null)
    try { await c.op('profile', { secrets: [...done, { q: q.id, a: text }] }); setText(''); setI(0) } catch (e) { setErr(plain(e)) }
    setBusy(false)
  }
  return (
    <form className={`${s.stack} ${s.scroll}`} style={{ flex: 1, alignContent: 'start', gap: 14, padding: 4, margin: -4 }} onSubmit={e => { e.preventDefault(); void save() }}>
      <div className={f.step}><span>Secret question</span><i>{done.length + 1}</i><span>of 3</span></div>
      <h1 className={s.big} style={{ textAlign: 'center' }}>{q.ask}</h1>
      <Field key={q.id} name={q.id} max={60} lines={2} placeholder={q.example} onChange={setText} onEnter={() => void save()} />
      {err && <div className={s.err} role="alert">{err}</div>}
      <Btn kind="main" type="submit" disabled={!enough || busy}>{busy ? 'Saving…' : 'Save my answer'}</Btn>
      <p className={s.small} style={{ textAlign: 'center' }}>Tonight the whole family reads it and guesses who wrote it. Short and funny wins.</p>
      <div className={s.row}>
        {open.length > 1 && <Btn kind="soft" type="button" onClick={() => { setI(i + 1); setText('') }}>Another question</Btn>}
        {done.length > 0 && <Btn kind="soft" type="button" onClick={onDone}>That's enough</Btn>}
      </div>
    </form>
  )
}

type Step = 'selfie' | 'animal' | 'secrets' | 'ready' | 'hat'
/** Waiting for the show: selfie, then questions, then "look at the TV". Everything can be changed until the start. */
export function Lobby({ children, onHelper }: { children?: ReactNode; onHelper?: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const me = view!.me
  const local = useLocalSelfie()
  const seen = () => { try { return localStorage.getItem('show-animal') === me.id } catch { return false } }
  const [step, setStep] = useState<Step>(() => (me.photo || local || seen() ? (me.secrets.length ? 'ready' : 'secrets') : 'selfie'))
  const [size] = useState(() => Math.round(Math.min(150, window.innerHeight * (children ? 0.16 : 0.2))))
  const on = (): Step => (me.secrets.length ? 'ready' : 'secrets')
  if (step === 'selfie') return <Selfie onDone={() => setStep(on())} onSkip={() => setStep('animal')} />
  if (step === 'animal') return <AnimalPicker onDone={() => { try { localStorage.setItem('show-animal', me.id) } catch { /* fine */ } setStep(on()) }} />
  if (step === 'secrets') return <Secrets onDone={() => setStep('ready')} />
  const selfie = !!(me.photo || local), face = <div style={{ paddingTop: selfie ? size * 0.6 : 0 }}><Face p={me} local={local} size={size} ring="cream" hat={selfie ? hatOf(me.look) : undefined} /></div>
  if (step === 'hat') return <><div className={s.center}>{face}<HatPicker look={me.look} selfie={selfie} onPick={look => void c.op('profile', { look }).catch(() => {})} /></div><Btn kind="main" onClick={() => setStep('ready')}>Done</Btn></>
  return (
    <>
      <div className={s.center}>
        {face}
        <div className={s.big}>You're in, {me.name}!</div>
        <p className={s.small}>Find yourself on the TV. The show starts when everybody is here.</p>
        <div className={s.stack} style={{ width: '100%', padding: '0 2px 6px' }}>
          {me.secrets.length < 3 && <Btn kind={children ? undefined : 'main'} onClick={() => setStep('secrets')}>{3 - me.secrets.length} more secret question{me.secrets.length === 2 ? '' : 's'}</Btn>}
          <div className={s.row}><Btn kind="soft" onClick={() => setStep('selfie')}>{selfie ? 'New selfie' : 'Take a selfie'}</Btn><Btn kind="soft" onClick={() => setStep(selfie ? 'hat' : 'animal')}>{selfie ? 'Change hat' : 'Change animal'}</Btn></div>
        </div>
      </div>
      {onHelper && <button type="button" className={f.link} onClick={onHelper}>I'm a host too</button>}
      {children}
    </>
  )
}

'use client'
import { useEffect, useRef, useState } from 'react'
import { Btn } from '../kit'
import { useClient } from '../live/useShow'
import { Field } from './parts'
import f from './finale/finale.module.css'
import s from './phone.module.css'

const MAX = 200
/** A small parcel with a wax seal. */
const Parcel = () => (
  <svg viewBox="0 0 74 88" aria-hidden><path d="M8 20h58l4 58q0 6-6 6H10q-6 0-6-6z" fill="#8a5a34" /><path d="M8 20h58l1 14H7z" fill="#a97345" /><path d="M31 20h12v64H31z" fill="#b8322a" /><path d="M37 20C20 2 8 10 18 18s19 2 19 2 9 6 19-2S54 2 37 20z" fill="#d4463b" /><circle cx="37" cy="52" r="14" fill="#ffc24d" /><text x="37" y="57" textAnchor="middle" fontFamily="var(--num)" fontSize="13" fill="#4a2a18">27</text></svg>
)

/** The time capsule: one wish or prediction for each person, sealed until the last day of 2027. Shown during the food break. */
export function Capsule() {
  const c = useClient(), text = useRef('')
  const [mine, setMine] = useState<string | null | undefined>(undefined), [writing, setWriting] = useState(false), [ready, setReady] = useState(false), [busy, setBusy] = useState(false), [err, setErr] = useState<string | null>(null)
  useEffect(() => { let off = false; void c.op('wish', {}).then((r: { text: string | null }) => { if (!off) setMine(r.text) }).catch(() => { if (!off) setMine(null) }); return () => { off = true } }, [c])
  const send = async () => {
    if (text.current.trim().length < 2 || busy) return
    setBusy(true); setErr(null)
    try { const r = (await c.op('wish', { text: text.current })) as { text: string }; navigator.vibrate?.(20); setMine(r.text); setWriting(false) } catch (e) { setErr((e as Error).message || 'No connection. Try again.') }
    setBusy(false)
  }
  if (mine === undefined) return null
  if (mine && !writing) return (
    <section className={`${s.card} ${f.capsule}`}>
      <div className={f.jar}><Parcel /><div><h2>Sealed!</h2><p>Nobody can read it until 31 December 2027.</p></div></div>
      <p className={f.sealed}>{mine}</p>
      <Btn kind="soft" onClick={() => { text.current = mine; setReady(true); setWriting(true) }}>Change it</Btn>
    </section>
  )
  return (
    <section className={`${s.card} ${f.capsule}`}>
      <div className={f.jar}><Parcel /><div><h2>A wish for 2027</h2><p>Or a prediction. We open them next New Year's Eve.</p></div></div>
      <Field name="wish" max={MAX} lines={3} start={mine ?? ''} placeholder="In 2027 I want to…" onChange={t => { text.current = t; setReady(t.trim().length >= 2) }} />
      {err && <p className={s.err}>{err}</p>}
      <Btn kind="main" disabled={!ready || busy} onClick={() => void send()}>{busy ? 'Sealing…' : 'Seal it until next year'}</Btn>
    </section>
  )
}

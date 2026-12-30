'use client'
import { useEffect, useState } from 'react'
import type { Generation } from '@/content/types'
import { api } from '../live/client'
import { Btn, Sign } from '../kit'
import { keepAwake, savePass } from './session'
import s from './phone.module.css'

const GENS: { id: Generation; name: string; hint: string }[] = [
  { id: 'kids', name: 'Kids', hint: 'under 13' },
  { id: 'twenties', name: 'Teens & Twenties', hint: '13 to 29' },
  { id: 'grownups', name: 'Grown-ups', hint: '30 to 59' },
  { id: 'legends', name: 'Legends', hint: '60 and up' },
]

/** On their own these fit half the room, so ask which one. */
const WHICH = new Set(['teta', 'jeddo', 'jiddo', 'sitto', 'nana', 'mama', 'baba', 'papa', 'mom', 'mum', 'dad', 'ammo', 'khalo', 'khalto', 'ammto', 'tante', 'uncle', 'aunt', 'auntie', 'grandma', 'grandpa'])

export function Join({ onIn, notice }: { onIn: (pass: string) => void; notice?: string | null }) {
  const [code, setCode] = useState('')
  const [room, setRoom] = useState<{ code: string; started: boolean; lost: { id: string; name: string }[] } | null>(null)
  const [step, setStep] = useState<'code' | 'you' | 'name'>('code')
  const [name, setName] = useState('')
  const [gen, setGen] = useState<Generation | null>(null)
  const [hostKey, setHostKey] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(notice ?? null)
  const [twin, setTwin] = useState<{ id: string; name: string } | null>(null)

  const find = async (c: string) => {
    setBusy(true); setErr(null)
    try {
      const r = await api<any>('peek', { code: c })
      setRoom(r); setStep(r.lost.length && r.started ? 'you' : 'name')
    } catch (e) { setErr((e as Error).message) }
    setBusy(false)
  }
  useEffect(() => {
    const q = new URLSearchParams(location.search)
    const c = q.get('c')?.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
    setHostKey(q.get('h') ?? undefined)
    if (c?.length === 4) { setCode(c); void find(c) }
  }, [])

  const enter = async (op: 'join' | 'reclaim', body: object) => {
    // asked for inside the tap, because browsers only allow it there
    void keepAwake()
    if (op === 'join' && WHICH.has(name.trim().toLowerCase())) { const w = name.trim(); setErr(`Which ${w}? Add a name, like "${w} Souad".`); return }
    setBusy(true); setErr(null); setTwin(null)
    try {
      const r = await api<{ pass: string }>(op, { code: room!.code, ...body }, 9000)
      savePass(r.pass); history.replaceState(null, '', '/'); onIn(r.pass)
    } catch (e) {
      setErr((e as Error).message); setBusy(false)
      // the name belongs to a phone that has gone quiet: perhaps it's the same person on a new phone
      if (op === 'join') try { const r = await api<any>('peek', { code: room!.code }); setTwin(r.lost.find((p: { name: string }) => p.name.toLowerCase() === name.trim().toLowerCase()) ?? null) } catch { /* the message above is enough */ }
    }
  }

  return (
    <main className={s.app}>
      <div className={s.body}>
        <div style={{ display: 'grid', placeItems: 'center', fontSize: '1.75rem', margin: '6px 0 18px' }}><Sign top="New Year's Eve">The Countdown Show</Sign></div>
        {err && <div className={s.err} role="alert" style={{ marginBottom: 12 }}>{err}</div>}
        {step === 'code' && (
          <form className={s.stack} onSubmit={e => { e.preventDefault(); if (code.length === 4) void find(code) }}>
            <label><span className={s.label}>Type the four letters on the TV</span>
              <input className={s.field} style={{ textAlign: 'center', fontFamily: 'var(--display)', fontSize: '2.2rem', minHeight: 76, letterSpacing: '.2em' }} value={code} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={4} enterKeyHint="go"
                onChange={e => { const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); setCode(v); if (v.length === 4) void find(v) }} /></label>
            <Btn kind="main" type="submit" disabled={busy || code.length < 4}>{busy ? 'Looking…' : 'Continue'}</Btn>
          </form>
        )}
        {step === 'you' && room && (
          <div className={s.stack} style={{ minHeight: 0 }}>
            <div className={s.big}>Were you already playing?</div>
            <div className={`${s.stack} ${s.scroll}`} style={{ maxHeight: '46vh' }}>{room.lost.map(p => <Btn key={p.id} disabled={busy} onClick={() => void enter('reclaim', { id: p.id })}>I'm {p.name}</Btn>)}</div>
            <Btn kind="soft" onClick={() => setStep('name')}>No, I'm new</Btn>
          </div>
        )}
        {step === 'name' && room && (
          <form className={s.stack} style={{ flex: 1, alignContent: 'start' }} onSubmit={e => { e.preventDefault(); if (name.trim() && gen) void enter('join', { name, gen, hostKey }) }}>
            <label><span className={s.label}>{hostKey ? "You're the host. What's your name?" : "What does the family call you?"}</span>
              <input className={s.field} value={name} maxLength={14} autoComplete="off" autoCapitalize="words" enterKeyHint="done" placeholder="Teta Salma" onChange={e => setName(e.target.value)} /></label>
            <fieldset style={{ border: 0, padding: 0 }}>
              <legend className={s.label}>Your generation</legend>
              <div className={s.gens}>{GENS.map(g => <button key={g.id} type="button" className={s.gen} aria-pressed={gen === g.id} onClick={() => { setGen(g.id); (document.activeElement as HTMLElement | null)?.blur?.() }}>{g.name}<small>{g.hint}</small></button>)}</div>
            </fieldset>
            <p className={s.small}>Sharing one phone? Use both names, like "Nour + Adam".</p>
            {twin && <Btn disabled={busy} onClick={() => void enter('reclaim', { id: twin.id })}>That's me, I'm {twin.name}</Btn>}
            <Btn kind="main" type="submit" disabled={busy || !name.trim() || !gen}>{busy ? 'Coming in…' : 'Join the party'}</Btn>
          </form>
        )}
      </div>
    </main>
  )
}

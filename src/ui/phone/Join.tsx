'use client'
import { useEffect, useRef, useState } from 'react'
import type { Generation } from '@/content/types'
import type { PublicPlayer } from '@/engine/types'
import { api, ApiError } from '../live/client'
import { Btn, Sign } from '../kit'
import { PhoneFace } from './PhoneFace'
import { useFit } from './fit'
import { Shell } from './PhoneApp'
import { keepAwake, savePass } from './session'
import s from './phone.module.css'
import f from './frames.module.css'

const GENS: { id: Generation; name: string; hint: string }[] = [
  { id: 'kids', name: 'Kids', hint: 'under 13' },
  { id: 'twenties', name: 'Teens and Twenties', hint: '13 to 29' },
  { id: 'grownups', name: 'Grown-ups', hint: '30 to 59' },
  { id: 'legends', name: 'Legends', hint: '60 and up' },
]

/** On their own these fit half the room, so ask which one. */
const WHICH = new Set(['teta', 'jeddo', 'jiddo', 'sitto', 'nana', 'mama', 'baba', 'papa', 'mom', 'mum', 'dad', 'ammo', 'khalo', 'khalto', 'ammto', 'tante', 'uncle', 'aunt', 'auntie', 'grandma', 'grandpa'])
/** What was typed, and a random ticket that always gives this form the same seat, so asking twice never makes two people. Survives a reload. */
interface Draft { name: string; gen: Generation | null; ticket: string }
const DRAFT = 'show-join'
const newTicket = () => { try { return crypto.randomUUID() } catch { return Array.from({ length: 4 }, () => Math.random().toString(36).slice(2, 10)).join('') } }
const readDraft = (): Draft => { try { const d = JSON.parse(sessionStorage.getItem(DRAFT) ?? ''); if (typeof d.ticket === 'string') return d } catch { /* nothing kept */ } return { name: '', gen: null, ticket: newTicket() } }

/** No answer at all, or the server stumbled: worth asking again. Anything the server really said is not. */
const noAnswer = (e: unknown) => !(e instanceof ApiError) || e.status >= 500
/** Keeps asking for about half a minute. `onWait` is told when the first try got no answer. */
async function insist<T>(f: () => Promise<T>, onWait: () => void): Promise<T> {
  const t0 = performance.now()
  for (let i = 0; ; i++) {
    try { return await f() } catch (e) {
      if (!noAnswer(e)) throw e
      if (performance.now() - t0 > 30_000) throw new Error('No connection. Try switching between wifi and mobile data.')
      onWait()
      await new Promise(r => setTimeout(r, [500, 1000][i] ?? 2000))
    }
  }
}
type Lost = Pick<PublicPlayer, 'id' | 'name' | 'look' | 'photo'>

export function Join({ onIn, notice, host: known }: { onIn: (pass: string) => void; notice?: string | null; /** from the host's private link: the show on the TV, and the key that makes this phone the host's */ host?: { code: string; hostKey: string } }) {
  const [code, setCode] = useState('')
  const [room, setRoom] = useState<{ code: string; started: boolean; lost: Lost[] } | null>(null)
  const [step, setStep] = useState<'code' | 'you' | 'name'>('code')
  const [draft, setDraft] = useState<Draft>({ name: '', gen: null, ticket: '' })
  const { name, gen } = draft
  const keep = (d: Partial<Draft>) => setDraft(o => { const n = { ...o, ...d }; try { sessionStorage.setItem(DRAFT, JSON.stringify(n)) } catch { /* private mode */ } return n })
  const [hostKey, setHostKey] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const [weak, setWeak] = useState(false)
  const [failed, setFailed] = useState(false)
  const [err, setErr] = useState<string | null>(notice ?? null)
  const [twin, setTwin] = useState<Lost | null>(null)
  // the page without a code: a laptop here most likely wants the TV page, and a phone is early
  const [here, setHere] = useState<{ laptop: boolean; host: string } | null>(null)

  const find = async (c: string) => {
    setBusy(true); setErr(null)
    try {
      const r = await insist(() => api<any>('peek', { code: c }), () => setWeak(true))
      setRoom(r); setStep(r.lost.length && r.started ? 'you' : 'name')
    } catch (e) { setErr((e as Error).message) }
    setBusy(false); setWeak(false)
  }
  useEffect(() => {
    keep(readDraft())
    setHere({ laptop: matchMedia('(min-width: 900px) and (pointer: fine)').matches, host: location.host })
    const q = new URLSearchParams(location.search)
    const c = known?.code ?? q.get('c')?.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4)
    setHostKey(known?.hostKey ?? q.get('h') ?? undefined)
    if (c?.length === 4) { setCode(c); void find(c) }
  }, [])

  const body = useRef<HTMLDivElement>(null)
  useFit(body, step)
  const enter = async (op: 'join' | 'reclaim', body: object) => {
    // asked for inside the tap, because browsers only allow it there
    void keepAwake()
    if (op === 'join' && WHICH.has(name.trim().toLowerCase())) { const w = name.trim(); setErr(`Which ${w}? Add a name, like "${w} Souad".`); return }
    setBusy(true); setErr(null); setTwin(null); setFailed(false)
    try {
      const r = await insist(() => api<{ pass: string }>(op, { code: room!.code, ...body }, 7000), () => setWeak(true))
      savePass(r.pass); try { sessionStorage.removeItem(DRAFT) } catch { /* fine */ }
      history.replaceState(null, '', '/'); onIn(r.pass)
    } catch (e) {
      setErr((e as Error).message); setBusy(false); setWeak(false)
      if (!(e instanceof ApiError)) { setFailed(true); return }
      // the name belongs to a phone that has gone quiet: perhaps it's the same person on a new phone
      if (op === 'join') try { const r = await api<any>('peek', { code: room!.code }); setTwin(r.lost.find((p: { name: string }) => p.name.toLowerCase() === name.trim().toLowerCase()) ?? null) } catch { /* the message above is enough */ }
    }
  }
  const lost = room?.lost.slice().sort((a, b) => a.name.localeCompare(b.name)) ?? []

  return (
    <Shell>
      <div className={s.body} ref={body}>
        <div className={f.logo} data-big={step === 'code' || undefined}><Sign line={step !== 'code'} top={step === 'code' ? "New Year's Eve" : undefined}>The Countdown Show</Sign></div>
        {err && <div className={s.err} role="alert" style={{ marginBottom: 12 }}>{err}</div>}
        {step === 'code' && (
          <form className={s.stack} style={{ gap: 16, width: '100%', maxWidth: 460, marginInline: 'auto' }} onSubmit={e => { e.preventDefault(); if (code.length === 4) void find(code) }}>
            <label><span className={s.label} style={{ textAlign: 'center' }}>{here?.laptop ? 'Playing on this screen? Type the four letters on the TV' : 'Type the four letters on the TV'}</span>
              <input className={`${s.field} ${f.code}`} value={code} autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={4} enterKeyHint="go"
                onChange={e => { const v = e.target.value.toUpperCase().replace(/[^A-Z]/g, ''); setCode(v); if (v.length === 4) void find(v) }} /></label>
            <Btn kind="main" type="submit" disabled={busy || code.length < 4}>{busy ? weak ? 'Weak connection, still trying…' : 'Looking…' : 'Continue'}</Btn>
            {here && (here.laptop
              ? <div style={{ order: -1, textAlign: 'center', marginBottom: 18 }}><p style={{ marginBottom: 10 }}>Is this the laptop for the TV? Start here.</p><Btn kind="main" onClick={() => location.assign('/tv')}>Open the TV page</Btn></div>
              : <p style={{ textAlign: 'center', marginTop: 6 }}>No letters on the TV yet? First open <b style={{ overflowWrap: 'anywhere' }}>{here.host}/tv</b> on the laptop. Then scan the code you see there.</p>)}
          </form>
        )}
        {step === 'you' && room && (
          <>
            {weak && <div className={s.note} role="status">Weak connection, still trying…</div>}
            <div className={s.big} style={{ textAlign: 'center' }}>Already playing?</div>
            <p style={{ textAlign: 'center', margin: '4px 0 12px' }}>Tap your picture.</p>
            <div className={`${f.lost} ${s.scroll} ${s.more}`} data-list>{lost.map(p => <button key={p.id} type="button" disabled={busy} onClick={() => void enter('reclaim', { id: p.id, hostKey })}><PhoneFace p={p} size={66} /><span>{p.name}</span></button>)}</div>
            <div style={{ paddingTop: 12 }}><Btn kind="main" disabled={busy} onClick={() => setStep('name')}>No, I'm new</Btn></div>
          </>
        )}
        {step === 'name' && room && (
          <form className={`${s.stack} ${s.scroll}`} style={{ flex: 1, alignContent: 'start', gap: 14, padding: '4px 4px 8px', margin: '-4px -4px 0' }} onSubmit={e => { e.preventDefault(); if (name.trim() && gen) void enter('join', { name, gen, hostKey, ticket: draft.ticket }) }}>
            <label><span className={s.label}>{hostKey ? "You're the host. What's your name?" : 'What does the family call you?'}</span>
              <input className={s.field} value={name} maxLength={14} autoComplete="off" autoCapitalize="words" enterKeyHint="done" placeholder="Your first name" disabled={busy} onChange={e => keep({ name: e.target.value })} onKeyDown={e => { if (e.key === 'Enter' && !gen) { e.preventDefault(); e.currentTarget.blur() } }} /></label>
            <fieldset style={{ border: 0, padding: 0, minWidth: 0 }}>
              <legend className={s.label}>Your generation</legend>
              <div className={s.gens}>{GENS.map(g => <button key={g.id} type="button" className={s.gen} disabled={busy} aria-pressed={gen === g.id} onClick={() => { keep({ gen: g.id }); (document.activeElement as HTMLElement | null)?.blur?.() }}>{g.name}<small>{g.hint}</small></button>)}</div>
            </fieldset>
            <p className={s.small}>Sharing one phone? Use both names, like "Nour + Adam".</p>
            {twin && <Btn disabled={busy} onClick={() => void enter('reclaim', { id: twin.id, hostKey })}><PhoneFace p={twin} size={44} />That's me, I'm {twin.name}</Btn>}
            <Btn kind="main" type="submit" disabled={busy || !name.trim() || !gen}>{busy ? weak ? 'Weak connection, still trying…' : 'Coming in…' : failed ? 'Try again' : 'Join the party'}</Btn>
          </form>
        )}
      </div>
    </Shell>
  )
}

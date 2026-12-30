'use client'
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { gameOf } from '@/engine/info'
import { GAME_INFO } from '@/engine/info'
import type { GameId } from '@/engine/types'
import { TVS } from '../games/tvs'
import { api } from '../live/client'
import { ShowProvider, useClient, useTv } from '../live/useShow'
import { Btn, Sign } from '../kit'
import { Rooftop } from '../scene/Rooftop'
import { sound } from '../sound/sound'
import { After, Board, Break, LobbyTv, Seats, Teams, Title, Tutorial, Welcome, Winners } from './Frames'
import { Finale } from './Finale'
import { Midnight } from './Midnight'
import { Reactions } from './parts'
import s from './tv.module.css'

const KEY = 'show-tv'
/** Next midnight in Beirut, whatever the laptop's own time zone says. */
export function beirutMidnight(now: number): number {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Beirut', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
  const [h, m, sec] = f.format(now).split(':').map(Number) as [number, number, number]
  return Math.floor(now / 1000) * 1000 + (86400 - (h * 3600 + m * 60 + sec)) * 1000
}

export function TvApp() {
  const [pass, setPass] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    const link = new URLSearchParams(location.hash.slice(1)).get('tv')
    if (link) { localStorage.setItem(KEY, link); history.replaceState(null, '', '/tv') }
    setPass(link ?? localStorage.getItem(KEY))
  }, [])
  if (pass === undefined) return <div className={s.root} />
  if (!pass) return <Gate onOpen={p => { localStorage.setItem(KEY, p); setPass(p) }} />
  return <ShowProvider key={pass} pass={pass} kind="tv"><Stage onEnd={() => { localStorage.removeItem(KEY); setPass(null) }} /></ShowProvider>
}

async function wakeUp() {
  void sound.unlock()
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }) } catch { /* not allowed: fine */ }
}
let lock: WakeLockSentinel | null = null
const stayAwake = async () => { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch { /* the setup notes cover this */ } }

function Gate({ onOpen }: { onOpen: (pass: string) => void }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [left, setLeft] = useState('')
  useEffect(() => { const f = () => { const m = Math.round((beirutMidnight(Date.now()) - Date.now()) / 60_000); setLeft(`${Math.floor(m / 60)} h ${m % 60} min`) }; f(); const t = setInterval(f, 20_000); return () => clearInterval(t) }, [])
  const open = async (rehearsal: boolean) => {
    setBusy(true); setErr(null)
    void wakeUp()
    try { const r = await api('create', { rehearsal, midnightAt: beirutMidnight(Date.now()) }, 10_000); onOpen(r.pass) } catch (e) { setErr((e as Error).message); setBusy(false) }
  }
  return (
    <div className={s.gate}><div>
      <div style={{ fontSize: 58 }}><Sign top="New Year's Eve">The Countdown Show</Sign></div>
      <p>This is the page for the TV. Open it on the laptop, then press the button.</p>
      <section><Btn kind="main" disabled={busy} onClick={() => void open(false)}>{busy ? 'Opening…' : "Start tonight's show"}</Btn><Btn kind="soft" disabled={busy} onClick={() => void open(true)}>Rehearse with pretend guests</Btn></section>
      {err && <p role="alert" style={{ background: 'var(--coral)', color: 'var(--ink)', borderRadius: 14, padding: '10px 16px', fontWeight: 700 }}>{err}</p>}
      <p style={{ opacity: 0.85 }}>Midnight in Beirut is in <b>{left}</b>. Before the party: use an HDMI cable, plug the laptop into power, turn off its sleep setting, and turn the TV's sound up.</p>
    </div></div>
  )
}

function Stage({ onEnd }: { onEnd: () => void }) {
  const { view, link, error } = useTv()
  const c = useClient()
  const ref = useRef<HTMLDivElement>(null)
  const [loud, setLoud] = useState(true)
  const [mouse, setMouse] = useState(false)
  useLayoutEffect(() => {
    const fit = () => { if (ref.current) ref.current.style.transform = `scale(${Math.min(innerWidth / 1920, innerHeight / 1080)})` }
    fit(); addEventListener('resize', fit)
    return () => removeEventListener('resize', fit)
  }, [])
  useEffect(() => {
    const f = () => setLoud(sound.running)
    const t = setTimeout(f, 600), off = sound.onChange(f)
    void stayAwake()
    const vis = () => { void stayAwake(); if (document.visibilityState === 'visible') void c.check() }
    document.addEventListener('visibilitychange', vis)
    return () => { clearTimeout(t); off(); document.removeEventListener('visibilitychange', vis) }
  }, [c])
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>, held: ReturnType<typeof setTimeout> | null = null
    const move = () => { setMouse(true); clearTimeout(t); t = setTimeout(() => setMouse(false), 2500) }
    const down = (e: KeyboardEvent) => {
      if (e.repeat || (e.target as HTMLElement).tagName === 'INPUT') return
      if (!sound.running) void sound.unlock()
      const v = c.get().view
      if (e.code === 'Space') { e.preventDefault(); void c.host({ c: v?.phase.pausedAt != null ? 'resume' : 'next' }).catch(() => {}) }
      if (e.code === 'KeyP') void c.host({ c: v?.phase.pausedAt != null ? 'resume' : 'pause' }).catch(() => {})
      if (e.code === 'KeyM') held = setTimeout(() => void c.host({ c: 'midnight', on: !c.get().view?.midnight }).catch(() => {}), 1000)
    }
    const up = () => { if (held) clearTimeout(held) }
    const click = () => { if (!sound.running) void wakeUp() }
    addEventListener('mousemove', move); addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('pointerdown', click)
    return () => { removeEventListener('mousemove', move); removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('pointerdown', click); clearTimeout(t) }
  }, [c])
  // the host's voice: each screen lists its recorded lines
  const p = view?.phase
  useEffect(() => {
    if (!p || p.pausedAt !== null) return
    sound.newScene()
    if (!p.say.length) return
    let stop = false
    const late = c.now() - p.startsAt
    const t = setTimeout(async () => { for (const id of p.say) { if (stop) return; try { const r = await sound.say(`/voice/${id}.mp3`, late > 400 ? { offsetMs: late } : undefined); await new Promise(x => setTimeout(x, r.durationMs + 250)) } catch { /* no recording: the text is on the screen */ } } }, Math.max(0, -late))
    return () => { stop = true; clearTimeout(t); sound.stopVoice() }
  }, [p?.id, p?.startsAt, p?.pausedAt === null, c]) // eslint-disable-line react-hooks/exhaustive-deps
  // pretend guests in a rehearsal
  useEffect(() => { if (!view?.rehearsal) return; const t = setInterval(() => void c.op('bots', {}).catch(() => {}), 700); return () => clearInterval(t) }, [view?.rehearsal, c])

  const g = p ? gameOf(p.kind) ?? (view!.data as any).game as GameId | undefined : undefined
  return (
    <div className={s.root} data-mouse={mouse} style={{ ['--accent' as string]: g ? GAME_INFO[g].color : 'var(--bulb)' }}>
      <Rooftop level={(view?.level ?? 6) as 0} dim={!!p && (p.accepting || !!gameOf(p.kind)) && !view!.midnight} />
      <div ref={ref} className={s.stage}>
        {view && <Scenes />}
        <Reactions />
        {view?.rehearsal && <div className={s.corner}>Rehearsal</div>}
        {!view && link !== 'ended' && <div className={s.overlay}><div className={s.display} style={{ fontSize: 90 }}>Opening the show…</div></div>}
        {link === 'lost' && <div className={s.overlay}><div className={s.display} style={{ fontSize: 100 }}>The laptop lost its internet</div><p style={{ fontSize: 44 }}>The show is safe and waits. Reconnect the laptop, or share a phone's connection with it.</p></div>}
        {link === 'ended' && <div className={s.overlay}><div className={s.display} style={{ fontSize: 100 }}>{error ?? 'This show has ended'}</div><button type="button" className={s.pill} style={{ position: 'static', transform: 'none' }} onClick={onEnd}>Open a new show</button></div>}
        {!loud && <button type="button" className={`${s.pill} ${s.bob}`} style={{ left: 760, transform: 'none' }} onClick={() => void wakeUp()}>Click anywhere for sound</button>}
      </div>
    </div>
  )
}

function Scenes() {
  const { view } = useTv()
  const p = view!.phase
  const [prev, setPrev] = useState(p.kind.split('.')[0])
  const group = p.kind.split('.')[0]!
  const [wipe, setWipe] = useState(0)
  // a sweep of colour covers the change between big sections
  useLayoutEffect(() => { if (group !== prev) { setPrev(group); setWipe(x => x + 1) } }, [group, prev])
  return (
    <>
      {view!.midnight ? <Midnight /> : <div key={p.id} style={{ display: 'contents' }}><Scene /></div>}
      {wipe > 0 && !view!.midnight && <div key={wipe} className={s.wipe} style={{ ['--d' as string]: '-330ms' }} />}
      {p.pausedAt !== null && !view!.midnight && <div className={s.overlay}><div className={s.display} style={{ fontSize: 190 }}>Paused</div><p style={{ fontSize: 48 }}>Points and answers are safe.</p></div>}
      {p.resumeAt !== null && !view!.midnight && <CountIn key={p.resumeAt} at={p.resumeAt} />}
    </>
  )
}
function CountIn({ at }: { at: number }) {
  const c = useClient()
  const [, tick] = useState(0)
  const left = Math.ceil((at - c.now()) / 1000)
  useEffect(() => { if (left > 0) { sound.fx('tick', { pitch: 3 - left }); const t = setTimeout(() => tick(x => x + 1), (at - c.now()) % 1000 + 5); return () => clearTimeout(t) } }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  return left > 0 ? <div className={s.overlay}><div key={left} className={`${s.display} ${s.pop}`} style={{ fontSize: 420 }}>{left}</div></div> : null
}

const FRAMES: Record<string, () => ReactNode> = { lobby: LobbyTv, welcome: Welcome, teams: Teams, seats: Seats, title: Title, tutorial: Tutorial, winners: Winners, board: Board, break: Break, after: After }
function Scene() {
  const { view } = useTv()
  const kind = view!.phase.kind
  const g = gameOf(kind)
  if (g) { const T = TVS[g]; return T ? <T /> : null }
  if (kind.startsWith('finale.')) return <Finale />
  const F = FRAMES[kind]
  return F ? <F /> : null
}

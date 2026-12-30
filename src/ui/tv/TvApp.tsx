'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { GAME_INFO, gameOf } from '@/engine/info'
import { GAME_ORDER } from '@/engine/types'
import { TVS } from '../games/tvs'
import { ShowProvider, useClient, useTv } from '../live/useShow'
import { BackdropHost, Board as Wood, prepare, prepareScarf, Puff, ready, Rope, Scarf, Sprite } from '../snow'
import w from '../snow/snow.module.css'
import { sound } from '../sound'
import { After, Board, Break, LobbyTv, Ready, Seats, Teams, Title, Tutorial, Welcome, Winners } from './Frames'
import { seatBox, SHOW } from './Arrive'
import { STOP_PATCH, titleWool } from './Between'
import { Finale } from './Finale'
import { Gate } from './Gate'
import { Midnight } from './Midnight'
import { Reactions } from './parts'
import { useStageFit, wakeUp } from './stage'
import s from './tv.module.css'

const KEY = 'show-tv', AT = 'show-tv-at', OLD = 8 * 3600_000
/** The show stays on this laptop's list for 8 hours after it was last on the screen: a restart in the middle of the party lands back in it. */
const stamp = () => { try { localStorage.setItem(AT, String(Date.now())) } catch { /* private window */ } }
const forget = () => { localStorage.removeItem(KEY); localStorage.removeItem(AT) }
function lastShow() {
  const pass = localStorage.getItem(KEY), at = Number(localStorage.getItem(AT))
  // without a time nobody knows how old it is, so it is kept
  if (!pass || !at || Date.now() - at < OLD) return pass
  forget()
  return null
}
export function TvApp() {
  const [pass, setPass] = useState<string | null | undefined>(undefined)
  useEffect(() => {
    const link = new URLSearchParams(location.hash.slice(1)).get('tv')
    if (link) { localStorage.setItem(KEY, link); stamp(); history.replaceState(null, '', '/tv') }
    setPass(link ?? lastShow())
  }, [])
  if (pass === undefined) return <div className={s.root} />
  if (!pass) return <Gate onOpen={p => { localStorage.setItem(KEY, p); stamp(); setPass(p) }} />
  return <ShowProvider key={pass} pass={pass} kind="tv"><Stage onEnd={() => { forget(); sound.music(null); sound.loop(null); sound.newScene(); setPass(null) }} /></ShowProvider>
}

let lock: WakeLockSentinel | null = null
const stayAwake = async () => { try { if (!lock && document.visibilityState === 'visible') { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null }) } } catch { /* the setup notes cover this */ } }

function Stage({ onEnd }: { onEnd: () => void }) {
  const { view, link, error } = useTv()
  const c = useClient()
  const ref = useStageFit()
  const [loud, setLoud] = useState(true)
  const [mouse, setMouse] = useState(false)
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
  const on = !!view && link !== 'ended'
  useEffect(() => { if (!on) return; stamp(); const t = setInterval(stamp, 60_000); return () => clearInterval(t) }, [on])
  // the host's voice: each screen lists its recorded lines
  const p = view?.phase, heard = useRef('')
  useEffect(() => {
    if (!p || p.pausedAt !== null) return
    // the same screen carrying on after a pause keeps its ticking clock
    if (heard.current !== p.id) { heard.current = p.id; sound.newScene() }
    if (!p.say.length) return () => sound.stopVoice()
    let stop = false
    const late = c.now() - p.startsAt
    const t = setTimeout(async () => { for (const id of p.say) { if (stop) return; try { const r = await sound.say(`/voice/${id}.mp3`, late > 400 ? { offsetMs: late } : undefined); await new Promise(x => setTimeout(x, r.durationMs + 250)) } catch { /* no recording: the text is on the screen */ } } }, Math.max(0, -late))
    return () => { stop = true; clearTimeout(t); sound.stopVoice() }
  }, [p?.id, p?.startsAt, p?.pausedAt === null, c]) // eslint-disable-line react-hooks/exhaustive-deps
  // pretend guests in a rehearsal
  useEffect(() => { if (!view?.rehearsal) return; const t = setInterval(() => void c.op('bots', {}).catch(() => {}), 700); return () => clearInterval(t) }, [view?.rehearsal, c])

  // knit the big scarves and the team scarves while nothing is happening, one at a time
  const teams = view?.teams
  useEffect(() => {
    let k = 0, off = false
    const seat = seatBox(teams?.length || 1).W
    const jobs = [
      ...(teams ?? []).flatMap(team => [1320, seat].map(w => () => prepare({ team, w }))),
      ...[0, 1, 2].map(i => () => prepareScarf(i)), () => prepare({ knit: SHOW }),
      ...GAME_ORDER.flatMap(g => { const k = titleWool(GAME_INFO[g].title, GAME_INFO[g].number); return [() => prepare({ knit: k.number }), () => prepare({ knit: k.name }), () => prepare({ patch: g, w: STOP_PATCH })] }),
    ]
    const next = () => { if (off || k >= jobs.length) return; jobs[k++]!(); setTimeout(next, 400) }
    const t = setTimeout(() => void ready().then(next), 2500)
    return () => { off = true; clearTimeout(t) }
  }, [teams?.length]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className={s.root} data-mouse={mouse}>
      <div ref={ref} className={s.stage}>
        <BackdropHost dim={view ? 0 : 0.5}>
          {view && <Scenes />}
          <Reactions />
          {view?.rehearsal && <div className={s.corner}>Rehearsal</div>}
          {/* a real show hides it from two hours before midnight, when nobody should press it by mistake, until the show is over. "after" also waits behind the countdown, so not then */}
          {on && (view.rehearsal || (!view.midnight && (['lobby', 'after'].includes(view.phase.kind) || Math.abs(view.midnightAt - c.now()) > 2 * 3600_000))) && <Leave show={mouse} right={view.rehearsal ? 178 : 18} label={view.rehearsal ? 'End the rehearsal' : 'Open a new show'} onEnd={onEnd} />}
          {!view && link !== 'ended' && <Sign title="Opening the show…" />}
          {link === 'lost' && !view?.midnight && <Sign title="The laptop lost its internet" line="The show is safe and waits. Reconnect the laptop, or share a phone's connection with it." />}
          {link === 'ended' && <Sign title={error ?? 'This show has ended'}><button type="button" className={s.pill} style={{ position: 'static' }} onClick={onEnd}>Open a new show</button></Sign>}
          {!loud && <button type="button" className={`${s.pill} ${w.bob}`} onClick={() => void wakeUp()}>Click anywhere for sound</button>}
        </BackdropHost>
      </div>
    </div>
  )
}
/** The way back to the start page, for the mouse only. It never takes the focus, or the next press of Space would push it instead of moving the show on. */
function Leave({ show, right, label, onEnd }: { show: boolean; right: number; label: string; onEnd: () => void }) {
  const [sure, setSure] = useState(false)
  useEffect(() => { if (!sure) return; const t = setTimeout(() => setSure(false), 3500); return () => clearTimeout(t) }, [sure])
  if (!show && !sure) return null
  return (
    <button type="button" tabIndex={-1} className={s.leave} data-sure={sure} style={{ right }} onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.preventDefault()} onKeyDown={e => e.stopPropagation()}
      onClick={e => { /* a double click is one click */ if (e.detail > 1) return; if (sure) onEnd(); else setSure(true) }}>{sure ? 'Really end it?' : label}</button>
  )
}
/** A sign that comes down over everything: paused, no internet, the show has ended. */
function Sign({ title, line, children }: { title: string; line?: string; children?: ReactNode }) {
  return (
    <div className={s.overlay}>
      <div className={w.swing} style={{ position: 'relative', width: 1300, paddingTop: 200, marginTop: -200 }}>
        <Rope x={200} y1={-300} y2={240} /><Rope x={1100} y1={-300} y2={240} />
        <Wood kind="plank" w={1300} h={300} font="display" size={150} lines={1} pad={100} style={{ position: 'relative' }}>{title}</Wood>
        {line && <Wood kind="plank" w={1100} h={line.length > 50 ? 220 : 150} size={54} style={{ margin: '-10px auto 0', position: 'relative' }}>{line}</Wood>}
      </div>
      {children}
    </div>
  )
}

/** Changes the big scarf doesn't cover: these follow straight on from the screen before. */
const quiet = (from: string, to: string) => from === to || to === 'ready' || (from === 'teams' && to === 'seats') || from === 'after' || to === 'after'
const groupOf = (kind: string) => kind.split('.')[0]!
function Scenes() {
  const { view } = useTv()
  const c = useClient()
  const p = view!.phase
  const [scarf, setScarf] = useState<{ k: number; cover: number } | null>(null), count = useRef(0)
  // the scarf is pulled in while the next screen is still on its way, covers the change itself, then leaves
  useEffect(() => c.onNext?.((next, inMs) => {
    const now = c.get().view
    void sound.preload(next.phase.say.map(id => `/voice/${id}.mp3`))
    if (!now || now.midnight || (next as typeof now).midnight || inMs < 180 || quiet(groupOf(now.phase.kind), groupOf(next.phase.kind))) return
    setScarf({ k: count.current++, cover: Math.min(inMs, 700) }); sound.fx('scarf')
  }), [c])
  return (
    <>
      {view!.midnight ? <Midnight /> : <div key={p.id} data-phase={p.id} style={{ display: 'contents' }}><Scene /></div>}
      {scarf && !view!.midnight && <Scarf key={scarf.k} k={scarf.k} cover={scarf.cover} onDone={() => setScarf(null)} />}
      {p.pausedAt !== null && !view!.midnight && <Sign title="Paused" line="Points and answers are safe. The space bar on this laptop carries on." />}
      {p.resumeAt !== null && !view!.midnight && <CountIn key={p.resumeAt} at={p.resumeAt} />}
    </>
  )
}
function CountIn({ at }: { at: number }) {
  const c = useClient()
  const [, tick] = useState(0)
  const left = Math.ceil((at - c.now()) / 1000)
  useEffect(() => { if (left > 0) { sound.fx('tick', { pitch: 3 - left }); const t = setTimeout(() => tick(x => x + 1), (at - c.now()) % 1000 + 5); return () => clearTimeout(t) } }, [left]) // eslint-disable-line react-hooks/exhaustive-deps
  return left > 0 ? <div className={s.overlay}><div key={left} className={w.slam} style={{ position: 'relative', width: 600, height: 600 }}><Sprite n="ball" w={600} /><b className={s.ballNumber}>{left}</b></div><Puff key={`p${left}`} x={960} y={830} w={600} power={1} /></div> : null
}

const FRAMES: Record<string, () => ReactNode> = { lobby: LobbyTv, welcome: Welcome, teams: Teams, seats: Seats, title: Title, tutorial: Tutorial, ready: Ready, winners: Winners, board: Board, break: Break, after: After }
function Scene() {
  const { view } = useTv()
  const kind = view!.phase.kind
  const g = gameOf(kind)
  if (g) { const T = TVS[g]; return T ? <T /> : null }
  if (kind.startsWith('finale.')) return <Finale />
  const F = FRAMES[kind]
  return F ? <F /> : null
}

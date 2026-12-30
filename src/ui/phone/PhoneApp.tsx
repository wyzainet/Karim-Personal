'use client'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { gameOf } from '@/engine/info'
import type { GameId } from '@/engine/types'
import { PHONES } from '../games/phones'
import { TUTORIALS } from '../games/tutorials'
import { ShowProvider, useBeat, useClient, usePeople, usePhone } from '../live/useShow'
import { Btn, Face, Sign } from '../kit'
import { Join } from './Join'
import { HostSheet, PinSheet, nextLabel } from './Host'
import { Lobby } from './Lobby'
import { useLocalSelfie, useSelfieUpload } from './Selfie'
import { LookUp, Reacts, useNote } from './parts'
import { clearPass, keepAwake, letSleep, loadPass } from './session'
import s from './phone.module.css'

export function PhoneApp() {
  const [pass, setPass] = useState<string | null | undefined>(undefined)
  const [notice, setNotice] = useState<string | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(location.search), p = loadPass()
    // scanning a new show's code always wins over an old pass
    const fresh = q.get('c')?.toUpperCase()
    setPass(p && (!fresh || p.startsWith(`${fresh}.`)) ? p : null)
  }, [])
  if (pass === undefined) return <main className={s.app} />
  if (!pass) return <Join onIn={setPass} notice={notice} />
  return <ShowProvider key={pass} pass={pass} kind="phone"><Frame onEnded={why => { clearPass(); setNotice(why); setPass(null) }} /></ShowProvider>
}

function Frame({ onEnded }: { onEnded: (why: string) => void }) {
  const { view, link, error } = usePhone()
  const c = useClient()
  const [sheet, setSheet] = useState<'host' | 'pin' | null>(null)
  const [note, say] = useNote()
  const local = useLocalSelfie()
  useSelfieUpload()
  useEffect(() => { if (link === 'ended') onEnded(error ?? 'That show has ended.') }, [link]) // eslint-disable-line react-hooks/exhaustive-deps
  const resting = view?.phase.kind === 'break' || view?.phase.kind === 'after'
  useEffect(() => {
    if (resting) letSleep()
    const f = () => { if (!resting) void keepAwake(); c.touch() }
    window.addEventListener('pointerdown', f, { passive: true })
    return () => window.removeEventListener('pointerdown', f)
  }, [resting, c])
  // one spare history entry, so a slip on the Back button doesn't leave the show. Browsers only count it after a real tap
  useEffect(() => {
    const arm = () => { if (!(history.state as { show?: boolean } | null)?.show) history.pushState({ show: true }, '') }
    const back = () => say("You're still in the show.")
    window.addEventListener('click', arm); window.addEventListener('popstate', back)
    return () => { window.removeEventListener('click', arm); window.removeEventListener('popstate', back) }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // a finger already on its way down when the screen changes must not answer the new question
  const fresh = useRef(0), n = view?.phase.n
  useEffect(() => { fresh.current = performance.now() }, [n])
  if (!view) return <main className={s.app}><div className={s.center}><div className={s.big}>Coming in…</div>{link === 'lost' && <p className={s.small}>Your phone has no internet right now. Try switching between wifi and mobile data.</p>}</div></main>

  const { phase, me, host } = view
  const team = me.team !== null ? view.teams[me.team] : undefined
  const dark = !!view.data.lookUp && phase.pausedAt === null
  const waits = phase.endsAt === null && !['lobby', 'after'].includes(phase.kind)
  const hostBar = (
    <div className={s.row} style={{ paddingTop: 10 }}>
      <Btn kind="main" onClick={async () => { try { await c.host({ c: phase.pausedAt !== null ? 'resume' : 'next' }) } catch (e) { say((e as Error).message) } }}>{phase.pausedAt !== null ? 'Carry on' : nextLabel(phase.kind)}</Btn>
      {phase.kind === 'lobby' && <Btn kind="soft" style={{ flex: '0 0 84px' }} onClick={() => setSheet('host')}>More</Btn>}
    </div>
  )
  return (
    <main className={s.app} data-dark={dark} style={team ? { ['--accent' as string]: team.color } : undefined}>
      {phase.kind !== 'lobby' && (
        <header className={s.head}>
          <Face p={me} size={36} teams={view.teams} local={local} /><b>{me.name}</b>
          {team && !['welcome', 'teams'].includes(phase.kind) && <span className={s.team} style={{ background: team.color }}>{team.name}</span>}
          {view.total !== null && <span className={s.score} style={{ fontVariantNumeric: 'tabular-nums' }}>{view.total}<small>{ordinal(view.place!)}</small></span>}
          {view.sealed && <span className={s.score}>?<small>until the podium</small></span>}
          {host && <button type="button" className={s.hostBtn} style={view.total === null && !view.sealed ? { marginLeft: 'auto' } : undefined} onClick={() => setSheet('host')}>Host</button>}
        </header>
      )}
      <div key={phase.kind.split('.')[0] + phase.n} className={s.body} onClickCapture={e => { if (performance.now() - fresh.current < 350) { e.preventDefault(); e.stopPropagation() } }}><Body lobby={host && hostBar} /></div>
      {host && phase.kind !== 'lobby' && (waits || (phase.pausedAt !== null && !view.midnight)) && hostBar}
      {!host && phase.kind === 'lobby' && <button type="button" onClick={() => setSheet('pin')} style={{ background: 'none', border: 0, minHeight: 44, opacity: 0.65, fontSize: '.9rem' }}>I'm a host too</button>}
      {sheet === 'host' && host && <HostSheet onClose={() => setSheet(null)} />}
      {sheet === 'pin' && <PinSheet onClose={() => setSheet(null)} />}
      {link === 'lost' && <div className={s.note} role="status">No connection. Trying again…</div>}
      {view.away && link !== 'lost' && !view.midnight && phase.pausedAt === null && !resting && <div className={s.note} role="status">Still playing? Tap anywhere.</div>}
      {note}
    </main>
  )
}

const ordinal = (n: number) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? 'th'} place`

function Body({ lobby }: { lobby: ReactNode }) {
  const { view, sent } = usePhone()
  const c = useClient()
  const who = usePeople()
  const { phase, me, data } = view!
  const d = data as any
  if (view!.midnight) return <Midnight />
  if (phase.pausedAt !== null) return <div className={s.center}><div className={s.huge}>Paused</div><p className={s.small}>{phase.pauseWhy === 'tv' ? 'Waiting for the TV to come back.' : 'Your points and answers are safe.'}</p></div>
  const game = gameOf(phase.kind)
  if (game) { const P = PHONES[game]; return P ? <P /> : null }
  switch (phase.kind) {
    case 'lobby': return <Lobby>{lobby}</Lobby>
    case 'teams': return <MyTeam />
    case 'seats': {
      const mates = view!.people.filter(p => p.team === me.team), t = view!.teams[me.team ?? 0]
      return (
        <div className={s.center}>
          {t && <div className={s.big} style={{ color: t.color }}>{t.name}</div>}
          <p>Find your team and sit together.</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: 10 }}>{mates.map(p => <div key={p.id} style={{ width: 72, textAlign: 'center', fontWeight: 650, fontSize: '.95rem' }}><Face p={p} size={60} teams={view!.teams} /><div>{p.id === me.id ? 'You' : p.name}</div></div>)}</div>
        </div>
      )
    }
    case 'title': return <div className={s.center}><div className={s.huge} style={{ fontSize: '6rem', color: d.info?.color }}>{d.info?.number}</div><div className={s.big}>{d.info?.title}</div><p>{d.info?.rule}</p></div>
    case 'tutorial': {
      const t = TUTORIALS[d.game as GameId]
      return (
        <>
          <div className={s.q}>{d.info?.title}: how it works</div>
          <div className={`${s.steps} ${s.scroll}`}>{t?.steps.map((x, i) => <div key={i} className={s.step}><x.Scene play={false} /><span>{x.text}</span></div>)}</div>
          <div className={s.push} style={{ paddingTop: 12 }}>{sent.a ? <p style={{ textAlign: 'center', fontWeight: 700 }}>We start as soon as everyone is ready.</p> : <Btn kind="main" onClick={() => void c.send('a', true)}>Got it, I'm ready</Btn>}</div>
        </>
      )
    }
    case 'winners': return (
      <LookUp>
        {d.result?.topPlayers?.includes(me.id) ? <><Face p={me} size={140} crowned teams={view!.teams} /><div className={s.big}>You won {d.info?.title}!</div></> : <><div className={s.big}>{(d.result?.topPlayers ?? []).slice(0, 3).map((id: string) => who(id)?.name).filter(Boolean).join(' and ')} won {d.info?.title}</div></>}
        <p>{d.gain !== null && d.gain !== undefined ? <>You get <b>{d.gain}</b> points for this game.</> : 'Your points are safe. The final places are revealed on the podium.'}</p>
      </LookUp>
    )
    case 'board': return <MyPlace d={d} />
    case 'break': return <div className={s.center}><div className={s.huge}>Food break</div><p>Your phone can sleep. Come back when the TV calls you.</p>{d.next && <p className={s.small}>Next up: {d.next.title}</p>}</div>
    case 'after': return <div className={s.center}><div style={{ fontSize: '1.6rem' }}><Sign>Happy New Year!</Sign></div><Face p={me} size={150} teams={view!.teams} /><p>Thank you for playing, {me.name}.</p><Reacts /></div>
    default: return <LookUp />
  }
}

/** Your own place, after the TV has finished moving the rows. */
function MyPlace({ d }: { d: any }) {
  const { view } = usePhone()
  const who = usePeople()
  const { me, teams } = view!
  const hit = useBeat(3600)
  const m = d.mine as { place: number; before: number; total: number; gain: number } | undefined
  if (!hit || !m) return <LookUp />
  const up = m.before - m.place, ahead = d.ahead && who(d.ahead.id)
  return (
    <>
      <div className={s.center}>
        <Face p={me} size={120} teams={teams} crowned={m.place === 1} mood={up > 0 ? 'wow' : undefined} />
        <div className={s.huge}>{ordinal(m.place)}</div>
        <p><b>{m.total}</b> points{d.tied > 0 ? `, tied with ${d.tied} ${d.tied === 1 ? 'other' : 'others'}` : ''}</p>
        {up !== 0 && <p style={{ fontWeight: 750, color: up > 0 ? 'var(--mint)' : undefined }}>{up > 0 ? `Up ${up} ${up === 1 ? 'place' : 'places'}` : `Down ${-up} ${up === -1 ? 'place' : 'places'}`}</p>}
        {ahead ? <p>{d.ahead.gap} {d.ahead.gap === 1 ? 'point' : 'points'} behind <b>{ahead.name}</b></p> : m.place === 1 && <p>Everyone is chasing you.</p>}
        {d.next && <p className={s.small}>Next: {d.next.title}</p>}
      </div>
      <Reacts />
    </>
  )
}

/** Your colour arrives at the exact moment your team is called on the TV. */
function MyTeam() {
  const { view } = usePhone()
  const { me, teams } = view!
  const t = teams[me.team ?? 0]
  const hit = useBeat(2000 + 4500 * (me.team ?? 0) + 900)
  useEffect(() => { if (hit) navigator.vibrate?.([30, 60, 30]) }, [hit])
  if (!hit || !t) return <LookUp text="Which team?" />
  return <div className={s.center} style={{ position: 'fixed', inset: 0, background: t.color, color: t.ink, zIndex: 5 }}><Face p={me} size={160} ring="#fff" /><p style={{ fontWeight: 700 }}>You're in</p><div className={s.huge}>{t.name}</div></div>
}

function Midnight() {
  const { view } = usePhone()
  const c = useClient()
  const [, tick] = useState(0)
  const left = Math.ceil((view!.midnightAt - c.now()) / 1000)
  useEffect(() => { const t = setTimeout(() => tick(x => x + 1), ((view!.midnightAt - c.now()) % 1000 + 1000) % 1000 + 5); return () => clearTimeout(t) })
  const on = left <= 0
  useEffect(() => { if (on) navigator.vibrate?.([200, 80, 200, 80, 400]) }, [on])
  return (
    <>
      <div className={s.center}>{on ? <><div className={s.huge}>Happy New Year!</div><p>Put the phone down and hug somebody.</p></> : <><div className={s.huge} style={{ fontSize: left <= 10 ? '9rem' : '4rem', fontVariantNumeric: 'tabular-nums' }}>{left <= 60 ? left : `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}</div><p>{left <= 10 ? 'Shout it!' : 'Stand up. Everyone to the TV.'}</p></>}</div>
      <Reacts />
    </>
  )
}

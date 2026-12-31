'use client'
import './old'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { PhoneView } from '@/engine/show'
import type { Team } from '@/engine/types'
import { gameOf } from '@/engine/info'
import { PHONES } from '../games/phones'
import { ShowProvider, useBeat, useClient, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { HostLink } from './HostLink'
import { Join } from './Join'
import { enough, HostSheet, isBusy, Joined, nextLabel, PinSheet } from './Host'
import { Lobby } from './Lobby'
import { MidnightPhone } from '../midnight/MidnightPhone'
import { Break, MyPlace, MyTeam, Ready, Seats, Title, Tutorial, Winners } from './Frames'
import { useFit } from './fit'
import { CardButton, FinalePhone, Goodbye } from './Finale'
import { useLocalSelfie, useSelfieUpload } from './Selfie'
import { LookUp, plain, useNote, Waiting } from './parts'
import { clearPass, keepAwake, letSleep, loadPass } from './session'
import { hatOf, num, ordinal, paid, pic, preload, shownAt, yarnOf } from './wool'
import s from './phone.module.css'

export function PhoneApp() {
  const [pass, setPass] = useState<string | null | undefined>(undefined)
  const [notice, setNotice] = useState<string | null>(null)
  const [word, setWord] = useState<string | null>(null)
  useEffect(() => {
    const q = new URLSearchParams(location.search), p = loadPass()
    // scanning a new show's code always wins over an old pass
    const fresh = q.get('c')?.toUpperCase()
    if (q.get('host')) setWord(q.get('host'))
    setPass(p && (!fresh || p.startsWith(`${fresh}.`)) ? p : null)
  }, [])
  if (pass === undefined) return <Shell />
  if (word) return <HostLink word={word} pass={pass} onIn={p => { setWord(null); setPass(p) }} onBad={why => { setWord(null); setNotice(why) }} />
  if (!pass) return <Join onIn={setPass} notice={notice} />
  return <ShowProvider key={pass} pass={pass} kind="phone"><Frame onEnded={why => { clearPass(); setNotice(why); setPass(null) }} /></ShowProvider>
}

/** The night sky and the knitted edge, in the team's wool. */
export function Shell({ team, dark, children }: { team?: Team; dark?: boolean; children?: ReactNode }) {
  const yarn = yarnOf(team)
  return (
    <main className={s.app} data-dark={dark || undefined} style={team && { ['--accent' as string]: team.color }}>
      <div className={s.frame} aria-hidden style={{ borderImageSource: `url(${pic(`frame-${yarn}`)})` }} />
      {children}
    </main>
  )
}

function Frame({ onEnded }: { onEnded: (why: string) => void }) {
  const { view, link, error } = usePhone()
  const c = useClient()
  const [note, say] = useNote()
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
  if (!view) return <Shell><div className={s.center}><div className={s.big}>Coming in…</div>{link === 'lost' && <p className={s.small}>Your phone has no internet right now. Try switching between wifi and mobile data.</p>}</div></Shell>
  return (
    <Stage>
      {link === 'lost' ? <div className={s.note} role="status">No connection. Trying again…</div>
        : view.away && !view.midnight && view.phase.pausedAt === null && !resting && <div className={s.note} role="status">Still playing? Tap anywhere.</div>}
      {note}
    </Stage>
  )
}

/** Everything around the current screen: the board at the top, the host's buttons, the way into the host's sheet. */
export function Stage({ children, demo }: { children?: ReactNode; /** picture pages only: shown instead of the real screen */ demo?: ReactNode }) {
  const { view } = usePhone()
  const v = view!, { phase, me, host } = v
  const c = useClient()
  const [sheet, setSheet] = useState<'host' | 'games' | 'pin' | null>(null)
  const [note, say] = useNote()
  const shown = useBeat(shownAt(phase))
  const part = phase.kind.split('.')[0] + phase.n, body = useRef<HTMLDivElement>(null)
  useFit(body, part)
  // a finger already on its way down when the screen changes must not answer the new question
  const fresh = useRef(0)
  useEffect(() => { fresh.current = performance.now() }, [phase.n])
  // welcome and teams come before the secret is out on the TV
  const team = me.team !== null && !['welcome', 'teams'].includes(phase.kind) ? v.teams[me.team] : undefined
  const mine = me.team !== null ? yarnOf(v.teams[me.team]) : null
  useEffect(() => { if (mine) preload(`frame-${mine}`, `wool-${mine}`, `banner-${mine}`, `mitten-${mine}`) }, [mine])
  useEffect(() => { if (phase.kind === 'title') preload(`hat-${hatOf(me.look)}`, 'ball') }, [phase.kind]) // eslint-disable-line react-hooks/exhaustive-deps
  const halted = phase.pausedAt !== null
  // dark until the TV has said it, then the phone lights up with what it means for you
  const dark = !!v.data.lookUp && !halted && !v.midnight && !(shown && (['winners', 'board'].includes(phase.kind) || (v.data.result && (v.data.result.mood !== 'watch' || paid(v) > 0))))
  // act.ready has its own Start button, locked for a moment
  // the leaderboard waits a while for the host to choose the next game
  const chooses = ['lobby', 'seats', 'break', 'board'].includes(phase.kind)
  const waits = (phase.endsAt === null || phase.kind === 'board') && !['lobby', 'after', 'act.ready'].includes(phase.kind)
  const next = async () => { try { await c.host({ c: halted ? 'resume' : 'next' }) } catch (e) { if (!isBusy(e)) say(plain(e)) } }
  const lobby = phase.kind === 'lobby'
  const hostBar = (
    <div style={{ paddingTop: 10, flex: 'none', display: 'grid', gap: 9 }}>
      {lobby && <Joined />}
      {lobby && <Btn kind="main" disabled={!halted && !enough(v)} onClick={next}>{halted ? 'Carry on' : nextLabel(phase.kind)}</Btn>}
      <div className={s.row}>
        {!lobby && <Btn kind="main" onClick={next}>{halted ? 'Carry on' : nextLabel(phase.kind)}</Btn>}
        {chooses && !halted && <Btn kind="soft" onClick={() => setSheet('games')}>Choose a game</Btn>}
        {lobby && <Btn kind="soft" style={{ flex: '0 0 88px', minHeight: 62 }} onClick={() => setSheet('host')}>Host</Btn>}
      </div>
    </div>
  )
  return (
    <Shell team={team} dark={dark}>
      {(phase.kind !== 'lobby' || v.midnight) && <Head v={v} team={team} shown={shown} onHost={() => setSheet('host')} />}
      <div key={part} ref={body} className={s.body} onClickCapture={e => { if (performance.now() - fresh.current < 350) { e.preventDefault(); e.stopPropagation() } }}>{demo ?? <Body lobby={host && hostBar} onHelper={host ? undefined : () => setSheet('pin')} />}</div>
      {host && phase.kind !== 'lobby' && !v.midnight && (waits || halted) && hostBar}
      {(sheet === 'host' || sheet === 'games') && host && <HostSheet tab={sheet === 'games' ? 'games' : 'show'} onClose={() => setSheet(null)} />}
      {sheet === 'pin' && <PinSheet onClose={() => setSheet(null)} />}
      {children}{note}
    </Shell>
  )
}

function Head({ v, team, shown, onHost }: { v: PhoneView; team?: Team; shown: boolean; onHost: () => void }) {
  const local = useLocalSelfie()
  const { phase, me } = v
  // the total already holds what this screen pays; keep that back until the TV has said it
  const total = v.total === null ? null : v.total - (shown || phase.practice ? 0 : paid(v))
  // the new place belongs to the leaderboard
  const place = v.place !== null && phase.kind !== 'winners' && (phase.kind !== 'board' || shown) ? v.place : null
  return (
    <header className={s.head}>
      <Face p={me} size={42} teams={v.teams} ring={team ? undefined : 'cream'} local={local} />
      <div className={s.name}><b>{me.name}</b>{team && <span className={s.team}>{v.host ? `Team ${team.colorName}` : team.name}</span>}</div>
      {phase.practice ? <div className={s.score}><em>Practice</em><small>just for fun</small></div> : total !== null && <div className={s.score} aria-label={`${total} points${place ? `, ${ordinal(place)} place` : ''}`}>{num(total)}<small>{place ? ordinal(place) : 'points'}</small></div>}
      {v.sealed && !v.midnight && !phase.practice && <div className={s.score} aria-label="Your score is secret until the podium">?<small>secret</small></div>}
      {v.host && <button type="button" className={s.hostBtn} onClick={onHost}>Host</button>}
    </header>
  )
}

function Body({ lobby, onHelper }: { lobby: ReactNode; onHelper?: () => void }) {
  const { view } = usePhone()
  const { phase } = view!
  if (view!.midnight) return <><MidnightPhone /><CardButton /></>
  if (phase.pausedAt !== null) return <Waiting text="Paused" sub={phase.pauseWhy === 'tv' ? 'Waiting for the TV to come back.' : 'Your points and answers are safe.'} />
  const game = gameOf(phase.kind)
  if (game) { const P = PHONES[game]; return P ? <P /> : <LookUp /> }
  switch (phase.kind) {
    case 'lobby': return <Lobby onHelper={onHelper}>{lobby}</Lobby>
    case 'welcome': return <LookUp text="It's starting!" sub="Look at the TV." />
    case 'teams': return <MyTeam />
    case 'seats': return <Seats />
    case 'title': return <Title />
    case 'tutorial': return <Tutorial />
    case 'ready': return <Ready />
    case 'winners': return <Winners />
    case 'board': return <MyPlace />
    case 'break': return <Break />
    case 'after': return <Goodbye />
    default: return phase.kind.startsWith('finale.') ? <FinalePhone /> : <LookUp />
  }
}

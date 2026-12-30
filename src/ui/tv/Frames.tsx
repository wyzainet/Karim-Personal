'use client'
import QRCode from 'qrcode'
import { useEffect, useMemo, useRef, useState } from 'react'

import type { GameId, PublicPlayer } from '@/engine/types'
import { tutorialBeats } from '@/engine/phase'
import { TUTORIALS } from '../games/tutorials'
import { useBeat, useBeats, useClient, usePeople, useTv } from '../live/useShow'
import { CountUp, Face, Sign } from '../kit'
import { BulbNumber } from '../scene/BulbNumber'
import { sound } from '../sound/sound'
import { Confetti, Crowd, CrowdStrip, useCues, useStart } from './parts'
import s from './tv.module.css'

/** A square code drawn as one path, so it stays razor sharp at any size. */
export function Qr({ url, size = 560 }: { url: string; size?: number }) {
  const { path, n } = useMemo(() => {
    const m = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules
    let d = ''
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { path: d, n: m.size }
  }, [url])
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label={`Scan to join at ${url}`}><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fff" /><path d={path} fill="#1B1033" /></svg>
}
const useOrigin = () => { const [o, set] = useState(''); useEffect(() => set(location.origin), []); return o }

/** First the host's private code, then the family's. */
export function LobbyTv() {
  const { view } = useTv()
  const origin = useOrigin()
  const { code, hostKey, people, rehearsal } = view!
  const [skip, setSkip] = useState(false)
  const last = useRef(people.length)
  useEffect(() => {
    if (people.length > last.current) for (let i = 0; i < Math.min(8, people.length - last.current); i++) sound.fx('pop', { at: i * 100, pitch: [0, 2, 4, 7, 9][(last.current + i) % 5]! })
    last.current = people.length
  }, [people.length])
  useEffect(() => { sound.music('lobby') }, [])
  if (!origin) return null
  const site = origin.replace(/^https?:\/\//, '')
  if (hostKey && !skip) return (
    <div className={`${s.scene} ${s.center}`} style={{ flexDirection: 'row', gap: 90, textAlign: 'left' }}>
      <div className={s.qr}><Qr url={`${origin}/?c=${code}&h=${hostKey}`} /></div>
      <div style={{ maxWidth: 860, display: 'grid', gap: 34 }}>
        <div className={`${s.display} ${s.shade}`} style={{ fontSize: 112 }}>Host first!</div>
        <p style={{ fontSize: 44 }}>Scan this with the phone you will play on. It gives that phone the buttons that run the show, so don't let anyone else scan it.</p>
        <p style={{ fontSize: 34, opacity: 0.85 }}>The family's code appears as soon as you're in. {rehearsal && 'This is a rehearsal: add pretend guests from your phone.'}</p>
        <button type="button" onClick={() => setSkip(true)} style={{ justifySelf: 'start', background: 'none', border: '3px solid rgba(255,255,255,.4)', borderRadius: 99, padding: '10px 28px', fontSize: 28 }}>Show the family's code now</button>
      </div>
    </div>
  )
  return (
    <div className={s.scene}>
      <div className={s.lobby}>
        <div className={s.join}>
          <div className={s.qr}><Qr url={`${origin}/?c=${code}`} size={570} /></div>
          <div style={{ fontWeight: 700, fontSize: 38 }}>Point your camera here, or open<br />{site}</div>
          <div className={`${s.code} ${s.shade}`}>{code}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'space-between', minWidth: 0 }}>
          <div style={{ fontSize: 56 }}><Sign line top={people.length === 0 ? "New Year's Eve" : people.length === 1 ? '1 person is here' : `${people.length} people are here`}>The Countdown Show</Sign></div>
          {people.length ? <Crowd people={people} w={1100} h={780} /> : <div className={`${s.display} ${s.shade} ${s.center}`} style={{ display: 'flex', flex: 1, fontSize: 110, textAlign: 'center' }}>Who's coming<br />to the party?</div>}
        </div>
      </div>
    </div>
  )
}

export function Welcome() {
  const { view } = useTv()
  const at = useStart()
  useCues([[0, () => { sound.music(null, { fadeMs: 600 }); sound.fx('drumroll') }], [2300, () => { sound.fx('slam'); sound.fx('tada') }], [2500, () => { sound.fx('cheer'); sound.music('party') }]])
  const hit = useBeat(2300)
  return (
    <div className={`${s.scene} ${s.center}`} style={{ gap: 50 }}>
      {hit && <Confetti rain n={90} />}
      <div className={`${s.display} ${s.shade} ${s.up}`} style={{ ...at(300), fontSize: 80 }}>Ladies, gentlemen, and Teta</div>
      <div className={s.slam} style={{ ...at(2300), fontSize: 146 }}><Sign line>The Countdown Show</Sign></div>
      <div className={s.up} style={{ ...at(3600), fontSize: 56, fontWeight: 700, textShadow: '0 3px 14px var(--night)' }}>Six games. One leaderboard. One new year.</div>
      <CrowdStrip label={false} who={view!.people} />
    </div>
  )
}

/** Each team is called in turn; its people drop in together. */
export function Teams() {
  const { view } = useTv()
  const at = useStart()
  const beats = view!.teams.map((_, i) => 2000 + i * 4500)
  const n = useBeats(beats)
  useCues([[0, () => { sound.music('dance'); sound.fx('whoosh') }], ...beats.flatMap(b => [[b - 900, () => sound.fx('drumroll', { gain: 0.7 })], [b, () => sound.fx('slam')], [b + 500, () => { sound.fx('cheer'); sound.fx('boing') }]] as [number, () => void][])])
  const t = view!.teams[n - 1]
  if (!t) return <div className={`${s.scene} ${s.center}`}><div className={`${s.display} ${s.shade} ${s.pop}`} style={{ ...at(100), fontSize: 150 }}>Let's make the teams</div></div>
  const mates = view!.people.filter(p => p.team === n - 1)
  return (
    <div key={n} className={`${s.scene} ${s.center}`} style={{ gap: 44 }}>
      <div className={s.slam} style={{ ...at(beats[n - 1]!), background: t.color, color: t.ink, borderRadius: 50, padding: '26px 70px', display: 'flex', alignItems: 'center', gap: 34 }}><Face p={{ look: t.mascot, photo: null, name: t.name }} size={170} /><span className={s.display} style={{ fontSize: 150 }}>{t.name}</span></div>
      <Team people={mates} from={beats[n - 1]! + 500} />
    </div>
  )
}
function Team({ people, from }: { people: PublicPlayer[]; from: number }) {
  const at = useStart()
  const { view } = useTv()
  const size = Math.min(250, Math.floor(1700 / people.length) - 26)
  return <div style={{ display: 'flex', justifyContent: 'center', gap: 26 }}>{people.map((p, i) => <div key={p.id} className={`${s.guest} ${s.drop}`} style={{ ...at(from + i * 70), fontSize: 40, width: size }}><Face p={p} size={size} teams={view!.teams} big mood="wow" /><span>{p.name}</span></div>)}</div>
}

export function Seats() {
  const { view } = useTv()
  useCues([[0, () => sound.music('lobby')]])
  const cols = view!.teams.length <= 3 ? view!.teams.length : view!.teams.length === 4 ? 2 : 3
  const most = Math.max(...view!.teams.map((_, i) => view!.people.filter(p => p.team === i).length))
  const face = cols < 3 && view!.teams.length <= 3 ? 84 : most <= 6 ? 60 : most <= 8 ? 50 : 42
  return (
    <div className={s.scene} style={{ gap: 34 }}>
      <div className={`${s.display} ${s.shade}`} style={{ fontSize: 96, textAlign: 'center' }}>Find your team and sit together</div>
      <div style={{ flex: 1, display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 26 }}>
        {view!.teams.map((t, i) => <div key={i} className={s.panel} style={{ padding: 26, borderTop: `16px solid ${t.color}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}><Face p={{ look: t.mascot, photo: null, name: t.name }} size={80} /><span className={s.display} style={{ fontSize: 56, color: t.color }}>{t.name}</span></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 24px', marginTop: 14 }}>{view!.people.filter(p => p.team === i).map(p => <span key={p.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 32, minWidth: '42%' }}><Face p={p} size={face} teams={view!.teams} />{p.name}</span>)}</div>
        </div>)}
      </div>
    </div>
  )
}

/** The clock number slams down over the city, then the game's name. */
export function Title() {
  const { view } = useTv()
  const at = useStart()
  const info = (view!.data as any).info
  const origin = useOrigin()
  const lit = useBeat(900)
  useCues([[0, () => { sound.music(null, { fadeMs: 300 }); sound.fx('whoosh') }], ...[0, 1, 2, 3, 4].map(i => [250 + i * 110, () => sound.fx('tick', { gain: 0.5, pitch: i })] as [number, () => void]), [900, () => sound.fx('gong')], [1700, () => sound.fx('slam')], [2500, () => sound.fx('sparkle')]])
  if (!info) return null
  return (
    <div className={`${s.scene} ${s.center}`} style={{ flexDirection: 'row', gap: 80 }}>
      <div className={s.drop} style={at(0)}><BulbNumber value={String(info.number)} size={680} lit={lit} /></div>
      <div style={{ textAlign: 'left', maxWidth: 980 }}>
        <div className={s.slam} style={{ ...at(1700), fontSize: 150 }}><Sign>{info.title}</Sign></div>
        <div className={s.up} style={{ ...at(2500), fontSize: 64, fontWeight: 750, marginTop: 46, textShadow: '0 3px 14px var(--night)' }}>{info.rule}</div>
      </div>
      {origin && <Late origin={origin} code={view!.code} />}
    </div>
  )
}
/** A small code in the corner for anyone who arrives late. */
export const Late = ({ origin, code }: { origin: string; code: string }) => <div style={{ position: 'absolute', right: 50, bottom: 46, display: 'flex', alignItems: 'center', gap: 18, fontSize: 28, fontWeight: 700, textAlign: 'right' }}><span>Just arrived?<br />Scan to join. {code}</span><span style={{ background: '#fff', borderRadius: 16, padding: 8, lineHeight: 0 }}><Qr url={`${origin}/?c=${code}`} size={130} /></span></div>

export function Tutorial() {
  const { view, live } = useTv()
  const d = view!.data as any
  const g = d.game as GameId
  const beats = tutorialBeats(g)
  const step = useBeats(beats.slice(0, 3)) - 1
  const t = TUTORIALS[g]
  useCues([
    [0, () => { sound.music('lobby') }],
    ...beats.slice(0, 3).flatMap((b, i) => [[b, () => sound.fx('pageflip')], [b + 120, () => void sound.say(`/voice/how-${g}-${i + 1}.mp3`).catch(() => {})]] as [number, () => void][]),
  ])
  if (!t) return null
  const ready = (live.answered as string[] | undefined ?? view!.answered).length
  return (
    <div className={s.scene} style={{ gap: 40 }}>
      <div className={s.qtop} style={{ fontSize: 74 }}><Sign top="How to play">{d.info.title}</Sign></div>
      <div className={s.steps3}>{t.steps.map((x, i) => <div key={i} className={s.how} data-on={step === i ? 'true' : i < step ? 'past' : 'false'}><x.Scene key={String(step === i)} play={step === i} /><p>{x.text}</p></div>)}</div>
      <div style={{ position: 'absolute', right: 60, top: 96, width: 330, textAlign: 'right', fontSize: 36, fontWeight: 700, textShadow: '0 2px 10px var(--night)' }}>{ready ? `${ready} of ${view!.people.length} are ready` : "Tap “I'm ready” on your phone"}</div>
      <CrowdStrip label={false} />
    </div>
  )
}

/** Trophies for this game: the best player, then the best team. */
export function Winners() {
  const { view } = useTv()
  const at = useStart()
  const who = usePeople()
  const d = view!.data as any
  const tops = (d.result.topPlayers as string[]).map(who).filter((p): p is PublicPlayer => !!p)
  const teams = (d.result.topTeams as number[]).map(i => view!.teams[i]!)
  const hit = useBeat(1500)
  useCues([[0, () => { sound.music(null, { fadeMs: 200 }); sound.fx('drumroll') }], [1500, () => { sound.fx('tada'); sound.fx('zaghrouta') }], [1700, () => sound.fx('cheer')], [4300, () => { sound.fx('slam'); sound.music('party') }]])
  return (
    <div className={`${s.scene} ${s.center}`} style={{ gap: 40 }}>
      {hit && <Confetti />}
      <div className={`${s.display} ${s.shade} ${s.pop}`} style={{ ...at(100), fontSize: 84 }}>{d.info.title}: the winner{tops.length > 1 ? 's' : ''}</div>
      <div style={{ display: 'flex', gap: 60, justifyContent: 'center' }}>{tops.slice(0, 5).map(p => <div key={p.id} className={s.slam} style={{ ...at(1500), textAlign: 'center' }}><Face p={p} size={tops.length > 2 ? 250 : 400} crowned big teams={view!.teams} mood="love" /><div className={`${s.display} ${s.shade}`} style={{ fontSize: tops.length > 2 ? 62 : 110 }}>{p.name}</div></div>)}</div>
      {teams.length > 0 && <div className={s.pop} style={{ ...at(4300), display: 'flex', gap: 26, alignItems: 'center', fontSize: 52, fontWeight: 750 }}><span style={{ textShadow: '0 3px 14px var(--night)' }}>Best team</span>{teams.map(t => <span key={t.name} style={{ background: t.color, color: t.ink, borderRadius: 30, padding: '14px 40px', fontFamily: 'var(--display)', fontWeight: 400, fontSize: 64 }}>{t.name}</span>)}</div>}
      {d.result.extra && <div className={s.up} style={{ ...at(5400), fontSize: 46, fontWeight: 750, textShadow: '0 3px 14px var(--night)' }}>{d.result.extra.title}: {d.result.extra.text}</div>}
    </div>
  )
}

/** Old order, points count up, rows climb past each other, the biggest climber gets a moment, the leader gets the crown. */
export function Board() {
  const { view } = useTv()
  const who = usePeople()
  const origin = useOrigin()
  const d = view!.data as any
  type R = { id: string; total: number; place: number; before: number; gain: number }
  const rows = d.rows as R[]
  const first = rows.every(r => r.before === r.place)
  const beat = useBeats([600, 1800, 3100, 4900])
  const show = Math.min(8, rows.length < 16 ? Math.ceil(rows.length / 2) : 8)
  const old = useMemo(() => rows.slice().sort((a, b) => a.before - b.before || a.place - b.place), [rows])
  const order = beat >= 2 ? rows : old
  const visible = useMemo(() => new Set([...rows.slice(0, show), ...old.slice(0, show)].map(r => r.id)), [rows, old, show])
  const climber = first ? undefined : rows.slice(1).filter(r => r.before - r.place >= 2).sort((a, b) => b.before - b.place - (a.before - a.place) || b.total - a.total)[0]
  useCues([[0, () => { sound.music('party'); sound.fx('whoosh') }], [600, () => sound.fx('count')], [1800, () => sound.fx('slideUp')], ...(climber ? [[3100, () => { sound.fx('sparkle'); sound.fx('cheer', { gain: 0.6 }) }] as [number, () => void]] : []), [4900, () => sound.fx('ding')]])
  const pitch = Math.min(108, 860 / show)
  const tie = (r: R) => (rows.some(o => o !== r && o.place === r.place) ? '=' : '')
  const teamMax = Math.max(1, ...(d.teamRows as any[]).map(t => t.total))
  return (
    <div className={s.scene} style={{ flexDirection: 'row', gap: 60 }}>
      <div style={{ flex: '0 0 1160px' }}>
        <div className={`${s.display} ${s.shade}`} style={{ fontSize: 76, marginBottom: 22 }}>The leaderboard</div>
        <div className={s.rows} style={{ height: show * pitch, overflow: 'hidden', paddingTop: 4, borderRadius: 30 }}>
          {rows.filter(r => visible.has(r.id)).map(r => {
            const p = who(r.id); if (!p) return null
            const i = order.findIndex(o => o.id === r.id)
            return (
              <div key={r.id} className={s.row} data-first={beat >= 4 && r.place === 1} style={{ height: pitch - 12, transform: `translateY(${Math.min(i, show + 1) * pitch}px)`, zIndex: r.before - r.place > 0 ? 2 : 1 }}>
                <span className={s.place}>{beat >= 2 ? `${tie(r)}${r.place}` : r.before}</span><Face p={p} size={Math.min(78, pitch - 22)} teams={view!.teams} crowned={beat >= 4 && r.place === 1} /><b>{p.name}</b>
                {beat >= 1 && r.gain > 0 && <span className={s.gain} style={{ marginLeft: 'auto' }}>+{r.gain}</span>}
                <b className={s.total} style={beat >= 1 && r.gain > 0 ? { marginLeft: 0 } : undefined}>{beat >= 1 ? <CountUp from={r.total - r.gain} to={r.total} /> : r.total - r.gain}</b>
              </div>
            )
          })}
        </div>
      </div>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20, paddingTop: 98 }}>
        <div className={s.panel} style={{ padding: 30, display: 'grid', gap: 18 }}>
          <div style={{ fontWeight: 750, fontSize: 38 }}>Teams</div>
          {(d.teamRows as any[]).map(t => { const tm = view!.teams[t.team]!; return <div key={t.team} style={{ position: 'relative', height: 66, borderRadius: 20, background: 'rgba(255,255,255,.1)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 22px', fontWeight: 750, fontSize: 36 }}><i style={{ position: 'absolute', inset: 0, background: tm.color, transformOrigin: 'left', transform: `scaleX(${beat >= 1 ? Math.max(0.12, t.total / teamMax) : 0})`, transition: 'transform var(--climb) var(--out)' }} /><span style={{ position: 'relative', background: 'var(--night)', borderRadius: 12, padding: '3px 14px' }}>{tm.name}</span><span style={{ position: 'relative', background: 'var(--night)', borderRadius: 12, padding: '3px 14px', fontVariantNumeric: 'tabular-nums' }}>{t.total}</span></div> })}
        </div>
        {climber && beat >= 3 && who(climber.id) && <div className={`${s.panel} ${s.pop}`} style={{ padding: 26, display: 'flex', alignItems: 'center', gap: 24, background: 'var(--mint)', color: 'var(--ink)' }}><Face p={who(climber.id)!} size={130} mood="wow" teams={view!.teams} big /><div><div style={{ fontWeight: 700, fontSize: 32 }}>Biggest climber</div><div className={s.display} style={{ fontSize: 58 }}>{who(climber.id)!.name}</div><div style={{ fontWeight: 700, fontSize: 32 }}>up {climber.before - climber.place} places</div></div></div>}
        <div style={{ marginTop: 'auto', display: 'flex', alignItems: 'end', justifyContent: 'space-between', fontSize: 36, fontWeight: 700 }}>{d.next && <span style={{ textShadow: '0 2px 10px var(--night)' }}>Next: game {d.next.number}<br /><span className={s.display} style={{ fontSize: 50, color: d.next.color }}>{d.next.title}</span></span>}</div>
      </div>
      {origin && <Late origin={origin} code={view!.code} />}
    </div>
  )
}

export function Break() {
  const { view } = useTv()
  const c = useClient()
  const origin = useOrigin()
  const d = view!.data as any
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  useCues([[0, () => { sound.music('break'); sound.fx('bell') }]])
  const left = Math.max(0, Math.ceil((d.until - c.now()) / 1000))
  return (
    <div className={`${s.scene} ${s.center}`} style={{ gap: 40 }}>
      <div style={{ fontSize: 150 }}><Sign top="The kitchen is open">Food break</Sign></div>
      <div className={`${s.display} ${s.shade}`} style={{ fontSize: 200, fontVariantNumeric: 'tabular-nums' }}>{left > 0 ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Come back!'}</div>
      {d.next && <div style={{ fontSize: 48, fontWeight: 700, textShadow: '0 3px 14px var(--night)' }}>After the food: <span style={{ color: d.next.color }}>{d.next.title}</span></div>}
      <CrowdStrip label={false} />
      {origin && <Late origin={origin} code={view!.code} />}
    </div>
  )
}

export function After() {
  const { view } = useTv()
  useCues([[0, () => sound.music('party')]])
  return (
    <div className={`${s.scene} ${s.center}`} style={{ gap: 50 }}>
      <Confetti rain n={100} />
      <div className={s.slam} style={{ fontSize: 150 }}><Sign>Thank you for playing</Sign></div>
      <Crowd people={view!.people} w={1780} h={620} />
    </div>
  )
}


'use client'
/** The leaderboard: every point is on a scarf, every scarf in the team's colour, and people really overtake each other. */
import { useEffect, useMemo, useRef } from 'react'
import type { GameId, PublicPlayer } from '@/engine/types'
import { Face } from '../kit/Face'
import { useBeats, usePeople, useTv } from '../live/useShow'
import { Backdrop, Bar, Board as Wood, Fit, Mug, Patch, Puff } from '../snow'
import w from '../snow/snow.module.css'
import { sound } from '../sound'
import { music, useCues, useStart } from './parts'
import { Late } from './bits'
import s from './frames.module.css'

interface Row { id: string; total: number; right: number; place: number; before: number; gain: number }
interface TeamRow { team: number; total: number; place: number; gain: number }
interface Data { rows: Row[]; teamRows: TeamRow[]; next: { game: GameId; title: string } | null }
const nice = (n: number) => n.toLocaleString('en-US')

/** Counts up by writing into the page directly, so a whole board of them costs React nothing. */
function Count({ from, to, go, ms = 1500 }: { from: number; to: number; go: boolean; ms?: number }) {
  const ref = useRef<HTMLSpanElement>(null), first = useRef(go)
  useEffect(() => {
    const e = ref.current!
    if (!go || first.current || from === to) { e.textContent = nice(go ? to : from); return }
    let raf = 0; const t0 = performance.now()
    const step = (t: number) => { const u = Math.min(1, (t - t0) / ms); e.textContent = nice(Math.round((from + (to - from) * (1 - (1 - u) ** 3)) / 50) * 50); if (u < 1) raf = requestAnimationFrame(step); else e.textContent = nice(to) }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [from, to, go, ms])
  return <span ref={ref}>{nice(go ? to : from)}</span>
}

const X = 34, W = 1250, TOP = 104, FOOT = 936, BAR = 400
export function Board() {
  const { view } = useTv()
  const at = useStart()
  const who = usePeople()
  const { rows, teamRows, next } = view!.data as unknown as Data
  const beat = useBeats([1500, 3400, 5000, 6000])
  // with few people the last places are left out: this board is for climbing, not for being last
  const show = Math.min(8, rows.length, Math.max(5, Math.ceil(rows.length / 2))), H = Math.min(150, (FOOT - TOP) / show)
  const old = useMemo(() => rows.slice().sort((a, b) => a.before - b.before || a.place - b.place), [rows])
  const order = beat >= 2 ? rows : old, max = Math.max(50, ...rows.map(r => r.total))
  const seen = useMemo(() => { const ids = new Set([...rows.slice(0, show), ...old.slice(0, show)].map(r => r.id)); return rows.filter(r => ids.has(r.id)) }, [rows, old, show])
  const climber = rows.slice(1).filter(r => r.before - r.place >= 2).sort((a, b) => b.before - b.place - (a.before - a.place) || b.total - a.total)[0], star = climber && who(climber.id)
  const first = rows.every(r => r.before === r.place)
  useCues([[0, () => { music('board'); sound.fx('whoosh') }], [1500, () => sound.fx('count')], ...(first ? [] : [[3400, () => sound.fx('slideUp')] as [number, () => void]]), [5000, () => sound.fx('slam', { gain: 0.6 })], [5200, () => sound.fx('ding')], ...(star ? [[6000, () => { sound.fx('sparkle'); sound.fx('cheer', { gain: 0.6 }) }] as [number, () => void]] : [])])
  const mugs = teamRows.length, lines = Math.ceil(mugs / 2), mh = Math.min(380, 770 / lines), size = Math.min(264, mh - 66)
  return (
    <>
      <Backdrop n="barn" />
      {Array.from({ length: show }, (_, i) => <i key={i} className={s.peg} style={{ left: X, top: TOP + i * H + 5, width: W, height: H - 10 }} />)}
      {seen.map(r => {
        const p = who(r.id); if (!p) return null
        const i = order.indexOf(r), from = old.indexOf(r), up = i < from, face = Math.min(118, H - 4), lead = beat >= 3 && r.place === 1, tie = rows.some(o => o !== r && o.place === r.place), out = i >= show
        const team = p.team != null ? view!.teams[p.team] : undefined
        return (
          <div key={r.id} className={s.row} style={{ left: X, top: TOP, width: W, height: H, transform: `translateY(${out ? 1100 - TOP : i * H}px)`, zIndex: /* leaders who share the first place: a hat goes behind the row above, never over its face */ lead ? 20 - i : up ? 12 - i : 1, transitionDelay: beat >= 2 ? `${Math.max(0, show - i) * 90}ms` : '0ms' }}>
            <div className={w.slideL} style={{ ...at(120 + from * 60), position: 'absolute', inset: 0 }}><div className={s.rowIn} style={{ transform: beat === 2 && up ? 'translateX(16px) scale(1.03)' : 'none' }}>
              <div className={s.plate} />{lead && <div className={`${s.lead} ${w.fade}`} />}
              <span className={s.big} style={{ position: 'absolute', left: 8, width: 92, top: 0, height: H, display: 'grid', placeItems: 'center', fontSize: beat >= 2 && tie && r.place > 9 ? 40 : 54, color: 'var(--amber)' }}>{beat >= 2 ? r.place : r.before}</span>
              <span style={{ position: 'absolute', left: 102, top: (H - face) / 2, lineHeight: 0 }}><Face p={p} size={face} teams={view!.teams} crowned={lead} mood={lead ? 'love' : undefined} /></span>
              <Fit max={50} w={296} h={H - 14} lines={p.name.includes(' ') ? 2 : 1} style={{ position: 'absolute', left: 226, top: 7, justifyContent: 'flex-start', textAlign: 'left', color: '#fff3da' }}>{p.name}</Fit>
              <span className={s.track} style={{ left: 538, top: (H - 78) / 2, width: BAR, height: 82 }}><i style={{ transform: `translateX(${-(1 - Math.max(0.12, (beat >= 1 ? r.total : r.total - r.gain) / max)) * BAR}px)` }}><Bar color={team?.color ?? '#ffc24d'} w={BAR} h={78} /></i></span>
              <span className={s.big} style={{ position: 'absolute', right: 26, top: H / 2 - 41, textAlign: 'right', fontSize: 46, lineHeight: '50px', color: '#fff3da' }}><Count from={r.total - r.gain} to={r.total} go={beat >= 1} /></span>
              <span style={{ position: 'absolute', right: 28, top: H / 2 + 7, fontSize: 34, lineHeight: '36px', color: '#c9d6f5' }}>{r.right} right</span>
            </div></div>
          </div>
        )
      })}
      <Puff at={5250} x={X + 160} y={TOP + H} power={0.7} w={160} n={34} />

      <Wood kind="tag" className={w.drop} style={at(200)} x={1392} y={8} w={430} h={96} size={46}>Fullest mug wins</Wood>
      {Array.from({ length: lines }, (_, r) => <i key={r} className={s.shelf} style={{ left: 1306, width: 600, top: 112 + (r + 1) * mh - 58 }} />)}
      {teamRows.map((t, i) => {
        const tm = view!.teams[t.team]; if (!tm) return null
        const alone = mugs % 2 && i === mugs - 1, x = alone ? 1456 : 1306 + (i % 2) * 300, y = 112 + Math.floor(i / 2) * mh
        return (
          <div key={t.team} className={w.drop} style={{ ...at(500 + i * 120), position: 'absolute', left: x, top: y, width: 300, height: mh, zIndex: 9 - Math.floor(i / 2) }}>
            {Array.from({ length: t.gain }, (_, k) => <b key={k} className={s.mallow} style={{ ...at(1500 + i * 90 + k * 210), left: 150 - size * 0.12 + ((k * 37) % 50) - 34, top: mh - 58 - size * 0.82 }} />)}
            <Mug team={tm} size={size} n={beat >= 1 ? t.total : t.total - t.gain} style={{ position: 'absolute', left: 150 - size * 0.44, top: mh - 52 - size }} />
            <Fit className={s.label} max={38} w={286} h={tm.name.length > 17 ? 84 : 50} lines={tm.name.length > 17 ? 2 : 1} style={{ left: 7, top: mh - (tm.name.length > 17 ? 84 : 54) }}>{tm.name}</Fit>
          </div>
        )
      })}

      {next && <Wood kind="plank" className={w.up} style={at(700)} x={X} y={944} w={660} h={126} fit={false} pad={20}><Patch game={next.game} size={96} /><Fit max={50} w={476} h={70} lines={1} style={{ marginLeft: 16 }}><span>Next: </span><span style={{ color: 'var(--amber)' }}>{next.title}</span></Fit></Wood>}
      {star && beat >= 4 && <Climber p={star} by={climber!.before - climber!.place} x={next ? 720 : X} />}
      <Late />
    </>
  )
}
function Climber({ p, by, x }: { p: PublicPlayer; by: number; x: number }) {
  const { view } = useTv()
  return <Wood kind="plank" className={w.pop} x={x} y={944} w={670} h={126} fit={false} pad={20}><Face p={p} size={104} teams={view!.teams} mood="wow" /><Fit max={42} w={500} h={76} lines={2} style={{ marginLeft: 12 }}>{p.name} climbed <span style={{ color: 'var(--amber)' }}>{by} places</span></Fit></Wood>
}

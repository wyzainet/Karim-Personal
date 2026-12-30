'use client'
/** What every game screen on the TV shares: the question on its plank, the clock, the answers, who has answered. Sizes are px on the 1920 x 1080 stage. */
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { gameOf } from '@/engine/info'
import type { GameId, PublicPlayer } from '@/engine/types'
import { sceneTime, useBeat, useClient, usePeople, useSecondsLeft, useTv } from '../live/useShow'
import { Face } from '../kit/Face'
import { Board, calm, Fit, mix, Mound, Patch, Rope, Sprite, useArt } from '../snow'
import { flake, sized } from '../snow/draw'
import w from '../snow/snow.module.css'
import { sound, tone, type Track } from '../sound'
import s from './tv.module.css'

/**
 * at(1700) starts an element's entrance 1.7 s into the scene: <div className={snow.drop} style={at(1700)}>. The delay is worked out once, when the
 * element first appears, so it is right for parts that mount late, and negative after a reload, which lands the animation where it should be.
 */
export function useStart(): (ms: number) => CSSProperties {
  const c = useClient()
  const { view } = useTv()
  const p = view!.phase
  const known = useRef(new Map<string, number>())
  return ms => {
    const k = `${p.id}|${ms}`
    if (!known.current.has(k)) known.current.set(k, Math.round(ms - sceneTime(p, c.now())))
    return { ['--d' as string]: `${known.current.get(k)}ms` }
  }
}

/** Plays effects at fixed moments of a scene: useCues([[0, () => sound.music('likely')], [1700, () => sound.fx('slam')]]). Moments already past are skipped, so a reload never fires a burst of old sounds. */
export function useCues(cues: [number, () => void][], key = '') {
  const c = useClient()
  const { view } = useTv()
  const p = view!.phase
  useEffect(() => {
    if (p.pausedAt !== null) return
    const all = cues.map(([ms, f]) => [p.startsAt + ms - c.now(), f] as const)
    sound.catchUp(all.filter(([ms]) => ms <= -120).map(([, f]) => f))
    const ts = all.filter(([ms]) => ms > -120).map(([ms, f]) => setTimeout(f, Math.max(0, ms)))
    return () => ts.forEach(clearTimeout)
  }, [p.id, p.startsAt, p.pausedAt, key]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** Starts a track; null fades to silence. */
export const music = (track: Track | null, o?: { fadeMs?: number }) => sound.music(track, o)

/** Top left of every game screen: the game's patch and where we are ("Question 3 of 8"). In a practice round it adds "Practice, no points" by itself. */
export function Tag({ children, game, x = 48, y = 14 }: { children?: ReactNode; game?: GameId; x?: number; y?: number }) {
  const { view } = useTv()
  const g = game ?? gameOf(view!.phase.kind)
  return (
    <div className={s.tag} style={{ left: x, top: y }}>
      {g && <Patch game={g} size={92} />}
      {children && <span className={s.where}>{children}</span>}
      {view!.phase.practice && <span className={`${s.practice} ${w.pop}`}>Practice, no points</span>}
    </div>
  )
}

/** The question on a big plank that swings down on two ropes, under a Tag with `top` ("Question 3 of 8"). Letters shrink until everything fits; `size` is the largest. It leaves room for the Clock on the right. */
export function Question({ top, children, size = 78, x = 40, y = 96, w: W = 1400, h = 268, game, still }: { top?: ReactNode; children: ReactNode; size?: number; x?: number; y?: number; w?: number; h?: number; game?: GameId; /** already hanging there: no entrance, for a reveal of the same question */ still?: boolean }) {
  const at = useStart()
  return (
    <>
      <div className={still ? undefined : w.swing} style={{ ...at(60), position: 'absolute', left: x, top: 0, width: W, height: y + h, transformOrigin: '50% -160px' }}>
        <Rope x={W * 0.12} y2={y + 26} /><Rope x={W * 0.88} y2={y + 26} />
        <Board kind="panel" y={y} x={0} w={W} h={h} size={size}>{children}</Board>
      </div>
      {top !== undefined && <Tag game={game}>{top}</Tag>}
    </>
  )
}

const rays = Array.from({ length: 12 }, (_, i) => <path key={i} d={`M0 -92V-${i % 3 ? 84 : 78}`} stroke="#1d3263" strokeWidth={i % 3 ? 4 : 7} strokeLinecap="round" transform={`rotate(${i * 30})`} />)
const FLAKE = 'M0 -46V46M-40 -23L40 23M-40 23L40 -23M-12 -38L0 -27L12 -38M-12 38L0 27L12 38M-39 -8L-24 -14L-27 -30M39 8L24 14L27 30M-39 8L-24 14L-27 30M39 -8L24 -14L27 -30'
/**
 * Seconds left: a round clock with snow on its shoulders, top right. Shows itself when the answers open, ticks for the last ten seconds and turns red for the last five.
 * melt={7000}: a snowflake sits on it and melts away during the first 7 s after the answers open (the time for a "quick" bonus).
 */
export function Clock({ melt, x = 1500, y = 24, size = 350 }: { melt?: number; x?: number; y?: number; size?: number }) {
  const { view } = useTv()
  const at = useStart()
  const p = view!.phase, opens = p.opensAt - p.startsAt
  const left = useSecondsLeft()
  const open = useBeat(opens - 700)
  const on = open && left !== null && p.pausedAt === null
  const ticking = on && left <= 10 && left > 0
  useEffect(() => {
    if (!ticking) return
    const off = (sound as unknown as { loop?: (n: string | null) => unknown }).loop?.('clock')
    return () => { if (typeof off === 'function') off(); else (sound as unknown as { loop?: (n: string | null) => unknown }).loop?.(null) }
  }, [ticking])
  const last = left !== null && left <= 5
  if (!open || p.endsAt === null || left === null) return null
  // hanging low, it comes in from the side: falling, it would pass in front of the words people are reading
  const all = (p.endsAt - p.opensAt) / 1000, u = Math.max(0, Math.min(0.9999, left / all)), a = u * Math.PI * 2 - Math.PI / 2
  return (
    <div className={y < 300 ? w.drop : x < 960 ? w.slideL : w.slideR} style={{ ...at(opens - 700), ['--h' as string]: '600px', position: 'absolute', left: x, top: y, width: size, height: size }}>
      <div key={last && left > 0 ? left : 'x'} className={last && left > 0 ? s.jolt : undefined} style={{ position: 'absolute', inset: 0 }} role="timer" aria-label={`${left} seconds left`}>
        <div style={{ position: 'absolute', inset: '5%', borderRadius: '50%', boxShadow: '0 16px 18px 2px rgba(5,9,28,.55)' }} />
        <svg viewBox="-120 -124 240 244" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', overflow: 'visible' }} aria-hidden>
          <defs><radialGradient id="cf" cx=".4" cy=".3"><stop offset="0" stopColor="#fffdf5" /><stop offset=".8" stopColor="#f0e4c8" /><stop offset="1" stopColor="#cdb98e" /></radialGradient><linearGradient id="cr" x2="1" y2="1"><stop offset="0" stopColor="#4f6fae" /><stop offset=".5" stopColor="#1d3263" /><stop offset="1" stopColor="#0d1738" /></linearGradient></defs>
          <circle r="112" fill="url(#cr)" /><circle r="97" fill="url(#cf)" />{rays}
          {u > 0 && <path d={`M0 0L0 -76A76 76 0 ${u > 0.5 ? 1 : 0} 1 ${76 * Math.cos(a)} ${76 * Math.sin(a)}Z`} fill="#c23a2e" opacity=".9" />}
          <circle r="58" fill="url(#cf)" /><path d="M-96 -58 Q-84 -108 -30 -112 Q6 -128 44 -108 Q88 -98 98 -54 Q86 -70 70 -66 Q58 -88 34 -82 Q10 -98 -18 -86 Q-44 -92 -56 -70 Q-80 -76 -96 -58Z" fill="#f4f8ff" /><path d="M-96 -58 Q-80 -76 -56 -70 Q-44 -92 -18 -86 Q10 -98 34 -82 Q58 -88 70 -66 Q86 -70 98 -54" fill="none" stroke="#a9bde2" strokeWidth="4" />
        </svg>
        <div className={w.num} style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: last ? '#c23a2e' : '#1d3263', fontSize: size * (left > 99 ? 0.2 : 0.27), paddingTop: size * 0.02 }}>{left}</div>
      </div>
      {melt !== undefined && <svg className={s.melt} viewBox="-60 -60 120 120" style={{ ...at(opens), animationDuration: `${melt}ms`, position: 'absolute', left: -size * 0.12, top: size * 0.62, width: size * 0.46, height: size * 0.46 }} aria-hidden><circle r="54" fill="#23508c" stroke="#eef4ff" strokeWidth="5" /><path d={FLAKE} fill="none" stroke="#fff" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" transform="scale(.84)" /></svg>}
    </div>
  )
}

/** The wool colours of A, B, C and D; the phones use the same ones. The letter is always there too, so colour is never the only clue. */
export const ANSWER = ['#b8322a', '#23508c', '#23694a', '#a86a12', '#7a4a96', '#1f6f78', '#8a3324']
/**
 * The A to D boards on red posts, two in a row, standing in the snow. They pop up one after another from 700 ms.
 * On the reveal screen pass `right` (the index) and `at` (ms from the start of the screen): the wrong ones fall flat, the right one gets a golden frame. `picked`: who chose each one (ids), their faces then sit in front of their board.
 */
export function Answers({ choices, right, at: when = 0, picked, still = right !== undefined, x = 60, y = 404, w: W = 1370, h = 226 }: { choices: string[]; right?: number | null; at?: number; picked?: string[][]; /** they already stand there: no entrance */ still?: boolean; x?: number; y?: number; w?: number; h?: number }) {
  const at = useStart()
  const who = usePeople()
  const { view } = useTv()
  const b = (W - 30) / 2, shown = right !== undefined && right !== null
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: W }}>
      {choices.map((c, i) => {
        const col = ANSWER[i % ANSWER.length]!, wrong = shown && i !== right, ids = (picked?.[i] ?? []).map(who).filter((p): p is PublicPlayer => !!p), f = 76, most = Math.floor((b - 60) / (f * 0.8)), H = h - 62
        return (
          <div key={i} className={still ? undefined : s.rise} style={{ ...at(700 + i * 170), position: 'absolute', left: (i % 2) * (b + 30), top: Math.floor(i / 2) * (h + 10), width: b, height: h }}>
            <div className={shown ? (wrong ? s.fall : s.win) : undefined} style={{ ...at(when + (wrong ? i * 130 : 700)), position: 'absolute', inset: 0 }}>
              {[4, b - 24].map(X => <i key={X} className={s.post} style={{ left: X, height: h + 8 }} />)}
              <div className={s.answer} style={{ height: H, background: `repeating-linear-gradient(90deg,rgba(255,255,255,.055) 0 3px,transparent 3px 7px),linear-gradient(${mix(col, '#ffffff', 0.14)},${col} 40%,${mix(col, '#000000', 0.28)})`, borderColor: mix(col, '#ffffff', 0.4) }}>
                <b className={w.num} style={{ color: col }}>{'ABCDEFG'[i]}</b>
                <Fit max={52} w={b - 28 - 10 - 106 - 70} h={H - 18} style={{ justifyContent: 'flex-start', textAlign: 'left' }}>{c}</Fit>
              </div>
              {shown && !wrong && <div className={`${w.pop} ${s.gold}`} style={{ ...at(when + 750), height: H + 20 }} />}
            </div>
            <Mound w={b + 52} h={66} x={-26} y={h - 46} seed={i} />
            {shown && ids.length > 0 && <div className={w.up} style={{ ...at(when + 1300 + i * 90), ['--h' as string]: '60px', position: 'absolute', left: 24, right: 24, top: h - 72, display: 'flex', justifyContent: 'center' }}>
              {ids.slice(0, ids.length > most ? most - 1 : most).map(p => <span key={p.id} style={{ margin: `0 ${-f * 0.1}px`, lineHeight: 0 }}><Face p={p} size={f} teams={view!.teams} /></span>)}
              {ids.length > most && <span className={s.more}>+{ids.length - most + 1}</span>}
            </div>}
          </div>
        )
      })}
    </div>
  )
}

/** Everybody along the bottom, up to their hats in the snow; they jump up with a tick when their answer arrives. One row up to 34 people, two rows up to 60 and more. Takes the bottom 180 px (230 with two rows). `label`: where the "24 of 30 have answered" board goes ([x, y], false for none). */
export function CrowdStrip({ who, label = [1500, 730] }: { who?: PublicPlayer[]; label?: boolean | [number, number] }) {
  const { view, live } = useTv()
  const people = who ?? view!.people
  const done = new Set<string>((live.answered as string[] | undefined) ?? view!.answered)
  const n = people.filter(p => done.has(p.id)).length
  const prev = useRef({ id: view!.phase.id, n })
  useEffect(() => {
    if (prev.current.id === view!.phase.id && n > prev.current.n) sound.fx('pop', { pitch: tone(n), gain: 0.6 })
    prev.current = { id: view!.phase.id, n }
  }, [n, view!.phase.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!people.length) return null
  const rows = people.length > 34 ? 2 : 1, per = Math.ceil(people.length / rows), size = rows === 2 ? 108 : Math.min(150, Math.max(112, 1840 / (per * 0.78))), step = Math.min(size * 1.06, (1840 - size) / Math.max(1, per - 1))
  const left = people.length - n, slow = people.filter(p => !done.has(p.id)).map(p => p.name)
  const spot = label === true ? [1500, 730] as const : label
  return (
    <>
      <div className={s.strip}>
        {people.map((p, i) => {
          const r = Math.floor(i / per), c = i % per, inRow = r === rows - 1 ? people.length - per * (rows - 1) : per, x0 = (1920 - (step * (inRow - 1) + size)) / 2 + (rows === 2 && r === 0 ? step / 2 : 0)
          return <div key={p.id} className={s.seat} data-in={done.has(p.id)} style={{ left: x0 + c * step, bottom: rows === 2 ? (r === 0 ? 92 : 14) : 22, ['--sink' as string]: `${Math.round(size * (r === 0 && rows === 2 ? 0.95 : 0.62))}px`, zIndex: r * 2 }}><Face p={p} size={size} teams={view!.teams} /></div>
        })}
        <Sprite n="bank" w={2000} x={-40} y={rows === 2 ? 190 : 186} style={{ zIndex: 9 }} />
      </div>
      {spot && n > 0 && <Board kind="plank" className={w.pop} x={spot[0]} y={spot[1]} w={380} h={148} size={46} lines={3}>{left === 0 ? 'All in!' : left <= 3 ? `Waiting for ${slow.length > 1 ? `${slow.slice(0, -1).join(', ')} and ${slow.at(-1)}` : slow[0]}` : `${n} of ${people.length} have answered`}</Board>}
    </>
  )
}

/** Things under each other in one box: <Stack x={1500} y={400} w={380} gap={20}>…</Stack>. */
export const Stack = ({ x, y, w: W, h, gap = 24, align = 'center', children, className, style }: { x: number; y: number; w: number; h?: number; gap?: number; align?: 'start' | 'center' | 'end'; children: ReactNode; className?: string; style?: CSSProperties }) =>
  <div className={className} style={{ position: 'absolute', left: x, top: y, width: W, height: h, display: 'flex', flexDirection: 'column', alignItems: align === 'center' ? 'center' : `flex-${align}`, gap, ...style }}>{children}</div>

const REACT = ['😂', '👏', '😱', '❤️', '🔥', '🙈']
/** Reactions float up both edges, away from the middle where people read. At most 24 at once. The TV frame shows them on every screen. */
export function Reactions() {
  const c = useClient()
  const { view } = useTv()
  const [list, set] = useState<{ k: number; e: number; id: string; x: number }[]>([])
  const k = useRef(0)
  useEffect(() => c.onReact(({ e, id }) => {
    const key = ++k.current
    set(l => [...l.slice(-23), { k: key, e, id, x: (key % 2 ? 0 : 1) * 1760 + 10 + ((key * 47) % 70) }])
    setTimeout(() => set(l => l.filter(r => r.k !== key)), 3300)
  }), [c])
  return <>{list.map(r => { const p = view?.people.find(q => q.id === r.id); return <div key={r.k} className={s.react} style={{ left: r.x }}><span>{REACT[r.e]}</span>{p && <Face p={p} size={64} teams={view!.teams} />}</div> })}</>
}

const WOOLS = ['#ffc24d', '#c23a2e', '#7fb6d6', '#2f8a62', '#f08cc0', '#fbe8c6']
/** A burst of snow, bobbles and bits of wool from (x, y); `rain` lets them fall from above instead. Draws behind whatever comes after it and stops by itself. */
export function Confetti({ n = 110, colors = WOOLS, x = 960, y = 520, rain }: { n?: number; colors?: string[]; x?: number; y?: number; rain?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const can = useArt('pom')
  useEffect(() => {
    if (!can || calm()) return
    const cv = ref.current!, g = cv.getContext('2d')!, poms = colors.map(c => sized('pom', c, 40)), snow = flake(9, false)
    const ps = Array.from({ length: n }, (_, i) => {
      const a = Math.random() * Math.PI * 2, v = 500 + Math.random() * 1100, kind = i % 5 < 2 ? 0 : i % 5 < 3 ? 1 : 2
      return { x: rain ? Math.random() * 1920 : x, y: rain ? -40 - Math.random() * 1500 : y, vx: rain ? (Math.random() - 0.5) * 120 : Math.cos(a) * v, vy: rain ? 160 + Math.random() * 160 : Math.sin(a) * v - 620, r: Math.random() * 6, vr: (Math.random() - 0.5) * 7, kind, s: kind === 0 ? 7 + Math.random() * 12 : kind === 1 ? 20 + Math.random() * 22 : 22 + Math.random() * 20, i: i % colors.length, f: Math.random() * 6 }
    })
    let raf = 0, last = performance.now()
    const t0 = last
    g.lineCap = 'round'
    const draw = (t: number) => {
      const dt = Math.min(0.034, (t - last) / 1000); last = t
      g.setTransform(0.75, 0, 0, 0.75, 0, 0); g.clearRect(0, 0, 1920, 1080)
      let alive = 0
      for (const p of ps) {
        p.vx *= 1 - 1.6 * dt; p.vy += (rain ? 0 : 900) * dt; if (p.vy > 330) p.vy -= (p.vy - 330) * 3 * dt
        p.x += (p.vx + Math.sin(t / 300 + p.f) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt
        if (p.y > 1130) continue
        alive++
        if (p.y < -40) continue
        if (p.kind === 0) { g.drawImage(snow, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2); continue }
        g.save(); g.translate(p.x, p.y); g.rotate(p.r)
        if (p.kind === 1) g.drawImage(poms[p.i]!, -p.s, -p.s, p.s * 2, p.s * 2)
        else { const l = p.s, b = 10 * Math.sin(t / 160 + p.f); g.beginPath(); g.moveTo(-l, 0); g.bezierCurveTo(-l / 3, b, l / 3, -b, l, 0); g.strokeStyle = mix(colors[p.i]!, '#0a0612', 0.35); g.lineWidth = 11; g.stroke(); g.strokeStyle = colors[p.i]!; g.lineWidth = 7; g.stroke() }
        g.restore()
      }
      if (alive && t - t0 < 14_000) raf = requestAnimationFrame(draw)
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 1920, 1080) }
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [can]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={1440} height={810} className={w.canvas} aria-hidden />
}

/** Grid for a crowd of any size: changes only at a few sizes, so faces don't jump each time someone joins. */
export function crowdGrid(n: number, W: number, H: number): { cols: number; face: number; font: number } {
  const cap = [6, 12, 20, 30, 40, 60, 80].find(c => n <= c) ?? 80
  let best = { cols: 1, face: 0, font: 34 }
  for (let cols = 1; cols <= cap; cols++) {
    const rows = Math.ceil(cap / cols), cw = W / cols - 10, ch = H / rows - 10
    const font = Math.max(34, Math.min(46, Math.floor(ch / 5))), face = Math.floor(Math.min(cw * 0.9, ch - font * 1.3, 250))
    if (face > best.face) best = { cols, face, font }
  }
  return best
}
/** Everybody with their names, as large as w x h allows, for 1 to 80 people. */
export function Crowd({ people, w: W, h, bob = true }: { people: PublicPlayer[]; w: number; h: number; bob?: boolean }) {
  const { view } = useTv()
  const { cols, face, font } = crowdGrid(people.length, W, h), cell = Math.floor(W / cols - 10)
  return (
    <div className={s.crowd} style={{ gridTemplateColumns: `repeat(${Math.min(cols, people.length)}, ${cell}px)`, width: W, height: h }}>
      {people.map((p, i) => <div key={p.id} className={`${s.guest} ${w.pop}`} style={{ ['--d' as string]: `${Math.min(i, 40) * 35}ms` }}><span className={bob && i < 10 ? w.bob : undefined} style={{ lineHeight: 0, ['--d' as string]: `${-(i * 370) % 2600}ms` }}><Face p={p} size={face} teams={view!.teams} big={face > 130} /></span><Fit className={s.plate} max={font} min={24} w={cell} h={Math.round(font * 1.25)} lines={1}>{p.name}</Fit></div>)}
    </div>
  )
}

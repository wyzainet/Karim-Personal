'use client'
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { sceneTime, useBeat, useClient, useSecondsLeft, useTv } from '../live/useShow'
import { Face, Sign } from '../kit'
import { sound } from '../sound/sound'
import s from './tv.module.css'

/**
 * at(1700) starts an element's entrance 1.7 s into the scene. The delay is worked out once, when the element first appears,
 * so it is right for parts that mount late, and negative after a reload, which lands the animation where it should be.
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

/** Plays effects at fixed moments of a scene. Moments already past are skipped, so a reload never fires a burst of old sounds. */
export function useCues(cues: [number, () => void][], key = '') {
  const c = useClient()
  const { view } = useTv()
  const p = view!.phase
  useEffect(() => {
    if (p.pausedAt !== null) return
    const ts = cues.map(([ms, f]) => [p.startsAt + ms - c.now(), f] as const).filter(([ms]) => ms > -120).map(([ms, f]) => setTimeout(f, Math.max(0, ms)))
    return () => ts.forEach(clearTimeout)
  }, [p.id, p.startsAt, p.pausedAt, key]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** The question on its street sign. Long ones get smaller type so nothing is ever cut. */
export function Question({ top, children, size }: { top?: ReactNode; children: string; size?: number }) {
  const at = useStart()
  const n = children.length
  return <div className={`${s.qtop} ${s.slam}`} style={at(0)}><Sign top={top} style={{ fontSize: size ?? (n > 95 ? 54 : n > 62 ? 62 : 74), maxWidth: 1440 }}>{children}</Sign></div>
}

/** Seconds left, top right: a ring drawn by the browser and a number that beats. */
export function Clock() {
  const c = useClient()
  const { view } = useTv()
  const p = view!.phase
  const left = useSecondsLeft()
  const open = useBeat(p.opensAt - p.startsAt - 200)
  const last = left !== null && left <= 5 && left > 0
  useEffect(() => { if (open && last && p.pausedAt === null) sound.fx('tick', { pitch: (5 - left!) * 2 }) }, [left, last, open]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!open || p.endsAt === null || left === null) return null
  const t = sceneTime(p, c.now()) - (p.opensAt - p.startsAt), held = p.pausedAt !== null || (p.resumeAt !== null && c.now() < p.resumeAt)
  return (
    <div className={`${s.clock} ${s.pop}`} data-last={last} aria-label={`${left} seconds left`}>
      <svg viewBox="0 0 34 34"><circle key={`${p.startsAt}|${p.endsAt}|${held}`} cx="17" cy="17" r="15.9" pathLength={100} style={{ strokeWidth: 1.9, animationDuration: `${p.endsAt - p.opensAt}ms`, animationDelay: `${-t}ms`, animationPlayState: held ? 'paused' : 'running' }} /></svg>
      <b key={last ? left : 'x'}>{left}</b>
    </div>
  )
}

/** Everyone along the bottom edge; they hop up as their answer arrives. */
export function CrowdStrip({ who, label = true }: { who?: PublicPlayer[]; label?: boolean }) {
  const { view, live } = useTv()
  const people = who ?? view!.people
  const done = new Set<string>((live.answered as string[] | undefined) ?? view!.answered)
  const n = people.filter(p => done.has(p.id)).length
  const prev = useRef({ id: view!.phase.id, n })
  useEffect(() => {
    if (prev.current.id === view!.phase.id && n > prev.current.n) sound.fx('pop', { pitch: [0, 2, 4, 7, 9][n % 5]! + 12 * Math.floor((n % 15) / 5), gain: 0.6 })
    prev.current = { id: view!.phase.id, n }
  }, [n, view!.phase.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const w = Math.min(118, Math.floor(1780 / people.length))
  const left = people.length - n
  return (
    <>
      {label && n > 0 && <div className={s.waiting}>{left === 0 ? 'All in!' : left <= 3 ? `Waiting for ${people.filter(p => !done.has(p.id)).map(p => p.name).join(' and ')}` : `${n} of ${people.length} have answered`}</div>}
      <div className={s.strip}>{people.map(p => <div key={p.id} className={s.seat} data-in={done.has(p.id)}><Face p={p} size={w} teams={view!.teams} /></div>)}</div>
    </>
  )
}

const REACT = ['😂', '👏', '😱', '❤️', '🔥', '🙈']
/** Reactions float up both edges, away from the middle where people read. At most 24 at once. */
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
  return <>{list.map(r => { const p = view?.people.find(q => q.id === r.id); return <div key={r.k} className={s.react} style={{ left: r.x }}><span>{REACT[r.e]}</span>{p && <Face p={p} size={64} />}</div> })}</>
}

/** Bright paper confetti, drawn on one canvas. Falls behind text, stops by itself. */
export function Confetti({ n = 110, colors = ['#FFC93C', '#FF5D4D', '#6FC3FF', '#2EE6A8', '#FF86B3', '#FFFFFF'], x = 960, y = 520, rain }: { n?: number; colors?: string[]; x?: number; y?: number; rain?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current!, g = cv.getContext('2d')!
    const ps = Array.from({ length: n }, (_, i) => {
      const a = Math.random() * Math.PI * 2, v = 500 + Math.random() * 1100
      return { x: rain ? Math.random() * 1920 : x, y: rain ? -40 - Math.random() * 900 : y, vx: rain ? (Math.random() - 0.5) * 120 : Math.cos(a) * v, vy: rain ? 160 + Math.random() * 160 : Math.sin(a) * v - 620, r: Math.random() * 6, vr: (Math.random() - 0.5) * 9, w: 16 + Math.random() * 12, h: 10 + Math.random() * 8, c: colors[i % colors.length]!, f: Math.random() * 6 }
    })
    let raf = 0, last = performance.now()
    const t0 = last
    const draw = (t: number) => {
      const dt = Math.min(0.034, (t - last) / 1000); last = t
      g.clearRect(0, 0, 1920, 1080)
      let alive = 0
      for (const p of ps) {
        p.vx *= 1 - 1.6 * dt; p.vy += (rain ? 0 : 900) * dt; if (p.vy > 330) p.vy -= (p.vy - 330) * 3 * dt
        p.x += (p.vx + Math.sin(t / 300 + p.f) * 40) * dt; p.y += p.vy * dt; p.r += p.vr * dt
        if (p.y > 1130) continue
        alive++
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(t / 130 + p.f)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore()
      }
      if (alive && t - t0 < 12_000) raf = requestAnimationFrame(draw)
      else g.clearRect(0, 0, 1920, 1080)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} width={1920} height={1080} style={{ position: 'absolute', inset: 0, width: 1920, height: 1080, pointerEvents: 'none' }} />
}

/** Grid for a crowd of any size: changes only at a few sizes, so faces don't jump each time someone joins. */
export function crowdGrid(n: number, w: number, h: number): { cols: number; face: number; font: number } {
  const cap = [6, 12, 20, 30, 40, 60, 80].find(c => n <= c) ?? 80
  let best = { cols: 1, face: 0, font: 28 }
  for (let cols = 1; cols <= cap; cols++) {
    const rows = Math.ceil(cap / cols), cw = w / cols - 10, ch = h / rows - 14
    // name under the face: its size follows the face, never under 28 px
    const face = Math.floor(Math.min(cw * 0.86, ch / 1.4, (ch - 36) / 1.08, 250))
    if (face > best.face) best = { cols, face, font: Math.max(28, Math.min(40, Math.floor(face / 4.2))) }
  }
  return best
}
export function Crowd({ people, w, h, bob = true }: { people: PublicPlayer[]; w: number; h: number; bob?: boolean }) {
  const { view } = useTv()
  const { cols, face, font } = crowdGrid(people.length, w, h)
  return (
    <div className={s.crowd} style={{ gridTemplateColumns: `repeat(${cols}, ${Math.floor(w / cols - 10)}px)`, width: w, height: h }}>
      {people.map((p, i) => <div key={p.id} className={`${s.guest} ${s.pop}`} style={{ fontSize: font }}><span className={bob && i < 12 ? s.bob : undefined} style={{ ['--d' as string]: `${-(i * 370) % 2600}ms` }}><Face p={p} size={face} teams={view!.teams} big={face > 150} /></span><span>{p.name}</span></div>)}
    </div>
  )
}

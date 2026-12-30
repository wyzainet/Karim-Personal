'use client'
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { useClient } from '../live/useShow'
import { image, url, useArt, type Art } from './art'
import { canvas, flake, keep, seeded, soft } from './draw'
import { calm, powder, snowfall, type PuffOpts } from './flakes'
import s from './snow.module.css'

export type Place = 'square' | 'night' | 'wide' | 'stage' | 'facade_lit' | 'facade_dark' | 'chalet' | 'lake' | 'slope' | 'piste' | 'barn' | 'wall' | 'shelf' | 'peak'
/** Pictures that are open to the sky. */
const OUTDOORS = new Set<Place>(['square', 'night', 'wide', 'stage', 'facade_lit', 'facade_dark', 'lake', 'slope', 'piste', 'peak'])
const SKY: Partial<Record<Place, 'dusk' | 'late'>> = { wide: 'dusk', night: 'late', peak: 'late' }
interface Want { n: Place; dim: number; blur: boolean; snow: boolean }

const stars = (late: boolean) => keep(`stars|${late}`, () => { const c = canvas(960, 540), g = c.getContext('2d')!, R = seeded(12); for (let i = 0; i < (late ? 260 : 130); i++) { const y = R() ** 1.5 * (late ? 560 : 380), r = 0.8 + R() ** 3 * 2.6; g.globalAlpha = (0.35 + R() * 0.65) * (1 - y / (late ? 640 : 430)); g.drawImage(flake(5, false), R() * 960, y / 2, r * 1.5, r * 1.5) } return c })
export function Copy({ of, k, className, style }: { of: () => HTMLCanvasElement; k: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => { const c = ref.current!, src = of(); c.width = src.width; c.height = src.height; c.getContext('2d')!.drawImage(src, 0, 0) }, [k]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} className={className} style={style} aria-hidden />
}
function Picture({ n, blur, fresh }: { n: Place; blur: boolean; fresh: boolean }) {
  const here = useArt(n)
  if (!here) return null
  return (
    <div className={s.layer} data-new={fresh}>
      {SKY[n] && <><div className={s.sky} data-late={SKY[n] === 'late'} /><Copy k={SKY[n]!} of={() => stars(SKY[n] === 'late')} /></>}
      {n === 'peak' && <div className={s.moon} />}
      {blur ? <Copy k={n} of={() => soft(n)} /> : <img src={url(n)} alt="" draggable={false} decoding="sync" />}
    </div>
  )
}
function Pictures({ n, dim, blur, snow }: Want) {
  const key = `${n}|${blur}`
  const [stack, set] = useState<{ n: Place; blur: boolean; key: string; id: number }[]>([{ n, blur, key, id: 0 }])
  // the old picture stays until the new one has really arrived: never an empty stage
  const here = useArt(n)
  if (stack.at(-1)!.key !== key) set([...stack.filter(l => image(l.n)).slice(-1), { n, blur, key, id: stack.at(-1)!.id + 1 }])
  const top = stack.at(-1)!.id
  useEffect(() => { if (here && stack.length > 1) { const t = setTimeout(() => set(l => l.slice(-1)), 1000); return () => clearTimeout(t) } }, [top, here]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={s.place}>
      {stack.map(l => <Picture key={l.id} n={l.n} blur={l.blur} fresh={l.id > 0} />)}
      <div className={s.dark} style={{ opacity: dim }} />
      {snow && OUTDOORS.has(n) && <Snowfall far n={90} />}
    </div>
  )
}

// screens say which place they are in; one frame behind them keeps the picture, so it never blinks between two screens
let wants: { id: object; w: Want }[] = []
const subs = new Set<() => void>()
const tell = () => subs.forEach(f => f())
const Hosted = createContext(false)
/** The one place where backdrops are drawn. The TV frame has it already; games never need it. */
export function BackdropHost({ fallback = 'square', dim = 0, children }: { fallback?: Place; dim?: number; children?: ReactNode }) {
  const w = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f) } }, () => wants.at(-1)?.w ?? null, () => null)
  return <><Pictures {...(w ?? { n: fallback, dim, blur: false, snow: true })} /><Hosted.Provider value>{children}</Hosted.Provider></>
}
/** The place this screen happens in: a full-stage picture. Changing `n` fades slowly from one to the other, also between two screens. Outdoor places bring their own light snowfall (snow={false} turns it off). */
export function Backdrop({ n, dim = 0, blur = false, snow = true }: { n: Place; /** 0 to 1: how much darker, so that text in front is easy to read */ dim?: number; blur?: boolean; snow?: boolean }) {
  const hosted = useContext(Hosted), id = useRef({}).current
  useLayoutEffect(() => {
    if (!hosted) return
    const w = { n, dim, blur, snow }, i = wants.findIndex(x => x.id === id)
    wants = i < 0 ? [...wants, { id, w }] : wants.map(x => (x.id === id ? { id, w } : x)); tell()
  }, [hosted, n, dim, blur, snow, id])
  useLayoutEffect(() => () => { wants = wants.filter(x => x.id !== id); tell() }, [id])
  return hosted ? null : <Pictures n={n} dim={dim} blur={blur} snow={snow} />
}

/** Falling snow over the whole stage. `far`: only small flakes. Backdrops already have it; add one in front of the scene for a storm, never more. */
export function Snowfall({ n = 110, far = false }: { n?: number; far?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => snowfall(ref.current!, n, far), [n, far])
  return <canvas ref={ref} width={960} height={540} className={s.canvas} aria-hidden />
}

/** ms until a moment of the current scene; without a running show, counted from now. */
export function useUntil(): (at: number) => number {
  const c = useClient()
  return at => { const p = c?.get().view?.phase; return p ? p.startsAt + at - c.now() : at }
}
/** Powder snow thrown up where something heavy lands: x, y is the point on the ground, `at` the moment in ms from the start of the screen (leave it out to burst as soon as it appears). */
export function Puff({ at, x, y, power = 1, ...o }: { at?: number; x: number; y: number; power?: number } & PuffOpts) {
  const until = useUntil(), ref = useRef<HTMLCanvasElement>(null)
  const [on, set] = useState(at === undefined)
  useEffect(() => { if (at === undefined) return; const ms = until(at); if (ms < -250) return; const t = setTimeout(() => set(true), Math.max(0, ms)); return () => clearTimeout(t) }, [at]) // eslint-disable-line react-hooks/exhaustive-deps
  const W = Math.round((o.w ?? 200) + 760 * Math.min(1.6, power)), H = Math.round(520 * Math.min(1.6, power) + 140)
  useEffect(() => {
    if (!on) return
    const p = powder(ref.current!, W, H); p.burst(W / 2, H - 120, power, o)
    const t = setTimeout(() => set(false), 2300)
    return () => { p.stop(); clearTimeout(t) }
  }, [on]) // eslint-disable-line react-hooks/exhaustive-deps
  return on ? <canvas ref={ref} width={Math.round(W * 0.7)} height={Math.round(H * 0.7)} style={{ position: 'absolute', left: x - W / 2, top: y - H + 120, width: W, height: H, pointerEvents: 'none' }} aria-hidden /> : null
}
/** For screens with many small landings (votes, answers): const [layer, puff] = usePuffs(); put {layer} last in the scene and call puff(x, y, 0.4, { w: 90, n: 16 }). */
export function usePuffs(): [ReactNode, (x: number, y: number, power?: number, o?: PuffOpts) => void] {
  const ref = useRef<HTMLCanvasElement>(null), engine = useRef<ReturnType<typeof powder> | null>(null)
  useEffect(() => () => engine.current?.stop(), [])
  const puff = useRef((x: number, y: number, power?: number, o?: PuffOpts) => { if (!ref.current) return; engine.current ??= powder(ref.current, 1920, 1080); engine.current.burst(x, y, power, o) }).current
  return [<canvas key="puffs" ref={ref} width={1440} height={810} className={s.canvas} aria-hidden />, puff]
}

const spark = (k: number) => keep(`spark|${k}`, () => { const c = canvas(64, 64), g = c.getContext('2d')!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); (k ? [[0, 'rgba(255,236,170,.95)'], [0.35, 'rgba(255,170,60,.6)'], [1, 'rgba(255,90,10,0)']] as const : [[0, 'rgba(255,130,30,.7)'], [0.5, 'rgba(230,60,10,.34)'], [1, 'rgba(160,20,0,0)']] as const).forEach(([o, v]) => r.addColorStop(o, v)); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c })
/** The fire in the fireplace, with its glow on the room. Fits the "chalet" picture as it is; put it right after the Backdrop. */
export function Fire({ x = 640, y = 905, w = 300 }: { x?: number; y?: number; w?: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!, W = 240, k = W / w, L: { x: number; s: number; l: number; t: number; r: number; p: number; k: number }[] = []
    let raf = 0, last = performance.now(), turn = 0
    const step = (now: number) => {
      raf = requestAnimationFrame(step)
      if (turn++ % 2) return // thirty pictures a second are enough for a fire
      const dt = Math.min(0.1, (now - last) / 1000), t = now / 1000; last = now
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'lighter'
      if (L.length < 60) for (let i = 0; i < 2; i++) { const s = Math.random() * 2 - 1; L.push({ x: W * 0.8 + s * W * 0.34, s, l: 0.55 + Math.random() * 0.6 * (1.2 - Math.abs(s)), t: 0, r: W * (0.12 + Math.random() * 0.12), p: Math.random() * 9, k: Math.random() < 0.5 ? 1 : 0 }) }
      for (let i = L.length - 1; i >= 0; i--) {
        const p = L[i]!; p.t += dt; const u = p.t / p.l
        if (u >= 1) { L.splice(i, 1); continue }
        const Y = W * 1.08 - u * W * 0.78 * (1.15 - Math.abs(p.s) * 0.6), X = p.x - p.s * u * W * 0.2 + Math.sin(t * 7 + p.p + u * 5) * 9 * k * u, r = p.r * (1 - u * 0.72)
        g.globalAlpha = Math.min(1, u * 6) * (1 - u); g.drawImage(spark(p.k), X - r, Y - r * 1.7, r * 2, r * 3.4)
      }
      g.globalAlpha = 1
      if (calm() && L.length > 40) cancelAnimationFrame(raf)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [w])
  return <><canvas ref={ref} width={384} height={312} style={{ position: 'absolute', left: x - w * 0.8, top: y - w * 1.16, width: w * 1.6, height: w * 1.3, mixBlendMode: 'screen' }} aria-hidden /><div className={s.glow} style={{ position: 'absolute', left: x - 900, top: y - 940, width: 1800, height: 1800 }} /></>
}

'use client'
import { useRef, type CSSProperties, type ReactNode } from 'react'
import type { Stroke } from '@/engine/games/doodle/strokes'
import { Sprite, RED } from '../../snow'
import { canvas, keep, seeded } from '../../snow/draw'
import { Copy } from '../../snow/places'
import { Drawing } from './Drawing'
import s from './doodle.module.css'

/** Where the glass is in the picture of the frame, as parts of its width and height. */
const GLASS = { x: 0.118, y: 0.09, w: 0.764, h: 0.82 }
export const tall = (w: number) => Math.round((w * 914) / 800)

/** Frost on glass: ferns of ice growing in from the edges. `closed`: iced over completely, nobody can see in. */
const frost = (seed: number, small: boolean, closed: boolean) => keep(`frost|${seed}|${small}|${closed}`, () => {
  const [w, h] = small ? [250, 306] : [560, 686], c = canvas(w, h), g = c.getContext('2d')!, R = seeded(seed + 7)
  const q = g.createLinearGradient(0, 0, w * 0.4, h); q.addColorStop(0, '#e3eefb'); q.addColorStop(0.55, '#f4f8fd'); q.addColorStop(1, '#fbeedd'); g.fillStyle = q; g.fillRect(0, 0, w, h)
  const v = g.createRadialGradient(w / 2, h / 2, h * (closed ? 0.05 : 0.25), w / 2, h / 2, h * 0.74); v.addColorStop(0, `rgba(120,160,210,${closed ? 0.35 : 0})`); v.addColorStop(1, 'rgba(84,128,190,.62)'); g.fillStyle = v; g.fillRect(0, 0, w, h)
  g.lineCap = 'round'
  const fern = (x: number, y: number, a: number, l: number, k: number) => {
    if (l < 5) return
    for (let i = 0, n = 8; i < n; i++) {
      const X = x + (Math.cos(a) * l) / n, Y = y + (Math.sin(a) * l) / n
      g.strokeStyle = `rgba(255,255,255,${0.34 + 0.36 * (1 - i / n)})`; g.lineWidth = Math.max(0.7, k * (1 - i / n) * 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke()
      x = X; y = Y; a += (R() - 0.5) * 0.16
      if (k > 0.3) for (const z of [-1, 1]) fern(x, y, a + z * (0.75 + R() * 0.25), l * (0.34 * (1 - i / n) + 0.05), k * 0.48)
    }
  }
  const per = 2 * (w + h), m = Math.round(per / (small ? 46 : 74))
  for (let i = 0; i < m; i++) {
    const p = ((i + R() * 0.6) / m) * per, [x, y, a] = p < w ? [p, 0, Math.PI / 2] : p < w + h ? [w, p - w, Math.PI] : p < 2 * w + h ? [p - w - h, h, -Math.PI / 2] : [0, p - 2 * w - h, 0]
    fern(x!, y!, a! + (R() - 0.5) * 0.9, (0.09 + R() * 0.13) * h, 0.9)
  }
  if (closed) for (let i = 0; i < (small ? 26 : 44); i++) fern(R() * w, R() * h, R() * 6.3, (0.1 + R() * 0.16) * h, 0.9)
  return c
})
const Frost = ({ seed, w, closed = false }: { seed: number; w: number; closed?: boolean }) => <Copy k={`${seed % 4}|${w < 380}|${closed}`} of={() => frost(seed % 4, w < 380, closed)} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />

interface Spot { x?: number; y?: number; w: number; className?: string; style?: CSSProperties }
/** A wooden window with frosted glass, w wide. `warm`: the light is on inside and somebody looks out. `over`: what sits on top of the frame. */
export function Window({ x, y, w, seed = 0, warm, className, style, children, over }: Spot & { seed?: number; warm?: boolean; children?: ReactNode; over?: ReactNode }) {
  const h = tall(w)
  return (
    <div className={className} style={{ width: w, height: h, flex: 'none', ...(x === undefined && y === undefined ? { position: 'relative' } : { position: 'absolute', left: x, top: y }), ...style }}>
      <div className={s.shadow} />
      <div className={s.glass} data-warm={warm || undefined} style={{ left: w * GLASS.x, top: h * GLASS.y, width: w * GLASS.w, height: h * GLASS.h }}>
        {!warm && <Frost seed={seed} w={w} />}
        {children}
        <div className={s.glare} />
      </div>
      <Sprite n="frame" w={w} x={0} y={0} />
      {over}
    </div>
  )
}
/** The same window, iced over until `className` lets it melt. */
export const Ice = ({ w, seed = 1, className, style }: Spot & { seed?: number }) => <div className={className} style={{ position: 'absolute', inset: 0, ...style }}><Frost seed={seed} w={w} closed /></div>

export interface SketchProps extends Spot { id?: string; strokes?: Stroke[]; seed?: number; /** draws itself in this many ms, a mitten holding the pen */ ms?: number; from?: number; label?: string; ice?: ReactNode; /** drawings that come and go get a key, the window stays */ k?: string | number }
/** A drawing on the frosted glass. */
export function Sketch({ id, strokes, seed, ms, from = 0, label, ice, k, ...spot }: SketchProps) {
  const hand = useRef<HTMLSpanElement>(null), w = spot.w, h = tall(w), m = w * 0.28
  // the paper keeps a finger's width away from the frame
  const pad = { x: w * GLASS.w * 0.02, y: h * GLASS.h * 0.02 }
  const pen = (at: { x: number; y: number; down: boolean } | null) => {
    const e = hand.current
    if (!e) return
    if (!at) { e.dataset.gone = '1'; return }
    delete e.dataset.gone
    e.style.transform = `translate(${(w * GLASS.x + pad.x + at.x - m * 0.4).toFixed(1)}px,${(h * GLASS.y + pad.y + at.y - (at.down ? 0 : 14)).toFixed(1)}px)`
  }
  return (
    <Window {...spot} seed={seed} over={ms ? <span ref={hand} className={s.hand} data-gone="1"><Sprite n="mitten" w={m} tint={RED} style={{ transform: 'rotate(-24deg)', transformOrigin: '50% 4%' }} /></span> : undefined}>
      <div key={k} className={k !== undefined ? s.fresh : undefined} style={{ position: 'absolute', left: pad.x, right: pad.x, top: pad.y, bottom: pad.y }}><Drawing id={id} strokes={strokes} animateMs={ms} from={from} onPen={ms ? pen : undefined} label={label} /></div>
      {ice}
    </Window>
  )
}

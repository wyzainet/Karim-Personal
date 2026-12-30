'use client'
import { useContext, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { H, W, type Stroke } from '@/engine/games/doodle/strokes'
import { Ctx, sceneTime } from '../../live/useShow'
import { all, calm, fetchDrawing, page, peek, reel, roll, type Head } from './ink'

export interface DrawingProps {
  /** a finished drawing from the shelf; fetched once, then kept */
  id?: string
  /** or the strokes themselves */
  strokes?: Stroke[]
  /** draws it again line by line, in this many ms */
  animateMs?: number
  /** when that starts: ms from the start of the scene (outside a show: from when it appears) */
  from?: number
  /** called while it draws itself: where the pen is, in px inside the box; null when it is finished */
  onPen?: (at: { x: number; y: number; down: boolean } | null) => void
  /** what a screen reader says */
  label?: string
  className?: string
  style?: CSSProperties
}

/**
 * A guest's drawing on see-through paper. It fills its box (as large as 4:5 allows, in the middle), sharp on every screen.
 *   <div style={{ width: 400, height: 500 }}><Drawing id={note.id} /></div>
 * Works anywhere, also outside a running show. With animateMs it follows the scene's clock: a reload lands in the right place, a pause stops the pen.
 */
export function Drawing({ id, strokes, animateMs, from = 0, onPen, label = 'A drawing', className, style }: DrawingProps) {
  const box = useRef<HTMLDivElement>(null), ref = useRef<HTMLCanvasElement>(null)
  const show = useContext(Ctx), tell = useRef(onPen)
  tell.current = onPen
  const [got, setGot] = useState<{ id: string; s: Stroke[] } | null>(null)
  useEffect(() => {
    if (strokes || !id || peek(id)) return
    let on = true
    void fetchDrawing(id).then(s => { if (on) setGot({ id, s }) })
    return () => { on = false }
  }, [id, strokes])
  const s = strokes ?? peek(id) ?? (got?.id === id ? got?.s : undefined)
  useLayoutEffect(() => {
    const b = box.current, c = ref.current
    if (!b || !c || !s) return
    const born = performance.now(), film = animateMs && !calm() ? reel(s) : null
    let raf = 0, g: CanvasRenderingContext2D | null = null, head: Head = { i: 0, d: 0 }, k = 1, ox = 0, oy = 0
    const time = () => { const p = show?.get().view?.phase; return p ? sceneTime(p, show!.now()) : performance.now() - born }
    const size = () => {
      const w = Math.min(b.clientWidth, (b.clientHeight * W) / H), h = (w * H) / W
      if (w < 1) return
      k = w / W; ox = (b.clientWidth - w) / 2; oy = (b.clientHeight - h) / 2
      c.style.width = `${w}px`; c.style.height = `${h}px`
      // the TV stage may be stretched over a bigger screen
      const sharp = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, Math.min(2, window.innerWidth / 1920)))
      g = page(c, w * sharp, h * sharp); head = { i: 0, d: 0 }
      if (!film) all(g, s)
    }
    const frame = () => {
      raf = 0
      if (!film || !g) return
      const t = (time() - from) / animateMs!
      if (t >= 1) { const q = page(c, c.width, c.height); all(q, s); tell.current?.(null); return }
      if (t > 0) { const at = roll(g, film, head, t); if (at) tell.current?.({ x: ox + at.x * k, y: oy + at.y * k, down: at.down }) }
      raf = requestAnimationFrame(frame)
    }
    const go = () => { size(); if (film && !raf) raf = requestAnimationFrame(frame) }
    go()
    const ro = new ResizeObserver(() => { const w = Math.min(b.clientWidth, (b.clientHeight * W) / H); if (Math.abs(parseFloat(c.style.width || '0') - w) > 0.5) go() })
    ro.observe(b)
    return () => { ro.disconnect(); cancelAnimationFrame(raf) }
  }, [s, animateMs, from, show])
  return <div ref={box} className={className} style={{ position: 'relative', width: '100%', height: '100%', display: 'grid', placeItems: 'center', overflow: 'hidden', ...style }} role="img" aria-label={label}><canvas ref={ref} style={{ display: 'block', gridArea: '1 / 1' }} /></div>
}

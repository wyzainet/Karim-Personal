'use client'
import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { BRUSH, COLOR_NAMES, COLORS, H, thin, W, type Stroke } from '@/engine/games/doodle/strokes'
import { Btn } from '../../kit'
import { Sheet } from '../../phone/parts'
import { draftOf, recover, touched } from './draft'
import { all, ink, page } from './ink'
import s from './pad.module.css'

/** Where the colours go: under the paper when eight big ones fit next to each other, otherwise beside it, in one or two columns. Whatever leaves the largest paper. */
type Plan = { side: 'under' | 'one' | 'two'; w: number; h: number }
function plan(w: number, h: number): Plan {
  const fit = (side: Plan['side'], a: number, b: number): Plan => { const x = Math.floor(Math.min(a, (b * W) / H)); return { side, w: x, h: Math.round((x * H) / W) } }
  const list = [fit('two', w - 106, h)]
  if (h >= 8 * 46) list.push(fit('one', w - 56, h))
  if (w >= 8 * 44) list.push(fit('under', w, h - 58))
  return list.reduce((a, b) => (b.w > a.w ? b : a))
}

/**
 * The paper. One finger draws (the first one down wins, a palm changes nothing), the line follows at once because only its newest bit is painted,
 * and everything is kept in paper units, so turning the phone or a sliding address bar never moves the drawing.
 */
export function Pad({ id, over, busy, reloaded, onDone }: { id: string; /** time is up */ over: boolean; /** the last lines are on their way to the show */ busy: boolean; /** the show already has something of this drawing: fetch it back */ reloaded: boolean; onDone: () => void }) {
  const d = draftOf(id), locked = over || busy
  const area = useRef<HTMLDivElement>(null), ref = useRef<HTMLCanvasElement>(null), g = useRef<CanvasRenderingContext2D | null>(null)
  const [, paint] = useReducer((x: number) => x + 1, 0)
  const [lay, setLay] = useState<Plan | null>(null)
  const [sure, setSure] = useState(false)
  const pen = useRef<{ id: number; s: Stroke; last: number } | null>(null)

  const redraw = useCallback(() => {
    const c = ref.current
    if (!c || !lay) return
    const k = Math.min(3, window.devicePixelRatio || 1)
    g.current = page(c, lay.w * k, lay.h * k)
    all(g.current, d.s)
  }, [lay, d])
  useLayoutEffect(() => {
    const a = area.current!
    const f = () => { const p = plan(a.clientWidth, a.clientHeight); if (p.w > 40) setLay(o => (o && o.side === p.side && o.w === p.w ? o : p)) }
    f()
    const ro = new ResizeObserver(f)
    ro.observe(a)
    return () => ro.disconnect()
  }, [])
  useLayoutEffect(redraw, [redraw])
  useEffect(() => {
    if (reloaded) void recover(d, () => { redraw(); paint() })
    // some phones empty their canvases while the page is in the background
    const f = () => { if (document.visibilityState === 'visible') redraw() }
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [d, redraw, reloaded])
  // older phones scroll or open the magnifier unless told not to
  useEffect(() => {
    const c = ref.current!, no = (e: TouchEvent) => { if (e.cancelable) e.preventDefault() }
    c.addEventListener('touchstart', no, { passive: false }); c.addEventListener('touchmove', no, { passive: false })
    return () => { c.removeEventListener('touchstart', no); c.removeEventListener('touchmove', no) }
  }, [])

  const spot = (box: DOMRect, e: { clientX: number; clientY: number }): [number, number] => [clamp(((e.clientX - box.left) / box.width) * W, W), clamp(((e.clientY - box.top) / box.height) * H, H)]
  const end = useCallback(() => {
    const p = pen.current
    if (!p) return
    pen.current = null
    if (g.current && p.s.p.length > 3) ink(g.current, p.s, p.s.p.length / 3)
    p.s.p = thin(p.s.p, 0.7) // a finished line never gets heavier again, so saving stays quick on an old phone
    touched(d); paint()
  }, [d])
  useEffect(() => { if (locked) end() }, [locked, end])
  useEffect(() => () => end(), [end])
  const down = (e: React.PointerEvent) => {
    if (locked || pen.current || !g.current || (e.pointerType === 'mouse' && e.button !== 0)) return
    try { e.currentTarget.setPointerCapture(e.pointerId) } catch { /* the finger is gone already */ }
    const box = ref.current!.getBoundingClientRect(), [x, y] = spot(box, e), now = performance.now()
    if (!d.s.length && !d.before) d.t0 = now
    const stroke: Stroke = { c: d.c, b: d.b, t: Math.max(0, Math.round(now - d.t0)), p: [x, y, 0] }
    d.s.push(stroke); d.before = null
    pen.current = { id: e.pointerId, s: stroke, last: e.timeStamp }
    ink(g.current, stroke); touched(d); paint()
  }
  const move = (e: React.PointerEvent) => {
    const p = pen.current
    if (!p || p.id !== e.pointerId || !g.current) return
    const n = e.nativeEvent, steps = n.getCoalescedEvents?.() ?? [], had = p.s.p.length / 3
    // measured anew every time: an address bar that slides away moves the paper under the finger
    const box = ref.current!.getBoundingClientRect()
    for (const q of steps.length ? steps : [n]) {
      const [x, y] = spot(box, q), k = p.s.p.length
      if (Math.hypot(x - p.s.p[k - 3]!, y - p.s.p[k - 2]!) < 2.5) continue
      p.s.p.push(x, y, Math.max(0, q.timeStamp - p.last)); p.last = q.timeStamp
    }
    if (p.s.p.length / 3 > had) { ink(g.current, p.s, had, true); d.v++ }
  }
  const up = (e: React.PointerEvent) => { if (pen.current?.id === e.pointerId) end() }
  const undo = () => { if (d.s.length) d.s.pop(); else if (d.before) { d.s = d.before; d.before = null } else return; touched(d); redraw(); paint(); navigator.vibrate?.(8) }
  const wipe = () => { d.before = d.s; d.s = []; touched(d); setSure(false); redraw(); paint() }
  const none = !d.s.length

  const colours = (
    <div className={s.colours} data-side={lay?.side} role="radiogroup" aria-label="Colours" style={lay && lay.side !== 'under' ? { height: lay.side === 'one' ? Math.max(lay.h, 8 * 46) : undefined } : undefined}>
      {COLORS.map((c, i) => <button key={c} type="button" role="radio" aria-checked={d.c === i} aria-label={COLOR_NAMES[i]} disabled={locked} onClick={() => { d.c = i; paint() }}><i style={{ background: c }} /></button>)}
    </div>
  )
  return (
    <div className={s.pad}>
      <div ref={area} className={s.area} data-side={lay?.side}>
        <div className={s.paper} style={lay ? { width: lay.w, height: lay.h } : undefined}>
          <canvas ref={ref} aria-label="Your paper. Draw with one finger." onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onLostPointerCapture={up} onContextMenu={e => e.preventDefault()} />
          {none && !locked && <span className={s.hint} aria-hidden>Draw here with your finger</span>}
          {over && <span className={s.over}>Pens down!</span>}
        </div>
        {colours}
      </div>
      <div className={s.tools}>
        {BRUSH.map((w, i) => <button key={w} type="button" aria-pressed={d.b === i} aria-label={i ? 'Thick pen' : 'Thin pen'} disabled={locked} onClick={() => { d.b = i; paint() }}><i style={{ width: i ? 27 : 11, height: i ? 27 : 11, background: COLORS[d.c] }} /></button>)}
        <button type="button" aria-label="Undo" disabled={locked || (none && !d.before)} onClick={undo}><svg viewBox="0 0 32 32" width="30" aria-hidden><path d="M12 6 5 13l7 7M6 13h13a7 7 0 0 1 0 14h-6" /></svg></button>
        <button type="button" aria-label="Start again" disabled={locked || none} onClick={() => setSure(true)}><svg viewBox="0 0 32 32" width="30" aria-hidden><path d="M5 9h22M12 9V5h8v4M8 9l1.6 18h12.8L24 9M13.4 14l.6 8M18.6 14l-.6 8" /></svg></button>
        <Btn kind="main" className={s.done} disabled={locked || none} onClick={onDone}>{busy ? 'Saving…' : "I'm done"}</Btn>
      </div>
      {sure && <Sheet title="Start again?" onClose={() => setSure(false)}><div className={s.sure}><p>Your drawing goes in the bin. Undo brings it back.</p><Btn kind="main" onClick={wipe}>Yes, clean paper</Btn><Btn kind="soft" onClick={() => setSure(false)}>No, I love it</Btn></div></Sheet>}
    </div>
  )
}
/** A line may leave the paper a little, so nothing sticks to the edge. */
const clamp = (v: number, max: number) => Math.max(-60, Math.min(max + 60, v))

'use client'
import { useEffect, useRef } from 'react'
import { FireworksEngine, type BurstEvent, type ShowKind } from './fireworks'

/**
 * Fills its nearest positioned parent. Put it inside <Rooftop sky={…}> so the string lights and the wall stay in front of it.
 * `show` starts that show when it changes; null lets the sky go quiet and stops all work.
 */
export function Fireworks({ show, onBurst, engineRef }: { show: ShowKind | null; onBurst?: (e: BurstEvent) => void; engineRef?: { current: FireworksEngine | null } }) {
  const canvas = useRef<HTMLCanvasElement>(null), engine = useRef<FireworksEngine>(null), told = useRef(onBurst)
  useEffect(() => { told.current = onBurst }, [onBurst])
  useEffect(() => {
    const el = canvas.current!, e = new FireworksEngine(el); engine.current = e; if (engineRef) engineRef.current = e
    e.onBurst = (b) => told.current?.(b)
    const calm = matchMedia('(prefers-reduced-motion: reduce)'), set = () => { e.gentle = calm.matches }; set(); calm.addEventListener('change', set)
    const size = new ResizeObserver(() => e.resize()); size.observe(el)
    return () => { size.disconnect(); calm.removeEventListener('change', set); e.dispose(); engine.current = null; if (engineRef) engineRef.current = null }
  }, [engineRef])
  useEffect(() => { if (show) engine.current?.show(show); else engine.current?.stop() }, [show])
  return <canvas ref={canvas} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', pointerEvents: 'none' }} />
}

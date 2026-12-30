'use client'
import '@fontsource/gloock/latin-400.css'
import { useEffect, useRef } from 'react'
import { Engine } from './sky/engine'
import { useScore } from './useScore'
import { Words } from './words'
import s from './midnight.module.css'

export interface MidnightProps {
  /** the show's clock */ now: () => number
  /** when midnight is, on that clock */ midnightAt: number
  /** no sound */ quiet?: boolean
  /** for photos and tests: hold this quality (0.3 to 1) */ quality?: number
}

/**
 * From hours before midnight until the family goes home: a village in the snow whose windows light up as midnight comes closer,
 * one timer in the middle, and then the fireworks. Stands on the TV's 1920 x 1080 stage; the picture reaches past it to the edges of any screen.
 */
export function MidnightScene({ now, midnightAt, quiet, quality }: MidnightProps) {
  const root = useRef<HTMLDivElement>(null), sky = useRef<HTMLDivElement>(null), words = useRef<HTMLDivElement>(null), clock = useRef(now)
  useEffect(() => { clock.current = now }, [now])
  const boom = useScore(now, midnightAt, quiet)
  useEffect(() => {
    const stage = root.current!, host = sky.current!, read = () => clock.current()
    /** The stage is scaled to fit the screen; the sky is as large as the screen itself. */
    const cover = () => { const k = stage.getBoundingClientRect().width / 1920 || 1, w = Math.max(1920, innerWidth / k), h = Math.max(1080, innerHeight / k); Object.assign(host.style, { width: `${w}px`, height: `${h}px`, left: `${(1920 - w) / 2}px`, top: `${(1080 - h) / 2}px` }); return k }
    const k = cover(), soon = () => requestAnimationFrame(cover); addEventListener('resize', soon)
    const engine = new Engine(host, { now: read, midnightAt, quality, onBoom: (b) => boom.current?.(b) })
    const text = new Words(words.current!, { now: read, midnightAt, sharp: Math.min(2, k * (devicePixelRatio || 1)), onDots: (d) => engine.write(d) })
    if (process.env.NODE_ENV !== 'production') (window as unknown as { midnight?: Engine }).midnight = engine
    return () => { removeEventListener('resize', soon); text.dispose(); engine.dispose() }
  }, [midnightAt, quality, boom])
  return (
    <div ref={root} className={s.scene}>
      <div ref={sky} className={s.sky} />
      <div ref={words} className={s.words} aria-hidden />
      <div className={s.close} aria-hidden>{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} />)}</div>
    </div>
  )
}

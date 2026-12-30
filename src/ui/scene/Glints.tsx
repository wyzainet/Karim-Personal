'use client'
import { useEffect, useRef } from 'react'
import { GLINTS, SEA_BOTTOM } from './places'
import { HORIZON, STAGE_H, STAGE_W, seeded, type Level } from './stage'
import css from './scene.module.css'

const K = 2, W = STAGE_W / K, H = Math.round((SEA_BOTTOM - HORIZON) / K)

/** Light catching the waves: a half-size canvas over the water only, redrawn 15 times a second with a few dozen short dashes. */
export function Glints({ level }: { level: Level }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d'); if (!g) return
    const r = seeded(level + 40), list = GLINTS[level]!, n = list.length / 4
    const own = Array.from({ length: n }, (_, i) => {
      const x = list[i * 4]! / K, y = (list[i * 4 + 1]! - HORIZON) / K, near = Math.min(1, y / 90)
      return { x, y, w: (2 + 7 * near) * (.6 + r() * .9), h: .7 + 1.0 * near, a: list[i * 4 + 2]! / 100, c: `#${list[i * 4 + 3]!.toString(16).padStart(6, '0')}`, s: .8 + r() * 1.5, p: r() * 6.283, d: (r() - .5) * 5 }
    })
    const draw = (t: number) => {
      g.clearRect(0, 0, W, H)
      for (const o of own) { const v = Math.sin(t * o.s + o.p); if (v < .35) continue; const k = (v - .35) / .65; g.globalAlpha = Math.min(1, o.a * k * k); g.fillStyle = o.c; g.fillRect(o.x + o.d * v - o.w / 2, o.y, o.w, o.h) }
    }
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { draw(3); return }
    const t0 = performance.now(), id = setInterval(() => { if (!document.hidden) draw((performance.now() - t0) / 1000) }, 66)
    return () => clearInterval(id)
  }, [level])
  return <canvas ref={ref} width={W} height={H} aria-hidden className={css.water} style={{ top: `${HORIZON / STAGE_H * 100}%`, height: `${(SEA_BOTTOM - HORIZON) / STAGE_H * 100}%` }} />
}

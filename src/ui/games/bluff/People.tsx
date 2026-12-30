import type { CSSProperties } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { Face } from '../../kit/Face'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { useStart } from '../../tv/parts'
import type { Cell } from './ice'
import s from './bluff.module.css'

/** Everybody who chose this slab hops onto it. When it breaks (`crack`), they fall into the water and stay there, bobbing. */
export function People({ ids, cell, crack }: { ids: string[]; cell: Cell; crack?: number }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople()
  const wet = useBeat((crack ?? 1e9) - 300)
  const all = ids.map(who).filter((p): p is PublicPlayer => !!p), f = cell.face, room = Math.floor((cell.w - 60 - f) / (f * 0.46)) + 1
  const shown = all.slice(0, all.length > room ? room - 1 : room), more = all.length - shown.length, n = shown.length + (more ? 1 : 0)
  if (!n) return null
  const feet = cell.h - 8 - cell.slab - f + 16
  const wide = Math.min(f * 0.9, (cell.w - 60 - f) / Math.max(1, n - 1))
  // in the water they squeeze into the left half, in two rows when there are many, up to their chins
  const per = n > 5 ? Math.ceil(n / 2) : n, gap = Math.min(f * 0.9, ((cell.h < 200 ? 330 : 396) - f) / Math.max(1, per - 1)), sea = cell.h * 0.85, low = sea - f * 0.78
  const spot = (i: number) => {
    const x = cell.w / 2 + (i - (n - 1) / 2) * wide - f / 2, row = n > per ? (i < per ? 0 : 1) : 1, k = i % per
    return { x, fx: 44 + k * gap + (row ? 0 : gap * 0.4) - x, fy: low - (row ? 0 : f * 0.46) - feet }
  }
  return (
    <>
    <div style={{ position: 'absolute', inset: 0, clipPath: wet ? `inset(-900px -200px ${Math.round(cell.h - sea)}px -200px)` : undefined }}><div className={wet ? s.swim : undefined} style={{ position: 'absolute', inset: 0 }}>
      {Array.from({ length: n }, (_, i) => {
        const { x, fx, fy } = spot(i), p = shown[i]
        return (
          <div key={p?.id ?? 'more'} className={s.stand} style={{ ...at(350 + ((i * 7) % n) * Math.min(110, 1050 / n)), left: x, top: feet, width: f, height: f, ['--hx' as string]: `${(i % 3 - 1) * 200}px` }}>
            <span className={crack === undefined ? undefined : s.fall} style={{ ...(crack === undefined ? {} : at(crack + (i % 5) * 45)), ['--fx']: `${Math.round(fx)}px`, ['--fy']: `${Math.round(fy)}px`, ['--rot']: `${[-24, 18, -12, 28, 14][i % 5]}deg`, display: 'block', lineHeight: 0 } as CSSProperties}>
              {p ? <Face p={p} size={f} teams={view!.teams} mood={wet ? 'wow' : 'happy'} /> : <b className={s.more} style={{ width: f, height: f, fontSize: f * 0.36 }}>+{more}</b>}
            </span>
          </div>
        )
      })}
    </div></div>
    {crack !== undefined && <svg className={s.lip} style={{ ...at(crack + 480), top: sea - f * 0.2, height: f * 0.24 }} viewBox="0 0 900 24" preserveAspectRatio="none" aria-hidden><path d="M34 8Q80 -4 130 7T230 7T330 7T430 7T530 7T630 7T730 7T862 8L850 24H46Z" fill="#0f3266" /><path d="M34 8Q80 -4 130 7T230 7T330 7T430 7T530 7T630 7T730 7T862 8" fill="none" stroke="#6d9fd6" strokeWidth="4" vectorEffect="non-scaling-stroke" /></svg>}
    </>
  )
}

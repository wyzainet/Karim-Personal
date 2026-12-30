'use client'
/** Small things the screens between the games share. */
import { useEffect, useMemo, useState } from 'react'
import QRCode from 'qrcode'
import type { PublicPlayer } from '@/engine/types'
import { Face } from '../kit/Face'
import { useTv } from '../live/useShow'
import { Board, hatFor, Sprite } from '../snow'
import w from '../snow/snow.module.css'
import { useStart } from './parts'
import s from './frames.module.css'

/** A square code drawn as one path, so it stays razor sharp at any size. */
export function Qr({ url, size = 560 }: { url: string; size?: number }) {
  const { path, n } = useMemo(() => {
    const m = QRCode.create(url, { errorCorrectionLevel: 'M' }).modules
    let d = ''
    for (let y = 0; y < m.size; y++) for (let x = 0; x < m.size; x++) if (m.get(y, x)) d += `M${x} ${y}h1v1h-1z`
    return { path: d, n: m.size }
  }, [url])
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} shapeRendering="crispEdges" role="img" aria-label={`Scan to join at ${url}`}><rect x="-2" y="-2" width={n + 4} height={n + 4} fill="#fffaf0" /><path d={path} fill="#10182f" /></svg>
}
export const useOrigin = () => { const [o, set] = useState(''); useEffect(() => set(location.origin), []); return o }

/** A small code for anyone who arrives in the middle of the show. 470 x 170. */
export function Late({ x = 1424, y = 884 }: { x?: number; y?: number }) {
  const { view } = useTv(), origin = useOrigin(), at = useStart()
  if (!origin) return null
  return (
    <Board kind="plank" className={w.up} style={at(1200)} x={x} y={y} w={470} h={190} fit={false} pad={18}>
      <span className={s.late}>Just arrived?<br />Scan me, or<br />type {view!.code}</span>
      <span className={s.lateqr}><Qr url={`${origin}/?c=${view!.code}`} size={124} /></span>
    </Board>
  )
}

/** The whole family behind drifts of snow along the bottom, hats on: one row for a few, three for sixty. They pop up from `from` ms. */
export function Choir({ people, from = 0, bottom = 0 }: { people: PublicPlayer[]; from?: number; bottom?: number }) {
  const at = useStart()
  const { view } = useTv()
  const n = people.length, rows = n <= 13 ? 1 : n <= 32 ? 2 : 3, size = [190, 146, 112][rows - 1]!, per = Math.ceil(n / rows), rise = size * 1.12
  return (
    <div className={s.choir} style={{ bottom }}>
      {Array.from({ length: rows }, (_, k) => {
        const r = rows - 1 - k, mine = people.slice(k * per, (k + 1) * per), step = Math.min(size * 1.12, (1860 - size) / Math.max(1, mine.length - 1)), x0 = 960 - (step * (mine.length - 1) + size) / 2
        return (
          <div key={k} className={s.choirRow}>
            {mine.map((p, i) => <span key={p.id} className={w.up} style={{ ...at(from + (k * per + i) * (900 / Math.max(12, n)) + ((i * 7) % 5) * 60), ['--h' as string]: '320px', position: 'absolute', left: x0 + i * step, bottom: 152 + r * rise, lineHeight: 0 }}><span className={s.hop} style={{ ['--d' as string]: `${-((i * 310 + k * 700) % 5200)}ms` }}><Face p={p} size={size} teams={view!.teams} hat={hatFor(k * per + i)} /></span></span>)}
            <Sprite n="bank" w={2000} x={-40} style={{ top: 'auto', bottom: r * rise - 270 }} />
          </div>
        )
      })}
    </div>
  )
}

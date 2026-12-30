import { useEffect, useRef } from 'react'
import { useTv } from '../../live/useShow'
import { Board, TeamScarf, usePuffs } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { useStart } from '../../tv/parts'
import s from './bluff.module.css'

const HEAP = 8
/** A red herring. What else would a lie be? */
export const Fish = ({ w }: { w: number }) => (
  <svg viewBox="0 0 120 70" width={w} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
    <ellipse cx="62" cy="66" rx="42" ry="5" fill="rgba(5,9,28,.4)" />
    <path d="M30 36L4 14Q12 36 4 58Z" fill="#a52a22" /><path d="M24 36Q48 6 82 12Q108 16 116 36Q108 56 82 60Q48 64 24 36Z" fill="#c23a2e" /><path d="M50 16Q64 2 82 12L72 18Z" fill="#a52a22" />
    <path d="M30 40Q58 62 112 44Q100 56 82 60Q48 64 30 40Z" fill="#e98a72" /><path d="M56 15Q48 36 56 58L64 60Q56 36 64 12Z" fill="#ffc24d" /><path d="M74 27q6 4 0 9M84 40q6 4 0 9" fill="none" stroke="#8a2018" strokeWidth="3" strokeLinecap="round" />
    <circle cx="98" cy="30" r="8.5" fill="#fff6e6" /><circle cx="100" cy="30" r="4.4" fill="#17223f" /><path d="M116 38q-9 5-15 3" fill="none" stroke="#7a1c14" strokeWidth="3.4" strokeLinecap="round" />
  </svg>
)

/** A hole in the ice for every team. Each idea jumps out as a fish and lands on the heap. */
export function Holes({ caught, choosing }: { caught: number[]; /** the teams that still choose; the others are ready */ choosing?: number[] }) {
  const { view } = useTv()
  const at = useStart()
  const teams = view!.teams, col = 1820 / teams.length, w = Math.min(350, col - 30), fish = Math.min(96, w * 0.32), step = fish * 0.72
  const before = useRef(caught)
  const [layer, puff] = usePuffs()
  const cx = (t: number) => 50 + col * (t + 0.5), y = 604
  useEffect(() => {
    caught.forEach((n, t) => {
      if (n <= (before.current[t] ?? 0) || choosing) return
      sound.fx('whoosh', { gain: 0.35, pitch: 7 })
      puff(cx(t), y + 30, 0.5, { w: 120, n: 22 })
      setTimeout(() => sound.fx('stamp', { gain: 0.4, pitch: 5 + (n % 4) }), 800)
    })
    before.current = caught
  }, [caught.join()]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      {teams.map((team, t) => {
        const n = Math.min(HEAP, caught[t]!), busy = choosing?.includes(t)
        return (
          <div key={t} className={choosing ? undefined : snow.up} style={{ ...at(700 + t * 120), position: 'absolute', left: cx(t) - w / 2, top: y - 50, width: w, height: 300 }}>
            <svg viewBox="-150 -60 300 120" style={{ position: 'absolute', left: w * 0.04, top: 0, width: w * 0.92, height: w * 0.37, overflow: 'visible' }} aria-hidden>
              <path d="M-140 4L-104 -34L-38 -48L30 -44L96 -38L138 -6L118 30L52 46L-30 48L-108 34Z" fill="#dcebfb" /><path d="M-140 4L-108 34L-30 48L52 46L118 30L138 -6L140 6L120 42L54 58L-30 60L-110 46Z" fill="#8fb1da" />
              <path d="M-122 4L-94 -25L-34 -37L28 -34L88 -28L120 -4L102 21L46 34L-28 36L-94 25Z" fill="#071534" />
              {[0, 1].map(i => <ellipse key={i} className={s.ripple} style={{ ['--d' as string]: `${-t * 700 - i * 1800}ms` }} cx="0" cy="2" rx="88" ry="24" fill="none" stroke="#7fb0e0" strokeWidth="4" />)}
            </svg>
            {Array.from({ length: n }, (_, i) => {
              const row = i < 4 ? 0 : 1, inRow = row ? n - 4 : Math.min(4, n), x = w / 2 - fish / 2 + ((i % 4) - (inRow - 1) / 2) * step, dy = 96 + row * 30 + (i % 2) * 6
              return <div key={i} className={choosing ? undefined : s.leap} style={{ position: 'absolute', left: x, top: dy, ['--fx' as string]: `${w / 2 - fish / 2 - x}px`, ['--fy' as string]: `${-dy + 20}px` }}><span className={busy ? s.flop : undefined} style={{ display: 'block', ['--d' as string]: `${-((i * 370 + t * 130) % 900)}ms`, rotate: `${[-7, 5, -3, 8, 6, -8, 4, -5][i]}deg` }}><Fish w={fish} /></span></div>
            })}
            <TeamScarf team={team} w={w} x={0} y={196} />
            {choosing && !busy && <Board kind="tag" className={snow.pop} style={at(900 + t * 90)} x={w / 2 - (caught[t] ? 95 : 130)} y={64} w={caught[t] ? 190 : 260} h={88} size={48}>{caught[t] ? 'Ready' : 'No idea'}</Board>}
          </div>
        )
      })}
      {layer}
    </>
  )
}

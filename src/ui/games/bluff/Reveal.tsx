import type { CSSProperties } from 'react'
import { useBeat, useTv } from '../../live/useShow'
import { Board, Puff } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound, tone } from '../../sound'
import { music, useCues, useStart } from '../../tv/parts'
import { capitals, cells, pickSpots, type Caps, type Cell } from './ice'
import { People } from './People'
import { Culprit } from './Culprit'
import { BREAK, Breaking, Slab, wordRoom } from './Slab'
import { Truth } from './Truth'
import { Fact, type BluffTv, type TvOption } from './Tv'
import s from './bluff.module.css'

/** The recording of breaking ice splashes this long after it starts. */
const SPLASH = 380
/** The golden slab needs this long to get to the middle. */
const MOVE = 560

/**
 * Everyone climbs onto the slab they chose. Then the ice breaks, the empty slabs first and the best lie last,
 * until one is still there. When what cracks comes from the plan the engine made.
 */
export function Reveal({ d }: { d: BluffTv }) {
  const { view } = useTv()
  const at = useStart()
  const { cracks, truthAt } = d.plan, n = d.options.length
  const spots = pickSpots(n), grid = cells(n), truth = d.options.findIndex(o => o.truth)
  const crackAt = (o: TvOption) => cracks.find(c => c.ids.includes(o.id))?.at ?? 1e9
  const picked = d.options.reduce((k, o) => k + o.picked.length, 0), full = cracks.filter(c => d.options.some(o => c.ids.includes(o.id) && o.picked.length))
  const most = Math.max(1, ...d.options.filter(o => o.teams.length).map(o => o.picked.length))
  const caps = capitals(d.options.map(o => o.text), ...wordRoom(spots[0]!.w, grid[0]!.slab), 70)
  const moving = useBeat(truthAt - MOVE), found = useBeat(truthAt)
  useCues([
    [0, () => { music('suspense'); sound.fx('whoosh') }],
    ...Array.from({ length: Math.min(12, picked) }, (_, i) => [900 + (i * 1300) / Math.min(12, picked), () => sound.fx('pop', { pitch: tone(i), gain: 0.7 })] as [number, () => void]),
    ...cracks.flatMap(c => [
      [c.at, () => sound.fx('snap')] as [number, () => void], [c.at + BREAK - SPLASH, () => sound.fx('icecrack')] as [number, () => void],
      ...(full.includes(c) ? [[c.at + BREAK - 60, () => sound.fx('slideDown', { gain: 0.5 })], [c.at + SHAME, () => sound.fx('boing')], [c.at + SHAME + 180, () => sound.fx('scarf', { gain: 0.7 })]] as [number, () => void][] : []),
    ]),
    ...(full.length && full.at(-1)!.at > 4000 ? [[full.at(-1)!.at - 2200, () => sound.fx('drumroll')] as [number, () => void]] : []),
    ...(full.length ? [[full.at(-1)!.at + PROUD + 250, () => { sound.fx('stamp'); sound.fx('laugh') }] as [number, () => void]] : []),
    [truthAt - MOVE, () => sound.fx('whoosh')],
  ])
  return (
    <>
      <Fact d={d} still key={found ? 'told' : 'open'} answer={found ? d.options[truth]!.text : undefined} />
      {!moving && <div className={snow.drop} style={{ ...at(300), position: 'absolute', left: 1484, top: 130 }}><Board kind="plank" w={400} h={190} size={60} lines={2}>Only the truth will hold</Board></div>}
      {d.options.map((o, i) => (o.truth && moving ? null : (
        <Place key={o.id} o={o} i={i} cell={grid[i]!} from={spots[i]!} caps={caps[i]!} crack={crackAt(o)} gone={truthAt - MOVE - 200} best={o.teams.length > 0 && o.picked.length === most ? (full.at(-1)?.at ?? 0) + PROUD : undefined} />
      )))}
      {moving && <Truth d={d} i={truth} from={grid[truth]!} caps={caps[truth]!} most={most} at0={truthAt} move={MOVE} teams={view!.teams} />}
    </>
  )
}
/** From the first crack until we hear whose lie it was. */
const SHAME = BREAK + 450
/** … and until we hear that it was the best one. */
const PROUD = SHAME + 800

/** One slab with its people, and the water under it. */
function Place({ o, i, cell, from, caps, crack, gone, best }: { o: TvOption; i: number; cell: Cell; from: { x: number; y: number; h: number }; caps: Caps; crack: number; gone: number; best?: number }) {
  const at = useStart()
  const top = cell.h - 8 - cell.slab, breaks = crack < 1e8
  // the slabs drift apart from where they lay while people were choosing
  const drift = { ['--x0' as string]: '0px', ['--y0' as string]: `${from.y - cell.y - top}px`, ['--k0' as string]: 1 } as CSSProperties
  return (
    <div className={breaks ? s.gone : undefined} style={{ ...at(gone), position: 'absolute', left: cell.x, top: cell.y, width: cell.w, height: cell.h }}>
      {breaks && (
        <svg className={s.hole} style={at(crack + BREAK)} viewBox="0 0 900 200" preserveAspectRatio="none" aria-hidden>
          <path d="M12 48L62 9L190 15L330 4L480 12L640 3L770 12L866 7L892 62L882 152L824 192L660 183L500 197L330 187L170 197L48 187L14 132Z" fill="#dcebfb" />
          <path d="M23 54L68 18L194 24L332 11L480 20L640 10L768 20L857 15L880 66L866 144L814 178L658 169L500 183L332 173L172 183L60 173L30 128Z" fill="#081a3f" />
        </svg>
      )}
      <div className={s.rise} style={{ ...at(0), ...drift, left: 0, top, width: cell.w, height: cell.slab }}>
        <i className={`${s.shadow} ${breaks ? s.off : ''}`} style={at(crack + BREAK)} />
        {breaks ? <Breaking letter={i} caps={caps} w={cell.w} h={cell.slab} at={crack} /> : <div className={s.float}><Slab letter={i} caps={caps} w={cell.w} h={cell.slab} /></div>}
      </div>
      {breaks && <Puff at={crack + BREAK} x={cell.w / 2} y={top + cell.slab * 0.6} w={cell.w * 0.8} power={0.75} n={44} lumps={10} />}
      <People ids={o.picked} cell={cell} crack={breaks ? crack + BREAK : undefined} />
      {breaks && <Culprit o={o} cell={cell} at0={crack + SHAME} best={best} />}
    </div>
  )
}

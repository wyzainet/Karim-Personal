'use client'
import type { CSSProperties, ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { CountUp } from '../../kit'
import { Face } from '../../kit/Face'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board, Knit, Mound, Puff, Rope, Snowfall, Sprite, Sweater } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Confetti, music, useCues, useStart } from '../parts'
import s from './finale.module.css'

type Key = 'first' | 'second' | 'third'
interface D { part: Key; third: string[]; second?: string[]; first?: string[]; points?: Record<Key, number>; gap?: string; aka?: string }
/** middle of the step, its height above the ground, the empty strip above it in its picture, and how big one person on it is */
const STEP = { first: { x: 960, h: 404, air: 15, w: 236, art: 'pod1', mug: 'mug_gold' }, second: { x: 500, h: 306, air: 69, w: 214, art: 'pod2', mug: 'mug_silver' }, third: { x: 1420, h: 232, air: 102, w: 206, art: 'pod3', mug: 'mug_copper' } } as const
const GROUND = 940, WIDE = 430
const SIGN: Record<Key, string> = { first: 'And the winner of the night…', second: 'Second place', third: 'Third place' }

/** The people on one step. Up to four stand there; more than that squeeze in as faces. */
function Team({ list, w, crowned, cheer }: { list: PublicPlayer[]; w: number; crowned?: boolean; cheer?: boolean }) {
  const { view } = useTv(), k = list.length
  if (k > 4) { const per = Math.min(6, Math.ceil(k / 2)), f = Math.min(142, 520 / per - 6); return <span className={s.squeeze} style={{ width: per * (f + 6) + 2, margin: '0 auto', rowGap: crowned ? 66 : 6 }}>{list.slice(0, 12).map(p => <Face key={p.id} p={p} size={f} teams={view!.teams} crowned={crowned} mood="love" />)}</span> }
  const one = k === 1 ? w : k === 2 ? w * 0.86 : k === 3 ? w * 0.7 : w * 0.56
  return <span className={s.row}>{list.map(p => <Sweater key={p.id} p={p} w={one} teams={view!.teams} pose={cheer ? 'cheer' : 'wave'} crowned={crowned} hat={crowned ? undefined : 'cream'} mood="love" still={k > 2} />)}</span>
}
/** A name is never broken over two lines. */
const whole = (p?: PublicPlayer) => (p?.name ?? '').replaceAll(' ', '\u00a0')
const label = (l: PublicPlayer[]) => (l.length > 4 ? `${l.length} people!` : l.length > 1 ? `${l.slice(0, -1).map(whole).join(', ')} and ${whole(l.at(-1))}` : whole(l[0]))

const Placed = ({ x, y, w, h, className, style, children }: { x: number; y: number; w?: number; h?: number; className?: string; style?: CSSProperties; children: ReactNode }) => <div className={className} style={{ ...style, position: 'absolute', left: x, top: y, width: w, height: h }}>{children}</div>

export function Podium() {
  const { view } = useTv(), at = useStart(), who = usePeople()
  const d = view!.data as unknown as D, now = d.part, land = view!.phase.punch, done = useBeat(land), falling = useBeat(land - 440), wide = useBeat(land + 5400), hat = useBeat(land + 1250)
  const on = (k: Key) => (d[k] ?? []).map(who).filter((p): p is PublicPlayer => !!p), big = now === 'first', mine = on(now)
  useCues(big ? [
    [0, () => music(null, { fadeMs: 500 })], [600, () => sound.fx('slideUp')], [1500, () => sound.fx('slam', { gain: 0.6 })], [land - 2200, () => sound.fx('drumroll')],
    [land - 260, () => sound.fx('tada')], [land, () => sound.fx('slam')], [land + 350, () => sound.fx('zaghrouta')], [land + 500, () => { sound.fx('cheer'); music('awards') }], [land + 1250, () => sound.fx('boing')], [land + 2000, () => sound.fx('firework')], [land + 3000, () => sound.fx('firework', { pitch: 3 })], [land + 3300, () => sound.fx('zaghrouta')],
    [land + 5900, () => sound.fx('count')], [land + 7000, () => sound.fx('ding')],
  ] : [
    [0, () => { music('awards'); sound.fx('whoosh', { gain: 0.6 }) }], [700, () => sound.fx('slideUp')], [1400, () => sound.fx('slam', { gain: 0.6 })], [land - 2200, () => sound.fx('drumroll')], [land, () => sound.fx('slam')], [now === 'third' ? land : land - 260, () => sound.fx(now === 'third' ? 'reveal' : 'tada')], [land + 350, () => sound.fx('cheer')], [land + 1100, () => sound.fx('stamp')],
  ])
  // a step nobody stands on isn't built; `at` is only asked for by what is new, because it remembers the first moment it was asked
  const order = (['third', 'second', 'first'] as Key[]).filter(k => on(k).length || (k === now && d[k]?.length)), shared = order.some(k => on(k).length > 1)
  return (
    <>
      <Backdrop n="peak" dim={big && !done ? 0.62 : 0.08} />
      {big && done && <><Snowfall n={120} /><Confetti y={330} n={150} /></>}
      <div className={s.camera} data-near={(big && done && !wide) || undefined}>
        {big && !done && <><i className={s.beam} style={at(900)} /><i className={`${s.beam} ${s.other}`} style={at(900)} /></>}
        {order.map(k => {
          const p = STEP[k], fresh = k === now, list = on(k), top = GROUND - p.h, enter = (name: string, ms: number) => (fresh ? { className: name, style: at(ms) } : {})
          return (
            <div key={k}>
              <Placed x={p.x - WIDE / 2} y={top - p.air} {...enter(s.rise!, 700)}><Sprite n={p.art} w={WIDE} /></Placed>
              {(!fresh || falling) && (
                <Placed x={p.x - 480} y={top - 376} w={960} h={400} {...enter(snow.drop!, land - 440)}>
                  <Team list={list} w={p.w} cheer={fresh || !big} crowned={k === 'first' && hat} />
                  {k === 'first' && !hat && done && <span className={s.bighat} style={at(land + 700)}><Sprite n="hat" tint="#ffc24d" w={250} /></span>}
                </Placed>
              )}
              {(!fresh || done) && list.length < 3 && <Placed x={p.x + (k === 'second' ? -WIDE / 2 - 66 : WIDE / 2 - 84)} y={GROUND - 132} {...enter(snow.drop!, land + 1100)}><Sprite n={p.mug} w={150} /></Placed>}
            </div>
          )
        })}
        <Puff at={1400} x={STEP[now].x} y={GROUND} w={WIDE} power={0.8} />
        {done && <Puff at={land + 20} x={STEP[now].x} y={GROUND - STEP[now].h + 20} w={360} power={big ? 1.6 : 1.1} n={big ? 130 : 60} />}
        <Mound w={2080} h={190} seed={4} x={-80} y={GROUND - 34} />
        {order.map(k => {
          const p = STEP[k], fresh = k === now, list = on(k)
          if (fresh && (!done || (big && !wide))) return null
          return <Board key={k} kind="plank" className={fresh ? snow.slam : undefined} style={fresh ? at(big ? land + 5500 : land + 700) : undefined} x={p.x - 220} y={d.points && wide ? GROUND - (shared ? 60 : 36) : GROUND - 20} w={440} h={d.points && wide ? (shared ? 128 : 104) : shared ? 150 : 112} font="display" size={72} pad={list.length > 1 ? 22 : 40} tone={k === 'first' ? 'amber' : 'cream'} lines={list.length > 1 && list.length < 5 ? 2 : 1}>{label(list)}</Board>
        })}
        {d.points && wide && order.map((k, i) => <Placed key={k} x={STEP[k].x - 150} y={GROUND + 60} className={snow.pop} style={at(land + 5800 + i * 550)}><Board kind="tag" w={300} h={78} font="num" size={52} lines={1}><CountUp from={0} to={d.points![k]} ms={900} delay={700 + i * 550} /></Board></Placed>)}
      </div>
      <Sign key={big && done ? 'gap' : 'sign'} d={d} done={done} wide={wide} />
      {big && done && !wide && <div className={s.name}><Knit text={mine.length > 2 ? `${mine.length} winners!` : label(mine)} w={1240} h={230} fringe={50} bg="#b8322a" trim="#ffc24d" className={snow.slam} style={at(land + 1700)} /></div>}
    </>
  )
}

function Sign({ d, done, wide }: { d: D; done: boolean; wide: boolean }) {
  const at = useStart(), { view } = useTv(), land = view!.phase.punch
  if (d.part === 'first' && done) return wide && d.gap ? <Board kind="plank" className={snow.drop} style={at(land + 7600)} x={1310} y={34} w={560} h={190} size={56} lines={2}>{d.gap}</Board> : null
  const W = d.part === 'first' ? 1180 : 760
  return (
    <>
      <div className={snow.swing} style={{ ...at(150), position: 'absolute', left: 960 - W / 2, top: 0, width: W, height: 200, transformOrigin: '50% -160px' }}><Rope x={120} y2={56} /><Rope x={W - 120} y2={56} /><Board kind="plank" x={0} y={30} w={W} h={154} font="display" size={96} lines={1}>{SIGN[d.part]}</Board></div>
      {d.aka && done && <Board kind="plank" className={snow.up} style={at(land + 2400)} x={620} y={204} w={680} h={156} size={50} lines={2}>also known as<br />{d.aka}</Board>}
    </>
  )
}

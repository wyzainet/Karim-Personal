'use client'
import { useEffect, useRef } from 'react'
import { BEATS, slideMs } from '@/engine/games/clash/beats'
import { sceneTime, useBeat, useClient, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { sound } from '../../sound'
import { Board, calm, Puff, Rope, Sprite, usePuffs } from '../../snow'
import snow from '../../snow/snow.module.css'
import { useCues, useStart } from '../../tv/parts'
import { TeamSled } from './Art'
import { Star } from './Star'
import css from './clash.module.css'

export interface Runner { team: number; pct: number; /** people of this team who are here; 0: all their phones are away */ of: number; star: boolean; /** stars so far, this one included */ stars: number }

/** The four tracks of the picture, back to front: where the runners stand, where the finish line crosses, and how large things are there. */
const LANE = [{ y: 712, line: 1492, k: 0.72 }, { y: 798, line: 1556, k: 0.8 }, { y: 893, line: 1632, k: 0.9 }, { y: 1012, line: 1716, k: 1 }] as const
interface Lane { y: number; line: number; k: number }
/** A lane at any height between the first and the last track; the finish line leans, and things get smaller further back. */
const between = (y: number, k: number): Lane => { const i = Math.min(2, LANE.findIndex((l, j) => j === 3 || y <= LANE[j + 1]!.y)), a = LANE[i]!, b = LANE[i + 1]!; return { y, line: a.line + ((y - a.y) / (b.y - a.y)) * (b.line - a.line), k } }
/** Up to four teams have a track of their own; five or six stand closer together and are drawn smaller. */
const lanesFor = (n: number): Lane[] => n > 4 ? Array.from({ length: n }, (_, i) => between(692 + (i * 324) / (n - 1), (n > 5 ? 0.58 : 0.64) + (0.1 * i) / (n - 1))) : ({ 1: [2], 2: [1, 3], 3: [1, 2, 3], 4: [0, 1, 2, 3] } as Record<number, number[]>)[n]!.map(i => LANE[i]!)
/** nose and tail of the sledge in its 600 x 500 picture, the runners at the bottom, the top of the hat, and its size */
const ART = { l: 62, r: 552, b: 450, t: 24, k: 0.86 }
/** from 0% to 100% */
const TRACK = 750

/** Where a sledge stands at the start and at the end (its nose), how long it is, and its scale. */
function track(r: Runner, lane: Lane, big: number) {
  const art = ART, w = 352 * art.k * lane.k * big, k = w / 600, start = lane.line + 40 - TRACK, way = (TRACK * r.pct) / 100
  return { art, w, k, start, way, nose: start + way, long: (art.r - art.l) * k, font: 74 * lane.k }
}
type Box = [x: number, y: number, w: number, h: number, dear?: number]
const shared = (a: Box, b: Box) => Math.max(0, Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]))
/** The number rides behind its sledge. If it would end up on somebody else or on a star there, and has more room in front, it rides ahead. Hiding a star is the worst. */
function numberAhead(runners: Runner[], lanes: Lane[], i: number, big: number) {
  const L = lanes[i]!, me = track(runners[i]!, L, big), w = 4.2 * me.font, y = L.y - 104 * L.k
  const taken = runners.flatMap((r, j): Box[] => {
    const l = lanes[j]!, { art, k, nose, long } = track(r, l, big), tall = (art.b - art.t) * k
    return j === i ? [] : [...(j > i ? [[nose - long, l.y - tall, long, tall] as Box] : []), ...(r.star ? [[nose - ((art.r + art.l) / 2) * k - 62 * l.k, l.y - tall - 118 * l.k, 124 * l.k, 124 * l.k, 4] as Box] : [])]
  })
  const cost = (x: number) => taken.reduce((sum, b) => sum + (b[4] ?? 1) * shared([x, y, w, 100 * L.k], b), 0)
  return cost(Math.min(me.nose + 14, 1900 - w)) < cost(me.nose - me.long - 14 - w)
}

/** Every team slides as far as its percentage; the finish line is 100%. */
export function Race({ runners, remark, hero, goat }: { runners: Runner[]; remark: string; hero: string | null; goat: boolean }) {
  const at = useStart()
  const who = usePeople()
  const { view } = useTv()
  const [powder, puff] = usePuffs()
  const star = useBeat(BEATS.star), shame = useBeat(BEATS.remark) && runners.every(r => !r.pct), won = runners.some(r => r.star), lanes = lanesFor(runners.length), big = runners.length < 3 ? 1.14 : 1, solo = hero ? who(hero) : undefined
  useCues([
    [BEATS.go, () => { if (runners.some(r => r.pct)) sound.fx('sledge') }],
    ...runners.filter(r => !r.star && r.pct > 0).map(r => [BEATS.go + slideMs(r.pct) - 60, () => sound.fx('snowball', { gain: 0.6 })] as [number, () => void]),
    ...(won ? [[BEATS.star - 60, () => { sound.fx('tada'); sound.fx('slam', { gain: 0.7, at: 260 }) }] as [number, () => void]] : []),
    ...(runners.every(r => !r.pct) ? [[BEATS.go + 780, () => { sound.fx('slam', { gain: 0.6 }); sound.fx('wahwah', { at: 300 }) }] as [number, () => void]] : []),
    [BEATS.remark + 60, () => sound.fx('whoosh', { gain: 0.5 })],
    // the goat has the last word now and then
    ...(goat ? [[BEATS.remark + 1300, () => sound.fx('goat')] as [number, () => void]] : []),
  ])
  return (
    <>
      {/* the goat judges the finish; if nobody moved at all it would rather look the other way */}
      <div className={snow.slideR} style={{ ...at(BEATS.piste + 600), position: 'absolute', left: 1700, top: 520 }}><div className={css.goat} data-happy={(star && won) || undefined}><Sprite n="goat" w={178} flip={!shame} /></div></div>
      {runners.map((r, i) => <Sledge key={r.team} r={r} lane={lanes[i]!} i={i} big={big} ahead={numberAhead(runners, lanes, i, big)} puff={puff} />)}
      {runners.map((r, i) => {
        const L = lanes[i]!, h = Math.round(114 * L.k), w = Math.round(410 * (0.5 + 0.5 * L.k)), old = r.stars - (r.star ? 1 : 0), n = star ? r.stars : old
        return (
          <div key={r.team} className={snow.slideL} style={{ ...at(BEATS.piste + 500 + i * 90), position: 'absolute', left: 16, top: L.y - h + 4, width: w }}>
            <Board kind="tag" w={w} h={h} size={56} pad={18} tone={star && r.star ? 'amber' : 'cream'}>{view!.teams[r.team]!.name}</Board>
            {n > 0 && runners.length > 1 && <div key={n} className={snow.pop} style={{ ...at(r.star && star ? BEATS.star + 500 : BEATS.piste + 900), position: 'absolute', left: w - 26, top: h / 2 - 40 * L.k }}><Star size={96 * L.k} n={n} /></div>}
          </div>
        )
      })}
      {powder}
      <div className={snow.swing} style={{ ...at(BEATS.remark), position: 'absolute', left: 190, top: 262, width: 1110, height: 170, transformOrigin: '50% 0' }}>
        <Rope x={90} y1={0} y2={46} /><Rope x={1020} y1={0} y2={46} />
        <Board kind="plank" y={26} w={1110} h={146} size={60} pad={56} font="display" tone="amber">{remark}</Board>
        {solo && <div style={{ position: 'absolute', left: -150, top: 10 }}><Face p={solo} size={170} teams={view!.teams} crowned big /></div>}
      </div>
    </>
  )
}

/** One sledge. It is moved by hand, frame by frame, from the time since the screen began: a reload or a pause finds it in the right place. */
function Sledge({ r, lane, i, big, ahead, puff }: { r: Runner; lane: Lane; i: number; big: number; ahead: boolean; puff: (x: number, y: number, power?: number, o?: { w?: number; n?: number }) => void }) {
  const c = useClient()
  const { view } = useTv()
  const at = useStart()
  const star = useBeat(BEATS.star), { art, w, k, start, way, nose, long, font } = track(r, lane, big)
  const box = useRef<HTMLDivElement>(null), tag = useRef<HTMLDivElement>(null), num = useRef<HTMLSpanElement>(null)
  const phase = useRef(view!.phase); phase.current = view!.phase
  const still = r.pct === 0
  useEffect(() => {
    const ms = slideMs(r.pct)
    let raf = 0, puffed = 0
    const draw = () => {
      const t = sceneTime(phase.current, c.now()) - BEATS.go, u = calm() ? (t >= 0 ? 1 : 0) : Math.max(0, Math.min(1, t / ms))
      // a little run-up, a push, then slower and slower
      const x = still || u <= 0 ? 0 : u < 0.12 ? -16 * Math.sin((u / 0.12) * Math.PI) : way * (1 - (1 - (u - 0.12) / 0.88) ** 2.1)
      const rough = u > 0 && u < 1 && !still ? Math.sin(t / 38 + i * 2) * 3 : 0
      for (const el of [box.current, tag.current]) if (el) el.style.transform = `translate(${start + x}px,${lane.y + rough}px)`
      if (num.current) num.current.textContent = r.of ? `${u >= 1 ? r.pct : Math.round((r.pct * Math.max(0, x)) / Math.max(1, way))}%` : 'Zzz'
      if (u > 0.1 && u < 0.96 && !still && t - puffed > 75) { puffed = t; puff(start + x - long * 0.8, lane.y - 4, 0.26 * lane.k, { n: 7, w: 24 }) }
      if (u < 1) raf = requestAnimationFrame(draw)
    }
    draw()
    return () => cancelAnimationFrame(raf)
  }, [c]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className={snow.fade} style={at(BEATS.piste + 450 + i * 90)}>
        <div ref={box} className={css.lane}>
          <i className={css.shadow} style={{ left: -long - 10, width: long + 20, top: -12 * lane.k, height: 30 * lane.k }} />
          <div className={still && r.of ? css.tip : undefined} style={{ ...at(BEATS.go + 100), position: 'absolute', left: -art.r * k, top: -art.b * k, width: w, height: (w * 5) / 6 }}><TeamSled team={view!.teams[r.team]!} w={w} /></div>
          {star && r.star && <div className={snow.slam} style={{ ...at(BEATS.star), position: 'absolute', left: (-(art.r + art.l) / 2) * k - 62 * lane.k, top: (art.t - art.b) * k - 118 * lane.k }}><div className={css.twinkle}><Star size={124 * lane.k} /></div></div>}
        </div>
        {r.star && <Puff at={BEATS.star + 80} x={nose - 130 * lane.k} y={lane.y + 6} w={300 * lane.k} power={0.9} />}
        {still && !!r.of && <Puff at={BEATS.go + 780} x={start - 60 * lane.k} y={lane.y + 8} w={220 * lane.k} power={0.5} />}
      </div>
      {/* the number lies on top of all sledges and stars: it is what everybody wants to read */}
      <div className={snow.fade} style={{ ...at(BEATS.piste + 450 + i * 90), position: 'relative', zIndex: 1 }}>
        <div ref={tag} className={css.lane}>
          <span ref={num} className={css.pct} data-won={(star && r.star) || undefined} style={{ ...(ahead ? { left: Math.min(14, 1900 - nose - 4.6 * font), transformOrigin: '0 50%' } : { right: long + 14 }), top: -104 * lane.k, fontSize: font }}>0%</span>
        </div>
      </div>
    </>
  )
}

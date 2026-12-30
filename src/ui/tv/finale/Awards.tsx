'use client'
import { useEffect, useMemo, type ReactNode } from 'react'
import type { Won } from '@/engine/awards'
import type { PublicPlayer } from '@/engine/types'
import { Drawing } from '../../games/doodle/Drawing'
import { Face } from '../../kit/Face'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board, calm, Fit, hatFor, Knit, Mound, Puff, Rope, Sprite, Sweater } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Choir } from '../bits'
import { Confetti, music, useCues, useStart } from '../parts'
import { Leave } from './Leave'
import { fetchTrophies, TALL, trophy } from './trophies'
import s from './finale.module.css'

/** The steel cable of the chairlift, with whatever hangs on it. */
const Cable = ({ y = 84 }: { y?: number }) => <svg className={s.cable} viewBox="0 0 1920 200" style={{ top: y - 100 }} aria-hidden><path d="M-10 112 Q960 142 1930 88" /><path d="M-10 124 Q960 154 1930 100" /></svg>
function Chair({ award, w = 250 }: { award?: string; w?: number }) {
  return <span className={s.chair} style={{ width: w }}><Sprite n="chair" w={w} />{award && <img src={trophy(award)} alt="" style={{ left: w * 0.17, bottom: w * 0.27, width: w * 0.66 }} />}</span>
}

/** The prizes ride past on the chairlift while the family pops up out of the snow. */
export function Open() {
  const { view } = useTv(), at = useStart(), d = view!.data as { trophies: string[] }, n = d.trophies.length
  useEffect(() => fetchTrophies(d.trophies), []) // eslint-disable-line react-hooks/exhaustive-deps
  useCues([[0, () => { music('awards'); sound.fx('whoosh') }], [700, () => sound.fx('slam')], [2400, () => sound.fx('sparkle')]])
  return (
    <>
      <Backdrop n="peak" />
      <Leave>
      <Cable />
      <div className={s.train} style={at(0)}>{d.trophies.map((t, i) => <span key={t} className={snow.sway} style={{ ...at(-i * 700), position: 'absolute', left: i * 330, top: -10 + (i % 2) * 6 }}><Chair award={t} w={236} /></span>)}</div>
      <Knit lines={['The Family', 'Awards']} w={1000} h={290} fringe={44} trim="#ffc24d" x={460} y={336} className={snow.slam} style={at(450)} />
      <Board kind="plank" className={snow.up} style={{ ...at(1700), zIndex: 20 }} x={390} y={620} w={1140} h={126} size={56} lines={1}>{n > 1 ? 'Everything you will hear really happened tonight' : 'And it all really happened tonight'}</Board>
      <Choir people={view!.people} from={900} bottom={-190} />
      </Leave>
    </>
  )
}

/** Faces flash by, slower and slower. The moments are fixed, so nobody can read the winner from it. */
function Roulette({ people, from, to, size }: { people: PublicPlayer[]; from: number; to: number; size: number }) {
  const at = useStart(), { view } = useTv()
  const steps = useMemo(() => {
    const gaps: number[] = []
    for (let g = 90, sum = 0; sum + g < to - from; g *= 1.13) { gaps.push(g); sum += g }
    const k = (to - from) / gaps.reduce((a, b) => a + b, 0)
    let t = from
    return gaps.map(g => { const x = { at: Math.round(t), ms: Math.round(g * k) }; t += g * k; return x })
  }, [from, to])
  useCues(steps.map(x => [x.at, () => sound.fx('tick', { gain: 0.5 })]), 'roulette')
  if (calm() || !people.length) return null
  return <>{steps.map((x, i) => <span key={i} className={s.flash} style={{ ...at(x.at), animationDuration: `${x.ms}ms` }}><Face p={people[i % people.length]!} size={size} teams={view!.teams} big /></span>)}</>
}

const SPOT = 900 // middle of the winner, px from the left
/** One award: the sign says what for, the trophy arrives by chairlift, faces fly past, and then we know. */
export function Award() {
  const { view } = useTv(), at = useStart(), who = usePeople()
  const d = view!.data as unknown as { i: number; n: number; award: Won; line: string; trophies: string[] }, a = d.award, punch = view!.phase.punch, hit = useBeat(punch)
  const winner = who(a.id), others = useMemo(() => view!.people.filter(p => p.id !== a.id).map((p, i) => ({ p, k: (i * 7919 + d.i * 104729) % 1009 })).sort((x, y) => x.k - y.k).map(x => x.p).slice(0, 14), [a.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => fetchTrophies([a.award, ...d.trophies]), []) // eslint-disable-line react-hooks/exhaustive-deps
  useCues([
    [0, () => { music('awards'); sound.fx('whoosh', { gain: 0.6 }) }], [2150, () => sound.fx('slam', { gain: 0.8 })], [punch - 2200, () => sound.fx('drumroll')],
    [d.i % 2 ? punch - 260 : punch, () => sound.fx(d.i % 2 ? 'tada' : 'reveal')], [punch + 250, () => sound.fx(d.i % 2 ? 'applause' : 'cheer')], [punch + 1000, () => sound.fx('slam', { gain: 0.6 })], [punch + 2300, () => sound.fx('laugh', { gain: 0.8 })],
  ])
  const name = winner?.name ?? 'Somebody who just left'
  return (
    <>
      <Backdrop n="peak" dim={0.22} />
      <Leave>
      <Cable y={64} />
      <div className={s.ride} style={at(0)}><Chair w={320} /></div>
      {hit && <Confetti x={SPOT} y={620} n={70} />}
      <Heading top={`Award ${d.i + 1} of ${d.n}`} title={a.title} line={d.line} />
      <Mound w={960} h={210} seed={d.i} x={-170} y={900} />
      <div className={s.hopoff} style={{ ...at(1500), left: 90, top: 1012 - 440 * TALL }}><img src={trophy(a.award)} alt="" width={440} height={440 * TALL} className={hit ? s.glad : undefined} /></div>
      <Mound w={760} h={120} seed={d.i + 5} x={-70} y={992} />
      <Puff at={2150} x={310} y={1000} w={380} power={0.9} />
      <div className={s.stand} style={{ left: SPOT - 330 }}>
        {!hit && <div className={snow.pop} style={{ ...at(1300), position: 'absolute', left: 160, top: 60, width: 340, height: 340 }}><Sprite n="ball" w={340} /><Fit max={210} w={340} h={340} className={s.who}>?</Fit><Roulette people={others} from={1700} to={punch} size={340} /></div>}
        {hit && winner && <div className={snow.drop} style={{ ...at(punch - 300), position: 'absolute', left: 208, top: 130, ['--h' as string]: '800px' }}><Sweater p={winner} w={244} teams={view!.teams} pose="cheer" hat={hatFor(d.i)} mood="love" /></div>}
        <div className={snow.up} style={{ ...at(1500), position: 'absolute', left: 0, top: 520, width: 660 }}>{hit
          ? <Board key="name" kind="plank" className={snow.slam} style={at(punch)} w={660} h={170} font="display" tone="amber" size={118} lines={1}>{name}</Board>
          : <Board kind="plank" w={660} h={170} size={62} lines={1}>and the winner is…</Board>}</div>
      </div>
      {hit && <Puff at={punch + 140} x={SPOT} y={930} w={330} power={1.2} n={60} />}
      {hit && <Reason a={a} at={punch + 900} />}
      </Leave>
    </>
  )
}

function Heading({ top, title, line }: { top: string; title: string; line: string }) {
  const at = useStart()
  return (
    <div className={snow.swing} style={{ ...at(250), position: 'absolute', left: 560, top: 0, width: 1320, height: 340, transformOrigin: '50% -160px' }}>
      <Rope x={150} y2={60} /><Rope x={1170} y2={60} />
      <Board kind="panel" x={0} y={8} w={1320} h={326} fit={false}>
        <div className={s.head}><span className={s.top}>{top}</span><Fit max={112} min={60} w={1210} h={120} lines={1} className={s.title}>{title}</Fit><Fit max={50} w={1210} h={58} lines={1}>{line}</Fit></div>
      </Board>
    </div>
  )
}

/** Why, with its number, and what they said or drew. */
function Reason({ a, at: ms }: { a: Won; at: number }) {
  const at = useStart()
  const words = (h: number, w = 560): ReactNode => <Fit max={62} min={34} w={w} h={h}>{a.why}{a.quote && <span className={s.quote}>{a.art ? a.quote : `“${a.quote}”`}</span>}</Fit>
  if (!a.art) return <div className={snow.drop} style={{ ...at(ms), position: 'absolute', left: 1230, top: a.quote ? 400 : 470, ['--rot' as string]: '4deg' }}><Board kind="panel" w={650} h={a.quote ? 560 : 400} fit={false}>{words(a.quote ? 430 : 290)}</Board></div>
  return (
    <>
      <div className={snow.drop} style={{ ...at(ms - 300), position: 'absolute', left: 1346, top: 338 }}><div className={s.tilt}><span className={s.paper} style={{ left: 44, top: 38, width: 328, height: 400 }}><Drawing id={a.art} from={ms} animateMs={1700} label={a.quote} /></span><Sprite n="frame" w={416} /></div></div>
      <div className={snow.up} style={{ ...at(ms + 500), position: 'absolute', left: 1216, top: 806 }}><Board kind="panel" w={684} h={268} fit={false}>{words(186, 610)}</Board></div>
    </>
  )
}

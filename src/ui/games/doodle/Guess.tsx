'use client'
import type { ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { Board, Fit, Plus, Puff, Rope, Sprite, Sweater } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Answers, Clock, CrowdStrip, music, Question, Tag, useCues, useStart } from '../../tv/parts'
import s from './doodle.module.css'
import type { DoodleTv } from './Tv'
import { Sketch, tall, Window } from './Window'

const MAIN = { x: 34, y: 4, w: 756 }, RIGHT = { x: 830, w: 1050 }
const top = (d: DoodleTv) => `${d.kind === 'portrait' ? 'Portrait' : 'Drawing'} ${d.i + 1} of ${d.n}`
const ask = (d: DoodleTv) => (d.kind === 'portrait' ? 'Who is this meant to be?' : 'What is this meant to be?')

/** The four boards. For portraits the real faces hang on the right end of the boards, so everybody can compare. */
function Four({ d, right, at: when = 0, picked }: { d: DoodleTv; right?: number; at?: number; picked?: string[][] }) {
  const { view } = useTv(), who = usePeople(), at = useStart(), done = right !== undefined, gone = useBeat(done ? when : 1e9), b = (RIGHT.w - 30) / 2
  return (
    <>
      <Answers choices={d.kind === 'scene' ? d.choices : d.choices.map(id => who(id)?.name ?? 'Somebody')} right={right} at={when} picked={picked} x={RIGHT.x} y={344} w={RIGHT.w} h={208} />
      {d.kind === 'portrait' && d.choices.map((id, i) => {
        const p = who(id), off = gone && i !== right
        return p && <div key={id} className={off ? snow.out : done ? undefined : snow.pop} style={{ ...(off ? at(when + i * 130) : done ? {} : at(860 + i * 170)), position: 'absolute', left: RIGHT.x + (i % 2) * (b + 30) + b - 53, top: 375 + Math.floor(i / 2) * 218, lineHeight: 0 }}><Face p={p} size={84} teams={view!.teams} /></div>
      })}
    </>
  )
}

export function Guess({ d }: { d: DoodleTv }) {
  const at = useStart()
  const { view, live } = useTv()
  const p = view!.phase, opens = p.opensAt - p.startsAt
  const n = new Set<string>((live.answered as string[] | undefined) ?? view!.answered).size, all = view!.people.length - 1
  useCues([[0, () => sound.music('doodle')], [350, () => sound.fx('slam', { gain: 0.6 })], ...d.choices.map((_, i) => [750 + i * 170, () => sound.fx('pop', { pitch: i * 2 })] as [number, () => void])])
  return (
    <>
      <Sketch className={snow.up} style={at(0)} {...MAIN} seed={d.i} id={d.id} ms={9000} from={1100} label="The drawing" />
      <Question x={RIGHT.x} y={112} w={740} h={214} size={78}>{ask(d)}</Question>
      <Tag x={846}>{top(d)}</Tag>
      <Clock x={1596} y={20} size={300} />
      <Four d={d} />
      <Board key={n >= all ? 'all' : n > 0 ? 'some' : 'none'} kind="tag" className={snow.pop} style={n ? undefined : at(opens)} x={1075} y={770} w={560} h={108} size={48}>{n >= all ? 'All in!' : n > 0 ? `${n} of ${all} have guessed` : 'Guess on your phone'}</Board>
      <CrowdStrip label={false} />
    </>
  )
}

const FALL = 2700, NEXT = 5700
export function Reveal({ d }: { d: DoodleTv }) {
  const at = useStart(), who = usePeople(), gone = useBeat(NEXT + 500), turn = useBeat(NEXT - 350)
  const { view } = useTv(), punch = view!.phase.punch
  const artist = who(d.by), paid = d.all >= 3 && d.hits * 2 >= d.all
  useCues([
    [0, () => { music('suspense'); sound.fx('drumroll') }],
    ...[0, 1, 2].map(i => [FALL + i * 130 + 260, () => sound.fx('slam', { gain: 0.35 })] as [number, () => void]),
    [punch, () => { sound.fx(d.hits ? 'tada' : 'wahwah') }], [punch + 900, () => sound.music('doodle')],
    [NEXT + 440, () => sound.fx('slam', { gain: 0.7 })], [NEXT + 1150, () => sound.fx(d.kind === 'portrait' ? 'boing' : 'pop')], [NEXT + 1500, () => sound.fx('pop', { pitch: 5 })],
    ...(d.hits ? [[NEXT + 2100, () => sound.fx('ding')] as [number, () => void]] : []),
  ])
  return (
    <>
      <div className={s.stare} style={{ ...at(150), position: 'absolute', left: MAIN.x, top: MAIN.y, width: MAIN.w, height: tall(MAIN.w) }}><Sketch x={0} y={0} w={MAIN.w} seed={d.i} id={d.id} label="The drawing" /></div>
      {!turn && <Tag x={846}>{top(d)}</Tag>}
      {!gone && <div className={turn ? snow.out : undefined} style={{ position: 'absolute', inset: 0 }}>
        <Question x={RIGHT.x} y={112} w={740} h={214} size={78} still>{ask(d)}</Question>
        <Board kind="panel" className={snow.pop} style={at(200)} x={1590} y={100} w={290} h={226} fit={false}><Words small="Drawn by" w={230} h={92}>? ? ?</Words></Board>
        <Four d={d} right={d.right} at={FALL} picked={d.picks} />
      </div>}
      {turn && (d.kind === 'portrait' ? <RealFace d={d} artist={artist} paid={paid} /> : <Prompt d={d} artist={artist} paid={paid} />)}
    </>
  )
}

/** The points, one under the other: for everybody who saw it, and for the artist when half the family did. */
const Awards = ({ d, paid, x, y, gap }: { d: DoodleTv; paid: boolean; x: number; y: number; gap: number }) => {
  const at = useStart()
  return <>{d.hits > 0 && <Plus n={100} reason="Right answer" w={230} className={snow.pop} style={at(NEXT + 2000)} x={x} y={y} />}{paid && <Plus n={100} reason="For the artist" w={230} className={snow.pop} style={at(NEXT + 2300)} x={x} y={y + gap} />}</>
}
const share = (d: DoodleTv) => (d.all ? `${d.hits} of ${d.all} got it. ` : '')
/** What the room says about it, on a long plank; the goat comes to look when it went badly. */
function Line({ d, x, y, w, h = 150 }: { d: DoodleTv; x: number; y: number; w: number; h?: number }) {
  const at = useStart(), sad = d.hits * 3 < d.all || !d.all, all = d.hits > 0 && d.hits < d.all
  return (
    <>
      <Board className={snow.up} style={at(NEXT + 1500)} x={x} y={y} w={w} h={h} size={62}>{all ? share(d) : ''}{d.line}</Board>
      {sad && <div className={snow.slideR} style={{ ...at(NEXT + 2300), position: 'absolute', left: x + w - 190, top: y - 152 }}><Sprite n="goat" w={190} flip /></div>}
    </>
  )
}
const ByLine = ({ artist, paid, hits, x, y, k = 1 }: { artist?: PublicPlayer; paid: boolean; hits: number; x: number; y: number; k?: number }) => {
  const at = useStart(), { view } = useTv()
  if (!artist) return null
  return (
    <>
      <div className={snow.up} style={{ ...at(NEXT + 1300), position: 'absolute', left: x, top: y + 60 }}><Sweater p={artist} w={210 * k} teams={view!.teams} pose={paid ? 'cheer' : hits ? 'wave' : 'shy'} mood={paid ? 'love' : hits ? 'happy' : 'wow'} /></div>
      <Board kind="panel" className={snow.pop} style={at(NEXT + 1500)} x={x + 220 * k} y={y + 90} w={400} h={236} fit={false}><Words small="Drawn by">{artist.name}</Words></Board>
    </>
  )
}
/** Two sizes of letters on one board. */
const Words = ({ small, children, w = 330, h = 104 }: { small: ReactNode; children: ReactNode; w?: number; h?: number }) => <div style={{ textAlign: 'center' }}><div style={{ fontSize: 40, lineHeight: 1.1 }}>{small}</div><Fit max={72} w={w} h={h} style={{ fontFamily: 'var(--display)', fontWeight: 400, color: 'var(--amber)' }}>{children}</Fit></div>

function Prompt({ d, artist, paid }: { d: DoodleTv; artist?: PublicPlayer; paid: boolean }) {
  const at = useStart()
  return (
    <>
      <div className={snow.swing} style={{ ...at(NEXT), position: 'absolute', left: RIGHT.x, top: 0, width: RIGHT.w, height: 400, transformOrigin: '50% -160px' }}><Rope x={130} y2={90} /><Rope x={920} y2={90} /><Board kind="panel" x={0} y={56} w={RIGHT.w} h={320} size={104} tone="amber">{d.text}</Board></div>
      <ByLine artist={artist} paid={paid} hits={d.hits} x={RIGHT.x} y={390} />
      <Awards d={d} paid={paid} x={1540} y={440} gap={210} />
      <Line d={d} x={RIGHT.x - 40} y={890} w={RIGHT.w + 80} />
    </>
  )
}

/** The second window drops in next to the first, the light goes on, and there is the real one. */
function RealFace({ d, artist, paid }: { d: DoodleTv; artist?: PublicPlayer; paid: boolean }) {
  const at = useStart(), { view } = useTv(), who = usePeople(), real = who(d.who), w = 640, h = tall(w)
  return (
    <>
      <div className={snow.drop} style={{ ...at(NEXT), position: 'absolute', left: 804, top: 4, width: w, height: h }}>
        <Window x={0} y={0} w={w} warm>{real && <div className={s.peek} style={{ ...at(NEXT + 750), position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', paddingTop: 30 }}><Face p={real} size={400} teams={view!.teams} big mood="wow" /></div>}</Window>
        <Board kind="tag" className={snow.pop} style={at(NEXT + 1150)} x={w / 2 - 270} y={h - 78} w={540} h={140} size={84} font="display" tone="amber">{real?.name ?? 'Somebody'}</Board>
      </div>
      <Puff at={NEXT + 440} x={804 + w / 2} y={h} w={w} />
      {artist && <>
        <Board kind="panel" className={snow.pop} style={at(NEXT + 1500)} x={1470} y={40} w={416} h={236} fit={false}><Words small="Drawn by">{artist.name}</Words></Board>
        <div className={snow.up} style={{ ...at(NEXT + 1300), position: 'absolute', left: 1575, top: 300 }}><Sweater p={artist} w={206} teams={view!.teams} pose={paid ? 'cheer' : d.hits ? 'wave' : 'shy'} mood={paid ? 'love' : d.hits ? 'happy' : 'wow'} /></div>
      </>}
      <Awards d={d} paid={paid} x={1564} y={654} gap={196} />
      <Line d={d} x={40} y={900} w={1390} />
    </>
  )
}

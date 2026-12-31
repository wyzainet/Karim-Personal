'use client'
import type { PublicPlayer } from '@/engine/types'
import { OUT, SAID, THE_END } from '@/engine/games/imposter/beats'
import { Face } from '../../kit/Face'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board, Knit, Puff, Sweater } from '../../snow'
import w from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Clock, Confetti, Crowd, CrowdStrip, Tag, useCues, useStart } from '../../tv/parts'
import s from './tv.module.css'

interface Data {
  step: 'deal' | 'clue' | 'vote' | 'out' | 'guess' | 'said' | 'end'; i: number; n: number; all: boolean
  circle: string[]; out: string[]; count: number; found: string[]
  order?: string[]; at?: number; again?: boolean; in?: string[]; left?: number
  who?: string | null; votes?: number; tie?: boolean; caught?: boolean; more?: number
  text?: string; right?: boolean; word?: string; imposters?: string[]; won?: 'family' | 'imposters'; guess?: string | null
}
const imps = (n: number) => (n === 1 ? '1 imposter' : `${n} imposters`)

/** The village at night. Somebody here doesn't know what everybody is talking about. */
export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as Data
  const Scene = { deal: Deal, clue: Clue, vote: Vote, out: Out, guess: Guess, said: Said, end: End }[d.step]
  return (
    <>
      <Backdrop n="night" dim={0.3} />
      <Scene d={d} />
      <Tag game="imposter">{view!.phase.practice ? '' : d.n > 1 ? `${d.all ? 'Word' : 'Group'} ${d.i + 1} of ${d.n}` : ''}</Tag>
    </>
  )
}
const usePlayers = () => { const who = usePeople(); return (ids: string[] = []) => ids.map(who).filter((p): p is PublicPlayer => !!p) }

function Deal({ d }: { d: Data }) {
  const at = useStart(), players = usePlayers()
  useCues([[0, () => { sound.music('who'); sound.fx('whoosh'); void sound.ready('suspense') }], [500, () => sound.fx('slam', { gain: 0.6 })], [1500, () => sound.fx('magic', { gain: 0.6 })]])
  const circle = players(d.circle)
  return (
    <>
      <Knit lines={['Look at your phone']} w={1240} h={210} fringe={46} trim="#ffc24d" bg="#4a3578" x={200} y={120} className={w.slam} style={at(300)} />
      <Board kind="panel" className={w.up} style={at(900)} x={150} y={372} w={1340} h={250} size={62}>Everybody gets the same secret word. {d.count === 1 ? 'One person is' : `${d.count} people are`} only told: you are the imposter.</Board>
      <Board kind="plank" className={w.pop} style={at(1700)} x={250} y={648} w={1140} h={132} size={56} lines={1}>Show nobody. Not even your sofa.</Board>
      <Clock x={1530} y={60} size={330} />
      <CrowdStrip who={circle} label={[1500, 640]} />
    </>
  )
}

function Clue({ d }: { d: Data }) {
  const { view } = useTv()
  const at = useStart(), players = usePlayers()
  const order = players(d.order), me = order.find(p => p.id === d.order![d.at!]), k = order.findIndex(p => p.id === me?.id), next = order[k + 1]
  useCues([[0, () => { sound.music('who'); void sound.ready('suspense') }], [250, () => sound.fx('ding', { pitch: Math.min(12, d.at!) })]], String(d.at))
  if (!me) return null
  const step = Math.min(150, 1840 / Math.max(1, order.length)), f = Math.min(118, step * 0.92), x0 = 960 - (step * order.length) / 2
  return (
    <>
      <div className={w.pop} style={{ ...at(80), position: 'absolute', left: 150, top: 150 }}><Sweater p={me} w={390} teams={view!.teams} pose="wave" mood="wow" /></div>
      <Knit lines={[me.name]} w={900} h={210} fringe={40} trim="#ffc24d" bg="#4a3578" x={590} y={130} className={w.pop} style={at(160)} />
      <Board kind="panel" className={w.up} style={at(240)} x={590} y={370} w={900} h={220} size={66}>Say one word about the secret word</Board>
      <Board kind="arrow" className={w.slideL} style={at(400)} x={590} y={620} w={900} h={140} size={56} lines={1}>{next ? `Next: ${next.name}` : 'Then the family votes'}</Board>
      <Clock x={1540} y={90} size={330} />
      <div className={s.line}>
        {order.map((p, i) => (
          <div key={p.id} className={s.turn} data-now={i === k || undefined} data-done={i < k || undefined} style={{ left: x0 + i * step + (step - f) / 2, width: f }}>
            <b style={{ fontSize: Math.min(44, f * 0.42) }}>{i + 1}</b><Face p={p} size={f} teams={view!.teams} />
          </div>
        ))}
      </div>
    </>
  )
}

function Vote({ d }: { d: Data }) {
  const at = useStart(), players = usePlayers(), left = d.count - d.found.length
  useCues([[0, () => { sound.music('suspense'); sound.fx('whoosh') }], [350, () => sound.fx('slam', { gain: 0.6 })]])
  return (
    <>
      <Knit lines={['Who is the imposter?']} w={1240} h={190} fringe={42} trim="#ffc24d" bg="#b8322a" x={200} y={112} className={w.slam} style={at(200)} />
      <div style={{ position: 'absolute', left: 60, top: 330 }}><Crowd people={players(d.in)} w={1400} h={410} /></div>
      <Clock x={1540} y={40} size={320} />
      <Board kind="plank" className={w.slideR} style={at(600)} x={1490} y={380} w={410} h={170} size={46} lines={2}>Talk about it, then vote</Board>
      <Board kind="plank" className={w.slideR} style={at(800)} x={1490} y={564} w={410} h={170} size={46} lines={2}>{d.found.length ? `${d.found.length} caught, ${left} still hiding` : `${imps(left)} hiding here`}</Board>
      <CrowdStrip who={undefined} label={false} />
    </>
  )
}

function Out({ d }: { d: Data }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople(), hit = useBeat(OUT.verdict), p = d.who ? who(d.who) : undefined
  useCues([[0, () => { sound.music(null, { fadeMs: 300 }); sound.fx('whoosh') }], [OUT.face, () => sound.fx('slam', { gain: 0.6 })], [OUT.roll, () => sound.fx('drumroll')], [OUT.verdict, () => { sound.fx(d.caught ? 'tada' : p ? 'wahwah' : 'aww'); if (d.caught) sound.fx('cheer') }]])
  if (!p) return <Board kind="panel" className={w.drop} style={at(OUT.face)} x={360} y={330} w={1200} h={330} font="display" size={96}>Nobody voted, so nobody is out</Board>
  return (
    <>
      {hit && d.caught && <Confetti y={480} />}
      <Board kind="plank" className={w.swing} style={at(200)} x={410} y={60} w={1100} h={150} size={66} lines={1}>The family has voted</Board>
      <div className={w.drop} style={{ ...at(OUT.face), position: 'absolute', left: 780, top: 230 }}><Sweater p={p} w={360} teams={view!.teams} pose={hit ? (d.caught ? 'shy' : 'out') : 'rest'} mood={hit ? (d.caught ? 'wow' : 'sad') : 'happy'} /></div>
      <Puff at={OUT.face + 420} x={960} y={810} power={1} w={360} n={50} />
      <Board kind="plank" className={w.up} style={at(OUT.face + 500)} x={90} y={420} w={600} h={210} size={64} lines={2}>{p.name}: {d.votes} {d.votes === 1 ? 'vote' : 'votes'}</Board>
      {d.tie && <Board kind="tag" className={w.up} style={at(OUT.face + 900)} x={90} y={650} w={600} h={100} size={40} lines={1}>Same votes, but got them first</Board>}
      <Knit lines={[d.caught ? 'Imposter!' : 'Innocent!']} w={900} h={230} fringe={48} trim="#ffc24d" bg={d.caught ? '#b8322a' : '#23573f'} x={510} y={760} className={w.slam} style={at(OUT.verdict)} />
      <Board kind="plank" className={w.slideR} style={at(OUT.line)} x={1230} y={420} w={600} h={210} size={52} lines={3}>{d.caught ? `${p.name} gets one guess at the word` : d.left! > 0 ? `${d.more === 1 ? 'The imposter is' : `${d.more} imposters are`} still here` : 'That was the last vote'}</Board>
    </>
  )
}

function Guess({ d }: { d: Data }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople(), p = who(d.who ?? '')
  useCues([[0, () => { sound.music('suspense'); sound.fx('whoosh') }], [400, () => sound.fx('ding')]])
  if (!p) return null
  return (
    <>
      <div className={w.pop} style={{ ...at(100), position: 'absolute', left: 170, top: 250 }}><Sweater p={p} w={420} teams={view!.teams} pose="shy" mood="wow" /></div>
      <Knit lines={['What is the word?']} w={1000} h={200} fringe={42} trim="#ffc24d" bg="#4a3578" x={500} y={110} className={w.slam} style={at(300)} />
      <Board kind="panel" className={w.up} style={at(700)} x={690} y={370} w={800} h={280} size={66}>{p.name} is typing one guess</Board>
      <Board kind="plank" className={w.up} style={at(1100)} x={690} y={690} w={1080} h={170} size={54} lines={2}>If it is right, the imposters win. Nobody help!</Board>
      <Clock x={1540} y={130} size={330} />
    </>
  )
}

function Said({ d }: { d: Data }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople(), p = who(d.who ?? ''), hit = useBeat(SAID.verdict)
  useCues([[0, () => { sound.music(null, { fadeMs: 300 }); sound.fx('whoosh') }], [SAID.word, () => sound.fx('slam', { gain: 0.6 })], [SAID.word + 100, () => sound.fx('drumroll')], [SAID.verdict, () => sound.fx(d.right ? 'gasp' : 'wrong')], [SAID.verdict + 400, () => sound.fx(d.right ? 'zaghrouta' : 'laugh')]])
  if (!p) return null
  return (
    <>
      <div className={w.pop} style={{ ...at(0), position: 'absolute', left: 170, top: 250 }}><Sweater p={p} w={420} teams={view!.teams} pose={hit && d.right ? 'cheer' : 'rest'} mood={hit ? (d.right ? 'love' : 'sad') : 'happy'} /></div>
      <Board kind="plank" className={w.swing} style={at(100)} x={690} y={110} w={1080} h={150} size={64} lines={1}>{d.text ? `${p.name} says` : `${p.name} says nothing`}</Board>
      {d.text && <Board kind="panel" className={w.slam} style={at(SAID.word)} x={690} y={290} w={1080} h={300} font="display" size={130}>{d.text}</Board>}
      <Knit lines={[d.right ? 'Right!' : 'Wrong!']} w={760} h={230} fringe={46} trim="#ffc24d" bg={d.right ? '#23573f' : '#b8322a'} x={850} y={620} className={w.slam} style={at(SAID.verdict)} />
      <Board kind="plank" className={w.up} style={at(SAID.line)} x={690} y={880} w={1080} h={140} size={54} lines={1}>{d.right ? 'The imposters win it all' : !d.more ? 'That was the last imposter' : d.left! > 0 ? `${d.more === 1 ? 'One imposter is' : `${d.more} imposters are`} still hiding` : 'But there are no votes left'}</Board>
    </>
  )
}

function End({ d }: { d: Data }) {
  const { view } = useTv()
  const at = useStart(), players = usePlayers(), hit = useBeat(THE_END.won), bad = players(d.imposters), family = d.won === 'family', W = bad.length > 2 ? 230 : 270
  useCues([[0, () => { sound.music(null, { fadeMs: 200 }); sound.fx('whoosh') }], [THE_END.word, () => { sound.fx('slam'); sound.fx('reveal') }], [THE_END.who, () => sound.fx('gasp', { gain: 0.7 })], [THE_END.won, () => { sound.fx('tada'); sound.fx('cheer'); sound.fx('zaghrouta', { gain: 0.7 }) }]])
  return (
    <>
      {hit && <Confetti y={500} />}
      <Board kind="plank" className={w.swing} style={at(100)} x={300} y={24} w={560} h={120} size={54} lines={1}>The secret word was</Board>
      <Knit lines={[d.word!]} w={960} h={230} fringe={48} trim="#ffc24d" bg="#4a3578" x={880} y={24} className={w.slam} style={at(THE_END.word)} />
      <div className={s.guilty}>
        {bad.map((p, i) => (
          <div key={p.id} className={w.drop} style={{ ...at(THE_END.who + i * 220), width: W + 60 }}>
            <Sweater p={p} w={W} teams={view!.teams} pose={hit && !family ? 'cheer' : 'shy'} mood={hit ? (family ? 'sad' : 'love') : 'smug'} crowned={hit && !family} />
            <Board kind="tag" w={W + 60} h={96} font="display" size={56}>{p.name}</Board>
          </div>
        ))}
      </div>
      <Knit lines={[family ? 'The family wins!' : bad.length > 1 ? 'The imposters win!' : 'The imposter wins!']} w={1240} h={200} fringe={48} trim="#ffc24d" bg={family ? '#23573f' : '#b8322a'} x={340} y={830} className={w.slam} style={at(THE_END.won)} />
      {d.guess && <Board kind="plank" className={w.slideR} style={at(THE_END.won + 700)} x={1400} y={420} w={480} h={200} size={46} lines={3}>{players([d.guess])[0]?.name} guessed the word</Board>}
    </>
  )
}

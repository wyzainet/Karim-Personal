'use client'
import { useEffect, useRef } from 'react'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { sound } from '../../sound'
import { Backdrop, Board, Knit, Puff, Rope, Sweater, TeamScarf } from '../../snow'
import snow from '../../snow/snow.module.css'
import { music, useCues, useStart } from '../../tv/parts'
import { Back, Dancer, Role, Troupe, Where } from './Stage'
import { TurnTv } from './Turn'
import { PointsTv, RecapTv, TotalTv, type AfterData } from './After'
import { ROUND, type Base } from './words'
import css from './act.module.css'

export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as Base
  switch (d.step) {
    case 'round': return <RoundTv d={d} />
    case 'ready': return <ReadyTv d={d} />
    case 'turn': return <TurnTv />
    case 'recap': return <RecapTv d={d as AfterData} />
    case 'points': return <PointsTv d={d as AfterData} />
    default: return <TotalTv d={d as AfterData} />
  }
}
/** The name of the round, its one rule, and somebody showing what it means. */
function RoundTv({ d }: { d: Base }) {
  const { view } = useTv()
  const at = useStart()
  const talk = useBeat(2600)
  useCues([[0, () => music('act')], [60, () => sound.fx('scarf')], [1340, () => sound.fx('slam', { gain: 0.7 })], [1700, () => sound.fx('pop')], [2600, () => sound.fx('pop', { pitch: 5 })], ...([[], [[3220, () => sound.fx('snap')]], [[4000, () => sound.fx('pop', { pitch: 7 })], [5300, () => sound.fx('boing')]], []] as [number, () => void][][])[d.kind]!])
  const who = usePeople(), actor = who(d.actor), team = view!.teams[d.team]!, mates = view!.people.filter(p => p.team === d.team && p.id !== d.actor)
  if (!actor) return <Backdrop n="stage" />
  return (
    <>
      <Backdrop n="stage" dim={0.12} />
      <div className={snow.swing} style={{ ...at(60), position: 'absolute', left: 210, top: 0, width: 1500, height: 300 }}>
        <Rope x={190} y2={90} /><Rope x={1310} y2={90} />
        <Knit lines={[`Round ${d.r + 1}: ${ROUND[d.kind].name}`]} w={1500} h={230} x={0} y={56} fringe={44} trim="#ffc24d" cap={15} />
      </div>
      {d.kind === 3 ? (
        <>
          <Back team={team} w={250} x={835} y={470} className={snow.drop} style={at(900)} />
          <Troupe people={mates.slice(0, 3)} x={420} y={870} w={420} max={150} /><Troupe people={mates.slice(3, 6)} x={1080} y={870} w={420} max={150} />
          {talk && <Balloon x={1040} y={330} w={250} h={150} size={92}>???</Balloon>}
        </>
      ) : (
        <>
          <Dancer p={actor} teams={view!.teams} w={330} x={795} y={350} className={snow.drop} style={at(900)} />
          {talk && d.kind === 1 && <Balloon x={1130} y={316} w={580} h={170} size={104} crossed>bla bla bla</Balloon>}
          {talk && d.kind === 2 && <Babble />}
        </>
      )}
      <Puff at={1340} x={960} y={880} w={420} />
      <div className={snow.up} style={{ ...at(1500), position: 'absolute', left: 160, top: 884 }}><Board kind="plank" w={1600} h={170} pad={80} size={62}>{ROUND[d.kind].rule}</Board></div>
    </>
  )
}
function Balloon({ x, y, w, h, size, flip, crossed, children }: { x: number; y: number; w: number; h: number; size: number; flip?: boolean; crossed?: boolean; children: string }) {
  return (
    <div className={snow.pop} style={{ position: 'absolute', left: x, top: y, width: w, height: h }}>
      <div className={css.say} data-flip={flip || undefined} style={{ inset: 0, fontSize: size, lineHeight: 1 }}>{children}</div>
      {crossed && <svg viewBox="0 0 100 60" style={{ position: 'absolute', inset: -14, width: w + 28, height: h + 28 }} aria-hidden><path className={css.strike} d="M3 55 L97 5" stroke="#c23a2e" strokeWidth="6" strokeLinecap="round" /></svg>}
    </div>
  )
}
/** The same word three times, with more and more feeling. That is the whole round. */
const Babble = () => {
  const b = useBeat(4000), c = useBeat(5300)
  return <><Balloon x={330} y={430} w={400} h={130} size={74} flip>Banana?</Balloon>{b && <Balloon x={1160} y={330} w={420} h={150} size={88}>Banana.</Balloon>}{c && <Balloon x={1190} y={570} w={560} h={180} size={118}>BANANA!</Balloon>}</>
}

/** Who acts, who referees, how to play, and how many people have made a bet. Stays until somebody taps Start. */
function ReadyTv({ d }: { d: Base }) {
  const { view, live } = useTv()
  const at = useStart(), who = usePeople()
  const late = useBeat(d.waiting), open = useBeat(d.unlock)
  const actor = who(d.actor), ref = who(d.ref), team = view!.teams[d.team]!, practice = view!.phase.practice, mates = view!.people.filter(p => p.team === d.team && p.id !== d.actor)
  useCues([[0, () => music('act')], [300, () => sound.fx('whoosh')], [1140, () => sound.fx('slam', { gain: 0.8 })], [1900, () => sound.fx('pop')], [2300, () => sound.fx('pop', { pitch: 5 })], [d.unlock, () => sound.fx('ding', { gain: 0.6 })]])
  // somebody new comes on after a swap: they fall in now, not back then
  const first = useRef({ actor: d.actor, ref: d.ref }), bets = (live.bets as number | undefined) ?? 0, was = useRef(bets), turned = useRef(d.turned)
  const drop = (same: boolean, ms: number) => (same ? at(ms) : { ['--d' as string]: '0ms' })
  useEffect(() => { if (bets > was.current) sound.fx('pop', { gain: 0.5, pitch: bets % 12 }); was.current = bets }, [bets])
  useEffect(() => { if (d.actor !== first.current.actor) sound.fx('slam', { gain: 0.7, at: 440 }) }, [d.actor])
  useEffect(() => { if (d.turned && !turned.current) sound.fx('whoosh'); turned.current = d.turned }, [d.turned])
  if (!actor) return <Backdrop n="stage" />
  const verb = d.kind === 3 ? 'guesses' : 'acts'
  const status = d.kind === 3 && !d.turned ? (late ? `Waiting for ${actor.name} to turn round` : `${actor.name}, turn your back to the TV`) : late ? `Waiting for ${actor.name}` : d.kind === 3 ? (open ? 'Anyone in the team can tap Start' : 'Everybody on your feet!') : open ? `${actor.name} taps Start on the phone` : 'Come to the stage!'
  return (
    <>
      <Backdrop n="stage" dim={0.12} />
      <div className={css.spot} />
      <Where d={d} />
      <div className={snow.slideL} style={{ ...at(200), position: 'absolute', left: 30, top: 122 }}><TeamScarf team={team} w={620} h={136} /></div>
      {d.kind === 3 && <Troupe people={mates.slice(0, 4)} x={50} y={916} w={540} max={126} />}
      <div key={d.actor} className={snow.drop} style={{ ...drop(d.actor === first.current.actor, 700), position: 'absolute', left: 790, top: 218 }}>
        {d.kind !== 3 ? <Dancer p={actor} teams={view!.teams} w={340} /> : d.turned
          ? <>{!turned.current && <div className={css.turnA} style={{ position: 'absolute' }}><Sweater p={actor} teams={view!.teams} w={340} /></div>}<div className={turned.current ? undefined : css.turnB}><Back team={team} w={340} /></div></>
          : <Sweater p={actor} teams={view!.teams} w={340} pose="wave" />}
      </div>
      <Puff at={1140} x={960} y={770} w={420} />
      <Board key={actor.name} kind="plank" className={snow.pop} style={drop(d.actor === first.current.actor, 1200)} x={620} y={786} w={680} h={150} pad={54} font="display" tone="amber" lines={1}>{`${actor.name} ${verb}`}</Board>
      <div className={snow.up} style={{ ...at(1900), position: 'absolute', left: 460, top: 940 }}><Board kind="plank" w={1000} h={118} size={50} lines={1}>{status}</Board></div>

      <div className={snow.slideL} style={{ ...at(1700), position: 'absolute', left: 40, top: 284 }}>
        {d.silly ? <SillyBig list={d.silly} /> : <Board kind="panel" w={600} h={400} size={60}>{d.kind === 3 ? 'The word is on the TV. Everybody acts, one person shouts.' : `No talking, no sounds. ${d.alone ? 'Everybody' : 'Their team'} guesses the secret word!`}</Board>}
      </div>
      <div className={snow.slideR} style={{ ...at(2100), position: 'absolute', left: 1290, top: 130, width: 590 }}>
        {practice || d.alone ? <Board kind="panel" w={590} h={360} size={62}>{d.alone ? `Everybody, shout for ${actor.name}!` : 'Each secret word they guess is 50 points for everyone in the team.'}</Board>
          : <Board kind="panel" w={590} h={360} fit={false}><div style={{ textAlign: 'center', lineHeight: 1.12 }}><div style={{ fontSize: 54 }}>How many words will they get?</div><div style={{ fontSize: 44, color: 'var(--amber)', marginTop: 14 }}>{bets ? `${bets} ${bets === 1 ? 'bet' : 'bets'} on the phones` : 'Bet on your phone'}</div></div></Board>}
      </div>
      {ref && <Role key={ref.id} p={ref} label="Referee" teams={view!.teams} x={1330} y={790} w={560} face={150} className={snow.up} style={drop(d.ref === first.current.ref, 2300)} />}
    </>
  )
}
/** The only three words of this turn. */
export const SillyBig = ({ list }: { list: string[] }) => (
  <div style={{ width: 600 }}>
    <Board kind="plank" w={600} h={118} size={50} lines={1}>Only these words:</Board>
    {list.map(x => <Board key={x} kind="slab" w={600} h={136} size={84} font="num" lines={1} pad={56} style={{ marginTop: 14 }}>{x}</Board>)}
  </div>
)

'use client'
import { useMemo, type ReactNode } from 'react'
import { beats, FLOP } from '@/engine/games/likely/beats'
import { makeRng } from '@/engine/rng'
import type { PublicPlayer } from '@/engine/types'
import { Face } from '../../kit/Face'
import { useBeat, useBeats, usePeople, useTv } from '../../live/useShow'
import { Board, Fit, Plus, Puff, Sprite } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Confetti, useCues, useStart } from '../../tv/parts'
import { Snowman } from './Snowman'
import type { LikelyTv } from './Tv'
import s from './likely.module.css'

type Place = LikelyTv['places'][number]
/** where the winner stands, and the others if they share it */
export const STAND: Record<1 | 2 | 3, { x: number; y: number; k: number }[]> = {
  1: [{ x: 1550, y: 1090, k: 0.96 }],
  2: [{ x: 1355, y: 1060, k: 0.72 }, { x: 1710, y: 1060, k: 0.72 }],
  3: [{ x: 1290, y: 1050, k: 0.52 }, { x: 1540, y: 1050, k: 0.6 }, { x: 1790, y: 1050, k: 0.52 }],
}
export const and = (l: string[]) => (l.length < 2 ? l[0] ?? '' : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)

export const Reveal = ({ d, plank }: { d: LikelyTv; plank: ReactNode }) => (d.places.length ? <Drop d={d} plank={plank} /> : <>{plank}<Nobody d={d} /></>)

function useWho() {
  const who = usePeople()
  return (ids: string[]) => ids.map(who).filter((p): p is PublicPlayer => !!p)
}

/** Third and second place each get their moment, the light looks for the winner, and then the hat drops. */
function Drop({ d, plank }: { d: LikelyTv; plank: ReactNode }) {
  const { view } = useTv()
  const at = useStart()
  const people = useWho()
  const b = beats(d.places.length)
  const [first, second, third] = d.places as [Place, Place?, Place?]
  const tops = people(first.ids), shown = tops.slice(0, 3), stand = STAND[Math.max(1, shown.length) as 1 | 2 | 3], one = tops.length === 1
  const more = tops.length - shown.length
  const hunting = useBeat(b.hunt), found = useBeat(b.rise), hatOn = useBeat(b.hat), line = useBeat(b.line), pay = useBeat(b.pay)
  // four people who did not win; the light finds them first
  const near = [...(second?.ids ?? []), ...(third?.ids ?? [])]
  const wrong = useMemo(() => makeRng(1, view!.phase.id).shuffle(view!.people.filter(p => !first.ids.includes(p.id))).sort((x, y) => Number(near.includes(x.id)) - Number(near.includes(y.id))).slice(0, 4), [view!.phase.id]) // eslint-disable-line react-hooks/exhaustive-deps
  const stops = wrong.map((_, i) => b.hunt + 260 + i * (1600 / Math.max(1, wrong.length))), last = b.hunt + 1860
  const rest: SmallProps[] = [
    ...(third ? [{ p: third, title: 'Third place', at0: b.third, x: 330, k: 0.36, gone: hunting }] : []),
    ...(second ? [{ p: second, title: 'Second place', at0: b.second, x: third ? 850 : 590, k: 0.42, aside: hunting }] : []),
  ]
  useCues([
    [0, () => { sound.music('suspense'); sound.fx('whoosh') }],
    ...(third ? [[b.third + 440, () => sound.fx('pop')] as [number, () => void]] : []), ...(second ? [[b.second + 440, () => sound.fx('pop', { pitch: 5 })] as [number, () => void]] : []),
    [b.rise - 2200, () => sound.fx('drumroll')], ...stops.map((t, i) => [t, () => sound.fx('tick', { pitch: i * 2 })] as [number, () => void]),
    [b.rise, () => { sound.fx('slam'); sound.fx('gasp', { gain: 0.6 }) }],
    // the fanfare's big note comes after 520 ms, and lands with the hat
    [b.hat - 520, () => sound.fx('tada')], [b.hat, () => sound.fx('boing', { gain: 0.6 })], [b.hat + 250, () => sound.fx('cheer')],
    [b.line, () => { sound.music('likely'); void sound.say(`/voice/likely-crown-${d.id}.mp3`).catch(() => {}) }], [b.pay, () => sound.fx('sparkle')],
  ])
  return (
    <>
      {found && <Confetti x={1550} y={430} n={130} />}
      {plank}
      {rest.map(r => <Small key={r.title} {...r} />)}
      {!found ? <Snowman {...STAND[1][0]!} className={hunting ? s.tremble : undefined} at={last} />
        : shown.map((p, i) => <Snowman key={p.id} {...stand[i]!} p={p} teams={view!.teams} born={b.rise + 60 + i * 90} className={one ? snow.squash : snow.pop} at={b.rise + i * 90} hatAt={b.hat + i * 130} hat={hatOn} mood={line ? 'love' : hatOn ? 'happy' : 'wow'} />)}
      {found && <><Puff at={b.rise} x={1550} y={one ? 400 : 640} power={1.35} w={one ? 260 : 640} n={80} lumps={16} /><Puff at={b.hat} x={stand[0]!.x} y={one ? 330 : 560} power={0.7} w={280} /></>}
      <Sprite n="bank" w={2000} x={-40} y={956} />
      {hunting && !found && <Hiders wrong={wrong} stops={stops} />}
      {rest.map(r => <SmallSign key={r.title} {...r} />)}
      {hunting && !found && <Light n={wrong.length} stops={stops} last={last} />}
      {!one && found && shown.map((p, i) => <Board key={p.id} kind="tag" font="display" className={snow.pop} style={at(b.rise + 350 + i * 90)} x={stand[i]!.x - (shown.length > 2 ? 120 : 165)} y={958} w={shown.length > 2 ? 240 : 330} h={104} size={56}>{p.name}</Board>)}
      {more > 0 && hatOn && <Board kind="plank" className={snow.pop} style={at(b.hat + 300)} x={1350} y={236} w={380} h={120} size={58}>{`and ${more} more`}</Board>}
      {found && <NameBoard at0={b.hat} names={tops.map(p => p.name)} votes={first.votes} />}
      {line && <div className={snow.up} style={{ ...at(b.line), position: 'absolute', left: 390, top: 712 }}><Board kind="plank" w={760} h={146} size={54}>{d.crown}</Board></div>}
      {pay && <><Plus n={100} className={snow.pop} style={at(b.pay)} x={398} y={884} w={290} /><Board kind="plank" className={snow.pop} style={at(b.pay + 160)} x={700} y={864} w={450} h={130} size={48}>{one ? `You picked ${shown[0]!.name}` : 'You picked a winner'}</Board></>}
      {pay && second && <Plus n={50} reason="Second place" className={snow.pop} style={at(b.pay + 700)} x={85} y={545} w={230} />}
    </>
  )
}

/** The name nobody expected. Or everybody did. */
function NameBoard({ at0, names, votes }: { at0: number; names: string[]; votes: number }) {
  const at = useStart(), many = names.length > 1
  return (
    <div className={snow.drop} style={{ ...at(at0 - 60), position: 'absolute', left: 390, top: 436 }}>
      <Board kind="panel" w={760} h={272} fit={false}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', paddingBottom: 14 }}>
          <Fit max={many ? 86 : 144} w={650} h={many ? 90 : 122} lines={1} style={{ fontFamily: 'var(--display)', fontWeight: 400 }}>{!many ? names[0] : names.length > 3 ? `${names.length} people share it` : "It's a tie!"}</Fit>
          <Fit max={50} w={650} h={56} lines={1}>{`${votes} votes${many ? ' each' : ''}`}</Fit>
        </div>
      </Board>
    </div>
  )
}

interface SmallProps { p: Place; title: string; at0: number; x: number; k: number; aside?: boolean; gone?: boolean }
/** Second place steps aside for the winner; third place sinks into the snow. */
const away = ({ x, aside, gone }: SmallProps) => ({ transform: gone ? 'translateY(700px)' : aside ? `translate(${200 - x * 0.76}px, ${1062 - 1062 * 0.76}px) scale(.76)` : 'none', transformOrigin: '0 0' })

/** Second and third place: a small snowman, or up to three of them. */
function Small(o: SmallProps) {
  const at = useStart()
  const { view } = useTv()
  const shown = useWho()(o.p.ids).slice(0, 3), n = shown.length, size = n > 2 ? o.k * 0.7 : n > 1 ? o.k * 0.82 : o.k, gap = 470 * size + 14
  return (
    <div className={s.move} style={away(o)}>
      <div className={snow.up} style={{ ...at(o.at0), ['--h' as string]: '520px' }}>{shown.map((g, i) => <Snowman key={g.id} x={o.x + (i - (n - 1) / 2) * gap} y={970} k={size} p={g} teams={view!.teams} mood="smug" className={s.live} at={-i * 700} />)}</div>
      <Puff at={o.at0 + 430} x={o.x} y={960} power={0.8} w={380} />
    </div>
  )
}
function SmallSign(o: SmallProps) {
  const at = useStart()
  const list = useWho()(o.p.ids), more = list.length - 3
  return (
    <div className={s.move} style={away(o)}><div className={snow.pop} style={{ ...at(o.at0 + 300), position: 'absolute', left: o.x - 255, top: list.length > 1 ? 872 : 888 }}>
      <Board kind="plank" w={510} h={list.length > 1 ? 204 : 176} fit={false}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <Fit max={42} w={440} h={46} lines={1} style={{ color: 'var(--amber)' }}>{`${o.title}, ${o.p.votes} votes${list.length > 1 ? ' each' : ''}`}</Fit>
          <Fit max={list.length > 1 ? 44 : 60} w={440} h={list.length > 1 ? 88 : 66} lines={list.length > 1 ? undefined : 1} style={{ fontFamily: 'var(--display)', fontWeight: 400 }}>{and([...list.slice(0, 3).map(g => g.name), ...(more > 0 ? [`${more} more`] : [])])}</Fit>
        </div>
      </Board>
    </div></div>
  )
}

const place = (i: number, n: number) => 460 + (i + 0.5) * (760 / Math.max(1, n))

/** Four faces pop out of the snow. Each ducks when the light has seen it. */
function Hiders({ wrong, stops }: { wrong: PublicPlayer[]; stops: number[] }) {
  const { view } = useTv()
  const at = useStart()
  const k = useBeats(stops.length ? [...stops, stops.at(-1)! + 400] : [])
  return (
    <>
      {wrong.map((p, i) => <div key={p.id} className={s.hider} data-up={k <= i + 1} style={{ left: place(i, wrong.length) - 95, top: 790 }}><div className={snow.up} style={{ ...at(stops[0]! - 260 + i * 40), animationDuration: '320ms' }}><Face p={p} size={190} teams={view!.teams} mood={k === i + 1 ? 'wow' : 'smug'} hat="cream" big /></div></div>)}
      <Sprite n="bank" w={2000} x={-40} y={930} />
    </>
  )
}

/** The spotlight skims over the wrong faces and stops at the snowman with the question mark. */
function Light({ n, stops, last }: { n: number; stops: number[]; last: number }) {
  const at = useStart()
  const k = useBeats([...stops, last])
  const [x, y, size] = k > n ? [1550, 560, 1.75] : [place(Math.max(0, k - 1), n), 880, 1]
  return <div className={snow.fade} style={{ ...at((stops[0] ?? last) - 260), animationDuration: '240ms', position: 'absolute', inset: 0 }}><div className={s.light} style={{ transform: `translate(${x}px, ${y}px) scale(${size})` }} /></div>
}

/** Every vote went to a different person, or nobody voted. The snowman can't take it. */
function Nobody({ d }: { d: LikelyTv }) {
  const at = useStart()
  useCues([[0, () => { sound.music('suspense'); sound.fx('drumroll') }], [FLOP.fall, () => { sound.fx('slam'); sound.fx('wahwah') }], [FLOP.fall + 420, () => sound.fx('snowball', { pitch: -7 })], [FLOP.line + 1600, () => sound.music('likely')]])
  return (
    <>
      <Snowman {...STAND[1][0]!} className={s.tremble} at={FLOP.fall - 900} fallAt={FLOP.fall} />
      <Puff at={FLOP.fall + 120} x={1530} y={760} power={1.1} w={420} n={70} lumps={14} /><Puff at={FLOP.fall + 430} x={1400} y={1000} power={1} w={620} lumps={8} />
      <Sprite n="bank" w={2000} x={-40} y={956} />
      <div className={snow.slam} style={{ ...at(FLOP.fall + 100), position: 'absolute', left: 60, top: 500 }}><Board kind="panel" font="display" w={1120} h={260} size={138} lines={1}>{d.silent ? 'Nobody voted!' : 'Nobody agrees!'}</Board></div>
      <div className={snow.up} style={{ ...at(FLOP.line), position: 'absolute', left: 150, top: 782 }}><Board kind="plank" w={940} h={160} size={54}>{d.silent ? 'Is everybody at the food?' : `${d.spread} votes for ${d.spread} different people. No points for anyone.`}</Board></div>
    </>
  )
}

import type { PublicPlayer, Team } from '@/engine/types'
import { Face } from '../../kit/Face'
import { usePeople, useTv } from '../../live/useShow'
import { Board, Plus, Puff, Sprite, TeamScarf } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Confetti, music, useCues, useStart } from '../../tv/parts'
import { and } from './Culprit'
import type { Caps, Cell } from './ice'
import { Slab } from './Slab'
import type { BluffTv } from './Tv'
import s from './bluff.module.css'

const BOX = { x: 390, y: 512, w: 1140, h: 206 }

/** The one slab that held turns to gold in the middle, with everybody who stood on it. */
export function Truth({ d, i, from, caps, most, at0, move, teams }: { d: BluffTv; i: number; from: Cell; caps: Caps; most: number; at0: number; move: number; teams: Team[] }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople()
  const list = (ids: string[]) => ids.map(who).filter((p): p is PublicPlayer => !!p)
  const o = d.options[i]!, dry = list(o.picked), wrote = list(d.wrote), f = 132, room = 9, shown = dry.slice(0, dry.length > room ? room - 1 : room), more = dry.length - shown.length
  const best = d.options.filter(x => x.teams.length && x.picked.length === most && !x.truth), winners = [...new Set(best.flatMap(x => x.teams))]
  const k0 = from.w / BOX.w, fromY = from.y + from.h - 8 - from.slab, everybody = dry.length >= view!.people.length, wet = d.options.some(x => !x.truth && x.picked.length)
  useCues([
    [at0 - 200, () => sound.fx('tada')], [at0, () => { sound.fx('slam', { gain: 0.8 }); sound.fx('correct') }],
    ...(dry.length ? [[at0 + 300, () => sound.fx('cheer')]] : [[at0 + 350, () => sound.fx('goat')], [at0 + 1200, () => sound.fx('wahwah')]]) as [number, () => void][],
    [at0 + 900, () => sound.fx('stamp')], [at0 + 1300, () => { music('bluff'); sound.fx('sparkle') }],
    ...(wrote.length ? [[at0 + 1900, () => { sound.fx('slam'); sound.fx('zaghrouta', { at: 150, gain: 0.7 }) }] as [number, () => void]] : []),
  ])
  return (
    <>
      {dry.length > 0 && <Confetti x={960} y={520} n={everybody ? 170 : 110} />}
      <div className={s.rise} style={{ ...at(at0 - move), ['--x0' as string]: `${from.x - BOX.x}px`, ['--y0' as string]: `${fromY - BOX.y}px`, ['--k0' as string]: k0, left: BOX.x, top: BOX.y, width: BOX.w, height: BOX.h }}>
        <i className={s.shadow} />
        <Slab letter={i} caps={{ ...caps, px: Math.min(100, Math.round(caps.px / k0)) }} w={BOX.w} h={BOX.h} />
        <div className={s.shine} style={at(at0)}><Slab letter={i} caps={{ ...caps, px: Math.min(100, Math.round(caps.px / k0)) }} w={BOX.w} h={BOX.h} gold /></div>
        <div style={{ position: 'absolute', left: 0, right: 0, top: -f + 20, display: 'flex', justifyContent: 'center' }}>
          {shown.map((p, k) => <span key={p.id} className={s.cheer} style={{ ...at(at0 + 120 + k * 60), margin: `0 ${-f * 0.05}px`, lineHeight: 0 }}><Face p={p} size={f} teams={teams} mood="love" ring="amber" /></span>)}
          {more > 0 && <span className={s.cheer} style={at(at0 + 120)}><b className={s.more} style={{ width: f, height: f, fontSize: f * 0.34 }}>+{more}</b></span>}
          {!dry.length && <span className={snow.drop} style={{ ...at(at0 + 60), marginTop: -34 }}><Sprite n="goat" w={176} /></span>}
        </div>
      </div>
      <Puff at={at0} x={960} y={690} power={1.3} w={1100} n={90} lumps={14} />
      {dry.length > 0 ? <Plus n={100} reason="Found the truth" className={snow.pop} style={at(at0 + 900)} x={40} y={500} w={300} />
        : <Board kind="plank" className={snow.pop} style={at(at0 + 900)} x={24} y={500} w={350} h={190} size={50} lines={3}>Only the goat knew. No points for the goat.</Board>}
      {winners.length > 0 ? (
        <div className={snow.pop} style={{ ...at(at0 + 1300), position: 'absolute', left: 1552, top: winners.length > 2 ? 384 : 440, width: 350, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: winners.length > 2 ? 3 : 8 }}>
          {winners.slice(0, 6).map(t => <TeamScarf key={t} team={teams[t]!} w={[350, 350, 300, 290, 270, 240][winners.length] ?? 220} />)}
          <Plus n={100} reason={winners.length > 1 ? 'Best lies' : 'Best lie'} w={250} />
        </div>
      ) : dry.length > 0 && <Board kind="plank" className={snow.pop} style={at(at0 + 1300)} x={1550} y={500} w={350} h={190} size={54} lines={wet ? 3 : 2}>{wet ? 'The game told the best lie' : 'Nobody got wet!'}</Board>}
      <div className={snow.up} style={{ ...at(at0 + 900), position: 'absolute', left: 230, top: 800 }}><Board kind="plank" w={1460} h={196} size={58}>{d.fact}</Board></div>
      {wrote.length > 0 && (
        <div className={snow.slam} style={{ ...at(at0 + 1900), position: 'absolute', left: 1470, top: 60, width: 430, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div style={{ display: 'flex', marginBottom: -26, lineHeight: 0 }}>{wrote.slice(0, 3).map(p => <Face key={p.id} p={p} size={150} teams={teams} mood="smug" />)}</div>
          <Board kind="plank" tone="amber" font="display" w={430} h={184} size={58} lines={2}>{`${wrote.length > 2 ? `${wrote.length} people` : and(wrote.map(p => p.name))} wrote the TRUTH!`}</Board>
        </div>
      )}
    </>
  )
}

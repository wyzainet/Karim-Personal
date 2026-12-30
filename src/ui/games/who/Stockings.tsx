'use client'
import { SUSPECTS } from '@/engine/games/who/words'
import type { Mood } from '../../critter/looks'
import { Face } from '../../kit/Face'
import { useBeat, usePeople } from '../../live/useShow'
import { Board, Sprite } from '../../snow'
import snow from '../../snow/snow.module.css'
import { ANSWER, useStart } from '../../tv/parts'
import { SuspectFace } from './Suspects'
import s from './who.module.css'

const NEVER = 1e9
/** Left edge of each stocking: the fire stays visible between the two pairs. */
export const SPOT: Record<number, number[]> = { 1: [501], 2: [151, 853], 3: [14, 288, 853], 4: [14, 288, 716, 990] }

/** A guest, or one of the four made-up suspects of the practice round. */
export function Somebody({ id, size, mood, ring }: { id: string; size: number; mood?: Mood; ring: 'cream' | 'amber' }) {
  const p = usePeople()(id)
  if (p) return <Face p={p} size={size} mood={mood} ring={ring} big />
  return SUSPECTS.some(x => x.id === id) ? <SuspectFace id={id} size={size} mood={mood} ring={`/snow/wool/ring-${ring}-480.webp`} /> : null
}
export function useName(): (id: string) => string {
  const who = usePeople()
  // the host may take a guest off the list while their stocking hangs there
  return id => who(id)?.name ?? SUSPECTS.find(x => x.id === id)?.name ?? 'Went home'
}

export interface Ending {
  author: string
  /** the first faces to go, and when */
  drops: string[]; dropAt: number[]
  /** when the mask is off, and when everyone sees how the votes went */
  punch: number; count: number
  /** percent of the guesses per name; null when nobody guessed */
  share: Record<string, number> | null
}

/** One stocking per name on the mantelpiece, with the face looking out of it. `rise`: when the first one comes up. */
export function Stockings({ names, rise, end }: { names: string[]; rise?: number; end?: Ending }) {
  const spots = SPOT[names.length] ?? SPOT[4]!
  return <>{names.map((id, i) => <Stocking key={id} id={id} i={i} x={spots[i]!} rise={rise} end={end} />)}</>
}

function Stocking({ id, i, x, rise = 0, end }: { id: string; i: number; x: number; rise?: number; end?: Ending }) {
  // a long name goes on two lines, so that it can be read from the sofa
  const at = useStart(), who = useName()(id), two = who.length > 11 && /[ -]/.test(who)
  const k = end ? end.drops.indexOf(id) : -1, drop = k < 0 ? NEVER : end!.dropAt[k]!, last = !!end && k < 0 && id !== end.author, right = id === end?.author
  // the mask tells it first; the stockings only agree half a second later
  const dropped = useBeat(drop), over = useBeat(end ? end.punch + 520 : NEVER), dark = useBeat(k < 0 ? NEVER : drop + 420) || (over && last), won = over && right
  const face = (
    <div className={dropped ? s.tumble : last && over ? s.sink : end ? undefined : s.peek} style={{ ...at(dropped ? drop : rise + 300 + i * 190), position: 'absolute', left: 42, top: 6, lineHeight: 0, zIndex: dropped ? 3 : 0, ['--x' as string]: `${i % 2 ? 130 : -90}px`, ['--r' as string]: `${i % 2 ? 200 : -200}deg` }}>
      <Somebody id={id} size={216} ring={won ? 'amber' : 'cream'} mood={won ? 'love' : dropped || (last && over) ? 'sad' : end ? 'wow' : 'happy'} />
    </div>
  )
  return (
    <div className={`${s.stocking} ${end ? s.rattle : s.rise}`} style={{ ...at(end ? i * 70 : rise + i * 190), left: x }}>
      <div className={dark ? undefined : s.hang} style={{ position: 'absolute', inset: 0, animationDelay: `${-i * 1300}ms` }}>
        <div className={s.lift} style={won ? { transform: 'translateY(-30px) scale(1.07)' } : undefined}>
          {face}
          <div className={dark ? s.dark : undefined} style={{ position: 'absolute', inset: 0, zIndex: 1 }}>
            <Sprite n="stocking" w={286} tint={ANSWER[i % ANSWER.length]} x={-30} y={164} />
            {two ? <Board kind="tag" font="display" w={276} h={146} x={12} y={168} size={36} pad={22} lines={2} style={{ paddingTop: 30, paddingBottom: 26 }}>{who}</Board>
              : <Board kind="tag" font="display" w={276} h={100} x={12} y={202} size={46} pad={who.length > 11 ? 14 : 28}>{who}</Board>}
          </div>
          {end?.share && <div className={`${s.share} ${snow.num} ${snow.pop}`} style={{ ...at(end.count + i * 90), zIndex: 2 }}>{end.share[id] ?? 0}%</div>}
        </div>
      </div>
    </div>
  )
}

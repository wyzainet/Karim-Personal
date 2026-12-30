'use client'
import { BEATS } from '@/engine/games/clash/beats'
import type { PublicPlayer } from '@/engine/types'
import { usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { Fit, mix, Mound, Puff } from '../../snow'
import snow from '../../snow/snow.module.css'
import { ANSWER, useStart } from '../../tv/parts'
import tv from '../../tv/tv.module.css'
import css from './clash.module.css'

const X = 60, Y = 404, W = 670, H = 226, GAP = 30
const spot = (i: number) => ({ x: X + (i % 2) * (W + GAP), y: Y + Math.floor(i / 2) * (H + 10) })

/** The wrong boards, in the order they drop: the one that tempted most people stays up longest. */
export const dropOrder = (picked: string[][], right: number) => [0, 1, 2, 3].filter(i => i !== right).sort((a, b) => picked[a]!.length - picked[b]!.length || a - b)

/**
 * The four answers on red posts in the snow. While people choose they pop up at `from` ms (after the question was read).
 * On the reveal everybody stands in front of the board they picked, and sinks into the snow with it if it was wrong.
 */
export function Boards({ choices, from = 0, picked, right }: { choices: string[]; from?: number; picked?: string[][]; right?: number }) {
  const at = useStart()
  const shown = picked !== undefined && right !== undefined, order = shown ? dropOrder(picked, right) : []
  const most = Math.max(0, ...(picked ?? []).map(p => p.length)), 
    // two lines of answer need the room above the faces
    tight = choices.some(c => c.length > 18), size = tight ? 72 : most <= 6 ? 98 : 80
  return (
    <>
      {choices.map((c, i) => {
        const { x, y } = spot(i), col = ANSWER[i]!, won = shown && i === right, falls = shown && !won ? BEATS.drop[order.indexOf(i)]! : null
        return (
          <div key={i} className={shown ? undefined : tv.rise} style={{ ...at(from + i * 150), position: 'absolute', left: x, top: y, width: W, height: H }}>
            <div className={falls !== null ? tv.fall : won ? tv.win : undefined} style={{ ...at(falls ?? BEATS.right), position: 'absolute', inset: 0 }}>
              {[4, W - 24].map(p => <i key={p} className={tv.post} style={{ left: p, height: H + 8 }} />)}
              <div className={tv.answer} style={{ height: H - 62, background: `repeating-linear-gradient(90deg,rgba(255,255,255,.055) 0 3px,transparent 3px 7px),linear-gradient(${mix(col, '#ffffff', 0.14)},${col} 40%,${mix(col, '#000000', 0.28)})`, borderColor: mix(col, '#ffffff', 0.4) }}>
                <b className={snow.num} style={{ color: col }}>{'ABCD'[i]}</b>
                <Fit max={54} w={W - 214} h={106} style={{ justifyContent: 'flex-start', textAlign: 'left', marginTop: c.length > 18 ? -14 : 0 }}>{c}</Fit>
              </div>
              {won && <div className={`${snow.pop} ${tv.gold}`} style={{ ...at(BEATS.right + 60), height: H - 42 }} />}
            </div>
            {shown && <Pickers ids={picked[i]!} size={size} falls={falls} />}
            <Mound w={W + 52} h={66} x={-26} y={H - 46} seed={i} />
          </div>
        )
      })}
      {order.map((i, k) => <Puff key={i} at={BEATS.drop[k]! + 580} x={spot(i).x + W / 2} y={spot(i).y + H} w={W} power={0.8} />)}
    </>
  )
}

function Pickers({ ids, size, falls }: { ids: string[]; size: number; falls: number | null }) {
  const at = useStart()
  const who = usePeople()
  const { view } = useTv()
  const all = ids.map(who).filter((p): p is PublicPlayer => !!p), room = Math.floor((W - 40) / (size * 0.84))
  const list = all.slice(0, all.length > room ? room - 1 : room), more = all.length - list.length
  return (
    <div className={css.pickers} style={{ top: H - size - (size < 80 ? 6 : 12) }}>
      {list.map((p, k) => (
        <span key={p.id} className={snow.pop} style={{ ...at(BEATS.faces + k * 55), margin: `0 ${-size * 0.07}px` }}>
          <span className={`${css.picker} ${falls !== null ? css.sink : k < 8 ? css.hop : ''}`} style={{ ...at(falls !== null ? falls + 90 + k * 25 : BEATS.right + 200 + k * 70), ['--r' as string]: `${(k * 37) % 31 - 15}deg`, display: 'block' }}><Face p={p} size={size} teams={view!.teams} /></span>
        </span>
      ))}
      {more > 0 && <span className={`${tv.more} ${snow.pop}`} style={at(BEATS.faces + list.length * 55)}>+{more}</span>}
    </div>
  )
}

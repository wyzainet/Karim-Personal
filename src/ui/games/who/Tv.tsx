'use client'
import { useEffect, useRef } from 'react'
import { voiceMs } from '@/engine/phase'
import { useSecondsLeft, useTv } from '../../live/useShow'
import { Backdrop, Board, Fire, Rope } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Clock, music, useCues, useStart } from '../../tv/parts'
import { Masked, MID } from './Masked'
import { Paper, Where } from './Paper'
import { Reveal } from './Reveal'
import { Stockings } from './Stockings'
import s from './who.module.css'

export interface WhoTv {
  i: number; n: number; step: 'ask' | 'reveal'
  /** our sentence, and what somebody wrote */
  lead: string; text: string
  names: string[]
  /** a made-up round with a goat in it */
  made: boolean
  // only on the reveal screen
  author?: string; drops?: string[]; of?: number; right?: number; fooled?: boolean; share?: Record<string, number>; line?: string
}

/** Game 4 by the fireplace. A secret on a paper note, four stockings with faces, and somebody in a balaclava who hopes for the best. */
export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as WhoTv
  return d.step === 'ask' ? <Guess d={d} /> : <Reveal d={d} />
}

function Guess({ d }: { d: WhoTv }) {
  const { view, live } = useTv()
  const at = useStart()
  const p = view!.phase, left = useSecondsLeft(), n = ((live.answered as string[] | undefined) ?? view!.answered).length
  // our sentence is read out first, then come their words, and all four faces are there before the answers open
  const words = Math.max(1250, voiceMs(p.say) - 150), rise = Math.max(700, Math.min(words + 900, p.opensAt - p.startsAt - 1700))
  useCues([
    [0, () => music('who')], [120, () => sound.fx('whoosh', { gain: 0.6 })], [700, () => sound.fx('snap')], [words, () => sound.fx('pageflip')],
    ...d.names.map((_, i) => [rise + 850 + i * 190, () => sound.fx('pop', { pitch: [0, 5, 7, 12][i]!, gain: 0.8 })] as [number, () => void]),
  ])
  usePops(n, p.id)
  return (
    <>
      <Backdrop n="chalet" dim={0.06} /><Fire />
      <Masked round={d.i} answers={n} nervous={left !== null && left <= 5 && p.pausedAt === null} />
      <Paper lead={d.lead} text={d.text} words={words} />
      <Stockings names={d.names} rise={rise} />
      <Where d={d} />
      {/* the sign hangs around their neck */}
      <div className={s.sign} style={{ ...at(rise + 500), position: 'absolute', left: 1262, top: 0, width: 600, height: 960, transformOrigin: '50% 600px' }}>
        <Rope x={210} y1={690} y2={800} style={{ rotate: '14deg' }} /><Rope x={390} y1={690} y2={800} style={{ rotate: '-14deg' }} />
        <Board kind="plank" x={0} y={776} w={600} h={156} size={62}><span style={{ color: 'var(--amber)' }}>Who wrote this?</span><br />Vote on your phone</Board>
      </div>
      <Clock x={1666} y={12} size={240} />
      {n > 0 && <div className={snow.pop} style={{ position: 'absolute', left: MID - 235, top: 936 }}><Board kind="tag" w={470} h={112} size={44} pad={30}>{n >= view!.people.length ? 'All in!' : `${n} of ${view!.people.length} have answered`}</Board></div>}
    </>
  )
}

/** A tick for every answer, a little higher each time. Never whose: the author's own tap would give them away. */
function usePops(n: number, id: string) {
  const was = useRef({ id, n })
  useEffect(() => {
    if (was.current.id === id && n > was.current.n) sound.fx('pop', { pitch: [0, 2, 4, 7, 9][n % 5]! + 12 * Math.floor((n % 15) / 5), gain: 0.6 })
    was.current = { id, n }
  }, [n, id])
}

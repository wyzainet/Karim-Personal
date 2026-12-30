'use client'
import { useTv } from '../../live/useShow'
import { Backdrop, Board } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Clock, CrowdStrip, Question, useCues, useStart } from '../../tv/parts'
import { Reveal, STAND } from './Reveal'
import { Speech } from './Speech'
import { Snowman } from './Snowman'
import { useSnowballs } from './votes'

export interface LikelyTv {
  i: number; n: number; text: string; step: 'vote' | 'reveal' | 'speech'
  id: string; crown: string; places: { votes: number; ids: string[] }[]; crowned: string[]
  /** nobody voted at all */
  silent: boolean
  /** how many different people got a vote */
  spread: number
  speech: Record<string, string>
}

/** Game 6 on the village square. Every vote is a snowball; the snowman built from them wears the winner's face. */
export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as LikelyTv
  return (
    <>
      <Backdrop n="square" dim={d.step === 'vote' ? 0.12 : 0.2} />
      {d.step === 'vote' ? <Vote d={d} /> : d.step === 'reveal' ? <Reveal d={d} plank={<Plank d={d} still />} /> : <><Plank d={d} still /><Speech d={d} /></>}
    </>
  )
}

function Plank({ d, still }: { d: LikelyTv; still?: boolean }) {
  const { view } = useTv()
  // a practice says so by itself
  return <Question top={view!.phase.practice ? '' : `Question ${d.i + 1} of ${d.n}`} w={1200} h={330} size={82} still={still}>{`Who is most likely to ${d.text}?`}</Question>
}

function Vote({ d }: { d: LikelyTv }) {
  const at = useStart()
  const { box, share, balls } = useSnowballs()
  useCues([[0, () => { sound.music('likely'); void sound.ready('suspense') }], [500, () => sound.fx('slam', { gain: 0.6 })], [1100, () => sound.fx('pop')]])
  // the bottom ball first, then the middle, then the head
  const grow = [Math.min(1, 0.1 + share * 2.4), clamp((share - 0.34) * 3), clamp((share - 0.66) * 4.2)] as [number, number, number]
  return (
    <>
      <Snowman {...STAND[1][0]!} grow={grow} />
      <Plank d={d} />
      <Clock x={56} y={446} size={310} />
      <Board kind="plank" className={snow.pop} style={at(1100)} x={400} y={470} w={760} h={156} size={68}>Vote on your phone</Board>
      <div ref={box}><CrowdStrip label={[400, 640]} /></div>
      {balls}
    </>
  )
}
const clamp = (v: number) => Math.max(0, Math.min(1, v))

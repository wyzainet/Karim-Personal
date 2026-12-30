'use client'
import type { RevealPlan } from '@/engine/games/bluff/reveal'
import { useBeats, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound, tone } from '../../sound'
import { Clock, CrowdStrip, music, Question, useCues, useStart } from '../../tv/parts'
import { Holes } from './Fishing'
import { capitals, pickSpots, signSpot } from './ice'
import { Reveal } from './Reveal'
import { Slab, wordRoom } from './Slab'
import s from './bluff.module.css'

export interface TvOption { id: string; text: string; truth: boolean; teams: number[]; by: string[]; picked: string[] }
export interface BluffTv {
  i: number; n: number; text: string; step: 'write' | 'vote' | 'pick' | 'reveal'
  /** vote: the teams with more than one idea, and how many people of each team wrote something */
  choosing: number[]; caught: number[]
  options: TvOption[]; plan: RevealPlan; fact: string; wrote: string[]
}

/** Game 2 on the frozen lake: fish for lies, choose a slab of ice, and see who gets wet. */
export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as BluffTv
  return (
    <>
      <Backdrop n="lake" dim={d.step === 'reveal' ? 0.26 : 0.16} />
      {d.step === 'write' ? <Write d={d} /> : d.step === 'vote' ? <Vote d={d} /> : d.step === 'pick' ? <Pick d={d} /> : <Reveal d={d} />}
    </>
  )
}

/** The fact with its hole, or with the answer in the hole. */
export function Fact({ d, still, answer }: { d: BluffTv; still?: boolean; answer?: string }) {
  const { view } = useTv()
  // a comma right after the hole stays with the hole
  const [before, after = ''] = d.text.split('____'), glued = /^\S*/.exec(after)![0]
  return (
    <Question top={view!.phase.practice ? '' : `Fact ${d.i + 1} of ${d.n}`} size={82} still={still}>
      {before}<span style={{ whiteSpace: 'nowrap' }}><span className={s.gap}>{answer ? <b>{answer}</b> : <i />}{' '}</span>{glued}</span>{after.slice(glued.length)}
    </Question>
  )
}

const TIPS = ['Boring lies work best.', 'Tap the heart on a good one.', "Don't laugh. They can see you.", 'Would your mother believe it?', 'Whisper. The others are listening.', 'You can still change it.']
function Write({ d }: { d: BluffTv }) {
  const { view, live } = useTv()
  const at = useStart(), who = usePeople()
  const opens = view!.phase.opensAt - view!.phase.startsAt
  const beats = Array.from({ length: 8 }, (_, i) => opens + 4000 + i * 7000), tip = useBeats(beats)
  // one fish for everybody who has written something
  const caught = view!.teams.map(() => 0)
  for (const id of (live.answered as string[] | undefined) ?? view!.answered) { const t = who(id)?.team; if (t != null) caught[t]!++ }
  useCues([[0, () => music('bluff')], [560, () => sound.fx('slam', { gain: 0.6 })], [opens - 500, () => sound.fx('pop')]])
  return (
    <>
      <Fact d={d} />
      <Clock />
      <Board kind="plank" className={snow.pop} style={at(opens - 500)} x={50} y={392} w={760} h={132} size={64} lines={1}>Write a lie on your phone</Board>
      {tip > 0 && <Board key={tip} kind="tag" className={snow.pop} x={840} y={400} w={620} h={116} size={48}>{TIPS[(tip - 1 + d.i * 2) % TIPS.length]}</Board>}
      <Holes caught={caught} />
      <CrowdStrip label={[1488, 384]} />
    </>
  )
}

function Vote({ d }: { d: BluffTv }) {
  const { view } = useTv()
  const at = useStart()
  useCues([[0, () => music('bluff')], [250, () => sound.fx('pop')], [700, () => sound.fx('boing', { gain: 0.6 })]])
  return (
    <>
      <Fact d={d} still />
      <Clock />
      <Board kind="plank" className={snow.pop} style={at(250)} x={50} y={392} w={1000} h={132} size={64} lines={1}>Pick your team&#39;s best lie</Board>
      <Holes caught={d.caught} choosing={d.choosing} />
      <CrowdStrip who={view!.people.filter(p => p.team != null && d.choosing.includes(p.team))} label={false} />
    </>
  )
}

function Pick({ d }: { d: BluffTv }) {
  const at = useStart()
  const n = d.options.length, spots = pickSpots(n), sign = signSpot(n)
  const caps = capitals(d.options.map(o => o.text), ...wordRoom(spots[0]!.w, spots[0]!.h), 62)
  const inAt = (i: number) => 450 + i * 220
  useCues([[0, () => { music('bluff'); sound.fx('whoosh') }], ...d.options.map((_, i) => [inAt(i) + 480, () => sound.fx('stamp', { pitch: tone(i) / 3, gain: 0.8 })] as [number, () => void]), [inAt(n) + 400, () => sound.fx('pop')]])
  return (
    <>
      <Fact d={d} still />
      <Clock />
      {d.options.map((o, i) => (
        <div key={o.id} className={i % 2 ? snow.slideR : snow.slideL} style={{ ...at(inAt(i)), position: 'absolute', left: spots[i]!.x, top: spots[i]!.y, width: spots[i]!.w, height: spots[i]!.h }}>
          <i className={s.shadow} />
          <div className={s.float} style={{ ['--d' as string]: `${-i * 900}ms` }}><Slab letter={i} caps={caps[i]!} w={spots[i]!.w} h={spots[i]!.h} /></div>
        </div>
      ))}
      <CrowdStrip label={[sign.x + 480, sign.y]} />
      <Board kind="plank" className={snow.pop} style={at(inAt(n) + 200)} x={sign.x} y={sign.y} w={460} h={136} pad={14} size={56} lines={2}>Find the truth on your phone</Board>
    </>
  )
}

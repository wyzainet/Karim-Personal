'use client'
import { useEffect, useMemo, useState } from 'react'
import type { PlayerId } from '@/engine/types'
import { sceneTime, useBeat, useClient, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board, Puff } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound } from '../../sound'
import { Clock, CrowdStrip, Question, Tag, useCues, useStart } from '../../tv/parts'
import { Guess, Reveal } from './Guess'
import { Crown, Gift, Vote } from './Wall'
import { IDLE } from './idle'
import { Sketch, tall } from './Window'

export type Card = { id: string; text?: string; who?: PlayerId; by?: PlayerId; votes?: number }
export interface DoodleTv {
  step: 'draw' | 'cats' | 'guess' | 'reveal' | 'vote' | 'crown' | 'gift'; round: 0 | 1 | 2; kind: 'scene' | 'portrait'
  cats: { id: string; by: PlayerId }[]
  i: number; n: number; id: string; choices: string[]
  right: number; by: PlayerId; picks: PlayerId[][]; hits: number; all: number; line: string; text?: string; who?: PlayerId
  wall: Card[]; winners: Card[]; rest: Card[]
  pairs: { id: string; who: PlayerId; by: PlayerId }[]
}

/** Game 1: the frosted windows of a mountain hut at night. Every drawing appears on the glass, line by line. */
export function Tv() {
  const { view } = useTv()
  const d = view!.data as unknown as DoodleTv
  return (
    <>
      <Backdrop n="wall" dim={0.16} />
      {d.step === 'draw' && <Draw d={d} />}
      {d.step === 'cats' && <Cats d={d} />}
      {d.step === 'guess' && <Guess d={d} />}
      {d.step === 'reveal' && <Reveal d={d} />}
      {d.step === 'vote' && <Vote d={d} />}
      {d.step === 'crown' && <Crown d={d} />}
      {d.step === 'gift' && <Gift d={d} />}
    </>
  )
}

/** Counts 0, 1, 2 … every `ms` of the scene; stands still in a pause and is right after a reload. */
export function useStep(ms: number, from = 0): number {
  const c = useClient()
  const { view } = useTv()
  const p = view!.phase, [, poke] = useState(0), k = Math.floor((sceneTime(p, c.now()) - from) / ms)
  useEffect(() => {
    if (p.pausedAt !== null) return
    const t = setTimeout(() => poke(x => x + 1), Math.max(20, p.startsAt + from + (k + 1) * ms - c.now() + 8))
    return () => clearTimeout(t)
  }, [k, p.id, p.startsAt, p.pausedAt, ms, from]) // eslint-disable-line react-hooks/exhaustive-deps
  return Math.max(0, k)
}

const TIPS = [
  ['No letters. No words. Just art.', 'Stick people are people too.', 'It does not have to be good. It has to be funny.', 'Big ideas. Big lines. Fill the paper.', 'Fingers only. No noses.'],
  ['They are in this room. Have a good look.', 'Look up. Stare. Draw. Say nothing.', 'Big nose? Now it is bigger.', 'Be kind. Or be honest. Not both.', 'No names on the paper, please.'],
]
const BUSY = [(n: string, k: number) => `${n} is on line ${k}.`, (n: string, k: number) => `${k} lines from ${n}. Somebody stop them.`, (n: string, k: number) => `Line ${k}. ${n} is not finished.`]

function Draw({ d }: { d: DoodleTv }) {
  const at = useStart(), who = usePeople()
  const { view, live } = useTv()
  const p = view!.phase, open = useBeat(p.opensAt - p.startsAt - 900), k = useStep(8000, 1200), say = useStep(6500, p.opensAt - p.startsAt + 1500)
  useCues([[0, () => sound.music('doodle')], [400, () => sound.fx('slam', { gain: 0.6 })], [Math.max(1200, p.opensAt - p.startsAt - 300), () => sound.fx('ding')]])
  const done = new Set<string>((live.answered as string[] | undefined) ?? view!.answered), people = view!.people, n = people.filter(q => done.has(q.id)).length
  // who is busiest right now, so the jokes are true
  const lines = (live.strokes ?? {}) as Record<string, number>
  const joke = useMemo(() => {
    const top = Object.entries(lines).filter(([id, x]) => x >= 9 && !done.has(id) && who(id)).sort((a, b) => b[1] - a[1]), tips = TIPS[d.round === 2 ? 1 : 0]!
    if (say % 2 === 1 && top.length) { const [id, x] = top[Math.floor(say / 2) % Math.min(3, top.length)]!; return BUSY[Math.floor(say / 2) % 3]!(who(id)!.name, x) }
    return tips[Math.floor(say / 2) % tips.length]!
  }, [say, d.round]) // eslint-disable-line react-hooks/exhaustive-deps
  const title = d.round === 0 ? 'Everybody draws a cat' : d.round === 1 ? 'Draw what your phone tells you' : 'Draw the person on your phone'
  return (
    <>
      <Sketch className={snow.up} style={at(0)} x={34} y={4} w={756} seed={0} strokes={IDLE[k % IDLE.length]} k={k} ms={6200} from={1200 + k * 8000 + 300} label="A mitten drawing on a frosty window" />
      <Question x={830} y={112} w={1050} h={270} size={88}>{title}</Question>
      <Tag x={846}>{d.round ? `Round ${d.round} of 2` : undefined}</Tag>
      {open ? <Board key={say} kind="panel" className={snow.pop} x={830} y={452} w={640} h={330} size={64}>{joke}</Board>
        : <Board kind="panel" className={snow.pop} style={at(1500)} x={930} y={452} w={850} h={280} size={70} tone="amber">{d.round === 2 ? 'Somebody else is drawing you.' : 'Look at your phone. Tell nobody.'}</Board>}
      <Clock x={1510} y={424} size={340} />
      {n > 0 && <Board kind="tag" className={snow.pop} x={1500} y={760} w={370} h={104} size={46}>{n === people.length ? 'Everybody is done!' : `${n} of ${people.length} are done`}</Board>}
      <CrowdStrip label={false} />
    </>
  )
}

const CAT_SAID = ['A cat. Probably.', 'Vets hate this trick.', 'It has seen things.', 'Nine lives. One leg.', 'Please feed it.', 'Do not stroke.']
/** Practice: up to six cats at once, just for a laugh. */
function Cats({ d }: { d: DoodleTv }) {
  const at = useStart(), who = usePeople(), n = d.cats.length, w = n <= 3 ? 390 : 330, per = n <= 3 ? n : Math.ceil(n / 2), h = tall(w)
  useCues([[0, () => sound.music('doodle')], ...d.cats.map((_, i) => [300 + i * 160, () => sound.fx('pop', { pitch: i * 2 })] as [number, () => void]), [4300, () => sound.fx('laugh')]])
  if (!n) return <><Puff at={740} x={960} y={620} w={1100} /><Board kind="panel" className={snow.drop} style={at(300)} x={410} y={330} w={1100} h={330}>The cats have run away. Good enough for a practice.</Board><Tag /></>
  const gap = n <= 3 ? 650 : 604, W = (per - 1) * gap + w
  return (
    <>
      {d.cats.map((c, i) => {
        const row = Math.floor(i / per), inRow = row ? n - per : per, x = (1920 - W) / 2 - 60 + (i % per) * gap + ((per - inRow) * gap) / 2, y = n <= 3 ? 230 : 96 + row * 476
        return (
          <div key={c.id} className={snow.drop} style={{ ...at(100 + i * 160), position: 'absolute', left: x, top: y, width: w, height: h }}>
            <Sketch x={0} y={0} w={w} seed={i} id={c.id} ms={3000} from={900 + i * 120} label="A cat" />
            <Board kind="tag" x={w / 2 - 210} y={h - 52} w={420} h={104} size={44}>{who(c.by) ? `By ${who(c.by)!.name}` : 'By nobody'}</Board>
            <div className={snow.pop} style={{ ...at(4400 + i * 260), position: 'absolute', left: Math.min(w - 34, 1906 - 290 - x), top: 30 + (i % 2) * 50, zIndex: 4 }}><Board kind="tag" w={290} h={150} size={46} lines={2}>{CAT_SAID[i % CAT_SAID.length]}</Board></div>
          </div>
        )
      })}
      <Tag />
    </>
  )
}

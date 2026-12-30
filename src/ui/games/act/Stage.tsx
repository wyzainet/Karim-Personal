'use client'
/** What the screens of this game share: people who dance, the pile of snowballs, the signpost with the guessed words. */
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { PublicPlayer, Team } from '@/engine/types'
import { Face } from '../../kit/Face'
import type { Mood } from '../../critter/looks'
import { useTv } from '../../live/useShow'
import { Board, calm, Fit, Mound, Sprite, Sweater, type Pose } from '../../snow'
import snow from '../../snow/snow.module.css'
import { Tag } from '../../tv/parts'
import { ROUND, type Base } from './words'
import css from './act.module.css'

/** Top left on every screen: "Round 1 of 3: Silent", or `short` without the name. A practice has no rounds, and the Tag says so by itself. */
export const Where = ({ d, short }: { d: Base; short?: boolean }) => { const { view } = useTv(); return <Tag>{view!.phase.practice ? undefined : `Round ${d.r + 1} of ${d.rounds}${short ? '' : `: ${ROUND[d.kind].name}`}`}</Tag> }

/** Arms only, [left, right] in degrees: a chicken, a swimmer, a traffic policeman, somebody who has seen a spider. */
const MOVES: [number, number][] = [[62, 150], [96, 96], [140, 34], [20, 120], [160, 160], [84, 20], [118, 118], [40, 70], [150, 88], [30, 30]]

/** Somebody acting with their whole body. `happy` for the moment after a word; `fast` in the last ten seconds. */
export function Dancer({ p, w, teams, x, y, happy, fast, seed = 0, pace = 1500, className, style }: { p: PublicPlayer; w: number; teams: Team[]; x?: number; y?: number; happy?: boolean; fast?: boolean; seed?: number; pace?: number; className?: string; style?: CSSProperties }) {
  const [k, step] = useState(seed), box = useRef<HTMLDivElement>(null)
  const ms = fast ? pace * 0.55 : pace
  useEffect(() => { if (calm()) return; const t = setInterval(() => step(n => n + 1), ms); return () => clearInterval(t) }, [ms])
  // speeds up without a jump
  useEffect(() => { box.current?.getAnimations().forEach(a => a.updatePlaybackRate(fast ? 1.7 : 1)) }, [fast])
  const pose: Pose = happy ? 'cheer' : MOVES[k % MOVES.length]!, mood: Mood = happy ? 'love' : (['happy', 'wow', 'smug', 'wink'] as const)[k % 4]!
  return (
    <div className={className} style={{ ...(x === undefined ? {} : { position: 'absolute', left: x, top: y }), width: w, height: w * 1.62, ...style }}>
      <div ref={box} className={css.dance} style={{ animationDelay: `${-seed * 730}ms` }}><Sweater p={p} teams={teams} w={w} pose={pose} mood={mood} /></div>
    </div>
  )
}

/** Somebody with their back to the TV: a bobble hat, a lot of hair, and no idea what is on the screen. */
export function Back({ team, w, x, y, className, style }: { team: Team; w: number; x?: number; y?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={{ position: x === undefined ? 'relative' : 'absolute', left: x, top: y, width: w, height: w * 1.62, ...style }}>
      {/* a jumper from behind is the same jumper; only the face has gone */}
      <Sweater p={{ look: { animal: 'bear', hat: 'cone', tint: 'snow' }, photo: null, name: '' }} color={team.color} w={w} pose={[26, 26]} still />
      <Sprite n="pom" tint="#5d3a22" w={w * 1.0} x={0} y={-w * 0.04} /><Sprite n="hat" tint={team.color} w={w * 0.98} x={w * 0.01} y={-w * 0.27} /><Sprite n="pom" tint="#fbe8c6" w={w * 0.32} x={w * 0.34} y={-w * 0.46} />
    </div>
  )
}

/** One snowball per word, in a heap that grows to the right: two make room for a third on top. New ones fall from above; the ones that were there already just lie there. */
export function Pile({ n, x, y, size = 100 }: { n: number; x: number; y: number; size?: number }) {
  const first = useRef(n), dx = size * 0.92
  const spots: [col: number, row: number][] = []
  for (let k = 0; spots.length < n; k++) for (let row = 0; row <= k; row++) spots.push([k - row / 2, row])
  return (
    <div style={{ position: 'absolute', left: x, top: y }}>
      {spots.slice(0, n).map(([c, row], i) => <Sprite key={i} n="ball" w={size} x={c * dx} y={-size - row * size * 0.76} className={i >= first.current ? snow.drop : undefined} style={{ ['--h' as string]: '760px', ['--rot' as string]: '40deg' }} />)}
      <Mound w={dx * 6 + 100} h={74} x={-50} y={-44} seed={1} />
    </div>
  )
}

/** How many words, in the largest numbers of the evening. */
export function Count({ n, x, y, w = 520, size = 250, label = true }: { n: number; x: number; y: number; w?: number; size?: number; label?: boolean }) {
  return (
    <div className={snow.cut} style={{ position: 'absolute', left: x, top: y, width: w, textAlign: 'center' }}>
      <div key={n} className={css.count} style={{ fontSize: size }}>{n}</div>
      {label && <div style={{ fontSize: Math.max(44, size * 0.24), lineHeight: 1, marginTop: -size * 0.03 }}>{n === 1 ? 'word' : 'words'}</div>}
    </div>
  )
}

/** A post with one arrow for each guessed word, the newest at the bottom in amber. Older ones move up and leave at the top. */
export function Signpost({ words, x, y, w = 560, h = 132, room = 5 }: { words: string[]; x: number; y: number; w?: number; h?: number; room?: number }) {
  const first = useRef(words.length), from = Math.max(0, words.length - room), step = h + 10
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w }}>
      <i className={css.pole} style={{ left: w / 2 - 20, top: -34, height: room * step + 90 }} />
      <Mound w={w * 0.86} h={92} x={w * 0.07} y={room * step + 4} seed={3} />
      {words.map((word, i) => i >= from - 1 && (
        <div key={i} className={css.sign} data-gone={i < from || undefined} style={{ transform: `translateY(${(i - from) * step}px)` }}>
          <div className={i >= first.current ? css.arrive : undefined}><Board kind="arrow" w={w} h={h} size={52} lines={2} tone={i === words.length - 1 ? 'amber' : 'cream'} pad={56} className={i % 2 ? css.left : undefined} font={undefined}><span className={i % 2 ? css.left : undefined} style={{ display: 'block', position: 'relative', top: -7 }}>{word}</span></Board></div>
        </div>
      ))}
    </div>
  )
}

/** A face with a wooden plate: "Referee" and the name. */
export function Role({ p, label, w = 520, face = 128, teams, x, y, className, style }: { p: PublicPlayer; label: string; w?: number; face?: number; teams: Team[]; x?: number; y?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={className} style={{ ...(x === undefined ? { position: 'relative' } : { position: 'absolute', left: x, top: y }), width: w, height: face * 1.1, ...style }}>
      <Board kind="plank" w={w - face * 0.62} h={face * 1.08} x={face * 0.62} y={0} fit={false}><div style={{ paddingLeft: face * 0.34, width: '100%' }}><Fit max={40} w={w - face * 1.0 - 100} h={44} lines={1}>{label}</Fit><Fit max={62} w={w - face * 1.0 - 100} h={62} lines={1} style={{ fontFamily: 'var(--display)', color: 'var(--amber)' }}>{p.name}</Fit></div></Board>
      <span style={{ position: 'absolute', left: 0, top: face * 0.1, lineHeight: 0 }}><Face p={p} size={face} teams={teams} /></span>
    </div>
  )
}

/** The team in a row on the stage, everybody moving. Up to ten; the others are in the sentence next to them. */
export function Troupe({ people, x, y, w, max = 170, happy, fast, still }: { people: PublicPlayer[]; x: number; y: number; w: number; max?: number; happy?: boolean; fast?: boolean; still?: boolean }) {
  const { view } = useTv()
  const list = people.slice(0, 10), step = Math.min(max * 1.08, w / Math.max(1, list.length)), size = Math.min(max, step / 0.94), left = x + (w - step * list.length) / 2
  return <>{list.map((p, i) => still ? <Sweater key={p.id} p={p} teams={view!.teams} w={size} x={left + i * step} y={y - size * 1.62 - (i % 2) * 14} pose={happy ? 'cheer' : 'rest'} mood={happy ? 'love' : undefined} />
    : <Dancer key={p.id} p={p} teams={view!.teams} w={size} x={left + i * step} y={y - size * 1.62 - (i % 2) * 14} seed={i * 3 + 1} pace={1300 + (i % 3) * 260} happy={happy} fast={fast} />)}</>
}

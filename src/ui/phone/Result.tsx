'use client'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { PhoneScreen } from '@/engine/types'
import { sceneTime, useBeat, useClient, usePhone } from '../live/useShow'
import { CountUp } from '../kit'
import { LookUp, Reacts } from './parts'
import { PhoneFace } from './PhoneFace'
import { useLocalSelfie } from './Selfie'
import { choose, hatOf, num, paid, pic, preload, shownAt } from './wool'
import s from './phone.module.css'
import r from './result.module.css'

type Mood = NonNullable<PhoneScreen['result']>['mood']

/** Said after a wrong answer. Kind, silly, never about being bad at it. */
const OOPS = [
  'The snowman would have said that too.', 'Brave. Very brave.', 'Your hat slipped. That explains it.', 'Blame the hot chocolate.',
  'It sounded right in your head.', 'The goat agrees with you, if that helps.', 'Somebody had to pick it.', 'We saw nothing.',
  'Snow in your eyes. It happens.', 'The goat still loves you.', 'That was the fun answer.', 'Warm-up. The next one is yours.',
  'You were robbed. Probably.', 'Even the snowball was surprised.', 'In another village that is correct.', 'Close your eyes and pretend.',
]
const TITLE: Record<Mood, string[]> = {
  right: ['You got it!', 'Yes, you!', 'Spot on!', 'Look at you!'], close: ['So close'], wrong: ['Not this time', 'Oops', 'Nice try', 'Almost, maybe'],
  fooled: ['They got you!'], star: ['This one is about you!'], watch: ['Look up!'],
}
const BUZZ: Partial<Record<Mood, number[]>> = { right: [30, 60, 30, 60, 110], close: [25, 50, 25], wrong: [70], fooled: [20, 40, 20, 40, 20, 40, 80], star: [50, 60, 50, 60, 140] }
/** Where the snow flies: angle (degrees), distance, size, delay. Written down once, so every phone draws the same burst. */
const FLY = [[-92, 1, 22, 0], [-60, 0.86, 14, 30], [-30, 1.05, 26, 10], [-4, 0.82, 12, 50], [24, 1, 18, 0], [52, 0.9, 13, 40], [84, 0.74, 20, 20], [118, 0.92, 12, 0], [146, 1.02, 24, 30], [172, 0.84, 14, 10], [198, 1.06, 18, 50], [232, 0.94, 14, 30]] as const

/**
 * How this question went for you: `view.data.result` (the mood and the words) and `view.earned` (the points and why).
 * Dark until the TV has said it, then it plays. Everything is timed from that moment, so a phone that wakes up later sees the end of it, not the beginning.
 */
export function Result({ children }: { /** anything a game wants to add under it */ children?: ReactNode }) {
  const { view } = usePhone()
  const hit = useBeat(shownAt(view!.phase)), res = view!.data.result
  const hat = hatOf(view!.me.look)
  useEffect(() => { preload(`hat-${hat}`, 'ball') }, [hat])
  if (!hit || !res) return <LookUp>{hit && children}</LookUp>
  if (res.mood === 'watch' && !paid(view!)) return <LookUp text={res.title || 'Look up!'} sub={res.line}>{children}</LookUp>
  return <><Show key={view!.phase.id} mood={res.mood} title={res.title} line={res.line}>{children}</Show><Reacts /></>
}

function Show({ mood: m, title, line, children }: { mood: Mood; title: string; line?: string; children?: ReactNode }) {
  const { view } = usePhone()
  const c = useClient()
  const { phase, me, teams, total, sealed } = view!, local = useLocalSelfie()
  const seed = phase.id + me.id, sum = paid(view!), list = view!.earned ?? []
  // a reload or a phone picked up late lands where the others are
  const [late] = useState(() => Math.max(0, Math.round(sceneTime(phase, c.now()) - shownAt(phase))))
  const [size, setSize] = useState(() => Math.round(Math.min(136, Math.max(84, window.innerHeight * 0.18, window.innerWidth * 0.24))))
  // no scrolling: when the words need the room (long names, large letters), the picture gives way
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = box.current, over = el ? el.offsetHeight - el.parentElement!.clientHeight : 0
    if (over > 0) setSize(z => Math.max(56, Math.floor(z - over / 1.6)))
  }, [])
  useEffect(() => { if (late < 700) navigator.vibrate?.(BUZZ[m] ?? 0) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const mood = m === 'watch' ? 'star' : m
  const face = { right: 'love', close: 'happy', wrong: 'sad', fooled: 'wow', star: 'smug' } as const
  const t0 = mood === 'wrong' ? 900 : mood === 'fooled' ? 1150 : 620
  const at = (ms: number) => ({ ['--d' as string]: `${ms}ms` }) as CSSProperties
  const lines = t0 + 560, score = lines + list.length * 330 + 120
  const quip = mood === 'wrong' ? choose(OOPS, seed) : null
  return (
    <div className={`${s.center} ${r.res}`} data-mood={mood} style={{ ['--late' as string]: `${late}ms`, ['--f' as string]: `${size}px` }} aria-live="polite">
      {mood === 'star' ? <i className={r.beam} /> : <i className={r.glow} />}
      <div className={r.inner} ref={box} data-inner>
      <div className={r.stage}>
        {(mood === 'right' || mood === 'close' || mood === 'wrong') && <Burst n={mood === 'right' ? 12 : mood === 'close' ? 6 : 5} low={mood === 'wrong'} />}
        {mood === 'fooled' && <i className={r.ice} />}
        <div className={r.pic}><div className={r.squash}><PhoneFace p={me} local={local} size={size} teams={teams} mood={face[mood]} bare />
          <img className={r.hat} src={pic(`hat-${hatOf(me.look)}`)} alt="" draggable={false} />
          {mood === 'wrong' && <svg className={r.cap} viewBox="0 0 100 52" aria-hidden><path d="M5 33C1 18 20 5 50 4s49 14 45 29c-2 9-11 9-13 2-2-6-8-5-9 2-1 11-12 11-13 1-1-7-8-7-10-1-2 9-12 9-13 0-1-7-9-7-11 0-3 10-17 9-21-4Z" fill="#a9bbe0" /><path d="M5 30C1 15 20 2 50 1s49 14 45 29c-2 7-11 7-13 1-2-6-8-5-9 1-1 10-12 10-13 1-1-7-8-7-10-1-2 8-12 8-13 0-1-7-9-7-11 0-3 9-17 8-21-3Z" fill="#f3f7ff" /></svg>}
        </div></div>
        {mood === 'wrong' && <img className={r.ball} src={pic('ball')} alt="" draggable={false} />}
      </div>
      <div className={`${s.big} ${r.title}`} style={at(t0)}>{title || choose(TITLE[mood], seed)}</div>
      {line && <p className={r.line} style={at(t0 + 120)}>{line}</p>}
      {sum > 0 && (
        <div className={r.pay}>
          {phase.practice && <p className={r.would} style={at(t0 + 200)}>Practice, it would be</p>}
          <div className={r.total} data-practice={phase.practice || undefined} style={at(t0 + 260)}>+{num(sum)}</div>
          <ul className={r.why}>{list.map((e, i) => <li key={e.reason} style={at(lines + i * 330)}><span>{e.label}</span><b>+{num(e.points)}</b></li>)}</ul>
        </div>
      )}
      {sum === 0 && quip && <p className={`${s.small} ${r.rise}`} style={at(t0 + 320)}>{quip}</p>}
      {children && <div className={r.rise} style={at(score)}>{children}</div>}
      {sum > 0 && !phase.practice && (total !== null
        ? <p className={`${r.score} ${r.rise}`} style={at(score)}>Your score <b><CountUp from={total - sum} to={total} delay={Math.max(0, score - late)} ms={700} /></b></p>
        : sealed && <p className={`${r.score} ${r.rise}`} style={at(score)}>Your score is a secret until the podium.</p>)}
      </div>
    </div>
  )
}

function Burst({ n, low }: { n: number; low?: boolean }) {
  const pick = n >= FLY.length ? FLY : FLY.filter((_, i) => i % 2 === (low ? 0 : 1)).slice(0, n)
  return <div className={r.burst} aria-hidden>{!low && <i className={r.puff} />}{pick.map(([a, d, z, w], i) => {
    const k = (a * Math.PI) / 180
    return <i key={i} style={{ ['--x' as string]: `${(Math.cos(k) * d * 46).toFixed(1)}vw`, ['--y' as string]: `${(Math.sin(k) * d * (low ? 16 : 30)).toFixed(1)}vh`, ['--d' as string]: `${(low ? 560 : 0) + w}ms`, width: z, height: z }} />
  })}</div>
}

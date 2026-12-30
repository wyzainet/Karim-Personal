'use client'
import { useState } from 'react'
import { BEATS } from '@/engine/games/clash/beats'
import { sceneTime, useBeat, useClient, usePhone } from '../../live/useShow'
import { Ask, Choices, Result } from '../../phone/parts'
import p from '../../phone/phone.module.css'
import { useHeld, whole } from './helpers'
import css from './clash.module.css'

const QUICK = 7000

interface Data {
  step: 'ask' | 'reveal'; text: string; world: string; mine: boolean; choices: string[]; group: string | null
  sledge?: { pct: number; star: boolean } | null
  cup?: { mine: boolean; text: string } | null
}

export function Phone() {
  const { view, sent } = usePhone()
  const c = useClient()
  const d = view!.data as unknown as Data
  const { opensAt, startsAt } = view!.phase
  const shown = useBeat(opensAt - startsAt - 330)
  if (d.step !== 'ask') return <Result><Sledge d={d} /></Result>
  // first the number that was tapped; once it has arrived, what the show stored: the choice and the time
  const a = sent.a as number | { c: number } | undefined, mine = typeof a === 'object' ? a.c : a
  return (
    <Ask q={<span className={d.text.length > 90 ? css.longest : d.text.length > 76 ? css.longq : undefined}>{whole(d.text)}</span>} hint={<Hint d={d} />}>
      {shown ? <Choices options={d.choices.map((label, i) => ({ id: String(i), label }))} mine={mine === undefined ? undefined : String(mine)} onPick={id => c.send('a', Number(id))} />
        : <div className={p.center}><Snowflake size={92} spin />{d.group && <div className={p.big}>You ride with the {d.group}</div>}<p className={p.small}>The answers come in a moment.</p></div>}
    </Ask>
  )
}

/** One line under the question: a snowflake that melts while there is a bonus for being quick, and whose world this is. */
function Hint({ d }: { d: Data }) {
  const { view } = usePhone()
  const { opensAt, startsAt } = view!.phase, open = useBeat(opensAt - startsAt), late = useBeat(opensAt - startsAt + QUICK)
  return (
    <span className={css.hint}>
      {open && !late ? <><Snowflake size={30} melt /><b>+50 before the snowflake melts</b></>
        : d.mine ? <b>{open ? 'Your world. No excuses.' : 'This one is from your world'}</b>
          : open ? 'Not your world: +50 if you know it' : `From the ${d.world}' world`}
    </span>
  )
}

const FLAKE = 'M0 -46V46M-40 -23L40 23M-40 23L40 -23M-12 -38L0 -27L12 -38M-12 38L0 27L12 38M-39 -8L-24 -14L-27 -30M39 8L24 14L27 30M-39 8L-24 14L-27 30M39 -8L24 -14L27 -30'
function Snowflake(o: { size: number; melt?: boolean; spin?: boolean }) {
  const { phase } = usePhone().view!, held = useHeld(phase)
  return <Flake key={`${phase.startsAt}|${held}`} {...o} held={held} />
}
function Flake({ size, melt, spin, held }: { size: number; melt?: boolean; spin?: boolean; held: boolean }) {
  const c = useClient()
  const { phase } = usePhone().view!
  // worked out once: a tap draws this again, and a new delay would make it melt twice as fast
  const [t] = useState(() => sceneTime(phase, c.now()) - (phase.opensAt - phase.startsAt))
  return (
    <svg className={melt ? css.melt : spin ? css.spin : undefined} viewBox="-52 -52 104 104" width={size} height={size} aria-hidden style={melt ? { animationDuration: `${QUICK}ms`, animationDelay: `${-t}ms`, animationPlayState: held ? 'paused' : 'running' } : undefined}>
      <path d={FLAKE} fill="none" stroke="#fff" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** How your sledge did, once the TV has shown it. The line keeps its place from the start, so nothing jumps. */
function Sledge({ d }: { d: Data }) {
  const race = useBeat(BEATS.piste), done = useBeat(BEATS.star + 400), cup = useBeat(BEATS.winner + 500)
  if (!d.sledge || !d.group) return null
  const { star, pct } = d.sledge
  return (
    <p className={css.sledge} data-star={(done && star) || undefined}>
      {cup && d.cup ? (d.cup.mine ? 'Your sledge wins the cup!' : `${d.cup.text} win the cup`)
        : done ? (star ? `${d.group} win the star: ${pct}%` : pct ? `${d.group}: ${pct}% of the way` : `${d.group}: still at the start`)
          : race ? 'Look up! The sledges are off.' : ' '}
    </p>
  )
}

'use client'
import { useEffect, useState } from 'react'
import type { Won } from '@/engine/awards'
import type { Card } from '@/engine/finale'
import { Btn, Face } from '../kit'
import { useBeat, useClient, usePhone } from '../live/useShow'
import { trophy } from '../tv/finale/trophies'
import { MyCard } from './finale/MyCard'
import { LookUp, Reacts } from './parts'
import { shownAt } from './wool'
import f from './finale/finale.module.css'
import s from './phone.module.css'

interface D { part: string; award?: Won; won?: boolean; card?: Card; photo?: string | null }
const LOOK: Record<string, [string, string]> = {
  open: ['Awards!', 'Everyone has one waiting. Watch the TV.'], award: ['Who is it?', 'It could be you.'], cabinet: ['Look up!', 'Who won what tonight?'], team: ['Which team?', 'Count the marshmallows.'],
  third: ['Third place…', 'Watch the TV.'], second: ['Second place…', 'So close.'], first: ['The winner…', 'Hold your breath.'],
}

/** The phone during the finale: dark while the TV tells the story, bright when the story is about you. */
export function FinalePhone() {
  const { view } = usePhone(), d = view!.data as unknown as D
  const mine = !!(d.award || d.won), hit = useBeat(shownAt(view!.phase)) && mine
  useEffect(() => { if (hit) navigator.vibrate?.(d.won ? [90, 60, 90, 60, 260] : [40, 60, 40]) }, [hit]) // eslint-disable-line react-hooks/exhaustive-deps
  if (d.card) return <MyCard card={d.card} photo={d.photo ?? null} />
  const [text, sub] = LOOK[d.part] ?? ['Look up!', "It's happening on the TV."]
  // nothing at all when it isn't about you: an empty list would count as something to show, and the phone would go blank
  return (
    <LookUp text={text} sub={sub}>{mine ? <>
      {d.award && <><img className={f.won} src={trophy(d.award.award, true)} alt="" width={176} height={237} /><p className={f.amber}>This one is yours!</p><div className={s.big}>{d.award.title}</div><p className={f.why}>{d.award.why}{d.award.quote && <em>{d.award.quote}</em>}</p></>}
      {d.won && <><div className={f.champ}><Face p={view!.me} size={150} teams={view!.teams} crowned mood="love" /></div><div className={s.huge}>You won the night!</div><p>Go on, stand up and take a bow.</p></>}
    </> : undefined}</LookUp>
  )
}

/** After the show: your card stays, with the way to the keepsake page. */
export function Goodbye() {
  const { view } = usePhone(), d = view!.data as unknown as D
  if (d.card) return <MyCard card={d.card} photo={d.photo ?? null} bye />
  return <><div className={s.center}><div className={f.champ}><Face p={view!.me} size={130} teams={view!.teams} crowned mood="love" /></div><div className={s.big}>Happy New Year, {view!.me.name}!</div><p>Thank you for playing.</p></div><Reacts /></>
}

/** While everybody waits for midnight, the card is one tap away. It folds itself away for the last half minute, because then nobody should look at a phone. */
export function CardButton() {
  const { view } = usePhone(), c = useClient(), d = view!.data as unknown as D, [open, set] = useState(false), [, tick] = useState(0)
  const left = view!.midnightAt - c.now(), quiet = left < 32_000 && left > -60_000
  useEffect(() => { const next = left > 32_000 ? left - 32_000 : quiet ? left + 60_000 : null; if (next === null) return; const t = setTimeout(() => { set(false); tick(x => x + 1) }, Math.min(next + 50, 2e9)); return () => clearTimeout(t) }, [quiet, view!.midnightAt]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!d.card || quiet) return null
  if (!open) return <div className={f.foot}><Btn kind="soft" onClick={() => set(true)}>Look at your card</Btn></div>
  return <div className={f.over}><MyCard card={d.card} photo={d.photo ?? null} bye /><div className={f.foot}><Btn kind="soft" onClick={() => set(false)}>Back to the countdown</Btn></div></div>
}

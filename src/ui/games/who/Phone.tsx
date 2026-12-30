'use client'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { SUSPECTS } from '@/engine/games/who/words'
import { useClient, usePeople, usePhone } from '../../live/useShow'
import { Face } from '../../kit'
import { Ask, Choices, Result } from '../../phone/parts'
import { pic } from '../../phone/wool'
import { SuspectFace } from './Suspects'
import s from './phone.module.css'

interface Data {
  step: 'ask' | 'reveal'; lead: string; text: string; names: string[]
  /** this one is mine */
  you?: boolean
}

export function Phone() {
  const { view } = usePhone(), d = view!.data as unknown as Data
  return d.step === 'reveal' ? <Result /> : <Guess key={view!.phase.id} d={d} />
}

/** The note and four names to tap. The author sees the same screen with one other line, so a neighbour's glance gives nothing away. */
function Guess({ d }: { d: Data }) {
  const { view, sent } = usePhone()
  const c = useClient(), who = usePeople(), box = useRef<HTMLDivElement>(null)
  // a low screen, a long secret or large letters: the names go two by two, so nobody has to scroll to find the last one
  const [tight, setTight] = useState(false)
  useLayoutEffect(() => {
    const el = box.current!.firstElementChild!, look = () => { if (el.scrollHeight > el.clientHeight + 3) setTight(true) }
    look()
    const o = new ResizeObserver(look); o.observe(el)
    return () => o.disconnect()
  }, [])
  const two = tight && d.names.length > 2, size = two ? 34 : 46
  const label = (id: string): ReactNode => {
    const p = who(id)
    return <span className={s.name}>{p ? <Face p={p} size={size} teams={view!.teams} /> : <SuspectFace id={id} size={size} ring={pic('ring-cream-s')} />}<span>{p?.name ?? SUSPECTS.find(x => x.id === id)?.name ?? 'Went home'}</span></span>
  }
  return (
    <Ask q={<span className={s.note}><small>{d.lead}</small><span dir="auto">{d.text}</span></span>} hint={d.you ? "It's you. Act natural and tap anyone." : 'Who wrote this?'}>
      <div ref={box} className={s.names} data-tight={two || undefined}>
        <Choices options={d.names.map(id => ({ id, label: label(id) }))} mine={sent.a as string | undefined} onPick={id => c.send('a', id)} />
      </div>
    </Ask>
  )
}

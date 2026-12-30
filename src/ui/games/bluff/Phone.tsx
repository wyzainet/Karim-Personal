'use client'
import type { TeamIdea } from '@/engine/games/bluff/engine'
import { useClient, useOpen, usePeople, usePhone } from '../../live/useShow'
import { Face } from '../../kit'
import { Ask, Choices, Locked, Result, useNote, whyNot } from '../../phone/parts'
import p from '../../phone/phone.module.css'
import { Write } from './Write'
import s from './phone.module.css'

export interface BluffPhone {
  i: number; n: number; text: string; step: 'write' | 'vote' | 'pick' | 'reveal'
  ideas: TeamIdea[]; /** my team has more than one idea to choose from */ choose?: boolean
  options: { id: string; text: string; mine: boolean }[]
}

export function Phone() {
  const { view } = usePhone()
  const d = view!.data as unknown as BluffPhone
  if (d.step === 'write') return <Write d={d} />
  if (d.step === 'vote') return <Vote d={d} />
  if (d.step === 'pick') return <Pick d={d} />
  return <Result />
}

/** The fact, with what goes into the hole. */
export function Fact({ text, word }: { text: string; word?: string }) {
  // a comma right after the hole stays with the hole
  const [before, after = ''] = text.split('____'), glued = /^\S*/.exec(after)![0]
  return <>{before}<span style={word ? undefined : { whiteSpace: 'nowrap' }}><span className={s.gap} data-full={!!word || undefined}>{word || ' '}</span>{glued}</span>{after.slice(glued.length)}</>
}

function Pick({ d }: { d: BluffPhone }) {
  const { sent } = usePhone()
  const c = useClient(), many = d.options.length > 5
  return (
    <Ask q={<span className={`${s.fact} ${many ? s.many : ''}`}><Fact text={d.text} /></span>}>
      <div className={s.pick}><Choices options={d.options.map(o => ({ id: o.id, label: o.text }))} mine={sent.a as string | undefined} off={d.options.filter(o => o.mine).map(o => o.id)} offNote={many ? '(yours)' : "Your team's lie"} onPick={id => c.send('a', id)} /></div>
    </Ask>
  )
}

/** Every team sends one lie. Those who wrote or like something already have a favourite; anybody may change it. */
function Vote({ d }: { d: BluffPhone }) {
  const { view, live, sent } = usePhone()
  const c = useClient(), open = useOpen(), who = usePeople()
  const [note, say] = useNote()
  const ideas = (live.ideas as TeamIdea[] | undefined) ?? d.ideas, me = view!.me.id
  if (!d.choose) return <Locked title="All set"><p className={p.small}>The other teams are still choosing.</p></Locked>
  const chosen = (i: TeamIdea) => (sent.a === undefined ? i.likes.includes(me) : i.by.includes(sent.a as string))
  const tap = async (i: TeamIdea) => { navigator.vibrate?.(15); const r = await c.send('a', i.id); if (r.result !== 'ok') say(whyNot(r)) }
  return (
    <Ask q="Which lie does your team send?" hint="Tap your favourite. Most hearts wins.">
      <div className={s.votes}>
        {ideas.map(i => {
          const on = !i.mine && chosen(i), n = i.likes.filter(id => id !== me).length + (on ? 1 : 0)
          return (
            <button key={i.id} type="button" className={s.idea} data-on={on || undefined} aria-pressed={on} disabled={i.mine || !open} data-mine={i.mine || undefined} onClick={() => void tap(i)}>
              <Face p={who(i.by[0])!} size={44} teams={view!.teams} />
              <span className={s.words}>{i.text}<small>{i.mine ? 'This one is yours.' : who(i.by[0])?.name}</small></span>
              <Heart on={on} n={n} />
            </button>
          )
        })}
      </div>
      {note}
    </Ask>
  )
}

export const Heart = ({ on, n }: { on: boolean; n: number }) => (
  <span className={s.heart} data-on={on || undefined} data-any={n > 0 || undefined}>
    <svg viewBox="0 0 40 36" aria-hidden><path d="M20 33C6 24 2.5 17 2.5 11.5C2.5 6 6.500 2.5 11 2.5C15 2.5 18.5 5 20 8.5C21.5 5 25 2.5 29 2.5C33.5 2.5 37.5 6 37.5 11.5C37.5 17 34 24 20 33Z" /></svg>{n > 0 && <b>{n}</b>}
  </span>
)

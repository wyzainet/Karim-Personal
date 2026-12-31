'use client'
import { useEffect, useState, type ReactNode } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { DONE, MAX_BET, recapBeat } from '@/engine/games/act/state'
import type { SendResult } from '../../live/client'
import { useBeat, useBeats, useClient, usePeople, usePhone } from '../../live/useShow'
import { Btn, Face } from '../../kit'
import { LookUp, Result, Sheet, useNote, Waiting, whyNot } from '../../phone/parts'
import s from '../../phone/phone.module.css'
import { ROUND, words, type Data } from './words'
import { Fix } from './Fix'
import { Silly, TurnPhone } from './TurnPhone'
import css from './phone.module.css'

export function Phone() {
  const { view } = usePhone()
  const d = view!.data as unknown as Data
  switch (d.step) {
    case 'round': return <LookUp text={ROUND[d.kind].name} sub={d.role === 'actor' ? 'You act first. Stand up!' : d.role === 'guesser' ? 'You guess first. Stand up!' : d.role === 'ref' ? 'You are the referee. Get ready.' : ROUND[d.kind].rule} />
    case 'ready': return <Ready d={d} />
    case 'turn': return <TurnPhone d={d} />
    case 'recap': return d.fix ? <Fix d={d} /> : <Counted d={d} />
    case 'points': return <Points d={d} />
    default: return <LookUp />
  }
}

/** Your points, and for those who only watched: how many words it was. */
function Points({ d }: { d: Data }) {
  const res = usePhone().view!.data.result, next = d.next && d.deck ? <Next d={d} /> : null
  return <Result>{res?.mood === 'watch' ? <><div className={s.huge}>{res.title}</div>{next}</> : next}</Result>
}

/** You are in the next turn: said once the turn before it is over, so there is time to stand up. */
function Next({ d }: { d: Data }) {
  if (!d.next || !d.deck) return null
  const act = d.deck.kind === 3 ? 'You guess next!' : 'You act next!'
  return <p className={css.next} data-big={d.next !== 'team' || undefined}>{d.next === 'actor' ? act : d.next === 'ref' ? 'You are the next referee.' : 'Your team is next.'}</p>
}

/** The number stays a secret until the TV has turned over the last word. */
function Counted({ d }: { d: Data }) {
  const done = useBeat(recapBeat(d.log?.length ?? 0))
  return done ? <Waiting text={d.got ? `${words(d.got)}!` : 'Zero words'} sub={d.role === 'watch' && d.bet !== null ? `You said ${d.bet}.` : undefined}><Next d={d} /></Waiting> : <LookUp sub="We are counting the words." />
}

// ---------- before the turn ----------

type Send = (key: string, value: unknown) => Promise<SendResult>
function Ready({ d }: { d: Data }) {
  const { view } = usePhone()
  const c = useClient(), who = usePeople()
  const [note, say] = useNote()
  const actor = who(d.actor), ref = who(d.ref), team = view!.teams[d.team]!.name, host = !!view!.host
  const late = useBeat(d.waiting), [sheet, open] = useState(false)
  const send: Send = async (key, value) => { const r = await c.send(key, value); if (r.result !== 'ok' && r.message !== DONE) say(r.result === 'closed' ? 'That is not possible any more.' : whyNot(r)); return r }
  const name = actor?.name ?? 'The actor', acts = d.role === 'actor' || d.role === 'guesser' || (d.role === 'team' && d.kind === 3)
  return (
    <>
      {d.role === 'actor' ? <Mine title="You act!" lines={[d.kind === 2 ? 'Take your phone to the stage. The secret word comes here. You may only say:' : 'Take your phone to the stage. The secret word comes here. No talking, no sounds.']} d={d} />
        : d.role === 'guesser' ? <Mine title="You guess!" lines={['Stand with your back to the TV. Your team acts the word for you.']} />
          : d.role === 'ref' ? <Mine title="You are the referee" lines={[`Stand near ${name}. When the team says the secret word, tap "Got it".`, 'They must say the words in CAPITALS. Any language counts. You decide.']} />
            : d.role === 'team' ? (d.kind === 3 ? <Mine title="You all act!" lines={[`Stand up. The word will be on the TV. Act it out for ${name}.`]} />
              : <Mine who={actor} title={`${name} acts`} lines={['Shout your guesses! Wrong ones cost nothing.', 'Each secret word you guess is 50 points for each of you.']} d={d} />)
              : d.canBet ? <Bets d={d} team={team} send={send} /> : <Mine who={actor} title={`${name} acts`} lines={[d.alone ? 'Everybody guesses this one. Shout!' : `${team} guess. Everyone else keeps the secret.`]} d={d} />}
      {host ? (
        <div className={css.hostRow}>
          <Start d={d} name={name} mine={acts} host send={send} />
          <Btn kind="soft" className={css.swap} onClick={() => open(true)}>Swap</Btn>
        </div>
      ) : acts && <Start d={d} name={name} mine host={false} send={send} />}
      {!host && (d.role === 'actor' || d.role === 'guesser' ? <Swap label="Someone else, please" sure="Yes, someone else" onYes={() => void send('swap', 'actor')} />
        : d.role === 'ref' ? <Swap label="Someone else, please" sure="Yes, someone else" onYes={() => void send('swap', 'ref')} />
          : d.role === 'team' && late && <Swap label={`${name} isn't here`} sure="Pick someone else" onYes={() => void send('swap', 'actor')} />)}
      {sheet && <Sheet title="Someone else?" onClose={() => open(false)}>
        <div className={s.stack} style={{ paddingBottom: 10 }}>
          <Btn kind="soft" onClick={() => { open(false); void send('swap', 'actor') }}>{name} can't {d.kind === 3 ? 'guess' : 'act'} now</Btn>
          {ref && <Btn kind="soft" onClick={() => { open(false); void send('swap', 'ref') }}>{ref.name} can't be the referee</Btn>}
          <p className={s.small}>The show picks the next person by itself.</p>
        </div>
      </Sheet>}
      {note}
    </>
  )
}

function Mine({ title, lines, who, d }: { title: ReactNode; lines: string[]; who?: PublicPlayer; d?: Data }) {
  const { view } = usePhone()
  return (
    <div className={s.center}>
      {who && <Face p={who} size={86} teams={view!.teams} />}
      <div className={s.big}>{title}</div>
      {lines.map(l => <p key={l} className={css.line}>{l}</p>)}
      {d?.silly && <Silly list={d.silly} />}
    </div>
  )
}

/** Unlocks 8 seconds into the screen, so nobody starts by accident while the room is still clapping for the last team. */
function Start({ d, name, mine, host, send }: { d: Data; name: string; mine: boolean; host: boolean; send: Send }) {
  const { view } = usePhone()
  const open = useBeat(d.unlock), [busy, set] = useState(false)
  const go = async (key: string) => { set(true); navigator.vibrate?.(30); await send(key, true); set(false) }
  if (d.kind === 3 && !d.turned) {
    if (d.role === 'guesser') return <Btn kind="main" className={css.start} disabled={busy} onClick={() => void go('turned')}>I have turned round</Btn>
    if (!host) return <p className={css.wait}>First {name} has to turn round.</p>
    return <Btn kind="main" className={css.start} disabled={busy} onClick={() => void go('turned')}>{name} has turned round</Btn>
  }
  return <Btn kind="main" className={css.start} data-small={!mine || undefined} disabled={!open || busy || view!.phase.pausedAt !== null} onClick={() => void go('start')}>{open ? (d.role === 'actor' ? 'Start' : 'Start the turn') : <Soon to={d.unlock} />}</Btn>
}
/** Counts down to the moment the button works. */
const Soon = ({ to }: { to: number }) => <>Start in {Math.round(to / 1000) - useBeats([1, 2, 3, 4, 5, 6, 7].map(i => i * 1000))}</>

/** Asks twice, in place: one slip must not send somebody back to the sofa. */
function Swap({ label, sure, onYes }: { label: string; sure: string; onYes: () => void }) {
  const [armed, arm] = useState(false)
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(false), 3500); return () => clearTimeout(t) }, [armed])
  return <div style={{ flex: 'none', paddingTop: 10 }}><Btn kind={armed ? 'danger' : 'soft'} className={css.swap} onClick={() => { if (armed) { arm(false); onYes() } else arm(true) }}>{armed ? sure : label}</Btn></div>
}

const NUMBERS = Array.from({ length: MAX_BET + 1 }, (_, i) => i)
function Bets({ d, team, send }: { d: Data; team: string; send: Send }) {
  const { sent } = usePhone()
  const mine = (sent.bet as number | undefined) ?? d.bet
  return (
    <div className={css.bets}>
      <div className={s.ask}><h1 className={s.q}>How many words will {team} get?</h1><p className={s.hint}>{mine === null ? 'Exactly right is 50 points.' : `You said ${mine}. You can still change it.`}</p></div>
      <div className={css.grid}>{NUMBERS.map(n => <button key={n} type="button" aria-pressed={mine === n} onClick={() => { navigator.vibrate?.(12); void send('bet', n) }}>{n}</button>)}</div>
    </div>
  )
}

'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { fillers, gameOf, GAME_INFO } from '@/engine/info'
import type { HostPanel, PhoneView } from '@/engine/show'
import { useClient, usePeople, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { plain, Sheet, useNote } from './parts'
import s from './phone.module.css'
import f from './frames.module.css'

export const nextLabel = (kind: string): string =>
  kind === 'lobby' ? 'Start the show' : kind === 'seats' ? 'Everyone is sitting. Go!' : kind === 'break' ? "Break's over" : kind === 'board' ? 'Next game' : 'Next'
/** A second tap within a moment of the first: nothing to tell. */
export const isBusy = (e: unknown) => (e as Error).message === 'busy'
/** The show needs at least three people; in a rehearsal pretend guests take the empty chairs. (`view.people` only holds who this screen needs; the host's own list has everybody.) */
export const enough = (v: PhoneView) => v.rehearsal || (v.host?.crew.length ?? 0) >= 3
/** For the host before the start: how many are in. */
export function Joined() {
  const { view } = usePhone()
  const crew = view!.host?.crew ?? [], n = crew.length
  if (view!.rehearsal && fillers(crew)) return <p style={{ textAlign: 'center' }}>{n === 1 ? 'Alone? No problem.' : <><b className={f.num}>{n}</b> of you are in.</>} Pretend guests take the empty chairs when you start.</p>
  return <p style={{ textAlign: 'center' }}><b className={f.num}>{n}</b> {n === 1 ? 'guest is' : 'guests are'} in{enough(view!) ? '.' : ', 3 needed to start. To try it alone, open a rehearsal on the TV page.'}</p>
}
const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Beirut' })

/** A button that ends or removes something asks twice, in place, without a pop-up. */
function Sure({ children, ask, onYes }: { children: ReactNode; ask: string; onYes: () => void }) {
  const [armed, arm] = useState(false)
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(false), 3500); return () => clearTimeout(t) }, [armed])
  return <Btn kind={armed ? 'danger' : 'soft'} onClick={() => { if (armed) { arm(false); onYes() } else arm(true) }}>{armed ? ask : children}</Btn>
}

type Run = (cmd: any, done?: string) => Promise<void>
const TABS = { show: 'Evening', games: 'Games', people: 'People' } as const

/** Everything the host can do. The four things needed in a hurry stay at the top; the rest is one tab away. */
export function HostSheet({ onClose, tab: first = 'show' }: { onClose: () => void; tab?: keyof typeof TABS }) {
  const { view } = usePhone()
  const c = useClient()
  const [note, say] = useNote()
  const [tab, setTab] = useState<keyof typeof TABS>(first)
  const [, tick] = useState(0)
  const h = view!.host as HostPanel
  const { phase } = view!
  const paused = phase.pausedAt !== null
  const run: Run = async (cmd, done) => { navigator.vibrate?.(12); try { await c.host(cmd); if (done) say(done) } catch (e) { if (!isBusy(e)) say(plain(e)) } }
  const undo = h.undoUntil !== null && h.undoUntil > c.now()
  useEffect(() => { if (!undo) return; const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [undo])
  return (
    <Sheet title="You're the host" onClose={onClose} tall>
      <div className={s.stack} style={{ flex: 'none', gap: 13, padding: '0 2px 14px' }}>
        {h.midnight ? <Btn kind="main" onClick={() => void run({ c: 'midnight', on: false })}>Back to the show</Btn>
          : paused ? <Btn kind="main" onClick={() => void run({ c: 'resume' })}>Carry on</Btn>
            : phase.kind !== 'after' && <Btn kind="main" disabled={phase.kind === 'lobby' && !enough(view!)} onClick={() => void run({ c: 'next' })}>{nextLabel(phase.kind)}</Btn>}
        {phase.kind === 'lobby' && <Joined />}
        {!h.midnight && !['lobby', 'after'].includes(phase.kind) && (!paused || h.canSkip) && <div className={s.row}>
          {!paused && <Btn kind="soft" onClick={() => void run({ c: 'pause' }, 'Paused')}>Pause</Btn>}
          {undo ? <Btn kind="danger" onClick={() => void run({ c: 'undo' }, 'Brought back')}>Undo the skip</Btn>
            : h.canSkip && <Btn kind="soft" onClick={() => void run({ c: 'skip' }, 'Skipped')}>{phase.practice ? 'Skip practice' : 'Skip question'}</Btn>}
        </div>}
      </div>
      <div className={f.tabs} role="tablist">
        {(Object.keys(TABS) as (keyof typeof TABS)[]).map(t => <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{TABS[t]}</button>)}
      </div>
      <div key={tab} className={`${s.scroll} ${s.stack}`} style={{ flex: 1, minHeight: 0, alignContent: 'start', padding: '14px 0 60px' }}>
        {tab === 'show' && <ShowTab h={h} run={run} />}
        {tab === 'games' && <><PickGame h={h} run={run} onDone={onClose} /><GamesTab h={h} run={run} /></>}
        {tab === 'people' && <PeopleTab h={h} run={run} />}
      </div>
      {note}
    </Sheet>
  )
}

function ShowTab({ h, run }: { h: HostPanel; run: Run }) {
  const { view } = usePhone(), old = useClient().now() < h.midnightAt
  const { phase } = view!
  const late = old && h.eta > h.finishBy + 5 * 60_000, left = h.plan.filter(p => !p.done && !p.skip && gameOf(phase.kind) !== p.game)
  // every game left is already short and midnight still comes first: only leaving one out helps
  const gone = h.plan.filter(p => p.late && !p.done)
  const over = old && h.eta > h.midnightAt - 5 * 60_000 && left.length > 0 && left.every(p => p.short)
  return (
    <>
      <div className={s.card}>
        <h3>Finish time</h3>
        <p>At this pace the winners are announced around <b className={f.num}>{clock(h.eta)}</b>.{late && !over ? ' That is later than you planned: skip a game, or make one short.' : ''}</p>
        {gone.length > 0 && <p><b>{gone.map(p => GAME_INFO[p.game].title).join(', ').replace(/, ([^,]*)$/, ' and $1')}</b> {gone.length === 1 ? 'is' : 'are'} left out, so the winners come before midnight. You can put {gone.length === 1 ? 'it' : 'them'} back under Games.</p>}
        {over && <p className={s.err} role="alert">Even with short games you would cross midnight. Leave out a game under Games.</p>}
        {old && <p className={s.small}>Games get shorter by themselves to finish by {clock(h.finishBy)}.</p>}
        <div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'finishBy', at: h.finishBy - 900_000 })}>15 min earlier</Btn><Btn kind="soft" onClick={() => void run({ c: 'finishBy', at: h.finishBy + 900_000 })}>15 min later</Btn></div>
      </div>
      {phase.kind !== 'lobby' && phase.kind !== 'after' && <div className={s.card}>
        <h3>Change the evening</h3>
        {phase.kind === 'break' ? <Btn kind="soft" onClick={() => void run({ c: 'breakMore' }, 'Five more minutes')}>Five more minutes of break</Btn>
          : <Sure ask="Stop here and take the break?" onYes={() => void run({ c: 'break' }, 'Break time')}>Take the food break now</Sure>}
        {h.canSkip && <Sure ask={phase.practice ? 'Leave this game out tonight?' : 'End it and count the points so far?'} onYes={() => void run({ c: 'endgame' })}>{phase.practice ? 'Leave this game out' : 'End this game early'}</Sure>}
        <Sure ask="Go to the winners now?" onYes={() => void run({ c: 'finale' })}>Jump to the finale</Sure>
      </div>}
      <div className={s.card}>
        <h3>Midnight</h3>
        <p>{view!.rehearsal ? 'In a rehearsal the countdown starts after the finale, or with this button.' : h.midnightOff ? 'The countdown will not start by itself.' : `The countdown takes over the TV by itself about a minute before ${clock(h.midnightAt)}, wherever the show is. The game waits.`}</p>
        {!h.midnight && <Sure ask="Start it now?" onYes={() => void run({ c: 'midnight', on: true })}>Start the countdown now</Sure>}
        {!view!.rehearsal && <Btn kind="soft" onClick={() => void run({ c: 'midnightOff', off: !h.midnightOff })}>{h.midnightOff ? 'Let it start by itself' : "Don't start by itself"}</Btn>}
      </div>
      <div className={s.card}>
        <h3>No sound from the TV?</h3>
        <p>Click once anywhere on the TV page. Browsers stay silent until somebody does. Then check the volume of the laptop and of the TV.</p>
      </div>
      <div className={s.card}>
        <h3>TV slower than the phones?</h3>
        <p>If phones show the answer before the TV does, make the phones wait longer. They now wait {h.tvDelay} ms extra.</p>
        <div className={s.row}><Btn kind="soft" disabled={h.tvDelay <= 0} onClick={() => void run({ c: 'tvDelay', ms: Math.max(0, h.tvDelay - 100) })}>Less</Btn><Btn kind="soft" onClick={() => void run({ c: 'tvDelay', ms: h.tvDelay + 100 })}>More</Btn></div>
      </div>
      <div className={s.card}><h3>A second host</h3><p>Your helper taps "I'm a host too" in the lobby and types</p><p className={f.pin}>{h.pin}</p><p className={s.small}>Later in the evening: People, their name, Make host.</p></div>
      <div className={s.card}><h3>If the laptop dies</h3><p>On another laptop open <b>{location.host}/tv</b>, press "Continue a show" and type</p><p className={f.pin}>{view!.code} {h.pin}</p></div>
      {view!.rehearsal && <div className={s.card}><h3>Rehearsal</h3><div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'bots', n: 5 }, 'Five pretend guests came in')}>Add 5 guests</Btn><Btn kind="soft" onClick={() => void run({ c: 'bots', n: 20 }, 'Twenty pretend guests came in')}>Add 20</Btn></div></div>}
      {phase.kind === 'after' && <div className={s.card}><h3>When everyone has gone home</h3><p>This takes every selfie off the internet. The family photo stays on tonight's page.</p><Sure ask="Delete every selfie for good?" onYes={() => void run({ c: 'dropPhotos' }, 'All selfies are deleted')}>Delete all selfies</Sure></div>}
    </>
  )
}

/** Two or three choices next to each other, one of them on. */
function Switch({ at, onPick, options }: { at: string; onPick: (id: string) => void; options: [id: string, label: string][] }) {
  return <div className={s.row}>{options.map(([id, label]) => <Btn key={id} kind="soft" on={at === id} aria-pressed={at === id} onClick={() => onPick(id)}>{label}</Btn>)}</div>
}

/** Any game that hasn't been played yet, in any order. It starts at once; before the first game it moves to the front. */
function PickGame({ h, run, onDone }: { h: HostPanel; run: Run; onDone: () => void }) {
  const { view } = usePhone(), kind = view!.phase.kind
  const early = ['lobby', 'welcome', 'teams'].includes(kind), playing = gameOf(kind) ?? (['title', 'tutorial', 'ready'].includes(kind) ? (view!.data as { game?: string }).game : null)
  const left = h.plan.filter(p => !p.done && p.game !== playing), first = h.plan.find(p => !p.skip)?.game
  if (!left.length || kind === 'after' || kind.startsWith('finale.')) return null
  const real = !!gameOf(kind) && !view!.phase.practice
  const go = (game: string, title: string) => void run({ c: 'play', game }, early ? `${title} comes first` : undefined).then(() => { if (!early) onDone() })
  return (
    <div className={s.card}>
      <h3>{early ? 'Which game comes first?' : 'Play this game now'}</h3>
      {!early && <p className={s.small}>{real ? `This ends ${GAME_INFO[playing as keyof typeof GAME_INFO].title}. The points so far count.` : 'It starts on the TV as soon as you tap.'}</p>}
      <div className={s.stack} style={{ gap: 11 }}>
        {left.map(p => { const t = GAME_INFO[p.game].title; return real ? <Sure key={p.game} ask={`Stop and play ${t}?`} onYes={() => go(p.game, t)}>{t}</Sure> : <Btn key={p.game} kind="soft" on={early && p.game === first} onClick={() => go(p.game, t)}>{t}</Btn> })}
      </div>
    </div>
  )
}

function GamesTab({ h, run }: { h: HostPanel; run: Run }) {
  const { view } = usePhone()
  return (
    <>
      <div className={s.card}>
        <h3>A practice round before each game</h3>
        <Switch at={h.practiceOn ? 'on' : 'off'} onPick={x => void run({ c: 'practice', on: x === 'on' })} options={[['on', 'Yes'], ['off', 'No']]} />
      </div>
      {h.plan.map(p => {
        const g = GAME_INFO[p.game], now = gameOf(view!.phase.kind) === p.game
        return (
          <div key={p.game} className={s.card} style={{ opacity: p.done ? 0.6 : 1 }}>
            <h3>{g.title}</h3>
            {p.done ? <p>Played</p> : now ? <p>On the TV now</p>
              : <Switch at={p.skip ? 'skip' : p.short ? 'short' : 'full'} onPick={x => void run({ c: 'plan', game: p.game, short: x === 'short', skip: x === 'skip' })} options={[['full', 'Full'], ['short', 'Short'], ['skip', 'Skip']]} />}
          </div>
        )
      })}
    </>
  )
}

function PeopleTab({ h, run }: { h: HostPanel; run: Run }) {
  const { view } = usePhone()
  const who = usePeople()
  const [open, setOpen] = useState<string | null>(null)
  const [given, setGiven] = useState<Record<string, number>>({})
  const crew = h.crew.slice().sort((a, b) => a.name.localeCompare(b.name))
  const fix = (id: string, name: string, n: number) => { setGiven(g => ({ ...g, [id]: (g[id] ?? 0) + n })); void run({ c: 'fix', id, points: n, k: Math.random().toString(36).slice(2) }, n > 0 ? `${name} gets 50 points` : `50 points off ${name}`) }
  return (
    <>
      <p className={s.small}>{crew.filter(p => p.state === 'here').length} of {crew.length} phones are awake. Tap a name to help somebody.</p>
      <p className={s.small}>Somebody new? They open <b>{location.host}</b> and type <b className={f.num}>{view!.code}</b>.</p>
      {crew.map(p => {
        const { name, team } = p, t = team === null ? undefined : view!.teams[team], face = who(p.id), is = open === p.id, sum = given[p.id] ?? 0
        return (
          <div key={p.id} className={s.card} style={{ padding: '6px 12px', gap: 13 }}>
            <button type="button" className={f.person} aria-expanded={is} onClick={() => setOpen(is ? null : p.id)}>
              {face ? <Face p={face} size={42} teams={view!.teams} /> : <i style={{ background: t?.color ?? 'var(--cream)' }}>{name[0]}</i>}
              <span><b>{name}</b>{p.host ? ' (host)' : ''}</span>
              <small>{p.away ? 'sitting out' : p.state === 'here' ? 'here' : p.state === 'asleep' ? 'screen off' : 'gone'}</small>
            </button>
            {is && (
              <div className={s.stack} style={{ gap: 13, paddingBottom: 10 }}>
                {view!.phase.kind !== 'lobby' && <div>
                  <p style={{ marginBottom: 6 }}>Correct the score{sum ? `: ${sum > 0 ? '+' : ''}${sum} so far` : ''}</p>
                  <div className={s.row}><Btn kind="soft" onClick={() => fix(p.id, name, -50)}>Take 50 off</Btn><Btn kind="soft" onClick={() => fix(p.id, name, 50)}>Give 50</Btn></div>
                </div>}
                {view!.teams.length > 0 && <div>
                  <p style={{ marginBottom: 6 }}>Team</p>
                  <div className={f.teams}>{view!.teams.map((x, i) => <button key={i} type="button" aria-pressed={team === i} style={{ background: x.color, color: x.ink }} onClick={() => void run({ c: 'team', id: p.id, team: i }, `${name} is in ${x.name} now`)}>{x.colorName}</button>)}</div>
                </div>}
                <Btn kind="soft" onClick={() => void run({ c: p.away ? 'back' : 'away', id: p.id }, p.away ? `${name} is back in` : `The games won't wait for ${name}`)}>{p.away ? 'Back in the game' : "Don't wait for them"}</Btn>
                <div className={s.row}>
                  {!p.host && <Sure ask="Really?" onYes={() => void run({ c: 'makeHost', id: p.id }, `${name} is a host now`)}>Make host</Sure>}
                  <Sure ask="Really remove?" onYes={() => void run({ c: 'remove', id: p.id }, `${name} was removed`)}>Remove</Sure>
                </div>
              </div>
            )}
          </div>
        )
      })}
    </>
  )
}

/** For a helper: type the PIN from the host's phone. */
export function PinSheet({ onClose }: { onClose: () => void }) {
  const c = useClient()
  const [pin, setPin] = useState('')
  const [err, setErr] = useState<string | null>(null)
  return (
    <Sheet title="I'm a host too" onClose={onClose} tall>
      <form className={s.stack} style={{ padding: 4 }} onSubmit={async e => { e.preventDefault(); setErr(null); try { await c.op('pin', { pin }); onClose() } catch (x) { setErr(plain(x)); setPin('') } }}>
        <label><span className={s.label}>The four numbers on the host's phone</span><input className={`${s.field} ${f.code}`} inputMode="numeric" autoComplete="off" autoFocus maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /></label>
        {err && <div className={s.err} role="alert">{err}</div>}
        <Btn kind="main" type="submit" disabled={pin.length < 4}>Give me the buttons</Btn>
        <p className={s.small}>The host finds them under Host, Evening, "A second host".</p>
      </form>
    </Sheet>
  )
}

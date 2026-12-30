'use client'
import { useEffect, useState, type ReactNode } from 'react'
import { GAME_INFO } from '@/engine/info'
import type { HostPanel } from '@/engine/show'
import { useClient, usePeople, usePhone } from '../live/useShow'
import { Btn, Face } from '../kit'
import { useNote } from './parts'
import s from './phone.module.css'

export const nextLabel = (kind: string): string =>
  kind === 'lobby' ? 'Start the show' : kind === 'seats' ? 'Everyone is sitting. Go!' : kind === 'break' ? "Break's over" : kind === 'after' ? 'The end' : 'Next'
const clock = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

/** A button that ends or removes something asks twice, in place, without a pop-up. */
function Sure({ children, ask, onYes }: { children: ReactNode; ask: string; onYes: () => void }) {
  const [armed, arm] = useState(false)
  useEffect(() => { if (!armed) return; const t = setTimeout(() => arm(false), 3500); return () => clearTimeout(t) }, [armed])
  return <Btn kind={armed ? 'danger' : 'soft'} onClick={() => { if (armed) { arm(false); onYes() } else arm(true) }}>{armed ? ask : children}</Btn>
}

export function HostSheet({ onClose }: { onClose: () => void }) {
  const { view } = usePhone()
  const c = useClient()
  const [note, say] = useNote()
  const [tab, setTab] = useState<'show' | 'games' | 'people'>('show')
  const h = view!.host as HostPanel
  const { phase } = view!
  const paused = phase.pausedAt !== null
  const run = async (cmd: any, done?: string) => { try { await c.host(cmd); if (done) say(done) } catch (e) { say((e as Error).message) } }
  return (
    <div className={s.sheet} role="dialog" aria-label="Host controls">
      <div className={s.sheetHead}><h2>You're the host</h2><Btn kind="soft" style={{ width: 'auto', minHeight: 44 }} onClick={onClose}>Close</Btn></div>
      <div className={s.row} style={{ marginBottom: 12 }} role="tablist">
        {(['show', 'games', 'people'] as const).map(t => <Btn key={t} role="tab" aria-selected={tab === t} kind={tab === t ? 'main' : 'soft'} style={{ minHeight: 44, fontSize: '1rem' }} onClick={() => setTab(t)}>{{ show: 'Show', games: 'Games', people: 'People' }[t]}</Btn>)}
      </div>
      <div className={`${s.scroll} ${s.stack}`} style={{ flex: 1, alignContent: 'start', paddingBottom: 60 }}>
        {tab === 'show' && <ShowTab h={h} paused={paused} run={run} />}
        {tab === 'games' && <GamesTab h={h} run={run} />}
        {tab === 'people' && <PeopleTab h={h} run={run} />}
      </div>
      {note}
    </div>
  )
}

type Run = (cmd: any, done?: string) => Promise<void>
function ShowTab({ h, paused, run }: { h: HostPanel; paused: boolean; run: Run }) {
  const { view } = usePhone()
  const c = useClient()
  const { phase } = view!
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const undo = h.undoUntil !== null && h.undoUntil > c.now()
  return (
    <>
      {h.midnight ? <Btn kind="main" onClick={() => void run({ c: 'midnight', on: false })}>Back to the show</Btn>
        : paused ? <Btn kind="main" onClick={() => void run({ c: 'resume' })}>Carry on</Btn>
          : <Btn kind="main" onClick={() => void run({ c: 'next' })}>{nextLabel(phase.kind)}</Btn>}
      {undo && <Btn kind="answer" style={{ justifyContent: 'center' }} onClick={() => void run({ c: 'undo' }, 'Brought back')}>Bring back the skipped question</Btn>}
      <div className={s.row}>
        {!paused && <Btn kind="soft" onClick={() => void run({ c: 'pause' }, 'Paused')}>Pause</Btn>}
        {h.canSkip && <Btn kind="soft" onClick={() => void run({ c: 'skip' }, 'Skipped')}>Skip this question</Btn>}
      </div>
      <div className={s.card}>
        <h3>Finish time</h3>
        <p className={s.small}>At this pace the winners are announced around <b>{clock(h.eta)}</b>. Games get shorter on their own to finish by {clock(h.finishBy)}.</p>
        <div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'finishBy', at: h.finishBy - 900_000 })}>15 min earlier</Btn><Btn kind="soft" onClick={() => void run({ c: 'finishBy', at: h.finishBy + 900_000 })}>15 min later</Btn></div>
      </div>
      <div className={s.card}>
        <h3>Midnight</h3>
        <p className={s.small}>{h.midnightOff ? 'The countdown will not start by itself.' : `The countdown takes over the TV by itself 90 seconds before ${clock(h.midnightAt)}, wherever the show is. The game waits.`}</p>
        {!h.midnight && <Sure ask="Start it now?" onYes={() => void run({ c: 'midnight', on: true })}>Start the countdown screen now</Sure>}
        <Btn kind="soft" onClick={() => void run({ c: 'midnightOff', off: !h.midnightOff })}>{h.midnightOff ? 'Turn the automatic countdown on' : 'Turn the automatic countdown off'}</Btn>
      </div>
      {phase.kind !== 'lobby' && <div className={s.card}>
        <h3>Change the evening</h3>
        {phase.kind !== 'break' && <Btn kind="soft" onClick={() => void run({ c: 'break' }, 'The break starts after this game')}>Take a break after this game</Btn>}
        {phase.kind === 'break' && <Btn kind="soft" onClick={() => void run({ c: 'breakMore' }, 'Five more minutes')}>Five more minutes of break</Btn>}
        {h.canSkip && <Sure ask="End it and count the points so far?" onYes={() => void run({ c: 'endgame' })}>End this game early</Sure>}
        <Sure ask="Go to the winners now?" onYes={() => void run({ c: 'finale' })}>Jump to the finale</Sure>
      </div>}
      <div className={s.card}>
        <h3>If the TV lags behind the phones</h3>
        <p className={s.small}>Phones now wait {h.tvDelay} ms extra before showing results.</p>
        <div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'tvDelay', ms: Math.max(0, h.tvDelay - 100) })}>Less</Btn><Btn kind="soft" onClick={() => void run({ c: 'tvDelay', ms: h.tvDelay + 100 })}>More</Btn></div>
      </div>
      <div className={s.card}><h3>A second host</h3><p className={s.small}>Anyone who types PIN <b>{h.pin}</b> under "I'm a host too" gets these buttons.</p></div>
      {view!.rehearsal && <div className={s.card}><h3>Rehearsal</h3><div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'bots', n: 5 }, 'Five pretend guests came in')}>Add 5 pretend guests</Btn><Btn kind="soft" onClick={() => void run({ c: 'bots', n: 20 }, 'Twenty pretend guests came in')}>Add 20</Btn></div></div>}
      {phase.kind === 'after' && <div className={s.card}><h3>When everyone has gone home</h3><Sure ask="Delete every selfie for good?" onYes={() => void run({ c: 'dropPhotos' }, 'All selfies are deleted')}>Delete all selfies</Sure></div>}
    </>
  )
}

function GamesTab({ h, run }: { h: HostPanel; run: Run }) {
  return h.plan.map(p => {
    const g = GAME_INFO[p.game]
    return (
      <div key={p.game} className={s.card} style={{ opacity: p.done ? 0.55 : 1 }}>
        <h3>{g.number}. {g.title}</h3>
        {p.done ? <p className={s.small}>Played</p> : (
          <div className={s.row}>
            <Btn kind="soft" on={!p.short && !p.skip} onClick={() => void run({ c: 'plan', game: p.game, short: false, skip: false })}>Full{!p.short && !p.skip ? ' ✓' : ''}</Btn>
            <Btn kind="soft" on={p.short && !p.skip} onClick={() => void run({ c: 'plan', game: p.game, short: true, skip: false })}>Short{p.short && !p.skip ? ' ✓' : ''}</Btn>
            <Btn kind="soft" on={p.skip} onClick={() => void run({ c: 'plan', game: p.game, skip: true })}>Skip{p.skip ? ' ✓' : ''}</Btn>
          </div>
        )}
      </div>
    )
  })
}

function PeopleTab({ h, run }: { h: HostPanel; run: Run }) {
  const { view } = usePhone()
  const who = usePeople()
  const [open, setOpen] = useState<string | null>(null)
  const crew = h.crew.slice().sort((a, b) => a.name.localeCompare(b.name))
  return (
    <>
      <p className={s.small}>{crew.filter(p => p.state === 'here').length} of {crew.length} phones are awake.</p>
      {crew.map(p => {
        const { name, team } = p, full = who(p.id)
        return (
          <div key={p.id} className={s.card} style={{ padding: 8 }}>
            <button type="button" className={s.row} style={{ background: 'none', border: 0, textAlign: 'left', minHeight: 44 }} aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
              {full && <span style={{ flex: 'none' }}><Face p={full} size={40} teams={view!.teams} /></span>}
              <b>{name}{p.host ? ' (host)' : ''}</b>
              <span className={s.small} style={{ textAlign: 'right' }}>{p.away ? 'sitting out' : p.state === 'here' ? 'here' : p.state === 'asleep' ? 'screen off' : 'gone'}</span>
            </button>
            {open === p.id && (
              <div className={s.stack}>
                <div className={s.row}>
                  <Btn kind="soft" onClick={() => void run({ c: p.away ? 'back' : 'away', id: p.id }, p.away ? `${name} is back in` : `The games won't wait for ${name}`)}>{p.away ? 'Back in' : "Don't wait for them"}</Btn>
                  {!p.host && <Btn kind="soft" onClick={() => void run({ c: 'makeHost', id: p.id }, `${name} is a host now`)}>Make host</Btn>}
                </div>
                {view!.teams.length > 0 && <div className={s.row}>{view!.teams.map((t, i) => <button key={i} type="button" aria-label={`Move to ${t.name}`} aria-pressed={team === i} style={{ minHeight: 44, border: team === i ? '4px solid #fff' : '0', borderRadius: 12, background: t.color, color: t.ink, fontWeight: 700, fontSize: '.8rem' }} onClick={() => void run({ c: 'team', id: p.id, team: i }, `${name} moved to ${t.name}`)}>{t.colorName}</button>)}</div>}
                <div className={s.row}><Btn kind="soft" onClick={() => void run({ c: 'fix', id: p.id, points: -50 }, `50 points off ${name}`)}>−50 points</Btn><Btn kind="soft" onClick={() => void run({ c: 'fix', id: p.id, points: 50 }, `50 points to ${name}`)}>+50 points</Btn></div>
                <Sure ask={`Remove ${name} from the show?`} onYes={() => void run({ c: 'remove', id: p.id }, `${name} was removed`)}>Remove</Sure>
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
    <div className={s.sheet} role="dialog" aria-label="Become a host">
      <div className={s.sheetHead}><h2>I'm a host too</h2><Btn kind="soft" style={{ width: 'auto', minHeight: 44 }} onClick={onClose}>Close</Btn></div>
      <form className={s.stack} onSubmit={async e => { e.preventDefault(); setErr(null); try { await c.op('pin', { pin }); onClose() } catch (x) { setErr((x as Error).message); setPin('') } }}>
        <label><span className={s.label}>The 4 numbers from the host's phone</span><input className={s.field} inputMode="numeric" autoComplete="off" maxLength={4} value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} style={{ textAlign: 'center', fontSize: '1.8rem', letterSpacing: '.3em' }} /></label>
        {err && <div className={s.err} role="alert">{err}</div>}
        <Btn kind="main" type="submit" disabled={pin.length < 4}>Give me the buttons</Btn>
      </form>
    </div>
  )
}

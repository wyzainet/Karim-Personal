'use client'
import { useEffect } from 'react'
import type { GameId, PlayerId } from '@/engine/types'
import type { GAME_INFO } from '@/engine/info'
import { TUTORIALS } from '../games/tutorials'
import { useBeat, useClient, usePeople, usePhone } from '../live/useShow'
import { Btn, CountUp, Face, Sign } from '../kit'
import { on } from '../snow/wool'
import { LookUp, Reacts, Waiting } from './parts'
import { HAT_TINTS, hatOf, num, ordinal, pic, yarnOf } from './wool'
import s from './phone.module.css'
import f from './frames.module.css'

type Info = (typeof GAME_INFO)[GameId]
const useData = <T,>() => usePhone().view!.data as unknown as T

/** Your colour arrives at the exact moment your team is called on the TV. */
export function MyTeam() {
  const { view } = usePhone()
  const { me, teams } = view!
  const t = teams[me.team ?? 0]
  const hit = useBeat(2000 + 4500 * (me.team ?? 0) + 900)
  useEffect(() => { if (hit) navigator.vibrate?.([30, 60, 30]) }, [hit])
  if (!hit || !t) return <LookUp text="Which team?" sub="Watch the TV. Your phone will show it too." />
  const yarn = yarnOf(t)
  return (
    <div className={f.wool} style={{ backgroundImage: `url(${pic(`wool-${yarn}`)})`, backgroundColor: HAT_TINTS.find(h => h.yarn === yarn)!.hex, color: on(HAT_TINTS.find(h => h.yarn === yarn)!.hex) }}>
      <div className={f.pop}><Face p={me} size={132} ring="cream" hat={hatOf(me.look)} /></div>
      <p className={f.tag}>{me.name}, you're in</p>
      <img className={f.banner} src={pic(`banner-${yarn}`)} alt={t.name} width={560} height={{ red: 155, blue: 202, yellow: 261, white: 148, green: 216, pink: 162 }[yarn]} />
      <p className={f.tag}>Team {t.colorName}</p>
    </div>
  )
}

export function Seats() {
  const { view } = usePhone()
  const { me, teams, people } = view!
  const t = teams[me.team ?? 0], mates = people.filter(p => p.team === me.team).sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id) || a.name.localeCompare(b.name))
  return (
    <div className={s.center}>
      {t && <img className={f.banner} data-small src={pic(`banner-${yarnOf(t)}`)} alt={t.name} />}
      <p>Find your team and sit together.</p>
      <div className={f.mates} data-many={mates.length > 9 || undefined}>{mates.map(p => <div key={p.id}><Face p={p} size={mates.length > 9 ? 50 : 62} teams={teams} /><span>{p.id === me.id ? 'You' : p.name}</span></div>)}</div>
    </div>
  )
}

export function Title() {
  const { info } = useData<{ info?: Info }>()
  return <div className={s.center}><div className={f.number}>{info?.number}</div><div className={s.huge}>{info?.title}</div><p className={f.rule}>{info?.rule}</p></div>
}

export function Tutorial() {
  const { sent } = usePhone()
  const c = useClient()
  const { game, info } = useData<{ game: GameId; info?: Info }>()
  const steps = TUTORIALS[game]?.steps
  return (
    <>
      <div className={s.big} style={{ textAlign: 'center', fontSize: '1.6rem', marginBottom: 8 }}>{info?.title}</div>
      <div className={`${s.steps} ${s.scroll}`}>{steps?.map((x, i) => <div key={i} className={s.step}><div className={s.window}><x.Scene play={false} /></div><span>{x.text}</span></div>) ?? <Waiting text={info?.rule} />}</div>
      <div style={{ paddingTop: 12, minHeight: 80, display: 'grid', alignItems: 'center' }}>{sent.a ? <p style={{ textAlign: 'center' }}>We start as soon as everyone is ready.</p> : <Btn kind="main" onClick={() => { navigator.vibrate?.(15); void c.send('a', true) }}>Got it, I'm ready</Btn>}</div>
    </>
  )
}

export const Ready = () => <Waiting text={<span className={f.real}>Now for real!</span>} sub="Practice is over. From here every point counts." />

const list = (n: string[], more: number) => (more > 0 ? [...n, `${more} more`] : n).reduce((a, x, i, l) => (i === 0 ? x : i === l.length - 1 ? `${a} and ${x}` : `${a}, ${x}`), '')

export function Winners() {
  const { view } = usePhone()
  const who = usePeople()
  const { me, teams, sealed } = view!
  const d = useData<{ game?: GameId; info?: Info; result?: { topPlayers: PlayerId[]; topTeams: number[] }; gain: number | null; last?: boolean }>()
  const top = d.result?.topPlayers ?? [], won = top.includes(me.id), names = top.map(id => who(id)?.name).filter((n): n is string => !!n)
  const act = d.game === 'act', side = d.result?.topTeams[0]
  return (
    <LookUp text="Who won?" sub="Watch the TV.">
      <div className={f.hatRoom}><Face p={won ? me : who(top[0]) ?? me} size={112} crowned={top.length > 0} teams={teams} /></div>
      <div className={s.big}>{won ? act ? `Your team won ${d.info?.title}!` : top.length > 1 ? `You share the win in ${d.info?.title}!` : `You won ${d.info?.title}!`
        : act && side !== undefined ? `${teams[side]?.name} won ${d.info?.title}` : names.length ? `${list(names.slice(0, 2), top.length - Math.min(2, names.length))} won ${d.info?.title}` : `Nobody won ${d.info?.title}`}</div>
      <p>{d.gain ? <>You earned <b className={f.num}>{num(d.gain)}</b> points in this game.</> : sealed || d.gain === null ? 'Your score is a secret until the podium.' : 'No points for you this time. The next game is wide open.'}</p>
    </LookUp>
  )
}

interface Near { id: PlayerId; place: number; total: number; right: number }
/** Your own place, after the TV has finished moving the rows: how far you moved, who is just ahead, and the people around you. */
export function MyPlace() {
  const { view } = usePhone()
  const who = usePeople()
  const { me, teams, phase } = view!
  const d = useData<{ mine?: Near & { before: number; gain: number }; near?: Near[]; ahead?: { id: PlayerId; gap: number }; tied: number; next?: Info; left?: number }>()
  const hit = useBeat(phase.punch > 0 ? phase.punch + 300 : 3600), m = d.mine
  if (!hit || !m) return <LookUp text="The leaderboard!" sub="Where are you?" />
  const up = m.before - m.place, ahead = d.ahead && who(d.ahead.id)
  const same = new Set((d.near ?? []).filter((r, i, a) => a.some((q, j) => j !== i && q.total === r.total)).map(r => r.total))
  return (
    <>
      <div className={s.center} style={{ gap: 14 }}>
        <div className={f.place}>
          <Face p={me} size={88} teams={teams} crowned={m.place === 1} hat={hatOf(me.look)} mood={up > 0 || m.place === 1 ? 'love' : undefined} />
          <div>
            <div className={f.nth}>{ordinal(m.place)} place</div>
            {up !== 0 && <p className={up > 0 ? f.up : undefined}>{up > 0 ? 'Up' : 'Down'} {Math.abs(up)} {Math.abs(up) === 1 ? 'place' : 'places'}</p>}
            <p>{ahead ? d.ahead!.gap > 0 ? <>{num(d.ahead!.gap)} points behind {ahead.name}</> : <>Same points as {ahead.name}, who has more right answers</> : 'Everyone is chasing you.'}</p>
          </div>
        </div>
        <ol className={s.rows}>{(d.near ?? []).map(r => (
          <li key={r.id} data-me={r.id === me.id || undefined}><i>{r.place}</i><span>{r.id === me.id ? 'You' : who(r.id)?.name}</span>{same.has(r.total) && <small>{r.right} right</small>}<b>{r.id === me.id && m.gain > 0 ? <CountUp from={r.total - m.gain} to={r.total} /> : num(r.total)}</b></li>
        ))}</ol>
      </div>
      <Reacts />
    </>
  )
}

export function Break() {
  const d = useData<{ until?: number; next?: Info }>()
  return (
    <div className={s.center}>
      <div className={s.huge}>Food break</div>
      <p>Put your phone away and eat something. The TV will call you back{d.until ? ` around ${new Date(d.until).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}` : ''}.</p>
      {d.next && <p className={f.next}>Next up<b>{d.next.title}</b></p>}
    </div>
  )
}

export function After() {
  const { view } = usePhone()
  const { me, teams } = view!
  return <><div className={s.center}><div style={{ fontSize: '2rem' }}><Sign top="2027">Happy New Year!</Sign></div><div className={f.hatRoom}><Face p={me} size={120} teams={teams} hat={hatOf(me.look)} /></div><p>Thank you for playing, {me.name}.</p></div><Reacts /></>
}

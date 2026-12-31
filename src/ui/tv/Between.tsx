'use client'
/** Around each game: the map, how to play, now for real, the winners, the break and the goodbye. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { GAME_INFO } from '@/engine/info'
import { tutorialBeats } from '@/engine/phase'
import { GAME_ORDER, type GameId, type PublicPlayer } from '@/engine/types'
import { TUTORIALS } from '../games/tutorials'
import { Face } from '../kit/Face'
import { useBeat, useBeats, useClient, usePeople, useTv } from '../live/useShow'
import { Backdrop, Board, calm, Fire, Globe, Knit, Patch, Puff, Rope, split, Sprite, Sweater, TeamScarf } from '../snow'
import w from '../snow/snow.module.css'
import { sound } from '../sound'
import { Confetti, CrowdStrip, music, Tag, useCues, useStart } from './parts'
import { Choir, Late } from './bits'
import { KeepsakeQr } from './finale/Photo'
import s from './frames.module.css'

interface Info { number: number; title: string; rule: string }
type D = { game: GameId; info: Info }

// ---------- the mountain ----------
/** The seven stations, first game at the bottom left, last one at the top. */
const STOPS = [[175, 690], [500, 748], [825, 705], [1150, 690], [1475, 640], [1720, 420], [1230, 225]] as const
const CABLE: [number, number][] = [[-60, STOPS[0][1] - 150], ...STOPS.map(p => [p[0], p[1] - 170] as [number, number])]
/** The chairs ride by themselves: seven animations made once, no work per frame. */
function Chairs() {
  const box = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (calm()) return
    let sum = 0
    const len = CABLE.map((p, i) => (i ? (sum += Math.hypot(p[0] - CABLE[i - 1]![0], p[1] - CABLE[i - 1]![1])) : 0))
    const run = [...box.current!.children].map((e, i) => e.animate(CABLE.map((p, k) => ({ transform: `translate(${p[0]}px, ${p[1] - 4}px) rotate(${k % 2 ? 4 : -4}deg)`, offset: len[k]! / sum })), { duration: 46_000, iterations: Infinity, delay: -i * (46_000 / 7) }))
    return () => run.forEach(a => a.cancel())
  }, [])
  return <div ref={box}>{Array.from({ length: 7 }, (_, i) => <span key={i} style={{ position: 'absolute', left: -45, top: 0, transformOrigin: '50% 0' }}><Sprite n="chair" w={90} /></span>)}</div>
}
/** The number and the name of a game in wool. Outside the screen, so the show can knit them long before they are needed. */
export const titleWool = (title: string, number: number) => {
  const lines = title.length > 11 ? split(title, 2) : [title]
  return {
    number: { text: String(number), w: 560, h: 690, cap: 38, fringe: 46, trim: '#ffc24d', bg: '#b8322a' },
    name: { lines, w: 1040, h: lines.length > 1 ? 380 : 300, fringe: 40, trim: '#ffc24d', bg: '#23573f' },
  }
}
export const STOP_PATCH = 206
const between = (lo: number, x: number, hi: number) => Math.max(lo, Math.min(hi, x))
/** The lift rides up to the next stop, then its number and name come down. */
export function Title() {
  const { view } = useTv()
  const at = useStart()
  const { info, game } = view!.data as unknown as D, beat = useBeats([1500, 1750, 2350])
  useCues([[0, () => { music(null, { fadeMs: 400 }); sound.fx('whoosh') }], [1500, () => sound.fx('ding')], [1750, () => sound.fx('whoosh')], [2750, () => sound.fx('slam')], [3150, () => sound.fx('gong')], [3500, () => sound.fx('sparkle')]])
  // the tune and the spoken steps of this game are fetched while its name is on the screen
  useEffect(() => { void sound.ready(game === 'imposter' ? 'who' : game); void sound.preload([1, 2, 3].map(i => `/voice/how-${game}-${i}.mp3`)) }, [game])
  if (!info) return null
  const pick = GAME_ORDER.indexOf(game), [sx, sy] = STOPS[pick]!, wool = titleWool(info.title, info.number), two = wool.name.lines.length > 1
  // the picture gets 2.5 times as large around the stop, and its edges must never come into view
  const tx = between(1.5 * sx - 2880, 560 - sx, 1.5 * sx), ty = between(1.5 * (sy - 40) - 1620, 700 - sy, 1.5 * (sy - 40))
  return (
    <>
      <Backdrop n="piste" />
      <div className={s.map} style={{ transformOrigin: `${sx}px ${sy - 40}px`, transform: beat >= 2 ? `translate(${tx}px, ${ty}px) scale(2.5)` : 'none' }}>
        <Sprite n="piste" w={1920} x={0} y={0} />
        <svg viewBox="0 0 1920 1080" style={{ position: 'absolute', inset: 0 }} aria-hidden><path d={`M${CABLE.map(p => p.join(' ')).join('L')}`} fill="none" stroke="#0c1430" strokeWidth="7" /><path d={`M${CABLE.map(p => `${p[0]} ${p[1] - 3}`).join('L')}`} fill="none" stroke="#8fa3c9" strokeWidth="2" /></svg>
        <Chairs />
        {GAME_ORDER.map((g, i) => (
          <div key={g} className={s.stop} style={{ left: STOPS[i]![0] - 150, top: STOPS[i]![1] - 175, opacity: beat >= 3 ? 0 : beat >= 1 && i !== pick ? 0.35 : 1 }}>
            <div className={w.drop} style={{ ...at(100 + i * 90), position: 'absolute', inset: 0 }}><div className={s.stopIn} style={{ transform: beat >= 1 && i === pick ? 'translateY(-14px) scale(1.14)' : 'none' }}>
              <i className={s.pole} /><Patch game={g} size={STOP_PATCH} x={47} y={0} /><Board kind="tag" x={-14} y={196} w={328} h={104} size={42} pad={12}>{GAME_INFO[g].title}</Board>
            </div></div>
          </div>
        ))}
      </div>
      <div className={s.veil} style={{ opacity: beat >= 2 ? 1 : 0 }} />
      {beat >= 3 && (
        <>
          <div className={w.drop} style={{ ...at(2350), ['--h' as string]: '1000px', ['--rot' as string]: '-8deg', position: 'absolute', left: 150, top: 150 }}><Knit {...wool.number} /></div>
          <Sprite n="bank" w={2000} x={-40} y={800} className={w.up} style={at(2300)} />
          <Puff at={2790} x={430} y={860} power={1.6} w={620} n={80} />
          <div className={w.swing} style={{ ...at(2850), position: 'absolute', left: 800, top: 0, width: 1060, height: 640, transformOrigin: '50% -160px' }}>
            <Rope x={150} y2={260} /><Rope x={890} y2={260} /><Knit {...wool.name} x={0} y={two ? 220 : 260} />
          </div>
          <Patch game={game} size={236} x={1648} y={18} className={w.pop} style={at(3500)} />
          <Board kind="plank" className={w.slideR} style={at(3400)} x={780} y={690} w={1080} h={190} size={68} pad={46}>{info.rule}</Board>
        </>
      )}
    </>
  )
}

// ---------- how to play ----------
export function Tutorial() {
  const { view, live } = useTv()
  const at = useStart()
  const { game, info } = view!.data as unknown as D, beats = tutorialBeats(game), step = useBeats(beats.slice(0, 3)) - 1, t = TUTORIALS[game]
  useCues([[0, () => music('lobby')], ...beats.slice(0, 3).flatMap((b, i) => [[b, () => sound.fx(i ? 'sparkle' : 'whoosh', { gain: 0.6 })], [b + 120, () => void sound.say(`/voice/how-${game}-${i + 1}.mp3`).catch(() => {})]] as [number, () => void][])])
  if (!t) return <Backdrop n="shelf" />
  const n = view!.people.length, ready = Math.min(n, ((live.answered as string[] | undefined) ?? view!.answered).length), many = n > 34, W = many ? 400 : 430
  return (
    <>
      <Backdrop n="shelf" />
      <Tag game={game}>{info.title}: how to play</Tag>
      <Board kind="tag" x={1230} y={10} w={650} h={104} size={44}>{ready >= n && n ? "Everybody's ready!" : ready ? `${ready} of ${n} are ready` : `Tap "I'm ready" on your phone`}</Board>
      {t.steps.map((x, i) => (
        <div key={i} className={s.step} data-now={step === i} style={{ left: 330 + i * 630 - 300, top: 128, width: 600, height: 740 }}>
          <Globe w={W} on={i <= step} className={w.drop} style={{ ...at(80 + i * 150), position: 'absolute', left: 300 - W / 2, top: 0 }}><x.Scene key={String(step === i)} play={step === i} /></Globe>
          <Board kind="panel" className={w.fade} style={at(500 + i * 150)} x={0} y={W * 1.17 - 2} w={600} h={(many ? 700 : 742) - W * 1.17} size={50} dim={i > step} pad={34}><span style={{ fontFamily: 'var(--num)', fontWeight: 400, color: 'var(--amber)', marginRight: '.4em' }}>{i + 1}</span>{x.text}</Board>
        </div>
      ))}
      <CrowdStrip label={false} />
    </>
  )
}

// ---------- the practice is over ----------
const COUNTS: Partial<Record<GameId, string>> = { imposter: 'Spot an imposter for 100. Stay hidden for 100.', likely: 'Pick the winner for 100. The second place is 50.', act: 'Each secret word is 50 points for the whole team.', bluff: 'Find the truth for 100. A lie that works is 50.', who: 'Guess right for 100. Fool the family for 100.', doodle: 'Guess right for 100. A good drawing is 100 too.' }
export function Ready() {
  const { view } = useTv()
  const at = useStart()
  const { game } = view!.data as unknown as D
  useCues([[0, () => { music(null, { fadeMs: 200 }); sound.fx('whoosh') }], [700, () => sound.fx('slam')], [900, () => { sound.fx('cheer'); sound.fx('tada') }]])
  return (
    <>
      <Backdrop n="square" dim={0.35} />
      <Knit lines={['Now for real!']} w={1500} h={320} fringe={60} trim="#ffc24d" x={210} y={176} className={w.slam} style={at(450)} />
      <Puff at={700} x={960} y={500} power={1.6} w={1400} n={90} />
      {game && <Patch game={game} size={210} x={855} y={12} className={w.pop} style={at(900)} />}
      <Board kind="plank" className={w.up} style={at(1100)} x={360} y={500} w={1200} h={150} size={62}>{COUNTS[game] ?? 'A right answer is 100. Every bonus is 50.'}</Board>
      <Choir people={view!.people} from={200} bottom={-150} />
    </>
  )
}

// ---------- the winners of a game ----------
interface Result { topPlayers: string[]; topTeams: number[]; extra?: { title: string; text: string } }
export function Winners() {
  const { view } = useTv()
  const at = useStart()
  const who = usePeople()
  const { result, info, game } = view!.data as unknown as D & { result: Result }, hit = useBeat(1500)
  const tops = result.topPlayers.map(who).filter((p): p is PublicPlayer => !!p), teams = result.topTeams.map(i => view!.teams[i]).filter(t => !!t)
  // Act It Out is won by a team: its scarf is the star, not one of its players
  const whole = game === 'act' && teams.length > 0, n = tops.length, W = n === 1 ? 300 : n <= 3 ? 236 : n <= 5 ? 186 : 0
  useCues([[0, () => { music(null, { fadeMs: 200 }); sound.fx('whoosh') }], [1500 - 910, () => sound.fx('allin')], [1500, () => { sound.fx('slam'); sound.fx('tada'); sound.fx('zaghrouta') }], [1700, () => sound.fx('cheer')], [2600, () => music('board')], ...(whole || !teams.length ? [] : [[4300, () => sound.fx('slam')] as [number, () => void]])])
  const row = Math.ceil(n / (n > 30 ? 3 : n > 6 ? 2 : 1)), f = Math.min(n > 30 ? 108 : n > 6 ? 164 : 230, 1560 / Math.max(1, row) / 1.04)
  // every team that shares the win gets its scarf: two next to each other, three in a row, more in two rows
  const T = teams.length, per = T === 4 ? 2 : Math.min(3, T), sw = [1300, 900, 604][per - 1] ?? 604, two = T > 3, pairs = n > 10 && T > 2, bestH = pairs ? 40 : Math.min(T > 1 ? 86 : 110, Math.floor((n > 10 ? 146 : 334) / Math.max(1, T)) - (T > 1 ? 8 : 0))
  const spot = (i: number) => { const r = Math.floor(i / per), m = Math.min(per, T - r * per); return { x: 960 - (m * sw + (m - 1) * 28) / 2 + (i % per) * (sw + 28), y: two ? 690 + r * 122 : 740 } }
  return (
    <>
      <Backdrop n="stage" />
      {hit && <Confetti y={560} />}
      <div className={w.swing} style={{ ...at(0), position: 'absolute', left: 330, top: 0, width: 1260, height: 190, transformOrigin: '50% -160px' }}>
        <Rope x={170} y2={50} /><Rope x={1090} y2={50} /><Board kind="plank" x={0} y={24} w={1260} h={146} font="display" size={78} lines={1}>{info.title.endsWith('?') ? `${info.title} ` : `${info.title}: `}{whole ? (teams.length > 1 ? 'the winning teams' : 'the winning team') : n > 1 ? 'the winners' : 'the winner'}</Board>
      </div>
      {whole ? (
        <>
          <div className={s.crowd} style={{ top: 190, height: two ? 520 : 570, alignContent: 'end', width: row * f * 1.04, left: 960 - (row * f * 1.04) / 2 }}>{tops.map((p, i) => <span key={p.id} className={w.drop} style={{ ...at(1300 + i * 80), margin: `0 ${f * 0.01}px`, paddingTop: f * 0.5, lineHeight: 0 }}><Face p={p} size={f} teams={view!.teams} crowned mood="love" big /></span>)}</div>
          {teams.map((t, i) => <TeamScarf key={t!.name} team={t!} w={sw} {...(two ? { h: 112 } : {})} {...spot(i)} className={w.slam} style={at(1500)} />)}
          <Puff at={1750} x={960} y={950} power={1.5} w={1200} n={90} />
          <Board kind="plank" className={w.up} style={at(3200)} x={510} y={946} w={900} h={118} size={50} lines={1}>{T > 1 ? 'A trophy for each of these teams' : 'The trophy goes to the whole team'}</Board>
        </>
      ) : (
        <>
          <div className={s.crowd} style={{ top: 240, height: n > 10 ? 640 : 680, alignContent: 'end', gap: W > 200 ? 50 : W ? 24 : 4, ...(W ? {} : { width: Math.ceil(Math.min(n, 14) / 2) * 212, left: 960 - Math.ceil(Math.min(n, 14) / 2) * 106 }) }}>
            {n === 0 && <Board kind="plank" className={w.drop} style={at(1300)} w={760} h={200} font="display">Nobody, this time</Board>}
            {W ? tops.map((p, i) => <div key={p.id} className={w.drop} style={{ ...at(1060 + i * 120), width: W, position: 'relative' }}><Sweater p={p} w={W} teams={view!.teams} pose="cheer" crowned mood="love" /><Board kind="tag" w={W + (n === 1 ? 260 : 50)} h={n === 1 ? 132 : 92} font="display" size={n === 1 ? 84 : 52} style={{ margin: `-6px 0 0 ${n === 1 ? -130 : -25}px` }}>{p.name}</Board></div>)
              : tops.slice(0, 14).map((p, i) => <div key={p.id} className={w.drop} style={{ ...at(1060 + i * 60), paddingTop: 56, width: 208, textAlign: 'center' }}><Face p={p} size={150} teams={view!.teams} crowned mood="love" big /><Board kind="tag" w={208} h={104} size={40} lines={2} pad={12} style={{ margin: '-4px 0 0' }}>{p.name}</Board></div>)}
          </div>
          {n > 14 && <Board kind="tag" className={w.up} style={at(2600)} x={560} y={940} w={400} h={104} size={48}>and {n - 14} more</Board>}
          <Puff at={1500} x={960} y={840} power={1.4} w={300 + n * 160} n={70} />
          {teams.length > 0 && <div className={w.slideR} style={{ ...at(4100), position: 'absolute', ...(n > 10 ? { left: 1080, top: 904, width: 800, height: 150, display: 'flex', alignItems: 'center' } : { left: 1452, top: 640, width: 440 }) }}><Board kind="tag" w={330} h={96} size={50} style={{ margin: n > 10 ? 0 : '0 0 -6px 55px' }}>{T > 1 ? 'Best teams' : 'Best team'}</Board><div style={pairs ? { display: 'flex', flexWrap: 'wrap', gap: '0 6px', width: 470 } : undefined}>{teams.map(t => <TeamScarf key={t!.name} team={t!} w={pairs ? 230 : 440} h={bestH} style={{ marginTop: T > 1 ? 8 : 10 }} />)}</div></div>}
          {result.extra && <div className={w.slideL} style={{ ...at(5000), position: 'absolute', left: 28, top: n > 10 ? 890 : 620 }}><Board kind="plank" w={440} h={n > 10 ? 180 : 250} size={54}><span className={s.note}>{result.extra.title}</span>{result.extra.text}</Board></div>}
        </>
      )}
    </>
  )
}

// ---------- the break ----------
/** An answer from the lobby that no game used. */
interface Leftover { q: string; a: string }
export function Break() {
  const { view } = useTv()
  const c = useClient()
  const at = useStart()
  const d = view!.data as { until: number; next: (Info & { game: GameId }) | null; secrets?: Leftover[] }
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  useCues([[0, () => { music('break'); sound.fx('bell') }]])
  useEffect(() => { sound.loop('fire', { gain: 0.7 }); return () => sound.loop(null) }, [])
  const now = c.now(), left = Math.max(0, Math.ceil((d.until - now) / 1000)), told = d.secrets ?? [], say = told.length ? told[Math.floor(now / 12_000) % told.length]! : null
  return (
    <>
      <Backdrop n="chalet" /><Fire />
      <div className={w.swing} style={{ ...at(100), position: 'absolute', left: 130, top: 0, width: 1040, height: 260, transformOrigin: '50% -160px' }}><Rope x={150} y2={50} /><Rope x={890} y2={50} /><Knit text="Food break" w={1040} h={216} fringe={44} trim="#ffc24d" x={0} y={26} /></div>
      <Board kind="panel" className={w.drop} style={at(500)} x={250} y={268} w={800} h={300} fit={false}><span className={s.big} style={{ fontSize: left ? 190 : 94, lineHeight: 1, marginTop: 6, width: '100%', textAlign: 'center', whiteSpace: 'nowrap' }}>{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Come back!'}</span></Board>
      <span className={s.goat} style={{ left: 1430, top: 560 }}><Sprite n="goat" w={330} flip /></span>
      {d.next && <Board kind="plank" className={w.slideR} style={at(900)} x={1210} y={36} w={680} h={210} fit={false} pad={26}><Patch game={d.next.game} size={150} /><span style={{ flex: 1, fontSize: 38, lineHeight: 1.1, textAlign: 'center' }}>After the food<br /><b style={{ fontFamily: 'var(--display)', fontWeight: 400, fontSize: 56, color: 'var(--amber)' }}>{d.next.title}</b></span></Board>}
      {say ? <Board key={say.q + say.a} kind="panel" className={w.pop} x={1210} y={262} w={680} h={330} size={50}><span className={s.note}>{say.q}</span>{say.a}</Board>
        : <Board kind="panel" className={w.pop} style={at(1400)} x={1210} y={262} w={680} h={270} size={52}>The kitchen is open. The goat is watching your seat.</Board>}
      <Late x={24} y={890} />
    </>
  )
}

/** After midnight, or whenever the host closes the show. */
export function After() {
  const { view } = useTv()
  const at = useStart()
  useCues([[0, () => { music('party'); sound.fx('cheer') }], [300, () => sound.fx('slam')]])
  return (
    <>
      <Backdrop n="wide" />
      <Confetti rain n={100} />
      <Knit lines={['Thank you', 'for playing']} w={1180} h={400} fringe={52} trim="#ffc24d" x={170} y={60} className={w.slam} style={at(100)} />
      <Board kind="plank" className={w.up} style={{ ...at(900), zIndex: 20 }} x={460} y={934} w={1000} h={130} size={58} lines={1}>See you next year, same sofa</Board>
      <Choir people={view!.people} from={500} />
      <KeepsakeQr x={1430} y={14} />
    </>
  )
}

'use client'
/** Before the first game: the house that fills up, the welcome, the teams and their seats. */
import { useEffect, useMemo, useRef, useState } from 'react'
import type { PublicPlayer } from '@/engine/types'
import { Critter } from '../critter/Critter'
import { Face } from '../kit/Face'
import { useBeat, useBeats, useTv } from '../live/useShow'
import { Backdrop, Board, Fit, Knit, Puff, Rope, Sprite, TeamScarf, url, useArt } from '../snow'
import { seeded } from '../snow/draw'
import w from '../snow/snow.module.css'
import { sound, tone } from '../sound'
import { Confetti, music, useCues, useStart } from './parts'
import { Choir, Qr, useOrigin } from './bits'
import s from './frames.module.css'

// ---------- the house ----------
/** The 24 window openings in the picture of the house. */
const WIN = Array.from({ length: 24 }, (_, i) => ({ x: 917.4 + (i % 6) * 170.15, y: 181.5 + Math.floor(i / 6) * 197.3 })), WW = 121.3, WH = 137.6
/** People don't move in side by side: the lights go on all over the house. */
const ORDER = (() => { const R = seeded(4); return WIN.map((_, i) => [R(), i] as const).sort((a, b) => a[0] - b[0]).map(x => x[1]) })()

function Window({ at, people, delay }: { at: { x: number; y: number }; people: PublicPlayer[]; delay: number }) {
  const one = people.length === 1 ? people[0]! : null, n = people.length, f = n === 2 ? 82 : n === 3 ? 72 : 64
  // Neighbours in one window share its sign: the names take turns, and the face whose turn it is leans out.
  const [beat, setBeat] = useState(0), turn = beat % n
  useEffect(() => { if (n < 2) return; const t = setInterval(() => setBeat(b => b + 1), 2600); return () => clearInterval(t) }, [n])
  const spots = n === 2 ? [[-12, 42], [52, 50]] : n === 3 ? [[24, 4], [-10, 62], [58, 62]] : [[-4, 8], [60, 8], [-4, 72], [60, 72]]
  return (
    <>
      <div className={s.light} style={{ ['--d' as string]: `${delay}ms`, left: at.x - 26, top: at.y - 22, width: WW + 52, height: WH + 58, backgroundImage: `url(${url('facade_lit')})`, backgroundPosition: `-${at.x - 26}px -${at.y - 22}px` }} />
      {one ? (
        <div className={s.pane} style={{ left: at.x + 3, top: at.y + 3, width: WW - 6, height: WH - 3 }}>
          <div key={one.id} className={s.peek} style={{ ['--d' as string]: `${delay + 200}ms`, inset: 0 }}>{one.photo ? <img src={`/api/media/${one.photo}-s`} alt="" /> : <span style={{ position: 'absolute', left: -3, bottom: -6 }}><Critter look={one.look} size={122} /></span>}</div>
        </div>
      ) : people.map((p, i) => <div key={p.id} className={s.peek} style={{ ['--d' as string]: `${delay + 200}ms`, left: at.x + spots[i % 4]![0]!, top: at.y + spots[i % 4]![1]!, lineHeight: 0, zIndex: i === turn ? 1 : 0 }}><div className={s.turn} data-on={i === turn || undefined}><Face p={p} size={f} /></div></div>)}
      <NamePlate name={(one ?? people[turn]!).name} x={at.x + WW / 2 - 84} y={at.y + WH} delay={delay + 260} />
    </>
  )
}
const NamePlate = ({ name, x, y, delay }: { name: string; x: number; y: number; delay: number }) =>
  <Board kind="tag" className={w.pop} x={x} y={y} w={168} h={64} size={38} pad={3} style={{ ['--d' as string]: `${delay}ms`, letterSpacing: name.length > 10 ? '-.06em' : name.length > 8 ? '-.04em' : undefined }}><span key={name} className={s.inline}>{name}</span></Board>

/** Says hello to whoever just came in, one after the other, and otherwise counts. */
function useHello(people: PublicPlayer[]) {
  const seen = useRef(new Set(people.map(p => p.id))), queue = useRef<string[]>([]), [name, set] = useState<string | null>(null)
  useEffect(() => {
    const fresh = people.filter(p => !seen.current.has(p.id))
    if (!fresh.length) return
    fresh.forEach((p, i) => { seen.current.add(p.id); if (i < 8) sound.fx('pop', { at: i * 100, pitch: tone(people.length + i) }) })
    queue.current.push(...fresh.map(p => p.name)); if (queue.current.length > 6) queue.current = queue.current.slice(-6)
    set(n => n ?? queue.current.shift() ?? null)
  }, [people])
  useEffect(() => { if (name === null) return; const t = setTimeout(() => set(queue.current.shift() ?? null), queue.current.length > 2 ? 1100 : 2400); return () => clearTimeout(t) }, [name])
  return name
}

/** The code the family scans. Everybody who scans it is a player; the host comes in with a private link. */
export function LobbyTv() {
  const { view } = useTv()
  const origin = useOrigin()
  const { code, hostKey, people, rehearsal } = view!
  const [asHost, setAsHost] = useState(false), [fresh] = useState(() => new Set(people.map(p => p.id)))
  const hello = useHello(people)
  const lit = useArt('facade_lit')
  useEffect(() => { music('lobby') }, [])
  const rooms = useMemo(() => { const r = new Map<number, PublicPlayer[]>(); people.forEach((p, i) => { const k = ORDER[i % 24]!; r.set(k, [...(r.get(k) ?? []), p]) }); return [...r] }, [people])
  if (!origin) return <Backdrop n="facade_dark" />
  const site = origin.replace(/^https?:\/\//, ''), n = people.length
  if (hostKey && asHost) return (
    <>
      <Backdrop n="facade_dark" dim={0.35} />
      <Board kind="panel" className={w.drop} x={110} y={150} w={740} h={780} fit={false}><div className={s.paper}><Qr url={`${origin}/?c=${code}&h=${hostKey}`} size={620} /></div></Board>
      <Board kind="plank" className={w.swing} x={930} y={110} w={880} h={190} font="display" tone="amber">Only for the host</Board>
      <Board kind="panel" className={w.fade} x={930} y={330} w={880} h={410} size={50}>Scan this with the phone you will play on. It gives that phone the buttons that run the show, so nobody else should scan it.</Board>
      <Board kind="plank" className={w.fade} x={930} y={765} w={880} h={165} size={42}>The family's code comes back when you're in.{rehearsal && ' Then press Start: pretend guests take the empty chairs.'}</Board>
      <button type="button" className={s.quiet} style={{ left: 930, top: 960 }} onClick={() => setAsHost(false)}>Back to the family's code</button>
    </>
  )
  return (
    <>
      <Backdrop n="facade_dark" />
      <span className={s.goat}><Sprite n="goat" w={172} /></span>
      <div className={w.swing} style={{ position: 'absolute', left: 0, top: 0, width: 850, height: 210, transformOrigin: '50% -160px' }}>
        <Rope x={130} y2={50} /><Rope x={724} y2={50} />
        <Knit lines={['The Countdown', 'Show']} w={760} fringe={32} trim="#ffc24d" cap={15} x={46} y={18} />
      </div>
      <Board kind="panel" className={w.drop} x={40} y={318} w={672} h={690} fit={false} style={{ ['--d' as string]: '250ms' }}><div className={s.paper}><Qr url={`${origin}/?c=${code}`} size={582} /></div></Board>
      <Board kind="arrow" className={w.slideL} x={20} y={222} w={740} h={124} size={56} style={{ ['--d' as string]: '500ms' }}>Point your camera here</Board>
      <Board kind="tag" className={w.up} x={40} y={990} w={672} h={86} size={44} style={{ ['--d' as string]: '700ms' }}>or open {site}</Board>
      <div aria-label={`Code ${code}`}>{[...code].map((ch, i) => <Knit key={i} text={ch} w={104} h={132} cap={19} bg={['#23573f', '#22497e', '#b8322a', '#a8701c'][i % 4]} className={w.pop} style={{ ['--d' as string]: `${900 + i * 130}ms` }} x={728} y={392 + i * 146} />)}</div>
      {lit && rooms.map(([k, ps]) => <Window key={k} at={WIN[k]!} people={ps} delay={fresh.has(ps[0]!.id) ? 300 + ORDER.indexOf(k) * 70 : 0} />)}
      {/* a way in for the host without the private link, only for whoever has the laptop's mouse */}
      {hostKey && <button type="button" className={`${s.quiet} ${s.hostcode}`} style={{ left: 1560, top: 14 }} onClick={() => setAsHost(true)}>Host code</button>}
      <Board kind="plank" x={1010} y={968} w={760} h={104} size={56} lines={1}>{hello ? <span key={hello} className={s.inline}>Welcome, {hello}!</span> : n === 0 ? 'Nobody home yet. Be the first!' : n === 1 ? 'One person is here' : `${n} people are here`}</Board>
    </>
  )
}

// ---------- the show begins ----------
/** The name of the show in wool, knitted before the family gets to see it. */
export const SHOW = { lines: ['The Countdown', 'Show'], w: 1240, h: 340, fringe: 52, trim: '#ffc24d', cap: 17 }
export function Welcome() {
  const { view } = useTv()
  const at = useStart()
  const hit = useBeat(2300)
  useCues([[0, () => { music('lobby') }], [100, () => sound.fx('drumroll')], [2300, () => { sound.fx('slam'); sound.fx('tada') }], [2500, () => sound.fx('cheer')]])
  return (
    <>
      <Backdrop n="wide" />
      {hit && <Confetti y={420} />}
      <Board kind="plank" className={w.slideL} style={at(200)} x={460} y={34} w={1000} h={136} size={66} lines={1}>Meet the family</Board>
      <Knit {...SHOW} className={w.slam} style={at(2300)} x={340} y={180} />
      <Puff at={2520} x={960} y={520} power={1.5} w={1100} n={90} />
      <Choir people={view!.people} from={700} />
      <Board kind="plank" className={w.up} style={{ ...at(3700), zIndex: 20 }} x={360} y={934} w={1200} h={130} size={58} lines={1}>Seven games. One winner. One new year.</Board>
    </>
  )
}

const STEP = 4500, FIRST = 2000, CARD = { w: 1320, h: 420 }
/** Where each team's scarf hangs once everybody is called: one column for up to three teams, two for more. */
function home(i: number, n: number) {
  const cols = n <= 3 ? 1 : 2, rows = Math.ceil(n / cols), k = Math.min(1, (1900 / cols / CARD.w) * 0.95, (1050 / rows / CARD.h) * 0.95), last = n % cols && i === n - 1
  const x = last ? 960 : ((i % cols) + 0.5) * (1920 / cols), y = 15 + (Math.floor(i / cols) + 0.5) * (1050 / rows)
  return `translate(${x - (CARD.w * k) / 2}px, ${y - (CARD.h * k) / 2}px) scale(${k})`
}
/** Teams already called wait small, in one row along the top, clear of the one in the middle. */
function parked(i: number, m: number) {
  const k = Math.min(0.56, (1880 / m / CARD.w) * 0.95)
  return `translate(${(i + 0.5) * (1920 / m) - (CARD.w * k) / 2}px, ${26 + (240 - CARD.h * k) / 2}px) scale(${k})`
}
/** Each team is called in turn: its scarf lands in the middle, its people drop in, then it moves up to make room. At the end they all hang on the wall. */
export function Teams() {
  const { view } = useTv()
  const at = useStart()
  const { teams, people } = view!, beats = teams.map((_, i) => FIRST + i * STEP), beat = useBeats([...beats, beats.at(-1)! + 3100]), n = Math.min(beat, teams.length), all = beat > teams.length
  useCues([[0, () => { music('lobby'); sound.fx('whoosh') }], ...beats.flatMap(b => [[b - 910 + 240, () => sound.fx('allin', { gain: 0.7 })], [b, () => sound.fx('whoosh')], [b + 240, () => sound.fx('slam')], [b + 700, () => { sound.fx('cheer'); sound.fx('boing') }]] as [number, () => void][])])
  return (
    <>
      <Backdrop n="square" dim={0.3} />
      {n === 0 && <Knit lines={["Let's make", 'the teams']} className={w.slam} style={at(150)} w={1100} fringe={46} trim="#ffc24d" x={410} y={330} />}
      {teams.map((t, i) => {
        if (i >= n) return null
        const mates = people.filter(p => p.team === i), f = Math.min(236, 1250 / (1 + (mates.length - 1) * 0.86)), up = i === n - 1 && !all
        return (
          <div key={i} className={s.card} data-up={up} style={{ width: CARD.w, height: CARD.h, transform: up ? `translate(${(1920 - CARD.w * 1.12) / 2}px, 400px) scale(1.12)` : all ? home(i, teams.length) : parked(i, Math.max(1, n - 1)) }}>
            <TeamScarf team={t} w={CARD.w} className={w.slam} style={at(beats[i]!)} x={0} y={CARD.h - 224} />
            <div className={s.mates}>{mates.map((p, k) => <span key={p.id} className={w.drop} style={{ ...at(beats[i]! + 500 + k * 90), margin: `0 ${-f * 0.07}px`, lineHeight: 0 }}><Face p={p} size={f} teams={teams} mood={up ? 'wow' : undefined} big /></span>)}</div>
          </div>
        )
      })}
      {beats.slice(0, n).map((b, i) => <Puff key={i} at={b + 250} x={960} y={860} power={1.4} w={1250} n={80} />)}
    </>
  )
}

/** As large as the faces and names of one team can be inside a box, with room for a name next to each face. */
function fitTeam(m: number, W: number, H: number) {
  let best = { cols: 1, row: 0 }
  for (let cols = 1; cols <= 4; cols++) { const row = Math.min(150, Math.floor(H / Math.ceil(m / cols)), Math.floor(W / cols - 180)); if (row > best.row) best = { cols, row } }
  return best.row >= 40 ? best : { cols: 2, row: Math.max(40, Math.floor(H / Math.ceil(m / 2))) }
}
/** How the teams share the screen: up to three next to each other. */
export function seatBox(n: number) {
  const cols = n <= 3 ? n : n === 4 ? 2 : 3, rows = Math.ceil(n / cols)
  return { cols, rows, W: Math.round(Math.min(900, 1880 / cols - 16)), H: Math.round(920 / rows - 14) }
}
export function Seats() {
  const { view } = useTv()
  const at = useStart()
  useCues([[0, () => { music('lobby'); sound.fx('whoosh') }]])
  const { teams, people } = view!, n = teams.length, { cols, rows, W, H } = seatBox(n)
  return (
    <>
      <Backdrop n="square" dim={0.5} />
      <Board kind="plank" className={w.swing} x={410} y={6} w={1100} h={132} font="display" size={74} lines={1}>Find your team and sit together</Board>
      {teams.map((t, i) => {
        const r = Math.floor(i / cols), inRow = r === rows - 1 ? n - cols * (rows - 1) : cols, x = 960 + ((i % cols) - (inRow - 1) / 2) * (W + 16) - W / 2, y = 146 + r * (H + 14), sh = Math.round(W * 0.17)
        const mates = people.filter(p => p.team === i), bw = W - 84, bh = H - sh - 54, { cols: c, row } = fitTeam(mates.length, bw, bh)
        return (
          <div key={i} className={w.up} style={{ ...at(300 + i * 130), position: 'absolute', left: x, top: y, width: W, height: H }}>
            <Board kind="panel" x={-14} y={sh * 0.62} w={W + 28} h={H - sh * 0.62} fit={false} pad={14}>
              <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(c, mates.length)}, ${Math.floor(bw / c)}px)`, justifyContent: 'center', alignContent: 'center', width: bw, height: bh }}>
                {mates.map(p => <span key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 12, height: row }}><Face p={p} size={row - 8} teams={teams} /><Fit max={Math.min(60, row * 0.68)} w={Math.floor(bw / c) - row - 4} h={row - 4} lines={p.name.includes(' ') && row > 74 ? 2 : 1} style={{ justifyContent: 'flex-start', textAlign: 'left' }}>{p.name}</Fit></span>)}
              </div>
            </Board>
            <TeamScarf team={t} w={W} x={0} y={0} />
          </div>
        )
      })}
    </>
  )
}

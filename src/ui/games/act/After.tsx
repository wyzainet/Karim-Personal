'use client'
import { useEffect, useRef } from 'react'
import { POINTS } from '@/engine/points'
import { POINTS_AT, recapBeat, type Hit } from '@/engine/games/act/state'
import type { PublicPlayer } from '@/engine/types'
import { useBeat, useBeats, usePeople, useTv } from '../../live/useShow'
import { Face } from '../../kit/Face'
import { sound, tone } from '../../sound'
import { Backdrop, Bar, Board, Fit, Plus, Puff, Sweater, TeamScarf } from '../../snow'
import snow from '../../snow/snow.module.css'
import { Confetti, music, useCues, useStart } from '../../tv/parts'
import { Count, Pile, Troupe, Where } from './Stage'
import { WHY, words, type Base } from './words'
import css from './act.module.css'

export interface AfterData extends Base { got: number; log?: { word: string; hit: Hit }[]; perfect?: string[]; betters?: number; totals: number[]; now: number[] }

/** A tick or a cross in a woollen circle. */
const Mark = ({ ok, size }: { ok: boolean; size: number }) => (
  <span className={css.mark} style={{ width: size, height: size, background: ok ? '#2f8a62' : '#9c2b22', boxShadow: `inset 0 0 0 ${Math.max(3, size * 0.07)}px rgba(255,250,240,.85)` }}>
    <svg viewBox="0 0 40 40" width={size * 0.62} height={size * 0.62} aria-hidden><path d={ok ? 'M6 21 L16 31 L34 9' : 'M9 9 L31 31 M31 9 L9 31'} fill="none" stroke="#fffaf0" strokeWidth="7.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
  </span>
)

/** Every word of the turn, one by one, with a tick or a cross. The host may still change one, and then the number changes with it. */
export function RecapTv({ d }: { d: AfterData }) {
  const { view } = useTv()
  const at = useStart(), log = d.log ?? [], n = log.length, seen = useBeats(log.map((_, i) => recapBeat(i))), done = useBeat(recapBeat(n) + 200)
  const count = log.slice(0, seen).filter(w => w.hit === 'got').length, team = view!.teams[d.team]!, practice = view!.phase.practice
  const cols = n > 8 ? 2 : 1, rows = Math.max(4, Math.ceil(n / cols)), tall = n > 16 ? 860 : 800, H = tall / rows, size = Math.min(66, H * 0.6), mark = Math.min(74, H * 0.72), W = (1110 - (cols - 1) * 44) / cols
  useCues([
    [0, () => music('suspense')],
    ...log.map((w, i): [number, () => void] => { const k = log.slice(0, i + 1).filter(x => x.hit === 'got').length; return [recapBeat(i), () => (w.hit === 'got' ? sound.fx('ding', { pitch: tone(k - 1), gain: 0.8 }) : sound.fx('snap', { gain: 0.7 }))] }),
    [recapBeat(n) + 200, () => { music('act'); sound.fx(d.got ? 'tada' : 'wahwah') }],
  ])
  // the host switched a word: the room hears that something changed
  const was = useRef(d.got)
  useEffect(() => { if (was.current !== d.got) sound.fx(d.got > was.current ? 'ding' : 'snap'); was.current = d.got }, [d.got])
  return (
    <>
      <Backdrop n="stage" dim={0.42} />
      <Where d={d} short />
      <TeamScarf team={team} w={540} h={128} x={30} y={122} />
      <Count n={count} x={40} y={272} size={220} />
      <Pile n={Math.min(count, 21)} x={34} y={1040} />
      <div className={snow.slideR} style={{ ...at(0), position: 'absolute', left: 610, top: 30 }}>
        <Board kind="panel" w={1280} h={1010} pad={84} fit={false}>
          {n ? <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, ${W}px)`, gridTemplateRows: `repeat(${rows}, ${H}px)`, gridAutoFlow: 'column', columnGap: 44, height: tall, lineHeight: 1.06, alignItems: 'center' }}>
            {log.map((w, i) => i < seen && (
              <div key={i} className={css.row} data-off={w.hit !== 'got' || undefined} style={{ ['--d' as string]: '0ms' }}>
                <span key={w.hit} className={css.flip} style={{ lineHeight: 0 }}><Mark ok={w.hit === 'got'} size={mark} /></span>
                <Fit className={css.text} max={size} w={W - mark - 22 - (w.hit === 'got' || cols > 1 ? 0 : 230)} h={H - 2} lines={cols > 1 ? 2 : 1} style={{ justifyContent: 'flex-start', textAlign: 'left' }}>{w.word}</Fit>
                {w.hit !== 'got' && cols === 1 && <small>{WHY[w.hit]}</small>}
              </div>
            ))}
          </div> : <div style={{ fontSize: 90, fontFamily: 'var(--display)', textAlign: 'center' }}>Nothing at all?</div>}
        </Board>
      </div>
      {done && !practice && <div className={snow.slam} style={{ position: 'absolute', left: 28, top: 560 }}><Board kind="plank" w={550} h={150} pad={56} font="display" tone="amber" lines={1}>{d.got >= 10 ? 'Unbelievable!' : d.got >= 6 ? 'Lovely work!' : d.got >= 3 ? 'Not bad!' : d.got ? 'It counts!' : 'Art is hard.'}</Board></div>}
    </>
  )
}

/** The points, once the list is final: the team first, then the two people without whom there is no turn, then whoever guessed the number. */
export function PointsTv({ d }: { d: AfterData }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople()
  const { phase, teams, people } = view!, team = teams[d.team]!, actor = who(d.actor), ref = who(d.ref), zero = d.got === 0, mates = people.filter(p => p.team === d.team)
  const right = (d.perfect ?? []).map(who).filter((p): p is PublicPlayer => !!p), next = d.deck && who(d.deck.actor), nextRef = d.deck && who(d.deck.ref), t = POINTS_AT
  useCues([
    [0, () => music('act')], [t + 250, () => { sound.fx('slam'); if (zero) sound.fx('aww', { at: 300 }); else { sound.fx('cheer', { at: 150 }); if (d.got >= 10) sound.fx('zaghrouta', { at: 700 }) } }],
    [t + 1300, () => sound.fx('pop', { pitch: 3 })], [t + 1600, () => sound.fx('pop', { pitch: 7 })], ...(right.length ? [[t + 2200, () => sound.fx('sparkle')] as [number, () => void]] : []), [t + 3100, () => sound.fx('whoosh', { gain: 0.6 })],
  ])
  const extra = (p: PublicPlayer | undefined, reason: string, x: number, ms: number) => p && (
    <div className={snow.pop} style={{ ...at(ms), position: 'absolute', left: x, top: 372, width: 400, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <Face p={p} size={170} teams={teams} mood="love" /><Plus n={50} reason={reason} w={250} style={{ marginTop: -22 }} />
    </div>
  )
  return (
    <>
      <Backdrop n="stage" dim={0.12} />
      <div className={css.spot} />
      {d.got >= 8 && <Confetti y={420} />}
      <Where d={d} short />
      <div className={snow.slam} style={{ ...at(t), position: 'absolute', left: 560, top: zero ? 60 : 36, width: 800, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
        {zero ? <Board kind="plank" w={800} h={230} font="display" size={150} lines={1}>Zero words</Board> : <Plus n={d.got * POINTS.word} w={620} />}
      </div>
      <div className={snow.pop} style={{ ...at(t + 450), position: 'absolute', left: 560, top: zero ? 300 : 286 }}><TeamScarf team={team} w={800} h={136} /></div>
      <Puff at={t + 250} x={960} y={290} w={620} />
      {!zero && <div className={snow.pop} style={{ ...at(t + 700), position: 'absolute', left: 620, top: 424 }}><Board kind="tag" w={680} h={104} pad={44} size={48}>{`${words(d.got)}, for each of them`}</Board></div>}
      <Troupe people={mates} x={470} y={866} w={880} max={172} still happy={!zero} />
      {!zero && extra(actor, d.kind === 3 ? 'Great guessing' : 'Great acting', 60, t + 1300)}
      {extra(ref, 'The referee', 1460, t + 1600)}
      {right.length > 0 && <div className={snow.up} style={{ ...at(t + 2200), position: 'absolute', left: 1390, top: 716, width: 510 }}>
        <Board kind="plank" w={510} h={160} size={48} lines={2} tone="amber">{`${right.slice(0, 2).map(p => p.name).join(right.length === 2 ? ' and ' : ', ')}${right.length > 2 ? ` and ${right.length - 2} more` : ''}: perfect bet, +50`}</Board>
      </div>}
      {!phase.practice && <div className={snow.up} style={{ ...at(t + 3100), position: 'absolute', left: 130, top: 896 }}>
        <Board kind="plank" w={1660} h={160} pad={80} size={60} lines={2}>{next ? `Next: ${next.name} ${d.deck!.kind === 3 ? 'guesses' : 'acts'} for ${teams[d.deck!.team]!.name}.${nextRef ? ` ${nextRef.name} is the referee.` : ''}` : 'That was the last turn!'}</Board>
      </div>}
      {phase.practice && <div className={snow.up} style={{ ...at(t + 2400), position: 'absolute', left: 260, top: 896 }}><Board kind="plank" w={1400} h={150} pad={70} size={60} lines={1}>In the real game, that is what everyone in the team gets.</Board></div>}
    </>
  )
}

/** The end: how many words each team got all together, as scarves that grow. The trophy comes on the next screen. */
export function TotalTv({ d }: { d: AfterData }) {
  const { view } = useTv()
  const at = useStart()
  const teams = view!.teams, most = Math.max(1, ...d.now), H = Math.min(200, 800 / teams.length), grow = 1200, last = useBeat(grow + 1600)
  useCues([[0, () => music('act')], [300, () => sound.fx('whoosh')], ...teams.map((_, i): [number, () => void] => [500 + i * 110, () => sound.fx('pop', { pitch: tone(i) })]), [grow + 1600 - 2200, () => sound.fx('drumroll', { gain: 0.8 })], [grow + 1600, () => { sound.fx('slam'); sound.fx('cheer', { at: 150 }) }]])
  return (
    <>
      <Backdrop n="stage" dim={0.42} />
      {last && <Confetti y={300} />}
      <div className={snow.swing} style={{ ...at(0), position: 'absolute', left: 460, top: 20 }}><Board kind="plank" w={1000} h={170} pad={70} font="display" size={110} lines={1}>Words of the night</Board></div>
      {teams.map((team, i) => {
        const n = d.now[i] ?? 0, top = n === most && n > 0, y = 215 + i * H + (800 - teams.length * H) / 2, w = 940
        return (
          <div key={i} className={snow.slideL} style={{ ...at(500 + i * 110), position: 'absolute', left: 60, top: y, width: 1800, height: H, display: 'flex', alignItems: 'center', gap: 30 }}>
            <TeamScarf team={team} w={Math.min(620, H * 4.6)} h={Math.round(Math.min(108, H * 0.8))} />
            <div style={{ position: 'relative', width: w, height: 90, overflow: 'hidden' }}><div className={css.grow} style={{ ...at(grow), width: Math.max(60, Math.round((n / most) * w)) }}><Bar color={team.color} w={Math.max(60, Math.round((n / most) * w))} h={84} /></div></div>
            {last && <div className={`${snow.cut} ${snow.num} ${snow.pop}`} style={{ fontSize: Math.min(110, H * 0.72), color: top ? 'var(--amber)' : undefined, width: 190, textAlign: 'center' }}><div className={top ? snow.bob : undefined}>{n}</div></div>}
          </div>
        )
      })}
    </>
  )
}

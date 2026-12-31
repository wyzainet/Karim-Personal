'use client'
import { BEATS } from '@/engine/games/clash/beats'
import { useBeat, useTv } from '../../live/useShow'
import { sound } from '../../sound'
import { Backdrop, Board, Knit, Puff, Sprite } from '../../snow'
import snow from '../../snow/snow.module.css'
import { Confetti, music, useCues, useStart } from '../../tv/parts'
import { TeamSled } from './Art'
import { Star } from './Star'
import css from './clash.module.css'

export interface CupRow { team: number; stars: number; pct: number; won: boolean }

const STEP = 130
/** After the last race: every team's stars are counted out side by side, and the row that goes on longest takes the Trivia Cup. */
export function Cup({ rows, text }: { rows: CupRow[]; text: string }) {
  const at = useStart()
  const { teams } = useTv().view!
  const done = useBeat(BEATS.winner)
  const T = BEATS.cup, count = T + 950, most = Math.max(...rows.map(r => r.stars)), winners = rows.filter(r => r.won)
  // equal stars are settled by the better percentage, and the family wants to see that
  const close = winners.length === 1 && rows.filter(r => r.stars === most).length > 1
  const n = rows.length, h = n > 5 ? 118 : n > 4 ? 142 : n > 3 ? 176 : n > 2 ? 218 : 270, y0 = 200 + (n < 3 ? 40 : 0), k = h / 218
  const x0 = 60 + 226 * k + 460, size = Math.min(h * 0.62, (1600 - x0) / Math.max(1, most)), mug = 226 * Math.min(1, k + 0.1), mugX = (r: CupRow) => Math.min(1650, x0 + r.stars * size + 50)
  useCues([
    [T, () => { music('suspense'); sound.fx('whoosh') }],
    ...Array.from({ length: most }, (_, i) => [count + i * STEP, () => sound.fx('pop', { pitch: i })] as [number, () => void]),
    [BEATS.winner - 2200, () => sound.fx('drumroll', { gain: 0.7 })], [BEATS.winner, () => { sound.fx('tada'); sound.fx('slam', { at: 260 }); sound.fx('cheer', { at: 350 }); sound.fx('applause', { at: 1500 }) }], [BEATS.winner + 1800, () => music('clash')],
  ])
  return (
    <>
      <Backdrop n="slope" dim={0.5} />
      {done && <Confetti rain n={130} />}
      <div className={snow.swing} style={{ ...at(T + 50), position: 'absolute', left: 560, top: 24 }}><Knit text="Trivia Cup" w={800} fringe={34} trim="#ffc24d" bg="#23573f" /></div>
      {rows.map((r, i) => {
        const y = y0 + i * h
        return (
          <div key={r.team} className={css.row} data-dim={(done && !r.won) || undefined} style={{ top: y, height: h }}>
            <div className={snow.slideL} style={{ ...at(T + 250 + i * 90), position: 'absolute', left: 40, top: 0, display: 'flex', alignItems: 'center' }}>
              <div className={css.goat} data-happy={(done && r.won) || undefined}><div style={{ marginTop: -26 * k }}><TeamSled team={teams[r.team]!} w={226 * k} /></div></div>
              <Board kind="tag" w={440} h={Math.min(126, h - 12)} size={62} tone={done && r.won ? 'amber' : 'cream'}>{teams[r.team]!.name}</Board>
            </div>
            <div style={{ position: 'absolute', left: x0, top: (h - size) / 2 - 4, display: 'flex' }}>
              {Array.from({ length: r.stars }, (_, n) => <div key={n} className={snow.pop} style={at(count + n * STEP)}><Star size={size} /></div>)}
            </div>
            {r.won && done && <div className={snow.drop} style={{ ...at(BEATS.winner), ['--h' as string]: '1100px', position: 'absolute', left: mugX(r), top: h / 2 - mug * 0.52 }}><Sprite n="mug_gold" w={mug} /></div>}
          </div>
        )
      })}
      {rows.map((r, i) => r.won && <Puff key={r.team} at={BEATS.winner + 440} x={mugX(r) + mug / 2} y={y0 + i * h + h - 6} w={240} power={0.8} />)}
      <div className={snow.up} style={{ ...at(BEATS.winner + 700), position: 'absolute', left: 260, top: 916 }}>
        <Board kind="plank" w={1400} h={148} size={66} pad={64} font="display" tone="amber">{close ? `Equal stars! ${text} win with ${winners[0]!.pct}% right answers.` : winners.length > 1 ? `${text} share the cup!` : `${text} win the cup!`}</Board>
      </div>
    </>
  )
}

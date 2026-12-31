'use client'
import { GAME_INFO } from '@/engine/info'
import type { Trophy } from '@/engine/finale'
import type { PublicPlayer } from '@/engine/types'
import { Face } from '../../kit/Face'
import { useBeats, usePeople, useTv } from '../../live/useShow'
import { Backdrop, Board, Fire, Knit, Mug, Patch, Puff, Rope, Sprite, TeamScarf } from '../../snow'
import snow from '../../snow/snow.module.css'
import { sound, tone } from '../../sound'
import { Confetti, music, useCues, useStart } from '../parts'
import { Leave } from './Leave'
import s from './finale.module.css'

const names = (l: PublicPlayer[], k: number) => { const n = l.slice(0, l.length > k ? k - 1 : k).map(p => p.name.replaceAll(' ', '\u00a0')), more = l.length - n.length; return more ? `${n.join(', ')} and ${more} more` : n.length > 1 ? `${n.slice(0, -1).join(', ')} and ${n.at(-1)}` : n[0] ?? 'Nobody' }

/** Seven games, seven trophies, one shelf after the other. With more than six they stand a little closer. */
export function Cabinet() {
  const { view } = useTv(), at = useStart(), who = usePeople()
  const games = (view!.data as unknown as { games: Trophy[] }).games, n = games.length
  const cols = n <= 3 ? n : n === 4 ? 2 : n > 6 ? 4 : 3, rows = Math.ceil(n / cols), W = 600, H = 428, small = n > 6 ? 0.75 : 1, x0 = 960 - (cols * W + (cols - 1) * 26) / 2, y0 = rows === 1 ? 400 : 204
  const cup = games.find(g => g.extra)
  const beat = (i: number) => 1300 + i * 2050
  useCues([[0, () => { music('awards'); sound.fx('whoosh') }], [420, () => sound.fx('slam', { gain: 0.6 })], ...games.flatMap((_, i): [number, () => void][] => [[beat(i) + 440, () => sound.fx('slam', { gain: 0.7 })], [beat(i) + 800, () => sound.fx('ding', { pitch: tone(i) })]]), [beat(n) + 200, () => sound.fx('cheer')]])
  return (
    <>
      <Backdrop n="barn" />
      <Leave>
      <Knit text="The Trophy Cabinet" w={1180} h={164} fringe={40} trim="#ffc24d" x={cup ? 90 : 370} y={16} className={snow.slam} style={at(200)} />
      <div style={small < 1 ? { position: 'absolute', inset: 0, transformOrigin: '960px 204px', transform: `translateY(56px) scale(${small})` } : undefined}>
      {games.map((g, i) => {
        const x = x0 + (i % cols) * (W + 26), y = y0 + Math.floor(i / cols) * H, won = g.players.map(who).filter((p): p is PublicPlayer => !!p), teams = g.teams.map(t => view!.teams[t]).filter(t => !!t)
        const f = won.length === 1 ? 156 : won.length === 2 ? 138 : 104
        return (
          <div key={g.game}>
            <div className={snow.up} style={{ ...at(700 + i * 90), position: 'absolute', left: x, top: y + 226 }}><Board kind="plank" w={W} h={112} font="display" size={56} lines={1} pad={82} style={{ paddingLeft: 124, paddingRight: 40 }}>{GAME_INFO[g.game].title}</Board></div>
            <div className={snow.drop} style={{ ...at(beat(i)), position: 'absolute', left: x + 14, top: y + 30, ['--h' as string]: '1400px' }}><Sprite n="mug_gold" w={200} /><Patch game={g.game} size={110} x={-14} y={196} /></div>
            <Puff at={beat(i) + 440} x={x + 115} y={y + 240} w={200} power={0.5} n={26} />
            <div className={`${snow.pop} ${s.shelf}`} style={{ ...at(beat(i) + 650), left: x + 214, top: y + 20, width: W - 220, height: 216 }}>
              {teams.length ? teams.map(t => <TeamScarf key={t!.name} team={t!} w={teams.length > 3 ? 182 : 360} h={[96, 78, 62][teams.length - 1] ?? 60} />) : won.slice(0, 3).map(p => <Face key={p.id} p={p} size={f} teams={view!.teams} crowned mood="love" big />)}
            </div>
            <div className={snow.up} style={{ ...at(beat(i) + 900), position: 'absolute', left: x + 40, top: y + 316 }}><Board kind="plank" w={W - 60} h={126} size={46} lines={2} pad={16}>{teams.length ? `Team ${teams.map(t => t!.colorName).join(', ').replace(/, ([^,]+)$/, ' and $1')}` : names(won, 3)}</Board></div>
          </div>
        )
      })}
      </div>
      {cup && <Board kind="plank" className={snow.slideR} style={at(beat(n) + 700)} x={1350} y={16} w={520} h={164} size={50} lines={2}>{cup.extra!.title}: {cup.extra!.text}</Board>}
      </Leave>
    </>
  )
}

/** The marshmallows pile up on every mug at the same speed. The tower that is still growing when the others have stopped has won. */
export function TeamNight() {
  const { view } = useTv(), at = useStart()
  const d = view!.data as unknown as { mugs: { team: number; n: number }[]; top: number[] }, T = d.mugs.length, most = Math.max(1, ...d.mugs.map(m => m.n))
  const step = Math.min(420, 3900 / most), from = 1500, end = Math.round(from + most * step), drops = Array.from({ length: most }, (_, i) => Math.round(from + (i + 1) * step))
  const n = useBeats(drops), won = useBeats([end + 700]) > 0
  useCues([[0, () => { music('awards'); sound.fx('whoosh') }], ...drops.map((ms, i): [number, () => void] => [ms, () => sound.fx('pop', { pitch: Math.min(24, i) })]), [end - 1500, () => sound.fx('drumroll', { gain: 0.5 })], [end + 700, () => { sound.fx('tada'); sound.fx('slam') }], [end + 1100, () => sound.fx('cheer')], [end + 2200, () => sound.fx('zaghrouta')]], String(most))
  const gap = Math.min(300, 1780 / T), size = Math.min(262, gap - 18), x0 = 960 - (gap * T) / 2, tops = d.top.map(i => ({ i, t: view!.teams[i]! })).filter(x => x.t), mates = view!.people.filter(p => p.team !== null && d.top.includes(p.team)), k = mates.length
  // the winning mug walks to the left, and its team appears next to it
  const room = 1920 - (90 + tops.length * 330) - 70, many = tops.length > 3, per = Math.ceil(k / (k > 10 ? 3 : k > 4 ? 2 : 1)), f = Math.min(k > 4 ? 200 : 240, room / Math.max(1, per) - 14), wide = tops.length > 1 ? 900 : 1500
  return (
    <>
      <Backdrop n="chalet" dim={0.3} />
      <Fire />
      <Leave>
      {won && <Confetti y={420} />}
      <div className={snow.swing} style={{ ...at(200), position: 'absolute', left: 410, top: 0, width: 1100, height: 190, transformOrigin: '50% -160px' }}><Rope x={140} y2={50} /><Rope x={960} y2={50} /><Board kind="plank" x={0} y={14} w={1100} h={142} font="display" size={92} lines={1}>Team of the Night</Board></div>
      <Board kind="plank" x={-60} y={946} w={2040} h={170} />
      {d.mugs.map((m, i) => {
        const x = x0 + i * gap + (gap - size) / 2, j = tops.findIndex(t => t.i === m.team), best = j >= 0, pile = size * 0.152
        return (
          <div key={m.team} className={s.mug} data-out={(won && !best) || undefined} data-up={(won && best) || undefined} style={{ left: x, top: 968 - size, ['--to' as string]: `${many ? 0 : 110 + j * 330 - x}px` }}>
            <div className={snow.drop} style={at(350 + i * 90)}><Mug team={view!.teams[m.team]!} n={Math.min(n, m.n)} size={size} /></div>
            {drops.slice(0, m.n).map((ms, q) => <i key={q} className={s.mallow} style={{ ...at(ms - 400), width: pile, height: pile * 0.86, left: size * 0.115 + (q % 4) * pile * 0.93 + (Math.floor(q / 4) % 2) * pile * 0.2, top: size * 0.05 - Math.floor(q / 4) * pile * 0.72, ['--turn' as string]: `${((q * 37) % 17) - 8}deg` }} />)}
          </div>
        )
      })}
      {won && tops.map(({ i, t }, j) => <TeamScarf key={i} team={t} w={wide} h={tops.length > 1 ? 130 : 200} x={tops.length > 1 ? 50 + (j % 2) * 920 : 210} y={186 + Math.floor(j / 2) * 140} className={snow.slam} style={at(end + 700 + j * 150)} />)}
      {won && <Puff at={end + 950} x={960} y={400} w={1100} n={70} power={1.2} />}
      {won && !many && <div className={s.crowd} style={{ right: 70, top: tops.length > 2 ? 520 : 450, width: room, height: 480 }}>{mates.slice(0, 30).map((p, i) => <span key={p.id} className={snow.pop} style={at(end + 1400 + i * 90)}><Face p={p} size={f} teams={view!.teams} mood="love" big={f > 130} /></span>)}</div>}
      </Leave>
    </>
  )
}

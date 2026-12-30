import type { PublicPlayer } from '@/engine/types'
import { Face } from '../../kit/Face'
import { useBeat, usePeople, useTv } from '../../live/useShow'
import { Board, Fit, Sprite, TeamScarf } from '../../snow'
import snow from '../../snow/snow.module.css'
import { useStart } from '../../tv/parts'
import type { Cell } from './ice'
import type { TvOption } from './Tv'
import s from './bluff.module.css'

export const and = (l: string[]) => (l.length < 2 ? l[0] ?? '' : l.length > 3 ? `${l.slice(0, 2).join(', ')} and ${l.length - 2} more` : `${l.slice(0, -1).join(', ')} and ${l.at(-1)}`)

/** What is left of a lie: the words with a line through them, who wrote them, and how many fell for it. */
export function Culprit({ o, cell, at0, best }: { o: TvOption; cell: Cell; at0: number; /** when we hear that this was the best lie */ best?: number }) {
  const { view } = useTv()
  const at = useStart(), who = usePeople()
  const proud = useBeat(best ?? 1e9)
  const writers = o.by.map(who).filter((p): p is PublicPlayer => !!p), n = o.picked.length, teams = view!.teams
  const small = cell.h < 200, sign = small ? 74 : cell.h < 300 ? 116 : 138, face = sign - 14
  const victim = n === 1 ? who(o.picked[0])?.name : undefined, fooled = `fooled ${small ? n : victim ?? `${n} people`}`
  const names = writers.map(p => p.name), all = names.length ? and(names) : 'The game', letters = (w: number) => (w - face - 46) / 19
  // the board grows for long names when only a few people are in the water next to it
  const room = cell.w - 100 - Math.min(396, n * cell.face * 0.9), W = small ? 500 : Math.round(Math.max(436, Math.min(room, Math.max(all.length, fooled.length) * 19 + face + 46)))
  const x = cell.w - W - 26, name = names.length > 1 && all.length > (small ? 12 : letters(W)) ? `${names[0]} +${names.length - 1}` : all
  return (
    <>
      <div className={snow.fade} style={{ ...at(at0 - 350), position: 'absolute', left: 82, top: small ? 21 : cell.h < 300 ? 26 : 46 }}><Fit className={s.lie} max={small ? 36 : 46} min={30} w={cell.w - 150} h={small ? 38 : 50} lines={1}>{o.text}</Fit></div>
      {!n && <div className={snow.fade} style={{ ...at(at0 - 100), position: 'absolute', left: 82, top: small ? 72 : cell.h < 300 ? 96 : 136, color: '#8fb4e6' }}><Fit max={46} w={cell.w - 150} h={56} lines={1}>Nobody fell for it</Fit></div>}
      {n > 0 && (
        <div className={snow.pop} style={{ ...at(at0), position: 'absolute', left: x, top: small ? 60 : cell.h < 300 ? 74 : 112, width: W }}>
          <Board kind="plank" w={W} h={sign} fit={false} pad={12}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%' }}>
              <span style={{ flex: 'none', width: face, height: face, marginTop: -10, lineHeight: 0 }}>{writers[0] ? <Face p={writers[0]} size={face} teams={teams} mood="smug" /> : <Sprite n="goat" w={face} />}</span>
              {small ? <Fit max={42} min={30} w={W - face - 42} h={50} lines={1}>{`${name} ${fooled}`}</Fit>
                : <span><Fit max={54} w={W - face - 46} h={sign * 0.42} lines={1} style={{ fontFamily: 'var(--display)', fontWeight: 400 }}>{name}</Fit><Fit max={42} w={W - face - 46} h={sign * 0.38} lines={1}>{fooled}</Fit></span>}
            </div>
          </Board>
          {o.teams.length > 0 && <div style={{ display: 'flex', gap: 8, marginTop: -4, justifyContent: 'center' }}>{o.teams.slice(0, 3).map(t => <TeamScarf key={t} team={teams[t]!} w={o.teams.length > 1 ? Math.floor(428 / Math.min(3, o.teams.length)) : small ? 330 : 436} h={o.teams.length > 1 ? 44 : small ? 44 : 56} />)}</div>}
        </div>
      )}
      {proud && n > 0 && <Board kind="tag" tone="amber" className={snow.slam} x={x - 150} y={cell.h - (small ? 78 : 100)} w={220} h={small ? 78 : 92} size={50} style={{ ...at(best!), zIndex: 3 }}>Best lie!</Board>}
    </>
  )
}

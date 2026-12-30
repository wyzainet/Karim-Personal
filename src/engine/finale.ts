import type { GameCtx, GameId, GameModule, RoomState, Sum } from './types'
import { standings, teamStandings } from './score'

/** Extra facts the finale gets: the whole score book and the night so far. */
export type FinaleCtx = GameCtx & { sums: Sum[]; state: RoomState }

interface FinaleS { step: number; rows: { id: string; total: number; place: number }[]; teams: { team: number; total: number; place: number }[] }
const STEPS = ['team', 'third', 'second', 'first'] as const

export const finale: GameModule<FinaleS> = {
  id: 'finale' as GameId,
  start(c) {
    const { state, sums } = c as FinaleCtx
    return { s: { step: 0, rows: standings(c.players, state.results, sums), teams: teamStandings(state.results, state.teams.length) }, phase: { kind: 'finale.team', secs: 10 } }
  },
  next(_c, s) {
    const step = s.step + 1
    if (step >= STEPS.length) return { over: true, s }
    return { s: { ...s, step }, phase: { kind: `finale.${STEPS[step]}`, secs: 12 } }
  },
  skip(c, s) { return this.next(c, s) },
  waitFor: () => [],
  submit: () => ({ error: 'closed' }),
  tv: (_c, s) => ({ ...s }),
  phone: (_c, s, me) => ({ lookUp: true, place: s.rows.find(r => r.id === me.id)?.place }),
  bot: () => [],
  estimate: () => 60,
}

import type { GameId, GameResult, Player, PlayerId, RoomState, Sum } from './types'

/** Up to 50 extra, falling steadily to 0 as the timer runs out. */
export const speedBonus = (at: number, opensAt: number, endsAt: number) =>
  Math.round(50 * Math.min(1, Math.max(0, (endsAt - at) / Math.max(1, endsAt - opensAt))))

/** Best score in the game becomes 1,000 night points and everyone else is scaled to match. */
export function gameResult(game: GameId, sums: Sum[], players: Player[], teams: number, extra?: GameResult['extra']): GameResult {
  const raw: Record<PlayerId, number> = {}
  for (const p of players) if (!p.removed) raw[p.id] = 0
  for (const s of sums) if (s.game === game && s.player in raw) raw[s.player]! += s.points
  const max = Math.max(0, ...Object.values(raw))
  const night: Record<PlayerId, number> = {}
  for (const id in raw) night[id] = max > 0 ? Math.round((1000 * raw[id]!) / max) : 0
  const topPlayers = max > 0 ? Object.keys(raw).filter(id => raw[id] === max) : []
  const teamAvg = Array.from({ length: teams }, (_, t) => {
    const m = players.filter(p => !p.removed && p.team === t)
    return m.length ? Math.round(m.reduce((a, p) => a + (night[p.id] ?? 0), 0) / m.length) : 0
  })
  const best = Math.max(0, ...teamAvg)
  return { game, raw, night, topPlayers, teamAvg, topTeams: best > 0 ? teamAvg.flatMap((v, i) => (v === best ? [i] : [])) : [], extra }
}

export interface Standing { id: PlayerId; total: number; trophies: number; place: number }

/** Overall ties go to whoever has more game trophies; if still level they share the place. */
export function standings(players: Player[], results: GameResult[], sums: Sum[]): Standing[] {
  const rows = players.filter(p => !p.removed).map(p => ({
    id: p.id,
    total: results.reduce((a, r) => a + (r.night[p.id] ?? 0), 0) + sums.filter(s => s.game === 'fix' && s.player === p.id).reduce((a, s) => a + s.points, 0),
    trophies: results.filter(r => r.topPlayers.includes(p.id)).length,
    place: 0,
  }))
  rows.sort((a, b) => b.total - a.total || b.trophies - a.trophies)
  rows.forEach((r, i) => {
    const q = rows[i - 1]
    r.place = q && q.total === r.total && q.trophies === r.trophies ? q.place : i + 1
  })
  return rows
}

export function teamStandings(results: GameResult[], teams: number) {
  const rows = Array.from({ length: teams }, (_, t) => ({
    team: t,
    total: results.reduce((a, r) => a + (r.teamAvg[t] ?? 0), 0),
    trophies: results.filter(r => r.topTeams.includes(t)).length,
    place: 0,
  }))
  rows.sort((a, b) => b.total - a.total || b.trophies - a.trophies)
  rows.forEach((r, i) => { const q = rows[i - 1]; r.place = q && q.total === r.total && q.trophies === r.trophies ? q.place : i + 1 })
  return rows
}

/** Everything is recomputed from the score book, so a correction or a removed player is right everywhere at once. */
export const recompute = (s: RoomState, sums: Sum[], players: Player[]): GameResult[] =>
  s.results.map(r => gameResult(r.game, sums, players, s.teams.length, r.extra))

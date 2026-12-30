import { RIGHT } from './points'
import type { GameId, GameResult, Player, PlayerId, RoomState, Sum } from './types'

/** How many questions a game had, and how many of them each person was here for. */
export interface Attend { n: number; by: Record<PlayerId, number> }

/**
 * Points are never scaled: a game's score is what each person earned in it, added up.
 * Same points: more right answers wins. Still the same: they share it.
 * Teams are ranked by the average of their people, each counted only for the questions they were here for, so latecomers never pull a team down.
 * Act It Out is ranked by words instead (`teamScore`), and there the whole winning team takes the trophy.
 * The best of T teams earns T marshmallows, the next T-1, and so on; a tie earns the higher number.
 */
export function gameResult(game: GameId, sums: Sum[], players: Player[], teams: number, attend?: Attend, o: Pick<GameResult, 'extra' | 'teamScore'> = {}): GameResult {
  const points: Record<PlayerId, number> = {}, right: Record<PlayerId, number> = {}
  for (const p of players) if (!p.removed) { points[p.id] = 0; right[p.id] = 0 }
  for (const s of sums) if (s.game === game && s.player in points) { points[s.player]! += s.points; if (RIGHT.includes(s.reason)) right[s.player]! += s.n }
  const teamAvg = Array.from({ length: teams }, (_, t) => {
    if (o.teamScore) return o.teamScore[t] ?? 0
    const m = players.filter(p => !p.removed && p.team === t)
    const share = attend?.n ? m.reduce((a, p) => a + (attend.by[p.id] ?? 0) / attend.n, 0) : m.length
    return share > 0 ? Math.round((10 * m.reduce((a, p) => a + (points[p.id] ?? 0), 0)) / share) / 10 : 0
  })
  const best = Math.max(0, ...teamAvg)
  const topTeams = best > 0 ? teamAvg.flatMap((v, i) => (v === best ? [i] : [])) : []
  const max = Math.max(0, ...Object.values(points)), most = Math.max(0, ...Object.keys(points).filter(id => points[id] === max).map(id => right[id]!))
  const topPlayers = o.teamScore ? players.filter(p => !p.removed && p.team !== null && topTeams.includes(p.team)).map(p => p.id)
    : max > 0 ? Object.keys(points).filter(id => points[id] === max && right[id] === most) : []
  return { game, points, right, topPlayers, teamAvg, teamPts: teamAvg.map(v => (best > 0 ? teams - teamAvg.filter(o => o > v).length : 0)), topTeams, ...o }
}

export interface Standing { id: PlayerId; total: number; right: number; trophies: number; place: number }

/** Most points first. Same points: more right answers first. Still the same: they share the place. */
export function standings(players: Player[], results: GameResult[], fix: Record<PlayerId, number> = {}): Standing[] {
  const rows = players.filter(p => !p.removed).map(p => ({
    id: p.id,
    total: results.reduce((a, r) => a + (r.points[p.id] ?? 0), 0) + (fix[p.id] ?? 0),
    right: results.reduce((a, r) => a + (r.right[p.id] ?? 0), 0),
    trophies: results.filter(r => r.topPlayers.includes(p.id)).length,
    place: 0,
  }))
  rows.sort((a, b) => b.total - a.total || b.right - a.right)
  rows.forEach((r, i) => {
    const q = rows[i - 1]
    r.place = q && q.total === r.total && q.right === r.right ? q.place : i + 1
  })
  return rows
}

export interface TeamStanding { team: number; total: number; trophies: number; place: number; gain: number }
/** Marshmallows. A tie goes to the team that won more games, then it is shared. */
export function teamStandings(results: GameResult[], teams: number): TeamStanding[] {
  const rows = Array.from({ length: teams }, (_, t) => ({
    team: t,
    total: results.reduce((a, r) => a + (r.teamPts[t] ?? 0), 0),
    trophies: results.filter(r => r.topTeams.includes(t)).length,
    gain: results.at(-1)?.teamPts[t] ?? 0,
    place: 0,
  }))
  rows.sort((a, b) => b.total - a.total || b.trophies - a.trophies)
  rows.forEach((r, i) => { const q = rows[i - 1]; r.place = q && q.total === r.total && q.trophies === r.trophies ? q.place : i + 1 })
  return rows
}

/** Everything is recomputed from the score book, so a correction or a removed player is right everywhere at once. */
export const recompute = (s: RoomState, sums: Sum[], players: Player[]): GameResult[] =>
  s.results.map(r => gameResult(r.game, sums, players, s.teams.length, s.attend[r.game], { extra: r.extra, teamScore: r.teamScore }))

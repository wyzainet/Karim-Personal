import { makeRng } from '../../rng'
import type { GameCtx, Player, PlayerId } from '../../types'
import type { ActState, Cast, Round } from './state'

/** A team needs somebody to act and somebody to guess. */
const SMALL = 3
const teamOf = (ps: Player[], t: number) => ps.filter(p => p.team === t)
/** The same shuffle for a whole game, so practice and the real game can pick from opposite ends of it. */
const mixed = (c: GameCtx, ps: Player[]) => makeRng('act', c.players.map(p => p.id).sort().join()).shuffle([...ps].sort((a, b) => (a.id < b.id ? -1 : 1)))

/**
 * The order of the teams in round r: every team once. The first place moves on by one each round.
 * Teams with hardly anyone here go last, so people have time to come back.
 */
export function orderFor(c: GameCtx, r: number, before?: number[]): number[] {
  const all = c.teams.map((_, t) => t).filter(t => teamOf(c.players, t).length)
  const base = makeRng('order', c.players[0]?.id ?? '').shuffle(all)
  const big = base.filter(t => teamOf(c.present, t).length >= SMALL), few = base.filter(t => !big.includes(t))
  const turned = big.length >= SMALL ? big.map((_, i) => big[(i + r) % big.length]!) : big
  const out = [...turned, ...few]
  // nobody plays twice in a row
  if (before && out.length > 1 && out[0] === before.at(-1)) [out[0], out[1]] = [out[1]!, out[0]!]
  return out
}

type Jobs = Pick<ActState, 'acted' | 'reffed'>
/** Awake phones first, then anyone who is still here, then anyone at all. */
const tiers = (c: GameCtx, ok: (p: Player) => boolean): Player[] => [c.here, c.present, c.players].map(ps => ps.filter(ok)).find(ps => ps.length) ?? []

export function pickActor(c: GameCtx, jobs: Jobs, team: number, busy: PlayerId[], not: PlayerId[] = []): PlayerId | null {
  // phones sleep in pockets during this game and the TV calls the name, so an awake phone only decides between equals
  const mine = (p: Player) => p.team === team && !not.includes(p.id), around = c.family.filter(mine), pool = around.length ? around : c.players.filter(mine)
  const awake = (p: Player) => Number(!c.here.some(q => q.id === p.id))
  const order = mixed(c, pool)
  if (c.practice) order.reverse()
  const n = (p: Player) => jobs.acted[p.id] ?? 0
  return order.sort((a, b) => n(a) - n(b) || Number(busy.includes(a.id)) - Number(busy.includes(b.id)) || awake(a) - awake(b) || (c.spot[a.id] ?? 0) - (c.spot[b.id] ?? 0))[0]?.id ?? null
}

/** Always from another team, taking turns. A referee has to read fast, so children only if nobody else is there. */
export function pickReferee(c: GameCtx, jobs: Jobs, team: number, busy: PlayerId[], not: PlayerId[] = []): PlayerId | null {
  const other = (p: Player) => p.team !== team && !not.includes(p.id)
  const pool = tiers(c, p => other(p) && p.gen !== 'kids'), order = mixed(c, pool.length ? pool : tiers(c, other))
  const n = (p: Player) => jobs.reffed[p.id] ?? 0
  const byTeam = (p: Player) => c.players.reduce((a, q) => (q.team === p.team ? a + n(q) : a), 0)
  return order.sort((a, b) => Number(busy.includes(a.id)) - Number(busy.includes(b.id)) || n(a) - n(b) || byTeam(a) - byTeam(b) || (c.spot[a.id] ?? 0) - (c.spot[b.id] ?? 0))[0]?.id ?? null
}

/** Who acts and who referees in turn k of round r. `now`: the people of the turn that is still being played. */
export function castFor(c: GameCtx, jobs: Jobs, at: { r: number; k: number; n: number; kind: Round; team: number }, now?: Cast): Cast {
  const count = now ? { acted: { ...jobs.acted, [now.actor]: (jobs.acted[now.actor] ?? 0) + 1 }, reffed: { ...jobs.reffed, ...(now.ref ? { [now.ref]: (jobs.reffed[now.ref] ?? 0) + 1 } : {}) } } : jobs
  const busy = now ? [now.actor, ...(now.ref ? [now.ref] : [])] : []
  const actor = pickActor(c, count, at.team, busy)!
  return { ...at, actor, ref: pickReferee(c, count, at.team, busy, [actor]), alone: teamOf(c.players, at.team).length < 2 }
}

import type { GameCtx, Player, PlayerId } from './types'
import type { Rng } from './rng'

/** Fair choice of people: least often in this job, then least often in the spotlight, then chance. */
export function fairOrder(people: Player[], job: Record<PlayerId, number>, spot: Record<PlayerId, number>, rng: Rng): Player[] {
  return rng.shuffle(people).sort((a, b) => (job[a.id] ?? 0) - (job[b.id] ?? 0) || (spot[a.id] ?? 0) - (spot[b.id] ?? 0))
}

/**
 * Three wrong names that keep people guessing: same generation first, then same team, and the last one is anybody.
 * Without that last one, the only grandparent in a line-up would always be the answer.
 */
export function decoys(target: Player, pool: Player[], rng: Rng, n = 3): Player[] {
  const rest = rng.shuffle(pool.filter(p => p.id !== target.id))
  const rank = (p: Player) => (p.gen === target.gen ? 0 : p.team === target.team ? 1 : 2)
  const alike = [...rest].sort((a, b) => rank(a) - rank(b)).slice(0, n - 1)
  return [...alike, ...rest.filter(p => !alike.includes(p)).slice(0, n - alike.length)]
}

/**
 * Deal n items nobody has seen tonight. Lists are written with the strongest items first, so real shows favour the top.
 * Rehearsals deal from the last third, so the host can practise without spoiling the night.
 */
export function deal<T extends { id: string }>(c: Pick<GameCtx, 'used' | 'rng' | 'rehearsal'>, kind: string, items: readonly T[], n: number, ok: (t: T) => boolean = () => true): T[] {
  const cut = Math.floor(items.length * 0.67)
  const mine = c.rehearsal ? items.slice(cut) : items.slice(0, cut)
  const used = c.used(kind)
  const free = mine.filter(i => !used.has(i.id) && ok(i))
  const first = c.rng.shuffle(free.slice(0, Math.max(n, Math.ceil(free.length * 0.7))))
  if (first.length >= n) return first.slice(0, n)
  const more = [...free, ...items].filter((t, i, a) => a.findIndex(u => u.id === t.id) === i && !first.includes(t) && !used.has(t.id) && ok(t))
  return [...first, ...more, ...items.filter(t => used.has(t.id) && ok(t))].slice(0, n)
}

export const words = (t: string) => t.trim().split(/\s+/).length

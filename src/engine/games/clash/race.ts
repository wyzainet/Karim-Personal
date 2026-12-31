import type { Topic } from '@/content/types'
import type { PlayerId } from '../../types'

/** How one team did on one question: right answers, out of the people who were here. */
export interface Run { right: number; of: number }

export const TOPIC: Record<Topic, string> = { animals: 'Animals', food: 'Food', world: 'Around the World', screen: 'Movies & Music', science: 'Science & Space', things: 'Everyday Things' }
const and = (names: string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

export const pct = (r: Run) => (r.of ? Math.round((100 * r.right) / r.of) : 0)
const ratio = (r: Run) => (r.of ? r.right / r.of : -1)

/** Which teams have the best percentage. Nobody, if there is no race or nobody knew it. */
export function best(runs: Run[]): number[] {
  const top = Math.max(-1, ...runs.map(ratio))
  return runs.length > 1 && top > 0 ? runs.flatMap((r, i) => (ratio(r) === top ? [i] : [])) : []
}

/** Trivia Cup: most stars, then the best percentage over the whole game, then they share it. */
export function cupWinners(stars: number[], sums: Run[]): number[] {
  const most = Math.max(0, ...stars)
  if (stars.length < 2 || most === 0) return []
  const at = stars.flatMap((n, i) => (n === most ? [i] : [])), top = Math.max(...at.map(i => ratio(sums[i]!)))
  return at.filter(i => ratio(sums[i]!) === top)
}
export const cupText = (teams: string[], winners: number[]) => and(winners.map(i => teams[i]!))

/** One line after the race about how the question went. */
export function remark(o: { i: number; teams: string[]; best: number[]; knew: PlayerId[]; here: number; nameOf: (id: PlayerId) => string; answers: number }): string {
  const { teams, knew, here } = o
  const say = (...lines: string[]) => lines[o.i % lines.length]!
  if (!o.answers) return 'No answers this time.'
  if (!knew.length) return say('Nobody knew that one.', 'That one beat everybody.', 'A hard one. No stars this time.')
  if (knew.length === 1 && here >= 5) return `Only ${o.nameOf(knew[0]!)} knew it. Well done!`
  if (knew.length >= here && here >= 3) return say('Everybody knew it!', 'All correct. Well done!', 'Too easy for this family.')
  if (teams.length < 2 || !o.best.length) return knew.length * 2 > here ? say('Most of you knew it.', 'Well played.') : say('Only a few of you knew it.', 'That was a tricky one.')
  if (o.best.length === teams.length) return 'A tie! One star for every team.'
  if (o.best.length > 1) return `${o.best.length} teams tie. One star each.`
  const win = teams[o.best[0]!]!
  return say(`${win} win the star.`, `The star goes to ${win}.`, `${win} were the best on this one.`)
}

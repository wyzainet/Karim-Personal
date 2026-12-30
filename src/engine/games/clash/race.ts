import type { Generation } from '@/content/types'
import type { GameCtx, PlayerId } from '../../types'

/** One sledge in the race: a generation, or two small ones together. */
export interface Group { name: string; gens: Generation[]; sled: 0 | 1 | 2 | 3 }
/** How one sledge did on one question: right answers, out of the people who were here. */
export interface Run { right: number; of: number }

export const WORLD: Record<Generation, string> = { kids: 'Kids', twenties: 'Teens & Twenties', grownups: 'Grown-ups', legends: 'Legends' }
const SMALL = 3
const and = (names: string[]) => (names.length < 2 ? names[0] ?? '' : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/** Decided once, when the game starts. A group under three people shares a sledge with its neighbours; an empty one simply isn't there. */
export function makeGroups(c: Pick<GameCtx, 'players'>): Group[] {
  const size = (g: Generation) => c.players.filter(p => p.gen === g).length
  const side = (a: Generation, b: Generation, both: Group, sleds: [0 | 1 | 2 | 3, 0 | 1 | 2 | 3]): Group[] => {
    if (size(a) && size(b) && Math.min(size(a), size(b)) < SMALL) return [both]
    // the empty one rides along, in case a latecomer turns up
    const alone = (g: Generation, other: Generation, sled: 0 | 1 | 2 | 3): Group => ({ name: WORLD[g], gens: size(other) ? [g] : [g, other], sled })
    return [...(size(a) ? [alone(a, b, sleds[0])] : []), ...(size(b) ? [alone(b, a, sleds[1])] : [])]
  }
  return [
    ...side('kids', 'twenties', { name: 'Young Ones', gens: ['kids', 'twenties'], sled: 0 }, [0, 1]),
    ...side('grownups', 'legends', { name: 'Wise Ones', gens: ['grownups', 'legends'], sled: 3 }, [2, 3]),
  ]
}

export const pct = (r: Run) => (r.of ? Math.round((100 * r.right) / r.of) : 0)
const ratio = (r: Run) => (r.of ? r.right / r.of : -1)

/** Who has the best percentage. Nobody, if there is no race or nobody knew it. */
export function best(runs: Run[]): number[] {
  const top = Math.max(-1, ...runs.map(ratio))
  return runs.length > 1 && top > 0 ? runs.flatMap((r, i) => (ratio(r) === top ? [i] : [])) : []
}

/** Generation Cup: most stars, then the best percentage over the whole game, then they share it. */
export function cupWinners(stars: number[], sums: Run[]): number[] {
  const most = Math.max(0, ...stars)
  if (stars.length < 2 || most === 0) return []
  const at = stars.flatMap((n, i) => (n === most ? [i] : [])), top = Math.max(...at.map(i => ratio(sums[i]!)))
  return at.filter(i => ratio(sums[i]!) === top)
}
export const cupText = (groups: Group[], winners: number[]) => and(winners.map(i => groups[i]!.name))

/** The host's thought after the race: one line about this question that the family can argue over. */
export function remark(o: { i: number; world: Generation; groups: Group[]; runs: Run[]; best: number[]; knew: PlayerId[]; here: number; nameOf: (id: PlayerId) => string; answers: number }): string {
  const { groups, runs, knew, here } = o
  const say = (...lines: string[]) => lines[o.i % lines.length]!
  if (!o.answers) return 'No answers? Is everybody at the food?'
  if (!knew.length) return say('Nobody knew it. Not one of you.', 'Zero. Even the goat is embarrassed.', 'Nobody! We will pretend this never happened.')
  if (knew.length === 1 && here >= 5) return `Only ${o.nameOf(knew[0]!)} knew it. Take a bow.`
  if (knew.length >= here && here >= 3) return say('Everybody knew it! Even the goat.', 'All of you! Show-offs.', 'Everybody. We are so proud.')
  // one sledge alone on the piste: there is nobody to beat, so talk about the crowd
  if (groups.length < 2 || !o.best.length) return knew.length * 2 > here ? say('Not bad. Not bad at all.', 'Look at you! So clever.', 'Most of you knew it. The goat is impressed.') : say('Not many of you. Blame the food.', 'A few clever ones. The rest were eating.', 'Hm. The goat expected more.')
  if (o.best.length > 1) return o.best.length === groups.length ? 'Exactly the same! A star for everybody.' : `${cupText(groups, o.best)} arrive together. A star each.`
  const win = groups[o.best[0]!]!.name
  const home = groups.findIndex(g => g.name === WORLD[o.world])
  if (home < 0) return say(`The ${win} take the star.`, `This one goes to the ${win}.`, `Nobody pushed harder than the ${win}.`)
  const own = groups[home]!.name
  if (o.best[0] === home) return say(`The ${own} defend their world.`, `Of course the ${own} knew that.`, `Nobody beats the ${own} at home.`)
  if (runs[home]!.of && !runs[home]!.right) return `${own}, this was YOUR question.`
  return say(`The ${win} beat the ${own} in their own world. Ouch.`, `${own}, the ${win} know your world better than you.`, `The ${win} just stole a star from the ${own}.`)
}

/**
 * When things happen on the reveal screen, in ms from its start. The rules need it (how long, when phones may tell) and the TV draws by it.
 * Third place and second place each get their moment, then the light looks for the winner, then the hat drops.
 */
export interface Beats { third: number; second: number; hunt: number; rise: number; hat: number; line: number; pay: number; end: number }

export function beats(places: number): Beats {
  const third = 500, second = places > 2 ? 1700 : 500
  const hunt = places > 2 ? 3300 : places > 1 ? 2100 : 500
  const rise = hunt + 2300
  return { third, second, hunt, rise, hat: rise + 750, line: rise + 1700, pay: rise + 3000, end: rise + 6900 }
}
/** Nobody got two votes: a snowman is built, wobbles and falls to pieces. */
export const FLOP = { fall: 1500, line: 2300, end: 6500 }

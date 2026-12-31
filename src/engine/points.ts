import type { Award, GameId, PlayerId, Reason, Sum } from './types'

/**
 * The only place a number of points is written.
 * A right answer is 100. Every bonus, and everything a team does together, is 50.
 */
export const POINTS: Record<Reason, number> = {
  match: 100, near: 50,
  correct: 100, quick: 50,
  author: 100,
  word: 50, actor: 50, referee: 50, bet: 50,
  truth: 100, bestlie: 100, lie: 50, writer: 50,
  artist: 100, masterpiece: 100, disaster: 100,
  spotted: 100, hidden: 100, guessed: 100, side: 50,
  // worth nothing, but counted for the funny awards at the end
  crowned: 0, fooled: 0, bitten: 0, wrotetruth: 0,
  fix: 0,
}

/** What the phone writes next to the points. */
export const LABEL: Record<Reason, string> = {
  match: 'You picked the winner', near: 'Second place',
  correct: 'Right answer', quick: 'Quick answer',
  author: 'You fooled the family',
  word: 'Words guessed', actor: 'Great acting', referee: 'Thank you, referee', bet: 'Perfect bet',
  truth: 'You found the truth', bestlie: 'Best lie of the round', lie: 'Your lie worked', writer: 'You wrote it',
  artist: 'They got your drawing', masterpiece: 'Masterpiece', disaster: 'Biggest Disaster',
  spotted: 'You spotted an imposter', hidden: 'You stayed hidden', guessed: 'You guessed the word', side: 'Your side won',
  crowned: '', fooled: '', bitten: '', wrotetruth: '',
  fix: 'From the host',
}

/** The answers that count as "right" when two people have the same points. */
export const RIGHT: Reason[] = ['match', 'correct', 'truth', 'spotted']

export const give = (game: GameId, key: string, player: PlayerId, reason: Reason): Award => ({ game, key, player, reason, points: POINTS[reason] })

export interface Earned { reason: Reason; label: string; points: number; times: number }
/** Everything each person just got, ready for their phone. People who got nothing are left out. */
export function earnedBy(awards: Award[]): Record<PlayerId, [Reason, number][]> {
  const out: Record<PlayerId, [Reason, number][]> = {}
  for (const a of awards) if (a.points > 0) {
    const mine = (out[a.player] ??= []), same = mine.find(m => m[0] === a.reason)
    if (same) same[1]++; else mine.push([a.reason, 1])
  }
  return out
}
export const explain = (list: [Reason, number][] | undefined): Earned[] =>
  (list ?? []).map(([reason, times]) => ({ reason, times, label: times > 1 ? `${times} ${LABEL[reason][0]!.toLowerCase()}${LABEL[reason].slice(1)}` : reason === 'word' ? 'One word guessed' : LABEL[reason], points: POINTS[reason] * times }))

/** The score book with these new points already in it, so a screen that pays shows the new total and not the old one. */
export function plus(sums: Sum[], awards: Award[]): Sum[] {
  if (!awards.length) return sums
  const m = new Map(sums.map(s => [`${s.game}|${s.reason}|${s.player}`, { ...s }])), seen = new Set<string>()
  for (const a of awards) {
    if (seen.has(`${a.key}|${a.player}`)) continue
    seen.add(`${a.key}|${a.player}`)
    const k = `${a.game}|${a.reason}|${a.player}`, s = m.get(k) ?? { game: a.game, reason: a.reason, player: a.player, n: 0, points: 0 }
    s.n++; s.points += a.points; m.set(k, s)
  }
  return [...m.values()]
}
export const totalOf = (sums: Sum[], id: PlayerId) => sums.reduce((a, s) => (s.player === id ? a + s.points : a), 0)
export const rightOf = (sums: Sum[], id: PlayerId) => sums.reduce((a, s) => (s.player === id && RIGHT.includes(s.reason) ? a + s.n : a), 0)

import type { Rng } from '../../rng'
import type { GameCtx, Player } from '../../types'
import { SKIPS, type ActState } from './state'

/** Pretend guests: they bet, walk up, get going after about ten seconds, and referee like a person with an opinion. */
export function bot(c: GameCtx, s: ActState, me: Player, rng: Rng): { key: string; value: unknown; at: number }[] {
  const { cast } = s
  if (s.step === 'ready') {
    // this screen has no timer; a full one counts as 20 seconds
    if (me.id === cast.actor) return [...(cast.kind === 3 ? [{ key: 'turned', value: true, at: 0.3 }] : []), { key: 'start', value: true, at: 0.46 + 0.1 * rng() }]
    if (me.team !== cast.team && me.id !== cast.ref && !c.practice && !cast.alone && rng() < 0.8) return [{ key: 'bet', value: 2 + rng.int(9), at: 0.05 + 0.35 * rng() }]
    return []
  }
  if (s.step === 'turn' && me.id === cast.ref) {
    const secs = c.practice ? 20 : (c.phase.endsAt! - c.phase.opensAt) / 1000, pace = 4.5 + 4 * rng(), out: { key: string; value: unknown; at: number }[] = []
    let t = 2 + 3 * rng(), skips = 0
    for (let word = 0; word < s.words.length && t < secs; word++) {
      const x = rng(), hit = x < 0.74 ? 'got' : x < 0.9 && skips < SKIPS ? 'skip' : x < 0.95 ? 'foul' : 'got'
      if (hit === 'skip') skips++
      out.push({ key: 'ref', value: { turn: cast.n, word, hit }, at: t / secs })
      t += pace * (0.5 + rng())
    }
    // taps that are already in the log don't need to be sent again
    return out.filter(o => (o.value as { word: number }).word >= s.log.length)
  }
  return []
}

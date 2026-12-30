/**
 * Hands out prizes: the best total for `k` pairs of prize and person, where nobody gets two and no prize is given twice.
 * worth[prize][person] is null when the prize doesn't fit. Each round finds the change that adds the most, moving earlier prizes to somebody else when that helps.
 * Because more pairs always come first, as many different people as possible win something.
 */
export function handOut(worth: (number | null)[][], k: number): { prize: number; person: number }[] {
  const P = worth.length, N = Math.max(0, ...worth.map(r => r.length))
  const got: number[] = Array(P).fill(-1), by: number[] = Array(N).fill(-1)
  for (let round = 0; round < k; round++) {
    // best way to reach each prize and each person from a prize that is still free
    const prize = got.map(g => (g < 0 ? 0 : -Infinity)), person: number[] = Array(N).fill(-Infinity), via: number[] = Array(N).fill(-1)
    for (let again = true, n = 0; again && n <= P; n++) {
      again = false
      for (let a = 0; a < P; a++) if (prize[a]! > -Infinity) for (let b = 0; b < N; b++) {
        const w = worth[a]![b]
        if (w == null || got[a] === b || prize[a]! + w <= person[b]! + 1e-9) continue
        person[b] = prize[a]! + w; via[b] = a; again = true
        const old = by[b]!
        if (old >= 0 && person[b]! - worth[old]![b]! > prize[old]! + 1e-9) prize[old] = person[b]! - worth[old]![b]!
      }
    }
    let end = -1
    for (let b = 0; b < N; b++) if (by[b]! < 0 && person[b]! > -Infinity && (end < 0 || person[b]! > person[end]!)) end = b
    if (end < 0) break
    for (let b = end; b >= 0;) { const a = via[b]!, before = got[a]!; got[a] = b; by[b] = a; b = before }
  }
  return got.flatMap((person, prize) => (person < 0 ? [] : [{ prize, person }]))
}

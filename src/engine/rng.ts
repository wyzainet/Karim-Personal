/** Small seeded random generator, so a night can be replayed exactly in tests. */
export interface Rng {
  (): number
  int(n: number): number
  pick<T>(a: readonly T[]): T
  shuffle<T>(a: readonly T[]): T[]
}

export function makeRng(...parts: (string | number)[]): Rng {
  let h = 2166136261
  for (const ch of parts.join('|')) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) }
  let a = h >>> 0
  const r = (() => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }) as Rng
  r.int = n => Math.floor(r() * n)
  r.pick = a => a[r.int(a.length)]!
  r.shuffle = a => {
    const b = a.slice()
    for (let i = b.length - 1; i > 0; i--) { const j = r.int(i + 1); [b[i], b[j]] = [b[j]!, b[i]!] }
    return b
  }
  return r
}

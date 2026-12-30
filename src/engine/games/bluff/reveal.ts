/** When each slab of ice cracks. The rules and the TV both read it from here, so phones never spoil a splash. */
export interface Slab { id: string; truth: boolean; n: number }
export interface Crack { ids: string[]; at: number }
export interface RevealPlan { cracks: Crack[]; truthAt: number; ms: number }

/**
 * Everyone hops onto the slab they chose. The ones nobody stands on go first, together.
 * Then the lies, the smallest catch first and the best one last, until one slab is still there: the truth.
 */
export function revealPlan(slabs: Slab[], readMs: number): RevealPlan {
  const lies = slabs.filter(s => !s.truth)
  const empty = lies.filter(s => !s.n), full = lies.filter(s => s.n).sort((a, b) => a.n - b.n)
  const cracks: Crack[] = []
  let t = slabs.some(s => s.n) ? 2300 : 1500
  if (empty.length) { cracks.push({ ids: empty.map(s => s.id), at: t }); t += full.length ? 1700 : 1900 }
  const gap = full.length <= 3 ? 2700 : full.length === 4 ? 2300 : 1750
  full.forEach((s, i) => {
    const last = i === full.length - 1
    // two slabs left, everybody holds their breath
    if (last) t += 700
    cracks.push({ ids: [s.id], at: t })
    // the best lie gets time to be enjoyed
    t += last ? 3700 : gap
  })
  return { cracks, truthAt: t, ms: t + 900 + Math.min(5600, Math.max(4400, readMs)) }
}

/**
 * The fireworks' own units: the picture is 540 lines high and 960 wide; x runs from the middle, y up from the bottom edge.
 * The village picture covers exactly that frame.
 */
export const LINES = 540
export const WIDE = 960
/** Lines per second that smoke and sparks drift. */
export const WIND = 6
/** Where the shells are fired: behind the houses. */
export const GROUND = 176

/** Small seeded generator, so the same second always shows the same sky. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
export type RGB = [number, number, number]
/** From a hex colour to light, which can be added up. */
export const rgb = (hex: string): RGB => { const n = parseInt(hex.slice(1), 16); return [((n >> 16) / 255) ** 2.2, (((n >> 8) & 255) / 255) ** 2.2, ((n & 255) / 255) ** 2.2] }

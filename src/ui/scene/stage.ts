/** The picture's own coordinates. The art is 2560 wide so extra-wide screens see more city; a 16:9 screen shows the middle 1920. */
export const STAGE_W = 2560
export const STAGE_H = 1080
/** The sea's horizon, measured down from the top of the 1080-high picture. */
export const HORIZON = 680

export type Level = 0 | 1 | 2 | 3 | 4 | 5 | 6

/** Small seeded generator, so nothing random happens while rendering. */
export function seeded(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// The fireworks' own units: 540 lines high, x from the middle, y up from the horizon.
export const LINES = 540
export const HZ = (HORIZON / STAGE_H) * LINES
/** Lines per second the smoke and sparks drift. */
export const WIND = 7

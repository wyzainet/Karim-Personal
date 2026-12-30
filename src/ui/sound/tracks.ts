/**
 * What is in `public/sound`, measured from the files themselves.
 *
 * A loop's file holds a little music before `start` and after `end`, so the jump back from `end` to `start` is never at
 * the edge of the file. `phrase` is the length of a musical phrase in seconds: a track that comes back begins on one.
 * Swapping in another recording: keep the file name, put its loop points here, and leave `phrase` out if it is unknown.
 */
export interface Region { start: number; end: number; phrase?: number; once?: boolean }

const tracks = {
  lobby: { start: 0.15, end: 76.95, phrase: 19.2 },
  likely: { start: 0.15, end: 71.261104, phrase: 17.777778 },
  clash: { start: 0.15, end: 76.340479, phrase: 15.238095 },
  who: { start: 0.15, end: 85.483333, phrase: 21.333333 },
  act: { start: 0.15, end: 68.721437, phrase: 13.714286 },
  bluff: { start: 0.15, end: 68.721437, phrase: 17.142857 },
  doodle: { start: 0.15, end: 80.15, phrase: 16 },
  suspense: { start: 0.15, end: 38.55, phrase: 9.6 },
  board: { start: 0.15, end: 51.578562, phrase: 17.142857 },
  break: { start: 0.15, end: 91.578563, phrase: 22.857143 },
  awards: { start: 0.15, end: 60.15, phrase: 20 },
  snow: { start: 0.15, end: 93.483333, phrase: 26.666667 },
  lastminute: { start: 0.15, end: 60.15, once: true },
  party: { start: 0.15, end: 93.053229, phrase: 15.483871 },
} satisfies Record<string, Region>
export type Track = keyof typeof tracks
export const TRACKS: Record<Track, Region> = tracks

const loops = {
  clock: { start: 0.15, end: 4.15 },
  heartbeat: { start: 0.15, end: 4.15 },
  wind: { start: 0.15, end: 8.15 },
  fire: { start: 0.15, end: 7.15 },
} satisfies Record<string, Region>
export type Loop = keyof typeof loops
export const LOOPS: Record<Loop, Region> = loops

const fx = {
  pop: 290, tick: 120, snap: 200, lock: 460, camera: 290, pageflip: 300, whoosh: 440, scarf: 650, snowball: 370, slam: 1310, stamp: 250, icecrack: 1680, sledge: 1740, ding: 760, correct: 1160,
  wrong: 1040, allin: 1360, tada: 1670, reveal: 2010, count: 710, buzzer: 1010, drumroll: 2200, wahwah: 2460, boing: 690, slideUp: 750, slideDown: 880, sparkle: 1280, magic: 2210, zaghrouta: 2130,
  cheer: 2480, gasp: 1600, aww: 1570, laugh: 2100, applause: 2850, goat: 960, gong: 4100, bell: 4830, boom1: 2340, boom2: 2690, boom3: 2130, boom4: 2540, crackle1: 1500, crackle2: 1840, rocket: 1190,
  firework: 3160,
}
export type Fx = keyof typeof fx
/** How long each effect lasts, in ms, until it has faded to a whisper. All of them land at 0, except: `drumroll` stops dead at 2200, `allin` lands at 790, `tada` at 260, `icecrack` splashes at 380, `firework` bursts at 780. */
export const FX_MS: Record<Fx, number> = fx

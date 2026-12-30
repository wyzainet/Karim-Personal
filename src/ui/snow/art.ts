'use client'
import { useSyncExternalStore } from 'react'

/** Every picture in public/snow with its size in px. `ART.goat` is [640, 640]. */
export const ART = {
  wide: [1920, 1079], night: [1920, 1079], square: [1920, 1079], stage: [1920, 1080], facade_lit: [1920, 1079], facade_dark: [1920, 1079], chalet: [1920, 1079], lake: [1920, 1079],
  slope: [1920, 1080], piste: [1920, 1079], barn: [1920, 1079], wall: [1920, 1079], shelf: [1920, 1079], peak: [1920, 1080], lighta: [960, 540], lightb: [960, 540],
  plank: [1600, 300], panel: [1600, 1040], tag: [640, 210], arrow: [1600, 320], slab: [1500, 281], frame: [800, 914], bank: [1920, 460],
  chair: [640, 707], ball: [480, 480], stick: [140, 368], neck: [520, 486], mitten: [420, 493], torso: [520, 520], arm: [200, 473], stocking: [460, 559], balaclava: [600, 600], hat: [560, 490], pom: [240, 240], ring: [480, 480],
  mug_n: [380, 380], mug_gold: [520, 537], mug_silver: [460, 475], mug_copper: [460, 475], globebase: [640, 213], sled0: [600, 500], sled1: [600, 500], sled2: [600, 500], sled3: [600, 500],
  goat: [640, 640], cucumber: [560, 752], stone: [620, 571], pod1: [620, 654], pod2: [620, 654], pod3: [620, 654], stitch0: [96, 96], stitch1: [96, 96], stitch2: [96, 96],
} as const satisfies Record<string, readonly [number, number]>
export type Art = keyof typeof ART
export const url = (n: Art) => `/snow/${n}.webp`
/** height / width */
export const ratio = (n: Art) => ART[n][1] / ART[n][0]

const got = new Map<Art, HTMLImageElement>()
const asked = new Map<Art, Promise<void>>()
const subs = new Set<() => void>()
let fonts = false, version = 0
const changed = () => { version++; subs.forEach(f => f()) }
const nap = (ms: number) => new Promise(r => setTimeout(r, ms))

/** `now`: a screen is waiting for it, so it goes ahead of everything else. */
export function load(n: Art, now = false): Promise<void> {
  let p = asked.get(n)
  if (!p) {
    // a picture that fails is asked for again: the laptop's connection may have blinked
    p = (async () => { for (let i = 0; i < 12; i++) { const im = new Image(); if (now) im.fetchPriority = 'high'; im.src = url(n); try { await im.decode(); got.set(n, im); changed(); return } catch { await nap(Math.min(8000, 400 * 2 ** i)) } } })()
    asked.set(n, p)
  }
  return p
}
export const image = (n: Art) => got.get(n)

let all: Promise<void> | null = null
/** Loads fonts and pictures once. Call it when the TV page opens; the promise resolves when everything is there (or after 12 s, whichever comes first). */
export function ready(): Promise<void> {
  all ??= (async () => {
    // the letters get a head start, then the parts every screen uses, then the places
    const face = Promise.all(["700 40px 'Averia Serif Libre'", "400 40px Kavoon", "400 40px 'Rammetto One'"].map(f => document.fonts.load(f).catch(() => 0))).then(() => { fonts = true; changed() })
    const first: Art[] = ['stitch0', 'stitch1', 'stitch2', 'plank', 'panel', 'tag', 'arrow', 'bank', 'facade_dark', 'facade_lit', 'wide', 'square']
    // in the order of the evening, so even a slow connection stays ahead of the show
    const places: Art[] = ['piste', 'shelf', 'stage', 'barn', 'slope', 'chalet', 'lake', 'wall', 'night', 'peak']
    const rest = (Object.keys(ART) as Art[]).filter(n => !first.includes(n) && !places.includes(n))
    await Promise.race([nap(12_000), (async () => { for (const group of [first, places, rest]) await Promise.all([face, ...group.map(n => load(n))]) })()])
  })()
  return all
}

const subscribe = (f: () => void) => { subs.add(f); return () => { subs.delete(f) } }
/** True as soon as all these pictures (and the letters) can be drawn. */
export function useArt(...names: Art[]): boolean {
  useSyncExternalStore(subscribe, () => version, () => 0)
  if (typeof window === 'undefined') return false
  // what this screen needs goes first, then everything for the rest of the evening
  names.forEach(n => void load(n, true)); void ready()
  return fonts && names.every(n => got.has(n))
}

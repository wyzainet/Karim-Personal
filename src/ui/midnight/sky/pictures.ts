/** The village, painted once for each kind of light. Together about 1 MB; they load as soon as the TV page is open. */
const DIR = '/snow/midnight/'
export const PICTURES = {
  /** in moonlight, every lamp out */ village: DIR + 'village.webp',
  /** the light of the windows alone */ windows: DIR + 'windows.webp',
  /** five grey pictures in one, top to bottom: light from fireworks left, middle, right; string lights; street lamps */ light: DIR + 'light.webp',
  /** two in one: how far each spot is from the square, and when the window nearest to it comes on */ map: DIR + 'map.webp',
  /** red: anything that hides the sky; green: the village without the mountains; blue: the near trees */ mask: DIR + 'mask.webp',
  /** trees and snow right in front of us */ fore: DIR + 'fore.webp',
}
export type Pictures = Record<keyof typeof PICTURES, HTMLImageElement>
const held = new Map<string, HTMLImageElement>()
/** Starts the downloads and keeps the files, small as they are, so midnight doesn't need the internet. */
export function fetchPictures() { for (const src of Object.values(PICTURES)) if (!held.has(src)) { const i = new Image(); i.onerror = () => held.delete(src); i.src = src; held.set(src, i) } }
export async function pictures(): Promise<Pictures> {
  fetchPictures()
  return Object.fromEntries(await Promise.all(Object.entries(PICTURES).map(async ([k, src]) => { const i = held.get(src)!; await i.decode().catch((e) => { held.delete(src); throw e }); return [k, i] as const }))) as Pictures
}

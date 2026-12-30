/**
 * The letters, as if made of lit glass: each is painted once, with an amber edge, a nearly white heart and a halo in the cold air,
 * and then only moved and faded. So a second costs nothing to show, however big the glow is.
 */
export const FONT = 'Gloock'
/** Digits stand in cells of the same width, so nothing moves when one of them changes. In parts of the letter size. */
export const CELL = .625, COLON = .27
/** Room around each letter for its halo, in parts of the letter size. */
export const PAD = .36

/** A painted canvas and its size, in parts of the letter size. */
export interface Sheet { c: HTMLCanvasElement; w: number; h: number }
/** Halo and letter are apart, so that no halo ever falls on the letter next to it. `wide`: the letter without its halo. */
export interface Letter { halo: Sheet; ink: Sheet; wide: number }

export async function paint(text: string, px: number, o: { cell?: number; glow?: number; spacing?: number } = {}): Promise<Letter> {
  // without the internet and without the font, plain letters are still a countdown
  await document.fonts.load(`${Math.round(px)}px "${FONT}"`, text).catch(() => 0)
  const c = document.createElement('canvas'), g = c.getContext('2d')!, dots = text === ':', font = `${dots ? px * .8 : px}px "${FONT}", Georgia, serif`, glow = o.glow ?? 1, space = (o.spacing ?? 0) * px
  const setUp = (x: CanvasRenderingContext2D) => { x.font = font; x.textBaseline = 'alphabetic'; x.textAlign = 'center'; if (space && 'letterSpacing' in x) x.letterSpacing = `${space}px` }
  setUp(g); const wide = (o.cell ? o.cell * px : g.measureText(text).width) + 2 * PAD * px, high = (1 + 2 * PAD) * px
  c.width = Math.ceil(wide); c.height = Math.ceil(high)
  const x = c.width / 2 + space / 2, y = (PAD + .5 + (dots ? .178 : .345)) * px   // capitals and digits are about 0.69 high: this centres them. The dots of a colon are drawn smaller, and level with the middle of the digits
  // the text lies outside the canvas and only its shadow is seen: a blur that every browser has
  const away = c.width * 2, soft = (t: CanvasRenderingContext2D, colour: string, blur: number, times = 1) => { t.save(); t.shadowColor = colour; t.shadowBlur = blur * px * 2; t.shadowOffsetX = away; t.fillStyle = '#000'; for (let i = 0; i < times; i++) t.fillText(text, x - away, y); t.restore() }
  setUp(g)
  soft(g, `rgb(4 8 28 / ${.42 * Math.min(1, glow + .2)})`, .075, 2)          // a breath of dark first, so the letter stands out in front of anything
  soft(g, `rgb(255 146 54 / ${.24 * glow})`, .16, 2); soft(g, `rgb(255 178 92 / ${.42 * glow})`, .055, 2); soft(g, `rgb(255 214 150 / ${.65 * glow})`, .014)
  // the letter itself, on a sheet of its own: amber glass with light inside
  const s = document.createElement('canvas'); s.width = c.width; s.height = c.height; const b = s.getContext('2d')!; setUp(b)
  const glass = b.createLinearGradient(0, y - .7 * px, 0, y); glass.addColorStop(0, '#ffeec8'); glass.addColorStop(.5, '#ffd287'); glass.addColorStop(1, '#ffb65e'); b.fillStyle = glass; b.fillText(text, x, y)
  b.globalCompositeOperation = 'source-atop'; soft(b, 'rgb(255 247 226 / .92)', .034, 2)
  // only the halo needs all that room
  const cut = Math.floor((PAD - .05) * px), ink = document.createElement('canvas'); ink.width = c.width - 2 * cut; ink.height = c.height - 2 * cut; ink.getContext('2d')!.drawImage(s, -cut, -cut); s.width = 0
  return { halo: { c, w: c.width / px, h: c.height / px }, ink: { c: ink, w: ink.width / px, h: ink.height / px }, wide: wide / px - 2 * PAD }
}

/** Dots inside the letters, from left to right, for the sparks that write them. Across and down, in parts of the letter size from the middle of the text. */
export function dotsOf(text: string, step = .018): [number, number][] {
  const px = 160, c = document.createElement('canvas'); c.width = Math.ceil(text.length * CELL * px); c.height = px; const g = c.getContext('2d', { willReadFrequently: true })!
  g.font = `${px}px "${FONT}"`; g.textAlign = 'center'; for (const [i, ch] of [...text].entries()) g.fillText(ch, (i + .5) * CELL * px, .845 * px)
  const d = g.getImageData(0, 0, c.width, c.height).data, out: [number, number][] = [], k = Math.max(1, Math.round(step * px)), on = (x: number, y: number) => d[(y * c.width + x) * 4 + 3]! > 120
  for (let x = k; x < c.width - k; x += k) for (let y = k; y < c.height - k; y += k) if (on(x, y) && !(on(x - k, y) && on(x + k, y) && on(x, y - k) && on(x, y + k))) out.push([(x - c.width / 2) / px, y / px - .5])
  return out
}

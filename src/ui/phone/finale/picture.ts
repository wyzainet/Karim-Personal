/** Paints somebody's card as a picture to keep: 1080 x 1350, the way photo apps like it. */
import type { Card } from '@/engine/finale'
import type { PublicPlayer, Team } from '@/engine/types'
import { trophy } from '../../tv/finale/trophies'
import { num, ordinal, pic, yarnOf, type Yarn } from '../wool'

const W = 1080, H = 1350
type G = CanvasRenderingContext2D
const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i }
const maybe = (src: string | null) => (src ? load(src).catch(() => null) : Promise.resolve(null))
/** The animal is drawn with shapes, so it goes through a small file of its own. */
const ofSvg = (el: SVGSVGElement | null) => { if (!el) return null; const c = el.cloneNode(true) as SVGSVGElement; c.setAttribute('width', '600'); c.setAttribute('height', '600'); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(c))}` }

/** Writes text in the middle, on as many lines as it needs, smaller if it has to. Gives back where it ended. */
function words(g: G, text: string, y: number, o: { font: string; size: number; color: string; w?: number; lines?: number; gap?: number }): number {
  const w = o.w ?? 860, max = o.lines ?? 2
  let size = o.size, rows: string[] = []
  for (; size > 24; size -= 2) {
    g.font = `${size}px ${o.font}`; rows = []
    let row = ''
    for (const x of text.split(' ')) { const t = row ? `${row} ${x}` : x; if (row && g.measureText(t).width > w) { rows.push(row); row = x } else row = t }
    rows.push(row)
    if (rows.length <= max && rows.every(r => g.measureText(r).width <= w)) break
  }
  g.fillStyle = o.color; g.textAlign = 'center'; g.textBaseline = 'alphabetic'
  const line = size * (o.gap ?? 1.14)
  rows.forEach((r, i) => g.fillText(r, W / 2, y + size * 0.82 + i * line))
  return y + rows.length * line
}
function hills(g: G) {
  const sky = g.createLinearGradient(0, 0, 0, H); [[0, '#0d1738'], [0.5, '#1c2d66'], [0.8, '#3a4c8a'], [1, '#52649f']].forEach(([k, c]) => sky.addColorStop(k as number, c as string))
  g.fillStyle = sky; g.fillRect(0, 0, W, H)
  let seed = 7; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 150; i++) { g.globalAlpha = 0.35 + r() * 0.6; g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * W, r() ** 1.4 * 1000, 0.8 + r() ** 3 * 3, 0, 7); g.fill() }
  g.globalAlpha = 1
  for (const [y, a, c, d] of [[1120, 60, '#8fa5d8', '#5f76b4'], [1210, 46, '#eef4ff', '#a9bce6']] as const) {
    const s = g.createLinearGradient(0, y - a, 0, H); s.addColorStop(0, c); s.addColorStop(1, d); g.fillStyle = s
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W * 0.3, y - a * 2, W * 0.55, y + a, W, y - a); g.lineTo(W, H); g.lineTo(0, H); g.fill()
  }
}
/** Big soft flakes in front of everything. */
function flakes(g: G) {
  let seed = 41; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 60; i++) { const x = r() * W, y = r() * H, s = 4 + r() ** 2 * 12; if (x > 120 && x < 960 && y > 380 && y < 1180) continue; const f = g.createRadialGradient(x, y, 0, x, y, s); f.addColorStop(0, 'rgba(255,255,255,.95)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(x - s, y - s, s * 2, s * 2) }
}

export async function cardPicture({ card, me, team, hat, face, critter }: { card: Card; me: PublicPlayer; team?: Team; hat: Yarn; face: string | null; critter: SVGSVGElement | null }): Promise<Blob> {
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const g = c.getContext('2d')!, KAV = 'Kavoon', TXT = '"Averia Serif Libre"', NUM = '"Rammetto One"'
  await Promise.all([document.fonts.load(`40px ${KAV}`), document.fonts.load(`700 40px ${TXT}`), document.fonts.load(`40px ${NUM}`)]).catch(() => {})
  const [selfie, animal, ring, cap, prize, frame, wood] = await Promise.all([maybe(face), maybe(ofSvg(critter)), maybe(pic(`ring-${team ? yarnOf(team) : 'cream'}`)), maybe(pic(`hat-${hat}`)), maybe(trophy(card.award)), maybe(pic(`frame-${yarnOf(team)}`)), maybe(pic('board'))])
  hills(g)
  g.shadowColor = 'rgba(4,7,24,.6)'; g.shadowBlur = 14; g.shadowOffsetY = 6
  words(g, 'The Countdown Show', 66, { font: KAV, size: 70, color: '#fbe8c6', lines: 1 })
  words(g, 'New Year\'s Eve 2026', 150, { font: TXT, size: 40, color: '#ffc24d', lines: 1 })
  // the face, with its hat and ring, and the trophy next to it
  const R = 300, x = 200, y = 384
  g.save(); g.beginPath(); g.arc(x + R / 2, y + R / 2, R * 0.4, 0, 7); g.fillStyle = '#f1dcb8'; g.fill(); g.shadowColor = 'transparent'; g.clip()
  if (selfie) { const s = Math.min(selfie.naturalWidth, selfie.naturalHeight), d = R * 0.8; g.drawImage(selfie, (selfie.naturalWidth - s) / 2, (selfie.naturalHeight - s) / 2, s, s, x + R * 0.1, y + R * 0.1, d, d) }
  else if (animal) g.drawImage(animal, x + R * 0.034, y + R * 0.105, R * 0.932, R * 0.932)
  g.restore()
  if (ring) g.drawImage(ring, x, y, R, R)
  if (cap) g.drawImage(cap, x + R * 0.03, y - R * 0.61, R * 0.94, R * 0.94 * (600 / 560))
  if (prize) { const h = 480, w = h * (prize.naturalWidth / prize.naturalHeight); g.drawImage(prize, 700 - w / 2, 690 - h, w, h) }
  // what they are, and why
  let at = words(g, me.name, 708, { font: KAV, size: 72, color: '#fff', lines: 1 })
  at = words(g, card.title, at + 6, { font: KAV, size: 92, color: '#ffc24d', lines: 1, w: 900 })
  at = words(g, card.quote ? `${card.why.replace(/:$/, '')}: ${card.quote}` : card.why, at + 12, { font: `${TXT}`, size: 44, color: '#fbe8c6', lines: 2 })
  // the numbers, on three wooden tags
  g.shadowColor = 'rgba(4,7,24,.5)'
  const facts = [[card.place === 1 ? 'Winner' : 'Place', ordinal(card.place)], ['Points', num(card.total)], ['Right answers', String(card.right)]] as const, top = Math.max(at + 26, 1010)
  facts.forEach(([label, value], i) => {
    const bx = 92 + i * 302
    g.shadowBlur = 14; g.shadowOffsetY = 8
    if (wood) sign(g, wood, bx, top - 26, 292, 222); else { g.fillStyle = '#43240f'; g.fillRect(bx, top, 292, 146) }
    g.shadowColor = 'transparent'
    g.textAlign = 'center'; g.fillStyle = '#ffc24d'; g.font = `${value.length > 6 ? 48 : 58}px ${NUM}`; g.fillText(value, bx + 146, top + 78); g.fillStyle = '#fbe8c6'; g.font = `700 32px ${TXT}`; g.fillText(label, bx + 146, top + 120); g.shadowColor = 'rgba(4,7,24,.5)'
  })
  g.shadowColor = 'transparent'
  words(g, [card.best && `Best game: ${card.best}`, team?.name].filter(Boolean).join('  ·  '), top + 172, { font: TXT, size: 38, color: '#17223f', lines: 1, w: 880 })
  flakes(g)
  if (frame) edge(g, frame)
  return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('no picture'))), 'image/jpeg', 0.9))
}

/** The same wooden sign as on the phone and the TV: snow on top, ends as they are, the middle stretched. */
function sign(g: G, f: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const L = 54, l = 40, n = f.naturalWidth, T = 38, t = 30, m = f.naturalHeight
  for (const [sy, sh, dy, dh] of [[0, T, y, t], [T, m - T, y + t, h - t]] as const) { g.drawImage(f, 0, sy, L, sh, x, dy, l, dh); g.drawImage(f, L, sy, n - 2 * L, sh, x + l, dy, w - 2 * l, dh); g.drawImage(f, n - L, sy, L, sh, x + w - l, dy, l, dh) }
}

/** The knitted edge: corners as they are, sides repeated. */
function edge(g: G, f: HTMLImageElement) {
  const S = 104, d = 100, n = f.naturalWidth - 2 * S, m = f.naturalHeight - 2 * S, step = (n * d) / S
  for (let x = d; x < W - d; x += step) { const w = Math.min(step, W - d - x), sw = (w * S) / d; g.drawImage(f, S, 0, sw, S, x, 0, w, d); g.drawImage(f, S, f.naturalHeight - S, sw, S, x, H - d, w, d) }
  for (let y = d; y < H - d; y += (m * d) / S) { const h = Math.min((m * d) / S, H - d - y), sh = (h * S) / d; g.drawImage(f, 0, S, S, sh, 0, y, d, h); g.drawImage(f, f.naturalWidth - S, S, S, sh, W - d, y, d, h) }
  for (const [sx, sy, x, y] of [[0, 0, 0, 0], [f.naturalWidth - S, 0, W - d, 0], [0, f.naturalHeight - S, 0, H - d], [f.naturalWidth - S, f.naturalHeight - S, W - d, H - d]] as const) g.drawImage(f, sx, sy, S, S, x, y, d, d)
}

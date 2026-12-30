import { clamp, line, newYear, timer } from './clock'
import { CELL, COLON, PAD, dotsOf, paint, type Letter } from './glyphs'

/** Letter sizes on the 1920 x 1080 stage. */
const SIZE = { hours: 350, minutes: 415, ten: 620, three: 720, year: 330, wish: 104, line: 62 }
const EASE = 'cubic-bezier(.3, 0, .2, 1)', OUT = 'cubic-bezier(.16, .8, .3, 1)'
/** Where the timer's middle is, and the year's: it stands a little higher, to leave room for the wish. */
const MIDDLE = 540, YEAR = 476, WISH = 182
/** The words get out of the way of the last fireworks, and later the family's photos, between these seconds after midnight. */
const SHRINK = [62, 72] as const

const el = (parent: Element, css: string, tag = 'div') => { const e = document.createElement(tag); e.style.cssText = css; parent.append(e); return e as HTMLElement }
interface Pic { e: HTMLCanvasElement; g: CanvasRenderingContext2D }
/** Copies a letter onto the screen, in the middle of `parent`. Copies are made ahead of time, so showing one is only a fade. */
const picture = (parent: Element, l: Letter, size: number, sharp: number, css = ''): Pic => {
  const w = l.w * size, h = l.h * size, e = el(parent, `position:absolute;left:50%;top:50%;width:${w}px;height:${h}px;margin:${-h / 2}px 0 0 ${-w / 2}px;${css}`, 'canvas') as HTMLCanvasElement
  e.width = Math.round(w * sharp); e.height = Math.round(h * sharp); const g = e.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(l.sheet, 0, 0, e.width, e.height); return { e, g }
}
const redraw = ({ e, g }: Pic, l: Letter) => { g.clearRect(0, 0, e.width, e.height); g.drawImage(l.sheet, 0, 0, e.width, e.height) }

/** One digit's place. The digit that comes next is already there, unseen, so the change is only a fade. */
class Cell {
  private box: HTMLElement; private now: Pic; private then: Pic; private ready: string; private soon?: ReturnType<typeof setTimeout>
  constructor(row: Element, private letters: Map<string, Letter>, private size: number, private ch: string, private calm: boolean, sharp: number) {
    this.box = el(row, `position:relative;flex:none;width:${(ch === ':' ? COLON : CELL) * size}px;height:0`); this.ready = ch
    this.now = picture(this.box, letters.get(ch)!, size, sharp); this.then = picture(this.box, letters.get(ch)!, size, sharp, 'opacity:.001')
  }
  private prepare(ch: string) { const l = this.letters.get(ch); if (l && ch !== this.ready) { redraw(this.then, l); this.ready = ch } }
  show(ch: string, next: string) {
    clearTimeout(this.soon)
    if (ch !== this.ch) {
      this.prepare(ch); const [out, come] = [this.now, this.then], k = this.size * (this.calm ? 0 : .055), o = { duration: 360, easing: EASE }
      this.now = come; this.then = out; this.ready = this.ch; this.ch = ch; come.e.style.opacity = '1'; out.e.style.opacity = '.001'
      come.e.animate([{ opacity: 0, transform: `translateY(${k}px)` }, { opacity: 1, transform: 'none' }], o); out.e.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateY(${-k}px)` }], o)
    }
    this.soon = setTimeout(() => this.prepare(next), 420)
  }
  stop() { clearTimeout(this.soon) }
}

/** All the letters on the screen: the timer, the line above it, and after midnight the year and the wish. Written by hand rather than with React, so a second costs next to nothing. */
export class Words {
  private letters = new Map<string, Letter>()
  private row?: { el: HTMLElement; shape: string; cells: Cell[] }; private said = ''; private lineEl?: HTMLElement
  private timer?: ReturnType<typeof setTimeout>; private gone = false; private after: Animation[] = []; private year: string; private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private left = () => this.o.midnightAt - this.o.now()

  /** `sharp`: how many real pixels a pixel of the stage has. */
  constructor(private root: HTMLElement, private o: { now: () => number; midnightAt: number; sharp: number; onDots: (d: Float32Array) => void; onSecond?: (left: number) => void }) { this.year = String(newYear(o.midnightAt)); void this.begin() }

  private async letter(key: string, text: string, size: number, o?: Parameters<typeof paint>[2]) { let l = this.letters.get(key); if (!l) { l = await paint(text, Math.min(1000, size * this.o.sharp), o); this.letters.set(key, l) } return l }
  private async begin() {
    // what is needed now comes first; the rest while nothing is happening
    const first = this.left() > 0 ? [...new Set(`${timer(this.left())}${timer(this.left() - 1000)}`)] : [...this.year], rest = [...'0123456789:'].filter((c) => !first.includes(c))
    for (const c of first) await this.letter(c, c, SIZE.ten, { cell: c === ':' ? COLON : CELL })
    if (this.gone) return
    if (this.left() > 0) { await this.write(line(this.left(), +this.year)); this.second(false) } else this.second(false)
    for (const c of rest) { if (this.gone) return; await this.letter(c, c, SIZE.ten, { cell: c === ':' ? COLON : CELL }); this.second(false); await new Promise((r) => setTimeout(r, 30)) }
    this.o.onDots(this.dots())
    for (const t of ['Everyone up', 'Find someone to hug', 'Happy', 'New', 'Year']) { if (this.gone) return; await (t.length > 5 ? this.lines(t) : this.wish(t)); await new Promise((r) => setTimeout(r, 30)) }
    this.second(false)
  }
  private lines = (t: string) => this.letter(t, t, SIZE.line, { glow: .62, spacing: .035 })
  private wish = (t: string) => this.letter(t, t, SIZE.wish, { glow: .8 })

  /** Runs just after each full second and shows what belongs there. */
  private second = (again = true) => {
    if (this.gone) return
    clearTimeout(this.timer); const left = this.left(), rest = left - Math.floor(left / 1000) * 1000
    this.timer = setTimeout(this.second, Math.max(12, rest + 3))
    if (left > 0) { this.count(left); void this.write(left > 10_000 ? line(left, +this.year) : '') } else this.party(-left / 1000)
    if (again) this.o.onSecond?.(left)
  }
  private count(left: number) {
    const text = timer(left), next = timer(left - 1000), have = (s: string) => [...s].every((c) => this.letters.has(c)); if (!have(text)) return
    const last = left <= 10_000, shape = last ? text : text.replace(/\d/g, '0'), size = last ? left <= 3000 ? SIZE.three : SIZE.ten : text.length > 5 ? SIZE.hours : SIZE.minutes
    if (this.row?.shape === shape) { [...text].forEach((c, i) => this.row!.cells[i]!.show(c, next.length === text.length ? next[i]! : c)); return }
    const box = el(this.root, `position:absolute;left:0;top:${MIDDLE}px;width:1920px;height:0;display:flex;justify-content:center;will-change:transform,opacity`), was = this.row
    this.row = { el: box, shape, cells: [...text].map((c) => new Cell(box, this.letters, size, c, this.calm, this.o.sharp)) }
    const grow = last && !this.calm ? 1.09 : 1
    box.animate([{ opacity: 0, transform: `scale(${grow})` }, { opacity: 1, offset: .45 }, { opacity: 1, transform: 'none' }], { duration: last ? 420 : was ? 700 : 900, easing: OUT })
    if (was) this.leave(was, last ? 240 : 600, last && !this.calm ? .93 : 1)
  }
  private leave(r: { el: HTMLElement; cells: Cell[] }, ms: number, scale = 1) { r.cells.forEach((c) => c.stop()); const a = r.el.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `scale(${scale})` }], { duration: ms, easing: 'ease-out', fill: 'forwards' }); a.onfinish = () => r.el.remove() }

  private async write(text: string) {
    if (text === this.said) return
    this.said = text; const old = this.lineEl; this.lineEl = undefined
    if (old) { const a = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }); a.onfinish = () => old.remove() }
    if (!text) return
    const l = await this.lines(text); if (this.gone || this.said !== text) return
    const box = el(this.root, 'position:absolute;left:0;top:304px;width:1920px;height:0'), w = (l.w - 2 * PAD) * SIZE.line, rule = 'position:absolute;top:0;width:190px;height:2px;border-radius:1px;'
    el(box, `${rule}right:${960 + w / 2 + 34}px;background:linear-gradient(90deg,transparent,rgb(255 214 150 / .8))`); el(box, `${rule}left:${960 + w / 2 + 34}px;background:linear-gradient(270deg,transparent,rgb(255 214 150 / .8))`)
    picture(box, l, SIZE.line, this.o.sharp); this.lineEl = box; box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1100, delay: old ? 350 : 0, fill: 'backwards', easing: 'ease-out' })
  }

  /** The year rises where the sparks write it, then the wish, word by word. Every movement is placed on the clock, so a reload finds them where they should be. */
  private party(t: number) {
    void this.write('')
    if (this.row) { this.leave(this.row, 700, this.calm ? 1 : 1.06); this.row = undefined }
    if (this.after.length || ![...this.year, 'Happy', 'New', 'Year'].every((c) => this.letters.has(c))) return
    const box = el(this.root, `position:absolute;left:0;top:${YEAR}px;width:1920px;height:0;transform-origin:50% 0`), move = (e: HTMLElement, frames: Keyframe[], from: number, ms: number, easing: string) => { const a = e.animate(frames, { duration: ms, delay: from * 1000, fill: 'both', easing }); a.currentTime = t * 1000; this.after.push(a) }
    const rise = (e: HTMLElement, from: number, ms: number, by: number) => move(e, [{ opacity: 0, transform: this.calm ? 'none' : `translateY(${by}px)` }, { opacity: 1, transform: 'none' }], from, ms, OUT)
    const wide = CELL * SIZE.year;[...this.year].forEach((c, i) => { const d = el(box, `position:absolute;left:${960 + (i - 1.5) * wide}px;top:0;width:0;height:0`); picture(d, this.letters.get(c)!, SIZE.year, this.o.sharp); rise(d, .42 + i * .30, 1300, 34) })
    const words = ['Happy', 'New', 'Year'].map((w) => this.letters.get(w)!), gap = .27, all = words.reduce((s, l) => s + l.w - 2 * PAD, gap * 2); let x = -all / 2
    words.forEach((l, i) => { const w = l.w - 2 * PAD, d = el(box, `position:absolute;left:${960 + (x + w / 2) * SIZE.wish}px;top:${WISH}px;width:0;height:0`); picture(d, l, SIZE.wish, this.o.sharp); rise(d, 2.7 + i * .34, 1200, 22); x += w + gap })
    move(box, [{ transform: 'none' }, { transform: 'translateY(-134px) scale(.68)' }], SHRINK[0], (SHRINK[1] - SHRINK[0]) * 1000, 'cubic-bezier(.45, 0, .55, 1)')
    // a clock that stands still, for photos: so does everything else
    const at = this.o.now(); setTimeout(() => { if (this.o.now() === at) for (const a of this.after) { a.pause(); a.currentTime = t * 1000 } }, 80)
  }
  private dots() {
    const from = dotsOf(this.year), half = this.year.length * CELL / 2, d = new Float32Array(from.length * 3 * 4)
    // each dot throws three sparks, as if a pen of light passed over it
    from.forEach(([x, y], i) => { for (let k = 0; k < 3; k++) { const r = Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1; d.set([x * SIZE.year / 2, (MIDDLE - YEAR - y * SIZE.year) / 2, .28 + clamp((x + half) / (2 * half)) * 1.35 + (r - .5) * .22 + k * .05, (r * 7.13 + k * .31) % 1], (i * 3 + k) * 4) } })
    return d
  }
  dispose() { this.gone = true; clearTimeout(this.timer); this.row?.cells.forEach((c) => c.stop()); this.after.forEach((a) => a.cancel()); this.root.replaceChildren(); this.letters.clear() }
}

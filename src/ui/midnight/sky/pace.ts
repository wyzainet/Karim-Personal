const LOW = .3
/**
 * Finds out how much this computer can draw. If frames keep arriving late it asks for less; when there is room again for a while, for a little more,
 * but never again as much as was too much. If drawing less doesn't help, the screen itself is slow (many TVs run at 30 Hz over a cable), so that becomes normal. That guess is made only once: on a computer that is simply busy it would have the picture jump between sharp and soft.
 */
export class Pace {
  quality = 1
  /** Even the least is far too much: this computer has no working graphics card. */ hopeless = false
  private best = 1; private beat = 16.7; private slow = 0; private smooth = 0; private avg = 16.7; private first = 0; private floor = 0; private long = 0; private guessed = false
  /** `gap`: ms since the last frame. */
  frame(gap: number) {
    if (gap <= 250) this.long = 0; else if (++this.long < 4) return   // once: the tab was hidden, or the laptop slept. Again and again: the computer is that slow
    this.avg += (gap - this.avg) * .15
    if (gap > this.beat * 1.3) { this.slow += gap > 100 ? 4 : 1; this.smooth = 0 } else if (++this.smooth > 20) this.slow = 0
    const q = this.quality
    if (this.slow >= 12) {
      this.slow = 0; this.smooth = 0
      if (q > LOW) { if (q === 1) this.first = this.avg; this.floor = 0; this.quality = Math.max(LOW, q * .8); this.best = Math.max(LOW, q * .92) }
      else if (this.avg > 90) this.hopeless = ++this.floor > 14
      else if (++this.floor > 3 && !this.guessed && this.avg > this.first * .85) { this.guessed = true; this.beat = this.avg; this.quality = this.best = 1; this.floor = 0 }
    } else if (this.smooth > 1200 && q < this.best) { this.quality = Math.min(this.best, q * 1.12); this.smooth = 0 }
  }
}

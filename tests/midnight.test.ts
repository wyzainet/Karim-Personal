import { describe, expect, it } from 'vitest'
import { line, mood, newYear, timer } from '@/ui/midnight/clock'
import { Pace } from '@/ui/midnight/sky/pace'
import { Programme, afterglow, midnightShow } from '@/ui/midnight/sky/show'

describe('the timer', () => {
  it('shows hours, minutes, seconds and then only the number', () => {
    expect([6127, 3600, 3599.9, 727, 600, 599, 75, 42, 11].map((s) => timer(s * 1000))).toEqual(['1:42:07', '1:00:00', '1:00:00', '12:07', '10:00', '9:59', '1:15', '0:42', '0:11'])
    expect([10, 9.001, 9, 1, 0.001, 0, -5].map((s) => timer(s * 1000))).toEqual(['10', '10', '9', '1', '1', '', ''])
  })
  it('says the right thing, also in a rehearsal days before', () => {
    expect([3700, 61, 60, 21, 20, 11].map((s) => line(s * 1000, 2027))).toEqual(['until 2027', 'until 2027', 'Everyone up', 'Everyone up', 'Find someone to hug', 'Find someone to hug'])
    expect(newYear(Date.UTC(2026, 11, 31, 22))).toBe(2027)
    expect(newYear(Date.UTC(2026, 11, 30, 12))).toBe(2027)
  })
})

describe('the picture', () => {
  it('only gets brighter towards midnight, without jumps', () => {
    let last = mood(-7300)
    for (let t = -7300; t <= 0; t += 0.25) { const m = mood(t); expect(m.awake).toBeGreaterThanOrEqual(last.awake); expect(m.push).toBeGreaterThanOrEqual(last.push); expect(m.strings - last.strings).toBeLessThan(0.05); last = m }
    for (let t = -2; t < 90; t += 0.05) { const a = mood(t), b = mood(t + 0.05); expect(Math.abs(a.breath - b.breath)).toBeLessThan(0.12); expect(Math.abs(a.push - b.push)).toBeLessThan(0.02); expect(Math.abs(a.at - b.at)).toBeLessThan(0.002) }
  })
})

describe('the fireworks', () => {
  const show = midnightShow()
  it('are the same every time', () => expect(midnightShow()).toEqual(show))
  it('fill a minute, and the sky is never empty', () => {
    const at = show.map((s) => s.at).sort((a, b) => a - b), p = new Programme()
    expect(at[0]).toBeLessThan(2); expect(at.at(-1)).toBeGreaterThan(58); expect(at.at(-1)).toBeLessThan(62)
    for (let t = 1.2; t < 62; t += 0.1) expect(p.at(t).some((s) => t < s.at + s.life)).toBe(true)
  })
  it('never light the whole valley more than three times in one second', () => {
    const hard = [...show, ...Array.from({ length: 60 }, (_, k) => afterglow(k)).flat()].filter((s) => !s.soft).map((s) => s.at).sort((a, b) => a - b)
    hard.forEach((t, i) => expect(hard.slice(i).filter((u) => u < t + 1).length).toBeLessThanOrEqual(3))
  })
  it('can be opened at any second, and go on for hours', () => {
    const p = new Programme()
    const late = p.at(30).map((s) => [s.kind, s.at])
    p.at(5); p.at(4000); expect(p.at(30).map((s) => [s.kind, s.at])).toEqual(late)
    for (let t = 70; t < 9000; t += 37) { let near = 0; for (let u = t; u < t + 16; u += 1) near += p.at(u).length; expect(near).toBeGreaterThan(0); expect(p.at(t).length).toBeLessThan(8) }
    expect(p.at(-5)).toEqual([])
  })
  it('stay out of the middle of the words', () => {
    for (const s of show) if (s.kind !== 'comet' && s.kind !== 'mine' && Math.abs(s.x) < 200) expect(s.y).toBeGreaterThan(400)
  })
})

describe('finding the right amount of drawing', () => {
  const run = (cost: (q: number) => number, frames = 4000) => { const p = new Pace(); for (let i = 0; i < frames; i++) p.frame(cost(p.quality)); return p }
  it('draws everything on a good computer', () => expect(run(() => 16.7).quality).toBe(1))
  it('draws less on a slow one, until it is smooth', () => { const cost = (q: number) => Math.max(16.7, 40 * q); expect(cost(run(cost).quality)).toBeLessThan(22) })
  it('is not fooled by a TV that shows 30 frames a second', () => expect(run(() => 33.3).quality).toBe(1))
  it('gives up on the graphics card only when even the least is hopeless', () => { expect(run((q) => 60 + 500 * q, 400).hopeless).toBe(true); expect(run((q) => Math.max(16.7, 120 * q)).hopeless).toBe(false); expect(run(() => 33.3).hopeless).toBe(false) })
  it('does not mind a laptop that slept', () => { const p = new Pace(); for (let i = 0; i < 900; i++) p.frame(i % 300 ? 16.7 : 9000); expect(p.quality).toBe(1) })
  it('does not go back and forth on a busy computer', () => { const p = new Pace(); let was = 1, up = 0; for (let i = 0; i < 9000; i++) { p.frame(Math.max(30, (i % 900 < 450 ? 34 : 80) * (.7 + .3 * p.quality))); if (p.quality > was + .3) up++; was = p.quality } expect(up).toBeLessThan(2) })
  it('still draws less when even 30 is too much', () => { const cost = (q: number) => Math.ceil(70 * q / 33.3) * 33.3; expect(cost(run(cost).quality)).toBeLessThan(34) })
})

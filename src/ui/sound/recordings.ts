/** Turns a recording's name ("oud:62", "fx:pop") into sound, and knows which recordings each track needs. */
import { SR, Biquad, buf, rng, type Pcm } from './dsp'
import { BOOMS, EFFECTS, blastTake, crackleTake, renderFx, type Fx } from './effects'
import { instrument, type Inst } from './instruments'
import { Section } from './score'
import { TRACKS, type TrackName } from './tracks'

/** The echo of a terrace at night: a few walls close by, then a short, soft tail that loses its highs first. */
function room(): Pcm {
  const sec = 1.5
  const ch = [0, 1].map((side) => {
    const r = rng(700 + side), y = buf(sec), bands: [Biquad, number, number][] = [[new Biquad('bp', 350, 0.5), 1.5, 0.9], [new Biquad('bp', 1500, 0.5), 1.15, 0.9], [new Biquad('hp', 3800, 0.6), 0.6, 0.5]]
    for (let i = 0; i < y.length; i++) {
      const t = i / SR
      let v = 0
      for (const [f, d, g] of bands) v += f.tick(r() * 2 - 1) * g * Math.exp(-6.9 * t / d)
      y[i] = v * Math.min(1, t / 0.03) * Math.min(1, (sec - t) / 0.2) * 0.35
    }
    for (let k = 0; k < 7; k++) { const at = Math.round((0.009 + 0.011 * k + r() * 0.008) * SR); y[at]! += (r() < 0.5 ? -1 : 1) * 0.8 * 0.78 ** k }
    return y
  })
  return { sr: SR, ch }
}
export function render(key: string): Pcm {
  const [kind, id] = key.split(':') as [string, string]
  if (kind === 'fx') return renderFx(id as Fx)
  if (kind === 'blast') return blastTake(Number(id))
  if (kind === 'crackle') return crackleTake(Number(id))
  if (kind === 'room') return room()
  return instrument(kind as Inst).make(Number(id))
}
const count = (n: number) => Array.from({ length: n }, (_, i) => i)
export const FX_KEYS = ['room:0', ...Object.keys(EFFECTS).map((k) => `fx:${k}`), ...count(BOOMS).flatMap((i) => [`blast:${i}`, `crackle:${i}`])]
export function needs(name: TrackName): string[] {
  const keys = new Set<string>()
  for (const pass of [0, 1]) for (const p of TRACKS[name].parts) { const s = new Section(p.bars, pass, rng(1)); p.play(s); for (const e of s.ev) keys.add(e.key) }
  return [...keys]
}

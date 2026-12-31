import { useEffect, useRef, type RefObject } from 'react'
import { sound } from '../sound'
import type { Boom } from './sky/engine'
import { sturdy } from '../live/sturdy'

const COUNT = Array.from({ length: 10 }, (_, i) => `/voice/count-${i + 1}.mp3`), WISH = '/voice/happy-new-year.mp3'

/** How long after the start of a recording the word is really heard (its first loud vowel), in ms. */
async function lead(url: string): Promise<number | null> {
  try {
    const r = await sturdy(url); if (!r.ok) return null
    const b = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(await r.arrayBuffer()), x = b.getChannelData(0), n = 480, loud: number[] = []
    for (let i = 0; i + n < x.length; i += n) { let s = 0; for (let j = i; j < i + n; j += 2) s += x[j]! * x[j]!; loud.push(Math.sqrt(s)) }
    const top = Math.max(...loud), at = loud.findIndex((v) => v > top * .38)
    return Math.min(700, Math.max(0, at) * 10)
  } catch { return null }
}
const leads = new Map<string, number>()
/** The ten numbers and the wish, held in memory from early in the evening. */
export function fetchCount() {
  void sound.preload([...COUNT, WISH])
  for (const u of [...COUNT, WISH]) if (!leads.has(u)) void lead(u).then((ms) => { if (ms !== null) leads.set(u, ms) })
}

/** The sound of the last hours, the last minute and midnight, all placed on the show's clock. Gives back what to do when a firework opens. */
export function useScore(now: () => number, midnightAt: number, quiet?: boolean): RefObject<((b: Boom) => void) | undefined> {
  const boom = useRef<((b: Boom) => void) | undefined>(undefined), clock = useRef(now)
  useEffect(() => { clock.current = now }, [now])
  useEffect(() => {
    if (quiet) return
    const left = () => midnightAt - clock.current(), late = left() < -4000, done = new Set<string>()
    let timer: ReturnType<typeof setTimeout> | undefined, off = false, asked = false
    const once = (key: string, f: () => void) => { if (!done.has(key)) { done.add(key); f() } }
    const ask = () => { if (asked) return; asked = true; void sound.ready('lastminute').then(() => sound.ready('party')); fetchCount() }
    /** Everything still to come: when (ms left until midnight) and what. */
    const plan: { at: number; do: () => void; key: string; until: number }[] = [
      { key: 'snow', at: Infinity, until: 60_000, do: () => { sound.music('snow'); sound.loop('wind', { gain: .35 }) } },
      { key: 'ask', at: 150_000, until: 1000, do: ask },
      { key: 'last', at: 60_000, until: 300, do: () => { sound.music('lastminute', { fromMs: Math.max(0, 60_000 - left()), fadeMs: left() > 59_000 ? 500 : 200 }); sound.loop('wind', { gain: .2 }) } },
      { key: 'still', at: 12_000, until: 0, do: () => sound.loop(null, { fadeMs: 1500 }) },
      { key: 'zero', at: 0, until: -2000, do: () => { sound.loop(null); sound.fx('bell'); sound.fx('cheer', { at: 260 }); sound.fx('zaghrouta', { at: 1100, gain: .9 }); sound.fx('cheer', { at: 3000, gain: .8 }) } },
      { key: 'party', at: -6000, until: -Infinity, do: () => sound.music('party', { fadeMs: late ? 600 : 1400 }) },
    ]
    for (let n = 10; n >= 0; n--) { const url = n ? COUNT[n - 1]! : WISH; plan.push({ key: `say${n}`, at: n * 1000, until: n ? n * 1000 - 350 : -2500, do: () => void sound.say(url).catch(() => {}) }) }
    const step = () => {
      if (off) return
      const l = left(); let next = 1000
      for (const p of plan) {
        if (done.has(p.key)) continue
        const at = p.key.startsWith('say') ? p.at + (leads.get(p.at ? COUNT[p.at / 1000 - 1]! : WISH) ?? 60) + 20 : p.at   // earlier, so that the word itself lands on the second
        if (l <= at) { if (l > p.until) once(p.key, p.do); else done.add(p.key) } else next = Math.min(next, l - at)
      }
      timer = setTimeout(step, Math.max(4, next))
    }
    step()
    // each firework is heard a little after it is seen; no more than six in a second, or it becomes noise
    const heard: Record<'booms' | 'rockets', number[]> = { booms: [], rockets: [] }, room = (k: 'booms' | 'rockets', n: number) => { const t = performance.now(); heard[k] = heard[k].filter((x) => t - x < 1000); return heard[k].length < n && !!heard[k].push(t) }
    boom.current = (b) => { if (!b.launch) { if (room('booms', 6)) sound.boom(b.delayMs, Math.min(1.1, b.size * .85)) } else if (room('rockets', 2)) sound.fx('rocket', { at: b.delayMs, gain: .22 * b.size, pitch: 5 - 4 * b.size - 3 * Math.random() }) }
    return () => { off = true; clearTimeout(timer); boom.current = undefined; sound.loop(null) }
  }, [midnightAt, quiet])
  return boom
}

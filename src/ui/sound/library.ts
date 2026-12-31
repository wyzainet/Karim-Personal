/** Fetches and decodes the recordings: small and soon-needed ones first, and never more music in memory than needed. */
import { FX_MS, LOOPS, TRACKS, type Fx, type Loop, type Track } from './tracks'
import { sturdy } from '../live/sturdy'

/** Decoded music is large (about 30 MB a track), so only the last three stay. */
const KEEP = 3
/** what the first minutes of the evening need, in order; everything else follows */
const FIRST: (Fx | Loop)[] = ['pop', 'whoosh', 'slam', 'tick', 'ding', 'stamp', 'snowball', 'drumroll', 'reveal', 'tada', 'cheer', 'wind', 'fire', 'count', 'correct', 'wrong', 'allin']
const MUSIC: Track[] = ['lobby', 'suspense', 'board', 'likely', 'clash', 'who', 'act', 'bluff', 'doodle', 'break', 'awards', 'snow', 'lastminute', 'party']
export interface Clip { buffer: AudioBuffer; /** silence in front, in seconds */ lead: number }

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
const url = (name: string) => `/sound/${name in TRACKS ? 'music' : 'fx'}/${name}.mp3`
export const decode = (data: ArrayBuffer) => new OfflineAudioContext(1, 1, 48000).decodeAudioData(data)

/** Three tries for a shaky connection; a file that isn't there is simply not there. */
async function download(path: string): Promise<ArrayBuffer | null> {
  for (let k = 0; k < 3; k++) {
    if (k) await wait(700 * 3 ** k)
    try {
      const r = await sturdy(path)
      if (r.ok) return await r.arrayBuffer()
      if (r.status < 500) return null
    } catch { /* offline for a moment */ }
  }
  return null
}

export class Library {
  /** effects and loops, decoded, ready to play */
  readonly fx = new Map<Fx | Loop, Clip>()
  private music = new Map<Track, AudioBuffer>()
  private files = new Map<string, Promise<ArrayBuffer | null>>()
  private jobs = new Map<string, Promise<unknown>>()
  private started = false
  /** `inUse` names the tracks that must not be thrown away */
  constructor(private inUse: () => (Track | null | undefined)[], private arrived: () => void) {}

  /** Start fetching everything. Harmless to call again. */
  warm() {
    if (this.started || typeof window === 'undefined') return
    this.started = true
    const small = [...new Set([...FIRST, ...(Object.keys(FX_MS) as Fx[]), ...(Object.keys(LOOPS) as Loop[])])], big = [...MUSIC]
    const worker = async (list: string[], job: (n: never) => Promise<unknown>) => { for (let n = list.shift(); n; n = list.shift()) await job(n as never) }
    void Promise.all([...Array.from({ length: 4 }, () => worker(small, (n: Fx) => this.clip(n))), this.file(big[0]!)]).then(() => Promise.all([worker(big, (n: Track) => this.file(n)), worker(big, (n: Track) => this.file(n))]))
  }
  private file(name: string) {
    let f = this.files.get(name)
    if (!f) {
      f = download(url(name))
      this.files.set(name, f)
      // a failed download may work next time
      void f.then((x) => { if (!x) this.files.delete(name) })
    }
    return f
  }
  /** Do a piece of work once, however many ask for it. */
  private once<T>(key: string, job: () => Promise<T>): Promise<T> {
    let j = this.jobs.get(key) as Promise<T> | undefined
    if (!j) { j = job().finally(() => this.jobs.delete(key)); this.jobs.set(key, j) }
    return j
  }
  clip(name: Fx | Loop): Promise<Clip | null> {
    const have = this.fx.get(name)
    if (have) return Promise.resolve(have)
    return this.once(name, async () => {
      const data = await this.file(name)
      if (!data) return null
      try {
        const buffer = await decode(data), x = buffer.getChannelData(0), end = Math.min(x.length, 3000)
        let i = 0
        while (i < end && Math.abs(x[i]!) < 0.001) i++
        const clip = { buffer, lead: name in LOOPS || i === end ? 0 : Math.max(0, i / buffer.sampleRate - 0.001) }
        this.fx.set(name, clip); this.files.delete(name); this.arrived()
        return clip
      } catch { return null }
    })
  }
  /** The decoded track if it is ready now. */
  track(name: Track): AudioBuffer | undefined {
    const b = this.music.get(name)
    if (b) { this.music.delete(name); this.music.set(name, b) }
    return b
  }
  async ready(name: Track): Promise<boolean> {
    if (!(name in TRACKS)) return false
    if (this.track(name)) return true
    return this.once(name, async () => {
      const data = await this.file(name)
      if (!data) return false
      try { this.music.set(name, await decode(data.slice(0))) } catch { return false }
      const busy = this.inUse()
      for (const old of [...this.music.keys()]) if (this.music.size > KEEP && old !== name && !busy.includes(old)) this.music.delete(old)
      this.arrived()
      return true
    })
  }
}

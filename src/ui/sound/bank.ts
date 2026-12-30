/** The shelf of finished recordings. A worker fills it; everything that plays reads from it. */
import type { Pcm } from './dsp'
import type { Job } from './worker'

const ALL: Job[] = ['effects', 'lobby', 'think', 'clash', 'sneaky', 'dance', 'doodle', 'break', 'finale', 'final10', 'party']
export class Bank {
  readonly tape = new Map<string, AudioBuffer>()
  private ready = new Set<Job>()
  private waiting = new Map<Job, (() => void)[]>()
  private ask?: (jobs: Job[]) => void
  constructor(private onNew: (key: string, b: AudioBuffer) => void = () => {}) {}

  /** Start making everything: effects first, then the tracks in the order of the night. */
  start() {
    if (this.ask) return
    let worker: Worker | undefined
    const inline = async (jobs: Job[]) => {
      // no worker available: make the recordings here, one per idle moment
      const { FX_KEYS, needs, render } = await import('./recordings')
      for (const j of jobs) {
        if (this.ready.has(j)) continue
        for (const k of j === 'effects' ? FX_KEYS : needs(j)) if (!this.tape.has(k)) { this.store(k, render(k)); await new Promise((r) => setTimeout(r, 4)) }
        this.finish(j)
      }
    }
    try {
      worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (e: MessageEvent<{ done?: Job; key: string } & Pcm>) => {
        if (e.data.done) { this.finish(e.data.done); if (this.ready.size === ALL.length) worker?.terminate() } else this.store(e.data.key, e.data)
      }
      worker.onerror = () => { if (this.ready.size < ALL.length) { worker?.terminate(); this.ask = (j) => void inline(j); void inline(ALL) } }
      this.ask = (jobs) => worker!.postMessage(jobs)
    } catch { this.ask = (j) => void inline(j) }
    this.ask(ALL)
  }
  has(j: Job) { return this.ready.has(j) }
  /** Resolves when a track can be played; moves it to the front of the queue. */
  want(j: Job): Promise<void> {
    if (this.ready.has(j)) return Promise.resolve()
    const p = new Promise<void>((r) => { this.waiting.set(j, [...(this.waiting.get(j) ?? []), r]) })
    this.start()
    if (j !== 'effects') this.ask!(['effects', j].filter((x) => !this.ready.has(x as Job)) as Job[])
    return p
  }
  private store(key: string, p: Pcm) {
    const b = new AudioBuffer({ length: p.ch[0]!.length, numberOfChannels: p.ch.length, sampleRate: p.sr })
    p.ch.forEach((c, i) => b.copyToChannel(c as Float32Array<ArrayBuffer>, i))
    this.tape.set(key, b)
    this.onNew(key, b)
  }
  private finish(j: Job) { this.ready.add(j); this.waiting.get(j)?.forEach((r) => r()); this.waiting.delete(j) }
}

/** Makes the recordings off the main thread. In: a list of jobs. Out: one recording at a time, then "done" for each track. */
import { FX_KEYS, needs, render } from './recordings'
import type { TrackName } from './tracks'

export type Job = TrackName | 'effects'
const me = self as unknown as { onmessage: (e: MessageEvent<Job[]>) => void; postMessage: (m: unknown, transfer?: Transferable[]) => void }
const made = new Set<string>()
let queue: Job[] = [], busy = false

/** The newest request goes to the front of the queue. */
me.onmessage = (e) => { queue = [...e.data, ...queue.filter((j) => !e.data.includes(j))]; if (!busy) void run() }
const breathe = () => new Promise<void>((r) => setTimeout(r, 0))
async function run() {
  busy = true
  while (queue.length) {
    const job = queue[0]!, todo = (job === 'effects' ? FX_KEYS : needs(job)).filter((k) => !made.has(k))
    let jumped = false
    for (const key of todo) {
      const p = render(key)
      made.add(key)
      me.postMessage({ key, ...p }, p.ch.map((c) => c.buffer as ArrayBuffer))
      await breathe()
      if (queue[0] !== job) { jumped = true; break }
    }
    if (!jumped) { queue.shift(); me.postMessage({ done: job }) }
  }
  busy = false
}

import { active, type TvView, type PhoneView } from '@/engine/show'
import type { PlayerId } from '@/engine/types'
import { MemoryStore } from '@/server/memory'
import { Service } from '@/server/service'
import { LocalLive, type LiveMessage } from '@/server/live'
import type { Store } from '@/server/store'
import { SECRETS } from '@/content/secrets'
import { GENERATIONS } from '@/content/types'

/** Plays a whole night through the real server code with a clock we control. */
export class Night {
  t = 1_800_000_000_000
  live = new LocalLive()
  seen: LiveMessage[] = []
  svc: Service
  code = ''
  tv = ''
  pass: Record<string, string> = {}
  ids: string[] = []
  kinds: string[] = []
  constructor(public store: Store) {
    this.svc = new Service(store, this.live, 'test-secret')
    const pub = this.live.publish.bind(this.live)
    this.live.publish = async ms => { this.seen.push(...ms); if (this.seen.length > 5000) this.seen.splice(0, 2500); return pub(ms) }
  }
  static memory() {
    const s = new MemoryStore()
    const n = new Night(s)
    s.clock = () => n.t
    return n
  }
  async open(rehearsal = false) {
    const r = (await this.svc.create({ rehearsal, midnightAt: this.t + 5 * 3600_000 })) as unknown as { pass: string; view: TvView }
    this.tv = r.pass; this.code = r.view.code
    return r.view
  }
  async join(name: string, gen = GENERATIONS[this.ids.length % 4]!, hostKey?: string) {
    const r = (await this.svc.join({ code: this.code, name, gen, hostKey })) as unknown as { pass: string; id: string; view: PhoneView }
    this.pass[r.id] = r.pass; this.ids.push(r.id)
    // like a real guest, answer three questions while waiting; Who Said That? needs them
    const n = this.ids.length
    await this.svc.profile({ pass: r.pass, secrets: [0, 1, 2].map(k => SECRETS[(n * 3 + k) % SECRETS.length]!).map(q => ({ q: q.id, a: `${n}. ${q.example}` })) })
    return r.id
  }
  state = async () => (await this.store.load(this.code))!
  async keepAlive(ids = this.ids) { for (const id of ids) await this.store.seen(this.code, id, false); await this.store.seen(this.code, 'tv', false) }
  /** everyone in `ids` does what a pretend player would do on this screen */
  async act(ids: PlayerId[]) {
    const l = await this.state()
    if (l.state.phase.accepting || l.state.phase.endsAt) {
      const acts = active(l.players).filter(p => ids.includes(p.id)).flatMap(p => this.svc.botPlan(l, p).map(a => ({ id: p.id, ...a }))).sort((a, b) => a.at - b.at)
      const { opensAt, endsAt, id } = l.state.phase
      let alive = this.t
      for (const a of acts) {
        this.t = Math.max(this.t, Math.round(opensAt + a.at * ((endsAt ?? opensAt + 20_000) - opensAt)))
        // real phones say hello all the time; on a long screen (drawing: 75 s) nobody may fall asleep between two answers
        if (this.t - alive > 8000) { alive = this.t; await this.keepAlive(ids) } else await this.store.seen(this.code, a.id, false)
        const r = await this.svc.send({ pass: this.pass[a.id]!, phaseId: id, key: a.key, value: a.value, at: this.t })
        if (r.result === 'moved') break
      }
    }
  }
  /** play one screen to its end */
  async step(ids = this.ids) {
    const before = (await this.state()).state.phase
    this.kinds.push(before.kind)
    await this.keepAlive(ids)
    await this.act(ids)
    const now = await this.state()
    if (now.state.phase.id === before.id) {
      if (before.closesAt !== null) this.t = Math.max(this.t, now.state.phase.closesAt ?? 0) + 60
      else this.t += 5000
      await this.keepAlive(ids)
      if (before.closesAt !== null) await this.svc.advance({ pass: this.tv, phaseId: before.id })
      else await this.svc.host({ pass: this.tv, cmd: { c: 'next' }, phaseId: before.id })
    }
    return (await this.state()).state.phase
  }
  async playAll(ids = this.ids, hook?: (kind: string) => Promise<void>) {
    for (let i = 0; i < 900; i++) {
      const p = await this.step(ids)
      await hook?.(p.kind)
      if (p.kind === 'after') return
    }
    throw new Error('the night never ended')
  }
}

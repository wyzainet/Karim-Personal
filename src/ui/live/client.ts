import type { HostCmd, PhoneView, TvView } from '@/engine/show'
import type { LiveInfo } from '@/server/live'
import { sturdy } from './sturdy'

type View = TvView | PhoneView
export type Link = 'joining' | 'ok' | 'weak' | 'lost' | 'ended'
export interface Snapshot<V extends View = View> {
  view: V | null
  /** small updates for the current screen: who answered, teammates' ideas */
  live: Record<string, any>
  link: Link
  /** what this phone has sent for the current screen, before and after the server confirms it */
  sent: Record<string, unknown>
  /** set when the show can't let this device in any more */
  error: string | null
}
export interface SendResult { result: 'ok' | 'closed' | 'moved' | 'paused' | 'refused' | 'lost' | 'early' | 'busy'; message?: string; saved?: unknown }

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms))
const mono = () => performance.now()

export class ApiError extends Error { constructor(message: string, public status: number) { super(message) } }

export async function api<T = any>(op: string, body: object = {}, timeout = 6000, path = '/api/r'): Promise<T> {
  const r = await sturdy(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op, ...body }), signal: AbortSignal.timeout(timeout) })
  const j = await r.json().catch(() => null)
  // The show always answers in JSON. Anything else comes from the network in between, so it counts as no connection: whoever asked tries again.
  if (!j) { if (r.status === 403 || r.status === 429) checkpoint(); throw new ApiError('No connection. Trying again…', 503) }
  if (!r.ok) throw new ApiError(j.error ?? 'Something went wrong.', r.status)
  stoppedAt = 0
  return j
}

/**
 * With a whole family on one Wi-Fi, the hosting's own protection sometimes wants to see a real browser before it lets a phone through.
 * Only a page that loads can show that, not a request in the background. A small hidden page does it without anybody noticing.
 * If that doesn't help, the page loads again, once a minute at most: everybody keeps their seat.
 */
let stoppedAt = 0, triedAt = -Infinity
function checkpoint() {
  if (typeof document === 'undefined') return
  const t = performance.now()
  if (!stoppedAt) stoppedAt = t
  if (t - triedAt > 20_000) {
    triedAt = t
    const f = document.createElement('iframe')
    f.src = `/ok.txt?${Date.now()}`; f.tabIndex = -1; f.ariaHidden = 'true'
    f.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;border:0;opacity:0;pointer-events:none'
    document.body.append(f)
    setTimeout(() => f.remove(), 18_000)
  }
  // the TV gets its screens from the live channel meanwhile and would lose its sound, so it waits longer
  if (t - stoppedAt < (location.pathname.startsWith('/tv') ? 45_000 : 9000)) return
  try {
    if (Date.now() - Number(sessionStorage.getItem('checkpoint') ?? 0) < 60_000) return
    sessionStorage.setItem('checkpoint', String(Date.now()))
  } catch { return }
  location.reload()
}

/**
 * Keeps one device in step with the show.
 * Changes arrive on a live channel; a regular check-in over HTTP catches anything missed, so losing a message never matters.
 */
export class ShowClient<V extends View = View> {
  private snap: Snapshot<V> = { view: null, live: {}, link: 'joining', sent: {}, error: null }
  private subs = new Set<() => void>()
  private reactSubs = new Set<(e: { e: number; id: string }) => void>()
  private samples: { rtt: number; offset: number; at: number }[] = []
  private v = 0
  private next: { v: number; view: V } | null = null
  private liveN = -1
  private timers = new Set<ReturnType<typeof setTimeout>>()
  private channelUp = false
  private closeChannel = () => {}
  private lastOk = 0
  private dead = false
  private build: string | null = null
  private started = false

  constructor(readonly pass: string, readonly kind: 'tv' | 'phone') {}

  // ---------- for React ----------
  get = () => this.snap
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  onReact = (f: (e: { e: number; id: string }) => void) => { this.reactSubs.add(f); return () => { this.reactSubs.delete(f) } }
  private nextSubs = new Set<(view: V, inMs: number) => void>()
  /** the next screen is known and starts in inMs: time for the TV to pull its big scarf across */
  onNext = (f: (view: V, inMs: number) => void) => { this.nextSubs.add(f); return () => { this.nextSubs.delete(f) } }
  private set(p: Partial<Snapshot<V>>) { this.snap = { ...this.snap, ...p }; this.subs.forEach(f => f()) }

  // ---------- one clock for everybody ----------
  /** Server time now. Uses the device's stopwatch, never its wall clock, which guests may have set wrong. Right after a sleep only the wall clock is left: then `skew`, how wrong it was, puts it right. */
  private server = () => mono() + (this.best()?.offset ?? Date.now() + this.skew - mono())
  private skew = 0
  /** What this screen should be showing. If the TV gets its picture late (casting), it draws that much ahead so the picture lands on time. */
  now = () => this.server() + (this.kind === 'tv' ? this.snap.view?.tvDelay ?? 0 : 0)
  private best() { return this.samples.reduce<(typeof this.samples)[number] | null>((a, s) => (!a || s.rtt + (mono() - s.at) / 2000 < a.rtt + (mono() - a.at) / 2000 ? s : a), null) }
  private sample(t0: number, t1: number, now: number) {
    this.samples.push({ rtt: t1 - t0, offset: now + (t1 - t0) / 2 - t1, at: t1 })
    if (this.samples.length > 12) this.samples.shift()
    this.skew = now + (t1 - t0) / 2 - Date.now()
  }
  private async call<T extends { now: number }>(op: string, body: object, timeout?: number): Promise<T> {
    const t0 = mono()
    const r = await api<T>(op, { pass: this.pass, ...body }, timeout)
    const t1 = mono()
    if (r.now) this.sample(t0, t1, r.now)
    this.lastOk = t1
    if (this.snap.link !== 'ok') this.set({ link: 'ok' })
    return r
  }

  // ---------- life ----------
  start() {
    if (this.started) return
    this.started = true; this.dead = false
    document.addEventListener('visibilitychange', this.onVisible)
    window.addEventListener('online', this.onOnline)
    window.addEventListener('pageshow', this.onOnline)
    void this.hello().then(() => { for (const d of [150, 300, 450]) this.later(d, () => void this.check()) })
    this.loop()
  }
  stop() {
    this.dead = true; this.started = false
    document.removeEventListener('visibilitychange', this.onVisible)
    window.removeEventListener('online', this.onOnline)
    window.removeEventListener('pageshow', this.onOnline)
    this.timers.forEach(clearTimeout); this.timers.clear()
    this.closeChannel()
  }
  private later(ms: number, f: () => void) {
    const t = setTimeout(() => { this.timers.delete(t); if (!this.dead) f() }, Math.max(0, ms))
    this.timers.add(t)
    return t
  }
  private onVisible = () => {
    if (document.visibilityState === 'hidden') {
      navigator.sendBeacon?.('/api/r', new Blob([JSON.stringify({ op: 'check', pass: this.pass, v: this.v, hidden: true })], { type: 'application/json' }))
    } else this.onOnline()
  }
  private onOnline = () => {
    // the stopwatch may have stopped while the phone slept
    this.samples = []
    void this.hello()
  }
  private hello = async (): Promise<void> => {
    if (this.dead) return
    try {
      const r = await this.call<any>('hello', {}, 5000)
      this.take(r.v, r.view, r.live)
      if (this.build && r.build && r.build !== this.build) location.reload()
      this.build = r.build
      if (!this.channelUp) await this.openChannel(r.liveInfo)
    } catch (e) { this.fail(e); if (!this.dead && this.snap.link !== 'ended') this.later(1000, () => void this.hello()) }
  }
  private fail(e: unknown) {
    if (e instanceof ApiError && (e.status === 401 || e.status === 404 || e.status === 410)) { this.set({ link: 'ended', error: e.message }); this.stop(); return }
    const quiet = mono() - this.lastOk
    this.set({ link: quiet > 9000 ? 'lost' : quiet > 3500 ? 'weak' : this.snap.link })
  }
  private async openChannel(info: LiveInfo) {
    this.closeChannel()
    const take = (event: string, p: any) => {
      if (event === 'view') this.take(p.v, p.view)
      else if (event === 'live') this.takeLive(p)
      else if (event === 'react') this.reactSubs.forEach(f => f(p))
    }
    if (info.kind === 'sse') {
      const es = new EventSource(`/api/live?topic=${info.topic}`)
      es.onopen = () => { this.channelUp = true }
      es.onerror = () => { this.channelUp = false }
      es.onmessage = m => { const d = JSON.parse(m.data); take(d.event, d.payload) }
      this.closeChannel = () => { es.close(); this.channelUp = false }
      return
    }
    const { RealtimeClient } = await import('@supabase/realtime-js')
    if (this.dead) return
    const rt = new RealtimeClient(`${info.url.replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: info.key }, heartbeatIntervalMs: 10_000 })
    const ch = rt.channel(info.topic, { config: { broadcast: { self: false }, private: false } })
    for (const ev of ['view', 'live', 'react']) ch.on('broadcast', { event: ev }, m => take(ev, m.payload))
    ch.subscribe(status => { this.channelUp = status === 'SUBSCRIBED'; if (this.channelUp) void this.check() })
    this.closeChannel = () => { this.channelUp = false; void rt.removeAllChannels(); void rt.disconnect() }
  }

  // ---------- receiving ----------
  private take(v: number, view?: V, live?: Record<string, unknown> | null) {
    if (view) {
      const cur = this.next ?? (this.snap.view ? { v: this.v, view: this.snap.view } : null)
      if (!cur || v >= cur.v) {
        const same = this.snap.view?.phase.id === view.phase.id
        const early = view.phase.startsAt - this.now()
        if (same || !this.snap.view || early <= 15) this.show(v, view)
        else {
          // everyone turns the page at the same moment
          this.next = { v, view }
          this.later(early, () => { if (this.next?.view === view) this.show(v, view) })
          this.nextSubs.forEach(f => f(view, early))
        }
      }
    }
    if (live) this.takeLive({ phaseId: view?.phase.id ?? this.snap.view?.phase.id, ...live })
  }
  private show(v: number, given: V) {
    const view = this.alone(given)
    const same = this.snap.view?.phase.id === view.phase.id
    this.v = v; this.next = null
    if (!same) this.liveN = -1
    const mine = view.who === 'phone' ? (view as PhoneView).mine : {}
    this.set({ view, live: same ? this.snap.live : {}, sent: same ? { ...this.snap.sent, ...mine } : mine })
    this.plan()
  }
  private takeLive(p: any) {
    const cur = this.snap.view
    if (!cur || p.phaseId !== cur.phase.id) return
    if (typeof p.n === 'number') { if (p.n < this.liveN) return; this.liveN = p.n }
    if (p.people && cur.who === 'tv') this.set({ view: { ...cur, people: p.people, hostJoined: p.hostJoined, hostKey: p.hostJoined ? null : (cur as TvView).hostKey } as V })
    this.set({ live: { ...this.snap.live, ...p } })
  }

  // ---------- moving on ----------
  private planned: ReturnType<typeof setTimeout> | null = null
  private plan(extra = 0) {
    if (this.planned) { clearTimeout(this.planned); this.timers.delete(this.planned) }
    this.planned = null
    const p = this.snap.view?.phase
    if (!p || p.closesAt === null || p.pausedAt !== null) return
    const mine = this.kind === 'tv' ? 50 : (this.snap.view as PhoneView).me.host ? 1500 : 2500 + Math.random() * 2000
    // a phone that hears nothing when the screen should have turned asks right away; the message may have got lost
    if (this.kind === 'phone' && !extra) this.later(p.closesAt - this.server() + 750 + Math.random() * 400, () => { if (this.snap.view?.phase.id === p.id && !this.next && document.visibilityState === 'visible') void this.check() })
    this.planned = this.later(p.closesAt - this.server() + mine + extra, async () => {
      if (this.snap.view?.phase.id !== p.id || this.next) return
      try {
        const r = await this.call<any>('advance', { phaseId: p.id })
        if (r.view) this.take(r.v, r.view)
        if (this.snap.view?.phase.id === p.id && !this.next) this.plan(Math.max(250, (r.retryInMs ?? 1500) - Math.max(0, p.closesAt! - this.server())))
      } catch (e) { this.fail(e); this.plan(700) }
    })
  }

  private loop() {
    const base = this.kind === 'tv' ? 2000 : 3000
    this.later(this.channelUp ? base + (Math.random() - 0.5) * 1000 : 1000, async () => {
      if (document.visibilityState === 'visible' || this.kind === 'tv') { await this.check(); const v = this.snap.view, o = v && this.alone(v); if (o !== v) this.set({ view: o }) }
      this.loop()
    })
  }
  /** No answer from the server around midnight, or the TV is dark: this screen starts the countdown by itself, so a dead connection can't take the New Year away. */
  private alone(v: V): V {
    if (v.midnight || v.midnightOff || v.rehearsal) return v
    const left = v.midnightAt - this.server()
    if (left > 40_000 || left < -180_000) return v
    // a TV that is there takes over 40 seconds before midnight. Ten seconds later a phone knows that nobody is going to tell it
    if (this.kind === 'tv' ? mono() - this.lastOk < 5000 : left > 30_000) return v
    return { ...v, midnight: { mode: 'auto', since: this.server() } }
  }
  private touched = false
  /** Any tap brings back someone the game had stopped waiting for. */
  touch = () => { if (this.kind === 'phone' && (this.snap.view as PhoneView | null)?.away && !this.touched) { this.touched = true; void this.check() } }
  check = async () => {
    if (this.dead) return
    try {
      // arrivals don't change the show's version, and neither does a break that runs late, so then the host's phone asks for the whole picture
      const at = this.snap.view, full = at?.who === 'phone' && ['lobby', 'break'].includes(at.phase.kind) && (at as unknown as PhoneView).me.host
      const r = await this.call<any>('check', { v: this.next?.v ?? this.v, ...(this.touched ? { touch: true } : {}), ...(full ? { full: true } : {}) }, 2500)
      this.touched = false
      this.take(r.v, r.view, r.live)
    } catch (e) { this.fail(e) }
  }

  // ---------- sending ----------
  /** Shows the answer as sent at once, then keeps trying until the server has it or the question closes. */
  send = async (key: string, value: unknown): Promise<SendResult> => {
    const view = this.snap.view
    if (!view) return { result: 'lost' }
    const { id, closesAt } = view.phase
    const at = Math.round(this.now())
    const had = this.snap.sent[key]
    this.set({ sent: { ...this.snap.sent, [key]: value } })
    const undo = () => { if (this.snap.view?.phase.id === id) { const s = { ...this.snap.sent }; if (had === undefined) delete s[key]; else s[key] = had; this.set({ sent: s }) } }
    for (let i = 0; ; i++) {
      try {
        const r = await this.call<any>('send', { phaseId: id, key, value, at }, 2500)
        if (r.result === 'early') { await wait(200); continue }
        if (r.view) this.take(r.v, r.view)
        if (r.live) this.takeLive({ phaseId: id, ...r.live })
        if (r.result !== 'ok') undo()
        else if (r.saved !== undefined && this.snap.view?.phase.id === id) this.set({ sent: { ...this.snap.sent, [key]: r.saved } })
        return r
      } catch (e) {
        this.fail(e)
        if (e instanceof ApiError && e.status < 500) { undo(); return { result: 'refused', message: e.message } }
        if ((closesAt !== null && this.now() > closesAt) || i > 12) { undo(); return { result: 'lost' } }
        await wait([250, 500, 1000, 2000][Math.min(i, 3)]!)
      }
    }
  }
  host = async (cmd: HostCmd | { c: string; [k: string]: unknown }) => {
    const body = { cmd, phaseId: this.snap.view?.phase.id }
    // a command with a key counts once however often it arrives, so it can safely be sent again
    for (let i = 0; ; i++) try {
      const r = await this.call<any>('host', body)
      if (r.view) this.take(r.v, r.view)
      return r
    } catch (e) { if (!('k' in cmd) || i > 1 || (e instanceof ApiError && e.status < 500)) throw e }
  }
  private lastReact = 0
  react = (emoji: number) => {
    if (mono() - this.lastReact < 700) return false
    this.lastReact = mono()
    void api('react', { pass: this.pass, emoji }, 2500).catch(() => {})
    return true
  }
  op = async (op: string, body: object, timeout = 8000) => { const r = await this.call<any>(op, body, timeout); if (r.view) this.take(r.v, r.view); return r }
}

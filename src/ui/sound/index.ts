/**
 * The sound of the show. Everything is made in the browser; nothing is downloaded except the host's recorded voice.
 *
 *   import { sound } from '@/ui/sound'
 *   button.onclick = () => sound.unlock()      // browsers only allow sound after a click
 *   sound.music('lobby'); sound.fx('pop', { pitch: tone(i) }); const { durationMs } = await sound.say('/voice/hello.mp3')
 *
 * Safe to import on the server. The first call to any method starts making the recordings in a worker (about 5 s on a
 * laptop, effects first), so call `sound.warm()` as soon as the TV page opens. Phones should not import this module.
 */
import { Bank } from './bank'
import { BOOMS, type Fx } from './effects'
import { Band, Desk, Stage, type Seat } from './player'
import type { TrackName } from './tracks'

export type { Fx } from './effects'
export type Track = TrackName
export interface Volumes { music: number; fx: number; voice: number; muted: boolean }

/** Semitones for the i-th thing in a row (names popping up, words guessed). Any mix of them is in tune with every track. */
export const tone = (i: number) => [0, 5, 7, 12, 17, 19][((i % 6) + 6) % 6]!
/** How long each effect lasts, in ms, until it has faded to a whisper. `drumroll` stops dead at 2200. `count` lands at 900, `firework` bursts at 620. */
export const FX_MS: Record<Fx, number> = {
  pop: 160, whoosh: 540, slam: 900, gong: 2200, tick: 90, allin: 900, buzzer: 780, ding: 950, drumroll: 2200, tada: 1900, wahwah: 2300, boing: 700,
  slideUp: 950, slideDown: 1000, count: 1300, stamp: 300, snap: 220, cheer: 2900, firework: 2400, bell: 4200, reveal: 1500, pageflip: 360, sparkle: 1500, zaghrouta: 3000, laugh: 1300,
}
/** Big effects push the music down for a moment: [how far, for how long in seconds] */
const DIP: Partial<Record<Fx, [number, number]>> = { slam: [0.6, 0.5], gong: [0.6, 1.2], tada: [0.45, 1.5], wahwah: [0.35, 2.1], buzzer: [0.5, 0.7], cheer: [0.6, 2.2], bell: [0.4, 2.8], reveal: [0.5, 1.1], drumroll: [0.45, 2.2], zaghrouta: [0.55, 2.6], allin: [0.7, 0.6] }
/** These open with a bang, so they start at once instead of waiting for the old track to fade. */
const BANG: Track[] = ['dance', 'finale', 'final10', 'party']
const KEY = 'countdown-show-volumes', TICK = 50, AHEAD = 0.2
const START: Volumes = { music: 0.8, fx: 0.8, voice: 0.8, muted: false }
const knob = (v: number) => (Math.min(1, Math.max(0, v)) / 0.8) ** 2

class Sound {
  private ctx?: AudioContext
  private desk?: Desk
  private stage?: Stage
  private bank = new Bank((key, b) => { if (key === 'room:0' && this.desk) this.desk.echo.buffer = b })
  private band?: Band
  private fading = new Set<Band>()
  private wanted: Track | null = null
  private seats = new Map<Track, Seat>()
  private listeners = new Set<() => void>()
  private timer?: ReturnType<typeof setInterval>
  private wasRunning = false
  private lastTick = 0
  private lastTime = 0
  private frozen = 0
  private ahead = AHEAD
  private dipEnds = 0
  private vols?: Volumes
  // the host's voice
  private files = new Map<string, Promise<ArrayBuffer | null>>()
  private clips = new Map<string, { buffer: AudioBuffer; gain: number }>()
  private speaking?: { src: AudioBufferSourceNode; gain: GainNode }
  private sayId = 0

  // ------------------------------------------------------------ on and off
  /** Start making the recordings. Harmless to call again. */
  warm() { if (typeof window !== 'undefined') this.bank.start() }

  /** Call inside a click. True once sound is really coming out. */
  async unlock(): Promise<boolean> {
    if (typeof window === 'undefined') return false
    this.warm()
    const ctx = this.open()
    if (ctx.state !== 'running') await Promise.race([ctx.resume().catch(() => {}), wait(800)])
    // a context can say "running" while its clock stands still, so watch the clock
    for (let k = 0, t = ctx.currentTime; k < 40 && ctx === this.ctx; k++) { if (ctx.state === 'running' && ctx.currentTime > t) break; await wait(25) }
    this.tick()
    return this.running
  }
  get running() { return this.ctx?.state === 'running' && this.ctx.currentTime > 0 }
  /** Called whenever sound starts or stops, the track changes, or a volume changes. */
  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => { this.listeners.delete(cb) }
  }
  private changed() { for (const cb of [...this.listeners]) cb() }

  private open(): AudioContext {
    if (this.ctx) return this.ctx
    const ctx = new AudioContext({ sampleRate: 48000, latencyHint: 'interactive' })
    this.ctx = ctx
    this.desk = new Desk(ctx)
    this.stage = new Stage(this.desk)
    const room = this.bank.tape.get('room:0')
    if (room) this.desk.echo.buffer = room
    this.turnKnobs(0)
    ctx.onstatechange = () => { if (ctx === this.ctx) this.tick() }
    if (!this.timer) {
      this.timer = setInterval(this.tick, TICK)
      // after sleep, a hidden tab or an unplugged TV: carry on at the first sign of life
      for (const e of ['visibilitychange', 'focus', 'pageshow', 'pointerdown', 'keydown']) window.addEventListener(e, this.wake, { passive: true })
      navigator.mediaDevices?.addEventListener?.('devicechange', this.wake)
    }
    return ctx
  }
  private wake = () => {
    if (this.ctx && this.ctx.state !== 'running' && this.ctx.state !== 'closed') void this.ctx.resume().catch(() => {})
    this.tick()
  }
  /** The heartbeat: watches the clock and books the next notes. */
  private tick = () => {
    const ctx = this.ctx
    if (!ctx || !this.desk) return
    const now = performance.now(), gap = this.lastTick ? (now - this.lastTick) / 1000 : 0, moved = ctx.currentTime - this.lastTime
    this.lastTick = now; this.lastTime = ctx.currentTime
    const on = this.running
    if (on !== this.wasRunning) { this.wasRunning = on; this.changed() }
    if (!on) { if (gap > 0 && this.wantsRevival) void ctx.resume().catch(() => {}); return }
    // the laptop slept: effects still waiting belong to a moment that has passed
    if (gap > 2 && moved < gap - 1.5) this.newScene()
    // the clock stands still although the browser says it runs: the sound card changed, so begin again on the new one
    this.frozen = moved > 0 ? 0 : this.frozen + gap
    if (this.frozen > 3) { this.rebuild(); return }
    // when the page is busy or hidden the heartbeat comes late, so look further ahead until it is steady again
    const need = document.hidden ? 1.6 : gap > 0.1 ? Math.min(1.6, gap * 1.6 + 0.1) : AHEAD
    this.ahead = Math.max(need, this.ahead - gap * 0.1, AHEAD)
    if (this.wanted && !this.band) this.begin(this.wanted, undefined)
    this.band?.fill(ctx.currentTime + this.ahead)
    for (const b of this.fading) b.fill(ctx.currentTime + this.ahead)
  }
  private get wantsRevival() { return this.wasRunning || this.wanted !== null }
  private rebuild() {
    const old = this.ctx!
    this.frozen = 0
    this.seat()
    this.band = undefined; this.fading.clear(); this.speaking = undefined
    this.ctx = undefined; this.desk = undefined; this.stage = undefined
    void old.close().catch(() => {})
    void this.open().resume().catch(() => {})
  }

  // ------------------------------------------------------------ effects
  /** Play an effect now, or `at` ms from now. `pitch` is in semitones; use `tone(i)` for things in a row. */
  fx(name: Fx, opts: { at?: number; pitch?: number; gain?: number } = {}) {
    this.warm()
    if (!this.running) return
    const b = this.bank.tape.get(`fx:${name}`), ctx = this.ctx!, stage = this.stage!
    if (!b || stage.size > 90) return
    const t = ctx.currentTime + 0.005 + Math.max(0, opts.at ?? 0) / 1000
    stage.play(b, t, { gain: opts.gain ?? 1, rate: 2 ** ((opts.pitch ?? 0) / 12) })
    const dip = DIP[name]
    if (dip) this.dip(t, dip[0] ** Math.min(1, opts.gain ?? 1), dip[1])
  }
  private dip(t: number, to: number, sec: number) {
    const p = this.desk!.underFx.gain
    this.dipEnds = Math.max(t + sec, this.dipEnds)
    p.cancelScheduledValues(t)
    p.setTargetAtTime(to, t, 0.025)
    p.setTargetAtTime(1, this.dipEnds, 0.3)
  }
  /**
   * One real firework, `delayMs` after its flash. The later the sound, the further away it is: quieter and duller.
   * `size` runs from 0.2 (a popper) to 1 (shakes the windows). Some leave a crackling tail.
   */
  boom(delayMs: number, size: number) {
    this.warm()
    if (!this.running) return
    const stage = this.stage!, k = Math.floor(Math.random() * BOOMS), blast = this.bank.tape.get(`blast:${k}`), crackle = this.bank.tape.get(`crackle:${k}`)
    if (!blast || !crackle || stage.size > 40) return
    const s = Math.min(1.2, Math.max(0.05, size)), far = Math.min(1, Math.max(0, delayMs) / 2500), t = this.ctx!.currentTime + 0.005 + Math.max(0, delayMs) / 1000, pan = Math.random() * 1.2 - 0.6
    stage.play(blast, t, { gain: 0.85 * s ** 0.8 * (1 - 0.6 * far), rate: (1.32 - 0.42 * s) * (0.94 + Math.random() * 0.12), pan, dull: 450 + 11000 * (1 - far) ** 2.4 })
    if (Math.random() < 0.3 + 0.5 * s) stage.play(crackle, t + 0.35 + Math.random() * 0.5, { gain: 0.9 * s ** 0.6 * (1 - 0.75 * far), rate: 0.85 + Math.random() * 0.35, pan: pan * 0.8, dull: 2500 + 12000 * (1 - far) ** 2 })
  }
  /** Call on every change of scene: silences effects that are playing or still waiting, within 60 ms. Music and voice go on. */
  newScene() {
    if (!this.stage) return
    this.stage.clear()
    const now = this.ctx!.currentTime, p = this.desk!.underFx.gain
    this.dipEnds = 0
    p.cancelScheduledValues(now); p.setTargetAtTime(1, now, 0.15)
  }

  // ------------------------------------------------------------ music
  /** The track that is playing or waiting for the first click. */
  get track(): Track | null { return this.wanted }
  /**
   * Change the music; null fades to silence. A track that comes back carries on with its next section instead of
   * starting over. `final10` hits on the second from the moment it is called and lands on zero after exactly 10 s;
   * if fewer are left, pass `fromMs` (3000 starts at "7").
   */
  music(track: Track | null, opts: { fadeMs?: number; fromMs?: number } = {}) {
    if (track === this.wanted && !(track && this.band?.over)) return
    this.wanted = track
    this.warm()
    this.leave(opts.fadeMs ?? (track && BANG.includes(track) ? 220 : track ? 800 : 900))
    if (track && this.running) this.begin(track, opts)
    this.changed()
  }
  private seat() { if (this.band && !this.band.over) { const next = this.band.next(); if (next) this.seats.set(this.band.name, next) } }
  private leave(fadeMs: number) {
    const b = this.band
    if (!b) return
    this.seat()
    this.band = undefined
    b.stop(Math.max(0.03, fadeMs / 1000))
  }
  private begin(track: Track, opts?: { fadeMs?: number; fromMs?: number }) {
    if (!this.bank.has(track)) { void this.bank.want(track).then(() => { if (this.wanted === track && !this.band) this.tick() }); return }
    const now = this.ctx!.currentTime, slow = opts?.fadeMs ?? 0
    // the newcomer enters on its own first beat while the old track is on its way out
    const start = now + (BANG.includes(track) || !opts ? 0.04 : Math.min(0.5, (opts.fadeMs ?? 800) / 2000))
    this.band = new Band(this.desk!, this.bank.tape, track, start - (opts?.fromMs ?? 0) / 1000, track === 'final10' ? undefined : this.seats.get(track), slow >= 1500 ? slow / 2000 : 0)
    this.band.fill(now + this.ahead)
  }

  // ------------------------------------------------------------ the host's voice
  /**
   * Speak a recorded line; the music dips by 12 dB while it lasts. `offsetMs` starts partway in, for a TV that reloads.
   * Resolves as the line begins, with the length of the whole clip. If the file is missing it resolves with 0, and if
   * sound is off it still gives the length, so scenes can keep the same rhythm.
   */
  async say(url: string, opts: { offsetMs?: number } = {}): Promise<{ durationMs: number }> {
    const id = ++this.sayId
    this.hush(0.08)
    const clip = await this.clip(url)
    if (!clip) { if (id === this.sayId) this.unduck(); return { durationMs: 0 } }
    const { buffer, gain } = clip, durationMs = Math.round(buffer.duration * 1000), from = (opts.offsetMs ?? 0) / 1000
    if (id !== this.sayId || !this.running || from >= buffer.duration) { if (id === this.sayId) this.unduck(); return { durationMs } }
    const ctx = this.ctx!, t = ctx.currentTime + 0.02, src = new AudioBufferSourceNode(ctx, { buffer }), g = new GainNode(ctx, { gain: 0 })
    g.gain.setValueAtTime(from ? 0 : gain, t); g.gain.linearRampToValueAtTime(gain, t + (from ? 0.05 : 0.001))
    src.connect(g).connect(this.desk!.voiceVol)
    src.start(t, Math.max(0, from))
    this.speaking = { src, gain: g }
    const p = this.desk!.underVoice.gain, end = t + buffer.duration - from
    p.cancelScheduledValues(0); p.setTargetAtTime(0.251, t - 0.02, 0.06)
    p.setTargetAtTime(1, end + 0.12, 0.35)
    src.onended = () => { src.disconnect(); g.disconnect(); if (this.speaking?.src === src) this.speaking = undefined }
    return { durationMs }
  }
  /** Fetch lines early so they start without a gap. Missing files are ignored. */
  async preload(urls: string[]): Promise<void> {
    if (typeof window === 'undefined') return
    await Promise.all(urls.slice(0, 12).map((u) => this.clip(u)).concat(urls.slice(12).map((u) => this.file(u).then(() => null))))
  }
  stopVoice() { this.sayId++; this.hush(0.12); this.unduck() }
  private hush(sec: number) {
    const s = this.speaking
    if (!s) return
    const now = this.ctx!.currentTime
    s.gain.gain.cancelScheduledValues(now); s.gain.gain.setValueAtTime(s.gain.gain.value, now); s.gain.gain.linearRampToValueAtTime(0, now + sec)
    s.src.stop(now + sec + 0.01)
    this.speaking = undefined
  }
  private unduck() {
    if (!this.desk) return
    const p = this.desk.underVoice.gain, now = this.ctx!.currentTime
    p.cancelScheduledValues(0); p.setTargetAtTime(1, now, 0.35)
  }
  private file(url: string) {
    let f = this.files.get(url)
    if (!f) {
      f = fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
      this.files.set(url, f)
      // a failed download may work next time
      void f.then((x) => { if (!x) this.files.delete(url) })
    }
    return f
  }
  /** Decoded lines are large, so only the last 24 stay in memory; the small files stay forever. */
  private async clip(url: string) {
    let c = this.clips.get(url)
    if (c) this.clips.delete(url)
    else {
      const data = await this.file(url)
      if (!data) return null
      try {
        const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data.slice(0))
        c = { buffer, gain: evenOut(buffer) }
      } catch { return null }
    }
    this.clips.set(url, c)
    if (this.clips.size > 24) this.clips.delete(this.clips.keys().next().value!)
    return c
  }

  // ------------------------------------------------------------ volumes
  /** 0 to 1 each; 0.8 is the level everything was mixed at. Setting some of them keeps the rest. */
  get volumes(): Volumes {
    if (!this.vols) {
      if (typeof window === 'undefined') return START
      let saved: Partial<Volumes> = {}
      try { saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Volumes> } catch { /* private window: use the defaults */ }
      const n = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d)
      this.vols = { music: n(saved.music, START.music), fx: n(saved.fx, START.fx), voice: n(saved.voice, START.voice), muted: saved.muted === true }
    }
    return this.vols
  }
  set volumes(v: Partial<Volumes>) {
    this.vols = { ...this.volumes, ...v }
    try { localStorage.setItem(KEY, JSON.stringify(this.vols)) } catch { /* the volume still changes, it just isn't remembered */ }
    this.turnKnobs(0.04)
    this.changed()
  }
  private turnKnobs(sec: number) {
    if (!this.desk) return
    const v = this.volumes, t = this.ctx!.currentTime, d = this.desk
    for (const [n, x] of [[d.musicVol, knob(v.music)], [d.fxVol, knob(v.fx)], [d.voiceVol, knob(v.voice)], [d.master, v.muted ? 0 : 1]] as const) if (sec) n.gain.setTargetAtTime(x, t, sec); else n.gain.value = x
  }
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
/** Bring every recorded line to the same loudness, whatever level it was recorded at. */
function evenOut(b: AudioBuffer) {
  const x = b.getChannelData(0)
  let s = 0, n = 0, top = 0
  for (let i = 0; i < x.length; i += 3) { const a = Math.abs(x[i]!); if (a > top) top = a; if (a > 0.01) { s += a * a; n++ } }
  if (!n) return 1
  return Math.min(4, 0.14 / Math.sqrt(s / n), 0.85 / top)
}
export const sound = new Sound()

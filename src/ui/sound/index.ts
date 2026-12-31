/**
 * The sound of the show: recorded music, effects and the host's voice.
 *
 *   import { sound } from '@/ui/sound'
 *   button.onclick = () => sound.unlock()      // browsers only allow sound after a click
 *   sound.music('lobby'); sound.fx('pop', { pitch: tone(i) }); const { durationMs } = await sound.say('/voice/hello.mp3')
 *
 * Safe to import on the server. A file that is missing or late is simply not heard; nothing here ever throws or blocks.
 * Call `sound.warm()` as soon as the TV page opens, and `sound.ready('clash')` a scene before a new track is needed.
 * To change a sound, replace its file in `public/sound` (and its loop points in `tracks.ts`). Phones should not import this.
 */
import { Deck, Desk, Stage, clamp } from './desk'
import { Library, decode, type Clip } from './library'
import { LOOPS, TRACKS, type Fx, type Loop, type Track } from './tracks'
import { sturdy } from '../live/sturdy'

export { FX_MS } from './tracks'
export type { Fx, Loop, Track } from './tracks'
export interface Volumes { music: number; fx: number; voice: number; muted: boolean }

/** Semitones for the i-th thing in a row (names popping up, words guessed). Any mix of them is in tune with every track. */
export const tone = (i: number) => [0, 5, 7, 12, 17, 19][((i % 6) + 6) % 6]!
/** Big effects push the music down for a moment: [how far, for how long in seconds] */
const DIP: Partial<Record<Fx, [number, number]>> = {
  slam: [0.6, 0.5], gong: [0.6, 1.4], tada: [0.45, 1.6], wahwah: [0.35, 2.3], buzzer: [0.5, 0.8], cheer: [0.6, 2], bell: [0.4, 3], reveal: [0.5, 1.2], drumroll: [0.45, 2.2], zaghrouta: [0.5, 2],
  allin: [0.7, 0.9], applause: [0.7, 2], laugh: [0.7, 1.6], gasp: [0.6, 1.2], aww: [0.6, 1.2], correct: [0.75, 0.7], wrong: [0.65, 0.9], icecrack: [0.55, 1.2], goat: [0.6, 0.9], magic: [0.65, 1.9], firework: [0.7, 1.8],
}
/** These enter with a bang: at full strength on their first beat, while the old track gets out of the way. */
const BANG: Track[] = ['party', 'lastminute']
const KEY = 'countdown-show-volumes', TICK = 50
const START: Volumes = { music: 0.8, fx: 0.8, voice: 0.8, muted: false }
const knob = (v: number) => (clamp(v, 0, 1) / 0.8) ** 2
interface MusicOpts { fadeMs?: number; fromMs?: number }

class Sound {
  private ctx?: AudioContext
  private desk?: Desk
  private stage?: Stage
  private library = new Library(() => [this.wanted, this.deck?.name], () => this.tick())
  private deck?: Deck<Track>
  private wanted: Track | null = null
  /** while a page that opened in the middle of a scene catches up: only the music asked for is remembered, nothing is played */
  private missed: [Track | null, MusicOpts][] | null = null
  private opts: MusicOpts = {}
  private calledAt = 0
  /** where each track picks up when it comes back, in seconds */
  private seats = new Map<Track, number>()
  private mood = 1
  private loopDeck?: Deck<Loop>
  private loopWanted: { name: Loop; gain: number; fade: number } | null = null
  private scene = 0
  private listeners = new Set<() => void>()
  private timer?: ReturnType<typeof setInterval>
  private wasRunning = false
  private lastTick = 0
  private lastTime = 0
  private frozen = 0
  private dipEnds = 0
  private asked = 0
  private vols?: Volumes
  // the host's voice
  private files = new Map<string, Promise<ArrayBuffer | null>>()
  private clips = new Map<string, { buffer: AudioBuffer; gain: number }>()
  private speaking?: { src: AudioBufferSourceNode; gain: GainNode }
  private sayId = 0

  // ------------------------------------------------------------ on and off
  /** Start downloading, small and soon-needed files first. Harmless to call again. */
  warm() { this.library.warm() }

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
    this.desk.level.gain.value = this.mood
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
  /** The heartbeat: watches the clock, and starts what was waiting for a click or a download. */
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
    if (this.wanted && this.deck?.name !== this.wanted) this.begin()
    // the last minute must land on midnight: if the browser or the laptop paused, jump to where it should be
    else if (this.deck && TRACKS[this.deck.name].once && !this.deck.over && Math.abs(this.deck.at - this.elapsed) > 0.15) { this.opts.fadeMs = 40; this.begin() }
    if (this.loopWanted && !this.loopDeck) this.beginLoop()
  }
  /** The recording isn't here yet. If its download failed, ask again now and then. */
  private again(ask: () => Promise<unknown>) { if (performance.now() - this.asked > 4000) { this.asked = performance.now(); void ask() } }
  private get wantsRevival() { return this.wasRunning || this.wanted !== null }
  private rebuild() {
    const old = this.ctx!
    this.frozen = 0
    this.seat()
    this.deck = undefined; this.loopDeck = undefined; this.speaking = undefined
    this.ctx = undefined; this.desk = undefined; this.stage = undefined
    void old.close().catch(() => {})
    void this.open().resume().catch(() => {})
  }

  // ------------------------------------------------------------ effects
  /** Play an effect now, or `at` ms from now. `pitch` is in semitones; use `tone(i)` for things in a row. */
  fx(name: Fx, opts: { at?: number; pitch?: number; gain?: number } = {}) {
    if (this.missed) return
    this.warm()
    if (!this.running) return
    const clip = this.library.fx.get(name), t = this.ctx!.currentTime + 0.005 + Math.max(0, opts.at ?? 0) / 1000
    if (clip) return this.hit(name, clip, t, opts)
    // still on its way: play it if it arrives in time
    const scene = this.scene
    void this.library.clip(name).then((c) => { if (c && scene === this.scene && this.running && this.ctx!.currentTime < t + 0.12) this.hit(name, c, t, opts) })
  }
  private hit(name: Fx, clip: Clip, t: number, { pitch = 0, gain = 1 }: { pitch?: number; gain?: number }) {
    if (this.stage!.size > 90) return
    this.stage!.play(clip, t, { gain, rate: 2 ** (pitch / 12) })
    const dip = DIP[name]
    if (dip) this.dip(t, dip[0] ** Math.min(1, gain), dip[1])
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
    const stage = this.stage!, pick = (n: string, of: number) => this.library.fx.get(`${n}${1 + Math.floor(Math.random() * of)}` as Fx), blast = pick('boom', 4), crackle = pick('crackle', 2)
    if (!blast || stage.size > 40) return
    const s = clamp(size, 0.05, 1.2), far = clamp(delayMs / 2500, 0, 1), t = this.ctx!.currentTime + 0.005 + Math.max(0, delayMs) / 1000, pan = Math.random() * 1.2 - 0.6
    stage.play(blast, t, { gain: 0.85 * s ** 0.8 * (1 - 0.6 * far), rate: (1.32 - 0.42 * s) * (0.94 + Math.random() * 0.12), pan, dull: 450 + 11000 * (1 - far) ** 2.4 })
    if (crackle && Math.random() < 0.3 + 0.5 * s) stage.play(crackle, t + 0.35 + Math.random() * 0.5, { gain: 0.9 * s ** 0.6 * (1 - 0.75 * far), rate: 0.85 + Math.random() * 0.35, pan: pan * 0.8, dull: 2500 + 12000 * (1 - far) ** 2 })
  }
  /** One ambience or tension loop at a time, next to the music. Null stops it; the same name again only changes its volume. */
  loop(name: Loop | null, opts: { gain?: number; fadeMs?: number } = {}) {
    this.warm()
    const fade = opts.fadeMs === undefined ? undefined : opts.fadeMs / 1000, gain = opts.gain ?? 1
    if (name && name === this.loopWanted?.name) {
      this.loopWanted.gain = gain
      this.loopDeck?.volume.gain.setTargetAtTime(gain, this.ctx!.currentTime, (fade ?? 0.3) / 3)
      return
    }
    this.loopDeck?.stop(fade ?? 0.4)
    this.loopDeck = undefined
    this.loopWanted = name && name in LOOPS ? { name, gain, fade: fade ?? (name === 'clock' || name === 'heartbeat' ? 0.05 : 1.2) } : null
    this.tick()
  }
  private beginLoop() {
    const w = this.loopWanted!, clip = this.library.fx.get(w.name)
    if (!clip) return this.again(() => this.library.clip(w.name))
    this.loopDeck = new Deck(this.ctx!, this.desk!.loops, w.name, clip.buffer, LOOPS[w.name], { gain: w.gain, fade: w.fade })
  }
  /** Call on every change of scene: silences effects that are playing or still waiting, within 60 ms, and the clock and heartbeat loops. Music, wind, fire and voice go on. */
  newScene() {
    this.scene++
    if (this.loopWanted?.name === 'clock' || this.loopWanted?.name === 'heartbeat') this.loop(null, { fadeMs: 60 })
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
   * Change the music; null fades to silence. Tracks loop forever, and one that comes back carries on with its next
   * phrase instead of starting over. `lastminute` plays once and lands on zero exactly 60 s after the call; with
   * less time left pass `fromMs` (20000 starts with 40 s to go), and it keeps that appointment through any hiccup.
   */
  music(track: Track | null, opts: MusicOpts = {}) {
    if (this.missed) { this.missed.push([track, opts]); return }
    if (this.mood !== 1) this.level(1, 600)
    if (track && !(track in TRACKS)) track = null
    if (track === this.wanted && !(track && this.deck?.over)) return
    this.wanted = track; this.opts = { ...opts }; this.calledAt = Date.now()
    this.warm()
    if (!track) this.leave((opts.fadeMs ?? 900) / 1000)
    else if (this.deck?.over) this.leave(0.01)
    if (track) {
      void this.ready(track)
      // the old track plays on until the new one is ready, but not for long
      const mine = this.calledAt
      setTimeout(() => { if (this.calledAt === mine && this.deck && this.deck.name !== this.wanted) this.leave(1.5) }, 2500)
    }
    this.tick()
    this.changed()
  }
  /** A TV page that reloads in the middle of a scene: the effects it missed stay silent, but the music that should be playing starts. */
  catchUp(cues: (() => void)[]) {
    if (this.calledAt || !cues.length) return
    this.missed = []
    try { cues.forEach(f => f()) } finally { const last = this.missed.at(-1); this.missed = null; if (last) this.music(...last) }
  }
  /** Fetch and decode a track before it is needed. True when it is ready to start without a gap. */
  ready(track: Track): Promise<boolean> { return typeof window === 'undefined' ? Promise.resolve(false) : this.library.ready(track) }
  /** How loud the scene wants the music, 0 to 1. The next `music()` call sets it back to 1. */
  level(x: number, ms = 400) {
    this.mood = clamp(x, 0, 1)
    this.desk?.level.gain.setTargetAtTime(this.mood, this.ctx!.currentTime, Math.max(1, ms) / 3000)
  }
  /** seconds since the first beat of a track that keeps an appointment */
  private get elapsed() { return (Date.now() - this.calledAt + (this.opts.fromMs ?? 0)) / 1000 }
  private seat() { if (this.deck && !TRACKS[this.deck.name].once) this.seats.set(this.deck.name, this.deck.nextPhrase) }
  private leave(fade: number) { this.seat(); this.deck?.stop(fade); this.deck = undefined }
  private begin() {
    const track = this.wanted!, buffer = this.library.track(track), region = TRACKS[track], bang = BANG.includes(track)
    if (!buffer) return this.again(() => this.ready(track))
    const from = region.once ? this.elapsed + 0.02 : this.opts.fromMs !== undefined ? this.opts.fromMs / 1000 : (this.seats.get(track) ?? 0)
    const fade = (this.opts.fadeMs ?? (bang ? 250 : 900)) / 1000, alone = !this.deck
    this.leave(fade)
    this.deck = new Deck(this.ctx!, this.desk!.music, track, buffer, region, { from, fade: bang ? 0.01 : alone ? Math.min(fade, 0.25) : fade })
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
    const end = t + buffer.duration - from
    for (const [n, to] of [[this.desk!.underVoice, 0.251], [this.desk!.loops, 0.4]] as const) {
      n.gain.cancelScheduledValues(0); n.gain.setTargetAtTime(to, t - 0.02, 0.06)
      n.gain.setTargetAtTime(1, end + 0.12, 0.35)
    }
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
    for (const n of [this.desk.underVoice, this.desk.loops]) { n.gain.cancelScheduledValues(0); n.gain.setTargetAtTime(1, this.ctx!.currentTime, 0.35) }
  }
  private file(url: string) {
    let f = this.files.get(url)
    if (!f) {
      f = sturdy(url).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)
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
        const buffer = await decode(data.slice(0))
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

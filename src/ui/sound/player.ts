/** The mixing desk and the band that plays through it. Works the same on a live and on an offline audio context. */
import { clamp, rng } from './dsp'
import { instrument, type Inst } from './instruments'
import { Section, clock, type Ev } from './score'
import { TRACKS, type TrackName } from './tracks'

type Tape = ReadonlyMap<string, AudioBuffer>

/** Volume, left-right place and amount of echo for every player. */
export const MIX: Record<Inst | 'fx', [gain: number, pan: number, echo: number]> = {
  dum: [0.54, 0, 0.05], tek: [0.56, 0.14, 0.14], ka: [0.62, -0.16, 0.12], slap: [0.5, 0.05, 0.16], daf: [0.42, -0.1, 0.1], riq: [0.46, 0.4, 0.12], shake: [0.42, -0.45, 0.06], hat: [0.4, 0.3, 0.04],
  clap: [0.55, 0, 0.2], snap: [0.4, -0.25, 0.25], kick: [0.42, 0, 0.02], snare: [0.42, 0.05, 0.16], wood: [0.36, 0.35, 0.18], crash: [0.6, -0.2, 0.15], swell: [0.7, 0.2, 0.1], hit: [0.7, 0, 0.1], rise: [0.3, 0, 0.1], timp: [0.42, 0.1, 0.18], hey: [0.6, 0, 0.18],
  oud: [0.48, -0.16, 0.16], qan: [0.4, 0.28, 0.2], pizz: [0.5, -0.2, 0.16], bass: [0.36, 0, 0], mar: [0.42, 0.24, 0.18], kal: [0.36, -0.3, 0.22], cel: [0.4, 0.36, 0.3], ep: [0.34, -0.2, 0.16],
  nay: [0.42, 0.1, 0.38], whi: [0.42, 0.12, 0.28], mij: [0.36, -0.06, 0.14], brs: [0.5, 0.12, 0.22], str: [0.6, 0, 0.26], pad: [0.3, 0, 0.12], cho: [0.46, 0, 0.3], fx: [0.5, 0, 0],
}
/** The desk's limiter lifts quiet sound a little; this takes it back to where it was. */
const LIMITER_LIFT = 1.199

export class Desk {
  readonly master: GainNode
  readonly out: AudioNode
  /** music: input, dip under the voice, dip under big effects, volume knob */
  readonly music: BiquadFilterNode
  readonly underVoice: GainNode
  readonly underFx: GainNode
  readonly musicVol: GainNode
  readonly fxVol: GainNode
  readonly voiceVol: GainNode
  readonly echo: ConvolverNode
  constructor(readonly ctx: BaseAudioContext, dest: AudioNode = ctx.destination) {
    const g = (v = 1) => new GainNode(ctx, { gain: v })
    this.master = g()
    const comp = new DynamicsCompressorNode(ctx, { threshold: -4, knee: 4, ratio: 20, attack: 0.002, release: 0.16 })
    // after the limiter, a soft ceiling just under -1 dB: whatever happens upstream, nothing can clip
    const curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.265 * Math.tanh((a - 0.6) / 0.265)) }
    const half = g(0.5 / LIMITER_LIFT), top = new WaveShaperNode(ctx, { curve })
    this.master.connect(comp).connect(half).connect(top).connect(dest)
    this.out = top
    this.music = new BiquadFilterNode(ctx, { type: 'highpass', frequency: 28, Q: 0.5 })
    this.underVoice = g(); this.underFx = g(); this.musicVol = g(); this.fxVol = g(); this.voiceVol = g()
    this.music.connect(this.underVoice).connect(this.underFx).connect(this.musicVol).connect(this.master)
    this.fxVol.connect(this.master)
    this.voiceVol.connect(this.master)
    this.echo = new ConvolverNode(ctx)
    this.echo.connect(this.music)
  }
}

/** Where a track should pick up when it comes back, so a question never starts with the same eight bars. */
export interface Seat { part: number; pass: number }

/** One track, while it plays. Call `fill` often; it books notes up to the given moment. */
export class Band {
  private dry: GainNode
  private wet: GainNode
  private strips = new Map<string, GainNode>()
  private live = new Set<AudioBufferSourceNode>()
  private notes: (Ev & { at: number })[] = []
  private coming?: { part: number; pass: number; notes: (Ev & { at: number })[] }
  private i = 0
  private part: number
  private pass: number
  /** when the current part began, in context time */
  private from: number
  over = false
  constructor(private desk: Desk, private tape: Tape, readonly name: TrackName, start: number, seat: Seat = { part: 0, pass: 0 }, fadeIn = 0) {
    const { ctx } = desk, g = TRACKS[name].gain
    this.dry = new GainNode(ctx, { gain: fadeIn ? 0 : g }); this.wet = new GainNode(ctx, { gain: fadeIn ? 0 : g })
    if (fadeIn) for (const n of [this.dry, this.wet]) { n.gain.setValueAtTime(0, start); n.gain.linearRampToValueAtTime(g, start + fadeIn) }
    this.dry.connect(desk.music); this.wet.connect(desk.echo)
    this.part = seat.part; this.pass = seat.pass; this.from = start
    this.notes = this.write(this.part, this.pass)
  }
  private get track() { return TRACKS[this.name] }
  private write(part: number, pass: number) {
    const p = this.track.parts[part]!, s = new Section(p.bars, pass, rng(part * 53 + pass * 977 + 11))
    p.play(s)
    return s.ev.map((e) => ({ ...e, at: Math.max(0, clock(this.track, e.t) + e.off) })).sort((a, b) => a.at - b.at)
  }
  private length(part: number) { return clock(this.track, this.track.parts[part]!.bars * 16) }
  /** the part that follows, or null when the track plays only once */
  next(part = this.part, pass = this.pass): Seat | null {
    const { loop, parts } = this.track
    return part + 1 < parts.length ? { part: part + 1, pass } : loop < 0 ? null : { part: loop, pass: pass + 1 }
  }
  fill(until: number) {
    while (!this.over) {
      const n = this.notes[this.i]
      if (n) {
        if (this.from + n.at > until) return
        this.i++
        this.play(n, this.from + n.at)
        continue
      }
      // the last note is booked: write the next part now, in the quiet moment before it is needed
      const after = this.coming ?? this.next()
      if (after && !this.coming) this.coming = { ...after, notes: this.write(after.part, after.pass) }
      const end = this.from + this.length(this.part)
      if (end > until) return
      if (!this.coming) { this.over = true; return }
      this.from = end; this.part = this.coming.part; this.pass = this.coming.pass; this.notes = this.coming.notes; this.i = 0; this.coming = undefined
    }
  }
  private strip(i: Inst | 'fx') {
    let s = this.strips.get(i)
    if (!s) {
      const { ctx } = this.desk, [gain, place, echo] = MIX[i]
      s = new GainNode(ctx, { gain: gain * (i === 'fx' ? 1 : (this.track.mix?.[i] ?? 1)) })
      const p = new StereoPannerNode(ctx, { pan: place })
      s.connect(p).connect(this.dry)
      if (echo) p.connect(new GainNode(ctx, { gain: echo })).connect(this.wet)
      this.strips.set(i, s)
    }
    return s
  }
  private play(n: Ev, t: number) {
    const { ctx } = this.desk, b = this.tape.get(n.key), now = ctx.currentTime, ins = n.i === 'fx' ? undefined : instrument(n.i), step = 15 / this.track.bpm
    if (!b) return
    let d = n.d === undefined ? undefined : n.d * step
    if (t < now - 0.02) {
      // too late, for example after the browser froze for a moment: join long notes midway, let short ones go
      if (d === undefined || !ins?.every || t + d < now + 0.3) return
      d -= now - t
    }
    t = Math.max(t, now)
    const rate = 2 ** (n.shift / 12), loop = !!ins?.every
    const src = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: rate, loop }), g = new GainNode(ctx, { gain: 0 }), p = g.gain
    // sections start somewhere new in their loop, so two notes in a row are never the same recording
    src.start(t, loop ? (n.t * 0.37 + n.shift + 2) % b.duration : 0)
    if (n.g) { src.playbackRate.setValueAtTime(rate * 2 ** (n.g / 12), t); src.playbackRate.exponentialRampToValueAtTime(rate, t + Math.min(0.09, (d ?? 1) * 0.5)) }
    if (ins && d !== undefined) {
      const a = Math.min(ins.a ?? 0.001, d * 0.6), r = ins.r ?? 0.05
      p.setValueAtTime(0, t); p.linearRampToValueAtTime(n.v, t + a); p.setValueAtTime(n.v, t + Math.max(a, d)); p.linearRampToValueAtTime(0, t + Math.max(a, d) + r)
      src.stop(t + Math.max(a, d) + r + 0.01)
    } else p.setValueAtTime(n.v, t)
    src.connect(g).connect(this.strip(n.i))
    this.live.add(src)
    src.onended = () => { src.disconnect(); g.disconnect(); this.live.delete(src) }
  }
  /** Fade out and take everything apart. */
  stop(fade: number) {
    const now = this.desk.ctx.currentTime
    this.over = true
    for (const n of [this.dry, this.wet]) { n.gain.cancelScheduledValues(now); n.gain.setValueAtTime(n.gain.value, now); n.gain.linearRampToValueAtTime(0, now + fade) }
    for (const s of this.live) s.stop(now + fade + 0.02)
    setTimeout(() => { this.dry.disconnect(); this.wet.disconnect(); for (const s of this.strips.values()) s.disconnect(); this.strips.clear() }, fade * 1000 + 300)
  }
  get playing() { return this.live.size }
}

/** Every effect and explosion of one scene hangs on one volume, so a scene change can silence them together. */
export class Stage {
  private bus: GainNode
  private live = new Set<AudioBufferSourceNode>()
  constructor(private desk: Desk) { this.bus = new GainNode(desk.ctx); this.bus.connect(desk.fxVol) }
  get size() { return this.live.size }
  play(b: AudioBuffer, t: number, o: { gain: number; rate?: number; pan?: number; dull?: number }) {
    const { ctx } = this.desk, src = new AudioBufferSourceNode(ctx, { buffer: b, playbackRate: o.rate ?? 1 }), chain: AudioNode[] = [src]
    if (o.dull !== undefined) chain.push(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: o.dull, Q: 0.3 }))
    if (o.pan !== undefined) chain.push(new StereoPannerNode(ctx, { pan: clamp(o.pan, -1, 1) }))
    chain.push(new GainNode(ctx, { gain: o.gain }))
    for (let i = 1; i < chain.length; i++) chain[i - 1]!.connect(chain[i]!)
    chain[chain.length - 1]!.connect(this.bus)
    src.start(t)
    this.live.add(src)
    src.onended = () => { for (const n of chain) n.disconnect(); this.live.delete(src) }
  }
  clear() {
    const now = this.desk.ctx.currentTime, old = this.bus, g = old.gain
    g.setValueAtTime(1, now); g.linearRampToValueAtTime(0, now + 0.045)
    for (const s of this.live) s.stop(now + 0.05)
    setTimeout(() => old.disconnect(), 200)
    this.live = new Set()
    this.bus = new GainNode(this.desk.ctx)
    this.bus.connect(this.desk.fxVol)
  }
}

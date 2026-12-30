/** The mixing desk, the player for tracks and loops, and the stage where effects play. */
import type { Region } from './tracks'

export const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x))
/** The desk's limiter lifts quiet sound a little; this takes it back to where it was. */
const LIMITER_LIFT = 1.199
/** The recordings are all equally loud (-16 LUFS); the music sits a little under the effects and the host. */
const MUSIC_TRIM = 0.75

export class Desk {
  readonly master: GainNode
  /** music: input, how loud the scene wants it, dip under the voice, dip under big effects, volume knob */
  readonly music: GainNode
  readonly level: GainNode
  readonly underVoice: GainNode
  readonly underFx: GainNode
  readonly musicVol: GainNode
  /** loops (clock, wind, ...) dip under the voice too, and share the volume of the effects */
  readonly loops: GainNode
  readonly fxVol: GainNode
  readonly voiceVol: GainNode
  constructor(readonly ctx: BaseAudioContext) {
    const g = (v = 1) => new GainNode(ctx, { gain: v })
    this.master = g()
    const comp = new DynamicsCompressorNode(ctx, { threshold: -4, knee: 4, ratio: 20, attack: 0.002, release: 0.16 })
    // after the limiter, a soft ceiling just under -1 dB: whatever happens upstream, nothing can clip
    const curve = new Float32Array(4097)
    for (let i = 0; i < curve.length; i++) { const x = (i / 2048 - 1) * 2, a = Math.abs(x); curve[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.265 * Math.tanh((a - 0.6) / 0.265)) }
    this.master.connect(comp).connect(g(0.5 / LIMITER_LIFT)).connect(new WaveShaperNode(ctx, { curve })).connect(ctx.destination)
    this.music = g(MUSIC_TRIM); this.level = g(); this.underVoice = g(); this.underFx = g(); this.musicVol = g(); this.loops = g(); this.fxVol = g(); this.voiceVol = g()
    this.music.connect(this.level).connect(this.underVoice).connect(this.underFx).connect(this.musicVol).connect(this.master)
    this.loops.connect(this.fxVol)
    this.fxVol.connect(this.master)
    this.voiceVol.connect(this.master)
  }
}

/** Quarter waves: two of these, one up and one down, keep the loudness even through a change of track. */
const UP = Float32Array.from({ length: 65 }, (_, i) => Math.sin((i / 64) * (Math.PI / 2)))
const DOWN = Float32Array.from(UP).reverse()

/** One recording that plays round and round (or once), with a fade at each end. */
export class Deck<N extends string = string> {
  private src: AudioBufferSourceNode
  private fadeIn: GainNode
  private fadeOut: GainNode
  readonly volume: GainNode
  /** the moment, in context time, at which its first beat was or would have been */
  readonly zero: number
  readonly length: number
  constructor(private ctx: BaseAudioContext, dest: AudioNode, readonly name: N, buffer: AudioBuffer, private region: Region, o: { from?: number; fade?: number; gain?: number } = {}) {
    const from = Math.max(0, o.from ?? 0), t = ctx.currentTime + 0.02, fade = o.fade ?? 0
    // some browsers keep the few ms of silence that mp3 adds in front; the region has room for that on both sides
    const end = Math.min(region.end, buffer.duration)
    this.length = end - region.start
    this.zero = t - from
    this.src = new AudioBufferSourceNode(ctx, { buffer, loop: !region.once, loopStart: region.start, loopEnd: end })
    this.fadeIn = new GainNode(ctx, { gain: 0 }); this.fadeOut = new GainNode(ctx); this.volume = new GainNode(ctx, { gain: o.gain ?? 1 })
    this.fadeIn.gain.setValueCurveAtTime(UP, t, Math.max(0.004, fade))
    this.src.connect(this.fadeIn).connect(this.fadeOut).connect(this.volume).connect(dest)
    if (region.once) this.src.start(t, region.start + from, Math.max(0, this.length - from)); else this.src.start(t, region.start + (from % this.length))
    this.src.onended = () => { this.src.disconnect(); this.volume.disconnect() }
  }
  /** seconds since the first beat, counted on without starting over */
  get at() { return this.ctx.currentTime - this.zero }
  get over() { return !!this.region.once && this.at > this.length }
  /** where to pick up next time: the start of the phrase after this one, so no question begins with the same bars */
  get nextPhrase() { const p = this.region.phrase; return p ? (Math.ceil((this.at % this.length) / p) * p) % this.length : 0 }
  stop(fade: number) {
    const t = this.ctx.currentTime, d = Math.max(0.01, fade)
    this.fadeOut.gain.setValueCurveAtTime(DOWN, t, d)
    this.src.stop(t + d + 0.02)
  }
}

/** Every effect and explosion of one scene hangs on one volume, so a scene change can silence them together. */
export class Stage {
  private bus: GainNode
  private live = new Set<AudioBufferSourceNode>()
  constructor(private desk: Desk) { this.bus = new GainNode(desk.ctx); this.bus.connect(desk.fxVol) }
  get size() { return this.live.size }
  play(b: { buffer: AudioBuffer; lead: number }, t: number, o: { gain: number; rate?: number; pan?: number; dull?: number }) {
    const { ctx } = this.desk, src = new AudioBufferSourceNode(ctx, { buffer: b.buffer, playbackRate: o.rate ?? 1 }), chain: AudioNode[] = [src]
    if (o.dull !== undefined) chain.push(new BiquadFilterNode(ctx, { type: 'lowpass', frequency: o.dull, Q: 0.3 }))
    if (o.pan !== undefined) chain.push(new StereoPannerNode(ctx, { pan: clamp(o.pan, -1, 1) }))
    chain.push(new GainNode(ctx, { gain: o.gain }))
    for (let i = 1; i < chain.length; i++) chain[i - 1]!.connect(chain[i]!)
    chain[chain.length - 1]!.connect(this.bus)
    src.start(t, b.lead)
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

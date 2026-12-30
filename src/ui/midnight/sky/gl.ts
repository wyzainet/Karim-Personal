import type { Mood } from '../clock'
import type { Pictures } from './pictures'
import { BULBS, CHIMNEYS } from './places'
import { cedar, heart, snowflake, type Shell } from './shells'
import { SMOKE } from './show'
import { BULB_FS, BULB_VS, DOWN_FS, FULL_VS, MAX_LIGHTS, PACK_FS, PEN_FS, PEN_VS, POP_FS, POP_VS, PUFF_FS, PUFF_VS, RISE_FS, RISE_VS, SEGMENTS, SNOW_FS, SNOW_VS, STAR_FS, STAR_VS, TAIL, UP_FS, WISP_FS, WISP_VS, sceneFs } from './shaders'
import { GROUND, LINES, WIDE, seeded } from './units'

export interface Light { x: number; y: number; r: number; g: number; b: number }
export interface Frame {
  /** seconds after midnight, below zero before */ t: number
  mood: Mood
  shells: readonly Shell[]; smoke: readonly Shell[]; lights: readonly Light[]
  /** what the fireworks throw on the ground from the left, the middle and the right */ wash: Float32Array
  /** 1 is everything; less draws fewer sparks and flakes, in a smaller picture */ quality: number
  calm: boolean
}
/** Something that can draw the scene: the real one, or the plain one for computers without a usable graphics card. */
export interface Painter { resize(w: number, h: number): void; draw(f: Frame): void; write(dots: Float32Array): void; dispose(): void; readonly lost: boolean }

const STARS = 1100, FLAKES = 760
type Uniforms = Record<string, WebGLUniformLocation | null>
interface Program { p: WebGLProgram; u: Uniforms }
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }
type Name = 'star' | 'pop' | 'rise' | 'puff' | 'down' | 'up' | 'pack' | 'still' | 'show' | 'bulb' | 'wisp' | 'snow' | 'pen'

export class GLPainter implements Painter {
  lost = false
  private w = 0; private h = 0
  private prog!: Record<Name, Program>
  private vao!: Record<'ribbon' | 'quad' | 'snowflake' | 'cedar' | 'heart' | 'none' | 'bulbs' | 'wisps' | 'flakes' | 'pen', WebGLVertexArrayObject>
  private count = { snowflake: 0, cedar: 0, heart: 0, pen: 0 }
  private sparks?: Target; private bloom: Target[] = []; private mist?: Target; private scale = 0
  private noise!: WebGLTexture; private tex!: Record<'base' | 'win' | 'mapA' | 'mapB' | 'fore', WebGLTexture>
  private penBuffer!: WebGLBuffer; private dots?: Float32Array
  private half = false
  private LP = new Float32Array(MAX_LIGHTS * 3); private LC = new Float32Array(MAX_LIGHTS * 3)
  private vis: [number, number] = [1, 1]

  /** Null when this computer can't do it. */
  static create(canvas: HTMLCanvasElement, art: Pictures): GLPainter | null {
    try {
      const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
      return gl ? new GLPainter(gl, canvas, art) : null
    } catch (e) { console.warn('Midnight: drawing the plain version.', e); return null }
  }
  private constructor(private gl: WebGL2RenderingContext, private canvas: HTMLCanvasElement, private art: Pictures) {
    this.build()
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack)
  }
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true }
  private onBack = () => { this.sparks = undefined; this.bloom = []; this.mist = undefined; this.scale = 0; this.build(); if (this.dots) this.write(this.dots); this.lost = false }

  private build() {
    const gl = this.gl
    this.half = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear')
    const make = (vs: string, fs: string): Program => {
      const p = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s); gl.deleteShader(s) }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
      const u: Uniforms = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name) }
      return { p, u }
    }
    this.prog = {
      star: make(STAR_VS, STAR_FS), pop: make(POP_VS, POP_FS), rise: make(RISE_VS, RISE_FS), puff: make(PUFF_VS, PUFF_FS), down: make(FULL_VS, DOWN_FS), up: make(FULL_VS, UP_FS), pack: make(FULL_VS, PACK_FS),
      still: make(FULL_VS, sceneFs(false)), show: make(FULL_VS, sceneFs(true)), bulb: make(BULB_VS, BULB_FS), wisp: make(WISP_VS, WISP_FS), snow: make(SNOW_VS, SNOW_FS), pen: make(PEN_VS, PEN_FS),
    }

    // ---- shapes
    const buffer = (d: Float32Array) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b }
    /** each entry: a buffer and its fields [slot, size, offset], stride in numbers, and whether it moves on once per copy */
    const shape = (...parts: [WebGLBuffer, [number, number, number][], number, boolean][]) => {
      const v = gl.createVertexArray()!; gl.bindVertexArray(v)
      for (const [b, fields, stride, each] of parts) { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [slot, size, at] of fields) { gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, size, gl.FLOAT, false, stride * 4, at * 4); if (each) gl.vertexAttribDivisor(slot, 1) } }
      return v
    }
    const rnd = seeded(99), rib = new Float32Array((SEGMENTS + 1) * 4); for (let i = 0; i <= SEGMENTS; i++) rib.set([i / SEGMENTS, -1, i / SEGMENTS, 1], i * 4)
    // directions spread evenly over a ball, shuffled so that drawing fewer of them still looks even
    const order = Array.from({ length: STARS }, (_, i) => i); for (let i = STARS - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!] }
    const ball = new Float32Array(STARS * 7)
    order.forEach((k, i) => { const y = 1 - 2 * (k + .5) / STARS, a = k * 2.399963, q = Math.sqrt(1 - y * y); ball.set([Math.cos(a) * q, y, Math.sin(a) * q, rnd(), rnd(), rnd(), rnd()], i * 7) })
    const ribbon = buffer(rib), quad = buffer(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1])), stars = buffer(ball), star: [number, number, number][] = [[1, 3, 0], [2, 4, 3]]
    const drawn = (name: 'snowflake' | 'cedar' | 'heart', dots: [number, number, number][]) => { this.count[name] = dots.length; const d = new Float32Array(dots.length * 7); dots.forEach((p, i) => d.set([...p, rnd(), rnd(), rnd(), rnd()], i * 7)); return shape([ribbon, [[0, 2, 0]], 2, false], [buffer(d), star, 7, true]) }
    const bulbs = new Float32Array(BULBS.length * 6), strung = BULBS.filter((b) => b[3] < 9).length; let k = 0
    BULBS.forEach((b, i) => bulbs.set([...b, b[3] < 9 ? k++ / strung : .06 + .2 * rnd(), rnd()], i * 6))
    const wisps = new Float32Array(CHIMNEYS.length * 9 * 4); CHIMNEYS.forEach((c, i) => { for (let j = 0; j < 9; j++) wisps.set([...c, j / 9 + i * .37], (i * 9 + j) * 4) })
    this.penBuffer = gl.createBuffer()!
    this.vao = {
      ribbon: shape([ribbon, [[0, 2, 0]], 2, false], [stars, star, 7, true]), quad: shape([quad, [[0, 2, 0]], 2, false], [stars, star, 7, true]),
      snowflake: drawn('snowflake', snowflake()), cedar: drawn('cedar', cedar()), heart: drawn('heart', heart()), none: gl.createVertexArray()!,
      bulbs: shape([buffer(bulbs), [[0, 4, 0], [1, 2, 4]], 6, false]), wisps: shape([quad, [[0, 2, 0]], 2, false], [buffer(wisps), [[1, 4, 0]], 4, true]),
      flakes: shape([buffer(Float32Array.from({ length: FLAKES * 4 }, rnd)), [[0, 4, 0]], 4, false]), pen: shape([this.penBuffer, [[0, 4, 0]], 4, false]),
    }
    gl.bindVertexArray(null)

    // ---- tiling cloud noise for smoke, mist and the moon's seas; fine grain in the second channel
    const N = 128, px = new Uint8Array(N * N * 4), oct = [4, 8, 16, 32].map((c) => ({ c, g: Float32Array.from({ length: c * c }, rnd) })), s = (f: number) => f * f * (3 - 2 * f)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = .5
      for (const { c, g } of oct) { const u = (x / N) * c, w = (y / N) * c, i = Math.floor(u), j = Math.floor(w), fx = s(u - i), fy = s(w - j), at = (p: number, q: number) => g[(q % c) * c + (p % c)]!; v += a * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy); a *= .5 }
      const o = (y * N + x) * 4; px[o] = Math.min(255, v / .9375 * 255); px[o + 1] = rnd() * 255; px[o + 3] = 255
    }
    this.noise = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); this.edges(gl.REPEAT)
    this.pack()
  }
  private edges(wrap: number, min: number = this.gl.LINEAR) { const gl = this.gl; for (const [k, v] of [[gl.TEXTURE_WRAP_S, wrap], [gl.TEXTURE_WRAP_T, wrap], [gl.TEXTURE_MIN_FILTER, min], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v) }

  /** Puts the six pictures into five textures. */
  private pack() {
    const gl = this.gl, { p, u } = this.prog.pack, up: WebGLTexture[] = []
    const load = (img: HTMLImageElement) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, img); this.edges(gl.CLAMP_TO_EDGE); up.push(t); return t }
    const light = load(this.art.light), map = load(this.art.map), mask = load(this.art.mask), fb = gl.createFramebuffer()!
    gl.useProgram(p); gl.uniform1i(u.uTex!, 0); gl.uniform1i(u.uTex2!, 1); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao.none)
    const into = (mode: number, a: WebGLTexture, b: WebGLTexture, w: number, h: number, colour: boolean) => {
      const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, colour ? 5 + 1 : 1, colour ? gl.SRGB8_ALPHA8 : gl.RGBA8, w, h); this.edges(gl.CLAMP_TO_EDGE, colour && mode === 3 ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); gl.viewport(0, 0, w, h)
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, b); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, a); gl.uniform1i(u.uMode!, mode); gl.drawArrays(gl.TRIANGLES, 0, 3)
      if (mode === 3) { gl.bindTexture(gl.TEXTURE_2D, t); gl.generateMipmap(gl.TEXTURE_2D) }
      return t
    }
    const { village, windows, fore, light: l } = this.art
    this.tex = {
      base: into(2, load(village), mask, village.naturalWidth, village.naturalHeight, true), win: into(3, load(windows), mask, windows.naturalWidth, windows.naturalHeight, true), fore: into(4, load(fore), mask, fore.naturalWidth, fore.naturalHeight, true),
      mapA: into(0, light, map, l.naturalWidth, l.naturalHeight / 5, false), mapB: into(1, light, map, l.naturalWidth, l.naturalHeight / 5, false),
    }
    gl.deleteFramebuffer(fb); up.forEach((t) => gl.deleteTexture(t))
  }

  private target(w: number, h: number): Target {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!; w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h))
    gl.bindTexture(gl.TEXTURE_2D, tex)
    if (this.half) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    this.edges(gl.CLAMP_TO_EDGE); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fb, w, h }
  }
  private drop() { for (const t of [this.sparks, this.mist, ...this.bloom]) if (t) { this.gl.deleteTexture(t.tex); this.gl.deleteFramebuffer(t.fb) } this.sparks = this.mist = undefined; this.bloom = []; this.scale = 0 }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return
    this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; this.drop()
    const wide = w / h, art = WIDE / LINES; this.vis = wide > art ? [1, art / wide] : [wide / art, 1]
  }
  /** The year, as dots for the sparks that write it: x, y in lines, when, a random number. */
  write(dots: Float32Array) { const gl = this.gl; this.dots = dots; this.count.pen = dots.length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, this.penBuffer); gl.bufferData(gl.ARRAY_BUFFER, dots, gl.STATIC_DRAW) }

  draw(f: Frame) {
    const gl = this.gl, busy = f.shells.length > 0 || f.smoke.length > 0
    this.LP.fill(0); const n = Math.min(MAX_LIGHTS, f.lights.length)
    if (busy) this.fire(f, n)
    // the lights again, now in the coordinates of the picture
    for (let i = 0; i < n; i++) { const l = f.lights[i]!; this.LP[i * 3] = l.x / WIDE + .5; this.LP[i * 3 + 1] = 1 - l.y / LINES }

    const m = f.mood, t = f.t % 20000, drift = f.calm ? 0 : 1, zoom = 1.012 + .055 * m.push, near = 1.02 + .12 * m.push, aspect = WIDE / LINES
    const cam = [zoom, near, Math.sin(t * .11) * .0011 * drift, Math.sin(t * .083 + 1) * .0009 * drift] as const
    const ring = m.ring < 0 ? [0, 0, 1] as const : [Math.pow(m.ring, .9) * (f.t >= 0 ? .5 : .58), m.strength * Math.exp(-m.ring * (f.t >= 0 ? .8 : 1.3)) * Math.min(1, m.ring * 9 + .15), .030 + m.ring * .045] as const
    const use = (p: Program) => { gl.useProgram(p.p); const u = p.u; gl.uniform2f(u.uVis!, ...this.vis); if (u.uCam) gl.uniform4f(u.uCam, ...cam); if (u.uRing) gl.uniform3f(u.uRing, ...ring); if (u.uT) gl.uniform1f(u.uT, t); if (u.uPx) gl.uniform1f(u.uPx, this.h / 1080); return u }

    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); gl.disable(gl.BLEND); gl.bindVertexArray(this.vao.none)
    let u = use(busy ? this.prog.show : this.prog.still)
    const bind = (names: string[], tex: WebGLTexture[], from = 0) => names.forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + from + i); gl.bindTexture(gl.TEXTURE_2D, tex[i]!); if (u[k]) gl.uniform1i(u[k], from + i) })
    bind(['uBase', 'uWin', 'uMapA', 'uMapB', 'uFore', 'uNoise'], [this.tex.base, this.tex.win, this.tex.mapA, this.tex.mapB, this.tex.fore, this.noise])
    gl.uniform1f(u.uAwake!, m.awake); gl.uniform1f(u.uStrings!, m.strings); gl.uniform1f(u.uBreath!, m.breath); gl.uniform1f(u.uAspect!, aspect); gl.uniform4f(u.uText!, m.at, m.wide, m.warm, f.t > 0 ? .85 : .6)
    if (busy) {
      bind(['uSparks', 'uGlow', 'uMist'], [this.sparks!, this.bloom[0]!, this.mist!].map((x) => x.tex), 6)
      gl.uniform3fv(u.uWash!, f.wash); gl.uniform3fv(u.uLP!, this.LP); gl.uniform3fv(u.uLC!, this.LC); gl.uniform1i(u.uLN!, n)
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3)

    // small lights: brighter, never darker than what is behind them
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)
    u = use(this.prog.bulb); gl.activeTexture(gl.TEXTURE3); gl.uniform1i(u.uMapB!, 3); gl.uniform1f(u.uStrings!, m.strings); gl.uniform1f(u.uAwake!, m.awake); gl.uniform1f(u.uBreath!, m.breath)
    gl.bindVertexArray(this.vao.bulbs); gl.drawArrays(gl.POINTS, 0, BULBS.length)
    if (this.count.pen && f.t > 0 && f.t < 8) { u = use(this.prog.pen); gl.bindVertexArray(this.vao.pen); gl.drawArrays(gl.POINTS, 0, this.count.pen) }

    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
    u = use(this.prog.wisp); gl.uniform1i(u.uNoise!, 5); const g = (f.wash[0]! + f.wash[3]! + f.wash[6]!) * .05; gl.uniform3f(u.uTint!, .34 + g, .38 + g, .50 + g); gl.bindVertexArray(this.vao.wisps); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, CHIMNEYS.length * 9)
    u = use(this.prog.snow); gl.uniform1f(u.uSwirl!, m.swirl); gl.uniform1f(u.uAspect!, aspect); gl.uniform1f(u.uBreath!, m.breath); gl.uniform4f(u.uText!, m.at, m.wide, m.warm, 0); gl.uniform3fv(u.uLP!, this.LP); gl.uniform3fv(u.uLC!, this.LC); gl.uniform1i(u.uLN!, busy ? n : 0)
    gl.bindVertexArray(this.vao.flakes); gl.drawArrays(gl.POINTS, 0, Math.round(FLAKES * (f.calm ? .45 : 1) * (.5 + .5 * f.quality)))
  }

  /** Draws every spark into a picture of its own, then the glow around them. */
  private fire(f: Frame, n: number) {
    const gl = this.gl, want = f.quality > .85 ? 1 : f.quality > .6 ? .75 : .5
    if (this.scale !== want) { this.drop(); this.scale = want; const w = this.w * want, h = this.h * want; this.sparks = this.target(w, h); this.bloom = [2, 4, 9, 22].map((k) => this.target(w / k, h / k)); this.mist = this.target(this.w / 4, this.h / 4) }
    f.lights.slice(0, n).forEach((l, i) => { this.LP.set([l.x, l.y, 0], i * 3); this.LC.set([l.r, l.g, l.b], i * 3) })
    const use = (p: Program) => { gl.useProgram(p.p); gl.uniform2f(p.u.uVis!, ...this.vis); return p.u }
    const onto = (t: Target) => { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h) }
    const clear = () => { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)

    onto(this.mist!); clear()
    if (n && f.smoke.length) {
      const u = use(this.prog.puff); gl.bindVertexArray(this.vao.quad); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.uNoise!, 0); gl.uniform3fv(u.uLP!, this.LP); gl.uniform3fv(u.uLC!, this.LC); gl.uniform1i(u.uLN!, n)
      const some = f.quality < .6 ? 2 : 3
      for (const s of f.smoke) {
        const a = f.t - s.at, puffs = s.kind === 'comet' ? 1 : s.size < .6 ? 1 : some; gl.uniform2f(u.uGrow!, Math.min(1, a * 1.2) * Math.max(0, 1 - a / SMOKE), s.seed)
        for (let i = 0; i < puffs; i++) { const q = s.seed * 5 + i * 2.1, d = Math.max(s.reach, 30) * .42 * ((q * 7.7) % 1); gl.uniform4f(u.uPuff!, s.x + Math.cos(q) * d, s.y + Math.sin(q) * d * .8 + (s.shape === 5 ? 24 : 0), Math.max(34, s.reach * (.5 + .3 * ((q * 3.3) % 1))), a); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
      }
    }

    onto(this.sparks!); clear(); gl.bindVertexArray(this.vao.quad)
    let u = use(this.prog.rise)
    for (const s of f.shells) {
      const a = f.t - (s.at - s.rise); if (s.rise <= 0 || a > s.rise + .9) continue
      gl.uniform1f(u.uAge!, a); gl.uniform1f(u.uDur!, s.rise); gl.uniform1f(u.uSeed!, s.seed); gl.uniform1f(u.uTailAmt!, s.tail * (s.near ? 1 : .5)); gl.uniform2f(u.uFrom!, s.from, GROUND); gl.uniform2f(u.uTo!, s.x, s.y); gl.uniform3fv(u.uCol!, s.lift); gl.uniform1f(u.uNear!, s.near ? 1 : 0)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(1 + (TAIL - 1) * f.quality))
    }
    const fly = (s: Shell) => { gl.uniform1f(u.uAge!, f.t - s.at); gl.uniform1f(u.uSpeed!, s.reach * s.drag); gl.uniform1f(u.uDrag!, s.drag); gl.uniform1f(u.uGrav!, s.gravity); gl.uniform1f(u.uLife!, s.life); gl.uniform1f(u.uSeed!, s.seed); gl.uniform2f(u.uAt!, s.x, s.shape === 5 ? GROUND : s.y); gl.uniformMatrix3fv(u.uRot!, false, spin(s.seed, s.shape)); gl.uniform1f(u.uNear!, s.near ? 1 : 0) }
    u = use(this.prog.star); const ribbon = (SEGMENTS + 1) * 2
    for (const s of f.shells) {
      if (f.t < s.at || s.kind === 'comet') continue
      fly(s); gl.uniform1f(u.uTrail!, s.trail); gl.uniform1f(u.uWidth!, s.width / Math.min(1, .55 + .45 * this.scale)); gl.uniform1f(u.uCore!, s.core); gl.uniform1f(u.uSplit!, s.split); gl.uniform1f(u.uSize!, s.size); gl.uniform1i(u.uShape!, s.shape); gl.uniform1f(u.uGlitter!, s.glitter); gl.uniform1f(u.uBlink!, s.blink); gl.uniform3fv(u.uC1!, s.c1); gl.uniform3fv(u.uC2!, s.c2); gl.uniform3fv(u.uC3!, s.c3)
      if (s.kind === 'snowflake' || s.kind === 'cedar' || s.kind === 'heart') { gl.bindVertexArray(this.vao[s.kind]); gl.uniform1f(u.uPower!, 1.15); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ribbon, this.count[s.kind]); continue }
      gl.bindVertexArray(this.vao.ribbon); const q = s.shape === 2 ? 1 : f.quality; gl.uniform1f(u.uPower!, 1 / Math.sqrt(q)); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, ribbon, s.shape === 2 ? 96 : Math.max(8, Math.round(s.n * q)))
    }
    if (f.shells.some((s) => s.pops)) { u = use(this.prog.pop); gl.bindVertexArray(this.vao.quad); for (const s of f.shells) if (s.pops && f.t - s.at > s.life * .5) { fly(s); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.round(s.pops * f.quality)) } }

    gl.disable(gl.BLEND); gl.bindVertexArray(this.vao.none); u = use(this.prog.down); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex!, 0)
    let from = this.sparks!; for (const t of this.bloom) { onto(t); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform2f(u.uPx!, .5 / t.w, .5 / t.h); gl.drawArrays(gl.TRIANGLES, 0, 3); from = t }
    gl.enable(gl.BLEND); u = use(this.prog.up); gl.uniform1i(u.uTex!, 0)
    for (let i = this.bloom.length - 1; i > 0; i--) { const t = this.bloom[i]!; onto(this.bloom[i - 1]!); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.uniform2f(u.uPx!, 1 / t.w, 1 / t.h); gl.uniform1f(u.uMix!, 1.05); gl.drawArrays(gl.TRIANGLES, 0, 3) }
    gl.disable(gl.BLEND)
  }
  /** The canvas can't be used again afterwards. */
  dispose() { this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack); this.gl.getExtension('WEBGL_lose_context')?.loseContext() }
}

const M = new Float32Array(9)
/** A fixed turn for each flower, so no two show the same face; rings tip towards us by different amounts. */
function spin(seed: number, shape: number) {
  const a = seed * 12.9, b = shape === 2 ? .35 + (seed % 1) * .75 : seed * 7.3, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b)
  M.set([ca, sa * cb, sa * sb, -sa, ca * cb, ca * sb, 0, -sb, cb]); return M
}

import type { Burst, Frame, Renderer } from './fireworks'
import { HZ, LINES, STAGE_H, WIND, seeded } from './stage'
import maps from './art/out/maps.webp'

const SEGMENTS = 14, STARS = 1100, TAIL = 200, MAX_LIGHTS = 8

// Shared by every shader that places something in the sky. Units: x from the middle, y up from the horizon, 540 lines high.
const PLACE = `
uniform vec2 uView;                       // half width in lines, horizon height from the bottom
vec4 place(vec2 p) { return vec4(p.x / uView.x, (p.y + uView.y) / ${(LINES / 2).toFixed(1)} - 1., 0., 1.); }
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
`

// A star and the trail behind it: one ribbon whose points are the same star a little earlier in time.
const STAR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aRib;          // x: how far back along the trail, y: side
layout(location=1) in vec3 aDir;
layout(location=2) in vec4 aRnd;
uniform float uAge, uSpeed, uDrag, uGrav, uLife, uTrail, uWidth, uCore, uSplit, uSeed, uSize;
uniform int uShape;
uniform vec2 uAt;
uniform mat3 uRot;
${PLACE}
out vec4 vA; out vec3 vB; flat out vec4 vR;
vec3 dirOf(out float k) {
  float id = float(gl_InstanceID); vec4 r = fract(aRnd + hash(uSeed) * vec4(1., 2.3, 3.7, 5.1)); k = .93 + .12 * r.x;
  if (uShape == 0) { return uRot * aDir; }
  if (uShape == 1) { float a = floor(mod(id, 20.)); float az = a * 2.39996 + uSeed, el = mix(-.45, 1.25, hash(a + uSeed)); vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); k = .72 + .30 * hash(a * 3. + uSeed) + .07 * r.y; return normalize(d + (r.xyz - .5) * .13); }
  if (uShape == 2) { float a = id * 6.28318 / 90.; k = 1. + .02 * (r.x - .5); return uRot * vec3(cos(a), sin(a), 0.); }
  if (uShape == 3) { float a = id * 6.28318 / 110.; k = 1. + .02 * (r.x - .5); return vec3(pow(sin(a), 3.) * 1.02, (13. * cos(a) - 5. * cos(2. * a) - 2. * cos(3. * a) - cos(4. * a)) / 16. + .12, .25 * (r.y - .5)); }
  if (uShape == 4) { float a = floor(id / 4.); float y = 1. - 2. * (a + .5) / 28., az = a * 2.39996 + uSeed; k = .95 + .1 * hash(a + uSeed); return uRot * vec3(cos(az) * sqrt(1. - y * y), y, sin(az) * sqrt(1. - y * y)); }
  float s = (r.x - .5) * 1.05; k = .45 + .6 * r.y; return vec3(sin(s), cos(s), (r.z - .5) * .4);
}
vec2 fly(vec3 v0, float t) { float e = (1. - exp(-uDrag * t)) / uDrag; return vec2(v0.x * e + ${WIND.toFixed(1)} * (t - e), v0.y * e - uGrav / uDrag * (t - e)) * (1. + v0.z * e * .0009); }
vec2 where(vec3 v0, float t) {
  if (uShape != 4 || t < uSplit) return fly(v0, t);
  float q = mod(float(gl_InstanceID), 4.) * 1.5708 + hash(floor(float(gl_InstanceID) / 4.) + uSeed) * 6.28; float s = t - uSplit;
  return fly(v0, uSplit) + (fly(v0, uSplit + .02) - fly(v0, uSplit)) * 50. * (1. - exp(-uDrag * 1.6 * s)) / (uDrag * 1.6) + vec2(cos(q), sin(q)) * 62. * uSize * (1. - exp(-2.4 * s)) / 1.5 - vec2(0., .5 * uGrav * s * s * .8);
}
void main() {
  vec4 r = fract(aRnd + hash(uSeed + 3.) * vec4(5.1, 1.7, 2.9, 1.3)); float k; vec3 d = dirOf(k);
  float core = uShape == 0 && r.y < uCore ? 1. : 0.; k *= mix(1., .46, core);
  vec3 v0 = d * uSpeed * k; float life = uLife * (.80 + .30 * r.z) * mix(1., .86, core);
  float back = aRib.x * min(uTrail * (.75 + .5 * r.w), uAge), t = max(0., uAge - back);
  vec2 p = where(v0, t), q = where(v0, t + .012), dir = q - p; float l = length(dir); dir = l > 1e-4 ? dir / l : vec2(0., 1.);
  float w = uWidth * (1. - .55 * aRib.x) * (1. + .25 * d.z) * (.9 + .8 * exp(-uAge * 7.));
  p.y -= back * back * uGrav * .10;                                                  // cooling sparks sink out of the trail
  p += dir * w * (aRib.x < .001 ? 1.1 : aRib.x > .999 ? -1. : 0.) + vec2(-dir.y, dir.x) * w * aRib.y;
  vA = vec4(aRib.y, aRib.x, uAge / life, t); vB = vec3(core, t / life, max(0., d.z)); vR = r;
  gl_Position = uAge / life > 1. + uTrail ? vec4(2., 2., 0., 1.) : place(uAt + p);
}`
const STAR_FS = `#version 300 es
precision highp float;
in vec4 vA; in vec3 vB; flat in vec4 vR; out vec4 o;
uniform vec3 uC1, uC2, uC3; uniform float uAge, uGlitter, uTrail, uPower;
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float across = exp(-vA.x * vA.x * 3.2), a = vA.z, born = vB.y;                        // born: how old the star was when it left this spark
  vec3 c = mix(uC1, uC2, smoothstep(.42, .62, a + (vR.x - .5) * .12)); c = mix(c, uC3, vB.x);
  c = mix(vec3(2.6, 2.3, 1.9), c * 1.9 + .06, smoothstep(.0, .13, a + vA.y * .10));       // white hot, then its own colour
  c = mix(c, vec3(1.1, .30, .07), max(smoothstep(.70, 1., a), vA.y * mix(.55, .85, uGlitter)) * .85);   // then embers
  float head = 1. - smoothstep(.72, 1.02, a), trail = pow(1. - vA.y, mix(1.5, .75, uGlitter));
  float alive = vA.y < .02 ? head : trail * (born < 1. ? 1. : 0.) * mix(.62, .5, uGlitter) * (1. - smoothstep(.85, 1.25, a));
  float tick = floor(uAge * 30. + vR.y * 30.), flick = 1. - (.15 + .55 * smoothstep(.45, 1., a)) * hash(tick + vR.x * 77.);
  float cell = floor(vA.w * 42.), spark = hash(cell * 1.7 + vR.z * 311.), on = hash(cell + tick * .37 + vR.w * 97.);
  float glit = mix(1., (spark > .45 ? 1.9 : .16) * (.35 + 1.0 * on), uGlitter * smoothstep(.0, .12, vA.y));
  o = vec4(c * across * alive * flick * glit * uPower * (1. + .5 * vB.z), 1.);
}`

// Crackle: tiny pops scattered where the stars burn out.
const POP_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aRib; layout(location=1) in vec3 aDir; layout(location=2) in vec4 aRnd;
uniform float uAge, uSpeed, uDrag, uGrav, uLife, uSeed; uniform vec2 uAt; uniform mat3 uRot;
${PLACE}
out vec2 vP; out float vI;
void main() {
  vec4 r = fract(aRnd * 7.7 + hash(uSeed) * 3.); float when = uLife * (.62 + .75 * r.x), a = uAge - when, i = a < 0. || a > .11 ? 0. : 1. - a / .11;
  vec3 v = uRot * aDir * uSpeed * (.93 + .1 * r.y); float e = (1. - exp(-uDrag * when)) / uDrag; vec2 p = vec2(v.x * e + ${WIND.toFixed(1)} * (when - e), v.y * e - uGrav / uDrag * (when - e)) + (vec2(r.z, r.w) - .5) * 34.;
  vP = vec2(aRib.x * 2. - 1., aRib.y); vI = i; gl_Position = i <= 0. ? vec4(2., 2., 0., 1.) : place(uAt + p + vP * (2.2 + 2.6 * r.z));
}`
const POP_FS = `#version 300 es
precision highp float;
in vec2 vP; in float vI; out vec4 o;
void main() { float d = dot(vP, vP); o = vec4(vec3(1., .86, .60) * (exp(-d * 9.) * 4.2 + exp(-d * 2.6) * .5 * max(0., 1. - d)) * vI, 1.); }`

// The climbing shell: sparks shed along the way, plus a bright head.
const RISE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aRib; layout(location=2) in vec4 aRnd;
uniform float uAge, uDur, uSeed, uTailAmt; uniform vec2 uFrom, uTo;
${PLACE}
out vec2 vP; out float vI, vHead;
vec2 path(float t) { float u = clamp(t / uDur, 0., 1.), h = 1. - pow(1. - u, 2.1) * (1. - .06 * u); return mix(uFrom, uTo, vec2(mix(u, h, .5), h)) + vec2(sin(u * 17. + uSeed) * 1.1 * u, 0.); }
void main() {
  vec4 r = fract(aRnd + hash(uSeed) * 2.7); vP = vec2(aRib.x * 2. - 1., aRib.y);
  if (gl_InstanceID == 0) { vHead = 1.; vI = uAge < uDur ? .55 + .45 * hash(floor(uAge * 40.)) : 0.; gl_Position = vI <= 0. ? vec4(2., 2., 0., 1.) : place(path(uAge) + vP * vec2(3.4, 4.2)); return; }
  float te = (float(gl_InstanceID) + r.x) / ${TAIL.toFixed(1)} * uDur, a = uAge - te, life = (.22 + .60 * r.y * r.y) * (.5 + .7 * uTailAmt);
  vHead = 0.; vI = a < 0. || a > life ? 0. : (1. - a / life) * (.35 + .65 * r.z) * uTailAmt * (.45 + .55 * hash(floor(uAge * 34.) + r.w * 50.));
  vec2 v = (path(te + .02) - path(te)) * 50.; vec2 p = path(te) + v * .10 * (1. - exp(-6. * a)) / 1. + (vec2(r.w, r.x) - .5) * vec2(24., 14.) * a + vec2(${WIND.toFixed(1)} * a, -26. * a * a);
  gl_Position = vI <= 0. ? vec4(2., 2., 0., 1.) : place(p + vP * vec2(.85, 1.5 + 1.2 * r.z));
}`
const RISE_FS = `#version 300 es
precision highp float;
in vec2 vP; in float vI, vHead; uniform vec3 uCol; out vec4 o;
void main() { float d = dot(vP, vP), g = max(0., 1. - d); o = vec4(mix(uCol * exp(-d * 2.4) * 1.5 * g, vec3(1., .85, .6) * (exp(-d * 10.) * 3.4 + g * g * .25), vHead) * vI, 1.); }`

// Smoke only shows where later bursts light it.
const PUFF_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aRib;
uniform vec4 uPuff; uniform vec2 uGrow; uniform vec3 uLP[${MAX_LIGHTS}], uLC[${MAX_LIGHTS}]; uniform int uLN;
${PLACE}
out vec2 vP; out vec3 vL; flat out float vS;
void main() {
  vP = vec2(aRib.x * 2. - 1., aRib.y); float a = uPuff.w, s = uPuff.z * (.7 + 1.0 * (1. - exp(-a * .5))); vec2 c = uPuff.xy + vec2(${(WIND * 1.5).toFixed(1)} * a, -2.5 * a); vec3 l = vec3(0.);
  for (int i = 0; i < uLN; i++) { vec2 d = uLP[i].xy - c; l += uLC[i] / (1. + dot(d, d) / 9000.); }
  vL = l * uGrow.x; vS = uGrow.y; gl_Position = place(c + vP * s);
}`
const PUFF_FS = `#version 300 es
precision highp float;
in vec2 vP; in vec3 vL; flat in float vS; uniform sampler2D uNoise; out vec4 o;
void main() { float d = dot(vP, vP); float n = texture(uNoise, vP * .22 + vS).r * .65 + texture(uNoise, vP * .55 + vS * 1.7).r * .35; o = vec4(vL * smoothstep(1., .0, d) * smoothstep(.30, .85, n) * .055, 1.); }`

// Puts it together: sparks, bloom, the lit city and rocks, and the broken reflection on the water.
const FULL_VS = `#version 300 es
out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`
const DOWN_FS = `#version 300 es
precision highp float; in vec2 uv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main() { o = (texture(uTex, uv + uPx * vec2(-1., -1.)) + texture(uTex, uv + uPx * vec2(1., -1.)) + texture(uTex, uv + uPx * vec2(-1., 1.)) + texture(uTex, uv + uPx) + texture(uTex, uv) * 2.) / 6.; }`
const FINAL_FS = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D uSky, uB1, uB2, uB3, uMaps, uNoise; uniform vec2 uView; uniform float uT, uScene, uMapped; uniform vec3 uLP[${MAX_LIGHTS}], uLC[${MAX_LIGHTS}]; uniform int uLN;
vec3 bloom(vec2 p) { return texture(uB1, p).rgb * .55 + texture(uB2, p).rgb * .50 + texture(uB3, p).rgb * .55; }
void main() {
  float X = (uv.x - .5) * 2. * uView.x, Y = uv.y * ${LINES.toFixed(1)} - uView.y, hz = uView.y / ${LINES.toFixed(1)};
  vec2 m = vec2(.5 + X / ${((2560 / STAGE_H) * LINES).toFixed(1)}, uv.y); vec3 k = vec3(texture(uMaps, vec2(m.x, (m.y + 2.) / 3.)).r, texture(uMaps, vec2(m.x, (m.y + 1.) / 3.)).r, texture(uMaps, vec2(m.x, m.y / 3.)).r) * uMapped;
  if (uMapped < .5) k = vec3(0., Y < 0. ? 1. : 0., 0.);                                     // k: lit by fire, sea, solid things in front
  float open = 1. - k.b;
  vec3 c = texture(uSky, uv).rgb * open + bloom(uv) * mix(.35, 1., open);
  vec3 fire = vec3(0.), haze = vec3(0.);
  for (int i = 0; i < uLN; i++) { vec2 d = vec2(X, Y) - uLP[i].xy; float r2 = dot(d, d); haze += uLC[i] * (.030 * exp(-r2 / 26000.) + .010 * exp(-r2 / 190000.)); fire += uLC[i] / (1. + d.x * d.x / 90000.); }
  c += haze * uScene * mix(.6, 1., open) + fire * k.r * uScene * .34;
  if (k.g > .003) {                                                                       // the sea
    float D = max(1., -Y), z = 1. / (D + 5.); vec2 sheet = vec2(X * z * 2.6, z * 62.);
    float w1 = texture(uNoise, sheet * vec2(.55, 1.) + vec2(uT * .013, uT * .050)).r, w2 = texture(uNoise, sheet * vec2(1.7, 2.6) + vec2(-uT * .021, uT * .085)).r, wave = w1 * .6 + w2 * .4 - .5;
    vec3 s = vec3(0.); float n = 0.;
    for (int i = 0; i < 7; i++) { float f = float(i) / 6.; float up = D * (1.15 + 1.9 * f) + 16. + 150. * f * f + wave * (26. + D * .9); vec2 q = vec2(uv.x + wave * (4. + D * .16) / (uView.x * 2.), hz + up / ${LINES.toFixed(1)}); float g = (1. - f * .72) * step(q.y, 1.); s += (texture(uSky, q).rgb * .45 + texture(uB1, q).rgb * 1.1 + texture(uB2, q).rgb * .9) * g; n += 1. - f * .72; }
    float broken = smoothstep(.40, .66, w1 * .55 + w2 * .45), flat_ = .30 + .70 * exp(-D * .012);
    vec3 col = vec3(0.); for (int i = 0; i < uLN; i++) { float dx = (X - uLP[i].x) / (46. + D * .55); col += uLC[i] * exp(-dx * dx) * .10; }          // the long column of light under each burst
    c += (s / n * (.30 + 1.9 * broken) * 1.1 + col * uScene * (.25 + 1.6 * broken)) * k.g * flat_;
  }
  c = 1. - exp(-c * 1.25);
  const float base = .020;                                                                // add as light would, over a dark sky
  vec3 shown = pow(c + base, vec3(1. / 2.2)) - pow(base, 1. / 2.2); shown += (texture(uNoise, gl_FragCoord.xy / 97.).g - .5) * .006 * step(.002, max(shown.r, max(shown.g, shown.b)));
  shown = clamp(shown, 0., 1.); o = vec4(shown, max(shown.r, max(shown.g, shown.b)) * .60);
}`

type Uniforms = Record<string, WebGLUniformLocation | null>
interface Program { p: WebGLProgram; u: Uniforms }

export class GLRenderer implements Renderer {
  lost = false
  private w = 0; private h = 0
  private prog!: Record<'star' | 'pop' | 'rise' | 'puff' | 'down' | 'final', Program>
  private ribbon!: WebGLVertexArrayObject; private quad!: WebGLVertexArrayObject; private none!: WebGLVertexArrayObject
  private sky!: Target; private b: Target[] = []
  private noise!: WebGLTexture; private maps!: WebGLTexture; private mapped = 0
  private float = false
  private art?: HTMLImageElement
  private LP = new Float32Array(MAX_LIGHTS * 3); private LC = new Float32Array(MAX_LIGHTS * 3)

  /** Null when this computer can't do it; the caller then uses the simpler renderer. */
  static create(canvas: HTMLCanvasElement): GLRenderer | null {
    try {
      const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: 'high-performance' })
      return gl ? new GLRenderer(gl, canvas) : null
    } catch (e) { console.warn('Fireworks: using the simple renderer.', e); return null }
  }
  private constructor(private gl: WebGL2RenderingContext, private canvas: HTMLCanvasElement) {
    this.build()
    canvas.addEventListener('webglcontextlost', this.onLost); canvas.addEventListener('webglcontextrestored', this.onBack)
  }
  private onLost = (e: Event) => { e.preventDefault(); this.lost = true }
  private onBack = () => { this.build(); const { w, h } = this; this.w = 0; this.resize(w, h); this.lost = false }

  private build() {
    const gl = this.gl; this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear')
    const make = (vs: string, fs: string): Program => {
      const p = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(s) ?? 'shader'); gl.attachShader(p, s); gl.deleteShader(s) }
      gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(p) ?? 'link')
      const u: Uniforms = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) as number
      for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i)!.name; u[name.replace('[0]', '')] = gl.getUniformLocation(p, name) }
      return { p, u }
    }
    this.prog = { star: make(STAR_VS, STAR_FS), pop: make(POP_VS, POP_FS), rise: make(RISE_VS, RISE_FS), puff: make(PUFF_VS, PUFF_FS), down: make(FULL_VS, DOWN_FS), final: make(FULL_VS, FINAL_FS) }
    // directions spread evenly over a ball, shuffled so that drawing fewer of them still looks even
    const rnd = seeded(99), order = Array.from({ length: STARS }, (_, i) => i); for (let i = STARS - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j]!, order[i]!] }
    const inst = new Float32Array(STARS * 7)
    order.forEach((k, i) => { const y = 1 - 2 * (k + .5) / STARS, a = k * 2.399963, q = Math.sqrt(1 - y * y); inst.set([Math.cos(a) * q, y, Math.sin(a) * q, rnd(), rnd(), rnd(), rnd()], i * 7) })
    const rib = new Float32Array((SEGMENTS + 1) * 4); for (let i = 0; i <= SEGMENTS; i++) rib.set([i / SEGMENTS, -1, i / SEGMENTS, 1], i * 4)
    const buffer = (d: Float32Array<ArrayBuffer>) => { const b = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b }
    const stars = buffer(inst), shape = (corners: WebGLBuffer) => {
      const v = gl.createVertexArray()!; gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, corners); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ARRAY_BUFFER, stars)
      for (const [i, n, o] of [[1, 3, 0], [2, 4, 12]] as const) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 28, o); gl.vertexAttribDivisor(i, 1) }
      return v
    }
    this.ribbon = shape(buffer(rib)); this.quad = shape(buffer(new Float32Array([0, -1, 0, 1, 1, -1, 1, 1])))
    this.none = gl.createVertexArray()!
    // tiling cloud noise for smoke and waves
    const N = 128, px = new Uint8Array(N * N * 4), oct = [4, 8, 16, 32].map((c) => ({ c, g: Float32Array.from({ length: c * c }, rnd) })), s = (f: number) => f * f * (3 - 2 * f)
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, a = .5
      for (const { c, g } of oct) { const u = (x / N) * c, w = (y / N) * c, i = Math.floor(u), j = Math.floor(w), fx = s(u - i), fy = s(w - j), at = (p: number, q: number) => g[(q % c) * c + (p % c)]!; v += a * ((at(i, j) * (1 - fx) + at(i + 1, j) * fx) * (1 - fy) + (at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx) * fy); a *= .5 }
      const o = (y * N + x) * 4; px[o] = Math.min(255, v / .9375 * 255); px[o + 1] = rnd() * 255; px[o + 3] = 255
    }
    this.noise = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, px)
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
    this.maps = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.maps); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); this.mapped = 0
    // which parts of the picture are lit by fire, are water, or stand in front of the sky
    const use = () => { if (gl.isContextLost()) return; gl.bindTexture(gl.TEXTURE_2D, this.maps); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.art!); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v); this.mapped = 1 }
    if (this.art?.complete) use(); else { this.art = new Image(); this.art.src = maps.src; this.art.decode().then(use, () => {}) }
  }

  private target(w: number, h: number): Target {
    const gl = this.gl, tex = gl.createTexture()!, fb = gl.createFramebuffer()!
    gl.bindTexture(gl.TEXTURE_2D, tex)
    if (this.float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null)
    for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v)
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0)
    return { tex, fb, w, h }
  }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h) return
    this.w = w; this.h = h; this.canvas.width = w; this.canvas.height = h; const gl = this.gl
    for (const t of [this.sky, ...this.b]) if (t) { gl.deleteTexture(t.tex); gl.deleteFramebuffer(t.fb) }
    this.sky = this.target(w, h); this.b = [3, 8, 20].map((k) => this.target(Math.ceil(w / k), Math.ceil(h / k)))
  }

  draw(f: Frame) {
    const gl = this.gl, { prog, w, h } = this, half = w / 2, up = LINES - HZ
    const use = (p: Program) => { gl.useProgram(p.p); if (p.u.uView) gl.uniform2f(p.u.uView, half, up); return p.u }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.sky.fb); gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT)
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.bindVertexArray(this.quad)
    const n = Math.min(MAX_LIGHTS, f.lights.length)
    f.lights.forEach((l, i) => { this.LP.set([l.x, l.y, 0], i * 3); this.LC.set([l.r, l.g, l.b], i * 3) })

    if (n && f.puffs.length) {
      const u = use(prog.puff); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.noise); gl.uniform1i(u.uNoise!, 0); gl.uniform3fv(u.uLP!, this.LP); gl.uniform3fv(u.uLC!, this.LC); gl.uniform1i(u.uLN!, n)
      const step = f.quality < .6 ? 2 : 1
      for (let i = 0; i < f.puffs.length; i += step) { const p = f.puffs[i]!, a = f.t - p.t0; gl.uniform4f(u.uPuff!, p.x, p.y, p.size, a); gl.uniform2f(u.uGrow!, Math.min(1, a * 1.2) * Math.max(0, 1 - a / 11) * step, p.seed); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4) }
    }
    if (f.rises.length) {
      const u = use(prog.rise)
      for (const s of f.rises) { gl.uniform1f(u.uAge!, f.t - s.t0); gl.uniform1f(u.uDur!, s.dur); gl.uniform1f(u.uSeed!, s.seed); gl.uniform1f(u.uTailAmt!, s.tail); gl.uniform2f(u.uFrom!, s.x0, -6); gl.uniform2f(u.uTo!, s.x1, s.y1); gl.uniform3fv(u.uCol!, s.color); this.quads(Math.round(1 + (TAIL - 1) * f.quality)) }
    }
    const kin = (u: Uniforms, b: Burst, age: number) => { gl.uniform1f(u.uAge!, age); gl.uniform1f(u.uSpeed!, b.radius * b.drag); gl.uniform1f(u.uDrag!, b.drag); gl.uniform1f(u.uGrav!, b.gravity); gl.uniform1f(u.uLife!, b.life); gl.uniform1f(u.uSeed!, b.seed); gl.uniform2f(u.uAt!, b.x, b.y); gl.uniformMatrix3fv(u.uRot!, false, spin(b.seed, b.shape)) }
    if (f.bursts.length) {
      const u = use(prog.star); gl.bindVertexArray(this.ribbon)
      for (const b of f.bursts) {
        const age = f.t - b.t0; if (age < 0) continue
        kin(u, b, age); gl.uniform1f(u.uTrail!, b.trail); gl.uniform1f(u.uWidth!, b.width); gl.uniform1f(u.uCore!, b.core); gl.uniform1f(u.uSplit!, b.split); gl.uniform1f(u.uSize!, b.size); gl.uniform1i(u.uShape!, b.shape); gl.uniform1f(u.uGlitter!, b.glitter); gl.uniform3fv(u.uC1!, b.c1); gl.uniform3fv(u.uC2!, b.c2); gl.uniform3fv(u.uC3!, b.c3)
        const whole = b.shape === 2 ? 90 : b.shape === 3 ? 110 : b.n, q = b.shape === 2 || b.shape === 3 ? 1 : f.quality; gl.uniform1f(u.uPower!, 1 / Math.sqrt(q))
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, Math.max(8, Math.round(whole * q)))
      }
      if (f.bursts.some((b) => b.pops)) { const v = use(prog.pop); gl.bindVertexArray(this.quad); for (const b of f.bursts) if (b.pops && f.t - b.t0 > b.life * .5) { kin(v, b, f.t - b.t0); this.quads(Math.round(b.pops * f.quality)) } }
    }

    gl.disable(gl.BLEND); gl.bindVertexArray(this.none); { const u = use(prog.down); gl.activeTexture(gl.TEXTURE0); gl.uniform1i(u.uTex!, 0); let from = this.sky; for (const t of this.b) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); gl.viewport(0, 0, t.w, t.h); gl.bindTexture(gl.TEXTURE_2D, from.tex); gl.uniform2f(u.uPx!, .8 / t.w * .62, .8 / t.h * .62); gl.drawArrays(gl.TRIANGLES, 0, 3); from = t } }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, w, h); const u = use(prog.final)
    ;[this.sky.tex, this.b[0]!.tex, this.b[1]!.tex, this.b[2]!.tex, this.maps, this.noise].forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t) }); ['uSky', 'uB1', 'uB2', 'uB3', 'uMaps', 'uNoise'].forEach((k, i) => gl.uniform1i(u[k]!, i))
    gl.uniform1f(u.uT!, f.t % 1000); gl.uniform1f(u.uScene!, f.scene); gl.uniform1f(u.uMapped!, this.mapped); gl.uniform3fv(u.uLP!, this.LP); gl.uniform3fv(u.uLC!, this.LC); gl.uniform1i(u.uLN!, n)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
  }
  private quads(n: number) { this.gl.drawArraysInstanced(this.gl.TRIANGLE_STRIP, 0, 4, n) }
  clear() { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT) }
  dispose() { this.canvas.removeEventListener('webglcontextlost', this.onLost); this.canvas.removeEventListener('webglcontextrestored', this.onBack) }
}
interface Target { tex: WebGLTexture; fb: WebGLFramebuffer; w: number; h: number }

const M = new Float32Array(9)
/** A fixed turn for each burst, so no two flowers show the same face; rings tip towards us by different amounts. */
function spin(seed: number, shape: number) {
  const a = seed * 12.9, b = shape === 2 ? .35 + (seed % 1) * .85 : seed * 7.3, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b)
  M.set([ca, sa * cb, sa * sb, -sa, ca * cb, ca * sb, 0, -sb, cb]); return M
}

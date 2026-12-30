import { LINES, WIDE, WIND } from './units'

export const MAX_LIGHTS = 8, SEGMENTS = 15, TAIL = 210
const HEAD = '#version 300 es\nprecision highp float; precision highp int;\n'

// Two ways to say where something is. `lines`: x from the middle, y up from the bottom, 540 lines high. `scene`: 0 to 1 over the painted
// picture, y down. uVis is the part of the picture this screen shows (all of it on a 16:9 TV).
const PLACE = `
uniform vec2 uVis;
vec4 atScene(vec2 s) { vec2 q = (s - .5) / uVis * 2.; return vec4(q.x, -q.y, 0., 1.); }
vec4 atLines(vec2 p) { return atScene(vec2(p.x / ${WIDE.toFixed(1)} + .5, 1. - p.y / ${LINES.toFixed(1)})); }
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
`
// The camera moves in slowly: the picture grows around a point in the valley, and what is close grows a little more.
const CAMERA = `
uniform vec4 uCam;                         // how far in: village, near trees; drift x, y
const vec2 PIVOT = vec2(.5, .60);
vec2 toPicture(vec2 s, float zoom, float near) { return (s - PIVOT - uCam.zw * near) / zoom + PIVOT; }
vec2 fromPicture(vec2 b, float zoom, float near) { return (b - PIVOT) * zoom + PIVOT + uCam.zw * near; }
`
// The ring of light of the last ten seconds: it leaves the number and runs outwards over the whole valley, bright in front and soft behind.
const RING = `
uniform vec4 uRing;                        // how far it has come, how strong it still is, how wide it has grown, the height of the number
float ringFront(vec2 s) { return length((s - vec2(.5, uRing.w)) * vec2(16. / 9., 1.12)) - uRing.x; }
float ringAt(float d) { float q = d / (d < 0. ? .10 + uRing.z * .16 : .020 + uRing.z * .030); return exp(-q * q) * uRing.y; }
`

// ---------------------------------------------------------------- a star and the sparks behind it: one ribbon, whose points are the same star a little earlier
export const STAR_VS = HEAD + `
layout(location=0) in vec2 aRib;          // x: how far back along the trail, y: side
layout(location=1) in vec3 aDir;
layout(location=2) in vec4 aRnd;
uniform float uAge, uSpeed, uDrag, uGrav, uLife, uTrail, uWidth, uCore, uSplit, uSeed, uSize;
uniform int uShape; uniform vec2 uAt; uniform mat3 uRot;
${PLACE}
out vec4 vA; out vec3 vB; flat out vec4 vR;
vec3 dirOf(out float k) {
  float id = float(gl_InstanceID); vec4 r = fract(aRnd + hash(uSeed) * vec4(1., 2.3, 3.7, 5.1)); k = .94 + .10 * r.x;
  if (uShape == 0) return uRot * aDir;
  if (uShape == 1) { float a = floor(mod(id, 20.)); float az = a * 2.39996 + uSeed, el = mix(-.35, 1.25, hash(a + uSeed)); vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)); k = .72 + .30 * hash(a * 3. + uSeed) + .07 * r.y; return normalize(d + (r.xyz - .5) * .11); }
  if (uShape == 2) { float a = id * 6.28318 / 96.; k = 1. + .015 * (r.x - .5); return uRot * vec3(cos(a), sin(a), 0.); }
  if (uShape == 3) { k = 1. + .012 * (r.x - .5); float t = (hash(uSeed) - .5) * .16; return vec3(aDir.x * cos(t) - aDir.y * sin(t), aDir.x * sin(t) + aDir.y * cos(t), aDir.z); }
  if (uShape == 4) { float a = floor(id / 4.); float y = 1. - 2. * (a + .5) / 28., az = a * 2.39996 + uSeed; k = .95 + .1 * hash(a + uSeed); return uRot * vec3(cos(az) * sqrt(1. - y * y), y, sin(az) * sqrt(1. - y * y)); }
  float s = (r.x - .5) * .62; k = .40 + .65 * r.y; return vec3(sin(s), cos(s), (r.z - .5) * .4);
}
vec2 fly(vec3 v0, float t) { float e = (1. - exp(-uDrag * t)) / uDrag; return vec2(v0.x * e + ${WIND.toFixed(1)} * (t - e), v0.y * e - uGrav / uDrag * (t - e)) * (uShape == 3 ? 1. : 1. + v0.z * e * .0009); }
vec2 where(vec3 v0, float t) {
  if (uShape != 4 || t < uSplit) return fly(v0, t);
  float q = mod(float(gl_InstanceID), 4.) * 1.5708 + hash(floor(float(gl_InstanceID) / 4.) + uSeed) * 6.28; float s = t - uSplit;
  return fly(v0, uSplit) + (fly(v0, uSplit + .02) - fly(v0, uSplit)) * 50. * (1. - exp(-uDrag * 1.6 * s)) / (uDrag * 1.6) + vec2(cos(q), sin(q)) * 60. * uSize * (1. - exp(-2.4 * s)) / 1.5 - vec2(0., .4 * uGrav * s * s);
}
void main() {
  vec4 r = fract(aRnd + hash(uSeed + 3.) * vec4(5.1, 1.7, 2.9, 1.3)); float k; vec3 d = dirOf(k);
  float core = uShape == 3 ? aDir.z : uShape == 0 && r.y < uCore ? 1. : 0.; k *= uShape == 3 ? 1. : mix(1., .46, core);
  vec3 v0 = d * uSpeed * k; float life = uLife * (uShape == 3 ? .92 + .12 * r.z : (.80 + .30 * r.z) * mix(1., .86, core));
  float back = aRib.x * min(uTrail * (.75 + .5 * r.w), uAge), t = max(0., uAge - back);
  vec2 p = where(v0, t), q = where(v0, t + .012), dir = q - p; float l = length(dir); dir = l > 1e-4 ? dir / l : vec2(0., 1.);
  float w = uWidth * (1. - .62 * aRib.x) * (uShape == 3 ? 1.15 : 1. + .25 * d.z) * (.9 + .7 * exp(-uAge * 7.));
  p.y -= back * back * uGrav * .10;                                                  // cooling sparks sink out of the trail
  p += dir * w * (aRib.x < .001 ? 1.1 : aRib.x > .999 ? -1. : 0.) + vec2(-dir.y, dir.x) * w * aRib.y;
  vA = vec4(aRib.y, aRib.x, uAge / life, t); vB = vec3(core, t / life, uShape == 3 ? .3 : max(0., d.z)); vR = r;
  gl_Position = uAge / life > 1. + uTrail ? vec4(2., 2., 0., 1.) : atLines(uAt + p);
}`
export const STAR_FS = HEAD + `
in vec4 vA; in vec3 vB; flat in vec4 vR; out vec4 o;
uniform vec3 uC1, uC2, uC3; uniform float uAge, uGlitter, uPower, uBlink, uNear;
float hash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
void main() {
  float across = exp(-vA.x * vA.x * 3.), a = vA.z, born = vB.y;                          // born: how old the star was when it left this spark
  vec3 c = mix(uC1, uC2, smoothstep(.42, .62, a + (vR.x - .5) * .12)); c = mix(c, uC3, vB.x);
  c = mix(vec3(3.2, 2.8, 2.3), c * 2.5 + .05, smoothstep(.0, .12, a + vA.y * .10));       // white hot, then its own colour
  c = mix(c, vec3(1.2, .30, .06), max(smoothstep(.74, 1., a) * (1. - uBlink), vA.y * mix(.5, .85, uGlitter)) * .85);   // then embers
  float head = 1. - smoothstep(.74, 1.02, a), trail = pow(1. - vA.y, mix(1.5, .75, uGlitter));
  float alive = vA.y < .02 ? head * 1.35 : trail * (born < 1. ? 1. : 0.) * mix(.62, .5, uGlitter) * (1. - smoothstep(.85, 1.25, a));
  float tick = floor(uAge * 30. + vR.y * 30.), flick = 1. - (.12 + .5 * smoothstep(.45, 1., a)) * hash(tick + vR.x * 77.);
  float cell = floor(vA.w * 46.), spark = hash(cell * 1.7 + vR.z * 311.), on = hash(cell + tick * .37 + vR.w * 97.);
  float glit = mix(1., (spark > .45 ? 2.1 : .14) * (.35 + 1.0 * on), uGlitter * smoothstep(.0, .12, vA.y));
  // strobing stars: each one winks on its own, only a point at a time
  float wink = hash(floor(uAge * (5. + 3. * vR.w) + vR.x * 40.) + vR.z * 53.), blink = mix(1., wink > .62 ? 2.4 : .16, uBlink * smoothstep(.22, .42, a));
  c = mix(c, vec3(1.7, 1.6, 1.45), uBlink * smoothstep(.22, .42, a) * .7);
  c *= across * alive * flick * glit * blink * uPower * mix(.10, 1., smoothstep(0., .16, uAge)) * (1. + .5 * vB.z);
  o = vec4(c, uNear * max(c.r, max(c.g, c.b)));                                            // alpha: how much of this light is in front of the mountains
}`

// ---------------------------------------------------------------- crackle: tiny pops where the stars burn out
export const POP_VS = HEAD + `
layout(location=0) in vec2 aRib; layout(location=1) in vec3 aDir; layout(location=2) in vec4 aRnd;
uniform float uAge, uSpeed, uDrag, uGrav, uLife, uSeed; uniform vec2 uAt; uniform mat3 uRot;
${PLACE}
out vec2 vP; out float vI;
void main() {
  vec4 r = fract(aRnd * 7.7 + hash(uSeed) * 3.); float when = uLife * (.62 + .75 * r.x), a = uAge - when, i = a < 0. || a > .12 ? 0. : 1. - a / .12;
  vec3 v = uRot * aDir * uSpeed * (.93 + .1 * r.y); float e = (1. - exp(-uDrag * when)) / uDrag; vec2 p = vec2(v.x * e + ${WIND.toFixed(1)} * (when - e), v.y * e - uGrav / uDrag * (when - e)) + (vec2(r.z, r.w) - .5) * 34.;
  vP = vec2(aRib.x * 2. - 1., aRib.y); vI = i; gl_Position = i <= 0. ? vec4(2., 2., 0., 1.) : atLines(uAt + p + vP * (1.8 + 2.4 * r.z));
}`
export const POP_FS = HEAD + `
in vec2 vP; in float vI; uniform float uNear; out vec4 o;
void main() { float d = dot(vP, vP); vec3 c = vec3(1., .86, .60) * (exp(-d * 9.) * 5. + exp(-d * 2.6) * .5 * max(0., 1. - d)) * vI; o = vec4(c, uNear * c.r); }`

// ---------------------------------------------------------------- the climbing shell: sparks shed along the way, plus a bright head
export const RISE_VS = HEAD + `
layout(location=0) in vec2 aRib; layout(location=2) in vec4 aRnd;
uniform float uAge, uDur, uSeed, uTailAmt; uniform vec2 uFrom, uTo;
${PLACE}
out vec2 vP; out float vI, vHead;
vec2 path(float t) { float u = clamp(t / uDur, 0., 1.), h = 1. - pow(1. - u, 2.0) * (1. - .06 * u); return mix(uFrom, uTo, vec2(mix(u, h, .55), h)) + vec2(sin(u * 17. + uSeed) * .9 * u * (1. - u), 0.); }
void main() {
  vec4 r = fract(aRnd + hash(uSeed) * 2.7); vP = vec2(aRib.x * 2. - 1., aRib.y);
  if (gl_InstanceID == 0) { vHead = 1.; vI = uAge < uDur ? (.55 + .45 * hash(floor(uAge * 40.))) * min(1., .35 + uTailAmt) : 0.; gl_Position = vI <= 0. ? vec4(2., 2., 0., 1.) : atLines(path(uAge) + vP * vec2(3., 3.8)); return; }
  float te = (float(gl_InstanceID) + r.x) / ${TAIL.toFixed(1)} * uDur, a = uAge - te, life = (.20 + .70 * r.y * r.y) * (.5 + .7 * uTailAmt);
  vHead = 0.; vI = a < 0. || a > life ? 0. : (1. - a / life) * (.35 + .65 * r.z) * min(1.2, uTailAmt) * (.45 + .55 * hash(floor(uAge * 34.) + r.w * 50.));
  vec2 v = (path(te + .02) - path(te)) * 50.; vec2 p = path(te) + v * .10 * (1. - exp(-6. * a)) + (vec2(r.w, r.x) - .5) * vec2(22., 12.) * a + vec2(${WIND.toFixed(1)} * a, -26. * a * a);
  gl_Position = vI <= 0. ? vec4(2., 2., 0., 1.) : atLines(p + vP * vec2(.62, 1.1 + 1.2 * r.z));
}`
export const RISE_FS = HEAD + `
in vec2 vP; in float vI, vHead; uniform vec3 uCol; uniform float uNear; out vec4 o;
void main() { float d = dot(vP, vP), g = max(0., 1. - d); vec3 c = mix(uCol * exp(-d * 2.4) * 2. * g, vec3(1., .85, .6) * (exp(-d * 10.) * 3.8 + g * g * .25), vHead) * vI; o = vec4(c, uNear * max(c.r, max(c.g, c.b))); }`

// ---------------------------------------------------------------- smoke, which only shows where later flowers light it
export const PUFF_VS = HEAD + `
layout(location=0) in vec2 aRib;
uniform vec4 uPuff; uniform vec2 uGrow; uniform vec3 uLP[${MAX_LIGHTS}], uLC[${MAX_LIGHTS}]; uniform int uLN;
${PLACE}
out vec2 vP; out vec3 vL; flat out float vS;
void main() {
  vP = vec2(aRib.x * 2. - 1., aRib.y); float a = uPuff.w, s = uPuff.z * (.7 + 1.0 * (1. - exp(-a * .5))); vec2 c = uPuff.xy + vec2(${(WIND * 1.6).toFixed(1)} * a, -3. * a); vec3 l = vec3(0.);
  for (int i = 0; i < uLN; i++) { vec2 d = uLP[i].xy - c; l += uLC[i] / (1. + dot(d, d) / 9000.); }
  vL = l * uGrow.x; vS = uGrow.y; gl_Position = atLines(c + vP * s);
}`
export const PUFF_FS = HEAD + `
in vec2 vP; in vec3 vL; flat in float vS; uniform sampler2D uNoise; out vec4 o;
void main() { float d = dot(vP, vP); float n = texture(uNoise, vP * .20 + vS).r * .62 + texture(uNoise, vP * .52 + vS * 1.7).r * .38; o = vec4(vL * smoothstep(1., .0, d) * smoothstep(.30, .80, n) * .105, 1.); }`

// ---------------------------------------------------------------- whole-screen steps
export const FULL_VS = HEAD + `out vec2 uv; void main() { uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.; gl_Position = vec4(uv * 2. - 1., 0., 1.); }`
export const DOWN_FS = HEAD + `
in vec2 uv; uniform sampler2D uTex; uniform vec2 uPx; out vec4 o;
void main() { o = (texture(uTex, uv + uPx * vec2(-1., -1.)) + texture(uTex, uv + uPx * vec2(1., -1.)) + texture(uTex, uv + uPx * vec2(-1., 1.)) + texture(uTex, uv + uPx) + texture(uTex, uv) * 2.) / 6.; }`
/** The way back up: each small blurred picture is spread softly over the next larger one, so the glow has no corners. */
export const UP_FS = HEAD + `
in vec2 uv; uniform sampler2D uTex; uniform vec2 uPx; uniform float uMix; out vec4 o;
void main() { vec4 c = texture(uTex, uv) * 4.; for (int i = 0; i < 4; i++) { vec2 d = vec2(i & 1, i >> 1) * 2. - 1.; c += texture(uTex, uv + uPx * d) + texture(uTex, uv + uPx * (i < 2 ? vec2(d.x, 0.) : vec2(0., d.x))) * 2.; } o = c / 16. * uMix; }`
/** Once, when the pictures arrive: puts grey pictures into the channels of one, so the scene needs fewer look-ups. */
export const PACK_FS = HEAD + `
in vec2 uv; uniform sampler2D uTex, uTex2; uniform int uMode; out vec4 o;
float tile(sampler2D s, float i, float n) { float px = .5 / float(textureSize(s, 0).y) * n; return texture(s, vec2(uv.x, (clamp(uv.y, px, 1. - px) + i) / n)).g; }
void main() {
  if (uMode == 0) o = vec4(tile(uTex, 0., 5.), tile(uTex, 1., 5.), tile(uTex, 2., 5.), tile(uTex, 3., 5.));
  else if (uMode == 1) o = vec4(tile(uTex2, 0., 2.), tile(uTex2, 1., 2.), tile(uTex, 4., 5.), 1.);
  else { vec3 c = texture(uTex, uv).rgb; o = vec4(mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)), uMode == 2 ? texture(uTex2, uv).r : uMode == 3 ? texture(uTex2, uv).g : texture(uTex2, uv).b); }   // the texture stores it as sRGB again
}`

/** The picture itself: moonlit village, its windows one by one, sky, fog, and whatever light the fireworks throw on it. */
export const sceneFs = (show: boolean) => HEAD + (show ? '#define SHOW\n' : '') + `
in vec2 uv; out vec4 o;
uniform sampler2D uBase, uWin, uMapA, uMapB, uFore, uNoise;
uniform vec2 uVis; uniform float uT, uAwake, uStrings, uBreath, uAspect;
uniform vec4 uText;                                                    // the number: its height in the picture, half its width, how much light it gives, how far the sky steps back behind it
#ifdef SHOW
uniform sampler2D uSparks, uGlow, uMist;
uniform vec3 uWash[3]; uniform vec3 uLP[${MAX_LIGHTS}], uLC[${MAX_LIGHTS}]; uniform int uLN;
#endif
${CAMERA}
${RING}
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
const vec2 MOON = vec2(.232, .148); const vec3 WARM = vec3(1., .60, .26);
void main() {
  vec2 S = .5 + (vec2(uv.x, 1. - uv.y) - .5) * uVis, asp = vec2(uAspect, 1.);
  vec2 B = toPicture(S, uCam.x, .5), N = toPicture(S, uCam.y, 1.6), K = toPicture(S, 1. + (uCam.x - 1.) * .35, .15);
  vec4 base = texture(uBase, B), win = texture(uWin, B), a = texture(uMapA, B), b = texture(uMapB, B), fore = texture(uFore, N);
  float solid = base.a, village = win.a, dist = b.r, front = ringFront(S), ring = ringAt(front);
  a *= a; b.b *= b.b;

  // ---- the ground: moonlight, then every lamp that is on
  vec3 c = base.rgb * 1.02;
  vec3 albedo = base.rgb / (max(base.b, .004)) * vec3(1.32, 1.18, 1.); albedo = mix(vec3(.9), clamp(albedo, .2, 1.25), .6);
  float mine = hash2(vec2(floor(b.g * 90.), 3.)), on = smoothstep(b.g - .02, b.g + .02, uAwake * 1.04 - .02), hot = smoothstep(.22, .70, max(win.r, win.g));
  float round = mix(smoothstep(b.g - .26, b.g + .26, uAwake * 1.04), on, hot);                                     // the glass goes on at once; the light it throws on the wall blends with its neighbours'
  c += win.rgb * mix(vec3(1.05, .92, .74), vec3(1.70, .76, .32), hot) * round * (.70 + .45 * mine) * (1. + ring * 1.5);
  c += textureLod(uWin, B, 4.6).rgb * vec3(1., .74, .46) * on * (.12 + .13 * uAwake) * (1. + ring * 2.);              // the glow around a window on a cold night
  c += b.b * albedo * WARM * .42 * smoothstep(.10, .30, uAwake);
  c += a.a * albedo * vec3(1., .56, .27) * .52 * uStrings;
  c = c * (1. + ring * .55) + ring * vec3(1., .66, .32) * (.02 + .20 * min(base.b * 10., 1.6)) * solid;
#ifdef SHOW
  vec3 wash = a.r * uWash[0] + a.g * uWash[1] + a.b * uWash[2]; c += wash * albedo;
  vec3 all = (uWash[0] + uWash[1] + uWash[2]) * .333;
#endif

  // ---- cold air between us and the mountains, thicker low in the valley
  float n = texture(uNoise, vec2(S.x * .55 + uT * .0016, S.y * 1.5)).r, far = smoothstep(.46, 1., dist);
  vec3 air = vec3(.030, .050, .118) + vec3(.050, .030, .014) * uAwake * smoothstep(.40, .70, S.y);
#ifdef SHOW
  air += all * .035;
#endif
  float thick = far * (.20 + .42 * smoothstep(.34, .60, S.y) * smoothstep(.25, .75, n)) * solid;
  c = mix(c, air * solid, thick);

  // ---- the sky
  float down = K.y; vec3 sky = mix(vec3(.0042, .0085, .030), vec3(.020, .042, .112), smoothstep(-.05, .62, down)); sky += vec3(.034, .024, .020) * uAwake * smoothstep(.24, .62, down);
  vec2 m = (K - MOON) * asp; float r = length(m), veil = texture(uNoise, vec2(K.x * .9 + uT * .0011, K.y * 2.3 + .2)).r * .6 + texture(uNoise, vec2(K.x * 2.4 + uT * .0019, K.y * 5.1)).r * .4;
  vec2 g = K * vec2(130., 73.), cell = floor(g); float h = hash2(cell); vec2 at = vec2(hash2(cell + 7.), hash2(cell + 13.)) * .7 + .15; float far2 = length((g - cell - at));
  float star = h > .74 ? exp(-far2 * far2 * mix(95., 34., pow(hash2(cell + 3.), 6.))) * pow(hash2(cell + 21.), 2.6) * (1. - .45 * sin(uT * (.4 + h) + h * 90.) * hash2(cell + 5.)) : 0.;
  float cloud = smoothstep(.50, .86, veil) * smoothstep(.70, .30, down);
  sky += star * vec3(.62, .72, 1.) * .85 * (1. - cloud) * smoothstep(.60, .30, down) * smoothstep(.02, .10, r);
  float disc = smoothstep(.0345, .0325, r), sea = texture(uNoise, m * 4.6 + .37).r * .6 + texture(uNoise, m * 11. + .1).r * .4;
  sky += vec3(.50, .60, .84) * (exp(-r * 11.) * .13 + exp(-r * 38.) * .22) + cloud * vec3(.30, .38, .60) * (exp(-r * 5.) * .30 + .018);
  sky = mix(sky, vec3(1.0, .97, .88) * (1.25 - .75 * smoothstep(.42, .74, sea)) * (1. - .30 * smoothstep(.012, .034, r)), disc * (1. - cloud * .55));
  float open = 1. - solid;

  // ---- the number shines into the air around it, and the sky behind it steps back a little
  vec2 q = vec2(max(abs(S.x - .5) - uText.y, 0.) * uAspect, S.y - uText.x); float near = exp(-dot(q, q) * 17.), shade = exp(-dot(q, q) * 34.) * uText.w;
#ifdef SHOW
  vec4 sp = texture(uSparks, uv); float before = clamp(sp.a / (max(sp.r, max(sp.g, sp.b)) + 1e-4), 0., 1.), seen = open + (solid - village) * before;
  vec3 haze = vec3(0.);
  for (int i = 0; i < uLN; i++) { vec2 d = (S - uLP[i].xy) * asp; float r2 = dot(d, d); haze += uLC[i] * (.040 * exp(-r2 * 9.) + .013 * exp(-r2 * 1.6)); }
  sky += haze * (1. + cloud * 1.6);
  c += haze * solid * .30 * (1. - village * .6);
  sky *= 1. - shade * .5; c *= 1. - shade * .42;
  c += sky * open;
  vec3 fire = sp.rgb * seen + texture(uGlow, uv).rgb * .42 * mix(.45, 1., seen) + texture(uMist, uv).rgb * (1. - village);
  c += fire * (1. - shade * .72);
#else
  sky *= 1. - shade * .5; c *= 1. - shade * .42;
  c += sky * open;
#endif
  c += vec3(1., .56, .20) * near * uText.z * (.008 + .020 * uText.z);
  c += albedo * base.b * WARM * uText.z * .55 * exp(-pow(length((S - vec2(.5, .80)) * vec2(1.5, 2.6)), 2.) * 5.);          // and falls on the snow below it
  vec2 e = (S - vec2(.5, uText.x)) * asp; float er = length(e), line = front / (.008 + .010 * uRing.z); c += vec3(1., .66, .32) * (ring * .030 * open + exp(-line * line) * uRing.y * .042 * (1. - solid * .6));
  c *= 1. + uBreath * .8; c += vec3(1., .55, .20) * uBreath * (.34 * exp(-er * er * 11.) + .05 * exp(-er * er * 2.2));

  // ---- the trees right in front of us
  vec3 nf = fore.rgb * (1.05 + uText.z * vec3(.16, .08, .02));
#ifdef SHOW
  nf += fore.rgb * (all * 5. + (S.x < .5 ? uWash[0] : uWash[2]) * 3.);
#endif
  c = c * (1. - fore.a) + nf;

  vec2 v = S - .5; c *= 1. - .62 * smoothstep(.16, .62, dot(v, v) * 1.25);
  c = 1. - exp(-c * 1.55);
  c = pow(c, vec3(1. / 2.2)); c = mix(c, c * c * (3. - 2. * c), .18);
  o = vec4(c + (texture(uNoise, gl_FragCoord.xy / 128.).g - .5) / 170., 1.);
}`

// ---------------------------------------------------------------- string lights and street lamps, each with its own halo
export const BULB_VS = HEAD + `
layout(location=0) in vec4 aBulb;          // where, how far, which colour
layout(location=1) in vec2 aWhen;          // when it comes on (0 to 1), a random number
uniform float uT, uStrings, uAwake, uPx, uBreath;
${PLACE}
${CAMERA}
${RING}
out vec3 vC; out float vCore;
void main() {
  float lamp = step(8.5, aBulb.w), on = lamp > .5 ? smoothstep(aWhen.x, aWhen.x + .04, uAwake) : smoothstep(aWhen.x, aWhen.x + .02, uStrings * 1.03), k = 70. / aBulb.z;
  vec3 c = aBulb.w < 1.5 ? vec3(1., .66, .30) : aBulb.w < 2.5 ? vec3(1., .20, .13) : aBulb.w < 3.5 ? vec3(.30, 1., .42) : aBulb.w < 4.5 ? vec3(1., .80, .36) : vec3(1., .68, .34);
  float tw = lamp > .5 ? 1. : .82 + .30 * sin(uT * (.7 + 1.6 * aWhen.y) + aWhen.y * 60.);
  vec2 at = fromPicture(aBulb.xy, uCam.x, .5); tw *= 1. + ringAt(ringFront(at)) * .9 + uBreath * .3;
  float size = (lamp > .5 ? 60. : 38.) * k * uPx; vC = c * on * tw * (lamp > .5 ? 1. : .92); vCore = (lamp > .5 ? .085 : .105);
  gl_PointSize = max(6., size); gl_Position = on <= 0. ? vec4(2., 2., 0., 1.) : atScene(at);
}`
export const BULB_FS = HEAD + `
in vec3 vC; in float vCore; out vec4 o;
void main() { float d = length(gl_PointCoord * 2. - 1.), core = smoothstep(vCore + .09, vCore - .02, d); if (d > 1.) discard; float halo = (1. - d) * (1. - d); o = vec4(mix(vC * (halo * halo * .75 + halo * .10), min(vec3(1.), vC * .75 + .45) * min(1., dot(vC, vec3(1.))), core), 1.); }`

// ---------------------------------------------------------------- smoke from the chimneys
export const WISP_VS = HEAD + `
layout(location=0) in vec2 aRib; layout(location=1) in vec4 aWisp;     // chimney x, y, distance, its place in the queue
uniform float uT;
${PLACE}
${CAMERA}
out vec2 vP; out float vA; flat out float vS;
void main() {
  float id = aWisp.w, u = fract(uT / 13. + id), s = 95. / aWisp.z; vP = vec2(aRib.x * 2. - 1., aRib.y);
  vec2 p = fromPicture(aWisp.xy, uCam.x, .5); p += vec2((u * u * .030 + sin(u * 5. + id * 40. + uT * .11) * .0045 * u), -u * .085 * (1.1 - .3 * u)) * s;
  p += vP * vec2(.0070, .0125) * (.55 + 2.4 * u) * s; vA = smoothstep(0., .12, u) * pow(1. - u, 1.4); vS = id * 7.3; gl_Position = atScene(p);
}`
export const WISP_FS = HEAD + `
in vec2 vP; in float vA; flat in float vS; uniform sampler2D uNoise; uniform vec3 uTint; out vec4 o;
void main() { float d = dot(vP, vP), n = texture(uNoise, vP * .16 + vS).r, a = max(0., 1. - d); a = a * a * smoothstep(.22, .75, n) * vA * .34; o = vec4(uTint * a, a); }`

// ---------------------------------------------------------------- snow, from specks far away to soft flakes near the glass
export const SNOW_VS = HEAD + `
layout(location=0) in vec4 aSeed;
uniform float uT, uSwirl, uPx, uAspect; uniform vec4 uText; uniform vec3 uLP[${MAX_LIGHTS}], uLC[${MAX_LIGHTS}]; uniform int uLN; uniform float uBreath;
${PLACE}
out vec4 vC; out float vSoft;
void main() {
  float z = aSeed.z, near = step(.975, z), depth = near > .5 ? 1. : pow(z / .975, 2.6), w = aSeed.w;
  float fall = mix(.030, .098, depth) * (.85 + .3 * w) * (near > .5 ? 1.35 : 1.);
  vec2 p = vec2(aSeed.x + uT * mix(.0035, .0105, depth) + sin(uT * (.22 + .3 * w) + w * 40.) * mix(.002, .009, depth), aSeed.y + uT * fall);
  p = fract(p) * 1.12 - .06;
  // the last minute: the flakes are caught in slow eddies
  vec2 e = vec2(sin(p.y * 7. + uT * .55 + w * 3.) + .6 * sin(p.x * 9. - uT * .4), cos(p.x * 8. + uT * .5 + w * 2.)) * uSwirl * mix(.010, .034, depth); p += e;
  vec2 s = .5 + (p - .5) * uVis;
  vec2 q = vec2(max(abs(s.x - .5) - uText.y, 0.) * uAspect, s.y - uText.x); float warm = exp(-dot(q, q) * 26.) * uText.z + uBreath * .5;
  vec3 c = mix(vec3(.60, .70, .95), vec3(.86, .92, 1.), depth) + vec3(1., .62, .26) * warm * .9;
  for (int i = 0; i < uLN; i++) { vec2 d = (s - uLP[i].xy) * vec2(uAspect, 1.); c += uLC[i] * .35 / (1. + dot(d, d) * 22.); }
  float size = near > .5 ? mix(11., 30., w) : mix(1.5, 5.2, depth) * (.8 + .5 * w);
  float a = near > .5 ? .13 + .10 * (1. - w) : mix(.30, .82, depth); float edge = smoothstep(-.06, .02, p.y);
  vSoft = near; vC = vec4(min(c, vec3(1.35)), a * edge); gl_PointSize = max(1.5, size * uPx * 1.35); gl_Position = atScene(s);
}`
export const SNOW_FS = HEAD + `
in vec4 vC; in float vSoft; out vec4 o;
void main() { float d = length(gl_PointCoord * 2. - 1.); float a = vC.a * (vSoft > .5 ? smoothstep(1., .55, d) * (.75 + .25 * smoothstep(.45, .85, d)) : smoothstep(1., .25, d)); o = vec4(vC.rgb * a, a); }`

// ---------------------------------------------------------------- the sparks that write the year
export const PEN_VS = HEAD + `
layout(location=0) in vec4 aDot;           // where (lines), when, random
uniform float uT, uPx;
${PLACE}
out vec3 vC;
void main() {
  float r = aDot.w, a = uT - aDot.z, life = .55 + 1.5 * r * r; float h = hash(r * 57. + aDot.x);
  vec2 v = vec2((h - .5) * 46., 10. + 34. * hash(r * 13. + aDot.y)); float e = (1. - exp(-1.6 * a)) / 1.6;
  vec2 p = aDot.xy + v * e + vec2(${WIND.toFixed(1)} * a * .5, -30. * a * a);
  float i = a < 0. || a > life ? 0. : pow(1. - a / life, 1.2) * (.4 + .6 * hash(floor(uT * 30.) + r * 91.));
  vC = mix(vec3(1., .42, .10), vec3(1.4, 1.2, .9), pow(max(0., 1. - a / life), 3.)) * i; gl_PointSize = (2.2 + 4.2 * h) * uPx * 1.5; gl_Position = i <= 0. ? vec4(2., 2., 0., 1.) : atLines(p);
}`
export const PEN_FS = HEAD + `in vec3 vC; out vec4 o; void main() { float d = length(gl_PointCoord * 2. - 1.); o = vec4(vC * (smoothstep(.45, .1, d) + .35 * max(0., 1. - d) * max(0., 1. - d)), 1.); }`

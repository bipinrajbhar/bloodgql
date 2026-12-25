// The inside of a vein, drawn with rays. Each frame is the mean of many moments, which gives real motion blur and depth of field.
export const CELLS = 46;
const VERTEX = `#version 300 es
void main() { gl_Position = vec4(vec2((gl_VertexID << 1) & 2, gl_VertexID & 2) * 2. - 1., 0, 1); }`;
const SCENE = `#version 300 es
precision highp float;
uniform vec2 size, jitter, lens; uniform vec3 eye; uniform mat3 view; uniform float focus, zoom, heart, dead, light;
uniform vec4 cells[${CELLS}]; uniform vec4 spins[${CELLS}];
uniform sampler2D word0, word1; uniform vec4 at0, at1; uniform vec2 box0, box1;
out vec4 color;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { return noise(p) * .55 + noise(p * 2.1) * .28 + noise(p * 4.3) * .14; }
vec2 path(float z) { return vec2(sin(z * .13) * 1.7 + sin(z * .051) * 2., cos(z * .105) * 1.2 + sin(z * .07)); }
float wall(vec3 p) { vec2 q = p.xy - path(p.z);
  float ring = sin(p.z * 1.15 + sin(p.z * .4)) * .13, folds = fbm(vec3(q * .75, p.z * .42)) * 1.05;
  return 3.75 + ring - heart * .28 - folds - length(q); }
float smin(float a, float b, float k) { float h = clamp(.5 + .5 * (b - a) / k, 0., 1.); return mix(b, a, h) - k * h * (1. - h); }
float disc(vec3 p) { float r = length(p.xz); vec2 t = vec2(r - .67, p.y); float rim = length(t) - .29;
  vec2 d = abs(vec2(r, p.y)) - vec2(.62, .1); return smin(rim, min(max(d.x, d.y), 0.) + length(max(d, 0.)), .16); }
vec3 turn(vec3 p, vec4 s) { float c = cos(s.w), n = sin(s.w); return p * c + cross(s.xyz, p) * n + s.xyz * dot(s.xyz, p) * (1. - c); }
vec3 inside(vec3 rd) { // What a wet surface mirrors: the light ahead, and red all around.
  float a = pow(max(dot(rd, view[2]), 0.), 6.); return vec3(.5, .02, .05) * (.35 + .65 * rd.y) + vec3(1.5, .5, .4) * a; }
void main() {
  vec2 uv = (gl_FragCoord.xy + jitter - size * .5) / size.y; uv *= 1. + .12 * dot(uv, uv);
  vec3 dir = vec3(uv, zoom), far = dir / dir.z * focus, from = vec3(lens, 0.); dir = normalize(far - from);
  vec3 ro = eye + view * from, rd = view * dir;
  float best = 60., t = .05; vec3 col = vec3(0), n; int hit = -1; vec3 local; vec4 spin;
  for (int i = 0; i < ${CELLS}; i++) {
    vec4 c = cells[i]; if (c.w == 0.) continue;
    vec3 o = ro - c.xyz; float b = dot(o, rd), r = abs(c.w), h = b * b - dot(o, o) + r * r; if (h < 0.) continue;
    float s = max(-b - sqrt(h), .02), end = -b + sqrt(h); if (s > best || end < 0.) continue;
    for (int k = 0; k < 18; k++) { vec3 p = turn((ro + rd * s - c.xyz) / r, spins[i]); float d = disc(p); if (d < .004) { if (s < best) { best = s; hit = i; local = p; spin = spins[i]; } break; } s += d * r * .95; if (s > end) break; }
  }
  float w = .3; bool solid = false;
  for (int k = 0; k < 44; k++) { float d = wall(ro + rd * w); if (d < .012) { solid = true; break; } w += d * .72; if (w > best || w > 34.) break; }
  vec3 key = normalize(view * vec3(-.45, .75, -.55)), glow = mix(vec3(1.25, .13, .09), vec3(.42, .3, .34), dead);
  if (hit >= 0 && (!solid || best < w)) {
    vec2 e = vec2(.01, 0); vec3 q = normalize(vec3(disc(local + e.xyy) - disc(local - e.xyy), disc(local + e.yxy) - disc(local - e.yxy), disc(local + e.yyx) - disc(local - e.yyx)));
    n = turn(q, vec4(spin.xyz, -spin.w)); vec3 half_ = normalize(key - rd); float rim = pow(1. - max(dot(n, -rd), 0.), 3.), lit = max(dot(n, key), 0.), wrap = max((dot(n, key) + .6) / 1.6, 0.);
    vec3 mirror = inside(reflect(rd, n)); float dent = smoothstep(.0, .62, length(local.xz));
    if (cells[hit].w < 0.) col = vec3(1.1, .56, .08) * (.12 + wrap * .8) * mix(.6, 1., dent) + vec3(1.6, .95, .3) * (pow(max(dot(n, half_), 0.), 40.) * 1.6 + rim * 1.3) + mirror * vec3(1., .6, .2) * .5 + vec3(.32, .13, .0);
    else { vec3 skin = mix(vec3(.72, .018, .035), vec3(.2, .15, .17), dead); skin *= .85 + .3 * noise(local * 7.);
      col = skin * (.08 + wrap * 1.05) * mix(.5, 1., dent) + glow * rim * .5 + mirror * (.05 + rim * .3) + vec3(1., .75, .7) * pow(max(dot(n, half_), 0.), 70.) * .9 + skin * pow(max(dot(rd, view[2]), 0.), 3.) * rim * 1.2; }
    t = best;
  } else if (solid) {
    vec3 p = ro + rd * w; vec2 e = vec2(.035, 0); n = normalize(vec3(wall(p + e.xyy) - wall(p - e.xyy), wall(p + e.yxy) - wall(p - e.yxy), wall(p + e.yyx) - wall(p - e.yyx)));
    vec2 around = p.xy - path(p.z); float a = atan(around.y, around.x); vec3 on = vec3(cos(a) * 3., sin(a) * 3., p.z);
    float veins = pow(1. - abs(noise(on * 1.1 + fbm(on * .8) * 1.6) * 2. - 1.), 9.), grain = fbm(on * 3.);
    vec3 skin = mix(vec3(.34, .016, .03), vec3(.7, .06, .07), grain); skin = mix(skin, vec3(.12, .0, .035), veins * .8); skin = mix(skin, vec3(.17, .13, .15) * (.6 + grain), dead);
    vec3 half_ = normalize(-rd + key * .5); float rim = pow(1. - max(dot(n, -rd), 0.), 3.);
    col = skin * (.1 + .75 * max(dot(n, -rd), 0.) + .35 * max(dot(n, key), 0.)) + vec3(1., .55, .5) * pow(max(dot(n, half_), 0.), 44.) * .4 + glow * rim * .16;
    t = w;
  } else t = 34.;
  vec3 mist = mix(vec3(.3, .008, .028), vec3(.05, .04, .05), dead) * (1. + heart * 1.1) + mix(vec3(1.5, .2, .1), vec3(.3, .24, .28), dead) * pow(max(dot(rd, view[2]), 0.), 16.) * (.45 + heart);
  col = mix(mist, col, exp(-t * t * .0075));
  #define WORD(tex, at, box) if (at.w > 0.) { float s = (at.z - ro.z) / rd.z; if (s > .03 && s < t) { vec2 u = (ro + rd * s - at.xyz).xy / box + .5; if (all(greaterThan(u, vec2(0))) && all(lessThan(u, vec2(1)))) { vec4 k = texture(tex, vec2(u.x, 1. - u.y)); col = mix(col, k.rgb * 1.35, k.a * at.w * exp(-s * s * .0035)); } } }
  WORD(word1, at1, box1) WORD(word0, at0, box0)
  color = vec4(max(col, 0.) * light, 1);
}`;
const FINISH = `#version 300 es
precision highp float; uniform sampler2D scene; uniform vec2 size; uniform float samples, frame, split, flash; out vec4 color;
vec3 soft(vec2 u) { vec3 s = vec3(0); for (int l = 3; l < 8; l++) { vec2 e = exp2(float(l)) / size * .5; s += textureLod(scene, u + e, float(l)).rgb + textureLod(scene, u - e, float(l)).rgb + textureLod(scene, u + vec2(e.x, -e.y), float(l)).rgb + textureLod(scene, u - vec2(e.x, -e.y), float(l)).rgb; } return s / 20.; }
void main() { vec2 u = gl_FragCoord.xy / size, c = u - .5; float k = (.0016 + split) * (1. + 4. * dot(c, c));
  vec3 col = vec3(textureLod(scene, u + c * k * 2., 0.).r, textureLod(scene, u, 0.).g, textureLod(scene, u - c * k * 2., 0.).b);
  vec3 b = soft(u); col = (col + max(b - .1 * samples, 0.) * .85) / samples; col += flash * vec3(1., .5, .42);
  col *= 1. - dot(c, c) * 1.15; col = (col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14); col = pow(clamp(col, 0., 1.), vec3(1. / 2.2)); col = mix(col, col * col * (3. - 2. * col), .75);
  col += (fract(sin(dot(gl_FragCoord.xy + frame * 7.13, vec2(12.9898, 78.233))) * 43758.5453) - .5) * .018; color = vec4(col, 1); }`;

export const path = (z) => [Math.sin(z * .13) * 1.7 + Math.sin(z * .051) * 2, Math.cos(z * .105) * 1.2 + Math.sin(z * .07)];
export function vein(canvas) {
  const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl?.getExtension("EXT_color_buffer_float") || !gl.getExtension("OES_texture_float_linear")) throw new Error("the video needs WebGL 2 with float textures");
  gl.getExtension("EXT_float_blend");
  const program = (fragment) => { const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const seen = {}; return { p, u: (n) => (seen[n] ??= gl.getUniformLocation(p, n)) }; };
  const scene = program(SCENE), finish = program(FINISH), buffer = gl.createFramebuffer(); let W, H, target;
  gl.bindVertexArray(gl.createVertexArray());
  /** Call it when the canvas has another size. */
  function resize() {
    W = canvas.width; H = canvas.height; gl.deleteTexture(target ?? null); target = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, target); gl.texStorage2D(gl.TEXTURE_2D, Math.min(8, Math.floor(Math.log2(Math.max(W, H))) + 1), gl.RGBA16F, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, target, 0); gl.viewport(0, 0, W, H);
  }
  resize();
  const texture = (image) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); return t; };
  const none = texture(new OffscreenCanvas(1, 1).getContext("2d").canvas);
  /** Draws the mean of `moments`; each has the camera, the cells and the words. */
  function draw(moments, frame, { split = 0, flash = 0 } = {}) {
    const u = scene.u; gl.bindFramebuffer(gl.FRAMEBUFFER, buffer); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); gl.useProgram(scene.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.uniform2f(u("size"), W, H);
    moments.forEach((m, i) => {
      const a = i * 2.39996, r = Math.sqrt((i + .5) / moments.length);
      gl.uniform2f(u("jitter"), (i * .7549) % 1 - .5, (i * .5698) % 1 - .5); gl.uniform2f(u("lens"), Math.cos(a) * r * m.blur, Math.sin(a) * r * m.blur);
      gl.uniform3fv(u("eye"), m.eye); gl.uniformMatrix3fv(u("view"), false, m.view); for (const k of ["focus", "zoom", "heart", "dead", "light"]) gl.uniform1f(u(k), m[k]);
      gl.uniform4fv(u("cells"), m.cells); gl.uniform4fv(u("spins"), m.spins);
      for (const k of [0, 1]) { const w = m.words[k]; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, w?.texture ?? none); gl.uniform1i(u("word" + k), k); gl.uniform4fv(u("at" + k), w ? [...w.at, w.alpha] : [0, 0, 0, 0]); gl.uniform2fv(u("box" + k), w?.box ?? [1, 1]); }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    });
    gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, target); gl.generateMipmap(gl.TEXTURE_2D);
    gl.useProgram(finish.p); gl.uniform1i(finish.u("scene"), 0); gl.uniform2f(finish.u("size"), W, H); gl.uniform1f(finish.u("samples"), moments.length); gl.uniform1f(finish.u("frame"), frame); gl.uniform1f(finish.u("split"), split); gl.uniform1f(finish.u("flash"), flash);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { draw, resize, texture, renderer: gl.getExtension("WEBGL_debug_renderer_info") ? gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL) : "" };
}

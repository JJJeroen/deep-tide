// ---------- PROTOTYPE: the new look (branch proto/look, not for main) ----------
// Shaders paint the water, the light and the sky into a small WebGL canvas; the 2D canvas keeps drawing everything else.
// So the draw order, photo mode and the timelapse keep working, and the sim is untouched.
// look2-on.js swaps the draw functions in and out, so the old and the new look can be compared live.
const LOOK2 = { on: true, ok: false };

const GLSL = `#version 300 es
precision highp float;
uniform vec3 uView; uniform float uPx, uH, uT, uN, uWarm, uPol, uGreen, uSun, uCam; uniform int uMode;
out vec4 o;
float h1(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h1(i), h1(i+vec2(1,0)), f.x), mix(h1(i+vec2(0,1)), h1(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a*ns(p); p = p*2.03 + 17.1; a *= .5; } return s; }
// light shafts fan out from the sun, at three widths, so they read as light in water and not as a pattern
float rays(vec2 p){
  float a = (p.x - uSun) / (p.y + 620.), r = 0.;
  r += smoothstep(.42, .95, ns(vec2(a*7. + uT*.02, uT*.045)));
  r += .7*smoothstep(.40, .95, ns(vec2(a*19. - uT*.03, uT*.07 + 9.)));
  r += .35*smoothstep(.35, 1., ns(vec2(a*52. + uT*.05, uT*.10 + 31.)));
  return r * exp(-max(p.y, 0.)/330.) * exp(-abs(a)*.9);
}
// the net of light the waves throw
float web(vec2 p){
  p += .55*vec2(ns(p*.8 + uT*.22), ns(p*.8 - uT*.19 + 40.));
  float a = abs(ns(p + uT*.10) - .5)*2., b = abs(ns(p*1.7 - uT*.13 + 11.) - .5)*2.;
  return pow(1. - min(a, b), 9.);
}
vec3 water(float y){
  float d = clamp(y/900., 0., 1.6);
  vec3 c = mix(vec3(.13,.62,.72), vec3(.035,.42,.62), smoothstep(0., .14, d));
  c = mix(c, vec3(.016,.225,.43), smoothstep(.10, .45, d));
  c = mix(c, vec3(.010,.085,.205), smoothstep(.38, .95, d));
  c = mix(c, vec3(.004,.022,.055), smoothstep(.9, 1.5, d));
  vec3 night = mix(vec3(.030,.135,.245), vec3(.008,.034,.080), smoothstep(0., .75, d));
  c = mix(c, night, uN*.94);
  c = mix(c, vec3(.13,.46,.40)*(1.-.75*d), uWarm*.45*(1.-uN*.7));
  c = mix(c, vec3(.20,.36,.13)*(1.-.7*d)*(1.-.7*uN), uGreen*.62);
  c = mix(c, vec3(.24,.21,.11)*(1.-.6*d)*(1.-.7*uN), uPol*.6);
  return c;
}
float ridge(float x, float s, float seed){ // sea mounts: broad shoulders with a few steep pinnacles
  float b = fbm(vec2(x*.0016*s + seed, seed)), p = ns(vec2(x*.0052*s + seed*3., 2.));
  return b*230. + pow(p, 3.)*210. + ns(vec2(x*.03*s, seed))*16. + ns(vec2(x*.09*s, seed))*7.;
}
void main(){
  vec2 px = vec2(gl_FragCoord.x, uH - gl_FragCoord.y) * uPx;
  vec2 p = (px - uView.xy) / uView.z;
  float clear = (1.-uN)*(1.-.85*uPol)*(1.-.6*uGreen);
  if (uMode == 0) {
    vec3 c;
    if (p.y < 4.) { // sky
      float v = clamp(-p.y/64., 0., 1.), dusk = min(uN, 1.-uN)*2.;
      vec3 lo = mix(vec3(.86,.93,.93), vec3(.95,.62,.42), dusk*.75), hi = mix(vec3(.30,.58,.76), vec3(.33,.27,.48), dusk*.6);
      lo = mix(lo, vec3(.92,.82,.62), uWarm*.4 + uPol*.3); hi = mix(hi, vec3(.62,.58,.50), uWarm*.3 + uPol*.35);
      lo = mix(lo, vec3(.055,.115,.19), uN*.93); hi = mix(hi, vec3(.010,.030,.065), uN*.96);
      c = mix(lo, hi, pow(v, .8));
      float cl = smoothstep(.48, .80, fbm(vec2(p.x*.0065 + uT*.012, p.y*.035 + 3.)));
      c = mix(c, mix(vec3(1.,.99,.96), vec3(.07,.10,.16), uN), cl*(.75 - .35*uN)*smoothstep(0., .25, v));
      float ds = length(vec2(p.x - uSun, (p.y + 40.)*1.2));
      c += (1.-uN)*vec3(1.,.86,.62)*(exp(-ds/16.)*.9 + exp(-ds/110.)*.30);
    } else {
      float y = p.y;
      y += (fbm(vec2(p.x*.0035 + uT*.01, p.y*.005)) - .5)*110.*smoothstep(0., 200., p.y); // no flat gradient
      c = water(max(y, 0.));
      float sx = (p.x - uSun)/560.;
      c *= 1. + (.55*exp(-sx*sx)*exp(-p.y/420.) - .10)*clear; // brightest under the sun
      // the underside of the surface, seen from below
      float un = exp(-p.y/26.), st = fbm(vec2(p.x*.018 + uT*.12, p.y*.16 - uT*.35));
      c += vec3(.55,.80,.78)*un*smoothstep(.35, .75, st)*(.65*clear + .05);
      c += vec3(.55,.85,.95)*rays(p)*(.30*clear + .075*uN*(1.-uPol));
      // far sea mounts, each layer closer, darker and slower to fade
      for (int i = 0; i < 3; i++) {
        float f = float(i), x = p.x + uCam*(.45 - .15*f), top = 885. - 5.*f*f + f*34. - ridge(x, 1. - .16*f, 4.7 + f*7.3)*(1.05 - .22*f);
        top -= 60.*smoothstep(1250., 1650., p.x)*(1.-f*.4);
        float in_ = smoothstep(-1.6 + .5*f, 1.6 - .5*f, p.y - top);
        vec3 rock = water(p.y + 60. + 70.*f) * (.74 - .13*f);
        rock += vec3(.10,.24,.28)*exp(-(p.y - top)/(16. + 8.*f))*(.55 + .5*rays(vec2(p.x, 60.)))*clear*(.55 - .08*f);
        rock *= .90 + .20*fbm(vec2(p.x*.03, p.y*.05) + f*9.);
        c = mix(c, mix(rock, c, .38 - .13*f), in_);
      }
    }
    vec2 q = px/vec2(uPx*uH*16./9., uPx*uH) - vec2(.5); c *= 1. - .28*dot(q, q);
    c += (h1(gl_FragCoord.xy + fract(uT)*61.) - .5)/160.; // dither: no banding in the dark blues
    o = vec4(c, 1.);
  } else if (uMode == 1) { // light laid over things: used with source-atop, so it only touches the animals or the reef
    float w = web(vec2(p.x*.020, p.y*.026));
    float fall = exp(-max(p.y, 0.)/520.);
    float k = (w*.85*fall + rays(p)*.34)*clear;
    k = clamp(k, 0., .8);
    o = vec4(vec3(.86,1.,.96)*k, k);
  } else { // the veil of lit water in front of the animals
    float k = rays(p*vec2(1., 1.) + vec2(90., 0.))*(.115*clear + .008*uN);
    o = vec4(vec3(.50,.85,.95)*k, 1.);
  }
}`;

const glc = document.createElement('canvas'), gl = glc.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
const GLU = {};
(() => {
  if (!gl) return;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, `#version 300 es
void main(){ vec2 v = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(v, 0., 1.); }`));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, GLSL)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  for (const u of ['uView', 'uPx', 'uH', 'uT', 'uN', 'uWarm', 'uPol', 'uGreen', 'uSun', 'uCam', 'uMode']) GLU[u] = gl.getUniformLocation(pr, u);
  LOOK2.ok = true;
})();
const PLATE = 0.6; // shader pixels per css pixel: water is soft, so it does not need the full resolution
function sunX(t) { const p = dayPhase(t); return p < 0.68 ? 80 + p / 0.68 * (WW - 160) : 80 + (p - 0.62) / 0.38 * (WW - 160); }
function plate(mode) { // paints one plate over the whole window, in screen space
  const w = Math.ceil(innerWidth * PLATE), h = Math.ceil(innerHeight * PLATE);
  if (glc.width !== w || glc.height !== h) { glc.width = w; glc.height = h; }
  gl.viewport(0, 0, w, h);
  gl.uniform3f(GLU.uView, ox, oy, scale); gl.uniform1f(GLU.uPx, 1 / PLATE); gl.uniform1f(GLU.uH, h);
  gl.uniform1f(GLU.uT, S.t % 4000); gl.uniform1f(GLU.uN, MOOD.n); gl.uniform1f(GLU.uWarm, MOOD.warm); gl.uniform1f(GLU.uPol, MOOD.pol); gl.uniform1f(GLU.uGreen, MOOD.green);
  gl.uniform1f(GLU.uSun, sunX(S.t)); gl.uniform1f(GLU.uCam, cam.x); gl.uniform1i(GLU.uMode, mode);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return glc;
}
function putPlate(g, mode, op, alpha = 1) { // ctx is in world space: map the window back onto it
  g.save(); g.globalCompositeOperation = op; g.globalAlpha = alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(plate(mode), -ox / scale, -oy / scale, innerWidth / scale, innerHeight / scale); g.restore();
}

// a layer of its own, so light can be laid on the things in it and not on the water around them
const layer = document.createElement('canvas'), lg2 = layer.getContext('2d');
function layerBegin() {
  if (layer.width !== view.width || layer.height !== view.height) { layer.width = view.width; layer.height = view.height; }
  const d = view.width / innerWidth;
  lg2.setTransform(1, 0, 0, 1, 0, 0); lg2.globalCompositeOperation = 'source-over'; lg2.globalAlpha = 1; lg2.clearRect(0, 0, layer.width, layer.height);
  lg2.setTransform(d * scale, 0, 0, d * scale, d * ox, d * oy);
  return lg2;
}
function layerEnd(into, light) {
  if (light > 0.01) putPlate(lg2, 1, 'source-atop', light);
  into.drawImage(layer, -ox / scale, -oy / scale, innerWidth / scale, innerHeight / scale);
}

// ---- soft dots for plankton and snow, instead of squares
const DOT = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  return col => { const k = document.createElement('canvas'); k.width = k.height = 32; const q = k.getContext('2d'), gr = q.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, rgbaH(col, 1)); gr.addColorStop(0.28, rgbaH(col, 0.75)); gr.addColorStop(0.55, rgbaH(col, 0.18)); gr.addColorStop(1, rgbaH(col, 0)); q.fillStyle = gr; q.fillRect(0, 0, 32, 32); return k; }; })();
const DOTS = { plank: DOT('#b8f2b0'), bloom: DOT('#d2e66a'), snow: DOT('#dcecf0') };
const hash = v => { const s = Math.sin(v * 127.1) * 43758.5453; return s - Math.floor(s); };

// ---- animals: bigger on screen, each with its own distance from the glass, light playing over them
const DRAW_K = { grazer: 1.75, hunter: 1.95, jelly: 1.5, invader: 2.0, turtle: 2.0, shark: 2.9, manta: 2.35 };
function drawAgents2(t) {
  // plankton: a haze of soft specks at different distances
  for (const a of S.agents) {
    if (!SPECIES[a.t].plant) continue;
    const z = hash(a.phase + 1), r = 1.7 + z * z * 5.2;
    ctx.globalAlpha = (0.85 - 0.62 * z) * (1 - 0.35 * MOOD.n);
    ctx.drawImage(a.bloom ? DOTS.bloom : DOTS.plank, a.x - r, a.y - r, 2 * r, 2 * r);
  }
  ctx.globalAlpha = 1;
  const g = layerBegin(), list = S.agents.filter(a => !SPECIES[a.t].plant).sort((a, b) => hash(b.phase) - hash(a.phase)); // far first
  for (const a of list) drawAnimal2(g, a, t);
  layerEnd(ctx, 0.75);
}
function drawAnimal2(g, a, t) {
  const sp = SPECIES[a.t], spr = SPRITES2[a.t]; if (!spr) return;
  const z = hash(a.phase), dep = Math.min(1, Math.max(0, (a.y - 70) / (WH - 140))), K = (DRAW_K[sp.id] || 1.6) * (1.14 - 0.34 * z);
  if (sp.shape === 'jelly') {
    const cyc = t * spr.beat + a.phase / TAU, frame = spr.frames[Math.floor((((cyc % 1) + 1) % 1) * spr.frames.length)], k = K * (0.62 + 0.85 * hash(a.phase + 5));
    g.save(); g.translate(a.x, a.y); g.rotate(Math.sin(t * 0.35 + a.phase) * 0.16 + (a.vx || 0) * 0.008);
    g.globalAlpha = (0.92 - 0.30 * z) * (1 - 0.12 * dep);
    g.drawImage(frame, spr.x0 * k, spr.y0 * k, spr.w * k, spr.h * k); g.restore();
    return;
  }
  if (a.face === undefined || t < a.ft) { a.face = a.vx < 0 ? -1 : 1; a.fx = a.face; a.ft = t; }
  if (a.vx * a.face < -0.12 * sp.speed) a.face = -a.face;
  a.fx += (a.face - a.fx) * Math.min(1, (t - a.ft) * 7); a.ft = t;
  const sx = a.fx < 0 ? Math.min(-0.12, a.fx) : Math.max(0.12, a.fx);
  const pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, Math.atan2(a.vy, Math.abs(a.vx) || 1e-6)));
  const cyc = t * spr.beat * (0.7 + 0.55 * Math.min(1.6, Math.hypot(a.vx, a.vy) / sp.speed)) + a.phase / TAU;
  const far = Math.min(0.999, dep * 0.55 + z * 0.55), set = spr.tints[Math.floor(far * spr.tints.length)];
  const frame = set[Math.floor((((cyc % 1) + 1) % 1) * set.length)];
  g.save(); g.translate(a.x, a.y); g.scale(sx, 1); g.rotate(pitch);
  g.drawImage(frame, spr.x0 * K, spr.y0 * K, spr.w * K, spr.h * K); g.restore();
}

// ---- the reef, drawn with volume: three planes, light from above, shade at the foot
const R2 = { x0: -140, x1: 960, y0: 470, s: 2, key: '', cv: document.createElement('canvas') };
R2.g = R2.cv.getContext('2d'); R2.cv.width = (R2.x1 - R2.x0) * R2.s; R2.cv.height = (WH - R2.y0) * R2.s;
const bed2 = x => bedY(Math.max(0, x)) + (x < 0 ? x * 0.05 : 0);
const CORAL2 = ['#f0705e', '#f2a340', '#a566d6', '#38b8a4', '#f4c84e', '#e0527e', '#ff8a5c', '#7a7df0', '#d9d2b0'];
const REEF2 = (() => {
  const r = seeded(77), out = [];
  for (let pl = 0; pl < 3; pl++) for (let i = 0, n = [46, 58, 40][pl]; i < n; i++) {
    const x = -120 + (i + r()) / n * [860, 800, 740][pl], edge = 1 - smooth(520, 760, x) * 0.5;
    const mound = 0.75 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.013 + pl * 2.1 + 0.6), 2); // the reef rises in heads, not in a hedge
    out.push({ x, pl, kind: r(), col: CORAL2[(r() * CORAL2.length) | 0], s: r(), size: (0.85 + r() * 0.75) * edge * mound * [1.35, 1.15, 0.9][pl], seed: (r() * 1e9) | 0 });
  }
  return out;
})();
function col2(it) { // same health rules as the old reef (scene.js coralCol), less blue laid over it
  const b = smooth(it.s * 0.6, it.s * 0.6 + 0.4, S.reef.bleach), d = smooth(it.s * 0.5, it.s * 0.5 + 0.5, S.reef.dead);
  let c = mixHex(it.col, '#f6f2ea', b * 0.92); c = mixHex(c, '#6d6a4c', d * 0.85); c = mixHex(c, '#4c4532', REEF.dull * 0.5);
  c = mixHex(c, '#77736a', Math.min(1, scarAt(it.x) * 1.3) * 0.85); c = mixHex(c, '#45433a', hypoAt(it.x) * 0.85);
  c = mixHex(c, '#0f5f86', [0.62, 0.30, 0.10][it.pl]);
  c = mixHex(c, '#16301f', MOOD.green * 0.5); c = mixHex(c, '#2a2a22', MOOD.pol * 0.35);
  return mixHex(c, '#03101c', MOOD.n * 0.68);
}
const lit = (c, k) => mixHex(c, '#fff4dc', k), dim = (c, k) => mixHex(c, '#04182a', k);
function stag(g, x, y, a, len, w, d, r, c) {
  const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  g.strokeStyle = dim(c, 0.42); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
  g.strokeStyle = d < 2 ? lit(c, 0.22) : c; g.lineWidth = w * 0.62; g.beginPath(); g.moveTo(x - w * 0.12, y - w * 0.1); g.lineTo(x2 - w * 0.12, y2 - w * 0.1); g.stroke();
  if (!d) { g.fillStyle = lit(c, 0.6); g.beginPath(); g.arc(x2, y2, w * 0.42, 0, TAU); g.fill(); return; }
  const n = r() < 0.35 ? 3 : 2;
  for (let i = 0; i < n; i++) stag(g, x2, y2, a + (i - (n - 1) / 2) * (0.55 + r() * 0.35) + (r() - 0.5) * 0.2, len * (0.68 + r() * 0.2), w * 0.72, d - 1, r, c);
}
function fanBranch(g, x, y, a, len, w, d, r) {
  const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
  g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + (r() - 0.5) * 3, (y + y2) / 2, x2, y2); g.stroke();
  if (d) for (const k of [-1, 1]) fanBranch(g, x2, y2, a + k * (0.24 + r() * 0.26), len * (0.76 + r() * 0.12), Math.max(0.5, w * 0.68), d - 1, r);
}
function drawCoral2(g, it) {
  const r = seeded(it.seed), x = it.x, c = col2(it), k = it.kind, z = it.size * (1 - 0.55 * Math.min(1, scarAt(x) * 1.3)), y = bed2(x) + [-6, 4, 13][it.pl] + 3;
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (k < 0.15) { const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) stag(g, x + (i - n / 2) * 7 * z, y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.4 + (r() - 0.5) * 0.3, (12 + r() * 6) * z, 5.2 * z, 3, r, c); }
  else if (k < 0.30) { // table coral: tiers, each shading the one below
    const n = 1 + (r() * 3 | 0);
    for (let i = 0; i < n; i++) {
      const w = (34 + r() * 22) * z * (1 - i * 0.16), ty = y - (13 + i * 15) * z, tx = x + (r() - 0.5) * 12 * z;
      g.fillStyle = dim(c, 0.6); g.beginPath(); g.moveTo(x - 4 * z, y); g.quadraticCurveTo(x - 3 * z, ty + 8 * z, tx - w * 0.5, ty + 2 * z); g.lineTo(tx + w * 0.5, ty + 2 * z); g.quadraticCurveTo(x + 3 * z, ty + 8 * z, x + 4 * z, y); g.fill();
      const tg = g.createLinearGradient(0, ty - 5 * z, 0, ty + 6 * z); tg.addColorStop(0, lit(c, 0.42)); tg.addColorStop(0.45, c); tg.addColorStop(1, dim(c, 0.55));
      g.fillStyle = tg; g.beginPath();
      for (let j = 0; j <= 28; j++) { const a = j / 28 * TAU, e = 1 + (r() - 0.5) * 0.09; g.lineTo(tx + Math.cos(a) * w * e, ty + Math.sin(a) * 5.4 * z * e); } g.closePath(); g.fill();
      g.fillStyle = lit(c, 0.6); for (let j = 0; j < 26; j++) { const a = r() * TAU, q = Math.sqrt(r()) * 0.9; g.globalAlpha = 0.5; g.fillRect(tx + Math.cos(a) * w * q, ty - 1.4 * z + Math.sin(a) * 3.4 * z * q, 1.3, 1); } g.globalAlpha = 1;
    }
  } else if (k < 0.46) { // sea fan
    g.strokeStyle = dim(c, 0.25); g.globalAlpha = 0.92; for (let i = 0; i < 3; i++) fanBranch(g, x, y, -Math.PI / 2 + (i - 1) * 0.42, 15 * z, 2.6 * z, 5, r);
    g.strokeStyle = lit(c, 0.35); g.globalAlpha = 0.5; const r3 = seeded(it.seed); for (let i = 0; i < 3; i++) fanBranch(g, x - 0.6, y - 0.6, -Math.PI / 2 + (i - 1) * 0.42, 15 * z, 1 * z, 5, r3); g.globalAlpha = 1;
  } else if (k < 0.68) { // brain and boulder coral
    const w = (17 + r() * 18) * z, hh = w * (0.72 + r() * 0.2), bg = g.createRadialGradient(x - w * 0.3, y - hh * 0.85, w * 0.05, x, y - hh * 0.2, w * 1.15);
    bg.addColorStop(0, lit(c, 0.5)); bg.addColorStop(0.35, c); bg.addColorStop(1, dim(c, 0.72));
    const dome = () => { g.beginPath(); g.ellipse(x, y, w, hh, 0, Math.PI, TAU); g.closePath(); };
    g.fillStyle = bg; dome(); g.fill(); g.save(); dome(); g.clip(); g.strokeStyle = dim(c, 0.6); g.globalAlpha = 0.5; g.lineWidth = 1;
    for (let j = 0; j < 9 * z + 6; j++) { let a = x + (r() * 2 - 1) * w, b = y - r() * hh, an = r() * TAU; g.beginPath(); g.moveTo(a, b); for (let q = 0; q < 9; q++) { an += (r() - 0.5) * 2; a += Math.cos(an) * 3.2; b += Math.sin(an) * 2.4; g.lineTo(a, b); } g.stroke(); }
    g.restore();
  } else if (k < 0.82) { // tube sponges
    const n = 3 + (r() * 3 | 0);
    for (let j = 0; j < n; j++) {
      const tx = x + (j - (n - 1) / 2) * 9 * z, th = (26 + r() * 34) * z, tw = (4 + r() * 1.8) * z, le = (j - (n - 1) / 2) * 3 * z, tg = g.createLinearGradient(tx - tw + le, 0, tx + tw + le, 0);
      tg.addColorStop(0, dim(c, 0.2)); tg.addColorStop(0.3, lit(c, 0.3)); tg.addColorStop(0.6, c); tg.addColorStop(1, dim(c, 0.65));
      g.fillStyle = tg; g.beginPath(); g.moveTo(tx - tw * 0.8, y); g.quadraticCurveTo(tx - tw * 0.9, y - th * 0.5, tx + le - tw * 1.15, y - th); g.lineTo(tx + le + tw * 1.15, y - th); g.quadraticCurveTo(tx + tw * 0.9, y - th * 0.5, tx + tw * 0.8, y); g.fill();
      g.fillStyle = lit(c, 0.45); g.beginPath(); g.ellipse(tx + le, y - th, tw * 1.2, 2.3 * z, 0, 0, TAU); g.fill();
      g.fillStyle = dim(c, 0.85); g.beginPath(); g.ellipse(tx + le, y - th + 0.3, tw * 0.82, 1.4 * z, 0, 0, TAU); g.fill();
    }
  } else { // soft coral: a tree of small puffs
    const n = 34, w = 17 * z, hh = 34 * z; g.strokeStyle = dim(c, 0.35); g.lineWidth = 5 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh * 0.5); g.stroke();
    for (let j = 0; j < n; j++) { const a = r() * TAU, q = Math.sqrt(r()), px = x + Math.cos(a) * w * q, py = y - hh * 0.72 + Math.sin(a) * hh * 0.42 * q, up = clamp01((y - hh * 0.3 - py) / (hh * 0.8)); g.fillStyle = mixHex(dim(c, 0.4), lit(c, 0.4), up); g.beginPath(); g.arc(px, py, (2 + r() * 2.2) * z, 0, TAU); g.fill(); }
  }
}
function buildReef2() {
  const g = R2.g, s = R2.s, n = MOOD.n; g.setTransform(s, 0, 0, s, -R2.x0 * s, -R2.y0 * s); g.clearRect(R2.x0, R2.y0, R2.x1 - R2.x0, WH - R2.y0);
  const ground = (dy, top, bot, seed) => { // a bed of rock and rubble, uneven, lit along its top
    const r = seeded(seed), gr = g.createLinearGradient(0, 740 + dy, 0, 880 + dy); gr.addColorStop(0, mixHex(top, '#04101c', n * 0.72)); gr.addColorStop(1, mixHex(bot, '#010509', n * 0.6));
    g.fillStyle = gr; g.beginPath(); g.moveTo(R2.x0, WH); for (let x = R2.x0; x <= R2.x1; x += 7) g.lineTo(x, bed2(x) + dy + (r() - 0.5) * 5); g.lineTo(R2.x1, WH); g.fill();
    for (let i = 0; i < 420; i++) { const x = R2.x0 + r() * (R2.x1 - R2.x0), y = bed2(x) + dy + 2 + r() * r() * 90; g.fillStyle = r() < 0.5 ? 'rgba(190,225,220,.13)' : 'rgba(0,8,16,.22)'; g.beginPath(); g.ellipse(x, y, 1 + r() * 5, 0.8 + r() * 2.2, 0, 0, TAU); g.fill(); }
  };
  ground(-8, '#1d6078', '#07283c', 5); for (const it of REEF2) if (it.pl === 0) drawCoral2(g, it);
  ground(3, '#2a6f7c', '#062234', 6); for (const it of REEF2) if (it.pl === 1) drawCoral2(g, it);
  ground(14, '#2f6d72', '#041823', 8); for (const it of REEF2) if (it.pl === 2) drawCoral2(g, it);
  // shade gathering at the foot of the reef
  g.globalCompositeOperation = 'source-atop'; const sg = g.createLinearGradient(0, 690, 0, 860); sg.addColorStop(0, 'rgba(2,16,30,0)'); sg.addColorStop(1, 'rgba(2,12,22,.62)'); g.fillStyle = sg; g.fillRect(R2.x0, R2.y0, R2.x1 - R2.x0, WH - R2.y0); g.globalCompositeOperation = 'source-over';
}
function drawSeabed2(t) {
  let sk = ''; for (let c = 0; c < 900 / GC; c++) sk += Math.round(S.scar[c] * 8) + ',' + Math.round(hypoAt((c + 0.5) * GC) * 6) + ';';
  const key = [S.reef.bleach * 24, S.reef.dead * 16, REEF.dull * 10, MOOD.n * 10, MOOD.green * 10, MOOD.pol * 10].map(Math.round).join('|') + sk;
  if (key !== R2.key) { R2.key = key; buildReef2(); }
  const g = layerBegin(); g.drawImage(R2.cv, R2.x0, R2.y0, R2.x1 - R2.x0, WH - R2.y0);
  g.lineCap = 'round';
  for (const w of WHIPS) { // swaying whips, in front
    if (scarAt(w.x) > 0.3) continue;
    const by = bed2(w.x) + 14, h = w.h * 1.7, sw = Math.sin(t * 0.8 + w.ph) * 14, c = col2({ ...w, pl: 1 });
    g.lineWidth = 2.6; g.strokeStyle = dim(c, 0.4); g.beginPath(); g.moveTo(w.x, by); g.quadraticCurveTo(w.x + sw * 0.2, by - h * 0.55, w.x + sw, by - h); g.stroke();
    g.lineWidth = 1.2; g.strokeStyle = lit(c, 0.25); g.stroke();
  }
  g.lineCap = 'butt';
  layerEnd(ctx, 1);
  drawScars();
}

function drawSnow2(t) {
  const n = Math.round(SNOW.length * Math.max(0.35, Math.min(1, S.detritus / (NUT_U0 * NUT_SINK) * 0.8)));
  for (let i = 0; i < n; i++) { const s = SNOW[i], y = (s.y + t * s.v) % WH, x = s.x + Math.sin(t * 0.3 + s.ph) * 6; if (y > bedY(x)) continue; const z = hash(i), r = 1.2 + z * z * 6; ctx.globalAlpha = 0.42 - 0.33 * z; ctx.drawImage(DOTS.snow, x - r, y - r, 2 * r, 2 * r); }
  ctx.globalAlpha = 1;
}
function drawGlows2(t) { // jellyfish light: softer by day, wide at night; then the trawler lights and plankton as before
  const n = MOOD.n; ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const a of S.agents) if (!a.dead && a.t === IDX.jelly) {
    const dep = clamp01((a.y - 200) / 600), R = (26 + 34 * hash(a.phase + 5)) * (1.1 + 0.9 * n), pulse = 0.85 + 0.15 * Math.sin(t * 1.3 + a.phase);
    ctx.globalAlpha = (0.13 + 0.13 * Math.max(dep * 0.7, n)) * pulse; ctx.drawImage(glow(SPECIES[a.t].color), a.x - R * 1.7, a.y - R * 1.7, R * 3.4, R * 3.4);
  }
  if (n > 0.15) { for (const a of S.agents) if (!a.dead && a.t === PLANKTON && a.phase < 2.6) { const r = 4.5, tw = 0.5 + 0.5 * Math.sin(t * 2.3 + a.phase * 9); ctx.globalAlpha = n * 0.7 * tw; ctx.drawImage(GLOWDOT, a.x - r, a.y - r, 2 * r, 2 * r); }
    for (const tr of S.trawlers.concat(SAILING)) { const x = tr.x + 195, sway = Math.sin(t * 0.9 + tr.y) * 14; ctx.globalAlpha = 0.5 * n; ctx.drawImage(glow('#ffd896'), x - 190 + sway * 0.3, -260, 380, 680); ctx.globalAlpha = 0.24 * n; ctx.drawImage(glow('#fff0d0'), x - 70 + sway, -60, 140, 200); } }
  ctx.restore();
}
const GLOWDOT = DOT('#6ff0dc');

// ---------- the water, the light in it and the sky (the new look, 2026-12-29) ----------
// One small shader paints them into a WebGL canvas of its own; every frame that canvas is drawn into the 2D canvas like any other
// picture. So the draw order, photo mode and the timelapse work as they did, and nothing here touches the sim.
// Three plates: 0 = sky and water, 1 = the net of light the waves throw (laid over the animals and the reef only), 2 = the lit haze in
// front of them. Without WebGL 2, or on a device that cannot keep up (keepPace), WATER.on is false and scene.js paints the plain
// sea: a gradient with soft shafts. The reef and the animals are the same in both.
const GLSL = `#version 300 es
precision highp float;
uniform vec3 uView; uniform float uPx, uH, uAsp, uT, uN, uSunK, uMoonK, uWarm, uPol, uGreen, uSun, uCam; uniform int uMode;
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
  float d = clamp(y/900., 0., 2.8);
  vec3 c = mix(vec3(.13,.62,.72), vec3(.035,.42,.62), smoothstep(0., .14, d));
  c = mix(c, vec3(.016,.225,.43), smoothstep(.10, .45, d));
  c = mix(c, vec3(.010,.085,.205), smoothstep(.38, .95, d));
  c = mix(c, vec3(.006,.045,.090), smoothstep(.9, 1.25, d));   // the drop-off: the last blue goes, into the deep (deepview.js)
  c = mix(c, vec3(.004,.012,.024), smoothstep(1.15, 2.4, d));
  vec3 night = mix(mix(vec3(.030,.135,.245), vec3(.008,.034,.080), smoothstep(0., .75, d)), vec3(.004,.012,.024), smoothstep(.9, 2.2, d));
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
  float clear = uSunK*(1.-.85*uPol)*(1.-.6*uGreen);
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
      c += vec3(.55,.85,.95)*rays(p)*(.30*clear + .075*uMoonK*(1.-uPol));
      // far sea mounts, each layer closer, darker and slower to fade
      for (int i = 0; i < 3; i++) {
        float f = float(i), x = p.x + uCam*(.45 - .15*f), top = 885. - 5.*f*f + f*34. - ridge(x, 1. - .16*f, 4.7 + f*7.3)*(1.05 - .22*f);
        top -= 60.*smoothstep(1250., 1650., p.x)*(1.-f*.4);
        float in_ = smoothstep(-1.6 + .5*f, 1.6 - .5*f, p.y - top)*(1. - smoothstep(940., 1180., p.y));
        vec3 rock = water(p.y + 60. + 70.*f) * (.74 - .13*f);
        rock += vec3(.10,.24,.28)*exp(-(p.y - top)/(16. + 8.*f))*(.55 + .5*rays(vec2(p.x, 60.)))*clear*(.55 - .08*f);
        rock *= .90 + .20*fbm(vec2(p.x*.03, p.y*.05) + f*9.);
        c = mix(c, mix(rock, c, .38 - .13*f), in_);
      }
    }
    vec2 q = px/(uPx*uH*vec2(uAsp, 1.)) - vec2(.5); c *= 1. - .28*dot(q, q);
    c += (h1(gl_FragCoord.xy + fract(uT)*61.) - .5)/160.; // dither: no banding in the dark blues
    o = vec4(c, 1.);
  } else if (uMode == 1) { // light laid over things: used with source-atop, so it only touches the animals or the reef
    float w = web(vec2(p.x*.020, p.y*.026));
    float fall = exp(-max(p.y, 0.)/520.)*(1. - smoothstep(740., 850., p.y)); // none on the rock below the reef
    float k = (w*.85*fall + rays(p)*.34)*clear;
    k = clamp(k, 0., .8);
    o = vec4(vec3(.86,1.,.96)*k, k);
  } else { // the veil of lit water in front of the animals
    float k = rays(p + vec2(90., 0.))*(.115*clear + .008*uMoonK);
    o = vec4(vec3(.50,.85,.95)*k, 1.);
  }
}`;

const WATER = { on: false, ok: false, q: 0 }; // ok: the shader is ready; q: the step of PLATES in use; on: this frame has it
const PLATES = [0.6, 0.35, 0]; // shader pixels per screen pixel: water is soft, so it does not need them all; 0 = the plain sea
const waterCanvas = document.createElement('canvas'), GL = { ctx: null, u: {}, mode: -1, w: 0, h: 0 };
function buildWater() {
  // a browser without a graphics card would draw this on the processor, a few frames a second: it gets the plain sea at once (the tools have
  // no card either, and ask for the shader with softWater)
  const gl = GL.ctx = GL.ctx || waterCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, powerPreference: 'low-power', failIfMajorPerformanceCaveat: !window.softWater });
  if (!gl) return false;
  const inf = gl.getExtension('WEBGL_debug_renderer_info'), card = String(gl.getParameter(inf ? inf.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card) && !window.softWater) return false; // not every browser says so itself
  const shader = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, shader(gl.VERTEX_SHADER, `#version 300 es
void main(){ vec2 v = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(v, 0., 1.); }`));
  gl.attachShader(pr, shader(gl.FRAGMENT_SHADER, GLSL)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { if (!gl.isContextLost()) console.warn('water shader:', gl.getProgramInfoLog(pr), gl.getAttachedShaders(pr).map(s => gl.getShaderInfoLog(s)).join(' ')); return false; }
  gl.useProgram(pr);
  for (const u of ['uView', 'uPx', 'uH', 'uAsp', 'uT', 'uN', 'uSunK', 'uMoonK', 'uWarm', 'uPol', 'uGreen', 'uSun', 'uCam', 'uMode']) GL.u[u] = gl.getUniformLocation(pr, u);
  GL.mode = -1; return true;
}
try { WATER.ok = buildWater(); } catch (e) { console.warn('water shader:', e); }
// a phone may take the graphics memory back while the game is in the background
waterCanvas.addEventListener('webglcontextlost', e => { e.preventDefault(); WATER.ok = false; });
waterCanvas.addEventListener('webglcontextrestored', () => { WATER.ok = buildWater(); });

// Where the frame being drawn goes: its size in screen px (the units of ox, oy and scale) and picture px per screen px. The window, or
// for one frame the timelapse's small picture (rec) or a photo (shooting).
let shotScale = 1; // render.js renderPhoto
const target = () => rec ? { w: TL.W, h: TL.H, d: 1 } : { w: innerWidth, h: innerHeight, d: shooting ? shotScale : view.width / innerWidth };
// drawFrame calls this first
function beginWater() { WATER.on = WATER.ok && PLATES[WATER.q] > 0; GL.mode = -1; }

// Where the light comes from: the sun crosses the sky by day and the moon by night. Their shafts fade out before the light changes
// sides, so it never jumps: at dawn the sun is already low on the left.
function lightSource(t) {
  const p = dayPhase(t), n = MOOD.n;
  if (p < 0.68) return { x: 80 + p / 0.68 * (WW - 160), sun: (1 - n) * (1 - smooth(0.6, 0.675, p)), moon: 0 };
  if (p < 0.9) return { x: 80 + (p - 0.62) / 0.38 * (WW - 160), sun: 0, moon: n * smooth(0.69, 0.74, p) * (1 - smooth(0.84, 0.9, p)) };
  return { x: 80, sun: 1 - n, moon: 0 };
}
// paints one plate over the whole target; the same plate twice in one frame is painted once. sky: only the rows down to the surface.
function plate(mode, sky) {
  const gl = GL.ctx, T = target(), q = rec ? 1 : shooting ? Math.min(2, PLATES[0] * shotScale) : PLATES[WATER.q], w = Math.ceil(T.w * q), h = Math.ceil(T.h * q);
  if (GL.mode === mode && !sky) return;
  // never smaller than the timelapse's little frames, which use a corner of it: resizing it every two seconds would throw its memory away
  const cw = Math.max(rec ? waterCanvas.width : 0, w, TL.W), ch = Math.max(rec ? waterCanvas.height : 0, h, TL.H);
  if (waterCanvas.width !== cw || waterCanvas.height !== ch) { waterCanvas.width = cw; waterCanvas.height = ch; }
  const H = waterCanvas.height, u = GL.u, L = lightSource(S.t);
  gl.viewport(0, H - h, w, h);
  if (sky) { gl.enable(gl.SCISSOR_TEST); const rows = Math.max(0, Math.min(h, Math.ceil((oy + 6 * scale) * q))); gl.scissor(0, H - rows, w, rows); }
  gl.uniform3f(u.uView, ox, oy, scale); gl.uniform1f(u.uPx, 1 / q); gl.uniform1f(u.uH, H); gl.uniform1f(u.uAsp, T.w / T.h);
  gl.uniform1f(u.uT, S.t % 4000); gl.uniform1f(u.uN, MOOD.n); gl.uniform1f(u.uSunK, L.sun); gl.uniform1f(u.uMoonK, L.moon);
  gl.uniform1f(u.uWarm, MOOD.warm); gl.uniform1f(u.uPol, MOOD.pol); gl.uniform1f(u.uGreen, MOOD.green);
  gl.uniform1f(u.uSun, L.x); gl.uniform1f(u.uCam, rec ? 0 : cam.x); gl.uniform1i(u.uMode, mode);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  if (sky) gl.disable(gl.SCISSOR_TEST);
  GL.mode = sky ? -1 : mode; GL.w = w; GL.h = h;
}
// g is in world space: map the target back onto it
function layPlate(g, mode, op, alpha = 1, sky = false) {
  plate(mode, sky);
  const T = target();
  g.save(); g.globalCompositeOperation = op; g.globalAlpha = alpha; g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.drawImage(waterCanvas, 0, 0, GL.w, GL.h, -ox / scale, -oy / scale, T.w / scale, T.h / scale); g.restore();
}

// A layer of its own for the animals and the reef, so the dancing light falls on them and not on the water between them. Without the
// shader there is no light to lay, and they are drawn straight into the frame.
const layerCanvas = document.createElement('canvas'), layerCtx = layerCanvas.getContext('2d');
const lightFalls = () => WATER.on && lightSource(S.t).sun * (1 - 0.85 * MOOD.pol) * (1 - 0.6 * MOOD.green) > 0.02;
function openLayer() {
  const T = target(), w = Math.ceil(T.w * T.d), h = Math.ceil(T.h * T.d), g = layerCtx;
  if (rec ? layerCanvas.width < w || layerCanvas.height < h : layerCanvas.width !== w || layerCanvas.height !== h) { layerCanvas.width = w; layerCanvas.height = h; }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, w, h);
  g.setTransform(T.d * scale, 0, 0, T.d * scale, T.d * ox, T.d * oy);
  return { put: () => ctx.drawImage(layerCanvas, 0, 0, w, h, -ox / scale, -oy / scale, T.w / scale, T.h / scale) };
}
// something that is half there: drawn as a whole first, and then laid in the frame, k of it
function faded(k, draw) {
  if (k <= 0.01) return;
  if (k >= 0.99) { draw(); return; }
  const main = ctx, L = openLayer();
  ctx = layerCtx; ctx.save(); try { draw(); } finally { ctx.restore(); ctx = main; }
  ctx.save(); ctx.globalAlpha *= k; L.put(); ctx.restore();
}
function onLayer(draw, light, shade) {
  const lit = lightFalls(); if (!shade || !WATER.on || MOOD.n < 0.03) shade = null;
  if (!lit && !shade) { draw(ctx); return; }
  const g = layerCtx, L = openLayer();
  draw(g);
  if (shade) { g.globalCompositeOperation = 'source-atop'; g.imageSmoothingEnabled = true; g.drawImage(shade(), 0, 0, WW, WH); }
  if (lit) layPlate(g, 1, 'source-atop', light);
  L.put();
}

// A picture of a whole layer of water (pollution, runoff, the dead zone, the darkness), one small canvas stretched over 0..W. The water
// fills the window, also beside the world, so there its outer columns go on.
const SPREAD = 1.2, spreadCanvas = document.createElement('canvas'), spreadCtx = spreadCanvas.getContext('2d');
function drawSpread(cv, W, H, y = 0) {
  if (!WATER.on || ox < 1) { ctx.drawImage(cv, 0, y, W, H); return; }
  const w = cv.width, h = cv.height, pad = Math.round(w * SPREAD);
  if (spreadCanvas.width !== w + 2 * pad || spreadCanvas.height !== h) { spreadCanvas.width = w + 2 * pad; spreadCanvas.height = h; } else spreadCtx.clearRect(0, 0, w + 2 * pad, h);
  spreadCtx.imageSmoothingEnabled = false;
  spreadCtx.drawImage(cv, pad, 0); spreadCtx.drawImage(cv, 0, 0, 1, h, 0, 0, pad, h); spreadCtx.drawImage(cv, w - 1, 0, 1, h, w + pad, 0, pad, h);
  ctx.drawImage(spreadCanvas, -pad / w * W, y, W * (1 + 2 * pad / w), H);
}

// ---- does this device keep up? The middle frame time of 90 frames in a row. Too slow: one step down (PLATES), measured again. A step
// that does not help was not the cause (a phone in its power saver draws 30 frames a second whatever it shows), so in the end the
// finest step within 15% of the fastest stays. After that it only measures again when things get much slower than they were.
const PACE = { slow: 1 / 42, warm: 30, times: [], sum: 0, med: [], done: false, base: 0 };
function keepPace(past) { // the seconds since the last frame
  if (!WATER.ok) return;
  if (!past || past > 3 || document.hidden) { PACE.times.length = PACE.sum = 0; return; } // the game was away: start counting again
  PACE.times.push(past); PACE.sum += past;
  // after a warm-up 90 frames, of which the middle one counts, so a hiccup does not matter; or fewer when the device can hardly move at all
  const n = PACE.times.length, mid = from => { const ts = PACE.times.slice(from).sort((a, b) => a - b); return ts[ts.length >> 1]; };
  const crawls = n >= 7 && PACE.sum > 0.08 * n && (n >= 20 ? mid(0) > 0.08 : PACE.sum > 2 && mid(0) > 0.15);
  if (n < PACE.warm + 90 && !crawls) return;
  const ms = mid(crawls ? 0 : PACE.warm); PACE.times.length = PACE.sum = 0;
  if (PACE.done) { if (ms <= PACE.base * 1.4) return; PACE.done = false; PACE.med.length = 0; }
  if (ms <= PACE.slow) { PACE.med.length = 0; return; } // fine at this step; keep an eye on it
  PACE.med[WATER.q] = ms;
  if (WATER.q < PLATES.length - 1) { WATER.q++; return; }
  const best = Math.min(...PACE.med.filter(Boolean)); // (a step skipped because the one before was fine has no time)
  WATER.q = Math.max(0, PACE.med.findIndex(m => m && m <= best * 1.15)); PACE.done = true; PACE.base = PACE.med[WATER.q];
}
// a new game tries one step finer again: the slowness may have been something else that ran for a while
function paceAgain() { if (!WATER.q) return; WATER.q--; PACE.done = false; PACE.med.length = PACE.times.length = PACE.sum = 0; }

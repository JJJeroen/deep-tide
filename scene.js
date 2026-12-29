// ---------- the scene (M4, "the look"; repainted 2026-12-29) ----------
// Sky and fleet above the waterline, marine snow, a day/night cycle, and a darkness layer that every light source cuts into:
// glowing jellyfish and plankton, a trawler's deck lights. The water, its light and the sky are painted by a shader (water.js); where
// that is not to be had, by the plain versions here. The reef is in reef.js. (A Watch lamp was tried and dropped: the reef is never dark enough to need it;
// it belongs to the deep layer, M7.)
// Render only. Everything here reads S and never writes it, so the sim (and tune.js) are untouched by it.

const SKY = 64;             // world px of sky above the waterline (y = 0); the sim world stays 0..WH below it
const DEPTH_M = 60;         // depth ruler: the sim column is the top 60 m of a reef wall; the drop-off leads deeper

const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// seeded random, so the reef, the clouds and the stars look the same on every load
function seeded(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- time of day comes from the sim (sim.js: DAY_LEN, dayPhase, nightAt, S.night): grazers migrate with it

// ---- the mood of the water, shared by every layer
const MOOD = { n: 0, warm: 0, pol: 0, green: 0, cols: null };
function updateMood(t) {
  MOOD.n = S.night;
  MOOD.warm = smooth(0.5, 0.8, S.temp);
  MOOD.pol = clamp01(S.avgPoll * 5 + S.avgHyp * 4); // a dead zone is murky and muffled too
  MOOD.green = clamp01(S.avgNutr * 6 + S.bloomN / 900);  // a bloom greens the water
  const { n, warm, pol } = MOOD;
  let top = mixHex('#0e6890', '#1d8577', warm * 0.55), mid = mixHex('#063c5a', '#0d4f4b', warm * 0.45), deep = '#02121e';
  top = mixHex(top, '#3f7a3a', MOOD.green * 0.45); mid = mixHex(mid, '#1d4a2a', MOOD.green * 0.3);
  top = mixHex(top, '#5a5026', pol * 0.5); mid = mixHex(mid, '#302d1b', pol * 0.45);
  top = mixHex(top, '#05182a', n * 0.7); mid = mixHex(mid, '#030d18', n * 0.6); deep = mixHex(deep, '#01070c', n * 0.5);
  MOOD.cols = { top, mid, deep };
}

// the water fills the window when the shader paints it; the plain sea ends at the world's edges and fades there (drawEdges)
const viewL = () => WATER.on ? Math.min(0, -ox / scale) : 0, viewR = () => WATER.on ? Math.max(WW, (target().w - ox) / scale) : WW;
function drawWater() {
  if (WATER.on) { layPlate(ctx, 0, 'source-over'); return; }
  const c = MOOD.cols, g = ctx.createLinearGradient(0, 0, 0, WH);
  g.addColorStop(0, c.top); g.addColorStop(0.36, c.mid); g.addColorStop(1, c.deep);
  ctx.fillStyle = g; ctx.fillRect(0, -4, WW, WH + 4); // up past the wave troughs, so no gap shows under the sky
  ctx.fillStyle = mixHex(c.deep, c.mid, 0.35); // a far ridge beyond the drop-off
  ctx.beginPath(); ctx.moveTo(0, WH); for (let i = 0; i < RIDGE.length; i++) ctx.lineTo(i * 20, RIDGE[i]); ctx.lineTo(WW, WH); ctx.fill();
}

// ---- light from above, for the plain sea: slow shafts, and caustics dancing just under the surface. Night and fouled water swallow both.
// The shafts are drawn on a small canvas and scaled up with smoothing, so their edges blur over ~13 px like light in water
// (crisp wedges read as flat vector art); the caustics stay sharp.
const SHW = 120, SHH = 54, shaftCanvas = document.createElement('canvas'); shaftCanvas.width = SHW; shaftCanvas.height = SHH;
const shg = shaftCanvas.getContext('2d');
function drawSunlight(t) {
  const k = (1 - MOOD.n) * (1 - 0.85 * MOOD.pol);
  if (WATER.on || k < 0.02) return;
  // the shafts share one vertical gradient and go out as a single fill; the caustics as a single stroke
  shg.setTransform(1, 0, 0, 1, 0, 0); shg.clearRect(0, 0, SHW, SHH);
  shg.setTransform(SHW / WW, 0, 0, SHH / (WH * 0.72), 0, 0);
  const lg = shg.createLinearGradient(0, 0, 0, WH * 0.72);
  lg.addColorStop(0, `rgba(160,225,255,${0.11 * k})`); lg.addColorStop(1, 'rgba(160,225,255,0)');
  shg.fillStyle = lg; shg.beginPath();
  for (let i = 0; i < 6; i++) {
    const x = ((i * 290 + t * 6 * (1 + i % 3 * 0.3)) % (WW + 400)) - 200, w = 90 + i * 22;
    shg.moveTo(x, 0); shg.lineTo(x + w, 0); shg.lineTo(x + w * 2.2 - 180, WH * 0.72); shg.lineTo(x - 140, WH * 0.72); shg.closePath();
  }
  shg.fill();
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  ctx.imageSmoothingEnabled = true; ctx.drawImage(shaftCanvas, 0, 0, WW, WH * 0.72);
  // caustics: two crossing sets of wavy lines that fade out with depth
  const cg = ctx.createLinearGradient(0, 0, 0, 150);
  cg.addColorStop(0, `rgba(210,248,255,${0.075 * k})`); cg.addColorStop(1, 'rgba(210,248,255,0)');
  ctx.strokeStyle = cg; ctx.lineWidth = 1.3; ctx.beginPath();
  for (let s = 0; s < 2; s++) for (let i = 0; i < 26; i++) for (let y = 0; y <= 150; y += 10) {
    const x = i * 64 + (s ? 1 : -1) * y * 0.6 + Math.sin(y * 0.06 + t * (s ? 1.1 : 0.8) + i * 1.7) * 10;
    y ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

// ---- seabed: a reef shelf on the left that slopes away into a drop-off on the right (drawn in reef.js).
// The shelf rises a little above the band wandering animals keep out of (soft wall at WH - 70) so it clears the toolbar.
const BED = [];
for (let x = 0; x <= WW; x += 10) BED.push(bedAt(x)); // sim.js: the trawl scars this floor
const bedY = x => BED[Math.max(0, Math.min(BED.length - 1, Math.round(x / 10)))];
const RIDGE = []; // a far ridge beyond the drop-off, faint, for depth
for (let x = 0; x <= WW; x += 20) RIDGE.push(872 + Math.sin(x * 0.006 + 1) * 14 + Math.sin(x * 0.021) * 6);

function resetScene() { REEF.dull = 0; SHIP.leaving = false; SHIP.x = SHIP.home; SHIP.a = 0; PLUMES.length = 0; REEFPIC.show = REEFPIC.todo = null; paceAgain(); } // (the reef of the game before must not show in this one)

// ---- bottom-trawl scars (sim.js S.scar): where a net was dragged over the shelf, the reef is smothered in silt and broken
// to rubble, with the furrows of the otter boards running along it. Fades as the column heals.
const RUBBLE = (() => { const r = seeded(29); return Array.from({ length: GCOLS }, () => Array.from({ length: 7 }, () => ({ dx: r() * GC, w: 3 + r() * 7, h: 2 + r() * 4, a: r() * 3, g: r() }))); })();
function drawScars() {
  for (let c = 0; c < GCOLS; c++) {
    const s = S.scar[c]; if (s < 0.02) continue;
    const x0 = c * GC, by = bedY(x0 + GC / 2); if (by > WH + 10) continue;
    const g = ctx.createLinearGradient(0, by - 70, 0, by + 6);
    g.addColorStop(0, 'rgba(58,60,50,0)'); g.addColorStop(0.5, `rgba(70,70,58,${0.5 * s})`); g.addColorStop(1, `rgba(52,50,40,${0.95 * s})`);
    ctx.fillStyle = g; ctx.fillRect(x0 - 1, by - 70, GC + 2, 76);
    for (const b of RUBBLE[c]) { // broken coral, grey and toppled
      ctx.fillStyle = `rgba(${150 + b.g * 40},${148 + b.g * 36},${132 + b.g * 30},${0.75 * s})`;
      ctx.save(); ctx.translate(x0 + b.dx, by - 1 - b.h / 2); ctx.rotate(b.a); ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore();
    }
    ctx.strokeStyle = `rgba(20,18,14,${0.6 * s})`; ctx.lineWidth = 1.2; // the furrows
    for (const k of [-3, 2]) { ctx.beginPath(); ctx.moveTo(x0, bedY(x0) + k + 4); ctx.lineTo(x0 + GC, bedY(x0 + GC) + k + 4); ctx.stroke(); }
  }
}

// ---- marine snow: the sim's detritus (carcasses and leftovers) sinking to the seabed, drawn as flakes; and at the drop-off
// the same nutrients welling back up toward the plankton. Both follow the nutrient loop (sim.js stepNutrients).
const SNOW = Array.from({ length: 190 }, () => ({ x: Math.random() * WW, y: Math.random() * WH, v: 5 + Math.random() * 9, s: 0.8 + Math.random() * 1.3, ph: Math.random() * TAU }));
const UPWELL = Array.from({ length: 70 }, () => ({ x: 1080 + Math.random() * 480, y: Math.random() * WH, v: 7 + Math.random() * 8, ph: Math.random() * TAU }));
// soft specks instead of squares, each at its own distance: near ones bigger and fainter, out of focus
const dotOf = col => {
  const c = document.createElement('canvas'); c.width = c.height = 32;
  const g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, rgbaH(col, 1)); gr.addColorStop(0.28, rgbaH(col, 0.75)); gr.addColorStop(0.55, rgbaH(col, 0.18)); gr.addColorStop(1, rgbaH(col, 0));
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return c;
};
const DOTS = { plank: dotOf('#b8f2b0'), bloom: dotOf('#d2e66a'), snow: dotOf('#dcecf0'), up: dotOf('#aae6c8'), spark: dotOf('#6ff0dc') };
const hash = v => { const s = Math.sin(v * 127.1) * 43758.5453; return s - Math.floor(s); };
const speck = (g, dot, x, y, r) => g.drawImage(dot, x - r, y - r, 2 * r, 2 * r);
function drawSnow(t) {
  const det = S.detritus / (NUT_U0 * NUT_SINK), up = S.upwell / NUT_U0;
  const nu = Math.round(UPWELL.length * Math.max(0, Math.min(1, up * 0.8)));
  for (let i = 0; i < nu; i++) { // rising from the deep along the slope, fading as it nears the surface
    const u = UPWELL[i], y = WH - ((WH - u.y + t * u.v) % WH), x = u.x + Math.sin(t * 0.4 + u.ph) * 10 + (WH - y) * 0.08;
    ctx.globalAlpha = 0.5 * Math.min(1, y / 300); speck(ctx, DOTS.up, x, y, 2);
  }
  const n = Math.round(SNOW.length * Math.max(0.2, Math.min(1, det * 0.8)));
  for (let i = 0; i < n; i++) {
    const s = SNOW[i], y = (s.y + t * s.v) % WH, x = s.x + Math.sin(t * 0.3 + s.ph) * 6;
    if (y > bedY(x)) continue;
    const z = hash(i); ctx.globalAlpha = 0.42 - 0.33 * z; speck(ctx, DOTS.snow, x, y, 1.2 + z * z * 6);
  }
  ctx.globalAlpha = 1;
}

// ---- darkness: a small canvas, thicker with depth and at night, with a soft hole cut by every light source.
// Scaled up with smoothing, so the light falls off softly.
const DW = 160, DH = 90, DS = DW / WW, darkCanvas = document.createElement('canvas');
darkCanvas.width = DW; darkCanvas.height = DH;
const dg = darkCanvas.getContext('2d');
const HOLE = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(0.45, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return c;
})();
const DARK_AT = [0, 0.3, 0.55, 0.8, 1]; // share of the column
const DARKNESS = { plain: { day: [0, 0.05, 0.16, 0.3, 0.42], night: [0.34, 0.4, 0.48, 0.56, 0.64] }, // alpha; moonlight still reaches down
  water: { day: [0, 0.02, 0.06, 0.12, 0.18], night: [0.10, 0.16, 0.24, 0.32, 0.40] } }; // the shader's water darkens with depth by itself: this is for the animals in it
// At night an animal is a dark shape, and has colour only where something shines on it: moonlight just under the surface, jellyfish, a trawler's
// lamps. (Laid over the animals only, before the darkness of the water itself; it borrows that canvas.)
function nightShade() {
  dg.globalCompositeOperation = 'source-over'; dg.globalAlpha = 1; dg.clearRect(0, 0, DW, DH);
  const g = dg.createLinearGradient(0, 0, 0, DH); g.addColorStop(0, `rgba(3,16,32,${(0.34 * MOOD.n).toFixed(3)})`); g.addColorStop(0.35, `rgba(3,14,29,${(0.54 * MOOD.n).toFixed(3)})`); g.addColorStop(1, `rgba(2,10,22,${(0.58 * MOOD.n).toFixed(3)})`);
  dg.fillStyle = g; dg.fillRect(0, 0, DW, DH); dg.globalCompositeOperation = 'destination-out';
  for (const L of sceneLights()) { const r = L.r > 100 ? L.r * 1.15 : 105; dg.globalAlpha = L.r > 100 ? Math.min(1, L.s * 1.6) : 0.85; dg.drawImage(HOLE, (L.x - r) * DS, (L.y - r) * DS, 2 * r * DS, 2 * r * DS); }
  dg.globalAlpha = 1; dg.globalCompositeOperation = 'source-over';
  return darkCanvas;
}
function drawDark(lights) {
  dg.globalCompositeOperation = 'source-over'; dg.globalAlpha = 1; dg.clearRect(0, 0, DW, DH);
  const g = dg.createLinearGradient(0, 0, 0, DH), n = MOOD.n, { day, night } = WATER.on ? DARKNESS.water : DARKNESS.plain;
  DARK_AT.forEach((y, i) => g.addColorStop(y, `rgba(1,6,12,${(day[i] + (night[i] - day[i]) * n).toFixed(3)})`));
  dg.fillStyle = g; dg.fillRect(0, 0, DW, DH);
  dg.globalCompositeOperation = 'destination-out';
  for (const L of lights) {
    dg.globalAlpha = L.s;
    dg.drawImage(HOLE, (L.x - L.r) * DS, (L.y - L.r) * DS, 2 * L.r * DS, 2 * L.r * DS);
  }
  dg.globalAlpha = 1; dg.globalCompositeOperation = 'source-over';
  ctx.imageSmoothingEnabled = true;
  drawSpread(darkCanvas, WW, WH);
  if (WATER.on && -oy / scale < WH) layPlate(ctx, 2, 'lighter'); // lit haze between the animals and the glass
}

// ---- glows on top of the darkness: jellyfish, and at night the plankton
function sceneLights() {
  const L = [], n = MOOD.n;
  for (const a of S.agents) {
    if (a.dead) continue;
    if (a.t === IDX.jelly) L.push({ x: a.x, y: a.y, r: 46, s: 0.45 });
  }
  if (n > 0.1) for (const tr of S.trawlers.concat(SAILING)) { L.push({ x: tr.x + 200, y: 30, r: 170, s: 0.85 * n }); L.push({ x: tr.x + 190, y: 170, r: 190, s: 0.45 * n }); }
  return L;
}
function drawGlows(t) {
  const n = MOOD.n;
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (const a of S.agents) { // jellyfish: a faint halo by day, a wide soft light at night and in the dark water
    if (a.dead || a.t !== IDX.jelly) continue;
    const dep = clamp01((a.y - 200) / 600), R = (26 + 34 * hash(a.phase + 5)) * (1.1 + 0.9 * n) * 1.7;
    ctx.globalAlpha = (0.13 + 0.13 * Math.max(dep * 0.7, n)) * (0.85 + 0.15 * Math.sin(t * 1.3 + a.phase));
    ctx.drawImage(glow(SPECIES[a.t].color), a.x - R, a.y - R, 2 * R, 2 * R);
  }
  // a trawler's deck floods at night: a soft, warm cone down into the water under its working deck, wavering with the swell
  if (n > 0.15) for (const tr of S.trawlers.concat(SAILING)) {
    const x = tr.x + 195, sway = Math.sin(t * 0.9 + tr.y) * 14;
    ctx.globalAlpha = 0.5 * n * (0.92 + 0.08 * Math.sin(t * 2.7));
    ctx.drawImage(glow('#ffd896'), x - 190 + sway * 0.3, -260, 380, 680);
    ctx.globalAlpha = 0.24 * n; ctx.drawImage(glow('#fff0d0'), x - 70 + sway, -60, 140, 200);
  }
  // dinoflagellates: at night some of the plankton sparkles
  if (n > 0.15) for (const a of S.agents) {
    if (a.dead || a.t !== PLANKTON || a.phase > 2.6) continue;
    ctx.globalAlpha = n * 0.7 * (0.5 + 0.5 * Math.sin(t * 2.3 + a.phase * 9)); speck(ctx, DOTS.spark, a.x, a.y, 4.5);
  }
  ctx.restore();
}

// ---- sky and fleet
const CLOUDS = (() => { const r = seeded(5); return Array.from({ length: 7 }, () => ({ x: r() * WW, y: -SKY + 8 + r() * 26, w: 60 + r() * 110, v: 2 + r() * 3 })); })();
const STARS = (() => { const r = seeded(11); return Array.from({ length: 80 }, () => ({ x: r() * WW, y: -SKY + r() * (SKY - 8), a: 0.3 + r() * 0.7 })); })();
const surfY = (x, t) => Math.sin(x * 0.02 + t * 1.4) * 1.5 + Math.sin(x * 0.007 - t * 0.6) * 1.1;

function drawSky(t) {
  if (WATER.on) { drawSkyPlate(t); return; }
  const { n, warm, pol } = MOOD, p = dayPhase(t);
  let hi = mixHex('#5f9fc0', '#a99f86', warm * 0.35 + pol * 0.35), lo = mixHex('#cfe4e8', '#e4d0a8', warm * 0.45 + pol * 0.3);
  const dusk = Math.min(n, 1 - n) * 2; // 1 at the middle of dusk and dawn
  lo = mixHex(lo, '#e8946a', dusk * 0.6); hi = mixHex(hi, '#5a4a78', dusk * 0.4);
  hi = mixHex(hi, '#020814', n * 0.95); lo = mixHex(lo, '#0c1d31', n * 0.92);
  const g = ctx.createLinearGradient(0, -SKY, 0, 0); g.addColorStop(0, hi); g.addColorStop(1, lo);
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -SKY); ctx.lineTo(WW, -SKY);
  for (let x = WW; x >= 0; x -= 20) ctx.lineTo(x, surfY(x, t));
  ctx.closePath(); ctx.fill();
  if (n > 0.05) for (const s of STARS) { ctx.fillStyle = `rgba(230,240,255,${(s.a * n * 0.8).toFixed(3)})`; ctx.fillRect(s.x, s.y, 1.6, 1.6); }
  // sun by day, moon by night, each crossing the sky
  if (p < 0.68) {
    const f = p / 0.68, sx = 80 + f * (WW - 160), sy = -10 - Math.sin(f * Math.PI) * (SKY - 26);
    ctx.drawImage(glow(dusk > 0.1 ? '#ffc890' : '#fff4d8'), sx - 40, sy - 40, 80, 80);
    ctx.fillStyle = dusk > 0.1 ? '#ffd9a8' : '#fffaf0'; ctx.beginPath(); ctx.arc(sx, sy, 7, 0, TAU); ctx.fill();
  }
  if (p > 0.62) {
    const f = (p - 0.62) / 0.38, mx = 80 + f * (WW - 160), my = -12 - Math.sin(f * Math.PI) * (SKY - 28);
    ctx.globalAlpha = smooth(0.62, 0.7, p) * (1 - smooth(0.96, 1, p));
    ctx.fillStyle = '#eef0e2'; ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, TAU); ctx.fill();
    ctx.fillStyle = hi; ctx.beginPath(); ctx.arc(mx + 3, my - 2, 5.5, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  // clouds; a warmer and fouler world is hazier
  ctx.fillStyle = mixHex(mixHex('#f4f8fa', '#c9b89a', pol * 0.6), '#1a2638', n * 0.85);
  for (const c of CLOUDS) {
    const x = ((c.x + t * c.v) % (WW + 300)) - 150;
    ctx.globalAlpha = 0.35 + 0.25 * warm;
    ctx.beginPath(); ctx.ellipse(x, c.y, c.w * 0.5, 6, 0, 0, TAU); ctx.ellipse(x + c.w * 0.18, c.y - 4, c.w * 0.26, 6, 0, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawSmog(0, WW);
  drawHorizon(t, lo);
  // the waterline
  ctx.strokeStyle = `rgba(225,245,250,${0.5 - 0.3 * n})`; ctx.lineWidth = 1.4; ctx.beginPath();
  for (let x = 0; x <= WW; x += 20) x ? ctx.lineTo(x, surfY(x, t)) : ctx.moveTo(0, surfY(0, t));
  ctx.stroke();
  drawSheen(0, WW);
}
function drawSmog(x0, x1) { // along the horizon, when the water is fouled
  if (MOOD.pol <= 0.05) return;
  const sg = ctx.createLinearGradient(0, -24, 0, 0);
  sg.addColorStop(0, 'rgba(120,100,70,0)'); sg.addColorStop(1, `rgba(120,100,70,${0.5 * MOOD.pol})`);
  ctx.fillStyle = sg; ctx.fillRect(x0, -24, x1 - x0, 24);
}
function drawSheen(x0, x1) { // oil on the water
  if (MOOD.pol <= 0.15) return;
  const og = ctx.createLinearGradient(x0, 0, x1, 0);
  ['#7a5cff', '#3fd6a0', '#f0c050', '#ff6fa0', '#5fb0ff', '#c0f060'].forEach((c, i, arr) => og.addColorStop(i / (arr.length - 1), rgbaH(c, (0.45 * MOOD.pol).toFixed(3))));
  ctx.fillStyle = og; ctx.fillRect(x0, 1, x1 - x0, 3);
}
// the shader's sky once more, over whatever came up to the surface, then what hangs in it and the waterline
function drawSkyPlate(t) {
  const n = MOOD.n, p = dayPhase(t), x0 = viewL(), x1 = viewR();
  const line = () => { for (let x = x0; x < x1 + 12; x += 12) ctx.lineTo(x, surfY(x, t)); };
  ctx.save(); ctx.beginPath(); ctx.moveTo(x1 + 12, -SKY); ctx.lineTo(x0, -SKY); line(); ctx.closePath(); ctx.clip();
  layPlate(ctx, 0, 'source-over', 1, true);
  if (n > 0.05) for (const s of STARS) { ctx.globalAlpha = s.a * n * 0.9; speck(ctx, DOTS.snow, s.x, s.y, 1.8); }
  ctx.globalAlpha = 1;
  if (p < 0.68) { // sun by day, moon by night, each crossing the sky
    const f = p / 0.68; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(80 + f * (WW - 160), -10 - Math.sin(f * Math.PI) * (SKY - 26), 7, 0, TAU); ctx.fill();
  }
  if (p > 0.62) {
    const f = (p - 0.62) / 0.38, mx = 80 + f * (WW - 160), my = -12 - Math.sin(f * Math.PI) * (SKY - 28);
    ctx.globalAlpha = smooth(0.62, 0.7, p) * (1 - smooth(0.96, 1, p)); ctx.drawImage(glow('#cfe0ff'), mx - 44, my - 44, 88, 88);
    ctx.fillStyle = '#f2f3e8'; ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, TAU); ctx.fill();
  }
  ctx.globalAlpha = 1; drawSmog(x0, x1);
  ctx.restore();
  drawHorizon(t, mixHex(mixHex('#cfe4e8', '#e4d0a8', MOOD.warm * 0.45 + MOOD.pol * 0.3), '#0c1d31', n * 0.92));
  for (const [w, a] of [[5, 0.16], [1.6, 0.75]]) { ctx.strokeStyle = `rgba(235,252,250,${a * (1 - 0.6 * n) * (1 - 0.5 * MOOD.pol)})`; ctx.lineWidth = w; ctx.beginPath(); line(); ctx.stroke(); }
  drawSheen(x0, x1);
}

// distant boats on the horizon, and in the scored run the cargo ship that waits in port for its ballast decision
const SHIP = { home: 1180, x: 1180, leaving: false, a: 0 };
const PLUMES = [];
function ballastShip(x, y) { SHIP.leaving = true; PLUMES.push({ x, y, t: 0 }); soundHorn(); }
function stepFleet(dt) {
  const g = S.game, inPort = g.on && !g.over && S.t - g.ballastAt >= RUN.BALLAST_EVERY;
  if (SHIP.leaving) { SHIP.x += 40 * dt; if (SHIP.x > WW + 140) { SHIP.leaving = false; SHIP.x = SHIP.home; SHIP.a = 0; } }
  else SHIP.a += ((inPort ? 1 : 0) - SHIP.a) * Math.min(1, dt / 3);
  for (const p of PLUMES) p.t += dt;
  while (PLUMES.length && PLUMES[0].t > 6) PLUMES.shift();
}
function drawHorizon(t, haze) {
  const n = MOOD.n;
  drawFarBoats(ctx, t, n, haze);
  if (SHIP.a > 0.01 || SHIP.leaving) { // container ship waiting in port for its ballast decision
    const x = SHIP.x, a = SHIP.leaving ? 1 - smooth(WW + 10, WW + 130, x) : SHIP.a; // it sails out of sight
    ctx.save(); ctx.globalAlpha = a;
    ctx.translate(x, surfY(x, t) + 0.5); ctx.scale(0.85, 0.85);
    drawContainerShip(ctx, t, n, haze, SHIP.leaving);
    ctx.restore();
    ctx.save(); ctx.globalAlpha = a; waterLight(ctx, t, x, 110, n, 0.7); ctx.restore();
  }
}
// ballast water: a murky stream that pours down from the surface where the ship flushed its tanks
function drawPlumes(t) {
  for (const p of PLUMES) {
    const f = Math.min(1, p.t / 1.5), fade = 1 - smooth(3, 6, p.t), bot = p.y * f;
    const g = ctx.createLinearGradient(0, 0, 0, bot + 30);
    g.addColorStop(0, `rgba(96,92,52,${0.55 * fade})`); g.addColorStop(1, 'rgba(96,92,52,0)');
    ctx.fillStyle = g; ctx.beginPath();
    ctx.moveTo(p.x - 10, 0); ctx.quadraticCurveTo(p.x - 30 + Math.sin(t * 2) * 6, bot * 0.6, p.x - 40, bot + 30);
    ctx.lineTo(p.x + 40, bot + 30); ctx.quadraticCurveTo(p.x + 30 + Math.sin(t * 2.3) * 6, bot * 0.6, p.x + 10, 0); ctx.fill();
  }
}

// trawler above the waterline: hull, wheelhouse, the A-frame at the stern that tows the warps, a mast with lights
function drawTrawlerDecks(t) { for (const tr of S.trawlers.concat(SAILING)) faded(trawlerIn(tr), () => drawTrawlerDeck(tr, t)); }
function drawTrawlerDeck(tr, t) {
  const n = MOOD.n;
  {
    const bx = tr.x + 230, by = surfY(bx, t);
    // the warps above the waterline, from the gantry block down (render.js draws the same curves under water)
    ctx.save(); ctx.beginPath(); ctx.rect(viewL(), -SKY, viewR() - viewL(), SKY); ctx.clip();
    ctx.strokeStyle = 'rgba(16,24,30,.85)'; ctx.lineWidth = 1.6;
    const ns = netShape(tr); // render.js: the net lifts over a protected area
    for (const up of [true, false]) { const b = boardAt(tr, ns, up); ctx.beginPath(); ctx.moveTo(bx + WARP_FROM.x, WARP_FROM.y); ctx.quadraticCurveTo(bx + WARP_FROM.x, b.y * 0.55, b.x, b.y); ctx.stroke(); }
    ctx.restore();
    waterLight(ctx, t, bx - 30, 190, n);
    ctx.save(); ctx.translate(bx, by); ctx.rotate(Math.sin(t * 0.9 + tr.y) * 0.02);
    drawTrawlerTop(ctx, t, n, tr.speed > 0);
    ctx.restore();
  }
}

// ---- depth ruler down the left edge
// Where the window is wider than the world, the ocean's left and right ends fade into the page, so the side bands read as
// a dark surround rather than a hard cut. (Running every layer out to the window edge would touch most draw functions.)
// With the shader the water goes on to the window's edge; far out beside the world, where nothing swims, it only darkens a little.
const EDGE = 40;
function drawEdges() {
  if (ox < 4) return;
  if (WATER.on) {
    const w = Math.min(700, ox / scale), a = 0.6 * w / 700;
    if (w > 60) for (const [x, d] of [[0, -1], [WW, 1]]) {
      const g = ctx.createLinearGradient(x, 0, x + d * w, 0); g.addColorStop(0, 'rgba(2,7,13,0)'); g.addColorStop(1, `rgba(2,7,13,${a.toFixed(3)})`);
      ctx.fillStyle = g; ctx.fillRect(d < 0 ? -ox / scale : WW, -SKY, ox / scale, SKY + DEEP_BOTTOM + 600);
    }
    return;
  }
  for (const [x0, x1] of [[0, EDGE], [WW, WW - EDGE]]) {
    const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, 'rgba(2,7,13,1)'); g.addColorStop(1, 'rgba(2,7,13,0)');
    ctx.fillStyle = g; ctx.fillRect(Math.min(x0, x1), -SKY, EDGE, SKY + DEEP_BOTTOM + 600);
  }
}
function drawRuler() {
  const fs = Math.max(11, 9.5 / scale);
  ctx.save(); ctx.translate(panMode ? cam.x : viewL(), 0); // the ruler stands at the left of the screen, also where the water goes on beside the world
  ctx.font = `600 ${fs}px ui-sans-serif, system-ui, sans-serif`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.lineJoin = 'round'; ctx.lineWidth = 3 / scale; ctx.strokeStyle = 'rgba(2,7,13,.55)'; // a dark rim keeps them readable on light water
  const under = y => oy + y * scale > innerHeight - barH || oy + y * scale < titleB + 6; // a label behind the toolbar or the title would peek out beside it
  const text = (s, x, y, a) => { ctx.strokeText(s, x, y); ctx.fillStyle = `rgba(214,234,240,${a})`; ctx.fillText(s, x, y); };
  const tick = (y, label) => { if (under(y)) return; ctx.fillStyle = 'rgba(214,234,240,.5)'; ctx.fillRect(0, y, 12, 1.5); text(label, 16, y, 0.85); };
  for (let m = 10; m <= 40; m += 10) tick(m / DEPTH_M * WH, m + ' m'); // 50 m would sit on the reef shelf
  // the deep, on its compressed scale (deep.js depthAt), with the zones named where they begin
  for (const m of [200, 500, 1000, 2000, 3000]) tick(yAtDepth(m), m + ' m');
  ctx.font = `600 ${fs * 0.85}px ui-sans-serif, system-ui, sans-serif`;
  for (const [m, z] of [[200, 'TWILIGHT ZONE'], [1000, 'MIDNIGHT ZONE'], [3000, 'ABYSS']]) if (!under(yAtDepth(m) + fs * 1.2)) text(z, 16, yAtDepth(m) + fs * 1.2, 0.62);
  ctx.restore(); ctx.textBaseline = 'alphabetic';
}

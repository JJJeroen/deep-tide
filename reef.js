// ---------- the reef (the new look, 2026-12-29) ----------
// Three planes of coral on a bed of rock, lit from above and in shade at the foot, painted once into a canvas and painted again only when
// something visibly changed: its health (heat, algae, silt, trawl scars, a dead zone) or the light (night, a bloom, fouled water).
// Render only: it reads S and never writes it. It is drawn behind the animals, so one that swims down there passes in front of it.

const REEF = { dull: 0, key: '' }; // the brown film of pollution; bleaching and death are sim state (S.reef): a dead reef stops sheltering fish
const REEF_X = 900, REEF_Y0 = 470, REEF_Y1 = 1190, REEF_X1 = 960, REEF_S = 2;
// the bed the reef stands on: the sim's floor (sim.js bedAt), going on a little beside the world where the water fills the window
const bed2 = x => x >= 0 ? bedY(x) : bedY(0) + Math.sin(x * 0.009) * 16 + Math.sin(x * 0.031) * 5;
// The drawn rock: the sim's floor drops away steeply at the shelf's edge; the rock breaks off into a rough slope there, with some coral on it.
const SHELF_END = (() => { let x = 600; while (x < REEF_X1 && bed2(x) < 822) x += 2; return { x, y: bed2(x) }; })();
const rockY = x => x <= SHELF_END.x ? bed2(x) : SHELF_END.y + (x - SHELF_END.x) * 1.15 + Math.sin(x * 0.11) * 7 + Math.sin(x * 0.29 + 1) * 4;
const CORAL = ['#f0705e', '#f2a340', '#a566d6', '#38b8a4', '#f4c84e', '#e0527e', '#ff8a5c', '#7a7df0', '#d9d2b0'];
const PLANE = { dy: [-6, 4, 13], size: [1.35, 1.15, 0.9], water: [0.62, 0.30, 0.10] }; // per plane, back to front: its foot, its size, how much water lies before it
const REEF_ITEMS = (() => {
  const out = [], add = (r, x, pl) => {
    const edge = 1 - smooth(520, 760, x) * 0.5, mound = 0.75 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(x * 0.013 + pl * 2.1 + 0.6), 2); // the reef rises in heads, not in a hedge
    out.push({ x, pl, kind: r(), col: CORAL[(r() * CORAL.length) | 0], s: r(), size: (0.85 + r() * 0.75) * edge * mound * PLANE.size[pl], seed: (r() * 1e9) | 0 });
  };
  const r = seeded(77), side = seeded(78);
  for (let pl = 0; pl < 3; pl++) {
    for (let i = 0, n = [46, 58, 40][pl]; i < n; i++) add(r, -120 + (i + r()) / n * [860, 800, 740][pl], pl);
    for (let i = 0, n = [44, 54, 40][pl]; i < n; i++) add(side, -940 + (i + side()) / n * 815, pl); // beside the world, for wide windows
  }
  return out.filter(it => it.x < SHELF_END.x + 62);
})();
const WHIPS = (() => { const r = seeded(19); return Array.from({ length: 16 }, () => ({ x: 20 + r() * 640, h: 26 + r() * 40, ph: r() * TAU, s: r(), col: CORAL[(r() * CORAL.length) | 0], pl: 1 })); })();

// coral health (render only): heat bleaches the reef, and a reef that stays bleached dies and is overgrown by algae.
// It bleaches within tens of seconds and dies over minutes, but recovers far more slowly than either.
function coralCol(it) {
  // each colony has its own heat tolerance, so bleaching comes in patches instead of all at once
  const b = smooth(it.s * 0.6, it.s * 0.6 + 0.4, S.reef.bleach), d = algaeOn(it);
  let c = mixHex(it.col, '#f6f2ea', b * 0.92);
  c = mixHex(c, '#6d6a4c', d * 0.85);
  c = mixHex(c, '#4c4532', REEF.dull * 0.5);
  c = mixHex(c, '#77736a', Math.min(1, scarAt(it.x) * 1.3) * 0.85); // trawled: broken, grey, under silt
  c = mixHex(c, '#45433a', hypoAt(it.x) * 0.85); // a dead zone settled on the shelf: the colonies go grey and dull
  c = mixHex(c, '#0f5f86', PLANE.water[it.pl]);
  return reefLight(c, 0.68);
}
const algaeOn = it => smooth(it.s * 0.5, it.s * 0.5 + 0.5, S.reef.dead);
// what the water overhead does to every colour down there: a bloom takes the light, murky water dims it, night takes it all
function reefLight(c, dark) {
  c = mixHex(c, '#16301f', MOOD.green * 0.5); c = mixHex(c, '#2a2a22', MOOD.pol * 0.35);
  return mixHex(c, '#03101c', MOOD.n * dark);
}
// How short of oxygen the water just above the shelf is at x (sim.js S.odef: the dead zone sinks and settles on the reef
// minutes after a bloom). Render only: the reef looks stifled; its health in the sim (S.reef) is heat's alone.
function hypoAt(x) {
  const c = Math.max(0, Math.min(GCOLS - 1, Math.floor(x / GC))), r0 = Math.floor(bedY(Math.max(0, x)) / GC);
  let v = 0;
  for (let r = Math.max(0, r0 - 2); r <= Math.min(GROWS - 1, r0); r++) v = Math.max(v, S.odef[r * GCOLS + c]);
  return smooth(0.12, 0.55, v);
}
function stepReefFilm(dt) { // (named apart from sim.js stepReef, which this file must not overwrite)
  if (dt <= 0) return;
  // pollution settling on the reef leaves a brown film (mean of the pollution cells over the shelf)
  let sum = 0, n = 0;
  for (let gy = Math.floor(700 / GC); gy < GROWS; gy++) for (let gx = 0; gx < Math.ceil(REEF_X / GC); gx++) { sum += S.poll[gy * GCOLS + gx]; n++; }
  const dull = clamp01(sum / n * 4);
  REEF.dull += (dull - REEF.dull) * Math.min(1, dt / 20);
}

// ---- the corals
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
function drawCoral(g, it) {
  const r = seeded(it.seed), x = it.x, c = coralCol(it), k = it.kind, z = it.size * (1 - 0.55 * Math.min(1, scarAt(x) * 1.3)), y = rockY(x) + PLANE.dy[it.pl] + 3; // trawled coral is broken off short
  g.lineCap = 'round'; g.lineJoin = 'round';
  if (k < 0.15) { // staghorn
    const n = 2 + (r() * 2 | 0); for (let i = 0; i < n; i++) stag(g, x + (i - n / 2) * 7 * z, y, -Math.PI / 2 + (i - (n - 1) / 2) * 0.4 + (r() - 0.5) * 0.3, (12 + r() * 6) * z, 5.2 * z, 3, r, c); }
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
  } else { // soft coral: a bush of branches, each ending in small tufts
    const w = 17 * z, hh = 34 * z; g.strokeStyle = dim(c, 0.45); g.lineWidth = 4.6 * z; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - hh * 0.45); g.stroke();
    const tips = Array.from({ length: 17 }, () => { const a = r() * TAU, q = Math.sqrt(r()); return [x + Math.cos(a) * w * q, y - hh * 0.74 + Math.sin(a) * hh * 0.4 * q]; }).sort((p, q) => q[1] - p[1]); // the lower ones behind
    g.lineWidth = 1.7 * z; g.beginPath(); for (const [px, py] of tips) { g.moveTo(x, y - hh * 0.3); g.quadraticCurveTo(x + (px - x) * 0.3, py + hh * 0.14, px, py); } g.stroke();
    for (const [px, py] of tips) for (let j = 0; j < 9; j++) { // a tuft: dark below, light on top
      const a = r() * TAU, q = Math.sqrt(r()) * 4.6 * z, up = clamp01(0.5 - Math.sin(a) * q / (9 * z) + (y - hh * 0.6 - py) / (hh * 1.4));
      g.fillStyle = mixHex(dim(c, 0.55), lit(c, 0.35), up); g.beginPath(); g.arc(px + Math.cos(a) * q, py + Math.sin(a) * q * 0.8, (0.8 + r() * 0.9) * z, 0, TAU); g.fill();
    }
  }
  const d = algaeOn(it); // dead coral grows a fuzz of algae
  if (d > 0.15) {
    g.globalAlpha = d * 0.7; g.fillStyle = reefLight('#56603a', 0.68);
    for (let j = 0; j < 14; j++) { g.beginPath(); g.ellipse(x + (r() - 0.5) * 38 * z, y - r() * 38 * z, 2.2, 1.3, 0, 0, TAU); g.fill(); }
    g.globalAlpha = 1;
  }
}

// ---- painting it. The bed of a plane: rock and rubble, uneven, lit along its top; past the shelf's edge it falls away, down to where the
// slope of the deep takes over (deepview.js SLOPE), so the wall goes on when the view scrolls down.
function reefBed(g, x0, dy, top, bot, seed) {
  const r = seeded(seed), gr = g.createLinearGradient(0, 740 + dy, 0, 900 + dy);
  const grey = c => reefLight(mixHex(mixHex(c, '#4c4532', REEF.dull * 0.4), '#45433a', hypoAt(300) * 0.6), 0.72);
  gr.addColorStop(0, grey(top)); gr.addColorStop(1, grey(bot));
  g.fillStyle = gr; g.beginPath(); g.moveTo(x0, REEF_Y1);
  let x = x0; for (; rockY(x) < 985; x += 7) g.lineTo(x, rockY(x) + dy + (r() - 0.5) * 5);
  for (let i = 0, a = x, b = rockY(x) + dy; i <= 12; i++) { const k = i / 12; g.lineTo(a + (440 - a) * k * k + (r() - 0.5) * 16, b + (REEF_Y1 - b) * k + (r() - 0.5) * 6); } // and back in under it, to the wall of the deep
  g.fill();
  for (let i = 0, n = Math.round((x - x0) * 0.4); i < n; i++) {
    const px = x0 + r() * (x - x0), py = rockY(px) + dy + 2 + r() * r() * 90;
    g.fillStyle = r() < 0.5 ? 'rgba(190,225,220,.13)' : 'rgba(0,8,16,.22)'; g.beginPath(); g.ellipse(px, py, 1 + r() * 5, 0.8 + r() * 2.2, 0, 0, TAU); g.fill();
  }
}
// What lies around the feet of a plane's corals: sand and rubble heaped against them, so that they stand in the ground and not on a line.
function reefFoot(g, x0, dy, top, seed) {
  const r = seeded(seed), end = SHELF_END.x + 70, grey = (c, k) => reefLight(mixHex(mixHex(c, '#4c4532', REEF.dull * 0.4), '#45433a', hypoAt(300) * 0.6), k);
  const heap = x => 5 + 5 * Math.sin(x * 0.043 + seed) + 4 * Math.sin(x * 0.117 + seed * 2) + 2.5 * Math.sin(x * 0.31);
  g.fillStyle = grey(top, 0.72); g.beginPath(); g.moveTo(x0, rockY(x0) + dy + 16);
  for (let x = x0; x <= end; x += 5) g.lineTo(x, rockY(x) + dy + 3 - Math.max(0, heap(x)) + (r() - 0.5) * 2.5);
  for (let x = end; x >= x0; x -= 20) g.lineTo(x, rockY(x) + dy + 16); g.fill();
  for (let i = 0, n = Math.round((end - x0) * 0.32); i < n; i++) { // stones and broken coral
    const x = x0 + r() * (end - x0), y = rockY(x) + dy + 4 - Math.max(0, heap(x)) * r(), w = 1.6 + r() * r() * 7, c = r() < 0.22 ? CORAL[(r() * CORAL.length) | 0] : top;
    g.fillStyle = grey(dim(c, 0.45), 0.72); g.beginPath(); g.ellipse(x, y + 0.8, w, w * 0.62, (r() - 0.5) * 0.6, 0, TAU); g.fill();
    g.fillStyle = grey(lit(c, 0.16), 0.72); g.beginPath(); g.ellipse(x - w * 0.12, y - w * 0.1, w * 0.78, w * 0.4, 0, 0, TAU); g.fill();
  }
}
// Two canvases: the one on show, and the one being painted. Painting takes a few dozen ms in all, so it goes a few ms per frame and the
// new picture comes in when it is ready; only the first one is painted at once.
const REEFPIC = { show: null, next: null, x0: 0, todo: null, showKey: '', nextKey: '' };
const reefCanvas = () => { const c = document.createElement('canvas'); c.width = (REEF_X1 - REEFPIC.x0) * REEF_S; c.height = (REEF_Y1 - REEF_Y0) * REEF_S; return c; };
function reefJobs(g, x0) {
  const jobs = [], items = REEF_ITEMS.filter(it => it.x > x0 - 60);
  const bed = [[-8, '#1d6078', '#07283c', 5], [3, '#2a6f7c', '#062234', 6], [14, '#2f6d72', '#041823', 8]];
  for (let pl = 0; pl < 3; pl++) { jobs.push(() => reefBed(g, x0, ...bed[pl])); for (const it of items) if (it.pl === pl) jobs.push(() => drawCoral(g, it)); jobs.push(() => reefFoot(g, x0, bed[pl][0], bed[pl][1], 11 + pl)); }
  jobs.push(() => { // shade gathering at the foot, and the wall going dark into the deep
    const sg = g.createLinearGradient(0, 690, 0, REEF_Y1); sg.addColorStop(0, 'rgba(2,16,30,0)'); sg.addColorStop(0.34, 'rgba(2,12,22,.62)'); sg.addColorStop(0.7, 'rgba(4,17,26,.96)'); sg.addColorStop(1, 'rgba(4,17,26,1)');
    g.globalCompositeOperation = 'source-atop'; g.fillStyle = sg; g.fillRect(x0, REEF_Y0, REEF_X1 - x0, REEF_Y1 - REEF_Y0); g.globalCompositeOperation = 'source-over';
  });
  if (x0 <= -900) jobs.push(() => { // the reef goes on this far beside the ocean; on a wider window still it fades into the water
    const fg = g.createLinearGradient(x0, 0, x0 + 220, 0); fg.addColorStop(0, 'rgba(0,0,0,1)'); fg.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fg; g.fillRect(x0, REEF_Y0, 220, REEF_Y1 - REEF_Y0); g.globalCompositeOperation = 'source-over';
  });
  return jobs;
}
function paintReef() {
  const P = REEFPIC, x0 = -(ox > 1 && WATER.ok ? Math.min(900, Math.ceil((ox / scale + 40) / 100) * 100) : 100);
  let sk = ''; for (let c = 0; c < REEF_X / GC; c++) sk += Math.round(S.scar[c] * 8) + ',' + Math.round(hypoAt((c + 0.5) * GC) * 6) + ';';
  const key = [S.reef.bleach * 24, S.reef.dead * 16, REEF.dull * 10, MOOD.n * 12, MOOD.green * 10, MOOD.pol * 10].map(Math.round).join('|') + sk;
  if (!rec && !shooting && !zoomed() && x0 !== P.x0) { P.x0 = x0; P.show = P.next = P.todo = null; } // another window size
  if (!P.todo && (!P.show || key !== P.showKey)) {
    P.next = P.next || reefCanvas(); P.nextKey = key;
    const g = P.next.getContext('2d'); g.setTransform(REEF_S, 0, 0, REEF_S, -P.x0 * REEF_S, -REEF_Y0 * REEF_S);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(P.x0, REEF_Y0, REEF_X1 - P.x0, REEF_Y1 - REEF_Y0);
    P.todo = reefJobs(g, P.x0);
  }
  if (P.todo) {
    const until = performance.now() + (P.show ? 2.5 : 1e9);
    while (P.todo.length) { P.todo.shift()(); if (performance.now() > until) break; }
    if (!P.todo.length) { [P.show, P.next] = [P.next, P.show]; P.showKey = P.nextKey; P.todo = null; }
  }
}
function drawSeabed(t) {
  if (-oy / scale > REEF_Y1) return; // the view is below it
  paintReef();
  const P = REEFPIC;
  onLayer(g => {
    g.drawImage(P.show, P.x0, REEF_Y0, REEF_X1 - P.x0, REEF_Y1 - REEF_Y0);
    g.lineCap = 'round';
    for (const w of WHIPS) { // sea whips in front, swaying with the current
      if (scarAt(w.x) > 0.3) continue; // torn off by the trawl
      const by = bed2(w.x) + 14, h = w.h * 1.7, sw = Math.sin(t * 0.8 + w.ph) * 14, c = coralCol(w);
      g.beginPath(); g.moveTo(w.x, by); g.quadraticCurveTo(w.x + sw * 0.2, by - h * 0.55, w.x + sw, by - h);
      g.lineWidth = 2.6; g.strokeStyle = dim(c, 0.4); g.stroke(); g.lineWidth = 1.2; g.strokeStyle = lit(c, 0.25); g.stroke();
    }
    g.lineCap = 'butt';
  }, 1);
  drawScars();
}

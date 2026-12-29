// How the nets look: the trawl behind a trawler, and the lost nets that go on fishing. Drawing only; what a net takes
// is decided in sim.js (tr.x, tr.y +- band; GHOST), and the mouth drawn here is the band that is swept (it breathes a little, about 2 px).
'use strict';

const TWINE = { near: 'rgba(222,236,226,', far: 'rgba(120,164,170,', rope: '#d9c48a', board: '#2b3238' };
const NET_LEN = 250, BOARD_DX = 34; // from the mouth back to the neck of the bag; how far the boards run ahead of the mouth
// the net's radius along its length (f: 0 the mouth, 1 the neck of the bag), as a part of the mouth: it narrows fast, then runs on slim
const netR = f => 0.12 + 0.88 * Math.pow(1 - f, 1.25);

/** An orange float, lit from above. */
function drawFloat(x, y, r, a = 1) {
  ctx.fillStyle = `rgba(150,62,22,${a})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
  ctx.fillStyle = `rgba(244,138,62,${a})`; ctx.beginPath(); ctx.arc(x - r * 0.12, y - r * 0.2, r * 0.8, 0, 6.283); ctx.fill();
  ctx.fillStyle = `rgba(255,226,186,${0.8 * a})`; ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.45, r * 0.26, 0, 6.283); ctx.fill();
}
/** Where the warps are made fast: the otter boards, ahead of the net's mouth. */
const boardAt = (tr, ns, up) => ({ x: tr.x + BOARD_DX, y: ns.cy + (up ? -1 : 1) * (ns.band + 6) });

/** The net of a trawler: tr as in S.trawlers, ns its place and half height now (render.js netShape). Returns where its label goes. */
function drawTrawlNet(tr, ns, t) {
  const B = ns.band, mouth = tr.x, cy = ns.cy, ex = mouth - NET_LEN, fill = Math.min(1, (tr.catch || 0) / 40);
  // the water pulls at it: a slow wave runs back along the net
  const sway = f => Math.sin(t * 1.9 - f * 4.2 + tr.y) * 5 * f, rad = f => B * netR(f) * (1 + 0.025 * Math.sin(t * 2.6 - f * 7));
  // a point on the net: f along it, q around it (-1 top .. 1 bottom), side 1 the near half, -1 the far one
  const at = (f, q, side) => { const c = Math.sqrt(Math.max(0, 1 - q * q)); return [mouth - f * NET_LEN + side * c * (4 + 15 * netR(f)), cy + sway(f) + q * rad(f)]; };
  const rim = side => { ctx.beginPath(); for (let i = 0; i <= 16; i++) { const p = at(0, Math.sin((i / 8 - 1) * 1.5708), side); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); } };
  const outline = () => {
    ctx.beginPath();
    for (let i = 0; i <= 12; i++) { const p = at(i / 12, -1, 0); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    for (let i = 12; i >= 0; i--) { const p = at(i / 12, 1, 0); ctx.lineTo(p[0], p[1]); }
    ctx.closePath();
  };
  // Diamond mesh: two sets of lines that wind around the net, the one to the left and the other to the right. Small steps near the bag, so
  // the meshes shrink along with the net, as they do in a real one.
  const mesh = (side, n) => {
    ctx.beginPath();
    for (const dir of [1, -1]) for (let i = 0; i < n * 2; i++) {
      let pen = false;
      for (let j = 0; j <= 22; j++) {
        const f = j / 22, a = (i / n - 1 + dir * f * 1.5) * Math.PI, inHalf = Math.cos(a) * side >= 0;
        if (inHalf) { const p = at(f, Math.sin(a), side); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
        pen = inHalf;
      }
    }
    ctx.stroke();
  };
  const shade = (c, hi, lo) => { const g = ctx.createLinearGradient(0, cy - B, 0, cy + B); g.addColorStop(0, c + hi + ')'); g.addColorStop(1, c + lo + ')'); return g; };
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  // the bridles from the boards to the wings
  ctx.strokeStyle = 'rgba(30,38,44,.9)'; ctx.lineWidth = 1.5;
  for (const up of [true, false]) { const b = boardAt(tr, ns, up), p = at(0, up ? -1 : 1, 0); ctx.beginPath(); ctx.moveTo(b.x - 4, b.y); ctx.lineTo(p[0], p[1]); ctx.stroke(); }
  // the far half, darker, and the water inside
  outline(); ctx.fillStyle = 'rgba(8,30,44,.22)'; ctx.fill();
  ctx.lineWidth = 0.8; ctx.strokeStyle = shade(TWINE.far, 0.34, 0.2); mesh(-1, 11);
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,112,84,.7)'; rim(-1); ctx.stroke();
  drawCatchBag(tr, t, ex, cy + sway(1), rad(1), fill);
  if (tr.excl) drawExcluder(at, rad, sway, cy, mouth);
  // the near half
  outline(); ctx.fillStyle = shade('rgba(196,226,220,', 0.1, 0.03); ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = shade(TWINE.near, 0.62, 0.3); mesh(1, 11);
  // the mouth: a headline with floats that lifts it, a footrope with weights that holds it down
  ctx.lineWidth = 2.6; ctx.strokeStyle = TWINE.rope; rim(1); ctx.stroke();
  for (const side of [-1, 1]) for (const q of [-0.97, -0.84, -0.64, -0.4]) { const p = at(0, q, side); drawFloat(p[0], p[1], side < 0 ? 3.6 : 4.4, side < 0 ? 0.75 : 1); }
  ctx.fillStyle = '#20262b';
  for (const side of [-1, 1]) for (const q of [0.98, 0.88, 0.72, 0.5]) { const p = at(0, q, side); ctx.beginPath(); ctx.ellipse(p[0], p[1], 4.4, 3.4, 0, 0, 6.283); ctx.fill(); }
  for (const up of [true, false]) drawBoard(boardAt(tr, ns, up), up, t);
  ctx.restore();
  return { x: ex - 20 - fill * 26, y: cy - 16 - fill * 26 };
}

/** The bag at the end of the net, with what it took: first a slim sock, then a bulging pouch full of fish. */
function drawCatchBag(tr, t, ex, y, neck, fill) {
  const n = tr.catch || 0, len = 46 + fill * 42, h = 9 + fill * 25, wob = Math.sin(t * 2.3 + tr.y) * (1.5 + fill * 2);
  const path = () => {
    ctx.beginPath(); ctx.moveTo(ex + 6, y - neck);
    ctx.bezierCurveTo(ex - len * 0.25, y - neck - h * 0.35, ex - len * 0.45, y - h * 1.12 + wob, ex - len * 0.78, y - h * 0.82 + wob);
    ctx.quadraticCurveTo(ex - len * 1.06, y - h * 0.1 + wob, ex - len * 0.8, y + h * 0.78 + wob);
    ctx.bezierCurveTo(ex - len * 0.45, y + h * 1.16 + wob, ex - len * 0.25, y + neck + h * 0.35, ex + 6, y + neck); ctx.closePath();
  };
  path(); ctx.fillStyle = 'rgba(10,30,40,.72)'; ctx.fill();
  ctx.save(); ctx.clip();
  // the catch itself, by species, packed from the end of the bag forward
  const kinds = []; for (const sp in tr.bySp || {}) for (let i = 0; i < tr.bySp[sp]; i++) kinds.push(+sp);
  for (let i = 0; i < Math.min(26, kinds.length); i++) {
    const sp = kinds[(i * 7) % kinds.length], spr = SPRITES[sp]; if (!spr) continue;
    const u = Math.min(1, i / Math.max(8, n * 0.8)), k = Math.min(DRAW_K[SPECIES[sp].id] || 1.6, h * 2.3 / spr.w), a = i * 2.39;
    ctx.save(); ctx.translate(ex - len * (0.86 - 0.62 * u), y + wob + Math.sin(a) * h * 0.55); ctx.rotate(Math.sin(a * 1.7) * 1.1 + (i % 2 ? Math.PI : 0) + Math.sin(t * 5 + i) * 0.06);
    const fr = spr.tints[0][0]; ctx.drawImage(fr, spr.x0 * k, spr.y0 * k, spr.w * k, spr.h * k); ctx.restore();
  }
  // tighter mesh than the rest of the net
  ctx.strokeStyle = 'rgba(214,226,204,.5)'; ctx.lineWidth = 0.8; ctx.beginPath();
  for (let x = -len * 1.2 - h; x < h; x += 5.5) { ctx.moveTo(ex + x, y - h * 1.3); ctx.lineTo(ex + x + h * 1.6, y + h * 1.3); ctx.moveTo(ex + x + h * 1.6, y - h * 1.3); ctx.lineTo(ex + x, y + h * 1.3); }
  ctx.stroke();
  const g = ctx.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, 'rgba(255,255,255,.16)'); g.addColorStop(0.45, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,10,18,.4)');
  ctx.fillStyle = g; ctx.fillRect(ex - len * 1.2, y - h * 1.4, len * 1.4, h * 2.8);
  ctx.restore();
  path(); ctx.strokeStyle = 'rgba(206,196,150,.75)'; ctx.lineWidth = 1.4; ctx.stroke();
  // tied shut at the end, with the ends of the rope trailing
  const kx = ex - len * 0.93, ky = y - h * 0.05 + wob;
  ctx.strokeStyle = '#e08a45'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(kx + 4, ky - 6); ctx.quadraticCurveTo(kx - 3, ky, kx + 4, ky + 6); ctx.stroke();
  ctx.lineWidth = 1.1; ctx.beginPath(); for (const s of [-1, 1]) { ctx.moveTo(kx - 1, ky); ctx.quadraticCurveTo(kx - 10, ky + s * 2, kx - 17, ky + s * 5 + Math.sin(t * 4 + s) * 3); } ctx.stroke();
}

/** The excluder: a slanted oval grid that big animals run into, and the flap above it through which they get out. */
function drawExcluder(at, rad, sway, cy, mouth) {
  const f = 0.42, r = rad(f) * 0.97, gx = mouth - f * NET_LEN, y = cy + sway(f), slant = -0.42;
  ctx.save(); ctx.transform(1, 0, slant, 1, gx, y);
  ctx.strokeStyle = 'rgba(236,206,104,.85)'; ctx.lineWidth = 1.3; ctx.beginPath();
  for (let i = -3; i <= 3; i++) { const x = i * 3.6, h = r * Math.sqrt(1 - (x / 14.5) ** 2); ctx.moveTo(x, -h); ctx.lineTo(x, h); }
  ctx.stroke();
  ctx.strokeStyle = '#e8c860'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.ellipse(0, 0, 14.5, r, 0, 0, 6.283); ctx.stroke();
  ctx.restore();
  const ox2 = gx - slant * r; // the top of the grid leans forward; the opening is right above it
  ctx.fillStyle = 'rgba(4,20,32,.75)'; ctx.beginPath(); ctx.ellipse(ox2 + 6, y - r - 1, 17, 5, -0.12, 0, 6.283); ctx.fill();
  ctx.strokeStyle = '#e8c860'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = 'rgba(232,200,96,.35)'; ctx.beginPath(); ctx.moveTo(ox2 + 22, y - r - 3); ctx.quadraticCurveTo(ox2 + 2, y - r - 20, ox2 - 14, y - r - 13); ctx.quadraticCurveTo(ox2 - 2, y - r - 8, ox2 - 10, y - r); ctx.closePath(); ctx.fill(); ctx.stroke();
}

/** An otter board: a curved steel plate that the water pushes outward, so it holds the net open. */
function drawBoard(b, up, t) {
  ctx.save(); ctx.translate(b.x, b.y); ctx.scale(1, up ? 1 : -1); ctx.rotate(0.34 + Math.sin(t * 1.7 + b.x * 0.01) * 0.03);
  const plate = () => { ctx.beginPath(); ctx.moveTo(-16, 6); ctx.quadraticCurveTo(0, -9, 17, -7); ctx.lineTo(18, -1); ctx.quadraticCurveTo(1, -2, -13, 11); ctx.closePath(); };
  plate(); ctx.fillStyle = TWINE.board; ctx.fill();
  ctx.save(); ctx.clip(); ctx.fillStyle = '#a5482f'; ctx.fillRect(-4, -14, 6, 30); ctx.restore();
  ctx.strokeStyle = up ? 'rgba(176,206,214,.75)' : 'rgba(112,140,150,.6)'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.moveTo(-16, 6); ctx.quadraticCurveTo(0, -9, 17, -7); ctx.stroke();
  ctx.restore();
}

// ---- lost nets (sim.js S.ghosts): a torn piece of the same net with a few floats, swaying as it drifts. Each has its own ragged
// outline and tears (render-only, kept per net object).
const GHOST_SHAPE = new WeakMap();
function ghostShape(gn) {
  let sh = GHOST_SHAPE.get(gn);
  if (!sh) {
    const r = seeded((gn.x * 7919 + gn.y * 104729) | 0);
    const lobe = [1 + (r() * 2 | 0), 4 + (r() * 3 | 0)]; // where a torn sheet of it hangs down
    sh = { wide: 0.88 + r() * 0.5, rim: Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * 6.283, k: (0.58 + r() * 0.5) * (lobe.includes(i) ? 1.75 : 1) })), floats: Array.from({ length: 6 }, (_, i) => 7.4 + i + r() * 0.8),
      tears: Array.from({ length: 3 }, () => ({ x: (r() - 0.5) * 1.3, y: (r() - 0.5) * 1.2, r: 0.14 + r() * 0.16 })), lean: (r() - 0.5) * 0.3 };
    GHOST_SHAPE.set(gn, sh);
  }
  return sh;
}
/** The mesh of a lost net, around (0, 0): W and H are half its size, `a` how much of it is still to be seen. */
function drawGhostMesh(sh, W, H, t, a, whole = true) {
  W *= sh.wide;
  const pt = (p, i) => ({ x: Math.cos(p.a) * W * p.k + Math.sin(t * 0.7 + i) * 2.5, y: Math.sin(p.a) * H * p.k + Math.cos(t * 0.6 + i * 1.3) * 2 }), rim = sh.rim.map(pt);
  const edge = () => { // a soft, sagging edge from rim point to rim point
    ctx.beginPath(); const m = i => { const p = rim[i % 14], q = rim[(i + 1) % 14]; return [(p.x + q.x) / 2, (p.y + q.y) / 2]; };
    ctx.moveTo(...m(13)); for (let i = 0; i < 14; i++) { const e = m(i); ctx.quadraticCurveTo(rim[i].x, rim[i].y, e[0], e[1]); } ctx.closePath();
  };
  edge(); if (whole) { ctx.fillStyle = `rgba(150,176,160,${0.13 * a})`; ctx.fill(); }
  ctx.save(); ctx.clip();
  // diamond mesh that hangs in folds; no twine where it is torn
  const drape = (x, y) => [x + Math.sin(y * 0.11 + t * 0.8) * 2.6, y + Math.sin(x * 0.09 + t * 0.6) * 3];
  const torn = (x, y) => sh.tears.some(h => ((x - h.x * W) / (h.r * W)) ** 2 + ((y - h.y * H) / (h.r * W)) ** 2 < 1);
  ctx.lineWidth = 0.9; ctx.strokeStyle = `rgba(206,222,204,${0.62 * a})`; ctx.beginPath();
  for (const dir of [1, -1]) for (let c = -W - H * 2.4; c <= W + H * 2.4; c += whole ? 7.5 : 11) { // (over the catch it lies in fewer, slack strands)
    let pen = false;
    for (let y = -H * 1.1; y <= H * 1.9; y += 5) {
      const x = c + dir * y * 0.75; if (torn(x, y)) { pen = false; continue; }
      const p = drape(x, y); pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); pen = true;
    }
  }
  ctx.stroke(); ctx.restore(); if (!whole) return;
  // the rope along its edge, and loose ends
  ctx.lineCap = 'round'; edge(); ctx.strokeStyle = `rgba(196,182,130,${0.75 * a})`; ctx.lineWidth = 1.7; ctx.stroke();
  ctx.lineWidth = 1.1; ctx.beginPath();
  for (let i = 0; i < 4; i++) { const n = (i * 3 + 2) % 14, q = rim[n], u = rim[(n + 13) % 14], v = rim[(n + 1) % 14], p = { x: q.x * 0.75 + (u.x + v.x) / 8, y: q.y * 0.75 + (u.y + v.y) / 8 }, // tied to the rope, not to the corner it cuts
    s = Math.sin(t * 0.9 + i * 2) * 5; ctx.moveTo(p.x, p.y); ctx.bezierCurveTo(p.x * 1.15 + s * 0.4, p.y + 8, p.x * 1.2 - s * 0.6, p.y + 17, p.x * 1.18 + s, p.y + 27); }
  ctx.stroke(); ctx.lineCap = 'butt';
  for (const f of sh.floats) { // on the rope, along its top
    const i = Math.floor(f), p = rim[i % 14], q = rim[(i + 1) % 14], e = rim[(i + 13) % 14], k = f - i, u = [(e.x + p.x) / 2, (e.y + p.y) / 2], v = [(p.x + q.x) / 2, (p.y + q.y) / 2];
    drawFloat((1 - k) * (1 - k) * u[0] + 2 * k * (1 - k) * p.x + k * k * v[0], (1 - k) * (1 - k) * u[1] + 2 * k * (1 - k) * p.y + k * k * v[1], 3.4, 0.9 * a);
  }
}

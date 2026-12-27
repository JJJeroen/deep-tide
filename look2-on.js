// ---------- PROTOTYPE switch: old look <-> new look, live (button top centre) ----------
const SPRITES2 = buildSprites({ ss: 5 }); // drawn bigger, so built bigger
const OLD = { drawWater, drawSunlight, drawSeabed, drawSnow, drawGlows, drawDark, drawEdges, drawSky };
const NEW = {
  drawWater() { putPlate(ctx, 0, 'source-over'); },
  drawSunlight() {},
  drawSeabed: drawSeabed2, drawSnow: drawSnow2, drawGlows: drawGlows2,
  drawDark(lights) { // the plate already darkens with depth; what is left dims the animals, more so at night
    const d = [0, 0.02, 0.06, 0.12, 0.18], keep = DARK_DAY.map(p => p[1]); DARK_DAY.forEach((p, i) => p[1] = d[i]);
    const nk = DARK_NIGHT.map(p => p[1]); DARK_NIGHT.forEach((p, i) => p[1] = [0.10, 0.16, 0.24, 0.32, 0.40][i]);
    OLD.drawDark(lights); DARK_DAY.forEach((p, i) => p[1] = keep[i]); DARK_NIGHT.forEach((p, i) => p[1] = nk[i]);
    if (ox > 0) { const w = ox / scale; ctx.drawImage(darkCanvas, 0, 0, 1, DH, -w, 0, w, WH); ctx.drawImage(darkCanvas, DW - 1, 0, 1, DH, WW, 0, w, WH); }
    putPlate(ctx, 2, 'lighter');
  },
  drawEdges() {},
  drawSky(t) { // the shader's sky again, over anything that came up to the surface; then the fleet as before
    const x0 = -ox / scale, x1 = x0 + innerWidth / scale, n = MOOD.n, p = dayPhase(t);
    ctx.save(); ctx.beginPath(); ctx.moveTo(x0, -SKY); ctx.lineTo(x1, -SKY); for (let x = x1; x >= x0; x -= 12) ctx.lineTo(x, surfY(x, t)); ctx.lineTo(x0, surfY(x0, t)); ctx.closePath(); ctx.clip();
    putPlate(ctx, 0, 'source-over');
    if (n > 0.05) for (const s of STARS) { ctx.globalAlpha = s.a * n * 0.9; ctx.drawImage(DOTS.snow, s.x - 1.8, s.y - 1.8, 3.6, 3.6); }
    if (p < 0.68) { const f = p / 0.68; ctx.globalAlpha = 1; ctx.fillStyle = '#fffaf0'; ctx.beginPath(); ctx.arc(80 + f * (WW - 160), -10 - Math.sin(f * Math.PI) * (SKY - 26), 7, 0, TAU); ctx.fill(); }
    if (p > 0.62) { const f = (p - 0.62) / 0.38, mx = 80 + f * (WW - 160), my = -12 - Math.sin(f * Math.PI) * (SKY - 28); ctx.globalAlpha = n; ctx.drawImage(glow('#cfe0ff'), mx - 44, my - 44, 88, 88); ctx.fillStyle = '#f2f3e8'; ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, TAU); ctx.fill(); }
    ctx.restore(); ctx.globalAlpha = 1;
    drawHorizon(t, mixHex('#cfe4e8', '#0c1d31', n));
    for (const [w, a] of [[5, 0.16], [1.6, 0.75]]) { ctx.strokeStyle = `rgba(235,252,250,${a * (1 - 0.6 * n)})`; ctx.lineWidth = w; ctx.beginPath(); for (let x = x0; x <= x1 + 12; x += 12) x === x0 ? ctx.moveTo(x, surfY(x, t)) : ctx.lineTo(x, surfY(x, t)); ctx.stroke(); }
  },
};
function setLook(on) {
  LOOK2.on = on && LOOK2.ok; const s = LOOK2.on ? NEW : OLD;
  ({ drawWater, drawSunlight, drawSeabed, drawSnow, drawGlows, drawDark, drawEdges, drawSky } = s);
  btn2.textContent = LOOK2.on ? 'New look (click for old)' : 'Old look (click for new)';
}
const btn2 = document.createElement('button');
btn2.style.cssText = 'position:fixed;top:72px;left:50%;transform:translateX(-50%);z-index:50;padding:8px 14px;border-radius:10px;border:1px solid #5fd6cf;background:rgba(4,20,32,.8);color:#dff6f4;font:600 13px system-ui;cursor:pointer';
btn2.onclick = () => setLook(!LOOK2.on); document.body.appendChild(btn2);
setLook(!/[?&]look=old/.test(location.search));
// frames per second on the switch, to compare the cost of both looks on a real graphics card
{ let n = 0, t0 = 0; const tick = now => { n++; if (!t0) t0 = now; if (now - t0 >= 1000) { btn2.textContent = (LOOK2.on ? 'New look (click for old)' : 'Old look (click for new)') + ' · ' + Math.round(n * 1000 / (now - t0)) + ' fps'; n = 0; t0 = now; } requestAnimationFrame(tick); }; requestAnimationFrame(tick); }

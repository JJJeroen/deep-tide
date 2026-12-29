// ---------- UI ----------
const rowsEl = document.getElementById('rows');
for (const sp of SPECIES) {
  const r = document.createElement('div'); r.className = 'row'; r.id = 'row' + sp.i;
  r.innerHTML = `<span class="dot" style="background:${sp.color}"></span><span class="nm">${sp.name}</span><canvas class="spark" width="120" height="28"></canvas><span class="n">0</span>`;
  if (sp.invasive) r.style.display = 'none';
  rowsEl.appendChild(r);
}
const stockSel = document.getElementById('stockSel'), pollSel = document.getElementById('pollSel');
pollSel.value = POLL_KIND;
stockSel.innerHTML = '';
for (const sp of NATIVE) { const o = document.createElement('option'); o.value = sp.i; o.textContent = sp.name; stockSel.appendChild(o); }
stockSel.value = GRAZER;
const logEl = document.getElementById('log');
let logShown = 0, uiTick = 0;

const HINTS = {
  watch: 'Just watch. Sit with it for a minute before you touch anything. Point at an animal to see how it is doing.',
  net: 'Hold and drag to net fish. Plankton slips through.',
  trawl: 'Click a depth. A trawler sweeps the whole width and takes everything in its path.',
  pollute: 'Hold and paint plastic waste. It is toxic, spreads, and fades slowly.',
  runoff: 'Hold and paint farm runoff: fertiliser. Algae bloom on it, then die and rot, and the rot uses up the oxygen.',
  invader: 'Click to release a few invaders. Nothing here has ever met them.',
  stock: 'Click to add the selected species. Rebuild from the bottom: plankton, then grazers, then what eats them.',
  reserve: 'Drag across the water to close a strip to all fishing (one at a time). Click inside it to lift it again.',
};
// the scored run: same tools, but now each one has a price and a payoff
const HINTS_RUN = {
  watch: 'The fleet needs catch every minute. Grazers pay 1, hunters 4, jellyfish half. Turtles, sharks and mantas are protected. Point at an animal to see it.',
  net: 'Hold and drag to net. Picky, slow, and you choose what comes up. Protected animals in the net still die.',
  trawl: 'Click a depth. Fast, a full hold in seconds, and everything in the band dies: bycatch, young fish, the lot.',
  pollute: 'Hold to dump waste: a disposal contract pays ' + RUN.DUMP_PAY + ' toward the quota per second. The water remembers.',
  runoff: 'Hold to let a farm drain its fertiliser into the sea: it pays ' + RUN.RUNOFF_PAY + ' toward the quota per second. The algae it feeds will suffocate the water.',
  invader: 'Click to let a ship skip ballast treatment: +' + RUN.BALLAST_PAY + ' toward the quota, one ship a minute. What rides in the ballast stays.',
  stock: 'Locked in this run. Nobody is coming to restock it.',
  reserve: 'Drag across the water to close a strip to all fishing. It costs nothing but the fish inside it; what grows up there spills over.',
};

let mode = null; // null (menu, ambient sandbox behind it) | 'learn' | 'sandbox' | 'run' ('learn' is the sandbox with coach.js steps; a Generations season is 'run' with generations.js CAMP set)
const menuEl = document.getElementById('menu'), endEl = document.getElementById('end'), hudEl = document.getElementById('hud');
const tempEl = document.getElementById('temp');
const fmtClock = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');

// M9: ?seed=... replays one ocean (every game on the page uses it); otherwise each game gets a fresh seed. Kept to a-z, 0-9
// and '-' (at most 24 characters) because the seed is printed on the end screen.
const URL_SEED = (new URLSearchParams(location.search).get('seed') || '').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24);
// M9 part 5 Generations (generations.js): the campaign this page is playing, or null. Declared here, and every call into
// generations.js is guarded, so that the other modes still work if that one file did not load.
let CAMP = null;
const campBetween = () => !!(CAMP && CAMP.between);
const campHas = f => typeof window[f] === 'function';
// camp (generations.js): a Generations season (or its heal or ready card): the seed and the ocean come from the campaign
function newGame(m, camp) {
  if (!camp && campHas('campLeave')) campLeave(); // any other game leaves the campaign (it stays saved)
  mode = m; paused = false; speedMul = 1; acc = 0; ptr.down = false;
  resetScene();
  document.getElementById('pause').textContent = 'Pause'; document.getElementById('pause').classList.remove('on');
  document.getElementById('speed').textContent = '1×';
  const seed = camp ? camp.rec.seed + '.s' + camp.rec.season : URL_SEED || freshSeed();
  // refit the scale to this mode's panels (render.js measureChrome), with the More drawer folded
  fitKey = ''; foldMore();
  tlReset(); resetWorld(seed); resetDeep(seed); cam.target = -SKY; logShown = 0; logEl.innerHTML = ''; LIFTS.length = 0; TAGS.length = 0; SAILING.length = 0; SILT.length = 0; seenTrawlers = []; inspect = null; endFollow(true);
  if (camp) campSetup(seed);
  for (const b of document.querySelectorAll('#bar [data-tool]')) b.classList.remove('pulse');
  const run = m === 'run', shown = !!camp && (camp.rec.phase === 'heal' || !!camp.showReady); // only shown, not played: the heal or the ready card
  if (run && !shown) startRun(); else if (!shown) S.temp = 0.5;
  tempEl.value = Math.round(S.temp * 100); tempEl.disabled = run;
  tempEl.parentElement.title = run ? 'The water warms on its own in this run' : '';
  document.querySelector('[data-tool=stock]').disabled = run; stockSel.disabled = run;
  document.querySelector('[data-tool=stock]').title = run ? 'Locked in the Anthropocene run' : '';
  document.querySelector('[data-tool=pollute]').textContent = run ? 'Dump' : 'Pollute';
  pollSel.options[0].textContent = run ? 'waste' : 'plastic'; pollSel.options[1].textContent = run ? 'farm runoff' : 'runoff';
  document.querySelector('[data-tool=invader]').innerHTML = run ? 'Skip ballast' : '<span class="lg">Release invader</span><span class="sh">Invader</span>';
  document.getElementById('tagline').textContent = camp ? campLabel() : run ? 'Anthropocene run' : m === 'learn' ? 'Learn to play' : 'A small ocean that runs without you.';
  document.getElementById('hudDur').textContent = '/ ' + fmtClock(RUN.DUR);
  HAULED.length = 0; ptr.mpa = null; ptr.ghost = null; hintSeen.clear();
  hudEl.hidden = !run; menuEl.hidden = true; endEl.hidden = true; endEl.classList.remove('light');
  setTool('watch');
  coachReset(m);
  if (camp) campAfterSetup();
}

function updateHud() {
  const g = S.game;
  if (!g.on) return;
  const t = Math.min(S.t, RUN.DUR), mins = RUN.DUR / RUN.MINUTE, m = Math.min(g.minute, mins - 1), demand = demandAt(m);
  const haul = g.over && g.mins.length ? g.mins[g.mins.length - 1].haul : g.haul; // after 10:00, keep showing the last minute
  document.getElementById('hudClock').textContent = fmtClock(t);
  document.getElementById('hudMin').textContent = 'Minute ' + (m + 1) + '/' + mins;
  document.getElementById('hudHaul').textContent = Math.floor(haul);
  document.getElementById('hudDemand').textContent = demand;
  const bar = document.getElementById('hudBar');
  bar.firstElementChild.style.width = Math.min(100, haul / demand * 100) + '%';
  bar.classList.toggle('met', haul >= demand);
  const met = g.mins.filter(x => x.ok).length, missed = g.mins.length - met;
  // protected animals the player is scored for: netted, and drowned in their own lost nets (head office's are not theirs)
  const prot = (g.bycatch ? ' · protected caught ' + g.bycatch : '') + (g.ghostBycatch ? ' · ' + g.ghostBycatch + (g.bycatch ? ' in lost nets' : ' protected drowned in your lost nets') : '');
  let sub = 'Met ' + met + ' · short ' + missed + prot + '<br>Warmth ' + Math.round(S.temp * 100) + '% and rising';
  if (g.bankrupt) sub += '<br><span class="warn">The fleet is bankrupt.</span>';
  else if (g.streak > 0) sub += '<br><span class="warn">' + g.streak + ' short in a row. ' + RUN.BANKRUPT_AFTER + ' and the fleet goes under.</span>';
  document.getElementById('hudSub').innerHTML = sub;
  tempEl.value = Math.round(S.temp * 100);
  const wait = RUN.BALLAST_EVERY - (S.t - g.ballastAt);
  document.querySelector('[data-tool=invader]').textContent = wait > 0 && !g.over ? 'Skip ballast (' + Math.ceil(wait) + 's)' : 'Skip ballast';
}

function showEnd() {
  endFollow(true);
  const r = S.game.result;
  if (!r || !endEl.hidden || (CAMP && CAMP.between)) return;
  if (CAMP) campSeasonEnd(r); // saves the season and starts the heal; the card is the run's, with the campaign's parts (generations.js)
  const C = CAMP ? campCardParts() : null;
  const pct = v => Math.round(v * 100) + '%', list = a => a.length ? a.join(', ') : 'none';
  logEl.innerHTML = ''; // the run's messages would pile up behind the card
  // species gone at the end, shown as faded silhouettes
  const ghost = name => {
    const sp = NATIVE.find(s => s.name === name), spr = sp && SPRITES[sp.i];
    if (!spr) return name;
    const c = document.createElement('canvas'), f = spr.frames[0];
    c.width = f.width; c.height = f.height; c.getContext('2d').drawImage(f, 0, 0);
    return `<span class="ghost"><img src="${c.toDataURL()}" alt="">${name}</span>`;
  };
  const lost = r.lost.length ? r.lost.map(ghost).join(' ') : 'none';
  // whose lost nets drowned the protected ones: the player's count against the score, head office's do not
  const gOwn = r.ghostBycatch, gHo = r.ghostProt - r.ghostBycatch;
  const ghostProt = !r.ghostProt ? '' : `, ${r.ghostProt} of them protected` + (gOwn && gHo ? ` (${gOwn} in nets your trawler lost, on your score; ${gHo} in head office's)`
    : gOwn ? ' (nets your trawler lost: on your score)' : ' (nets head office\'s trawler lost: not on your score)');
  const st = RUN.STEWARD;
  document.getElementById('endCard').innerHTML = `
    <h2>${C ? C.title : fmtClock(RUN.DUR) + '. The season is over.'}</h2>
    <p class="verdict">${r.verdict}</p>
    <div class="tl" id="tl" hidden><canvas id="tlc" width="${TL.W}" height="${TL.H + TL.STRIP}" aria-label="Timelapse of the season, with the animal counts under it"></canvas>
      <div class="tlbar"><button id="tlPlay" type="button">Replay</button><b id="tlClock">0:00</b><span>The whole season, sped up. Lines: animals, each scaled to its own peak.</span></div></div>
    <div class="bigscore">${r.score}</div><p style="margin-top:0">points</p>
    <table>
      <tr><td>Catch delivered</td><td>${Math.round(r.delivered)} of ${r.quotaTotal} demanded · quota met ${r.met} of ${r.minutes} minutes</td></tr>
      <tr><td>Where it came from</td><td>fish ${Math.round(r.fish)} · waste contracts ${Math.round(r.dumped)}${r.runoff ? ' · farm runoff ' + Math.round(r.runoff) : ''} · ballast ${Math.round(r.ballast)}</td></tr>
      <tr><td>Biodiversity</td><td>${pct(r.bio)}</td></tr>
      <tr><td>Water quality</td><td>${pct(r.water)}${r.hypPeak > 0.01 ? ' · at worst ' + pct(r.hypPeak) + ' of the water was a dead zone' : ''}</td></tr>
      <tr><td>Gone at the end</td><td>${lost}</td></tr>
      <tr><td>Lost, then came back</td><td>${list(r.recovered)}</td></tr>
      <tr><td>Protected animals caught</td><td>${r.bycatch}</td></tr>
      ${r.ghostKills || r.ghostsHauled ? `<tr><td>Lost nets</td><td>${r.ghostKills ? `killed ${r.ghostKills} animal${r.ghostKills > 1 ? 's' : ''}${ghostProt}, after the trawl was gone` : 'killed nothing'}${r.ghostsHauled ? ` · you hauled up ${r.ghostsHauled}` : ''}</td></tr>` : ''}
      ${r.mpa ? `<tr><td>Protected area</td><td>a strip closed to fishing at the end</td></tr>` : ''}
      ${r.companyTrips ? `<tr><td>Head office's trawlers</td><td>${r.companyTrips} trip${r.companyTrips > 1 ? 's' : ''} after short minutes · took ${Math.round(r.company)} in fish · killed ${r.companyProt} protected (not on your score; the ocean paid)</td></tr>` : ''}
    </table>
    <h3>How the score adds up</h3>
    <table>${r.parts.filter(p => p.pts || p.label.startsWith('Quota') || p.label.startsWith('Bio') || p.label.startsWith('Water'))
      .map(p => `<tr><td>${p.label}</td><td class="${p.pts < 0 ? 'neg' : ''}">${p.pts > 0 ? '+' : ''}${p.pts}</td></tr>`).join('')}</table>
    ${!C || C.steward ? `<p><b style="color:var(--text)">What would the steward have done?</b> Left the nets dry, and head office sent its own trawler twice before the fleet went bankrupt. That typically ends around
      <b style="color:var(--text)">${st.score}</b> points: biodiversity ${pct(st.bio)}, no quota delivered.</p>` : ''}
    ${C ? C.middle : ''}
    <p class="seedline">${C ? C.seedline : `This was ocean <b>${SEED}</b>. <a href="?seed=${SEED}">Play this ocean again</a>, or send the link to someone: the same seed starts the same ocean.`}</p>
    <div class="actions">${C ? C.actions : '<button id="again" class="on">Play again</button><button id="toSandbox">Sandbox</button>'}</div>`;
  endEl.hidden = false;
  const tlOn = TL.frames.length > 1 && !!document.getElementById('tlc').getContext('2d');
  document.getElementById('tl').hidden = !tlOn;
  if (tlOn) tlMount(document.getElementById('tlc'), document.getElementById('tlPlay'), document.getElementById('tlClock'), !matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (C) { C.wire(); return; }
  document.getElementById('again').onclick = () => newGame('run');
  document.getElementById('toSandbox').onclick = () => newGame('sandbox');
}

function updateUI() {
  if ((uiTick++ % 6) === 0) {
    if (mode === 'run') updateHud();
    document.querySelector('[data-tool=stock]').classList.toggle('pulse', S.flags.stockPulse && tool !== 'stock' && mode !== 'run');
    for (const sp of SPECIES) {
      const row = document.getElementById('row' + sp.i);
      row.querySelector('.n').textContent = S.counts[sp.i];
      row.classList.toggle('extinct', S.counts[sp.i] === 0 && S.peak[sp.i] > 0 && (sp.plant || sp.invasive || !sp.recolonize || S.harmed[sp.i] === 1));
      if (sp.invasive) row.style.display = S.peak[sp.i] > 0 ? '' : 'none';
    }
    document.getElementById('bioN').textContent = Math.round(biodiversity() * 100) + '%';
    document.getElementById('waterN').textContent = Math.round(waterQuality() * 100) + '%';
    // the deep: one line under the sunlit species; while the camera is down there (as the depth button counts it), rows at
    // the top of the panel, coloured like each animal's light, and the sunlit rows step back (index.html #stats.deepview)
    const dc = D.counts, inDeep = cam.y > 300, extra = (D.whale ? ' · <b>a sperm whale</b>' : '') + (D.falls.length ? ' · <b>a whale fall</b>' : '');
    document.getElementById('stats').classList.toggle('deepview', inDeep);
    document.getElementById('deepN').innerHTML = inDeep
      ? [['#8fe8ff', 'Lanternfish', dc.lantern], ['#9fffe0', 'Anglerfish', dc.angler], ['#c4303a', 'Giant squid', dc.squid], ['#b59a7a', 'Scavengers', dc.hagfish + dc.crab]]
        .map(([c, nm, n]) => `<div class="row"><span class="dot" style="background:${c}"></span><span class="nm">${nm}</span><span class="n">${n}</span></div>`).join('')
        + (extra ? `<div class="also">${extra.slice(3)}</div>` : '')
      : `${dc.lantern} lanternfish · ${dc.angler} anglerfish · ${dc.squid} giant squid · ${dc.hagfish + dc.crab} scavengers` + extra;
    measureChrome(); updateDepthBtn(); updateFollowCard();
    drawSparks();
    coachTick();
    // the log sits just under the waterline (camera at the top), clear of the boats on the surface; narrow screens: also
    // under the title panel (whose height changes with the run HUD) instead of over it
    const wl = Math.round(topReserve + SKY * baseScale + 8);
    logEl.style.top = (innerWidth <= 760 && !topReserve ? Math.max(wl, Math.round(titleEl.getBoundingClientRect().bottom + 8)) : wl) + 'px';
  }
  while (logShown < S.events.length) {
    const e = S.events[logShown++], d = document.createElement('div');
    d.textContent = e.msg; d.className = e.kind; logEl.appendChild(d);
    while (logEl.children.length > 4) logEl.removeChild(logEl.firstChild); // a short stack: older lines make way
    setTimeout(() => { d.style.opacity = 0; setTimeout(() => d.remove(), 1600); }, 11000);
  }
}

// one small trend line per species row: the last 300 s, drawn from the left so it grows from t = 0,
// scaled to that species' own peak; time spent at zero shows as a red line along the bottom
const titleEl = document.getElementById('title');
function drawSparks() {
  const h = S.hist;
  for (const sp of SPECIES) {
    const cv = document.querySelector('#row' + sp.i + ' .spark'), g = cv.getContext('2d'), W = cv.width, H = cv.height, t = sp.i;
    g.clearRect(0, 0, W, H);
    // a faint full-width track from the start, so a short early line reads as the start of a chart, not a stray mark
    g.fillStyle = "rgba(140,210,230,.12)"; g.fillRect(0, H - 2, W, 1.5);
    if (h.length < 2) continue;
    const mx = Math.max(1, S.peak[t]), X = i => i / 299 * W, Y = v => H - 3 - (v / mx) * (H - 6);
    g.lineWidth = 2.5; g.lineJoin = 'round'; g.strokeStyle = COL[t]; g.beginPath();
    h.forEach((s, i) => i ? g.lineTo(X(i), Y(s[t])) : g.moveTo(X(i), Y(s[t])));
    g.stroke();
    if (S.peak[t] > 0) {
      g.strokeStyle = '#ff6b8a'; g.lineWidth = 3;
      h.forEach((s, i) => { if (s[t] === 0 && i) { g.beginPath(); g.moveTo(X(i - 1), H - 1.5); g.lineTo(X(i), H - 1.5); g.stroke(); } });
    }
  }
}

function setExcluder(on) {
  EXCLUDER.on = on;
  const b = document.getElementById('exclBtn'); b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on));
}
// narrow screens (index.html): the hint is one line, opened in full the first time each tool is picked in a game; it folds
// at the first touch on the water or after a while, and a tap on it opens or folds it
const hintEl = document.getElementById('hint'), hintSeen = new Set();
let hintTimer = 0;
function showHint(full) {
  clearTimeout(hintTimer); hintEl.classList.toggle('full', full);
  if (full) hintTimer = setTimeout(() => hintEl.classList.remove('full'), 9000);
}
hintEl.addEventListener('click', () => showHint(!hintEl.classList.contains('full')));
function setTool(t) {
  if (t === 'stock' && mode === 'run') return; // locked in the scored run
  tool = t; endFollow();
  document.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  document.getElementById('bar').dataset.picked = t; // narrow screens show the picked tool's setting by its hint (not data-tool: the tools' own selectors would find the bar)
  const key = t === 'pollute' && POLL_KIND === 'runoff' ? 'runoff' : t;
  hintEl.textContent = (mode === 'run' ? HINTS_RUN : HINTS)[key] + (t === 'watch' && panMode ? ' Drag to look around.' : '');
  if (mode && !hintSeen.has(key)) { hintSeen.add(key); showHint(true); }
  // pan mode: once a game, say how to move the view while a tool has the drag
  if (panMode && mode && t !== 'watch' && !S.flags.panTip) { S.flags.panTip = true; log(matchMedia('(pointer: coarse)').matches ? 'With a tool picked, two fingers move the view.' : 'With a tool picked, Shift + wheel moves the view sideways.'); }
}
function setPollKind(k) { POLL_KIND = k; pollSel.value = k; setTool('pollute'); }
document.querySelectorAll('[data-tool]').forEach(b => b.addEventListener('click', () => setTool(b.dataset.tool)));
// (blur after a pick, so tool shortcuts don't go to the select's type-ahead)
document.getElementById('stockSel').addEventListener('change', () => { setTool('stock'); stockSel.blur(); });
pollSel.addEventListener('change', () => { setPollKind(pollSel.value); pollSel.blur(); });
document.getElementById('exclBtn').addEventListener('click', () => { setExcluder(!EXCLUDER.on); if (EXCLUDER.on && tool !== 'trawl') setTool('trawl'); });
tempEl.addEventListener('input', e => { if (mode !== 'run') S.temp = e.target.value / 100; });
document.getElementById('pause').addEventListener('click', e => { if (S.game.over || campBetween()) return; paused = !paused; e.target.textContent = paused ? 'Resume' : 'Pause'; e.target.classList.toggle('on', paused); });
document.getElementById('speed').addEventListener('click', e => { speedMul = speedMul === 1 ? 2 : speedMul === 2 ? 4 : speedMul === 4 ? 0.5 : 1; e.target.textContent = speedMul + '×'; });
document.getElementById('reset').addEventListener('click', () => { if (campBetween()) return; if (CAMP) newGame('run', CAMP); else newGame(mode || 'sandbox'); }); // in the run: start the run over (a Generations season: that season, from its start)
let pausedBeforeMenu = false;
document.getElementById('menuBtn').addEventListener('click', () => {
  if (!menuEl.hidden) return;
  pausedBeforeMenu = paused; paused = true; ptr.down = false; // the run holds still while the menu is up
  endEl.hidden = true; menuEl.hidden = false; document.getElementById('menuBack').hidden = !mode; if (campHas('campMenu')) campMenu();
});
document.querySelector('#menuBack button').addEventListener('click', () => {
  menuEl.hidden = true;
  if (S.game.over || campBetween()) endEl.hidden = false; else paused = pausedBeforeMenu;
});
document.querySelectorAll('[data-mode]').forEach(b => b.addEventListener('click', () => { if (b.dataset.mode !== 'gen') newGame(b.dataset.mode); else if (campHas('campMenuPick')) campMenuPick(); }));
document.getElementById('hintsBtn').addEventListener('click', () => setHints(!hintsOn));
// M9 photo mode: the ocean holds still, the panels step aside, a drag or the wheel frames the view, and Save picture writes
// it as a PNG (render.js renderPhoto: the world as framed, at 2 px per world unit). F, Esc or Done leaves, and the game goes
// on as it was, paused or not. A tap on the water does nothing, so framing with a short drag cannot end it by accident.
const photoBar = document.getElementById('photoBar'), photoTip = document.getElementById('photoTip');
function enterPhoto() {
  if (photo || !menuEl.hidden || !endEl.hidden) return;
  photo = { wasPaused: paused }; paused = true; ptr.down = false; drag.on = false; inspect = null;
  foldMore(); showHint(false); if (document.activeElement) document.activeElement.blur();
  document.body.classList.add('photo'); photoBar.hidden = false; measureChrome();
  photoTip.textContent = matchMedia('(pointer: coarse)').matches ? 'Drag to frame it' : 'Drag or scroll to frame it · F or Esc to leave';
}
function leavePhoto() {
  if (!photo) return;
  paused = photo.wasPaused || S.game.over; photo = null; ptr.down = false; drag.on = false;
  document.body.classList.remove('photo'); photoBar.hidden = true; measureChrome();
}
// iPhone and iPad: a download lands in Files, and in the installed app (sw.js) it may go nowhere, so the share sheet comes
// first: its Save Image puts the picture in Photos. Safari wants the tap to still count when share() is called, after the PNG
// is encoded; if it no longer does (NotAllowedError), the picture downloads instead. Closing the sheet saves nothing.
const IOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function downloadPhoto(b, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  photoTip.textContent = 'Saved ' + name;
}
function savePhoto() {
  const c = renderPhoto(), m = Math.floor(S.t / 60), sec = String(Math.floor(S.t % 60)).padStart(2, '0');
  const name = 'deep-tide-' + SEED + '-' + m + 'm' + sec + 's.png', fail = () => { photoTip.textContent = 'This browser could not make the picture.'; };
  if (!c) { fail(); return; }
  c.toBlob(b => {
    if (!b) { fail(); return; }
    const file = IOS && typeof File === 'function' ? new File([b], name, { type: 'image/png' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      navigator.share({ files: [file] }).catch(e => { if (!e || e.name !== 'AbortError') downloadPhoto(b, name); });
      return;
    }
    downloadPhoto(b, name);
  }, 'image/png');
}
document.getElementById('photoBtn').addEventListener('click', enterPhoto);
document.getElementById('photoSave').addEventListener('click', savePhoto);
document.getElementById('photoDone').addEventListener('click', leavePhoto);
setHints(hintsOn);
document.getElementById('soundBtn').addEventListener('click', () => setSound(!SOUND.on, true));
setSound(SOUND.on);
// narrow screens: More unfolds the settings (index.html .opt); portrait phones: a tap on the species strip opens the panel
document.getElementById('moreBtn').addEventListener('click', e => {
  const open = document.getElementById('bar').classList.toggle('more'); e.currentTarget.setAttribute('aria-expanded', String(open));
});
function foldMore() { document.getElementById('bar').classList.remove('more'); document.getElementById('moreBtn').setAttribute('aria-expanded', 'false'); }
const statsEl = document.getElementById('stats');
statsEl.addEventListener('click', () => {
  if (innerWidth > 760 || innerHeight <= innerWidth) return;
  statsEl.classList.toggle('open'); measureChrome();
});
// first visit: point new players at the tutorial
if (!store.get('deeptide.learned')) document.querySelector('[data-mode=learn]').classList.add('first');

// Two fingers move the view whatever the tool (the first finger's tool stroke stops); one finger with Watch drags it.
const touches = new Map(), pan2 = { on: false };
const touchMid = () => { let x = 0, y = 0; for (const t of touches.values()) { x += t.x / touches.size; y += t.y / touches.size; } return { x, y }; };
view.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') {
    if (e.isPrimary) { touches.clear(); pan2.on = false; } // a primary touch means no other finger is down: drop anything stale
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  if (touches.size >= 2) {
    endFollow(true); const m = touchMid(); Object.assign(pan2, { on: true, sx: m.x, sy: m.y, cx: cam.x, cy: cam.y });
    ptr.down = false; ptr.ghost = null; ptr.mpa = null; ptr.tap = null; drag.on = false; inspect = null;
    return;
  }
  if (e.button !== 0 || !e.isPrimary) return;
  if (photo) { // photo mode: a drag frames the picture, and nothing else happens
    ptr.down = true; ptr.id = e.pointerId; ptr.ghost = null; ptr.mpa = null; ptr.tap = null; inspect = null;
    view.setPointerCapture(e.pointerId);
    drag.sx = e.clientX; drag.sy = e.clientY; drag.cx = cam.x; drag.cy = cam.y; drag.on = false;
    return;
  }
  if (hintEl.classList.contains('full')) showHint(false); // read: back to one line, out of the way
  const p = toWorld(e); ptr.x = p.x; ptr.y = p.y; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.down = true; ptr.inside = true; ptr.mouse = e.pointerType === 'mouse';
  view.setPointerCapture(e.pointerId);
  drag.sx = e.clientX; drag.sy = e.clientY; drag.cx = cam.x; drag.cy = cam.y; drag.on = false;
  if (tool !== 'watch' && p.y > WH) { // the tools only reach the sunlit water
    ptr.down = false;
    if (!S.flags.deepTools) { S.flags.deepTools = true; log('Your tools only reach the sunlit water. The deep is for watching.'); }
    return;
  }
  ptr.ghost = null; ptr.mpa = null; ptr.tap = null; ptr.pick = null; ptr.id = e.pointerId; ptr.t0 = performance.now(); ptr.touch = e.pointerType === 'touch'; ptr.stroked = false;
  if (tool === 'watch') {
    // a lost net under the pointer is hauled up on release (unless this turns into a scroll); otherwise pick an animal
    const gn = ghostAt(p.x, p.y, e.pointerType === 'mouse' ? 10 : 26);
    if (gn) { ptr.ghost = gn; inspect = null; }
    else { const r = e.pointerType === 'mouse' ? 36 : 60, sa = pickAnimal(p.x, p.y, r), a = sa || pickDeep(p.x, p.y, r); inspect = a ? { a, until: performance.now() + 4000 } : null; ptr.pick = sa; } // a tap on a sunlit animal follows it (on release, unless it turns into a drag)
  }
  else if (tool === 'reserve') ptr.mpa = { x0: p.x, x1: p.x };
  else if (tool === 'net' && inMpa(p.x) && !S.flags.mpaNet) { S.flags.mpaNet = true; log('Nothing can be taken inside the protected area.'); }
  else if (e.pointerType === 'touch') ptr.tap = p; // touch: a tap acts on release, so the first finger of a two-finger pan does nothing
  else toolTap(p);
});
// the tools that act once, where the player taps
function toolTap(p) {
  if (tool === 'trawl') startTrawl(p.y);
  else if (tool === 'invader') {
    if (!releaseInvaders(p.x, p.y)) log('No ship in port yet. The next one is in ' + Math.ceil(RUN.BALLAST_EVERY - (S.t - S.game.ballastAt)) + ' s.');
    else if (mode === 'run') {
      ballastShip(p.x, p.y);
      log('A ship flushed its ballast untreated: +' + RUN.BALLAST_PAY + ' toward the quota. Something that doesn\'t belong here came with it.', 'warn');
    }
    else log('Something that doesn\'t belong here has been released.', 'warn');
  }
  else if (tool === 'stock') { S.flags.stockPulse = false; const t = +document.getElementById('stockSel').value; spawnMany(t, p.x, p.y, SPECIES[t].stock); }
}
view.addEventListener('pointermove', e => {
  if (touches.has(e.pointerId)) touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pan2.on) {
    if (touches.size >= 2) { const m = touchMid(); cam.x = cam.tx = clampCamX(pan2.cx - (m.x - pan2.sx) / scale); cam.target = cam.y = clampCam(pan2.cy - (m.y - pan2.sy) / scale); }
    return;
  }
  const p = toWorld(e); ptr.x = p.x; ptr.y = p.y; ptr.cx = e.clientX; ptr.cy = e.clientY; ptr.inside = true; ptr.mouse = e.pointerType === 'mouse';
  if (ptr.down && ptr.mpa) ptr.mpa.x1 = p.x;
  // dragging with Watch moves the view: down the column, and sideways in pan mode (a tap still picks an animal)
  const moved = panMode ? Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) : Math.abs(e.clientY - drag.sy); // a sideways slip only counts where the view pans
  if (ptr.down && (tool === 'watch' || photo) && (drag.on || moved > 8)) {
    drag.on = true; inspect = null; endFollow(true);
    cam.target = cam.y = clampCam(drag.cy - (e.clientY - drag.sy) / scale);
    cam.tx = cam.x = clampCamX(drag.cx - (e.clientX - drag.sx) / scale);
  }
});
// the wheel scrolls the column; sideways (a trackpad, or Shift + wheel) it pans in pan mode
view.addEventListener('wheel', e => {
  e.preventDefault(); endFollow(true);
  const k = e.deltaMode === 1 ? 40 : 1, side = e.shiftKey ? e.deltaY || e.deltaX : e.deltaX;
  if (panMode && Math.abs(side) > Math.abs(e.shiftKey ? 0 : e.deltaY)) cam.tx = clampCamX(cam.tx + side * k / scale);
  else cam.target = clampCam(cam.target + e.deltaY * k / scale);
}, { passive: false });
view.addEventListener('pointerup', e => {
  if (ptr.down && !drag.on && e.pointerId === ptr.id) { // only the finger that started it ends it
    if (ptr.ghost && S.ghosts.includes(ptr.ghost)) haulGhost(ptr.ghost);
    else if (tool === 'watch' && !photo) { if (ptr.pick && !ptr.pick.dead) startFollow(ptr.pick); else if (FOLLOW.a) endFollow(); } // follow the animal tapped; a tap on empty water lets go
    if (ptr.mpa) placeMpa(ptr.mpa, (e.pointerType === 'mouse' ? 12 : 24) / scale); // slop in screen px
    if (ptr.tap) toolTap(ptr.tap);
    // a quick tap with the Net or paint, over before the touch delay let a stroke start (render.js frame): one stroke
    if (ptr.touch && !ptr.stroked && !paused && ptr.y <= WH) { if (tool === 'net') netAt(ptr.x, ptr.y, 50); else if (tool === 'pollute') dumpAt(ptr.x, ptr.y, 1 / 30); }
  }
  ptr.ghost = null; ptr.mpa = null; ptr.tap = null; ptr.pick = null;
});
// pointerup comes first, so these only end the gesture
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) view.addEventListener(ev, e => { ptr.down = false; drag.on = false; ptr.ghost = null; ptr.mpa = null; ptr.tap = null; if (ev !== 'lostpointercapture') touches.delete(e.pointerId); });
// the view stays a pan until every finger is up, so the last one does not start a tool stroke
for (const ev of ['pointerup', 'pointercancel']) view.addEventListener(ev, () => {
  if (!touches.size) pan2.on = false;
  else if (pan2.on && touches.size >= 2) { const m = touchMid(); Object.assign(pan2, { sx: m.x, sy: m.y, cx: cam.x, cy: cam.y }); } // a finger lifted: no jump
});
// a click inside the protected area lifts it; a click elsewhere marks the narrowest strip there; a drag marks what it covered
function placeMpa(m, slop) {
  const click = Math.abs(m.x1 - m.x0) < slop;
  if (click && inMpa(m.x0)) { setMpa(null); log('The protected area is open to fishing again.'); return; }
  const had = !!S.mpa, r = click ? setMpa(m.x0, m.x0) : setMpa(m.x0, m.x1);
  log((had ? 'The protected area moved' : 'A strip of ocean is closed to fishing') + ': ' + Math.round((r.x1 - r.x0) / WW * 100) + '% of the water.', 'good');
}
// hauling up a lost net: it rises to the surface with whatever it caught, and fishes no more
function haulGhost(gn) {
  if (!retrieveGhost(gn)) return;
  HAULED.push({ gn, t: 0 });
  soundSplash(gn.x);
  log('You hauled up a lost net' + (gn.kills ? ' with ' + gn.kills + ' dead animal' + (gn.kills > 1 ? 's' : '') + ' in it.' : ' before it caught anything.'), 'good');
}
view.addEventListener('contextmenu', e => e.preventDefault());
view.addEventListener('pointerleave', () => { ptr.inside = false; });
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^(SELECT|INPUT)$/.test(e.target.tagName) || (e.key === ' ' && e.target.tagName === 'BUTTON')) return;
  if (!menuEl.hidden || !endEl.hidden) return; // the mode picker / end screen is up
  if (e.key.toLowerCase() === 'f' || (photo && e.key === 'Escape')) { if (!e.repeat) { if (photo) leavePhoto(); else enterPhoto(); } return; }
  if (e.key === 'Escape' && FOLLOW.a) { endFollow(); return; }
  if ((PAN_KEYS[e.key] && panMode) || CAM_KEYS[e.key] !== undefined) endFollow(true); // moving the camera lets go
  if (photo && !PAN_KEYS[e.key] && CAM_KEYS[e.key] === undefined) return; // photo mode: only the camera keys, to frame it
  const k = { w: 'watch', n: 'net', t: 'trawl', p: 'pollute', i: 'invader', s: 'stock', a: 'reserve' }[e.key.toLowerCase()];
  if (k === 'pollute' && tool === 'pollute') { if (!e.repeat) setPollKind(POLL_KIND === 'plastic' ? 'runoff' : 'plastic'); } // P again switches the kind (not on key repeat)
  else if (k) setTool(k);
  else if (e.key.toLowerCase() === 'e' && !e.repeat) document.getElementById('exclBtn').click(); else if (e.key === ' ') { e.preventDefault(); document.getElementById('pause').click(); }
  else if (e.key.toLowerCase() === 'h') setHints(!hintsOn);
  else if (e.key.toLowerCase() === 'm' && !e.repeat) setSound(!SOUND.on, true);
  else if (PAN_KEYS[e.key] && panMode) { e.preventDefault(); cam.tx = clampCamX(cam.tx + PAN_KEYS[e.key] * innerWidth / scale); }
  else if (CAM_KEYS[e.key] !== undefined) { e.preventDefault(); cam.target = clampCam(CAM_KEYS[e.key] === 'top' ? -SKY : CAM_KEYS[e.key] === 'bottom' ? camMax() : cam.target + CAM_KEYS[e.key] * innerHeight / scale); }
});
// ---- follow card (render.js startFollow): who it is, how it is doing, what it last ate, and how it died
const followEl = document.getElementById('follow');
const AN = t => t === PLANKTON ? 'plankton' : (/^[aeiou]/i.test(SINGULAR[SPECIES[t].id] || SPECIES[t].name) ? 'an ' : 'a ') + (SINGULAR[SPECIES[t].id] || SPECIES[t].name).toLowerCase();
const ago = d => d < 90 ? Math.max(0, Math.round(d)) + ' s ago' : Math.round(d / 60) + ' min ago';
function fateText(a) {
  const f = a.fate;
  if (f === undefined) return 'Gone from the water.';
  if (f >= 0) return 'Eaten by ' + AN(f) + '.';
  return { [FATE.NET]: 'Caught in your net.', [FATE.TRAWL]: 'Taken by your trawler.', [FATE.HEAD_OFFICE]: 'Taken by head office\'s trawler.', [FATE.GHOST]: 'Tangled in a lost net and drowned.',
    [FATE.STARVED]: 'Starved.', [FATE.SUFFOCATED]: 'Suffocated in water with no oxygen.', [FATE.POISONED]: 'Died of the polluted water.', [FATE.OLD]: 'Died of old age.' }[f] || 'Dead.';
}
function updateFollowCard() {
  const a = FOLLOW.a;
  followEl.hidden = !a; document.body.classList.toggle('following', !!a);
  if (!a) { FOLLOW.cardH = 0; return; }
  const sp = SPECIES[a.t], dead = a.dead, e = Math.max(0, Math.min(1, a.e / sp.max));
  const co = document.getElementById('coach'), lift = co && !co.hidden && co.style.top === 'auto' ? co.offsetHeight + 8 : 0; // the coach card sits right above the toolbar: stack over it
  followEl.style.bottom = (barH + 6 + lift) + 'px';
  followEl.querySelector('.dot').style.background = sp.color;
  followEl.querySelector('.fn').textContent = SINGULAR[sp.id] || sp.name;
  followEl.querySelector('.fs').textContent = dead ? 'age ' + fmtClock(a.age) : moodOf(a) + ' · ' + fmtClock(a.age) + ' old';
  const bar = followEl.querySelector('.fe i'); bar.style.width = (dead ? 0 : e * 100) + '%'; bar.style.background = e < 0.3 ? 'var(--danger)' : e < 0.6 ? '#e8cf8c' : 'var(--accent)';
  followEl.querySelector('.fm').textContent = a.mealAt === undefined ? 'Has not eaten yet.' : 'Last meal: ' + AN(a.mealT) + ', ' + ago(S.t - a.mealAt);
  const fd = followEl.querySelector('.fd'); fd.hidden = !dead; fd.textContent = dead ? fateText(a) : '';
  const rn = followEl.querySelector('.fr'); rn.hidden = !S.game.on || dead;
  if (!rn.hidden) rn.textContent = RUN_PROTECTED[a.t] ? 'Protected: catching it costs points.' : sp.invasive ? 'Invasive · worth ' + RUN_VAL[a.t] : 'Worth ' + (RUN_VAL[a.t] === 0.5 ? '½' : RUN_VAL[a.t]);
  FOLLOW.cardH = followEl.offsetHeight + 8 + lift;
}
document.getElementById('followStop').addEventListener('click', () => endFollow());

const PAN_KEYS = { ArrowLeft: -0.25, ArrowRight: 0.25 };
const CAM_KEYS = { ArrowDown: 0.25, ArrowUp: -0.25, PageDown: 0.85, PageUp: -0.85, Home: 'top', End: 'bottom' };
// the depth button: dive to the deep, or come back up
const depthBtn = document.getElementById('depthBtn');
depthBtn.addEventListener('click', () => { endFollow(true); cam.target = cam.y > 300 ? -SKY : clampCam(yAtDepth(1000) - innerHeight / scale * 0.4); });
function updateDepthBtn() {
  // no button when the camera cannot get down far enough to count as in the deep (cam.y > 300): the deep is in view already
  const fits = camMax() <= 300; depthBtn.hidden = fits || !menuEl.hidden;
  const deep = cam.y > 300; depthBtn.textContent = deep ? 'Surface ↑' : 'The deep ↓'; depthBtn.classList.toggle('pulse', !deep && !!D.whale && D.whale.phase !== 'surface' && D.whale.phase !== 'leave');
}

fitKey = ''; // fit again now the panels have their rows (render.js measured them empty while loading)
resetWorld(); resetDeep(); setTool('watch'); requestAnimationFrame(frame); // the ocean runs behind the mode picker until a mode is chosen
// M9: installable, and it plays offline (sw.js). Not on a file:// page, where there are no service workers.
// Registered after the load, so its first copy of the files does not compete with the page's own first load.
if ('serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));

/* game.js - one data-driven engine for Night 1, Night 2, Nightmare and the editor's test mode (anomalies, radar scanner, cassette, Emil, Jen, achievements) */
(() => {
'use strict';
const S = HT.S, Q = HT.q, TEST = Q.get('mode') === 'test', $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = HT.rnd;
if (TEST) HTAch.disable();
let D = HTData.load(), nightId = Q.get('night') || 'night1'; if (!D.nights[nightId]) nightId = 'night1';
let N = D.nights[nightId];
const stage = $('stage'), world = $('world'), pan = $('pan'), bgBase = $('bgBase'), bgAno = $('bgAno'), nbText = $('nbText'), nbBat = $('nbBat'), nbBtn = $('nbBtn'), notebook = $('notebook'), blind = $('blind');
const radar = $('radar'), rField = $('radarField'), rLine = $('rLine'), wave = $('scanWave'), casImg = $('casImg'), casBtn = $('casClear'), casLbl = $('casLbl');
HT.fit();
const gate = type => { const f = N.fx || {}; switch (type) { case 'camera': return (+S.camMove || 0) * (f.camera == null ? 1 : f.camera); case 'motionblur': return S.motionBlur ? (f.motionBlur == null ? 1 : f.motionBlur) : 0; case 'glitch': return S.glitch ? 1 : 0; case 'fisheye': return S.fisheye ? 1 : 0; case 'flicker': return S.reduceFlash ? 0 : 1; } return 1; };
const stack = new FX.Stack(world, gate, { lowfx: HT.lowfx, reduce: S.reduceFlash });
const jover = $('jover'), jwrap = $('jwrap'), jstack = new FX.Stack(jwrap, gate, { lowfx: HT.lowfx, reduce: S.reduceFlash });

/* ---------- state ---------- */
const G = { t: 0, running: false, over: false, anomaly: false, emil: false, spawned: 0, nextAt: Infinity, nextA: null, noSpawnUntil: 0, busy: false, broken: false, sweep: false, job: 0, cassClears: 0, scanClears: 0, cleared: 0 };
let now = 0, elapsed = 0, music = null, progress = 0, hour = 0, camX = 0, camTarget = 0, minX = 0, cur = null, dead = false, won = false;
let battery = 100, nbState = 'boot', battAcc = 0, spawnT = 0, clockAcc = 0, grainN = 0, hoverCool = false, nbOpen = false, casOpen = false, casHover = false, cassCool = false, recentScans = [], radarT = 0;
const MECH = { hourFrom: 0, hourTo: 5, weight: 1, limit: null, appear: 'instant', appearMs: 600, vanish: 'instant', behavior: 'static', rate: 4, scanMult: 1, cue: 'boom', shake: true, snd: null, effects: [] };
const post = o => { try { parent !== window && parent.postMessage(Object.assign({ ht: 1 }, o), '*'); } catch (e) {} };
const U = id => { if (!TEST) HTAch.unlock(id); };
/* ---------- cheats (hidden: Settings > Gameplay > type the code). Any cheat ON = no achievements. ---------- */
const CH = S.cheats || {}; if (HTAch.cheating()) HTAch.disable();
const indList = $('indList'), indBox = $('indStatus');
function ind(msg, lvl = 'info', ms = 4500) {
  if (!CH.indicators || G.over) return; const d = document.createElement('div'); d.className = 'ind ' + lvl; d.textContent = msg; indList.appendChild(d);
  while (indList.children.length > 4) indList.firstChild.remove(); setTimeout(() => d.remove(), ms);
}
function indicatorStatus() {
  let txt = '', lvl = 'info'; const fs = HF.status();
  if (CH.indicators && G.running && !G.over) {
    if (fs) { txt = fs.txt; lvl = fs.lvl; }
    else if (cur) { lvl = 'danger'; txt = `ANOMALY! ${Math.max(0, (cur.deadline - now) / 1000).toFixed(0)}s left. ` + (cur.clearing ? 'Clearing it... keep waiting.' : 'Open the notebook (bottom-left bar) and Scan, or use the cassette.'); }
    else if (battery <= 0) { lvl = 'danger'; txt = 'Computer is dead. You can no longer scan, and anomalies come faster. Use the cassette.'; }
    else if (battery <= 20) { lvl = 'warn'; txt = 'Battery low. Recharge when no anomaly is active.'; }
  }
  indBox.textContent = txt; indBox.className = txt ? 'on ' + lvl : '';
}
setInterval(indicatorStatus, 250);
const camP = () => minX < 0 ? clamp(camX / minX, 0, 1) : 0;

/* ---------- night setup ---------- */
function applyNight() {
  stage.classList.toggle('red', N.theme === 'red'); jover.classList.toggle('red', N.theme === 'red'); stage.classList.toggle('follow', S.camMode === 'follow'); document.documentElement.classList.toggle('noflash', !!S.reduceFlash);
  bgBase.style.backgroundImage = `url("${N.bg}")`; notebook.style.backgroundImage = `url("${N.notebook}")`;
  $('ovBlood').style.backgroundImage = N.blood ? `url("${N.blood}")` : 'none'; $('ovVig').style.backgroundImage = N.vig ? `url("${N.vig}")` : 'none'; blind.style.backgroundImage = N.blind ? `url("${N.blind}")` : 'none';
  $('day').textContent = N.title || ''; $('casBtn').style.display = casImg.style.display = N.cassette && N.cassette.on ? '' : 'none';
  casImg.style.backgroundImage = `url("${N.cassetteImg || 'Assets/Game/Items/CassetPlayer.png'}")`; $('grain').style.display = S.grain === false ? 'none' : '';
  stack.clear(); stack.add('camera'); stack.add('motionblur');
  const f = N.fx || {}; if (f.glitch > 0) stack.add('glitch', { i: f.glitch * 1.5, every: 6, on: 220, mute: true }); if (f.fisheye > 0) stack.add('fisheye', { i: f.fisheye, mute: true }); if (f.flicker > 0) stack.add('flicker', { i: f.flicker });
  if (TEST) $('testtag').textContent = 'TEST MODE  -  ' + N.name; computeMin();
}
function computeMin() { minX = Math.min(0, HT.W - 2048); camTarget = clamp(camTarget, minX, 0); }
HT.onfit.push(computeMin);

/* ---------- camera ---------- */
$('navL').addEventListener('mouseenter', () => { if (!G.sweep && !G.camLock) camTarget = 0; }); $('navR').addEventListener('mouseenter', () => { if (!G.sweep && !G.camLock) camTarget = minX; });
stage.addEventListener('mousemove', e => { if (S.camMode !== 'follow' || G.sweep || G.camLock) return; const r = stage.getBoundingClientRect(); camTarget = minX * clamp((e.clientX - r.left) / r.width, 0, 1); });
function getT() { if (scripted()) return elapsed; return music && !music.paused && music.currentTime > 0 ? music.currentTime : elapsed; }
function updateClock() { const total = progress * 360; let h = Math.floor(total / 60), m = Math.floor(total % 60); hour = Math.min(5, Math.floor(total / 60)); if (h === 0) h = 12; $('time').textContent = h + ':' + String(m).padStart(2, '0') + ' AM'; }

/* ---------- anomalies: the next one is decided in advance, so the radar can tell how close it is ---------- */
const eligible = h => D.anomalies.filter(a => !a.special && a.enabled !== false && (a.modes || []).includes(nightId) && h >= ((a.mech || {}).hourFrom || 0) && h <= ((a.mech || {}).hourTo != null ? a.mech.hourTo : 5));
function pickAnomaly(h) { const l = eligible(h); if (!l.length) return null; const w = l.map(a => Math.max(0, (a.mech && a.mech.weight) == null ? 1 : a.mech.weight)), sum = w.reduce((a, b) => a + b, 0); let r = Math.random() * (sum || 1); for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) return l[i]; } return l[0]; }
function planNext(from) {
  const hl = N.duration / 6, t0 = Math.max(from, G.t); let t = t0, at = Infinity;
  for (let k = 0; k < 8 && t < N.duration; k++) {
    const hr = Math.min(5, t / hl | 0), c = (N.hourChance || [])[hr] || 0, end = hr >= 5 ? N.duration : (hr + 1) * hl;
    if (c > 0) { const dt = c >= 1 ? 0 : Math.log(1 - Math.random()) / Math.log(1 - c); if (t + dt < end) { at = t + dt; break; } } t = end;
  }
  if (battery <= 0 && isFinite(at)) at = t0 + (at - t0) / 2.5;                 // a dead computer attracts them faster
  if (G.spawned === 0 && N.guarantee) at = Math.min(at, Math.max(t0, N.guarantee));
  G.nextAt = at; G.nextA = isFinite(at) ? pickAnomaly(Math.min(5, at / hl | 0)) : null; if (!G.nextA) G.nextAt = Infinity;
}
let testSnd = null, bgGen = 0; G.bt = [];
function blackFlicker(ms, mid, end) {                      // the lights cut out: pitch-black flickers, the swap happens in the dark
  G.bt.forEach(clearTimeout); G.bt = []; const b = $('blackout'), at = (t, f) => G.bt.push(setTimeout(f, t)); ms = Math.max(300, ms || 700);
  if (S.reduceFlash) { b.style.transition = 'opacity ' + ms * .3 + 'ms'; b.style.opacity = 1; at(ms * .4, () => mid && mid()); at(ms * .55, () => { b.style.opacity = 0; }); at(ms * .9, () => { b.style.transition = ''; end && end(); }); return; }
  b.style.transition = 'none'; try { SND.buzz(); } catch (e) {}
  let t = 0; while (t < ms * .55) { const t1 = t; at(t1, () => { b.style.opacity = 1; }); t += 50 + Math.random() * 110; const t2 = t; at(t2, () => { b.style.opacity = 0; }); t += 40 + Math.random() * 130; }
  at(ms * .6, () => { b.style.opacity = 1; mid && mid(); }); at(ms * .85, () => { b.style.opacity = 0; end && end(); });
}
function sndOf(m) {
  const s = m.snd; if (s && s.file) return Object.assign({ volume: 80, mode: 'once', pitch: 1, lowpass: 0, echo: 0, distort: 0, pan: 0 }, s);
  if (m.sfxLoop) return { file: m.sfxLoop, volume: m.sfxVol == null ? 80 : m.sfxVol, mode: 'loop' }; if (m.sfxAppear) return { file: m.sfxAppear, volume: m.sfxVol == null ? 80 : m.sfxVol, mode: 'once' }; return { file: '' };
}
const playSnd = sd => SND.play(sd.file, { vol: (sd.volume == null ? 80 : sd.volume) / 100, loop: sd.mode === 'loop', pan: sd.pan || 0, pitch: sd.pitch || 1, lowpass: sd.lowpass || 0, echo: sd.echo || 0, distort: sd.distort || 0 });
function spawn(a, ev) {
  clearCur(); const m = Object.assign({}, MECH, a.mech || {}); if (ev) { if (ev.cue && ev.cue !== 'default') m.cue = ev.cue; if (ev.appear && ev.appear !== 'default') m.appear = ev.appear; }
  const lim = m.limit && m.limit.length === 2 ? m.limit : N.limit, ms = ev && ev.forever ? Infinity : (ev && ev.limit > 0 ? ev.limit * 1000 : rnd(lim[0], lim[1]) * 1000 * (CH.extraTime ? 2 : 1));
  cur = { a, m, ev: ev || null, deadline: now + ms, clearing: false, anims: [], effs: [], auds: [], timers: [], gen: ++bgGen }; G.anomaly = true;
  const frames = (a.bg && a.bg.frames && a.bg.frames.length) ? a.bg.frames : [N.bg]; cur.fr = FX.playFrames(bgAno, frames, (a.bg && a.bg.fps) || 0);
  const A = (el, kf, o) => { const an = el.animate(kf, Object.assign({ fill: 'forwards' }, o)); cur.anims.push(an); return an; };
  const ap = m.appear, am = Math.max(0, m.appearMs || 0); bgAno.style.opacity = 1;
  if (ap === 'blackout') { bgAno.style.opacity = 0; blackFlicker(am || 800, () => { if (cur && cur.a === a) bgAno.style.opacity = 1; }); }
  else if (ap === 'fade') A(bgAno, [{ opacity: 0 }, { opacity: 1 }], { duration: am || 1 });
  else if (ap === 'blurIn' && !HT.lowfx) A(bgAno, [{ opacity: 0, filter: 'blur(20px)' }, { opacity: 1, filter: 'blur(0)' }], { duration: am || 1 });
  else if (ap === 'blurIn') A(bgAno, [{ opacity: 0 }, { opacity: 1 }], { duration: am || 1 });
  else if (ap === 'creep') A(bgAno, [{ opacity: .1 }, { opacity: 1 }], { duration: ms, easing: 'ease-in' });
  else if (ap === 'flicker') { let k = 0; const iv = setInterval(() => { bgAno.style.opacity = Math.random() < .5 ? 0 : 1; if (++k * 60 >= am) { clearInterval(iv); bgAno.style.opacity = 1; } }, 60); cur.timers.push(iv); }
  else if (ap === 'glitch') cur.effs.push(stack.add('glitch', { i: 1.3, dur: Math.max(.1, am / 1000) }));
  if (m.behavior === 'flicker') cur.timers.push(setInterval(() => { bgAno.style.opacity = Math.random() < .25 ? .05 : 1; }, 1000 / Math.max(.5, m.rate)));
  else if (m.behavior === 'pulse' && !HT.lowfx) A(bgAno, [{ filter: 'brightness(.7)' }, { filter: 'brightness(1.35)' }], { duration: 1000 / Math.max(.3, m.rate) * 2, direction: 'alternate', iterations: Infinity, fill: 'none' });
  if (m.cue !== 'silent') { SND.boom(); SND.static(.25, .2); cur.timers.push(setTimeout(() => SND.creak(rnd(-1, 1)), 800)); }        // optional deep BOOM
  if (m.shake !== false) stack.add('shake', { i: .5, dur: .3 });                                                                       // optional camera shake
  const sd = sndOf(m); if (sd.file) cur.auds.push(playSnd(sd));                                                                        // optional custom sound (once / looped)
  (m.effects || []).forEach(e => { const o = { i: e.i == null ? 1 : e.i }; if (e.when === 'appear') o.dur = e.dur || am / 1000 || .5; else if (e.when === 'pulse') { o.every = e.every || 3; o.on = (e.on || .3) * 1000; } else if (e.dur) o.dur = e.dur; cur.effs.push(stack.add(e.type, o)); });
  ind(m.cue === 'silent' ? 'DANGER: an anomaly appeared silently! Look for what changed in the room.' : 'DANGER: a deep BOOM means a real anomaly appeared! Find what changed in the room.', 'danger', 6000); post({ evt: 'spawn', id: a.id, limitMs: isFinite(ms) ? ms : 0 }); if (ev) runList(ev.onAppear);
}
function finalize(c) { if (c.fr) c.fr.stop(); c.anims.forEach(a => a.cancel()); if (c.gen === bgGen) { bgAno.style.opacity = 0; bgAno.style.filter = ''; } }
function clearCur(soft) {
  if (!cur) return null; const c = cur; cur = null; G.anomaly = false; c.timers.forEach(t => { clearInterval(t); clearTimeout(t); }); c.effs.forEach(e => stack.remove(e));
  c.auds.forEach(a => { try { a.pause(); } catch (e) {} HT.release(a); }); post({ evt: 'clear' }); if (!soft) finalize(c); return c;
}
function endAnomaly(by) {                                  // the PLAYER removed it (scan or cassette)
  const c = cur; if (!c) return; const v = c.m.vanish || 'instant'; if (c.ev) runList(c.ev.onClear);
  if (v === 'instant') clearCur();
  else {
    const cc = clearCur(true);
    if (v === 'fade') { const fa = bgAno.animate([{ opacity: getComputedStyle(bgAno).opacity }, { opacity: 0 }], { duration: 600, fill: 'forwards' }); setTimeout(() => { fa.cancel(); finalize(cc); }, 650); }
    else if (v === 'glitch') { stack.add('glitch', { i: 1.5, dur: .45 }); setTimeout(() => finalize(cc), 450); }
    else blackFlicker(750, () => { bgAno.style.opacity = 0; }, () => finalize(cc));
  }
  if (!TEST) { if (by === 'scan') G.scanClears++; else G.cassClears++; if (c.deadline - now <= 3000) U('close_call'); HF.laugh(); ind('Anomaly cleared. You are safe for now. Consider recharging.', 'ok'); G.noSpawnUntil = G.t + rnd(...(N.cooldown || [5, 10])); planNext(G.noSpawnUntil); }
}
const jumpscareFor = a => D.jumpscares.find(j => j.id === a.jumpscare) || D.jumpscares[0];
function playJump(js, a) {
  dead = true; G.over = true; stage.style.pointerEvents = 'none'; HF.silence(); if (ODD.h) ODD.h.pause(); if (music) music.pause(); if (cur) cur.auds.forEach(x => { try { x.pause(); } catch (e) {} });
  const p = FX.playJumpscare(jwrap, js, { S, stack: jstack, vol: 1 }); post({ evt: 'jumpscare', id: js.id });
  p.done.then(() => {
    if (TEST) { dead = false; G.over = false; stage.style.pointerEvents = ''; clearCur(); post({ evt: 'jumpscare-end' }); return; }
    HT.go('gameover.html?night=' + nightId + '&by=' + encodeURIComponent(a ? a.name : '') + (progress >= (5 * 60 + 50) / 360 ? '&late=1' : ''), 250);
  });
}
function die(a) { if (dead) return; playJump(jumpscareFor(a) || { frames: [], fps: 15 }, a); }
function playHarmless(js) { const p = FX.playJumpscare(jwrap, js, { S, stack: jstack, vol: 1 }); post({ evt: 'jumpscare', id: js.id }); return p; }   // Emil: scary but harmless, the night goes on

/* ---------- laptop ---------- */
const sndOpen = 'Assets/Sound/OpenN.ogg', sndClose = 'Assets/Sound/CloseN.ogg';
const setBO = v => { notebook.style.setProperty('--bo', v); nbText.style.opacity = nbBat.style.opacity = v; };
function toggleNotebook(close) { if (dead || (close === true && !nbOpen)) return; if (close !== true && !nbOpen && casOpen) toggleCassette(true); nbOpen = close === true ? false : !nbOpen; notebook.classList.toggle('open', nbOpen); HT.audio(nbOpen ? sndOpen : sndClose, 'sfx'); kbUpdate(); hintsRender(); }
nbBtn.addEventListener('mouseenter', () => { if (hoverCool) return; hoverCool = true; setTimeout(() => hoverCool = false, 250); toggleNotebook(); });
const say = html => { nbText.innerHTML = html; kbUpdate(); };
function nbMenu() {
  if (battery <= 0 || dead) return; nbState = 'idle';
  say('<a data-act="recharge">Recharge Computer</a><br><br>' + (G.broken ? '<a data-act="fix" style="color:#ff9a5c">Fix Scanner</a><br><span style="font-size:12px;color:#c77">Scanner malfunction</span>' : '<a data-act="scan">Scan.</a>') + HF.menuHtml());
}
nbText.addEventListener('click', e => { const a = e.target.closest('[data-act]'); if (!a) return; e.preventDefault(); ({ recharge, scan, fix: fixScanner, call: () => HF.callAct() })[a.dataset.act](); });
function setBattery() { nbBat.textContent = battery + '%'; setBO(Math.max(0, battery / 100)); nbBtn.classList.toggle('low', battery <= 10 && battery > 0); notebook.classList.toggle('nb-dead', battery <= 0); }
function drain(dt) {
  if (battery <= 0 || G.recharging || CH.infBattery) return; battAcc += dt; const ms = (N.battery && N.battery.drainMs) || 1000;
  while (battAcc >= ms) {
    battAcc -= ms; battery = Math.max(0, battery - 1); setBattery(); if (battery === 20) ind('Battery 20%. Recharge soon (notebook > Recharge).', 'warn'); if (battery === 10) ind('Battery 10%! Recharge as soon as no anomaly is active.', 'danger');
    if (battery < 100 && battery > 0 && nbState === 'idle' && !nbText.querySelector('[data-act]')) nbMenu();
    if (battery <= 0) { nbState = 'dead'; say('Shutting down..'); G.busy = false; stack.add('shake', { i: .6, dur: .3 }); SND.static(.8, .3); if (isFinite(G.nextAt)) G.nextAt = G.t + (G.nextAt - G.t) / 2.5; break; }
  }
}
function recharge() {
  if (G.busy || battery <= 0) return; G.busy = true; G.recharging = true; nbState = 'busy'; say('Recharging...'); ind('Recharging takes a few seconds. You cannot scan meanwhile.'); const id = ++G.job, snd = HT.audio('Assets/Sound/Recharge.ogg', 'sfx', { loop: true });
  setTimeout(() => { snd.pause(); HT.release(snd); if (G.job !== id) return; battery = 100; battAcc = 0; setBattery(); say('System Ready.'); HT.audio('Assets/Sound/DeviceR.ogg', 'sfx'); G.recharging = false; G.busy = false; setTimeout(nbMenu, 1200); }, (N.battery && N.battery.rechargeMs) || 5000);
}
function fixScanner() {
  if (G.busy || battery <= 0) return; G.busy = true; nbState = 'busy'; say('<span style="color:#ff9a5c">Fixing scanner...</span>'); const snd = HT.audio('Assets/Sound/Recharge.ogg', 'sfx', { loop: true, volume: .6 });
  setTimeout(() => { snd.pause(); HT.release(snd); G.broken = false; recentScans = []; say('<span style="color:lime">Scanner repaired.</span>'); HT.audio('Assets/Sound/DeviceR.ogg', 'sfx'); G.busy = false; setTimeout(nbMenu, 1200); }, ((N.spam && N.spam.fix) || 5) * 1000);
}

/* radar: a wave crosses the room and the laptop; what it passes shows up for a few seconds */
function radarTargets() {
  if (cur) return [{ x: cur.a.x == null ? .5 : cur.a.x, c: 'red' }];
  const eta = G.nextAt - G.t, R = N.radar || {}; if (!isFinite(eta) || !G.nextA || G.nextAt > N.duration) return [];
  return [{ x: G.nextA.x == null ? .5 : G.nextA.x, c: eta <= (R.near || 20) ? 'red' : eta <= (R.mid || 60) ? 'yellow' : 'blue', eta }];
}
function radarPing(targets) {
  radarStop(); const R = N.radar || {}, WV = R.wave || 1300, LIFE = R.show || 3500; { const t = targets[0]; ind(!t ? 'Radar: no anomaly left tonight.' : t.eta ? `Radar: next anomaly in about ${Math.round(t.eta)}s (${t.c}).` : 'Radar: red blip = it is HERE.'); }
  radar.style.setProperty('--wave', WV + 'ms'); wave.style.setProperty('--wave', WV + 'ms'); radar.classList.add('on'); void rLine.offsetWidth; rLine.classList.add('go'); wave.classList.add('go');
  targets.forEach(t => { const b = document.createElement('i'); b.className = 'blip ' + t.c; b.style.cssText = `left:${(t.x * 100).toFixed(1)}%;top:${rnd(30, 70).toFixed(0)}%;--delay:${t.x * WV | 0}ms;--life:${LIFE}ms`; rField.appendChild(b); });
  SND.sweep(WV); radarT = setTimeout(radarStop, WV + LIFE + 200);
}
function radarStop() { clearTimeout(radarT); radar.classList.remove('on'); rLine.classList.remove('go'); wave.classList.remove('go'); rField.querySelectorAll('.blip').forEach(b => b.remove()); }
/* a scan turns the camera TWICE: to the other side, then back. The player cannot turn until it is over. */
function sweepStart() { sweepStop(); G.sweep = true; G.home = camTarget; const away = camTarget <= minX / 2 ? 0 : minX; G.sweepTs = [setTimeout(() => { if (G.sweep) camTarget = away; }, 0), setTimeout(() => { if (G.sweep) camTarget = G.home; }, 1300)]; }
function sweepStop() { (G.sweepTs || []).forEach(clearTimeout); G.sweepTs = []; if (G.sweep && G.home != null) camTarget = G.home; G.sweep = false; }

function scan() {
  if (G.busy || battery <= 0 || G.broken) return; G.busy = true; nbState = 'busy'; ind('Scanning. Do not spam the scanner: it overheats.'); const id = ++G.job, ok = () => G.job === id && !dead, sc = N.scan || {};
  const t = performance.now(); recentScans = recentScans.filter(x => t - x < ((N.spam && N.spam.window) || 30000)); recentScans.push(t);
  const ch = (N.spam && N.spam.chance) || [0, .25, .6, 1], fail = !TEST && Math.random() < ch[Math.min(recentScans.length, ch.length) - 1];   // spam the scanner and it overheats
  const snd = HT.audio('Assets/Sound/scanning.ogg', 'sfx', { loop: true }); say('<span>Scanning for Unusual Threats...</span>'); sweepStart();
  const done = ms => setTimeout(() => { if (!ok()) return; sweepStop(); G.busy = false; nbMenu(); }, ms);
  if (fail) {
    setTimeout(() => { if (!ok()) return; snd.pause(); HT.release(snd); sweepStop(); G.broken = true; U('overheated'); ind('Scanner broke from spamming! Notebook > Fix Scanner (5s).', 'danger', 6000); SND.static(.5, .3); HT.audio('Assets/Sound/Denied.ogg', 'sfx');
      say('<span style="font-size:18px;font-weight:bold;color:#ff6a4a;animation:gl .3s infinite alternate">SCANNER MALFUNCTION</span><br>Overheated from too many scans.'); setTimeout(() => { if (ok()) { G.busy = false; nbMenu(); } }, 1800); }, 900);
    return;
  }
  radarPing(radarTargets());
  setTimeout(() => {
    if (!ok()) return; snd.pause(); HT.release(snd);
    if (cur) {
      say('<span style="font-size:20px;font-weight:bold;animation:gl .3s infinite alternate">A̷n̵o̵m̸a̶l̷y̶</span><br> Abnormal Entity Detected'); SND.static(.5, .3);
      setTimeout(() => {
        if (!ok()) return; if (!cur) { say('<span>No Unusual Threats Found</span>'); return done(1000); }
        cur.clearing = true; say('<span style="color:yellow">Clearing anomaly...</span>'); const cs = HT.audio('Assets/Sound/' + (Math.random() < .5 ? 'clearing.ogg' : 'clearing2.ogg'), 'sfx', { loop: true });
        setTimeout(() => { cs.pause(); HT.release(cs); if (!ok()) return; endAnomaly('scan'); say('<span style="color:lime">Unknown Entity Cleared.</span>'); HT.audio('Assets/Sound/Cleared.ogg', 'sfx'); done(1000); }, (sc.clear || 3000) * ((cur && cur.m.scanMult) || 1));
      }, sc.detect || 2000);
    } else { HT.audio('Assets/Sound/Warning.ogg', 'sfx'); ind('Scan found nothing. Keep looking.'); say('<span>No Unusual Threats Found</span>'); done(1000); }
  }, HT.rnd(sc.min || 1000, sc.max || 1500) + (N.radar && N.radar.wave || 1300) * .3);
}

/* ---------- cassette (Night 1 / 2): the light and the button colour tell you its state ---------- */
const casState = c => { casBtn.classList.remove('cas-cool', 'cas-fail'); casImg.classList.remove('cool', 'fail'); if (c) { casBtn.classList.add('cas-' + c); casImg.classList.add(c === 'cas-fail' ? 'fail' : c); } casLbl.textContent = c === 'fail' ? 'FAILED' : c === 'cool' ? 'COOLING' : 'READY'; };
function toggleCassette(close) { if (dead || (close === true && !casOpen)) return; if (close !== true && !casOpen && nbOpen) toggleNotebook(true); casOpen = close === true ? false : !casOpen; casImg.classList.toggle('open', casOpen); HT.audio(casOpen ? 'Assets/Sound/cassetteOpen.ogg' : 'Assets/Sound/cassetteClose.ogg', 'sfx'); hintsRender(); }
$('casBtn').addEventListener('mouseenter', () => { if (casHover || dead) return; casHover = true; setTimeout(() => casHover = false, 250); toggleCassette(); });
/* each gadget's button disappears (and the gadget closes) when you look toward the other one, so they never overlap */
function gadgets() { const p = camP(); nbBtn.classList.toggle('gone', p > .55 || casOpen); $('casBtn').classList.toggle('gone', p < .45 || nbOpen); if (p > .55 && nbOpen) toggleNotebook(true); if (p < .45 && casOpen) toggleCassette(true); }
casBtn.addEventListener('click', () => {
  const c = N.cassette || {}; if (cassCool || dead || G.over) return; cassCool = true; casState('cool'); const cd = c.cooldown || 5000; setTimeout(() => { cassCool = false; casState(''); }, cd);
  if (Math.random() < (c.fail == null ? .3 : c.fail)) { casState('fail'); setTimeout(() => { if (cassCool) casState('cool'); }, 1300); SND.static(.6, .35); ind('Cassette failed. Wait for the light to turn green.', 'warn'); return; }
  HT.audio('Assets/Sound/CasFreq.ogg', 'sfx'); if (cur) endAnomaly('cassette');
});

/* ---------- main loop ---------- */
const g = $('grain').getContext('2d'), gi = g.createImageData(160, 114), gd = gi.data; for (let i = 3; i < gd.length; i += 4) gd[i] = 255;
const lim = HT.limiter(); let last = performance.now();
function frame(ts) {
  requestAnimationFrame(frame); if (!G.running) { last = ts; return; } if (!lim(ts)) return;
  const dt = Math.min(100, ts - last); last = ts; now += dt; elapsed += dt / 1000;
  const prev = camX; camX += (camTarget - camX) * Math.min(1, dt * .0032); pan.style.transform = `translate3d(${camX.toFixed(2)}px,0,0)`;
  stack.tick(dt, (camX - prev) / Math.max(1, dt) * 16); jstack.tick(dt, 0); gadgets();
  if (S.grain !== false && !HT.lowfx && ++grainN % 3 === 0) { for (let i = 0; i < gd.length; i += 4) gd[i] = gd[i + 1] = gd[i + 2] = Math.random() * 255; g.putImageData(gi, 0, 0); }
  G.t = getT(); progress = clamp(G.t / N.duration, 0, 1); clockAcc += dt; if (clockAcc > 250) { clockAcc = 0; updateClock(); }
  HF.tick(dt / 1000, TEST ? true : (scripted() && !(N.script && N.script.random)) ? 'none' : undefined);
  if (dead) return;
  if (progress >= 1 && !won && (!TEST || SCR.on)) return scripted() ? scriptEnd() : win();
  if (nbState === 'boot' && elapsed > 5) nbMenu();
  drain(dt); oddTick(dt); scriptTick();
  if (!TEST && !(scripted() && !(N.script && N.script.random)) && !cur && !G.emil && G.t >= G.nextAt && G.t >= G.noSpawnUntil) { G.spawned++; const a = G.nextA; G.nextAt = Infinity; if (a) spawn(a); }
  if (cur && !cur.clearing && now >= cur.deadline) { if (cur.ev) failScripted(cur); else die(cur.a); }
}
function win() {
  won = true; G.running = false; HF.silence(); if (music) { const m = music; let v = 1; const iv = setInterval(() => { v -= .1; if (v <= 0) { clearInterval(iv); m.pause(); } else HT.setVolume(m, v); }, 100); }
  $('time').textContent = '6:00 AM';
  try { sessionStorage.setItem('ht_win', JSON.stringify({ night: nightId, luddites: N.theme !== 'red' && G.cassClears > 0 && G.scanClears === 0 })); } catch (e) {}
  HT.go('6am.html?night=' + nightId, 600);
}

/* ---------- pause ---------- */
function pause(on) { if (TEST || dead || won) return; $('pause').classList.toggle('on', on); G.running = !on; if (on) HT.pauseAll(); else HT.resumeAll(); }
addEventListener('keydown', e => { if (e.key === 'Escape') pause(!$('pause').classList.contains('on')); });
$('pResume').onclick = () => pause(false); $('pMenu').onclick = () => { HF.silence(); HT.stopAll(); HT.go('Index.html', 400); };

/* ---------- odd sounds (Game Editor > SOUNDS): harmless random sounds, ONE at a time ---------- */
const ODD = { t: 0, busy: false, h: null };
function oddReset() { const c = D.soundsCfg || {}; ODD.t = rnd(c.gapMin || 25, c.gapMax || 70); } oddReset();
function oddPlay(s) {
  if (!s || !s.file) return; if (ODD.h) ODD.h.pause(); ODD.busy = true;
  const pan = s.pan === 'left' ? -.8 : s.pan === 'right' ? .8 : s.pan === 'random' ? (Math.random() < .5 ? -1 : 1) * rnd(.3, .9) : 0, n = Math.max(1, s.repeat || 1);
  ind('Harmless: an odd sound ("' + (s.name || 'sound') + '"). Only a sound, ignore it.', 'ok');
  (async () => { for (let i = 0; i < n && !dead; i++) { const h = SND.play(s.file, { vol: (s.volume == null ? 80 : s.volume) / 100, pan, pitch: s.pitch || 1, lowpass: s.lowpass || 0, echo: s.echo || 0 }); ODD.h = h; await h.done; if (ODD.h !== h) return; await new Promise(r => setTimeout(r, s.gap == null ? 400 : s.gap)); } ODD.busy = false; ODD.h = null; })();
}
function oddTick(dt) {
  if (TEST || (scripted() && !(N.script && N.script.random))) return; ODD.t -= dt / 1000; if (ODD.t > 0) return; oddReset(); if (ODD.busy || dead || G.over) return;
  const l = (D.sounds || []).filter(s => s.enabled !== false && s.file && (!s.modes || !s.modes.length || s.modes.includes(nightId))); if (!l.length) return;
  const w = l.map(s => Math.max(.01, s.weight == null ? 1 : s.weight)); let r = Math.random() * w.reduce((a, b) => a + b, 0), s = l[0]; for (let i = 0; i < l.length; i++) { r -= w[i]; if (r <= 0) { s = l[i]; break; } }
  if (Math.random() * 100 <= (s.chance == null ? 50 : s.chance)) oddPlay(s);
}

/* ---------- keyboard mode (Settings > Controls): play without a mouse ---------- */
const KS = () => S.keyboard !== false ? Object.assign({}, HTData.DEFAULT_SETTINGS.keys, S.keys) : null;
const keyId = e => e.key === ' ' ? 'space' : e.key.toLowerCase();
const disp = k => ({ enter: 'Enter', space: 'Space', arrowup: '\u2191', arrowdown: '\u2193', arrowleft: '\u2190', arrowright: '\u2192' })[k] || String(k).toUpperCase();
let kbIdx = 0, hintsOn = false; try { hintsOn = sessionStorage.getItem('ht_hints') === '1'; } catch (e) {}
const kbItems = () => [...nbText.querySelectorAll('[data-act]')];
function kbUpdate() {                                      // the animated selector that sits on the highlighted notebook option
  const sel = $('kbSel'), items = kbItems(); nbText.querySelectorAll('a.kb').forEach(a => a.classList.remove('kb'));
  if (!KS() || !nbOpen || !items.length) { sel.style.opacity = 0; return; }
  kbIdx = clamp(kbIdx, 0, items.length - 1); const a = items[kbIdx]; a.classList.add('kb');
  sel.style.width = (a.offsetWidth + 10) + 'px'; sel.style.height = (a.offsetHeight + 2) + 'px'; sel.style.transform = `translate(${nbText.offsetLeft + a.offsetLeft - 4}px,${nbText.offsetTop + a.offsetTop - 1}px)`; sel.style.opacity = 1;
}
function hintsRender() {
  const el = $('kbHint'), k = KS(); if (!k || !hintsOn) { el.classList.remove('on'); return; }
  const b = (key, t) => `<span><b>${disp(key)}</b>${t}</span>`;
  el.innerHTML = b(k.left, 'Look left') + b(k.right, 'Look right') + b(k.notebook, 'Notebook') + (nbOpen ? b(k.up, 'Up') + b(k.down, 'Down') + b(k.select, 'Select') : '') + b(k.cassette, 'Cassette') + (casOpen ? b(k.cassPlay, 'Play') : '') + '<span><b>Shift</b>Hide</span>'; el.classList.add('on');
}
addEventListener('keydown', e => {
  const k = KS(); if (!k || e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.key === 'Shift') { if (!e.repeat) { hintsOn = !hintsOn; try { sessionStorage.setItem('ht_hints', hintsOn ? '1' : '0'); } catch (er) {} hintsRender(); } return; }
  if (dead || G.over || !G.running) return; const n = keyId(e); let used = true;
  if (n === k.left) { if (!G.sweep && !G.camLock) camTarget = 0; }
  else if (n === k.right) { if (!G.sweep && !G.camLock) camTarget = minX; }
  else if (n === k.notebook) { if (!nbOpen && camP() > .55) ind('Look LEFT to use the notebook.', 'warn'); else toggleNotebook(); }
  else if (n === k.cassette) { if (!casOpen && camP() < .45) ind('Look RIGHT to use the cassette player.', 'warn'); else if (N.cassette && N.cassette.on) toggleCassette(); }
  else if (n === k.cassPlay) { if (casOpen) casBtn.click(); }
  else if (nbOpen && n === k.up) { kbIdx--; kbItems().length && (kbIdx = (kbIdx + kbItems().length) % kbItems().length); kbUpdate(); HT.audio('Assets/Sound/keyp' + (1 + Math.floor(Math.random() * 5)) + '.ogg', 'sfx', { volume: .4 }); }
  else if (nbOpen && n === k.down) { kbIdx++; kbItems().length && (kbIdx %= kbItems().length); kbUpdate(); HT.audio('Assets/Sound/keyp' + (1 + Math.floor(Math.random() * 5)) + '.ogg', 'sfx', { volume: .4 }); }
  else if (nbOpen && n === k.select) { const it = kbItems()[kbIdx]; if (it) it.click(); }
  else used = false;
  if (used) e.preventDefault();
});

/* ---------- SCRIPTED NIGHT: the editor's timeline plays like a video (Game Editor > SCRIPT) ---------- */
const scripted = () => !!(N.script && N.script.enabled);
const SCR = { on: false, i: 0, evs: [], ts: [], snds: [], post: 0 };
function scriptStart(from) {
  SCR.ts.forEach(clearTimeout); SCR.ts = []; SCR.evs = [...((N.script && N.script.events) || [])].sort((a, b) => a.t - b.t); from = from || 0; SCR.i = SCR.evs.findIndex(e => e.t >= from); if (SCR.i < 0) SCR.i = SCR.evs.length; SCR.on = true; if (TEST) elapsed = from;
}
function scriptTick() { if (!SCR.on) return; while (SCR.i < SCR.evs.length && G.t >= SCR.evs[SCR.i].t && !dead) runEv(SCR.evs[SCR.i++]); if (TEST && now - SCR.post > 250) { SCR.post = now; post({ evt: 'script-time', t: G.t }); } }
function runList(list) { (list || []).forEach(a => SCR.ts.push(setTimeout(() => runEv(a), Math.max(0, a.t || 0) * 1000))); }
function blackHold(ms, flick) { if (flick) return blackFlicker(ms); const b = $('blackout'); b.style.transition = 'opacity .12s'; b.style.opacity = 1; G.bt.forEach(clearTimeout); G.bt = [setTimeout(() => { b.style.opacity = 0; }, ms)]; }
function runEv(ev) {
  if (dead && ev.type !== 'die') return; const num = (v, d) => v == null ? d : v;
  switch (ev.type) {
    case 'anomaly': { const a = D.anomalies.find(x => x.id === ev.anomaly); if (!a) break; if (a.special === 'emil') HF.forceEmil(); else spawn(a, ev); break; }
    case 'sound': { if (!ev.file) break; const h = SND.play(ev.file, { vol: num(ev.volume, 80) / 100, loop: !!ev.loop, pan: ev.pan || 0, pitch: ev.pitch || 1, lowpass: ev.lowpass || 0, echo: ev.echo || 0, distort: ev.distort || 0 }); SCR.snds.push(h); if (ev.dur > 0) SCR.ts.push(setTimeout(() => h.pause(), ev.dur * 1000)); break; }
    case 'subtitle': SUB.show(ev.text, ev.style, num(ev.dur, 3) * 1000); break;
    case 'fx': stack.add(ev.fx || 'glitch', { i: num(ev.i, 1), dur: num(ev.dur, 2), fixed: true }); break;
    case 'jumpscare': { const js = D.jumpscares.find(j => j.id === ev.jumpscare); if (!js) break; if (ev.die) playJump(js, null); else playHarmless(js); break; }
    case 'die': dieScripted(ev); break;
    case 'achievement': U(ev.id); break;
    case 'blackout': blackHold(num(ev.ms, 1200), ev.flicker); break;
    case 'look': { camTarget = ev.side === 'left' ? 0 : ev.side === 'right' ? minX : minX / 2; if (ev.lock > 0) { G.camLock = true; SCR.ts.push(setTimeout(() => G.camLock = false, ev.lock)); } break; }
    case 'battery': { battery = clamp(num(ev.value, 100), 0, 100); battAcc = 0; setBattery(); if (battery <= 0) { nbState = 'dead'; say('Shutting down..'); G.busy = false; } break; }
    case 'music': { if (ev.op === 'stop') { if (music) music.pause(); } else if (ev.op === 'volume') { if (music) HT.setVolume(music, num(ev.volume, 100) / 100); } else if (ev.file) { if (music) music.pause(); music = HT.audio(ev.file, 'music', { loop: ev.loop !== false, volume: num(ev.volume, 100) / 100 }); } break; }
    case 'call': HF.forceCall(ev.id); break;
    case 'emil': HF.forceEmil(); break;
    case 'odd': oddPlay((D.sounds || []).find(s => s.id === ev.id)); break;
    case 'end': scriptEnd(); break;
  }
}
function dieScripted(ev) {
  if (dead) return;
  if (ev.how === 'jumpscare') { const js = D.jumpscares.find(j => j.id === ev.jumpscare) || D.jumpscares[0]; if (ev.sound) SND.play(ev.sound, { vol: .9 }); playJump(js, null); return; }
  dead = true; G.over = true; stage.style.pointerEvents = 'none'; HF.silence(); if (music) music.pause(); SCR.snds.forEach(h => h.pause());
  const b = $('blackout'); b.style.transition = 'opacity .15s'; b.style.opacity = 1; try { SND.buzz(); } catch (e) {} if (ev.sound) SND.play(ev.sound, { vol: (ev.volume == null ? 90 : ev.volume) / 100 });
  setTimeout(() => { if (TEST) { dead = false; G.over = false; stage.style.pointerEvents = ''; b.style.opacity = 0; b.style.transition = ''; post({ evt: 'jumpscare-end' }); } else HT.go('gameover.html?night=' + nightId + '&by=' + encodeURIComponent(ev.by || ''), 250); }, ev.hold == null ? 1500 : ev.hold);
}
function failScripted(c) {                                 // a scripted anomaly was not cleared in time
  const ev = c.ev, a = c.a; runList(ev.onFail); const how = ev.fail || 'jumpscare';
  if (how === 'jumpscare') die(a); else if (how === 'blackout') { clearCur(); dieScripted({ how: 'blackout', hold: 1500 }); } else if (how === 'harmless') { const js = jumpscareFor(a); clearCur(); if (js) playHarmless(js); } else clearCur();
}
const goAction = act => { const [k, arg] = String(act || '').split(/:(.*)/s); if (k === 'page') HT.go(arg); else if (k === 'night') HT.go('Load.html?night=' + arg); else if (k === 'quit') HT.quit(); else if (k === 'url') HT.open(arg); };
function showChoice(list) {
  const p = $('endChoice'), box = $('endBtns'); box.innerHTML = ''; (list || []).forEach(c => { const b = document.createElement('button'); b.textContent = c.label; b.onclick = () => { if (TEST) { p.classList.remove('on'); post({ evt: 'script-choice', action: c.action }); return; } HT.stopAll(); goAction(c.action); }; box.appendChild(b); }); p.classList.add('on');
}
function scriptEnd() {
  if (won) return; const s = N.script || {}, to = s.endTo || '6am'; if (to === '6am' && !TEST) return win();
  won = true; SCR.on = false; SCR.ts.forEach(clearTimeout); SCR.snds.forEach(h => h.pause()); HF.silence();
  if (TEST) { post({ evt: 'script-end', to }); if (to === 'choose') showChoice(s.endChoices); setTimeout(() => { won = false; }, 800); return; }
  G.running = false; HTData.progress.win(nightId); if (music) { const m = music; let v = 1; const iv = setInterval(() => { v -= .1; if (v <= 0) { clearInterval(iv); m.pause(); } else HT.setVolume(m, v); }, 100); }
  if (to === 'choose') showChoice(s.endChoices); else if (to === 'credits') HT.go('Credits.html', 900); else if (to === 'menu') HT.go('Index.html', 900); else if (to.startsWith('page:')) HT.go(to.slice(5), 900); else HT.go('Index.html', 900);
}

/* ---------- editor test commands ---------- */
addEventListener('message', e => {
  const m = e.data; if (!m || !m.ht || m.evt) return;
  if (m.cmd === 'data') { D = m.data; HTData.set(D); FX.sounds = D.fxSounds || {}; N = D.nights[nightId] || N; applyNight(); }
  else if (m.cmd === 'script') { N = D.nights[nightId] || N; scriptStart(m.start || 0); }
  else if (m.cmd === 'scriptstop') { SCR.on = false; SCR.ts.forEach(clearTimeout); SCR.snds.forEach(h => h.pause()); }
  else if (m.cmd === 'call') HF.forceCall(m.id);
  else if (m.cmd === 'subtitle') SUB.show(m.text, m.style, (m.dur || 3) * 1000);
  else if (m.cmd === 'night') { nightId = m.id; N = D.nights[nightId] || N; applyNight(); }
  else if (m.cmd === 'spawn') { const a = D.anomalies.find(x => x.id === m.id) || pickAnomaly(hour); if (a) { if (a.special === 'emil') HF.forceEmil(); else spawn(a); } }
  else if (m.cmd === 'clear') { clearCur(); }
  else if (m.cmd === 'jumpscare') { const js = D.jumpscares.find(x => x.id === m.id); if (js) { clearCur(); playJump(js, null); } }
  else if (m.cmd === 'fx') stack.add(m.type, { i: m.i == null ? 1 : m.i, dur: m.dur || 2, fixed: true });
  else if (m.cmd === 'fxclear') stack.clear(m.type);
  else if (m.cmd === 'odd') oddPlay((D.sounds || []).find(x => x.id === m.id));
  else if (m.cmd === 'oddstop') { if (ODD.h) ODD.h.pause(); ODD.busy = false; ODD.h = null; }
  else if (m.cmd === 'anosound') { const a = D.anomalies.find(x => x.id === m.id), sd = a && sndOf(Object.assign({}, MECH, a.mech || {})); if (testSnd) testSnd.pause(); testSnd = sd && sd.file ? playSnd(sd) : null; }
  else if (m.cmd === 'anosoundstop') { if (testSnd) testSnd.pause(); testSnd = null; }
});

/* ---------- features API (Emil, Jen, near ambience) ---------- */
HF.attach({ G, get D() { return D; }, get nightId() { return nightId; }, get mode() { return N.theme === 'red' ? 'nightmare' : 'normal'; }, test: TEST, seconds: () => N.duration, stage, pan, clockEl: $('time'), bgAno,
  sfx: (s, o) => HT.audio(s, 'sfx', { volume: o && o.vol, loop: o && o.loop }), refreshMenu: () => { if (nbState === 'idle') nbMenu(); }, bump: v => stack.add('shake', { i: v, dur: .3 }),
  camP, noteOpen: () => nbOpen, dead: () => dead, setNoSpawn: s => { G.noSpawnUntil = Math.max(G.noSpawnUntil, G.t + s); planNext(G.noSpawnUntil); },
  isNear: () => !!cur || (isFinite(G.nextAt) && G.nextAt - G.t <= ((N.radar && N.radar.near) || 20) && G.nextAt <= N.duration), playHarmless, ind });
/* ---------- start ---------- */
applyNight(); setBattery(); updateClock(); casState(''); hintsRender();
FX.sounds = D.fxSounds || {}; SUB.setHost($('subs'));
if (!TEST) {
  HF.startNight(); if (scripted()) scriptStart(0); if (!scripted() || N.script.random) planNext(0);
  music = HT.audio(N.music, 'music', { volume: 0, loop: true }); let v = 0; const iv = setInterval(() => { v += 1 / 30; if (v >= 1) { v = 1; clearInterval(iv); } HT.setVolume(music, v); }, 100);
}
G.running = true; requestAnimationFrame(frame);
addEventListener('load', () => { setTimeout(() => { blind.style.opacity = 0; setTimeout(() => blind.style.display = 'none', 2600); }, TEST ? 0 : 500); post({ evt: 'ready' }); });
if (TEST) blind.style.display = 'none';
window.HTGame = { spawn, clearCur, stack, get N() { return N; }, G, forceEmil: () => HF.forceEmil() };
})();

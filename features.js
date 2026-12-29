/* features.js - Jen's audio message, EMIL (harmless, but she jumpscares you, blurs your sight and reddens the screen), "near" ambience, anomaly laughs, easter eggs.
   Ported from the browser version. game.js calls HF.attach(api) once and HF.tick(dtSeconds) every frame of a real night. */
window.HF = (() => {
'use strict';
let A = null;
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), pick = a => a[Math.random() * a.length | 0];
const P = { ring: 'Assets/Sound/calls/calling.ogg', call: 'Assets/Sound/calls/call.ogg', endCall: 'Assets/Sound/calls/endCall.ogg', near: 'Assets/Sound/Ambience/near.ogg', incoming: 'Assets/Sound/Ambience/Incoming.ogg',
  heart: ['Assets/Sound/Sam/heartdanger.ogg', 'Assets/Sound/Sam/heartfast.ogg', 'Assets/Sound/Sam/heartslow.ogg'] };
const LAUGHS = ['L1'];                                    // Assets/Sound/anoLaugh/<name>.ogg - add 'L2', 'L3'... when you have more laugh files
const CALL = { first: [35, 60], gap: [75, 130], max: 3, ignore: 5 };
const S = { call: 'idle', ringT: 0, callT: 0, ringA: null, callA: null, calls: 0, nextCall: 40, emil: false, emilP: 0, emilNeed: 60, emilT0: 0, emilProg: 0, emilCount: 0, blur: 0, floor: 0, red: 0, hb: null, hbT0: 0, hbIv: 0, nearA: null, nearVol: 0, cleared: 0, knocks: [], clicks: [], fx: null, incoming: null };
const U = id => { try { window.HTAch && HTAch.unlock(id); } catch (e) {} };
const E = () => { const d = (A && A.D.special && A.D.special.emil) || {}; return Object.assign({ first: 50, away: [55, 80], awayNightmare: [40, 65], window: 10, stare: 5, blurStart: 3.5, redMax: .55 }, d); };
const emilA = () => A.D.anomalies.find(a => a.special === 'emil' && a.enabled !== false && (a.modes || []).includes(A.nightId));

const st = document.createElement('style');
st.textContent = `.emilfx{position:absolute;inset:0;z-index:1500;pointer-events:none}
.bg.emil-red{filter:sepia(1) saturate(5) hue-rotate(-38deg) brightness(.85)}
.doorspot{position:absolute;left:390px;top:60px;width:210px;height:480px;z-index:3}
#nbBtn.ringing{animation:hf-ring .45s infinite alternate;box-shadow:0 0 16px #ffd23c}
@keyframes hf-ring{from{background:rgba(255,210,60,.25)}to{background:rgba(255,210,60,.7)}}
.callbox{margin-top:6px;line-height:1.25;font-size:13px}.callbox .cl{color:#ffd23c;font-size:12px;letter-spacing:.05em}`;
document.head.appendChild(st);
const ind = (m, l, ms) => { try { A && A.ind && A.ind(m, l, ms); } catch (e) {} };
const stop = a => { try { a && a.pause(); } catch (e) {} };
const canStart = () => A && A.G.running && !A.G.over && !A.dead();

/* ---------- Jen's audio message ---------- */
function callHtml() {
  if (S.call === 'ringing') return '<div class="callbox"><span class="cl">Jen sent an audio message</span><br><a href="#" data-act="call">Play message</a></div>';
  if (S.call === 'playing') return '<div class="callbox"><span class="cl">Jen sent an audio message</span><br><a href="#" data-act="call">End message</a></div>';
  if (S.call === 'ending') return '<div class="callbox"><span class="cl">Message ended</span></div>';
  return '';
}
const btn = () => document.getElementById('nbBtn');
function setCall(s) { S.call = s; btn() && btn().classList.toggle('ringing', s === 'ringing'); A.refreshMenu(); }
const callCfg = () => (A.D.calls || []).find(c => c.enabled !== false && (c.nights || []).includes(A.nightId));
function startRing() { S.cfg = S.cfg || callCfg(); if (!S.cfg) return; S.calls++; S.ringT = 0; S.ringA = A.sfx(S.cfg.ring || P.ring, { loop: true, vol: .6 }); setCall('ringing'); ind((S.cfg.speaker || 'Someone') + ' is calling (harmless). Press Play message in the notebook, or ignore it: it plays by itself after 5 seconds.', 'ok', 7000); }
function playMessage(auto) {
  stop(S.ringA); S.ringA = null; S.callT = 0; if (auto) U('voicemail');
  const cfg = S.cfg || {}; S.callA = A.sfx(cfg.audio || P.call, { vol: (cfg.volume == null ? 100 : cfg.volume) / 100 }); S.subState = {}; clearInterval(S.subIv); const stl = Object.assign({}, A.D.subtitleStyle, cfg.style); S.subIv = setInterval(() => { if (S.callA) SUB.sync(cfg.subtitles, S.callA.currentTime, S.subState, stl); }, 80); S.callA.addEventListener('ended', () => { if (S.call === 'playing') { U('listener'); finishCall(); } }); setCall('playing');
}
function finishCall() {
  stop(S.ringA); stop(S.callA); S.ringA = S.callA = null; clearInterval(S.subIv); SUB.clear(S.subState); setCall('ending');
  const a = A.sfx((S.cfg && S.cfg.end) || P.endCall, { vol: .8 }); let done = false;
  const end = () => { if (done) return; done = true; S.call = 'idle'; S.nextCall = Infinity; S.cfg = null; A.refreshMenu(); };      // ONE call per night

  a.addEventListener('ended', end); setTimeout(end, 2500);
}
function callAct() { if (S.call === 'ringing') { U('hello_jen'); playMessage(false); } else if (S.call === 'playing') { if (S.callT < 3) U('rude'); finishCall(); } }
function cancelCall() { clearInterval(S.subIv); try { SUB.clear(S.subState); } catch (e) {} stop(S.ringA); stop(S.callA); S.ringA = S.callA = null; S.call = 'idle'; btn() && btn().classList.remove('ringing'); }

/* ---------- Emil ---------- */
function bgShow(on) {                    // she fades in and out like every anomaly
  const b = A.bgAno, a = emilA(); clearTimeout(S.tintT);
  if (on) {
    b.style.backgroundImage = `url("${((a && a.bg && a.bg.frames[0]) || 'Assets/Game/Emil.png')}")`; b.classList.remove('emil-red');
    S.an = b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: (a && a.mech && a.mech.appearMs) || 700, fill: 'forwards' });
  } else { if (S.an) S.an.cancel(); S.an = b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, fill: 'forwards' }); S.an.onfinish = () => { if (!S.emil) { S.an.cancel(); b.style.opacity = 0; b.classList.remove('emil-red'); } }; }
}
function emilOk() { const G = A.G; return canStart() && !G.anomaly && !!emilA() && G.t >= E().first && G.t < A.seconds() - 30 && !S.emil && !A.test; }
function emilStart() {
  S.emil = true; A.G.emil = true; S.emilT0 = A.G.t; S.emilProg = 0; S.emilP = 0; bgShow(true);
  SND.file(P.incoming, 1, 1).then(h => { S.incoming = h; if (!S.emil) h.pause(); });      // running footsteps, fully on the RIGHT, once
  A.bump(.5); ind('EMIL is here! You heard her running on your RIGHT. Look RIGHT for 5 seconds. You have 10 seconds or she jumpscares you (harmless, but it blurs and reddens your screen).', 'danger', 9000);
}
function emilEnd(success) {
  S.emil = false; A.G.emil = false; bgShow(false); stop(S.incoming); A.setNoSpawn(6); S.emilNeed = rnd(...(A.mode === 'nightmare' ? E().awayNightmare : E().away)); S.emilP = 0;
  if (success) {
    const r = Math.random(), f = r < .08 ? 'chant' : r < .2 ? 'dontleave' : 'laugh';
    A.sfx(`Assets/Sound/Emil/${f}.ogg`, { vol: .9 }); ind(f === 'laugh' ? 'Emil is gone. You stared her away.' : 'Emil is gone... but she did not sound like she wanted to leave.', 'ok'); U('emil_stare'); if (f === 'chant') U('emil_chant'); if (f === 'dontleave') U('emil_dontleave');
  }
}
function emilTick(dt) {
  const G = A.G;
  if (!S.emil) { S.emilP = A.camP() < .9 ? S.emilP + dt : Math.max(0, S.emilP - dt * 2); if (S.emilP >= S.emilNeed && emilOk()) emilStart(); return; }
  if (A.camP() >= .9 && !A.noteOpen()) S.emilProg += dt;                  // she stands at the far right: the camera must really be there
  if (S.emilProg >= E().stare) { emilEnd(true); return; }
  if (G.t - S.emilT0 >= E().window) { emilEnd(false); emilJump(); }
}
function emilJump() {
  S.emilCount++; U('emil_boo'); if (S.emilCount >= 3) U('emil_blur');
  const a = emilA(), js = a && A.D.jumpscares.find(j => j.id === a.jumpscare) || A.D.jumpscares.find(j => j.id === 'emil');
  if (js) A.playHarmless(js);
  const p = E(); S.blur = p.blurStart + (S.emilCount - 1) * .8; S.red = Math.min(p.redMax, .12 + .11 * S.emilCount); S.floor = S.emilCount >= 3 ? Math.min(3, (S.emilCount - 2) * 1.2) : 0;   // blur recovers, the red NEVER does
  duck(.3, 1200); heartbeat();
}
function duck(f, ms) { const m = []; HT.live.forEach(a => { try { m.push([a, a.volume]); a.volume = a.volume * f; } catch (e) {} }); setTimeout(() => m.forEach(([a, v]) => { try { if (!a.paused) a.volume = v; } catch (e) {} }), ms); }
function heartbeat() {                    // heartdanger -> heartfast -> heartslow, then fades out after 30 s
  clearInterval(S.hbIv); stop(S.hb); S.hbT0 = performance.now(); let ph = -1;
  S.hbIv = setInterval(() => {
    const t = (performance.now() - S.hbT0) / 1000; if (t >= 30) { clearInterval(S.hbIv); stop(S.hb); S.hb = null; return; }
    const want = t >= 15 ? 2 : t >= 7 ? 1 : 0;
    if (want !== ph) { ph = want; stop(S.hb); S.hb = HT.audio(P.heart[want], 'sfx', { loop: true, volume: .9 }); }
    if (S.hb) HT.setVolume(S.hb, clamp(t < 15 ? .9 : .9 * (1 - (t - 15) / 15)));
  }, 200);
}
function emilFx(dt) {
  if (!S.fx) return; S.blur = Math.max(S.floor, S.blur - dt * .25);
  const b = S.blur > .05 && !HT.lowfx ? `blur(${S.blur.toFixed(2)}px)` : 'none';
  S.fx.style.backdropFilter = S.fx.style.webkitBackdropFilter = b; S.fx.style.background = `rgba(175,8,8,${S.red.toFixed(3)})`;
}

/* ---------- ambience: something is NEAR ---------- */
function nearTick(dt) {
  const want = A.isNear() && !A.G.over && !S.emil;
  S.nearVol += ((want ? .5 : 0) - S.nearVol) * Math.min(1, dt * 1.3);
  if (want && !S.nearA) S.nearA = HT.audio(P.near, 'sfx', { loop: true, volume: 0 });
  if (S.nearA) { HT.setVolume(S.nearA, clamp(S.nearVol)); if (!want && S.nearVol < .01) { stop(S.nearA); HT.release(S.nearA); S.nearA = null; } }
}

/* ---------- main hooks ---------- */
function tick(dt, only) {
  if (!A || only === 'none') return; const G = A.G;
  if (only) { emilTick(dt); emilFx(dt); return; }
  if (S.call === 'idle' && S.calls < 1 && G.t >= S.nextCall && canStart() && !G.anomaly && !S.emil && G.t < A.seconds() - 20) startRing();
  if (S.call === 'ringing') { S.ringT += dt; if (S.ringT >= ((S.cfg && S.cfg.ignore) || CALL.ignore)) playMessage(true); } else if (S.call === 'playing') S.callT += dt;
  emilTick(dt); emilFx(dt); nearTick(dt);
}
function startNight() {
  cancelCall(); stop(S.hb); clearInterval(S.hbIv); stop(S.nearA); S.nearA = null; S.nearVol = 0;
  S.cfg = callCfg(); Object.assign(S, { calls: 0, nextCall: S.cfg ? rnd(...(S.cfg.first || CALL.first)) : Infinity, emil: false, emilP: 0, emilNeed: rnd(...(A.mode === 'nightmare' ? E().awayNightmare : E().away)), emilCount: 0, blur: 0, floor: 0, red: 0, cleared: 0 });
  A.G.emil = false; emilFx(0);
}
function silence() { cancelCall(); clearInterval(S.hbIv); [S.hb, S.nearA, S.incoming].forEach(stop); S.hb = S.nearA = null; if (S.emil) { S.emil = false; if (A) A.G.emil = false; } }
function laugh() { try { A.sfx(`Assets/Sound/anoLaugh/${pick(LAUGHS)}.ogg`, { vol: .75 }); } catch (e) {} if (++S.cleared >= 5) U('exterminator'); }
function status() {
  if (!A || !A.G.running || A.G.over) return null;
  if (S.emil) return { lvl: 'danger', txt: `EMIL is here! Face RIGHT (not the notebook) for ${E().stare} seconds. Looked: ${S.emilProg.toFixed(1)}s of ${E().stare}. ${Math.max(0, E().window - (A.G.t - S.emilT0)).toFixed(0)}s left or she jumpscares you (harmless, but it blurs and reddens your screen).` };
  if (S.call === 'ringing') return { lvl: 'ok', txt: 'Jen is calling (harmless). Play message in the notebook, or it plays by itself in 5 seconds.' };
  if (S.call === 'playing') return { lvl: 'ok', txt: "Jen's message is playing (harmless). End message in the notebook, or let it finish." };
  return null;
}
function forceCall(id) { const c = (A.D.calls || []).find(x => x.id === id) || callCfg(); if (!c || S.call !== 'idle') return; S.cfg = c; startRing(); }
function forceEmil() { if (!S.emil && !A.G.anomaly) { S.emilCount = S.emilCount || 0; emilStart(); } }

/* ---------- easter eggs ---------- */
function eggs() {
  const door = document.createElement('div'); door.className = 'doorspot'; A.pan.appendChild(door);
  door.addEventListener('pointerdown', () => {
    if (!A.G.running || A.G.over) return; const n = performance.now(); S.knocks = S.knocks.filter(t => n - t < 8000); S.knocks.push(n); try { SND.thud(rnd(-.3, .3), .5); } catch (e) {}
    if (S.knocks.length >= 5) { S.knocks = []; setTimeout(() => { try { SND.whisper(-.4); SND.thud(.6, .6); } catch (e) {} }, 900); U('whos_there'); }
  });
  A.clockEl.style.pointerEvents = 'auto';
  A.clockEl.addEventListener('pointerdown', () => {
    if (!A.G.running || A.G.over) return; const n = performance.now(); S.clicks = S.clicks.filter(t => n - t < 6000); S.clicks.push(n);
    if (S.clicks.length >= 10) { S.clicks = []; try { SND.static(.5, .25); SND.whisper(0); } catch (e) {} U('tick_tock'); }
  });
}
function attach(api) { A = api; S.fx = document.createElement('div'); S.fx.className = 'emilfx'; A.stage.appendChild(S.fx); eggs(); }
return { attach, tick, startNight, silence, laugh, menuHtml: callHtml, callAct, status, forceEmil, forceCall, emilOn: () => S.emil, get S() { return S; } };
})();

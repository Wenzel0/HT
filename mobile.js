/* Mobile layer. Load after gamedata.js and before shell.js. The PC code stays as it is. */
(() => {
const page = location.pathname.split('/').pop().toLowerCase();
/* weak phone: lighter settings, applied once so the player can change them afterwards */
try { if (!localStorage.getItem('ht_auto')) {
  if ((navigator.deviceMemory || 8) <= 4 || (navigator.hardwareConcurrency || 8) <= 4) {
    const s = JSON.parse(localStorage.getItem('ht_settings') || '{}');
    Object.assign(s, { lowgfx: true, gpuOff: true, compat: true, res: 75, grain: false, motionBlur: false, glitch: false, fisheye: false, catfish: false, lens: false });
    localStorage.setItem('ht_settings', JSON.stringify(s));
  }
  localStorage.setItem('ht_auto', '1');
} } catch (e) {}
/* real resolution: the app renders the whole page smaller and stretches it, so HT's own scaling stays off */
const raw = () => { try { return JSON.parse(localStorage.getItem('ht_settings') || '{}'); } catch (e) { return {}; } };
const applyRes = v => { const weak = (navigator.deviceMemory || 8) <= 4; const n = v === 'auto' || !v ? (weak ? 75 : 100) : +v; if (window.HTApp) HTApp.resolution(Math.min(100, Math.max(25, n || 100))); };
applyRes(raw().res);
if (window.HTData) { const load = HTData.loadSettings, save = HTData.saveSettings;
  if (page === 'options.html') HTData.saveSettings = s => { save(s); applyRes(s.res); };
  else { HTData.loadSettings = () => Object.assign(load(), { res: '100' }); HTData.saveSettings = s => save(Object.assign({}, s, { res: raw().res || 'auto' })); } }
let tilt = 0, aim = 0, side = 0, last = 0;
addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity, r = e.rotationRate; if (!g) return; const angle = screen.orientation ? screen.orientation.angle : 90;
  tilt = Math.atan2((g.y || 0) * (angle === 270 ? -1 : 1), Math.hypot(g.x || 0, g.z || 0)) * 57.3;
  const now = Date.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
  if (r) aim = Math.max(-45, Math.min(45, aim - ((r.alpha || 0) * (g.x || 0) + (r.beta || 0) * (g.y || 0) + (r.gamma || 0) * (g.z || 0)) / 9.8 * dt)); });
/* -1 (left) to 1 (right) */
const gyroValue = () => { const S = raw(), k = (S.gyroSens || 5) / 5, deg = (S.gyro === 'aim' ? aim : tilt) * (S.gyroInvert ? -1 : 1);
  if (S.gyroInput === 'analog') return Math.max(-1, Math.min(1, deg * k / 45)); return deg * k > 8 ? 1 : deg * k < -8 ? -1 : 0; };
const buzz = ms => { const S = raw(); if (S.haptics && window.HTApp) HTApp.vibrate(ms, S.hapticPower || 160); };
/* a finger behaves like a cursor */
let touched = 0, over = [];
const fire = (el, type, t) => el.dispatchEvent(new MouseEvent(type, { bubbles: !/enter|leave/.test(type), clientX: t ? t.clientX : 0, clientY: t ? t.clientY : 0 }));
function move(t) {
  const now = []; for (let e = t && document.elementFromPoint(t.clientX, t.clientY); e; e = e.parentElement) now.push(e);
  over.filter(e => !now.includes(e)).forEach(e => { e.classList.remove('th-hover'); fire(e, 'mouseleave'); });
  now.filter(e => !over.includes(e)).reverse().forEach(e => { e.classList.add('th-hover'); fire(e, 'mouseenter', t); });
  over = now; if (now[0]) fire(now[0], 'mousemove', t);
}
for (const n of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) addEventListener(n, e => { touched = Date.now(); move(/end|cancel/.test(n) ? null : e.touches[0]); }, { capture: true, passive: true });
for (const n of ['mouseenter', 'mouseleave', 'mouseover', 'mouseout']) addEventListener(n, e => { if (e.isTrusted && Date.now() - touched < 900) e.stopImmediatePropagation(); }, true);
/* :hover follows the finger, so buttons do not stay lit after a tap */
function fixHover(list) { for (const r of list) { if (r.cssRules) fixHover(r.cssRules); if (r.selectorText && r.selectorText.includes(':hover')) r.selectorText = r.selectorText.replace(/:hover/g, '.th-hover'); } }
function openSettings(inGame, only) {
  const S = raw(), box = document.createElement('div'); box.id = 'mset';
  const set = (k, v) => { const n = raw(); n[k] = v; localStorage.setItem('ht_settings', JSON.stringify(n)); if (window.HT) HT.S[k] = v; if (k === 'res') applyRes(v); };
  const sel = (k, label, list, def) => ({ k, label, list, def }), onoff = [[false, 'Off'], [true, 'On']];
  const K = { left: 'f', right: 'j', notebook: 'e', up: 'w', down: 's', select: 'enter', cassette: 'i', cassPlay: 'k' };
  const names = { left: 'Look left', right: 'Look right', notebook: 'Notebook', up: 'Select up', down: 'Select down', select: 'Confirm', cassette: 'Cassette', cassPlay: 'Cassette play' };
  const feel = [sel('gyro', 'Tilt mode', [['off', 'Off'], ['steer', 'Tilt steering'], ['aim', 'Gyro aiming']], 'off'), sel('haptics', 'Haptics', onoff, false)];
  const tabs = {
    Display: [sel('fps', 'FPS counter', onoff, false), sel('fpsLimit', 'FPS limit', [[0, 'Unlimited'], [120, '120'], [60, '60'], [30, '30']], 0), sel('wide', 'Wide view', onoff, true), sel('res', 'Resolution', [['100', '100%'], ['75', '75%'], ['50', '50%'], ['35', '35%'], ['25', '25%']], '100'), sel('pix', 'Pixel look', [['off', 'Off'], ['on', 'On']], 'off')],
    Graphics: [sel('camMove', 'Camera movement', [[0, 'Off'], [0.5, 'Low'], [1, 'Normal'], [1.5, 'High']], 1), sel('reduceFlash', 'Reduce flashing', onoff, false)],
    Controls: [sel('keyboard', 'Keyboard controls', onoff, true), sel('keyDebug', 'Key debug', onoff, false)],
    Gameplay: [sel('camMode', 'Camera control', [['edge', 'Edged buttons'], ['follow', 'Follow your Touch']], 'edge')].concat(feel) };
  const head = document.createElement('div'), body = document.createElement('div'); box.append(head, body);
  let timer;
  const add = (label, el) => { const row = document.createElement('label'); row.textContent = label; row.appendChild(el); body.appendChild(row); return el; };
  const choose = (r, again) => { const pick = document.createElement('select'); for (const [v, t] of r.list) pick.add(new Option(t, String(v)));
    const cur = raw()[r.k]; pick.value = String(r.list.some(o => String(o[0]) === String(cur)) ? cur : r.def);
    pick.onchange = () => { set(r.k, r.list.find(o => String(o[0]) === pick.value)[0]); aim = 0; if (r.k === 'haptics') buzz(80); again(); }; add(r.label, pick); };
  const slider = (k, label, min, max, def) => { const i = document.createElement('input'); i.type = 'range'; i.min = min; i.max = max; i.value = raw()[k] || def; i.onchange = () => { set(k, +i.value); if (k === 'hapticPower') buzz(120); }; add(label, i); };
  const show = name => { clearInterval(timer); body.textContent = ''; [...head.children].forEach(b => b.classList.toggle('on', b.textContent === name));
    for (const r of tabs[name]) choose(r, () => show(name));
    if (name === 'Controls') for (const k in names) { const b = document.createElement('button'), keys = () => Object.assign({}, K, raw().keys); b.textContent = keys()[k].toUpperCase();
      b.onclick = () => { b.textContent = 'Press a key'; addEventListener('keydown', e => { e.preventDefault(); e.stopImmediatePropagation(); const n = keys(), v = e.key.toLowerCase(); for (const o in n) if (n[o] === v) n[o] = n[k]; n[k] = v; set('keys', n); show(name); }, { capture: true, once: true }); }; add(names[k], b); }
    if (name !== 'Gameplay') return;
    if (raw().haptics) slider('hapticPower', 'Vibration intensity', 30, 255, 160);
    if (!raw().gyro || raw().gyro === 'off') return;
    choose(sel('gyroInput', 'Input type', [['digital', 'Digital / Threshold'], ['analog', 'Analog / Linear']], 'digital'), () => show(name));
    choose(sel('gyroInvert', 'Invert direction', onoff, false), () => show(name)); slider('gyroSens', 'Tilt sensitivity', 1, 10, 5);
    const test = document.createElement('div'), view = document.createElement('img'), centre = document.createElement('button'); test.id = 'gtest'; view.src = 'Assets/Game/None.png'; test.appendChild(view);
    centre.textContent = 'Recentre'; centre.onclick = () => { aim = 0; }; body.append(test, centre);
    let x = 50; timer = setInterval(() => { const v = gyroValue(); x = raw().gyroInput === 'analog' ? (v + 1) * 50 : Math.max(0, Math.min(100, x + v * 3)); view.style.transform = 'translateX(' + (-x / 100 * (view.offsetWidth - test.clientWidth)) + 'px)'; }, 30); };
  for (const name in tabs) { if (only && name !== only) continue; const b = document.createElement('button'); b.textContent = name; b.onclick = () => show(name); head.appendChild(b); }
  const done = document.createElement('button'); done.textContent = 'Back'; done.onclick = () => { clearInterval(timer); box.remove(); }; box.appendChild(done);
  document.body.appendChild(box); show(only || 'Display');
}
const setCss = '#mset{position:fixed;inset:0;z-index:999;background:rgba(5,3,3,.96);color:#e8e2d0;font:16px "Courier New",monospace;overflow:auto;text-align:center;padding:12px;touch-action:pan-y}#mset button{font:15px "Courier New",monospace;color:#e8e2d0;background:#150809;border:1px solid #000;padding:6px 12px;margin:3px}#mset button.on{background:#6b0d12}#mset label{display:flex;justify-content:space-between;align-items:center;max-width:560px;margin:7px auto}#mset select{font:15px "Courier New",monospace;background:#111;color:#eee;padding:8px}#gtest{width:300px;height:150px;margin:10px auto;overflow:hidden;border:2px solid #6b0d12}#gtest img{height:100%;min-width:160%;object-fit:cover;display:block}';
addEventListener('click', e => { if (/nightmare/i.test((e.target.textContent || '').slice(0, 40))) buzz(250); }, true);
const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };
addEventListener('DOMContentLoaded', () => {
  if ('ontouchstart' in window) for (const s of document.styleSheets) try { fixHover(s.cssRules); } catch (e) {}
  if (window.HT && window.HTApp) HT.quit = () => HTApp.quit();
  /* Game tab: update check and auto-update (needs app 1.1.0 or newer) */
  if (page === 'options.html' && window.HTApp && HTApp.checkUpdate) {
    const panel = () => { const box = document.createElement('div'); box.id = 'mset';
      const title = document.createElement('h2'), check = document.createElement('button'), auto = document.createElement('button'), back = document.createElement('button');
      title.textContent = 'GAME'; check.textContent = 'Check for updates'; check.onclick = () => HTApp.checkUpdate();
      const label = () => { auto.textContent = 'Auto-update: ' + (HTApp.isAuto() ? 'On' : 'Off'); }; auto.onclick = () => { HTApp.setAuto(!HTApp.isAuto()); label(); }; label();
      back.textContent = 'Back'; back.onclick = () => box.remove();
      for (const e of [title, check, auto, back]) { if (e !== title) e.style.cssText = 'display:block;margin:14px auto;min-width:320px;font-size:22px;padding:14px'; box.appendChild(e); }
      document.body.appendChild(box); };
    const addTab = () => { const tabs = document.querySelector('.tabs'); if (!tabs || tabs.querySelector('#mgame')) return; const t = document.createElement('div'); t.id = 'mgame'; t.className = 'tab'; t.textContent = 'GAME'; t.addEventListener('click', e => { e.stopPropagation(); panel(); }); tabs.appendChild(t); };
    addTab(); new MutationObserver(addTab).observe(document.body, { childList: true, subtree: true });
  }
  css('*{-webkit-tap-highlight-color:transparent}' + setCss);
  /* achievement popup: small, top centre, tap to dismiss */
  css('#achBox{position:fixed!important;top:6px!important;left:50%!important;right:auto!important;bottom:auto!important;width:max-content!important;max-width:96vw!important;transform:translateX(-50%)!important;display:flex;flex-direction:column;align-items:center;z-index:2147483000!important}#achBox .ach-t{zoom:.55;pointer-events:auto!important;cursor:pointer;margin:4px 0!important;transform:translateY(-20px)!important}#achBox .ach-t.in{transform:none!important}');
  addEventListener('click', e => { const t = e.target.closest && e.target.closest('.ach-t'); if (t) { e.stopPropagation(); t.remove(); } }, true);
  if (page === 'options.html') new MutationObserver(() => { const tab = [...document.querySelectorAll('.tab.on,.tab.active,.tab.sel')][0], pane = document.querySelector('.pane');
    if (!pane || pane.querySelector('#mfeel') || !/camera control|edged buttons/i.test(pane.textContent)) return; const b = document.createElement('button'); b.id = 'mfeel'; b.className = 'btn'; b.textContent = 'Tilt and Haptics'; b.onclick = () => openSettings(false, 'Gameplay'); pane.appendChild(b); }).observe(document.body, { childList: true, subtree: true });
  if (page === 'index.html') { const hide = () => document.querySelectorAll('body *').forEach(e => { if (!e.children.length && /^game editor$/i.test(e.textContent.trim())) (e.closest('button,a,li,.mbtn') || e).style.display = 'none'; }); hide(); new MutationObserver(hide).observe(document.body, { childList: true, subtree: true }); }
  if (page === 'options.html' || page === 'achievements.html') {
    css('.tab{font-size:27px!important;padding:13px 26px 13px 18px!important}.btn,button{font-size:23px!important;padding:12px 22px!important}.row{padding:14px 0!important}.row label{font-size:21px!important}.row .help{font-size:17px!important;color:#b5ada0!important}select,.val{font-size:19px!important}.tg{zoom:1.35}');
    const done = new WeakSet();
    const t0 = e => /^\d+ ?fps$/i.test(e.textContent.trim()) ? 'fps' : '';
    const tidy = () => document.querySelectorAll('body *').forEach(e => {
      if (done.has(e) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; done.add(e);
      if (/fps/i.test(e.id + e.className + t0(e))) return; const size = parseFloat(getComputedStyle(e).fontSize); if (size < 17) e.style.fontSize = Math.round(size * 1.3) + 'px';
      const row = e.closest('.row'), t = e.textContent.trim();
      if (row && /^(fullscreen|window size|keyboard controls|compatibility.*|gpu.*)$/i.test(t)) row.style.display = 'none';
      e.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/Classic: hover the screen edges/, 'Edged buttons').replace(/Follow the cursor/, 'Follow your Touch').replace(/your mouse/gi, 'your finger').replace(/\bPC\b|computer monitor/g, 'phone'); });
    });
    tidy(); new MutationObserver(tidy).observe(document.body, { childList: true, subtree: true });
  }
  if (page !== 'game.html') return;
  /* lighter notebook */
  css('html,body{touch-action:none}.notebook,.notebook *,.notebook.open .nb-glass{filter:none!important;box-shadow:none!important;text-shadow:none!important;animation:none!important}.notebook{will-change:bottom}#pause button{display:block;width:280px;margin:12px auto;font-size:24px;padding:14px;position:relative;overflow:hidden}#pause i{position:absolute;left:0;bottom:0;height:6px;width:0;background:#e0141c}');
  const box = document.getElementById('pause'); if (!box) return;
  const hold = (btn, label, act) => { btn.textContent = label; const bar = document.createElement('i'); btn.appendChild(bar); let timer;
    const stop = () => { clearTimeout(timer); bar.style.transition = 'width .2s'; bar.style.width = '0'; btn.style.transform = ''; };
    btn.addEventListener('pointerdown', () => { bar.style.transition = 'width 1s linear'; bar.style.width = '100%'; btn.style.transition = 'transform 1s linear'; btn.style.transform = 'scale(.92)'; timer = setTimeout(act, 1000); });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(n, stop);
    btn.oncontextmenu = e => e.preventDefault(); };
  const old = document.getElementById('pMenu'), menuBtn = old.cloneNode(false); old.replaceWith(menuBtn);
  const opts = document.createElement('button'); opts.textContent = 'Settings'; opts.onclick = () => openSettings(true); box.insertBefore(opts, menuBtn);
  const exit = document.createElement('button'); box.appendChild(exit);
  const keys = document.createElement('div'); keys.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:998;color:#9f9;font:16px monospace;pointer-events:none'; document.body.appendChild(keys);
  addEventListener('keydown', e => { keys.textContent = raw().keyDebug ? 'key: ' + e.key : ''; });
  setInterval(() => { const S = raw(), live = S.gyro && S.gyro !== 'off' && !box.classList.contains('on') && !document.getElementById('mset'), v = live ? gyroValue() : 0, stage = document.getElementById('stage');
    const zone = n => document.getElementById(n < 0 ? 'navL' : 'navR');
    if (live && S.gyroInput === 'analog' && stage) { HT.S.camMode = 'follow'; const r = stage.getBoundingClientRect(); fire(stage, 'mousemove', { clientX: r.left + (v + 1) / 2 * r.width, clientY: r.top }); return; }
    HT.S.camMode = S.camMode || 'edge'; const next = Math.round(v); if (next === side) return;
    if (side && zone(side)) fire(zone(side), 'mouseleave'); if (next && zone(next)) fire(zone(next), 'mouseenter'); side = next; }, 33);
  if (window.FX) { const play = FX.playJumpscare; FX.playJumpscare = function () { buzz(700); return play.apply(this, arguments); }; }
  setTimeout(() => { menuBtn.onclick = null; }, 0);
  hold(menuBtn, 'Main Menu', () => { if (window.HF) HF.silence(); HT.stopAll(); HT.go('Index.html', 400); });
  hold(exit, 'Exit Game', () => HT.quit());
  window.__back = () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; };
});
})();

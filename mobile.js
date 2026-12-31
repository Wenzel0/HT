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
/* gyroscope: roll the phone like a wheel */
let tilt = 0, side = 0;
addEventListener('devicemotion', e => { const g = e.accelerationIncludingGravity; if (!g) return; const angle = screen.orientation ? screen.orientation.angle : 90; tilt = (g.y || 0) * (angle === 270 ? -1 : 1); });
const gyroSide = () => { const S = raw(), limit = 4.5 - (S.gyroSens || 5) * 0.35; return tilt > limit ? 1 : tilt < -limit ? -1 : 0; };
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
function openSettings(inGame) {
  const S = raw(), box = document.createElement('div'); box.id = 'mset';
  const set = (k, v) => { const n = raw(); n[k] = v; localStorage.setItem('ht_settings', JSON.stringify(n)); if (window.HT) HT.S[k] = v; if (k === 'res') applyRes(v); };
  const sel = (k, label, list, def) => ({ k, label, list, def });
  const onoff = [[false, 'Off'], [true, 'On']];
  const gyro = [sel('gyro', 'Gyroscope tilt', onoff, false)];
  const tabs = !inGame ? { Gyroscope: gyro } : {
    Display: [sel('fps', 'FPS counter', onoff, false), sel('fpsLimit', 'FPS limit', [[0, 'None'], [30, '30'], [45, '45'], [60, '60']], 0), sel('wide', 'Wide view', onoff, true), sel('res', 'Resolution', [['100', '100%'], ['75', '75%'], ['50', '50%'], ['35', '35%'], ['25', '25%']], '100'), sel('pix', 'Pixel look', [['off', 'Off'], ['on', 'On']], 'off')],
    Graphics: [sel('camMove', 'Camera movement', [[0, 'Off'], [0.5, 'Half'], [1, 'Full']], 1), sel('reduceFlash', 'Reduce flashing', onoff, false)],
    Controls: [sel('keyDebug', 'Keyboard key debug', onoff, false)],
    Gameplay: [sel('camMode', 'Camera control', [['edge', 'Edge buttons'], ['follow', 'Follow your touch']], 'edge')].concat(gyro) };
  const head = document.createElement('div'), body = document.createElement('div'); box.append(head, body);
  let timer;
  const show = name => { clearInterval(timer); body.textContent = ''; [...head.children].forEach(b => b.classList.toggle('on', b.textContent === name));
    for (const r of tabs[name]) { const row = document.createElement('label'), pick = document.createElement('select'); row.textContent = r.label;
      for (const [v, t] of r.list) pick.add(new Option(t, String(v)));
      const cur = raw()[r.k]; pick.value = String(r.list.some(o => String(o[0]) === String(cur)) ? cur : r.def);
      pick.onchange = () => { set(r.k, r.list.find(o => String(o[0]) === pick.value)[0]); if (r.k === 'gyro') show(name); };
      row.appendChild(pick); body.appendChild(row); }
    if (tabs[name].some(r => r.k === 'gyro') && raw().gyro) {
      const row = document.createElement('label'), range = document.createElement('input'), test = document.createElement('div'), view = document.createElement('div');
      row.textContent = 'Tilt sensitivity'; range.type = 'range'; range.min = 1; range.max = 10; range.value = raw().gyroSens || 5; range.oninput = () => set('gyroSens', +range.value); row.appendChild(range);
      test.id = 'gtest'; test.appendChild(view); body.append(row, test);
      let x = 50; timer = setInterval(() => { x = Math.max(0, Math.min(100, x + gyroSide() * 3)); view.style.transform = 'translateX(' + (-x / 2) + '%)'; }, 30); }
    else if (inGame) { const p = document.createElement('p'); p.textContent = 'Some changes apply from the next night.'; body.appendChild(p); } };
  for (const name in tabs) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => show(name); head.appendChild(b); }
  const done = document.createElement('button'); done.textContent = 'Back'; done.onclick = () => { clearInterval(timer); box.remove(); }; box.appendChild(done);
  document.body.appendChild(box); show(Object.keys(tabs)[0]);
}
const setCss = '#mset{position:fixed;inset:0;z-index:999;background:rgba(5,3,3,.96);color:#e8e2d0;font:20px "Courier New",monospace;overflow:auto;text-align:center;padding:12px;touch-action:pan-y}#mset button{font:20px "Courier New",monospace;color:#e8e2d0;background:#150809;border:1px solid #000;padding:10px 18px;margin:4px}#mset button.on{background:#6b0d12}#mset label{display:flex;justify-content:space-between;align-items:center;max-width:560px;margin:12px auto}#mset select{font:19px "Courier New",monospace;background:#111;color:#eee;padding:8px}#gtest{width:320px;height:130px;margin:10px auto;overflow:hidden;border:2px solid #6b0d12}#gtest div{width:200%;height:100%;background:repeating-linear-gradient(90deg,#1b1416 0 60px,#35191c 60px 66px,#0d0a0b 66px 130px)}';
const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };
addEventListener('DOMContentLoaded', () => {
  if ('ontouchstart' in window) for (const s of document.styleSheets) try { fixHover(s.cssRules); } catch (e) {}
  if (window.HT && window.HTApp) HT.quit = () => HTApp.quit();
  css('*{-webkit-tap-highlight-color:transparent}' + setCss);
  if (page === 'options.html') { const b = document.createElement('button'); b.className = 'btn'; b.textContent = 'Gyroscope'; b.onclick = () => openSettings(false); (document.querySelector('.bar') || document.body).appendChild(b); }
  if (page === 'index.html') { const hide = () => document.querySelectorAll('body *').forEach(e => { if (!e.children.length && /^game editor$/i.test(e.textContent.trim())) (e.closest('button,a,li,.mbtn') || e).style.display = 'none'; }); hide(); new MutationObserver(hide).observe(document.body, { childList: true, subtree: true }); }
  if (page === 'options.html' || page === 'achievements.html') {
    css('.tab{font-size:27px!important;padding:13px 26px 13px 18px!important}.btn,button{font-size:23px!important;padding:12px 22px!important}.row{padding:14px 0!important}.row label{font-size:21px!important}.row .help{font-size:17px!important;color:#b5ada0!important}select,.val{font-size:19px!important}.tg{zoom:1.35}');
    const done = new WeakSet();
    const tidy = () => document.querySelectorAll('body *').forEach(e => {
      if (done.has(e) || ![...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) return; done.add(e);
      const size = parseFloat(getComputedStyle(e).fontSize); if (size < 17) e.style.fontSize = Math.round(size * 1.3) + 'px';
      const row = e.closest('.row'), t = e.textContent.trim();
      if (row && /^(fullscreen|window size|keyboard controls|compatibility.*|gpu.*)$/i.test(t)) row.style.display = 'none';
      e.childNodes.forEach(n => { if (n.nodeType === 3) n.textContent = n.textContent.replace(/your mouse/gi, 'your finger').replace(/\bPC\b|computer monitor/g, 'phone'); });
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
  setInterval(() => { const next = raw().gyro && !box.classList.contains('on') ? gyroSide() : 0; if (next === side) return;
    const zone = v => document.getElementById(v < 0 ? 'navL' : 'navR');
    if (side && zone(side)) fire(zone(side), 'mouseleave'); if (next && zone(next)) fire(zone(next), 'mouseenter'); side = next; }, 60);
  setTimeout(() => { menuBtn.onclick = null; }, 0);
  hold(menuBtn, 'Main Menu', () => { if (window.HF) HF.silence(); HT.stopAll(); HT.go('Index.html', 400); });
  hold(exit, 'Exit Game', () => HT.quit());
  window.__back = () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; };
});
})();

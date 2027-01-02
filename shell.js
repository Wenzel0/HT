/* shell.js - shared page shell: render-resolution, pixel look, stage scaling, volumes, page fades, FPS counter */
window.HT = (() => {
'use strict';
const S = HTData.loadSettings(), root = document.documentElement, api = window.HTAPI || null;
const res = S.res === 'auto' ? ((navigator.deviceMemory || 8) <= 2 ? 50 : 100) : Math.min(100, Math.max(20, +S.res || 100));
const R = res / 100, low = R < 1, pix = S.pix === 'auto' ? low : S.pix === 'on';
const HT = { S, R, low, res, pix, api, W: 865, H: 616, s: 1, onfit: [] };
if (low) root.classList.add('hp-low'); if (pix) root.classList.add('hp-px'); if (S.lowgfx || low) root.classList.add('lowgfx');
HT.lowfx = !!(S.lowgfx || low);

function fit() {
  const vw = innerWidth * R, vh = innerHeight * R;
  if (low) { root.style.setProperty('--hpw', vw + 'px'); root.style.setProperty('--hph', vh + 'px'); root.style.setProperty('--hpk', 1 / R); }
  document.querySelectorAll('.stage').forEach(el => {
    const fixed = el.classList.contains('fixed'), wide = S.wide && !fixed;
    const W = wide ? Math.min(el.classList.contains('full') ? 4000 : 1180, Math.max(865, Math.round(616 * vw / vh))) : 865;
    const s = Math.min(vw / W, vh / 616);
    el.style.width = W + 'px'; el.style.transform = 'translate(-50%,-50%) scale(' + s + ')';
    if (el.id === 'stage' || !HT.stageEl) { HT.stageEl = el; HT.W = W; HT.s = s; }
  });
  HT.onfit.forEach(f => f(HT.W, HT.H, HT.s));
}
HT.fit = fit;
addEventListener('resize', fit);
function boot() {
  fit();
  if (low) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add('hp-on')));   // scale up only after the small layer exists
  const f = document.createElement('div'); f.className = 'ht-fade'; document.body.appendChild(f); HT.fadeEl = f;
  if (S.fps) { const m = document.createElement('div'); m.className = 'ht-fps'; document.body.appendChild(m); let n = 0, t0 = performance.now(); (function loop(t) { n++; if (t - t0 >= 500) { m.textContent = Math.round(n * 1000 / (t - t0)) + ' FPS'; n = 0; t0 = t; } requestAnimationFrame(loop); })(t0); }
}
if (document.body) boot(); else document.addEventListener('DOMContentLoaded', boot);
if (low) { root.style.setProperty('--hpw', innerWidth * R + 'px'); root.style.setProperty('--hph', innerHeight * R + 'px'); root.style.setProperty('--hpk', 1 / R); }

/* audio: master x (music|sfx) x per-sound volume */
const clamp = v => Math.max(0, Math.min(1, v));
HT.vol = kind => (S.master / 100) * ((kind === 'music' ? S.music : S.sfx) / 100);
const live = new Set();
HT.audio = (src, kind = 'sfx', o = {}) => {
  const a = new Audio(src); a._k = kind; a._v = o.volume == null ? 1 : o.volume; a.volume = clamp(HT.vol(kind) * a._v); a.loop = !!o.loop;
  live.add(a); a.addEventListener('ended', () => live.delete(a)); a.addEventListener('error', () => live.delete(a));
  if (o.play !== false) a.play().catch(() => {}); return a;
};
HT.setVolume = (a, v) => { a._v = v; a.volume = clamp(HT.vol(a._k) * v); };
HT.live = live;
HT.release = a => live.delete(a);
HT.pauseAll = () => live.forEach(a => a.pause());
HT.resumeAll = () => live.forEach(a => { if (!a.ended) a.play().catch(() => {}); });
HT.stopAll = () => { live.forEach(a => { try { a.pause(); } catch (e) {} }); live.clear(); };
HT.go = (url, ms = 600) => { if (HT.q.get('pe') === '1') return; if (HT.fadeEl) { HT.fadeEl.style.transition = 'opacity ' + ms + 'ms'; HT.fadeEl.style.opacity = 1; } setTimeout(() => { location.href = url; }, ms); };
HT.quit = () => { if (api) api.quit(); else window.close(); };
HT.toggleFullscreen = () => { if (api) api.toggleFullscreen(); else if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen(); };
HT.open = url => { if (api) api.openExternal(url); else window.open(url, '_blank'); };
HT.q = new URLSearchParams(location.search);
HT.limiter = () => { const lim = +S.fpsLimit || 0; let last = 0; return t => { if (!lim) return true; if (t - last >= 1000 / lim - 1) { last = t; return true; } return false; }; };
HT.pick = a => a[Math.floor(Math.random() * a.length)];
HT.rnd = (a, b) => a + Math.random() * (b - a);
return HT;
})();

/* Low resolution for EVERYTHING: a mosaic filter on the whole page also catches video, canvas, animations and text, which the scaled layer leaves sharp. */
(() => {
  const n = Math.round(1 / HT.R);
  if (n < 2 || HT.S.pix === 'off' || HT.q.get('pe') === '1' || /GameEditor/i.test(location.pathname)) return;
  const add = () => {
    const c = Math.floor(n / 2), r = Math.ceil((n - 1) / 2);
    document.body.insertAdjacentHTML('beforeend', `<svg width="0" height="0" style="position:absolute"><filter id="ht-px" x="0" y="0" width="100%" height="100%" filterUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feFlood x="${c}" y="${c}" width="1" height="1"/><feComposite width="${n}" height="${n}"/><feTile result="t"/><feComposite in="SourceGraphic" in2="t" operator="in"/><feMorphology operator="dilate" radius="${r}"/></filter></svg>`);
    document.documentElement.style.filter = 'url(#ht-px)';
  };
  if (document.body) add(); else document.addEventListener('DOMContentLoaded', add);
})();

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
const css = t => { const s = document.createElement('style'); s.textContent = t; document.head.appendChild(s); };
addEventListener('DOMContentLoaded', () => {
  if ('ontouchstart' in window) for (const s of document.styleSheets) try { fixHover(s.cssRules); } catch (e) {}
  if (window.HT && window.HTApp) HT.quit = () => HTApp.quit();
  css('*{-webkit-tap-highlight-color:transparent}');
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
  const hold = (btn, label, act) => { btn.textContent = label + ' (hold)'; const bar = document.createElement('i'); btn.appendChild(bar); let timer;
    const stop = () => { clearTimeout(timer); bar.style.transition = 'width .2s'; bar.style.width = '0'; btn.style.transform = ''; };
    btn.addEventListener('pointerdown', () => { bar.style.transition = 'width 3s linear'; bar.style.width = '100%'; btn.style.transition = 'transform 3s linear'; btn.style.transform = 'scale(.92)'; timer = setTimeout(act, 3000); });
    for (const n of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(n, stop);
    btn.oncontextmenu = e => e.preventDefault(); };
  const old = document.getElementById('pMenu'), menuBtn = old.cloneNode(false); old.replaceWith(menuBtn);
  const exit = document.createElement('button'); box.appendChild(exit);
  setTimeout(() => { menuBtn.onclick = null; }, 0);
  hold(menuBtn, 'Main Menu', () => { if (window.HF) HF.silence(); HT.stopAll(); HT.go('Index.html', 400); });
  hold(exit, 'Exit Game', () => HT.quit());
  window.__back = () => { dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return true; };
});
})();

/* subs.js - subtitles: font, colour, effects, typing sound, in / loop / out animations. Used by phone calls, scripted nights and the editor previews. */
window.SUB = (() => {
'use strict';
const FONTS = [['Georgia, serif', 'Georgia (serif)'], ['"Courier New", monospace', 'Courier New (typewriter)'], ['Impact, "Arial Black", sans-serif', 'Impact'], ['Arial, sans-serif', 'Arial'], ['"Times New Roman", serif', 'Times New Roman'], ['"Lucida Console", monospace', 'Lucida Console'], ['"Brush Script MT", cursive', 'Brush Script (handwritten)'], ['"Comic Sans MS", cursive', 'Comic Sans'], ['Consolas, monospace', 'Consolas']];
let host = null; const boxes = {}, loaded = {}; let fid = 0;
const css = document.createElement('style'); css.textContent = `
.subs-pos{position:absolute;left:0;right:0;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;padding:0 6%;box-sizing:border-box}
.subs-pos.bottom{bottom:46px}.subs-pos.top{top:56px}.subs-pos.center{top:50%;transform:translateY(-50%)}
.sub{max-width:92%;text-align:center;line-height:1.25;padding:6px 16px;border-radius:4px;will-change:transform,opacity}
.sub .t{display:inline-block}
.sub .t.fx-glitch{animation:sub-gl .35s infinite}.sub .t.fx-shake{animation:sub-sh .12s infinite}.sub .t.fx-flicker{animation:sub-fl .9s infinite}.sub .t.fx-glow{animation:sub-gw 1.4s ease-in-out infinite alternate}
.sub .t.fx-wave span{display:inline-block;animation:sub-wv 1.1s ease-in-out infinite}
@keyframes sub-gl{0%,100%{text-shadow:2px 0 #f00,-2px 0 #0cf;transform:translate(0)}20%{transform:translate(-3px,1px);clip-path:inset(0 0 55% 0)}40%{transform:translate(3px,-1px);clip-path:inset(40% 0 0 0)}60%{clip-path:none;transform:translate(1px,0)}}
@keyframes sub-sh{0%{transform:translate(0,0)}25%{transform:translate(-2px,1px)}50%{transform:translate(2px,-1px)}75%{transform:translate(-1px,-1px)}}
@keyframes sub-fl{0%,100%{opacity:1}8%{opacity:.2}12%{opacity:1}55%{opacity:.85}58%{opacity:.1}62%{opacity:1}}
@keyframes sub-gw{from{filter:brightness(1)}to{filter:brightness(1.6) drop-shadow(0 0 8px currentColor)}}
@keyframes sub-wv{0%,100%{transform:translateY(0)}50%{transform:translateY(-6px)}}`;
document.head.appendChild(css);
const def = () => Object.assign({}, (window.HTData && HTData.get().subtitleStyle) || {});
function setHost(el) { host = el; for (const k in boxes) delete boxes[k]; }
function box(pos) {
  if (!host) return null; let b = boxes[pos]; if (b && b.parentNode === host) return b;
  b = document.createElement('div'); b.className = 'subs-pos ' + pos; host.appendChild(b); boxes[pos] = b; return b;
}
function ensureFont(file) {
  if (!file) return null; if (loaded[file]) return loaded[file]; const fam = 'htfont' + (++fid); loaded[file] = fam;
  try { const ff = new FontFace(fam, `url("${file}")`); ff.load().then(f => document.fonts.add(f)).catch(() => {}); } catch (e) {} return fam;
}
const A = { fade: () => [[{ opacity: 0 }, { opacity: 1 }]], 'slide-up': () => [[{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }]], zoom: () => [[{ opacity: 0, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1)' }]], glitch: () => [[{ opacity: 0, transform: 'translateX(-14px) skewX(12deg)', filter: 'blur(3px)' }, { opacity: 1, transform: 'translateX(8px) skewX(-8deg)', filter: 'blur(0)', offset: .5 }, { opacity: 1, transform: 'none' }]] };
const AO = { fade: () => [{ opacity: 1 }, { opacity: 0 }], 'slide-down': () => [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(26px)' }], zoom: () => [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.5)' }], glitch: () => [{ opacity: 1, transform: 'none' }, { opacity: 1, transform: 'translateX(10px) skewX(-10deg)', filter: 'blur(2px)', offset: .6 }, { opacity: 0, transform: 'translateX(-12px)' }] };
/* show(text, style, durMs): durMs 0 = stays until hide() */
function show(text, style, durMs) {
  const st = Object.assign(def(), style || {}), b = box(st.pos || 'bottom'); if (!b) return { hide() {} };
  const el = document.createElement('div'), t = document.createElement('span'); el.className = 'sub'; t.className = 't' + (st.effect && st.effect !== 'none' ? ' fx-' + st.effect : ''); el.appendChild(t);
  const fam = ensureFont(st.fontFile), o = st.outline || '#000', sh = [`0 0 4px ${o}`, `2px 2px 3px ${o}`, `-2px -2px 3px ${o}`, `2px -2px 3px ${o}`, `-2px 2px 3px ${o}`]; if (st.glow) sh.push(`0 0 14px ${st.glow}`, `0 0 28px ${st.glow}`);
  el.style.cssText = `font-family:${fam ? `"${fam}",` : ''}${st.font || 'Georgia,serif'};font-size:${st.size || 26}px;font-weight:${st.weight || 700};font-style:${st.italic ? 'italic' : 'normal'};color:${st.color || '#fff'};letter-spacing:${st.letterSpacing || 0}px;text-shadow:${sh.join(',')};background:${st.bg || 'transparent'}`;
  const full = String(text == null ? '' : text); let ty = null;
  const fill = n => { if (st.effect === 'wave') { t.innerHTML = ''; [...full.slice(0, n)].forEach((c, i) => { const s = document.createElement('span'); s.textContent = c === ' ' ? '\u00A0' : c; s.style.animationDelay = (i * .06) + 's'; t.appendChild(s); }); } else t.textContent = full.slice(0, n); };
  if (st.typewriter) { let i = 0; fill(0); ty = setInterval(() => { i++; fill(i); if (st.typeSound && window.HT && full[i - 1] !== ' ') HT.audio(st.typeSound, 'sfx', { volume: .5 }); if (i >= full.length) clearInterval(ty); }, Math.max(8, st.typeSpeed || 45)); } else fill(full.length);
  b.appendChild(el);
  const inMs = st.inMs == null ? 400 : st.inMs; if (st.inAnim && st.inAnim !== 'none' && A[st.inAnim]) el.animate(A[st.inAnim]()[0], { duration: inMs, easing: 'ease-out', fill: 'backwards' });
  if (st.loop === 'pulse') t.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }], { duration: 700, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  else if (st.loop === 'flicker') t.animate([{ opacity: 1 }, { opacity: .35, offset: .1 }, { opacity: 1, offset: .2 }, { opacity: .8, offset: .7 }, { opacity: .1, offset: .75 }, { opacity: 1 }], { duration: 1300, iterations: Infinity });
  else if (st.loop === 'shake') t.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-2px,1px)' }, { transform: 'translate(2px,-1px)' }, { transform: 'translate(0,0)' }], { duration: 140, iterations: Infinity });
  else if (st.loop === 'float') t.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-8px)' }], { duration: 1600, direction: 'alternate', iterations: Infinity, easing: 'ease-in-out' });
  let tm = null, hidden = false;
  function hide() {
    if (hidden) return; hidden = true; clearTimeout(tm); clearInterval(ty); const om = st.outMs == null ? 500 : st.outMs;
    if (st.outAnim && st.outAnim !== 'none' && AO[st.outAnim]) { const an = el.animate(AO[st.outAnim](), { duration: om, easing: 'ease-in', fill: 'forwards' }); an.onfinish = () => el.remove(); setTimeout(() => el.remove(), om + 80); } else el.remove();
  }
  if (durMs > 0) tm = setTimeout(hide, durMs); return { hide, el };
}
/* sync(list, tSeconds, state, style): shows each {start,end,text} while t is inside it (used by phone calls) */
function sync(list, t, state, style) {
  (list || []).forEach((s, i) => { const inside = t >= s.start && t < s.end; if (inside && !state[i]) state[i] = show(s.text, Object.assign({}, style, s.style), 0); else if (!inside && state[i]) { state[i].hide(); state[i] = null; } });
}
function clear(state) { Object.keys(state || {}).forEach(k => { if (state[k]) state[k].hide(); delete state[k]; }); }
return { show, sync, clear, setHost, FONTS, def, ensureFont };
})();

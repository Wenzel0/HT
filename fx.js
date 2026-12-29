/* fx.js - gameplay effects (catfish/fisheye lens, realistic camera, motion blur, glitch, shake, flash) + jumpscare player. Used by the game AND the editor. */
window.FX = (() => {
'use strict';
const TYPES = {
  camera:     { label: 'Realistic camera',   hint: 'Handheld sway, breathing and tilt while panning' },
  motionblur: { label: 'Motion blur',        hint: 'Directional blur that follows how fast the camera moves' },
  glitch:     { label: 'Glitch',             hint: 'RGB split + horizontal tearing' },
  fisheye:    { label: 'Catfish (fisheye lens)', hint: 'Barrel-lens distortion, bulges the middle' },
  shake:      { label: 'Shake',              hint: 'Violent screen shake' },
  flash:      { label: 'Flash',              hint: 'Quick white strobe' },
  flicker:    { label: 'Light flicker',      hint: 'The lights cut out for a moment (pitch black flickers)' }
};
let uid = 0;
/* sounds that go with effects (Game Editor > EFFECTS > Effect sound): default synth, custom files, or silent */
const SFXDEF = { flicker: 'synth', glitch: 'synth' }; const sfxLast = {};
function fxsfx(type) {
  const c = (FX.sounds || {})[type] || {}, mode = c.mode || SFXDEF[type] || 'none', now = performance.now(); if (mode === 'none' || now - (sfxLast[type] || 0) < 250) return; sfxLast[type] = now;
  try {
    if (mode === 'custom') { const l = (c.files || []).filter(Boolean); if (l.length && window.SND) SND.play(l[Math.floor(Math.random() * l.length)], { vol: (c.volume == null ? 80 : c.volume) / 100 }); return; }
    if (type === 'flicker') SND.buzz(); else if (type === 'glitch') SND.static(.3, .18); else if (type === 'fisheye') SND.creak(0); else if (type === 'shake') SND.thud(0, .5); else if (type === 'flash') SND.static(.15, .2);
  } catch (e) {}
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function fishMap() {
  if (fishMap.url) return fishMap.url;
  const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / (n - 1) * 2 - 1, v = j / (n - 1) * 2 - 1, r2 = Math.min(1, u * u + v * v), k = (j * n + i) * 4;
    im.data[k] = clamp(127.5 + 127.5 * (-u * r2), 0, 255); im.data[k + 1] = clamp(127.5 + 127.5 * (-v * r2), 0, 255); im.data[k + 2] = 128; im.data[k + 3] = 255;
  }
  x.putImageData(im, 0, 0); return (fishMap.url = c.toDataURL());
}

class Stack {
  /* el: element that receives filter/transform. gate(type) -> 0..n multiplier (player settings x night). */
  constructor(el, gate, o = {}) {
    this.el = el; this.gate = gate || (() => 1); this.list = []; this.t = 0; this.vx = 0; this.lowfx = !!o.lowfx; this.reduce = !!o.reduce; this.id = 'fx' + (++uid); this.last = '';
    this.baseZoom = 1; this.camBase = null; this.seedT = 0; this.gseed = 1;
    const ns = 'http://www.w3.org/2000/svg', p = this.id, svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.cssText = 'position:absolute;pointer-events:none';
    svg.innerHTML = `<defs>
<filter id="${p}g" x="-3%" y="-3%" width="106%" height="106%" color-interpolation-filters="sRGB"><feTurbulence id="${p}gt" type="fractalNoise" baseFrequency="0.0015 0.32" numOctaves="1" seed="1" result="n"/><feDisplacementMap id="${p}gd" in="SourceGraphic" in2="n" scale="0" xChannelSelector="R" yChannelSelector="G" result="d"/><feColorMatrix in="d" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="r"/><feColorMatrix in="d" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="gg"/><feColorMatrix in="d" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="b"/><feOffset id="${p}gr" in="r" dx="0" result="ro"/><feOffset id="${p}gb" in="b" dx="0" result="bo"/><feBlend in="ro" in2="gg" mode="screen" result="rg"/><feBlend in="rg" in2="bo" mode="screen"/></filter>
<filter id="${p}f" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage id="${p}fi" href="${fishMap()}" x="0" y="0" width="865" height="616" preserveAspectRatio="none" result="m"/><feDisplacementMap id="${p}fd" in="SourceGraphic" in2="m" scale="0" xChannelSelector="R" yChannelSelector="G"/></filter>
<filter id="${p}m" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur id="${p}mb" stdDeviation="0 0"/></filter></defs>`;
    (el.parentNode || document.body).appendChild(svg); this.svg = svg; this.q = s => svg.querySelector('#' + p + s);
  }
  add(type, o = {}) { const e = Object.assign({ id: ++uid, type, i: 1, dur: 0, every: 0, on: 250 }, o); e.until = e.dur ? this.t + e.dur * 1000 : 0; this.list.push(e); if (!o.mute && type !== 'camera' && type !== 'motionblur' && !(type === 'flicker' && !o.fixed)) fxsfx(type); return e; }
  remove(e) { this.list = this.list.filter(x => x !== e); }
  clear(type) { this.list = type ? this.list.filter(x => x.type !== type) : []; }
  has(type) { return this.list.some(x => x.type === type); }
  sum(type) { let s = 0; const g = this.gate(type); for (const e of this.list) if (e.type === type) { if (e.every) { const on = ((this.t - (e.t0 || (e.t0 = this.t))) % (e.every * 1000)) <= e.on; if (on && !e._on) fxsfx(type); e._on = on; if (!on) continue; } s += e.i * g; } return s; }
  tick(dt, vx = 0) {
    this.t += dt; this.list = this.list.filter(e => !e.until || e.until > this.t); const t = this.t, ch = [];
    const off = this.lowfx, rf = this.reduce ? .35 : 1;
    let tx = 0, ty = 0, rot = 0, z = 1;
    // camera (handheld + breathing + tilt from pan speed)
    const cam = this.sum('camera');
    if (cam > 0) {
      tx += (Math.sin(t * .0011) * 1.6 + Math.sin(t * .0023 + 1.3) * 1) * cam + (Math.random() - .5) * .25 * cam; ty += (Math.sin(t * .0014 + .4) * 1.4 + Math.sin(t * .0031) * .7) * cam;
      rot += (Math.sin(t * .0009) * .12 + Math.sin(t * .0021 + 2) * .06) * cam + clamp(vx * .012, -1.2, 1.2) * cam; z += .012 * cam + Math.sin(t * .0016) * .0035 * cam;
    }
    const sh = this.sum('shake'); if (sh > 0) { tx += (Math.random() - .5) * 14 * sh * rf; ty += (Math.random() - .5) * 10 * sh * rf; rot += (Math.random() - .5) * .8 * sh * rf; }
    // filters
    if (!off) {
      const gl = this.sum('glitch') * rf;
      if (gl > 0) {
        if (t - this.seedT > 70) { this.seedT = t; this.gseed = (Math.random() * 999) | 0; this.q('gt').setAttribute('seed', this.gseed); const dx = (Math.random() - .5) * 2 * gl * 7; this.q('gr').setAttribute('dx', dx); this.q('gb').setAttribute('dx', -dx); this.q('gd').setAttribute('scale', gl * 22 * (.3 + Math.random() * .7)); }
        ch.push('url(#' + this.id + 'g)');
      }
      const fe = this.sum('fisheye'); if (fe > 0) { const W = this.el.offsetWidth || 865, H = this.el.offsetHeight || 616, fi = this.q('fi'); fi.setAttribute('width', W); fi.setAttribute('height', H); this.q('fd').setAttribute('scale', fe * W * .13); ch.push('url(#' + this.id + 'f)'); }
      let mb = 0; for (const e of this.list) if (e.type === 'motionblur') mb += e.i * this.gate('motionblur') * (e.fixed ? 8 : clamp(Math.abs(vx) * .45, 0, 14));
      if (mb > .4) { this.q('mb').setAttribute('stdDeviation', mb.toFixed(2) + ' 0'); ch.push('url(#' + this.id + 'm)'); }
    }
    const f = ch.join(' '); if (f !== this.last) { this.el.style.filter = f; this.last = f; }
    const tr = (cam > 0 || sh > 0) ? `translate(${tx.toFixed(2)}px,${ty.toFixed(2)}px) rotate(${rot.toFixed(3)}deg) scale(${z.toFixed(4)})` : '';
    if (tr !== this._tr) { this.el.style.transform = tr; this._tr = tr; }
    this.lightFlicker(t);
    // flash
    const fl = this.sum('flash');
    if (fl > 0 && !this.reduce) { if (!this.fe) { this.fe = document.createElement('div'); this.fe.style.cssText = 'position:absolute;inset:0;background:#fff;pointer-events:none;z-index:1500;opacity:0'; this.el.appendChild(this.fe); } this.fe.style.opacity = (Math.random() < .5 ? 0 : Math.min(.9, .35 * fl)); }
    else if (this.fe) this.fe.style.opacity = 0;
  }
  lightFlicker(t) {
    let dark = 0; const g = this.gate('flicker');
    for (const e of this.list) {
      if (e.type !== 'flicker' || !g || this.reduce) continue; const k = Math.max(.05, e.i * g);
      if (e.fixed) { if (t - (e.lt || 0) > 80) { e.lt = t; e.cur = Math.random() < .6 ? (.4 + Math.random() * .6) : 0; } dark = Math.max(dark, e.cur || 0); continue; }
      if (!e.ev) { if (!e.next) e.next = t + (4000 + Math.random() * 10000) / k; if (t >= e.next) { const n = 1 + Math.floor(Math.random() * (2 + k * 2)); e.ev = { seq: [], t0: t }; for (let q = 0; q < n; q++) { e.ev.seq.push([60 + Math.random() * 150, .5 + Math.random() * .5]); e.ev.seq.push([40 + Math.random() * 170, 0]); } fxsfx('flicker'); } }
      if (e.ev) { const el = t - e.ev.t0; let acc = 0, v = 0, done = true; for (const [d, val] of e.ev.seq) { if (el < acc + d) { v = val; done = false; break; } acc += d; } if (done) { e.ev = null; e.next = t + (6000 + Math.random() * 12000) / k; } else dark = Math.max(dark, v); }
    }
    if (dark > 0 && !this.black) { this.black = document.createElement('div'); this.black.style.cssText = 'position:absolute;inset:0;background:#000;pointer-events:none;z-index:1450;opacity:0'; this.el.appendChild(this.black); }
    if (this.black) this.black.style.opacity = dark;
  }
  destroy() { if (this.black) this.black.remove(); this.clear(); this.el.style.filter = ''; this.el.style.transform = ''; this.svg.remove(); if (this.fe) this.fe.remove(); }
}

/* frames of a jumpscare after the editor's "filter by frames" (from/to/step/direction, per-frame on/off) */
function frameSeq(js) {
  const all = js.frames.map((f, i) => Object.assign({ n: i + 1 }, f)), fl = js.filter || {};
  let a = all.filter(f => f.on !== false && f.n >= (fl.from || 1) && f.n <= (fl.to || all.length));
  const st = Math.max(1, fl.step || 1); a = a.filter((f, i) => i % st === 0);
  if (fl.mode === 'reverse') a.reverse(); else if (fl.mode === 'pingpong') a = a.concat(a.slice(0, -1).reverse());
  return a;
}
const pre = list => (list || []).map(src => { const i = new Image(); i.src = src; return i; });

/* plays a jumpscare inside `host` (a positioned element). Returns {stop, done:Promise} */
function playJumpscare(host, js, o = {}) {
  const S = o.S || {}, vol = o.vol == null ? 1 : o.vol, seq = frameSeq(js), L = document.createElement('div');
  L.style.cssText = 'position:absolute;inset:0;z-index:1000;overflow:hidden;pointer-events:none'; host.appendChild(L);
  const timers = [], effs = [], auds = []; let ended = false, resolve; const done = new Promise(r => resolve = r);
  const rb = js.redBg || {};
  if (rb.on) {
    const r = document.createElement('div'); r.style.cssText = `position:absolute;inset:-4000px;background:${rb.mode === 'radial' ? `radial-gradient(circle at 50% 58%,${rb.color || '#8a0000'} 0%,#2a0000 62%,#0a0000 100%)` : (rb.color || '#b00000')};opacity:${rb.opacity == null ? .55 : rb.opacity}`;
    if (rb.mode === 'pulse' && !S.reduceFlash) r.animate([{ opacity: (rb.opacity || .55) * .5 }, { opacity: rb.opacity || .55 }], { duration: 160, iterations: Infinity, direction: 'alternate' });
    L.appendChild(r);
  }
  const wrap = document.createElement('div'); wrap.style.cssText = `position:absolute;inset:0;transform-origin:50% 100%;transform:translate(${js.x || 0}px,${js.y || 0}px) scale(${js.s || 1})`; L.appendChild(wrap);
  const imgs = seq.map(f => { const im = document.createElement('img'); im.src = f.file; im.style.cssText = `position:absolute;left:50%;bottom:0;height:616px;width:auto;transform-origin:50% 100%;transform:translate(calc(-50% + ${f.x || 0}px),${f.y || 0}px) scale(${f.s || 1});visibility:hidden`; wrap.appendChild(im); return im; });
  let failed = 0; imgs.forEach(im => im.onerror = () => { im.dataset.bad = 1; im.style.display = 'none'; failed++; });
  let ph = null; const placeholder = () => { if (ph || (imgs.length && failed < imgs.length)) return; ph = document.createElement('div'); ph.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 120px Impact,sans-serif;color:#e8e2d0;text-shadow:0 0 30px #f00;letter-spacing:.1em'; ph.textContent = '!!!'; L.appendChild(ph); };
  if (js.entry === 'slide') wrap.animate([{ transform: `translate(${js.x || 0}px,616px) scale(${js.s || 1})` }, { transform: `translate(${js.x || 0}px,${js.y || 0}px) scale(${js.s || 1})` }], { duration: 200, easing: 'ease-out' });
  else if (js.entry === 'zoom') wrap.animate([{ transform: `translate(${js.x || 0}px,${js.y || 0}px) scale(${(js.s || 1) * .6})`, opacity: 0 }, { transform: `translate(${js.x || 0}px,${js.y || 0}px) scale(${js.s || 1})`, opacity: 1 }], { duration: 150, easing: 'ease-out' });
  else if (js.entry === 'punch') timers.push(setTimeout(() => wrap.animate([{ transform: wrap.style.transform }, { transform: `translate(${js.x || 0}px,${js.y || 0}px) scale(${(js.s || 1) * 3})` }], { duration: 100, fill: 'forwards' }), 500));
  const au = js.audio || {};
  if (au.files && au.files.length && !o.mute) {
    const list = au.pick === 'all' ? au.files : [au.pick === 'sequence' ? au.files[0] : au.files[Math.floor(Math.random() * au.files.length)]];
    list.forEach(f => auds.push(window.SND ? SND.play(f, { vol: (au.volume == null ? 100 : au.volume) / 100 * vol }) : (() => { const a = new Audio(f); a.play().catch(() => {}); return { pause() { a.pause(); }, done: new Promise(r => a.addEventListener('ended', r)) }; })()));
  }
  const letFinish = au.letFinish !== false;                      // the sound may be LONGER than the animation: let it finish
  if (o.stack) (js.effects || []).forEach(e => effs.push(o.stack.add(e.type, { i: e.i == null ? 1 : e.i, dur: e.dur || 0, fixed: true })));
  const loops = Math.max(1, js.loops || 1), total = seq.length * loops, ms = 1000 / Math.max(1, js.fps || 15); let k = 0, shown = -1;
  let alive = auds.length; auds.forEach(a => a.done.then(() => alive--));
  function finish(force) {
    if (ended) return; ended = true; timers.forEach(clearTimeout); if (o.stack) effs.forEach(e => o.stack.remove(e));
    const keep = force !== true && letFinish && alive > 0;       // sound still playing
    const hideLayer = () => { if (js.fadeMs > 0) { L.style.transition = 'opacity ' + js.fadeMs + 'ms'; L.style.opacity = 0; setTimeout(() => L.remove(), js.fadeMs + 50); } else L.remove(); };
    const end = () => { resolve(); if (o.onEnd) o.onEnd(); };
    if (keep && o.wait) { wrap.style.display = 'none'; if (ph) ph.style.display = 'none'; L.style.background = '#000'; Promise.all(auds.map(a => a.done)).then(() => { L.remove(); end(); }); return; }   // death: black screen until the sound is done
    hideLayer(); if (!keep) auds.forEach(a => { try { a.pause(); } catch (e) {} }); end();                                                                            // harmless: the sound just keeps playing
  }
  function step() {
    if (ended) return;
    if (k >= total) { timers.push(setTimeout(finish, js.holdMs == null ? 500 : js.holdMs)); return; }
    if (shown >= 0 && imgs[shown]) imgs[shown].style.visibility = 'hidden';
    shown = k % seq.length; if (imgs[shown]) imgs[shown].style.visibility = 'visible'; placeholder(); k++; timers.push(setTimeout(step, ms));
  }
  if (!seq.length) { placeholder(); ph = ph || null; const p = document.createElement('div'); p.textContent = '!!!'; p.style.cssText = 'position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 120px Impact;color:#e8e2d0'; L.appendChild(p); timers.push(setTimeout(finish, 800)); } else step();
  return { done, stop: () => finish(true), layer: L };
}

/* animated background frames for an anomaly: cycles background-image on `el` */
function playFrames(el, frames, fps) {
  pre(frames); let i = 0, tm = null; const set = () => { el.style.backgroundImage = `url("${frames[i % frames.length]}")`; };
  set(); if (frames.length > 1 && fps > 0) tm = setInterval(() => { i++; set(); }, 1000 / fps);
  return { stop() { clearInterval(tm); } };
}
return { TYPES, fxsfx, sounds: {}, Stack, frameSeq, playJumpscare, playFrames, pre };
})();

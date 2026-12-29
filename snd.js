/* snd.js - procedural sound (boom, static, creak, whisper, thud, radar sweep) + panned file playback. No extra asset files needed. */
window.SND = (() => {
'use strict';
let ac = null, master = null, noiseBuf = null;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (a, b) => a + Math.random() * (b - a);
function init() {
  if (ac) { master.gain.value = (window.HT ? HT.vol('sfx') : 1) * .85; return true; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ac = new AC(); master = ac.createGain(); master.gain.value = (window.HT ? HT.vol('sfx') : 1) * .85;
  const comp = ac.createDynamicsCompressor(); master.connect(comp); comp.connect(ac.destination);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return true;
}
const dest = pan => { if (!ac.createStereoPanner) return master; const p = ac.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1); p.connect(master); return p; };
function noise(dur, { type = 'bandpass', f = 800, f2, q = 1, vol = .2, pan = 0, attack = .01 } = {}) {
  if (!init()) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime;
  s.buffer = noiseBuf; s.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(b); b.connect(g); g.connect(dest(pan)); s.start(t, Math.random()); s.stop(t + dur + .05);
}
function tone(f, f2, dur, { type = 'sine', vol = .3, pan = 0 } = {}) {
  if (!init()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(f2, 1), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest(pan)); o.start(t); o.stop(t + dur + .05);
}
const S = {
  thud: (p, v = .5) => { tone(90, 38, .35, { vol: v, pan: p }); noise(.15, { type: 'lowpass', f: 300, vol: v * .5, pan: p }); },
  creak: p => noise(rnd(1, 2.2), { f: rnd(300, 500), f2: rnd(700, 1400), q: 12, vol: .12, attack: .4, pan: p }),
  whisper: p => { noise(rnd(1.5, 2.5), { f: 2400, f2: 3600, q: 3, vol: .09, attack: .8, pan: p }); noise(2, { f: 1500, f2: 900, q: 2, vol: .05, attack: .9, pan: -p }); },
  sweep: ms => noise((ms || 1300) / 1000, { f: 300, f2: 3200, q: 5, vol: .07, attack: .2 }),
  static: (d = .4, v = .25) => noise(d, { type: 'highpass', f: 1500, vol: v, attack: .005 }),
  boom: () => { tone(70, 28, 1.4, { vol: .7 }); noise(.8, { type: 'lowpass', f: 200, vol: .4 }); },
  buzz: () => { tone(120, 118, .4, { type: 'sawtooth', vol: .07 }); noise(.4, { type: 'highpass', f: 3000, vol: .1 }); },
  heartbeat: (v = .6) => { tone(62, 38, .22, { vol: v }); setTimeout(() => tone(55, 34, .26, { vol: v * .8 }), 210); },
  swell: () => { tone(48, 30, 2.2, { type: 'sawtooth', vol: .25 }); noise(2, { type: 'lowpass', f: 150, f2: 500, vol: .2, attack: 1.2 }); },

  /* a sound file with effects: {vol, loop, pan, pitch, lowpass (0-1 muffle), echo (0-1), distort (0-1)}. Returns {pause(), done:Promise}. */
  play(src, o = {}) {
    let res; const done = new Promise(r => res = r), h = { done, _stop: null, pause() { try { this._stop && this._stop(); } catch (e) {} res(); } };
    (async () => {
      try {
        if (!init() || !(window.HTAPI && HTAPI.readAsset)) throw 0;
        const bytes = await HTAPI.readAsset(src); if (!bytes) throw 0;
        const buf = await ac.decodeAudioData(bytes.slice ? bytes.slice(0) : bytes), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; s.loop = !!o.loop; s.playbackRate.value = o.pitch || 1; g.gain.value = (o.vol == null ? 1 : o.vol) * (window.HT ? HT.vol('sfx') : 1);
        let node = s;
        if (o.lowpass > 0) { const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = 6000 * Math.pow(1 - o.lowpass, 2) + 250; node.connect(b); node = b; }
        if (o.distort > 0) { const w = ac.createWaveShaper(), k = o.distort * 220, c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; c[i] = (3 + k) * x * 20 * Math.PI / 180 / (Math.PI + k * Math.abs(x)); } w.curve = c; node.connect(w); node = w; }
        node.connect(g); const out = dest(o.pan || 0); g.connect(out);
        if (o.echo > 0) { const d = ac.createDelay(1); d.delayTime.value = .27; const fb = ac.createGain(); fb.gain.value = .25 + o.echo * .45; const wet = ac.createGain(); wet.gain.value = o.echo; g.connect(d); d.connect(fb); fb.connect(d); d.connect(wet); wet.connect(out); }
        s.onended = () => res(); s.start(); h._stop = () => { try { s.stop(); } catch (e) {} };
      } catch (e) {
        const a = window.HT ? HT.audio(src, 'sfx', { volume: o.vol == null ? 1 : o.vol, loop: !!o.loop }) : new Audio(src); try { a.playbackRate = o.pitch || 1; } catch (er) {}
        a.addEventListener('ended', () => res()); a.addEventListener('error', () => res()); h._stop = () => a.pause();
      }
    })();
    return h;
  },
  /* a sound FILE through a stereo panner (pan -1 left .. 1 right). Works under file:// by reading the bytes through Electron. */
  async file(src, pan = 0, vol = 1) {
    const h = { _stop: null, pause() { try { this._stop && this._stop(); } catch (e) {} } };
    try {
      if (!init() || !(window.HTAPI && HTAPI.readAsset)) throw 0;
      const bytes = await HTAPI.readAsset(src); if (!bytes) throw 0;
      const buf = await ac.decodeAudioData(bytes.slice ? bytes.slice(0) : bytes), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = buf; g.gain.value = vol * (window.HT ? HT.vol('sfx') : 1);
      s.connect(g); g.connect(dest(pan)); s.start(); h._stop = () => s.stop(); return h;
    } catch (e) { const a = window.HT ? HT.audio(src, 'sfx', { volume: vol }) : new Audio(src); h._stop = () => a.pause(); return h; }
  }
};
return S;
})();

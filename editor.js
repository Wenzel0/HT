/* editor.js - Game Editor: anomalies, jumpscares, gameplay effects, nights, live test */
(() => {
'use strict';
const $ = id => document.getElementById(id), A = window.HTAPI || null;
const h = (tag, p, ...kids) => { const e = document.createElement(tag); for (const k in (p || {})) { const v = p[k]; if (k === 'class') e.className = v; else if (k === 'html') e.innerHTML = v; else if (k === 'style') e.style.cssText = v; else if (k.startsWith('on')) e[k] = v; else if (v != null) e.setAttribute(k, v); } kids.flat().forEach(c => c != null && e.append(c.nodeType ? c : document.createTextNode(c))); return e; };
try { HTAch.unlock('editor'); } catch (e) {}
let D = HTData.load(), tab = localStorage.getItem('ht_edtab') || 'ANOMALIES', selA = D.anomalies[0] && D.anomalies[0].id, selJ = D.jumpscares[0] && D.jumpscares[0].id, selN = 'night1', nightFilter = 'all', selFrame = 0, editAll = false;
const T = { frame: null, ready: false, log: null };
const byA = id => D.anomalies.find(a => a.id === id), byJ = id => D.jumpscares.find(j => j.id === id);
const bn = p => String(p).split('/').pop();
const IMG = ['.png', '.jpg', '.jpeg', '.webp', '.gif'], AUD = ['.ogg', '.mp3', '.wav'], FONT = ['.ttf', '.otf', '.woff', '.woff2'];
const EFX = [['glitch', 'Glitch'], ['fisheye', 'Catfish (fisheye lens)'], ['motionblur', 'Motion blur'], ['shake', 'Shake'], ['flash', 'Flash'], ['camera', 'Realistic camera'], ['flicker', 'Light flicker']];

/* ---------- save / sync ---------- */
let saveT = null, pushT = null; const status = s => $('status').textContent = s;
function changed(rerender) { status('Unsaved...'); if (tab === 'PAGES' && selPage !== 'menu') previewReload(); clearTimeout(saveT); saveT = setTimeout(doSave, 700); clearTimeout(pushT); pushT = setTimeout(push, 120); if (rerender) render(); }
async function doSave() { const r = await HTData.save(D); status(r && r.ok === false ? 'SAVE FAILED: ' + r.error : 'Saved \u2713 ' + (r && r.path ? r.path : '')); }
function push() { FX.sounds = D.fxSounds || {}; if (T.frame && T.ready) T.frame.contentWindow.postMessage({ ht: 1, cmd: 'data', data: D }, '*'); }
const send = m => { if (T.frame && T.ready) T.frame.contentWindow.postMessage(Object.assign({ ht: 1 }, m), '*'); };
addEventListener('message', e => { const m = e.data; if (!m || !m.ht || !m.evt) return; if (m.evt === 'ready') { T.ready = true; push(); if (pendingRun) { send({ cmd: 'night', id: selN }); send({ cmd: 'script', start: pendingRun.from }); pendingRun = null; } } if (m.evt === 'script-time' && T.frame && T.frame._onTime) T.frame._onTime(m.t); if (m.evt === 'pe-select') { selBtn = m.kind === 'logo' ? null : m.id; if (tab === 'PAGES') renderPages(true); return; } if (T.log) T.log.textContent = ({ spawn: 'Anomaly "' + ((byA(m.id) || {}).name || m.id) + '" appeared - jumpscare in ' + ((m.limitMs || 0) / 1000).toFixed(1) + 's unless cleared', clear: 'Anomaly cleared', jumpscare: 'Jumpscare: ' + m.id, 'jumpscare-end': 'Jumpscare finished' })[m.evt] || ''; });

/* ---------- form helpers ---------- */
const sec = (t, ...k) => h('div', { class: 'sec' }, h('h3', {}, t), ...k);
const row = (l, c, help) => h('div', { class: 'frow' }, h('label', {}, l), c, help ? h('div', { class: 'help' }, help) : null);
function nIn(o, k, opt = {}) { const i = h('input', { type: 'number', step: opt.step || 1, value: o[k] == null ? (opt.def == null ? 0 : opt.def) : o[k] }); if (opt.min != null) i.min = opt.min; if (opt.max != null) i.max = opt.max; i.oninput = () => { o[k] = i.value === '' ? (opt.def || 0) : +i.value; changed(); opt.cb && opt.cb(); }; if (opt.re) i.onchange = () => render(); return i; }
function tIn(o, k, re) { const i = h('input', { type: 'text', value: o[k] || '' }); i.oninput = () => { o[k] = i.value; changed(); if (re) { const li = document.querySelector('#list .li.on'); if (li && li.childNodes[1]) li.childNodes[1].textContent = i.value; } }; return i; }
function chk(o, k, re) { const d = h('div', { class: 'tg' + (o[k] ? ' on' : '') }); d.onclick = () => { o[k] = !o[k]; d.classList.toggle('on', !!o[k]); changed(re); }; return d; }
function sel(o, k, opts, re) { const s = h('select'); opts.forEach(([v, n]) => { const op = h('option', { value: v }, n); if (String(o[k]) === String(v)) op.selected = true; s.append(op); }); s.onchange = () => { const v = s.value; o[k] = (opts.some(x => typeof x[0] === 'number') && v !== '' && !isNaN(+v)) ? +v : v; changed(re); }; return s; }
function rng(o, k, min, max, step, re) { const v = h('span', { style: 'color:#a99;margin-left:6px' }, String(o[k] == null ? 0 : o[k])), r = h('input', { type: 'range', min, max, step, value: o[k] == null ? 0 : o[k], style: 'width:78%' }); r.oninput = () => { o[k] = +r.value; v.textContent = r.value; changed(re); }; return h('div', {}, r, v); }
const btn = (t, f, cls = '') => h('button', { class: cls, onclick: f }, t);
const hourOpts = ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM'].map((n, i) => [i, n]);

/* ---------- asset picker ---------- */
async function assets(exts) {
  if (A) return A.listAssets('', exts);
  const s = new Set(); JSON.stringify(D, (k, v) => { if (typeof v === 'string' && /^Assets\//.test(v) && exts.some(e => v.toLowerCase().endsWith(e))) s.add(v); return v; }); return [...s];
}
function pick({ kind = 'image', multi = true, importSub = 'Imported', title }) {
  return new Promise(async res => {
    const exts = kind === 'image' ? IMG : kind === 'font' ? FONT : AUD, chosen = new Set(); let list = await assets(exts), q = '';
    const m = $('modal'), body = h('div', { class: 'mb' }), search = h('input', { type: 'text', placeholder: 'filter...', style: 'width:220px' });
    const close = v => { m.classList.remove('on'); m.innerHTML = ''; res(v); };
    const fi = h('input', { type: 'file', multiple: multi, accept: exts.join(','), style: 'display:none' });
    fi.onchange = async () => { for (const f of fi.files) { const bytes = await f.arrayBuffer(); let p; if (A) p = await A.importAsset(importSub, f.name, bytes); else p = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(f); }); if (p) { list.unshift(p); chosen.add(p); } } draw(); };
    function draw() {
      body.innerHTML = ''; const l = list.filter(p => p.toLowerCase().includes(q));
      if (!l.length) body.append(h('div', { class: 'empty' }, A ? 'No files found. Use "Import file(s)".' : 'No assets known in browser mode - use "Import file(s)".'));
      l.forEach(p => {
        const on = () => { if (!multi) chosen.clear(); chosen.has(p) ? chosen.delete(p) : chosen.add(p); draw(); };
        if (kind === 'image') body.append(h('div', { class: 'pi' + (chosen.has(p) ? ' on' : ''), title: p, onclick: on, ondblclick: () => { chosen.clear(); chosen.add(p); close([...chosen]); } }, h('div', { class: 'im', style: `background-image:url("${p}")` }), bn(p)));
        else body.append(h('div', { class: 'pa' + (chosen.has(p) ? ' on' : ''), onclick: on }, kind === 'audio' ? h('button', { class: 'sm', onclick: e => { e.stopPropagation(); const a = new Audio(p); a.volume = .6; a.play().catch(() => {}); } }, '\u25B6') : null, p));
      });
    }
    search.oninput = () => { q = search.value.toLowerCase(); draw(); };
    m.innerHTML = ''; m.append(h('div', { class: 'mbox' }, h('header', {}, h('b', { style: 'letter-spacing:.1em' }, title || (kind === 'image' ? 'PICK IMAGES' : 'PICK AUDIO')), search, btn('Import file(s)...', () => fi.click()), fi, h('span', { style: 'margin-left:auto' }), btn('OK', () => close([...chosen])), btn('Cancel', () => close([]))), body));
    m.classList.add('on'); draw(); search.focus();
  });
}

/* ---------- effect list editor (anomalies + jumpscares) ---------- */
function fxEditor(list, kind) {
  const w = h('div'), draw = () => {
    w.innerHTML = '';
    list.forEach((e, i) => {
      const r = h('div', { class: 'fxr' }, sel(e, 'type', EFX, 0), nIn(e, 'i', { step: .1, min: 0, max: 3, def: 1 }), btn('\u2715', () => { list.splice(i, 1); changed(); draw(); }, 'sm danger'));
      const sub = h('div', { class: 'sub' }); r.append(sub);
      if (kind === 'anomaly') { const ws = sel(e, 'when', [['active', 'while active'], ['appear', 'on appear'], ['pulse', 'pulses']], 0); ws.addEventListener('change', draw); sub.append('when', ws); if (e.when === 'pulse') sub.append('every s', nIn(e, 'every', { step: .5, min: .5, def: 3 }), 'lasts s', nIn(e, 'on', { step: .1, min: .1, def: .3 })); else sub.append('for s (0=all)', nIn(e, 'dur', { step: .5, min: 0, def: 0 })); }
      else sub.append('for s (0 = whole jumpscare)', nIn(e, 'dur', { step: .1, min: 0, def: 0 }));
      w.append(r);
    });
    w.append(btn('+ Add effect', () => { list.push(kind === 'anomaly' ? { type: 'glitch', i: 1, when: 'active', dur: 0 } : { type: 'glitch', i: 1, dur: 0 }); changed(); draw(); }, 'sm'));
  };
  draw(); return w;
}

/* ---------- test panel (the real game in an iframe) ---------- */
function testPanel(full) {
  const wrap = h('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0' }), bar = h('div', { class: 'tbar' });
  const nSel = h('select'); Object.keys(D.nights).forEach(k => nSel.append(h('option', { value: k }, D.nights[k].name || k))); nSel.value = selN; nSel.onchange = () => { selN = nSel.value; send({ cmd: 'night', id: selN }); };
  const a = () => selA; bar.append('Night:', nSel);
  if (full) {
    const aS = h('select'); D.anomalies.forEach(x => aS.append(h('option', { value: x.id }, x.name))); aS.value = selA || ''; aS.onchange = () => selA = aS.value;
    const jS = h('select'); D.jumpscares.forEach(x => jS.append(h('option', { value: x.id }, x.name))); jS.value = selJ || ''; jS.onchange = () => selJ = jS.value;
    bar.append(aS, btn('Spawn anomaly', () => send({ cmd: 'spawn', id: aS.value })), btn('Random (as in game)', () => send({ cmd: 'spawn' })), btn('Clear', () => send({ cmd: 'clear' })), jS, btn('Play jumpscare', () => send({ cmd: 'jumpscare', id: jS.value })));
    EFX.filter(x => x[0] !== 'camera').forEach(([k, n]) => bar.append(btn(n.split(' ')[0] + ' 3s', () => send({ cmd: 'fx', type: k, i: 1.4, dur: 3 }), 'sm')));
    bar.append(btn('FX off', () => send({ cmd: 'fxclear' }), 'sm'));
  } else bar.append(btn('\u25B6 Test appear', () => selA && send({ cmd: 'spawn', id: selA })), btn('Clear', () => send({ cmd: 'clear' })), btn('Play its jumpscare', () => { const x = byA(selA); if (x && x.jumpscare) send({ cmd: 'jumpscare', id: x.jumpscare }); }), btn('\u266A Test sound', () => selA && send({ cmd: 'anosound', id: selA }), 'sm'), btn('\u25A0', () => send({ cmd: 'anosoundstop' }), 'sm'), h('span', { style: 'color:#777;font-size:11px' }, 'Hover the bottom-left bar to open the notebook and scan - the timer is real.'));
  const fr = h('iframe', { class: 'gframe', src: 'Game.html?mode=test&night=' + selN }); T.frame = fr; T.ready = false;
  const log = h('div', { class: 'log' }, 'Test game loading...'); T.log = log;
  wrap.append(bar, h('div', { class: 'gwrap' }, fr), log); return wrap;
}

/* ---------- ANOMALIES ---------- */
function renderAnomalies() {
  const L = $('list'), sels = h('select', { style: 'width:100%' }, h('option', { value: 'all' }, 'All nights'), ...Object.keys(D.nights).map(k => h('option', { value: k }, D.nights[k].name))); sels.value = nightFilter; sels.onchange = () => { nightFilter = sels.value; render(); };
  L.append(h('div', { class: 'lh' }, btn('+ New', () => { const id = HTData.uid('anomaly', D.anomalies); D.anomalies.push({ id, name: 'New anomaly ' + (D.anomalies.length + 1), enabled: true, x: .5, modes: ['night1', 'night2'], bg: { frames: [], fps: 6 }, jumpscare: (D.jumpscares[0] || {}).id || '', mech: { hourFrom: 0, hourTo: 5, weight: 1, limit: null, appear: 'instant', appearMs: 600, behavior: 'static', rate: 4, scanMult: 1, sfxAppear: '', sfxLoop: '', sfxVol: 80, effects: [] } }); selA = id; changed(1); }), btn('Duplicate', () => { const a = byA(selA); if (!a) return; const c = JSON.parse(JSON.stringify(a)); c.id = HTData.uid('anomaly', D.anomalies); c.name += ' copy'; D.anomalies.splice(D.anomalies.indexOf(a) + 1, 0, c); selA = c.id; changed(1); }), btn('Delete', () => { const a = byA(selA); if (a && confirm('Delete anomaly "' + a.name + '"?')) { D.anomalies.splice(D.anomalies.indexOf(a), 1); selA = D.anomalies[0] && D.anomalies[0].id; changed(1); } }, 'danger'), sels));
  D.anomalies.filter(a => nightFilter === 'all' || (a.modes || []).includes(nightFilter)).forEach(a => L.append(h('div', { class: 'li' + (a.id === selA ? ' on' : '') + (a.enabled === false ? ' off' : ''), onclick: () => { selA = a.id; render(); } }, h('span', { class: 'dot' }), a.name, h('small', {}, (a.bg.frames || []).length + 'f'))));
  const C = $('center'); C.append(testPanel(false));
  const a = byA(selA), I = $('insp'); if (!a) { I.append(h('p', {}, 'No anomaly. Press + New.')); return; } a.mech = a.mech || {}; a.bg = a.bg || { frames: [], fps: 6 };
  const m = a.mech; if (m.shake === undefined) m.shake = true; if (!m.cue) m.cue = 'boom'; if (!m.vanish) m.vanish = 'instant';
  I.append(sec('IDENTITY', row('Name (rename)', tIn(a, 'name', 1)), row('Enabled', chk(a, 'enabled', 1)), row('ID', h('span', { style: 'color:#666' }, a.id)),
    row('Appears in', h('div', { class: 'chk' }, ...Object.keys(D.nights).map(k => h('label', {}, h('input', { type: 'checkbox', checked: (a.modes || []).includes(k) ? '' : null, onchange: e => { a.modes = a.modes || []; e.target.checked ? a.modes.includes(k) || a.modes.push(k) : a.modes.splice(a.modes.indexOf(k), 1); changed(1); } }), D.nights[k].name)))),
    row('Radar position', rng(a, 'x', 0, 1, .01), 'Where in the room the scanner radar shows it: 0 = far left, 1 = far right.'), row('Jumpscare', sel(a, 'jumpscare', [['', '(first jumpscare)'], ...D.jumpscares.map(j => [j.id, j.name])], 0), 'The jumpscare that kills you when this anomaly is not cleared in time. (Also editable from the Jumpscares tab.)')));
  const th = h('div', { class: 'thumbs' }); a.bg.frames.forEach((f, i) => th.append(h('div', { class: 'th', title: f, style: `background-image:url("${f}")` }, h('i', {}, i + 1), h('span', { onclick: () => { a.bg.frames.splice(i, 1); changed(1); } }, '\u2715'))));
  I.append(sec('BACKGROUND', th, h('div', { style: 'margin:8px 0;display:flex;gap:6px' }, btn('+ Add image(s)', async () => { const r = await pick({ kind: 'image', importSub: 'Game/custom' }); if (r.length) { a.bg.frames.push(...r); changed(1); } }, 'sm'), btn('Clear', () => { a.bg.frames = []; changed(1); }, 'sm danger')), row('Frames per second', nIn(a.bg, 'fps', { min: 0, max: 60, def: 6 }), a.bg.frames.length > 1 ? 'More than one image = animated background.' : 'Add 2+ images to animate it.')));
  m.snd = m.snd || { file: '', volume: 80, mode: 'once', pitch: 1, lowpass: 0, echo: 0, distort: 0, pan: 0 };
  if (!m.snd.file && (m.sfxLoop || m.sfxAppear)) { m.snd.file = m.sfxLoop || m.sfxAppear; m.snd.mode = m.sfxLoop ? 'loop' : 'once'; m.snd.volume = m.sfxVol == null ? 80 : m.sfxVol; m.sfxLoop = m.sfxAppear = ''; }
  I.append(sec('HOW IT APPEARS', h('div', { class: 'help', style: 'grid-column:auto;margin-bottom:6px' }, 'The big boom + camera shake makes anomalies too easy to spot - choose how this one announces itself (or does not).'),
    row('Appear style', sel(m, 'appear', [['instant', 'Instant (cut)'], ['fade', 'Fade in'], ['blurIn', 'Blur-in'], ['flicker', 'Flicker in'], ['glitch', 'Glitch in'], ['blackout', 'LIGHTS CUT OFF (pitch-black flicker, it appears in the dark)'], ['creep', 'Creep (slowly gets visible until the deadline)']], 0)), row('Appear duration (ms)', nIn(m, 'appearMs', { min: 0, step: 50, def: 600 })),
    row('Disappear style', sel(m, 'vanish', [['instant', 'Instant (cut)'], ['fade', 'Fade out'], ['glitch', 'Glitch out'], ['blackout', 'LIGHTS CUT OFF (it vanishes in the dark)']], 0), 'Used when the player clears it (scan or cassette).'),
    row('Appear cue', sel(m, 'cue', [['boom', 'Big BOOM (synth boom + static + creak)'], ['silent', 'Silent']], 0)), row('Camera shake', chk(m, 'shake'))));
  const sn = m.snd, snr = (lab, k, mn, mx, st, hp) => row(lab, rng(sn, k, mn, mx, st), hp);
  I.append(sec('SOUND OF THIS ANOMALY', h('div', { style: 'display:flex;gap:6px;align-items:center' }, h('input', { type: 'text', value: sn.file || '', placeholder: '(no custom sound)', oninput: e => { sn.file = e.target.value; changed(); } }), btn('Pick...', async () => { const r = await pick({ kind: 'audio', multi: false, importSub: 'Sound/custom', title: 'ANOMALY SOUND' }); if (r[0]) { sn.file = r[0]; changed(1); } }, 'sm'), btn('\u2715', () => { sn.file = ''; changed(1); }, 'sm danger')),
    row('Play', sel(sn, 'mode', [['once', 'Once (when it appears)'], ['loop', 'Looped (until it is cleared)']], 0)), snr('Volume', 'volume', 0, 100, 5), snr('Pitch', 'pitch', .5, 1.6, .05, '1 = normal. Lower = deeper and slower.'), snr('Muffle (underwater)', 'lowpass', 0, 1, .05), snr('Echo', 'echo', 0, 1, .05), snr('Distortion', 'distort', 0, 1, .05), snr('Pan (-1 left, 1 right)', 'pan', -1, 1, .1),
    h('div', { style: 'display:flex;gap:6px;margin-top:6px' }, btn('\u25B6 Test sound', () => send({ cmd: 'anosound', id: a.id }), 'sm'), btn('\u25A0 Stop', () => send({ cmd: 'anosoundstop' }), 'sm'), h('span', { style: 'color:#777;font-size:11px;align-self:center' }, 'Add screen effects (glitch, flicker...) in "Effects on this anomaly".'))));
  if (a.special === 'emil') {
    const E = (D.special = D.special || {}).emil = Object.assign({ first: 50, away: [55, 80], awayNightmare: [40, 65], window: 10, stare: 5, blurStart: 3.5, redMax: .55 }, (D.special || {}).emil);
    const pr = (o, k, lab) => row(lab, h('div', { style: 'display:flex;gap:6px' }, ...[0, 1].map(i => nIn(o[k], i, { min: 1 }))));
    I.append(sec('EMIL - SPECIAL RULES', h('div', { class: 'help', style: 'grid-column:auto;margin-bottom:8px' }, 'Emil is HARMLESS. She shows up when the player keeps the camera away from the RIGHT side for a while. Looking right for the stare time makes her leave (she may laugh, rarely chant or beg). If the window runs out she does a jumpscare that blurs the screen (the blur recovers) and turns it red (the red NEVER recovers). The night goes on.'),
      row('First possible (s)', nIn(E, 'first', { min: 1 })), pr(E, 'away', 'Normal: away for (s)'), pr(E, 'awayNightmare', 'Nightmare: away for (s)'), row('Time you have (s)', nIn(E, 'window', { min: 2 })), row('Stare needed (s)', nIn(E, 'stare', { min: 1 })), row('Start blur (px)', nIn(E, 'blurStart', { min: 0, step: .5 })), row('Max red (0-1)', nIn(E, 'redMax', { min: 0, max: 1, step: .05 })), btn('\u25B6 Test: make Emil appear', () => send({ cmd: 'spawn', id: a.id }), 'sm')));
    I.append(sec('EFFECTS ON THIS ANOMALY', fxEditor(m.effects = m.effects || [], 'anomaly'))); return;
  }
  const lim = m.limit && m.limit.length === 2 ? m.limit : null, nlim = (D.nights[selN] || {}).limit || [10, 15];
  I.append(sec('HOW IT BEHAVES', row('Behavior', sel(m, 'behavior', [['static', 'Static'], ['flicker', 'Flickers on/off'], ['pulse', 'Brightness pulse']], 0)), row('Behavior speed', nIn(m, 'rate', { min: .3, step: .5, def: 4 }), 'Flickers or pulses per second.'),
    row('Earliest hour', sel(m, 'hourFrom', hourOpts, 0)), row('Latest hour', sel(m, 'hourTo', hourOpts, 0)), row('Spawn weight', nIn(m, 'weight', { min: 0, step: .5, def: 1 }), 'Higher = picked more often.'),
    row('Limit min / max (s)', h('div', { style: 'display:flex;gap:6px' }, ...[0, 1].map(i => { const x = h('input', { type: 'number', step: 1, min: 1, value: lim ? lim[i] : nlim[i] }); x.oninput = () => { m.limit = m.limit && m.limit.length === 2 ? m.limit : nlim.slice(); m.limit[i] = +x.value; changed(); }; return x; })), 'Seconds before the jumpscare. Leave untouched to use the night default.' + (lim ? ' (custom)' : ' (night default)')),
    row('Scan clear x', nIn(m, 'scanMult', { min: .2, step: .1, def: 1 }), 'Multiplies the notebook "clearing" time for this anomaly.'), btn('Use night default limit', () => { m.limit = null; changed(1); }, 'sm')));
  I.append(sec('EFFECTS ON THIS ANOMALY', fxEditor(m.effects = m.effects || [], 'anomaly')));
}

/* ---------- JUMPSCARES ---------- */
let jsPlay = null, jsFrameTimer = null;
function renderJumpscares() {
  const L = $('list');
  L.append(h('div', { class: 'lh' }, btn('+ New', () => { const id = HTData.uid('jumpscare', D.jumpscares); D.jumpscares.push({ id, name: 'New jumpscare', fps: 15, x: 0, y: 0, s: 1, entry: 'cut', holdMs: 500, loops: 1, frames: [], filter: { from: 1, to: 1, step: 1, mode: 'forward' }, audio: { files: [], pick: 'random', volume: 100 }, redBg: { on: false, color: '#b00000', opacity: .55, mode: 'pulse' }, effects: [] }); selJ = id; selFrame = 0; changed(1); }), btn('Duplicate', () => { const j = byJ(selJ); if (!j) return; const c = JSON.parse(JSON.stringify(j)); c.id = HTData.uid('jumpscare', D.jumpscares); c.name += ' copy'; D.jumpscares.push(c); selJ = c.id; changed(1); }), btn('Delete', () => { const j = byJ(selJ); if (j && confirm('Delete jumpscare "' + j.name + '"?')) { D.anomalies.forEach(a => { if (a.jumpscare === j.id) a.jumpscare = ''; }); D.jumpscares.splice(D.jumpscares.indexOf(j), 1); selJ = D.jumpscares[0] && D.jumpscares[0].id; changed(1); } }, 'danger')));
  D.jumpscares.forEach(j => L.append(h('div', { class: 'li' + (j.id === selJ ? ' on' : ''), onclick: () => { selJ = j.id; selFrame = 0; render(); } }, h('span', { class: 'dot' }), j.name, h('small', {}, j.frames.length + 'f / ' + D.anomalies.filter(a => a.jumpscare === j.id).length + ' anom'))));
  const j = byJ(selJ), C = $('center'), I = $('insp'); if (!j) { C.append(h('p', { style: 'padding:20px' }, 'No jumpscare. Press + New.')); return; }
  j.filter = j.filter || { from: 1, to: j.frames.length || 1, step: 1, mode: 'forward' }; j.audio = j.audio || { files: [], pick: 'random', volume: 100 }; if (j.audio.letFinish === undefined) j.audio.letFinish = true; j.redBg = j.redBg || { on: false, color: '#b00000', opacity: .55, mode: 'pulse' }; j.effects = j.effects || [];
  selFrame = Math.min(selFrame, Math.max(0, j.frames.length - 1));
  /* center: the game frame; drag to position */
  const night = D.nights[selN] || D.nights.night1, gf = h('div', { class: 'gf', style: `background-image:url("${night.bg}")` }), grid = h('div', { class: 'grid' }), img = h('img', { class: 'f' });
  gf.append(img, grid); const gfc = h('div', { class: 'gfc' }, gf);
  const place = () => { const f = j.frames[selFrame]; if (!f) { img.style.display = 'none'; return; } img.style.display = ''; img.src = f.file; img.style.transform = `translate(calc(-50% + ${(j.x || 0) + (f.x || 0)}px),${(j.y || 0) + (f.y || 0)}px) scale(${(j.s || 1) * (f.s || 1)})`; };
  const fitGf = () => { const r = gfc.getBoundingClientRect(), s = Math.min((r.width - 20) / 865, (r.height - 20) / 616); gf.style.transform = `scale(${s > 0 ? s : 1})`; gf.dataset.s = s; };
  new ResizeObserver(fitGf).observe(gfc);
  let drag = null; gf.onpointerdown = e => { const f = j.frames[selFrame]; if (!f) return; gf.setPointerCapture(e.pointerId); drag = { x: e.clientX, y: e.clientY, tx: editAll ? j.x || 0 : f.x || 0, ty: editAll ? j.y || 0 : f.y || 0 }; };
  gf.onpointermove = e => { if (!drag) return; const s = +gf.dataset.s || 1, f = j.frames[selFrame]; const nx = Math.round(drag.tx + (e.clientX - drag.x) / s), ny = Math.round(drag.ty + (e.clientY - drag.y) / s); if (editAll) { j.x = nx; j.y = ny; } else { f.x = nx; f.y = ny; } place(); };
  gf.onpointerup = () => { if (drag) { drag = null; changed(1); } };
  gf.onwheel = e => { e.preventDefault(); const f = j.frames[selFrame]; if (!f) return; const d = e.deltaY < 0 ? 1.04 : .96; if (editAll) j.s = +((j.s || 1) * d).toFixed(3); else f.s = +((f.s || 1) * d).toFixed(3); place(); clearTimeout(gf._w); gf._w = setTimeout(() => changed(1), 250); };
  const scrub = h('input', { type: 'range', min: 1, max: Math.max(1, j.frames.length), value: selFrame + 1, style: 'flex:1', oninput: e => { selFrame = e.target.value - 1; place(); fl.textContent = 'frame ' + (selFrame + 1) + '/' + j.frames.length; document.querySelectorAll('.ftab tr').forEach((r, i) => r.classList.toggle('sel', i - 1 === selFrame)); } });
  const fl = h('span', { style: 'color:#a99;min-width:90px' }, 'frame ' + (selFrame + 1) + '/' + j.frames.length);
  const modeS = h('select', {}, h('option', { value: 'f' }, 'Drag moves: this frame'), h('option', { value: 'a' }, 'Drag moves: ALL frames')); modeS.value = editAll ? 'a' : 'f'; modeS.onchange = () => { editAll = modeS.value === 'a'; };
  const stop = () => { if (jsPlay) { jsPlay.stop(); jsPlay = null; } img.style.visibility = ''; };
  const bar = h('div', { class: 'tbar' }, btn('\u25B6 Play (full, with sound + effects)', () => { stop(); img.style.visibility = 'hidden'; const st = new FX.Stack(gf, () => 1, { lowfx: false }); jsPlay = FX.playJumpscare(gf, j, { S: HT.S, stack: st, onEnd: () => { st.destroy(); img.style.visibility = ''; jsPlay = null; } }); }), btn('\u25A0 Stop', stop), scrub, fl, modeS, h('span', { style: 'color:#666;font-size:11px' }, 'Wheel = scale'));
  $('center').append(bar, gfc); place(); setTimeout(fitGf, 0);
  const used = D.anomalies.filter(a => a.jumpscare === j.id).length;
  I.append(sec('IDENTITY', row('Name', tIn(j, 'name', 1)), row('Connected to', h('span', { style: 'color:#a99' }, used + ' anomaly(ies)')), h('div', { style: 'max-height:150px;overflow:auto;border:1px solid #2a2a30;padding:4px' }, ...D.anomalies.map(a => h('label', { style: 'display:flex;gap:6px;font-size:12px;padding:1px 0' }, h('input', { type: 'checkbox', checked: a.jumpscare === j.id ? '' : null, onchange: e => { a.jumpscare = e.target.checked ? j.id : ''; changed(1); } }), a.name, a.jumpscare && a.jumpscare !== j.id ? h('small', { style: 'color:#666;margin-left:auto' }, '(' + ((byJ(a.jumpscare) || {}).name || '?') + ')') : '')))));
  I.append(sec('PLAYBACK', row('FPS', nIn(j, 'fps', { min: 1, max: 60, def: 15 })), row('Loops', nIn(j, 'loops', { min: 1, def: 1 })), row('Entrance', sel(j, 'entry', [['cut', 'Cut (instant)'], ['slide', 'Slide up'], ['zoom', 'Zoom in'], ['punch', 'Punch x3 zoom']], 0)), row('Hold at end (ms)', nIn(j, 'holdMs', { min: 0, step: 50, def: 500 })), row('Fade out after (ms)', nIn(j, 'fadeMs', { min: 0, step: 100, def: 0 }), '0 = disappears instantly.'), row('Position X / Y', h('div', { style: 'display:flex;gap:6px' }, nIn(j, 'x', { cb: place }), nIn(j, 'y', { cb: place }))), row('Scale (all)', nIn(j, 's', { step: .05, min: .1, def: 1, cb: place }))));
  /* frames */
  const tb = h('table', { class: 'ftab' }, h('tr', {}, ...['', '#', 'on', 'x', 'y', 'scale', ''].map(x => h('th', {}, x))));
  j.frames.forEach((f, i) => { const tr = h('tr', { class: (i === selFrame ? 'sel ' : '') + (f.on === false ? 'off' : '') }); const num = (k, st) => { const x = h('input', { type: 'number', step: st, value: f[k] == null ? (k === 's' ? 1 : 0) : f[k] }); x.oninput = () => { f[k] = +x.value; place(); changed(); }; return x; };
    tr.append(h('td', {}, h('div', { class: 'im', style: `background-image:url("${f.file}")`, onclick: () => { selFrame = i; render(); } })), h('td', {}, i + 1), h('td', {}, h('input', { type: 'checkbox', checked: f.on === false ? null : '', onchange: e => { f.on = e.target.checked; changed(1); } })), h('td', {}, num('x', 1)), h('td', {}, num('y', 1)), h('td', {}, num('s', .05)),
      h('td', {}, btn('\u2191', () => { if (i) { [j.frames[i - 1], j.frames[i]] = [j.frames[i], j.frames[i - 1]]; selFrame = i - 1; changed(1); } }, 'sm'), btn('\u2193', () => { if (i < j.frames.length - 1) { [j.frames[i + 1], j.frames[i]] = [j.frames[i], j.frames[i + 1]]; selFrame = i + 1; changed(1); } }, 'sm'), btn('\u29C9', () => { j.frames.splice(i + 1, 0, JSON.parse(JSON.stringify(f))); changed(1); }, 'sm'), btn('\u2715', () => { j.frames.splice(i, 1); changed(1); }, 'sm danger'))); tb.append(tr); });
  const nPlay = FX.frameSeq(j).length;
  I.append(sec('FRAMES', h('div', { style: 'margin-bottom:8px;display:flex;gap:6px;flex-wrap:wrap' }, btn('+ Add frame(s)', async () => { const r = await pick({ kind: 'image', importSub: 'JumpS/' + j.id, title: 'ADD JUMPSCARE FRAMES' }); if (r.length) { r.forEach(f => j.frames.push({ file: f, x: 0, y: 0, s: 1, on: true })); j.filter.to = j.frames.length; changed(1); } }, 'sm'), btn('Reset positions', () => { j.x = j.y = 0; j.s = 1; j.frames.forEach(f => { f.x = f.y = 0; f.s = 1; }); changed(1); }, 'sm')), tb));
  I.append(sec('FILTER BY FRAMES', row('From frame', nIn(j.filter, 'from', { min: 1, def: 1, re: 1 })), row('To frame', nIn(j.filter, 'to', { min: 1, def: j.frames.length, re: 1 })), row('Every Nth', nIn(j.filter, 'step', { min: 1, def: 1, re: 1 })), row('Direction', sel(j.filter, 'mode', [['forward', 'Forward'], ['reverse', 'Reverse'], ['pingpong', 'Ping-pong']], 1)), h('div', { class: 'help' }, 'Plays ' + nPlay + ' of ' + j.frames.length + ' frames (untick "on" to skip single frames).')));
  const au = h('div'); j.audio.files.forEach((f, i) => au.append(h('div', { style: 'display:flex;gap:6px;align-items:center;font-size:12px;margin:2px 0' }, btn('\u25B6', () => { const a = new Audio(f); a.volume = .6; a.play().catch(() => {}); }, 'sm'), h('span', { style: 'flex:1;overflow:hidden;text-overflow:ellipsis', title: f }, bn(f)), btn('\u2715', () => { j.audio.files.splice(i, 1); changed(1); }, 'sm danger'))));
  I.append(sec('AUDIO', au, btn('+ Select / add audio', async () => { const r = await pick({ kind: 'audio', importSub: 'Sound/JumpS', title: 'JUMPSCARE AUDIO' }); if (r.length) { j.audio.files.push(...r); changed(1); } }, 'sm'), row('Picks', sel(j.audio, 'pick', [['random', 'Random one'], ['sequence', 'First one'], ['all', 'Play all together']], 0)), row('Volume', rng(j.audio, 'volume', 0, 100, 5)), row('Let the sound finish', chk(j.audio, 'letFinish'), 'ON: the sound keeps playing even if the animation is shorter (a death jumpscare waits on a black screen until the sound ends). OFF: the sound is cut when the frames end.')));
  I.append(sec('RED BACKGROUND', row('Red background', chk(j.redBg, 'on', 1)), j.redBg.on ? h('div', {}, row('Color', h('input', { type: 'color', value: j.redBg.color || '#b00000', oninput: e => { j.redBg.color = e.target.value; changed(); } })), row('Opacity', rng(j.redBg, 'opacity', 0, 1, .05)), row('Mode', sel(j.redBg, 'mode', [['solid', 'Solid'], ['pulse', 'Pulse'], ['radial', 'Dark red radial (Emil)']], 0))) : null));
  I.append(sec('EFFECTS ON THIS JUMPSCARE', fxEditor(j.effects, 'jumpscare')));
}

/* ---------- EFFECTS (gameplay) ---------- */
const GFX = [['camera', 'camera', 'Realistic camera movement', 'Handheld sway, breathing and a little tilt while you pan. Makes the room feel filmed instead of floating.'], ['motionBlur', 'motionblur', 'Motion blur', 'A horizontal blur that grows with how fast the camera pans.'], ['glitch', 'glitch', 'Glitch', 'Ambient glitch pulses every few seconds (RGB split + tearing). 0 = only when an anomaly or jumpscare asks for it.'], ['fisheye', 'fisheye', 'Catfish (fisheye lens)', 'Barrel-lens bulge over the whole picture. Strong values feel like a security camera.'], ['__shake', 'shake', 'Shake (sound only)', 'Violent screen shake used by anomalies and jumpscares. Give it a sound here.', true], ['__flash', 'flash', 'Flash (sound only)', 'Quick white strobe. Give it a sound here.', true], ['flicker', 'flicker', 'Light flicker', 'The lights cut out: random pitch-black flickers with an electric buzz. Higher = more often and longer. Perfect for NIGHTMARE. Turned off by "Reduce flashing".']];
let selFx = 'camera';
function renderEffects() {
  const L = $('list'); GFX.forEach(g => L.append(h('div', { class: 'li' + (g[0] === selFx ? ' on' : ''), onclick: () => { selFx = g[0]; render(); } }, h('span', { class: 'dot' }), g[2])));
  $('center').append(testPanel(true));
  const g = GFX.find(x => x[0] === selFx), I = $('insp');
  I.append(sec(g[2].toUpperCase(), h('p', { style: 'color:#888;font-size:12px;line-height:1.5' }, g[3]), btn('Preview 3s', () => send({ cmd: 'fx', type: g[1], i: 1.4, dur: 3 })), ' ', btn('Stop', () => send({ cmd: 'fxclear' }))));
  if (!g[4]) I.append(sec('INTENSITY PER NIGHT', ...Object.keys(D.nights).map(k => { const n = D.nights[k]; n.fx = n.fx || {}; return row(n.name, rng(n.fx, g[0], 0, 3, .05)); }), h('div', { class: 'help' }, '0 = off for that night. Players can also turn effects down or off in Settings > Graphics. Anomalies and jumpscares can add these same effects on top (Anomalies / Jumpscares tabs).')));
  if (!['camera', 'motionblur'].includes(g[1])) I.append(fxSoundSec(g[1]));
}

/* ---------- NIGHTS ---------- */
function renderNights() {
  const L = $('list'); Object.keys(D.nights).forEach(k => L.append(h('div', { class: 'li' + (k === selN ? ' on' : ''), onclick: () => { selN = k; render(); } }, h('span', { class: 'dot' }), D.nights[k].name)));
  $('center').append(testPanel(true)); const n = D.nights[selN], I = $('insp'); if (!n) return;
  const file = (o, k, kind, lab) => row(lab, h('div', {}, tIn(o, k), btn('Pick...', async () => { const r = await pick({ kind, multi: false, importSub: kind === 'image' ? 'Game/custom' : 'Sound/custom' }); if (r[0]) { o[k] = r[0]; changed(1); } }, 'sm')));
  I.append(sec('IDENTITY', row('Name', tIn(n, 'name', 1)), row('Title (loading screen)', tIn(n, 'title')), row('Subtitle', tIn(n, 'subtitle')), row('Theme', sel(n, 'theme', [['normal', 'Normal'], ['red', 'Red (Nightmare)']], 1)), row('Next night', sel(n, 'next', [['', '(back to menu)'], ...Object.keys(D.nights).filter(x => x !== selN).map(x => [x, D.nights[x].name])], 0))));
  I.append(sec('FILES', file(n, 'music', 'audio', 'Night music'), file(n, 'bg', 'image', 'Normal room'), file(n, 'notebook', 'image', 'Notebook'), file(n, 'loadImg', 'image', 'Loading image')));
  const dur = n.duration || 300; n.hourChance = n.hourChance || [0, 0, 0, 0, 0, 0];
  I.append(sec('TIME & ANOMALY CHANCE', row('Length (s)', nIn(n, 'duration', { min: 30, step: 1, def: 300 }), 'Also the length of the music: 6 AM arrives when it ends.'),
    h('div', { class: 'help' }, 'Chance per SECOND that an anomaly appears (when none is active):'), ...['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM'].map((lab, i) => { const o = h('span', { style: 'color:#777;font-size:11px' }, '= ' + Math.round((1 - Math.pow(1 - (n.hourChance[i] || 0), dur / 6)) * 100) + '% per hour'); const ip = nIn(n.hourChance, i, { step: .001, min: 0, max: 1, cb: () => { o.textContent = '= ' + Math.round((1 - Math.pow(1 - (n.hourChance[i] || 0), dur / 6)) * 100) + '% per hour'; } }); return row(lab, h('div', { style: 'display:flex;gap:8px;align-items:center' }, ip, o)); }),
    row('Time limit min (s)', nIn(n.limit, 0, { min: 1 })), row('Time limit max (s)', nIn(n.limit, 1, { min: 1 }))));
  I.append(sec('NOTEBOOK', row('Battery drains 1% every (ms)', nIn(n.battery, 'drainMs', { min: 100, step: 100 })), row('Recharge takes (ms)', nIn(n.battery, 'rechargeMs', { min: 500, step: 500 })), row('Scan time min (ms)', nIn(n.scan, 'min', { step: 100 })), row('Scan time max (ms)', nIn(n.scan, 'max', { step: 100 })), row('Detect message (ms)', nIn(n.scan, 'detect', { step: 100 })), row('Clearing takes (ms)', nIn(n.scan, 'clear', { step: 100 }))));
  I.append(sec('CASSETTE PLAYER', row('Enabled', chk(n.cassette, 'on')), row('Failure chance (0-1)', nIn(n.cassette, 'fail', { step: .05, min: 0, max: 1 })), row('Cooldown (ms)', nIn(n.cassette, 'cooldown', { step: 500 }))));
}

/* ---------- TEST ---------- */
function renderTest() {
  $('list').append(h('div', { style: 'padding:14px;color:#888;font-size:12px;line-height:1.6' }, h('b', { style: 'color:#e66' }, 'LIVE TEST'), h('br'), 'This is the real game. Every change you make in the other tabs is sent to it instantly (no restart).', h('br'), h('br'), 'Spawn an anomaly to watch how it appears and behaves, then wait for the deadline to see its jumpscare - or press Play jumpscare. Open the notebook (hover the bottom-left bar) and Scan to clear it.'));
  $('center').append(testPanel(true));
}


/* ---------- shared: a file field (text + Pick + clear + play) ---------- */
function fileRow(o, k, kind, sub, title) {
  const w = h('div', { style: 'display:flex;gap:4px;align-items:center' }), i = h('input', { type: 'text', value: o[k] || '', placeholder: '(none)', oninput: () => { o[k] = i.value; changed(); } });
  w.append(i, btn('Pick', async () => { const r = await pick({ kind, multi: false, importSub: sub, title }); if (r[0]) { o[k] = r[0]; changed(1); } }, 'sm'));
  if (kind === 'audio') w.append(btn('\u25B6', () => { if (o[k]) { const a = new Audio(o[k]); a.volume = .6; a.play().catch(() => {}); } }, 'sm'));
  w.append(btn('\u2715', () => { o[k] = ''; changed(1); }, 'sm danger')); return w;
}


/* ---------- shared: subtitle style form, action picker, subtitle preview ---------- */
function subPreview(text, style, ms) {
  let b = document.getElementById('subPrev'); if (!b) { b = h('div', { id: 'subPrev', style: 'position:fixed;left:280px;right:440px;bottom:14px;height:170px;background:rgba(0,0,0,.78);border:1px solid #555;z-index:900;pointer-events:none;display:none' }); document.body.appendChild(b); }
  b.style.display = 'block'; SUB.setHost(b); SUB.show(text || 'The quick brown fox... it is behind you.', style, ms || 3500); clearTimeout(b._t); b._t = setTimeout(() => { b.style.display = 'none'; }, (ms || 3500) + 900);
}
function styleForm(st, base, title) {
  const g = k => st[k] !== undefined ? st[k] : base[k], w = h('div'), add = (l, e) => w.append(row(l, e));
  const nm = (k, mn, stp) => { const i = h('input', { type: 'number', step: stp || 1, value: g(k) }); if (mn != null) i.min = mn; i.oninput = () => { st[k] = +i.value; changed(); }; return i; };
  const tx = k => { const i = h('input', { type: 'text', value: g(k) || '' }); i.oninput = () => { st[k] = i.value; changed(); }; return i; };
  const cl = k => { const i = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(g(k)) ? g(k) : '#ffffff' }); i.oninput = () => { st[k] = i.value; changed(); }; return i; };
  const sl = (k, o) => { const s = h('select'); o.forEach(([v, n]) => { const op = h('option', { value: v }, n); if (String(g(k)) === String(v)) op.selected = true; s.append(op); }); s.onchange = () => { st[k] = s.value; changed(); }; return s; };
  const ck = k => { const d = h('div', { class: 'tg' + (g(k) ? ' on' : '') }); d.onclick = () => { st[k] = !g(k); d.classList.toggle('on', !!st[k]); changed(); }; return d; };
  add('Font', sl('font', SUB.FONTS)); add('Font file', fileRow(st, 'fontFile', 'font', 'Fonts', 'FONT FILE (.ttf .otf .woff)')); add('Size (px)', nm('size', 8)); add('Weight', sl('weight', [[400, 'Normal'], [700, 'Bold'], [900, 'Black']])); add('Italic', ck('italic'));
  add('Colour', cl('color')); add('Outline colour', cl('outline')); add('Glow colour', tx('glow')); add('Background', tx('bg')); add('Position', sl('pos', [['bottom', 'Bottom'], ['center', 'Center'], ['top', 'Top']])); add('Letter spacing', nm('letterSpacing', 0, .5));
  add('Text effect', sl('effect', [['none', 'None'], ['glitch', 'Glitch'], ['shake', 'Shake'], ['flicker', 'Flicker'], ['wave', 'Wave'], ['glow', 'Glow pulse']]));
  add('Typewriter', ck('typewriter')); add('Typing speed (ms/char)', nm('typeSpeed', 8)); add('Sound per letter', fileRow(st, 'typeSound', 'audio', 'Sound/custom', 'TYPING SOUND'));
  add('Starts with', sl('inAnim', [['fade', 'Fade'], ['slide-up', 'Slide up'], ['zoom', 'Zoom'], ['glitch', 'Glitch'], ['none', 'Cut']])); add('Start time (ms)', nm('inMs', 0, 50));
  add('While showing', sl('loop', [['none', 'Nothing'], ['pulse', 'Pulse'], ['flicker', 'Flicker'], ['shake', 'Shake'], ['float', 'Float']]));
  add('Ends with', sl('outAnim', [['fade', 'Fade'], ['slide-down', 'Slide down'], ['zoom', 'Zoom out'], ['glitch', 'Glitch'], ['none', 'Cut']])); add('End time (ms)', nm('outMs', 0, 50));
  w.append(h('div', { style: 'display:flex;gap:6px;margin-top:6px' }, btn('\u25B6 Preview', () => subPreview('', Object.assign({}, base, st)), 'sm'), btn('Reset to default', () => { Object.keys(st).forEach(k => delete st[k]); changed(1); }, 'sm danger')));
  return w;
}
function actionRow(o, key, lab) {
  const [kind, ...rest] = String(o[key] || 'none').split(':'), arg = rest.join(':'), set = (k, a) => { o[key] = k === 'none' || k === 'quit' ? k : k + ':' + (a || ''); changed(1); };
  const ks = h('select'); [['none', 'Nothing'], ['night', 'Start a night'], ['page', 'Open a page'], ['url', 'Open a web link'], ['quit', 'Quit the game']].forEach(([v, n]) => ks.append(h('option', { value: v }, n))); ks.value = kind; ks.onchange = () => set(ks.value, ks.value === 'night' ? 'night1' : ks.value === 'page' ? 'Index.html' : '');
  let ae = null; if (kind === 'night') { ae = h('select'); Object.keys(D.nights).forEach(k => ae.append(h('option', { value: k }, D.nights[k].name))); ae.value = D.nights[arg] ? arg : 'night1'; ae.onchange = () => set(kind, ae.value); } else if (kind === 'page' || kind === 'url') ae = h('input', { type: 'text', value: arg, oninput: e => { o[key] = kind + ':' + e.target.value; changed(); } });
  return row(lab || 'Action', h('div', { style: 'display:flex;gap:4px' }, ks, ae));
}

/* ---------- SOUNDS: odd sounds that play while you play (one at a time) ---------- */
let selS = null; const byS = id => (D.sounds || []).find(s => s.id === id);
function renderSounds() {
  D.sounds = D.sounds || []; D.soundsCfg = D.soundsCfg || { gapMin: 25, gapMax: 70 }; if (!byS(selS)) selS = D.sounds[0] && D.sounds[0].id;
  const L = $('list'); L.append(h('div', { class: 'lh' }, btn('+ New', () => { const id = HTData.uid('sound', D.sounds); D.sounds.push({ id, name: 'New sound ' + (D.sounds.length + 1), enabled: true, file: '', volume: 80, repeat: 1, gap: 400, chance: 50, weight: 1, pan: 'random', pitch: 1, lowpass: 0, echo: 0, modes: [] }); selS = id; changed(1); }),
    btn('Duplicate', () => { const s = byS(selS); if (!s) return; const c = JSON.parse(JSON.stringify(s)); c.id = HTData.uid('sound', D.sounds); c.name += ' copy'; D.sounds.push(c); selS = c.id; changed(1); }),
    btn('Delete', () => { const s = byS(selS); if (s && confirm('Delete sound "' + s.name + '"?')) { D.sounds.splice(D.sounds.indexOf(s), 1); selS = D.sounds[0] && D.sounds[0].id; changed(1); } }, 'danger')));
  D.sounds.forEach(s => L.append(h('div', { class: 'li' + (s.id === selS ? ' on' : '') + (s.enabled === false ? ' off' : ''), onclick: () => { selS = s.id; render(); } }, h('span', { class: 'dot' }), s.name, h('small', {}, (s.chance == null ? 50 : s.chance) + '%'))));
  const C = $('center'), wrap = h('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0' }), bar = h('div', { class: 'tbar' }, btn('\u25B6 Test selected sound', () => selS && send({ cmd: 'odd', id: selS })), btn('\u25A0 Stop', () => send({ cmd: 'oddstop' })), h('span', { style: 'color:#777;font-size:11px' }, 'Plays exactly like in the game (pan, repeats, effects). Only ONE odd sound plays at a time.'));
  const fr = h('iframe', { class: 'gframe', src: 'Game.html?mode=test&night=' + selN }); T.frame = fr; T.ready = false; wrap.append(bar, h('div', { class: 'gwrap' }, fr)); C.append(wrap);
  const s = byS(selS), I = $('insp');
  I.append(sec('HOW OFTEN (ALL ODD SOUNDS)', row('Roll every (s) min', nIn(D.soundsCfg, 'gapMin', { min: 3, def: 25 })), row('Roll every (s) max', nIn(D.soundsCfg, 'gapMax', { min: 3, def: 70 })), h('div', { class: 'help' }, 'Every few seconds the game picks one enabled sound and rolls its chance. If another odd sound is still playing it waits - only one at a time.')));
  if (!s) { I.append(h('p', { style: 'color:#888' }, 'No sounds yet. Press + New.')); return; }
  I.append(sec('SOUND', row('Name', tIn(s, 'name', 1)), row('Enabled', chk(s, 'enabled', 1)), row('File', fileRow(s, 'file', 'audio', 'Sound/odd', 'ODD SOUND')),
    row('Appears in', h('div', { class: 'chk' }, ...Object.keys(D.nights).map(k => h('label', {}, h('input', { type: 'checkbox', checked: (s.modes || []).includes(k) ? '' : null, onchange: e => { s.modes = s.modes || []; e.target.checked ? s.modes.includes(k) || s.modes.push(k) : s.modes.splice(s.modes.indexOf(k), 1); changed(); } }), D.nights[k].name))), 'None ticked = every night.')));
  I.append(sec('HOW IT PLAYS', row('Chance per roll (%)', rng(s, 'chance', 0, 100, 1)), row('Repeat (times)', nIn(s, 'repeat', { min: 1, max: 20, def: 1 })), row('Gap between repeats (ms)', nIn(s, 'gap', { min: 0, step: 50, def: 400 })), row('Weight', nIn(s, 'weight', { min: .1, step: .5, def: 1 }), 'Higher = picked more often when several sounds are enabled.'),
    row('Volume', rng(s, 'volume', 0, 100, 5)), row('Pan', sel(s, 'pan', [['random', 'Random side'], ['left', 'Left'], ['center', 'Center'], ['right', 'Right']], 0)), row('Pitch', rng(s, 'pitch', .5, 1.6, .05)), row('Muffle', rng(s, 'lowpass', 0, 1, .05)), row('Echo', rng(s, 'echo', 0, 1, .05))));
}

/* ---------- PAGES: main menu, load pages and the other screens ---------- */
const PAGES = [['menu', 'Main menu', 'Index.html?pe=1'], ['splash', 'Title splash', 'Index2.html?pe=1'], ['warning', 'Warning page', 'Warning.html?pe=1'], ['note', 'Note page', 'Note.html?pe=1'], ['load', 'Load pages', 'Load.html?pe=1&night='], ['sixam', '6 AM page', '6am.html?pe=1&night=night1'], ['gameover', 'Game over', 'gameover.html?pe=1&night=night1&by=Anomaly%201'], ['credits', 'Credits page', 'Credits.html?pe=1']];
let selPage = localStorage.getItem('ht_edpage') || 'menu', selBtn = null, rlT = 0;
function previewReload() { clearTimeout(rlT); rlT = setTimeout(async () => { if (!T.frame) return; await doSave(); T.ready = false; try { T.frame.contentWindow.location.reload(); } catch (e) {} }, 700); }
const FXN = [['parallax', 'Mouse parallax'], ['breathe', 'Slow background zoom'], ['mist', 'Drifting mist'], ['fog', 'Fog layer'], ['staticVideo', 'Static video overlay'], ['flashes', 'Anomaly flashes'], ['eyes', 'Eyes in the dark'], ['blackouts', 'Random blackouts'], ['grain', 'Film grain'], ['scanlines', 'Scanlines'], ['vignette', 'Vignette'], ['whispers', 'Whisper lines'], ['logoGlitch', 'Logo glitch'], ['logoGlow', 'Logo glow']];
function pf(o, k, lab, type, help) {
  if (type === 'bool') return row(lab, chk(o, k), help); if (type === 'image') return row(lab, fileRow(o, k, 'image', 'Pages', lab), help); if (type === 'audio') return row(lab, fileRow(o, k, 'audio', 'Sound/custom', lab), help);
  if (type === 'num') return row(lab, nIn(o, k, { step: .5, min: 0 }), help); if (type === 'vol') return row(lab, rng(o, k, 0, 100, 5), help);
  if (type === 'big') { const t2 = h('textarea', { rows: 16, style: 'width:100%;box-sizing:border-box;background:#0a0a0c;color:#e8e2d0;border:1px solid #444;font:13px "Courier New",monospace' }); t2.value = o[k] || ''; t2.oninput = () => { o[k] = t2.value; changed(); }; return row(lab, t2, help); } if (type === 'long') { const t = h('textarea', { rows: 5, style: 'width:100%;box-sizing:border-box;background:#0a0a0c;color:#e8e2d0;border:1px solid #444;font:13px "Courier New",monospace' }); t.value = o[k] || ''; t.oninput = () => { o[k] = t.value; changed(); }; return row(lab, t, help); }
  return row(lab, tIn(o, k), help);
}
function renderPages(only) {
  D.pages = D.pages || HTData.defaults().pages; const P = D.pages[selPage] = Object.assign({}, HTData.defaults().pages[selPage], D.pages[selPage]), meta = PAGES.find(p => p[0] === selPage);
  if (!only) {
    const L = $('list'); PAGES.forEach(p => L.append(h('div', { class: 'li' + (p[0] === selPage ? ' on' : ''), onclick: () => { selPage = p[0]; localStorage.setItem('ht_edpage', selPage); selBtn = null; render(); } }, h('span', { class: 'dot' }), p[1])));
    L.append(h('div', { style: 'padding:12px;color:#777;font-size:11px;line-height:1.5' }, 'Everything here is saved to gamedata.json and used by the real pages. Click a button in the preview of the Main menu to select it. Load pages: the per-night title, picture and music are in the NIGHTS tab.'));
    const C = $('center'), wrap = h('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0' });
    const url = meta[2] + (selPage === 'load' ? selN : ''); const bar = h('div', { class: 'tbar' }, h('b', { style: 'color:#e66' }, meta[1].toUpperCase()), btn('\u21BB Reload preview', () => { T.ready = false; T.frame.contentWindow.location.reload(); }, 'sm'));
    if (selPage === 'load') { const ns = h('select'); Object.keys(D.nights).forEach(k => ns.append(h('option', { value: k }, D.nights[k].name))); ns.value = selN; ns.onchange = () => { selN = ns.value; render(); }; bar.append('Night:', ns); }
    const fr = h('iframe', { class: 'gframe', src: url }); T.frame = fr; T.ready = false; wrap.append(bar, h('div', { class: 'gwrap' }, fr)); C.append(wrap);
  }
  const I = $('insp'); if (only) I.innerHTML = '';
  if (selPage === 'menu') {
    const B = P.buttons = P.buttons || [], FXO = P.fx = P.fx || {}; if (selBtn && selBtn !== '__logo' && !B.find(b => b.id === selBtn)) selBtn = null;
    const bl = h('div', { style: 'border:1px solid #2a2a30' }); B.forEach((b, i) => bl.append(h('div', { class: 'li' + (b.id === selBtn ? ' on' : '') + (b.enabled === false ? ' off' : ''), onclick: () => { selBtn = b.id; render(); } }, h('span', { class: 'dot' }), b.label, h('small', {}, b.action || 'none'),
      btn('\u2191', e => { e.stopPropagation(); if (i) { [B[i - 1], B[i]] = [B[i], B[i - 1]]; changed(1); } }, 'sm'), btn('\u2193', e => { e.stopPropagation(); if (i < B.length - 1) { [B[i + 1], B[i]] = [B[i], B[i + 1]]; changed(1); } }, 'sm'))));
    I.append(sec('MENU BUTTONS', bl, h('div', { style: 'margin-top:6px;display:flex;gap:6px' }, btn('+ Add button', () => { const id = HTData.uid('btn', B); B.push({ id, label: 'NEW BUTTON', sub: '', action: 'none', enabled: true, style: '', unlockAfter: '', hoverSound: '', clickSound: '', hoverFx: 'scramble' }); selBtn = id; changed(1); }, 'sm'), btn('Duplicate', () => { const b = B.find(x => x.id === selBtn); if (b) { const c = JSON.parse(JSON.stringify(b)); c.id = HTData.uid('btn', B); c.label += ' 2'; B.splice(B.indexOf(b) + 1, 0, c); selBtn = c.id; changed(1); } }, 'sm'), btn('Delete', () => { const b = B.find(x => x.id === selBtn); if (b && confirm('Delete button "' + b.label + '"?')) { B.splice(B.indexOf(b), 1); selBtn = null; changed(1); } }, 'sm danger'))));
    const b = B.find(x => x.id === selBtn);
    if (b) {
      const [kind, ...rest] = String(b.action || 'none').split(':'), arg = rest.join(':'), setAct = (k, a) => { b.action = k === 'none' || k === 'quit' ? k : k + ':' + (a || ''); changed(1); };
      const nightSel = h('select'); Object.keys(D.nights).forEach(k => nightSel.append(h('option', { value: k }, D.nights[k].name))); nightSel.value = D.nights[arg] ? arg : 'night1'; nightSel.onchange = () => setAct(kind, nightSel.value);
      const kSel = h('select'); [['none', 'Nothing'], ['night', 'Start a night'], ['nightmare', 'Start a night (red NIGHTMARE flash)'], ['page', 'Open a page'], ['url', 'Open a web link'], ['quit', 'Quit the game']].forEach(([v, n]) => kSel.append(h('option', { value: v }, n))); kSel.value = kind; kSel.onchange = () => setAct(kSel.value, kSel.value === 'night' || kSel.value === 'nightmare' ? 'night1' : kSel.value === 'page' ? 'Options.html' : '');
      const argEl = (kind === 'night' || kind === 'nightmare') ? nightSel : (kind === 'page' || kind === 'url') ? h('input', { type: 'text', value: arg, placeholder: kind === 'page' ? 'Options.html' : 'https://', oninput: e => setAct(kind, e.target.value) }) : null;
      I.append(sec('SELECTED BUTTON: ' + b.label, row('Label', tIn(b, 'label', 1)), row('Small text', tIn(b, 'sub'), '{ach} = achievements count.'), row('Shown', chk(b, 'enabled', 1), 'Off = hidden in the game.'), row('Action', kSel), argEl ? row('Target', argEl, kind === 'page' ? 'Index.html, Options.html, Achievements.html, GameEditor.html, Warning.html ...' : '') : null,
        row('Look', sel(b, 'style', [['', 'Normal'], ['nm', 'Red (nightmare)'], ['dev', 'Small (debug tools)']], 0)), row('Locked until cleared', sel(b, 'unlockAfter', [['', 'Never locked'], ...Object.keys(D.nights).map(k => [k, D.nights[k].name])], 0)),
        row('Hover effect', sel(b, 'hoverFx', [['scramble', 'Text corrupts'], ['glitch', 'Glitch'], ['shake', 'Shake'], ['none', 'None (just glow)']], 0)), row('Hover sound', fileRow(b, 'hoverSound', 'audio', 'Sound/custom', 'HOVER SOUND'), 'Empty = the menu default below.'), row('Click sound', fileRow(b, 'clickSound', 'audio', 'Sound/custom', 'CLICK SOUND'))));
    } else I.append(h('p', { style: 'color:#777;font-size:12px' }, 'Click a button in the preview (or in the list) to edit it.'));
    I.append(sec('BACKGROUND EFFECTS (each can be disabled)', h('div', { class: 'chk', style: 'flex-direction:column;gap:6px' }, ...FXN.map(([k, n]) => h('label', {}, h('input', { type: 'checkbox', checked: FXO[k] !== false ? '' : null, onchange: e => { FXO[k] = e.target.checked; changed(); } }), n)))));
    I.append(sec('LOGO & TEXT', pf(P, 'logoText', 'Logo text', 'text'), pf(P, 'useImage', 'Use logo picture', 'bool'), pf(P, 'logoImage', 'Logo picture', 'image'), pf(P, 'tag', 'Small tag under logo', 'text', 'Leave empty for none.'), pf(P, 'version', 'Version text', 'text'), pf(P, 'bg', 'Background picture', 'image'), row('Red tint (nightmare hover)', tIn(P, 'tint'), 'CSS colour like rgba(150,0,0,.55). Empty = default.')));
    I.append(sec('MENU SOUNDS', pf(P, 'music', 'Music', 'audio'), row('Music volume', rng(P, 'musicVolume', 0, 100, 5)), pf(P, 'hoverSound', 'Default hover sound', 'audio'), pf(P, 'clickSound', 'Default click sound', 'audio'), pf(P, 'lockedSound', 'Locked-button sound', 'audio')));
    const wt = h('textarea', { rows: 6, style: 'width:100%;box-sizing:border-box;background:#0a0a0c;color:#e8e2d0;border:1px solid #444;font:13px "Courier New",monospace' }); wt.value = (P.whispers || []).join('\n'); wt.oninput = () => { P.whispers = wt.value.split('\n').filter(x => x.trim()); changed(); }; I.append(sec('WHISPER LINES (one per line)', wt));
    return;
  }
  const S2 = {
    splash: [['text', 'Fallback text', 'text'], ['image', 'Title picture', 'image'], ['hold', 'Shows for (s)', 'num']],
    warning: [['title', 'Title', 'text'], ['subtitle', 'Subtitle', 'text'], ['text', 'Warning text', 'long'], ['button', 'Button label', 'text'], ['bg', 'Background', 'image'], ['music', 'Music', 'audio'], ['confirmSound', 'Button sound', 'audio'], ['blur', 'Blurred background', 'bool']],
    note: [['notes', '', 'notes'], ['bg', 'Background', 'image'], ['typing', 'Typewriter effect', 'bool'], ['sound', 'Sound at the end', 'audio']],
    load: [['duration', 'Normal nights: seconds', 'num'], ['durationRed', 'Nightmare: seconds', 'num'], ['textDelay', 'Text appears after (s)', 'num'], ['blur', 'Blur-in', 'bool'], ['zoom', 'Slow zoom', 'bool'], ['glitchRed', 'Glitch (nightmare)', 'bool'], ['staticRed', 'Static overlay (nightmare)', 'bool'], ['music', 'Play the night\'s load music', 'bool']],
    sixam: [['first', 'First text (e.g. 5:59)', 'text'], ['second', 'Then (e.g. 6:00)', 'text'], ['sound', 'Sound', 'audio'], ['hold', 'Total seconds', 'num']],
    credits: [['bg', 'Background', 'image'], ['music', 'Credits music', 'audio'], ['musicVolume', 'Music volume', 'vol'], ['speed', 'Scroll speed (px/s)', 'num'], ['fontSize', 'Text size (px)', 'num'], ['color', 'Text colour', 'text'], ['text', 'Credits text', 'big', 'Lines starting with # are headings (red). Empty lines are spaces.'], ['endTitle', 'End title', 'text'], ['endSub', 'End title small text', 'text'], ['endMusic', 'End title music', 'audio'], ['endHold', 'Buttons appear after (s)', 'num'], ['buttons', '', 'btns']],
    gameover: [['video', 'Video file', 'text'], ['image', 'Fallback picture', 'image'], ['retry', 'Retry button', 'text'], ['menu', 'Menu button', 'text'], ['showBy', 'Show "Taken by"', 'bool'], ['sound', 'Sound', 'audio'], ['delay', 'Buttons appear after (s)', 'num']]
  }[selPage];
  I.append(sec(meta[1].toUpperCase(), ...S2.map(([k, l, t, hp]) => {
    if (t === 'btns') { P.buttons = P.buttons || []; return h('div', {}, h('div', { class: 'help', style: 'grid-column:auto;margin:8px 0' }, 'BUTTONS on the end screen (the player chooses where to go):'), ...P.buttons.map((b, i) => h('div', { style: 'border:1px solid #2a2a30;padding:6px;margin:4px 0' }, row('Button text', tIn(b, 'label')), actionRow(b, 'action', 'Goes to'), btn('Remove', () => { P.buttons.splice(i, 1); changed(1); }, 'sm danger'))), btn('+ Add button', () => { P.buttons.push({ label: 'New button', action: 'page:Index.html' }); changed(1); }, 'sm')); }
    if (t === 'notes') { const ta = h('textarea', { rows: 12, style: 'width:100%;box-sizing:border-box;background:#0a0a0c;color:#e8e2d0;border:1px solid #444;font:13px "Courier New",monospace' }); ta.value = (P.notes || []).join('\n'); ta.oninput = () => { P.notes = ta.value.split('\n').filter(x => x.trim()); changed(); }; return h('div', {}, h('div', { class: 'help' }, 'One random line is typed each time (one per line):'), ta); }
    return pf(P, k, l, t, hp);
  })));
}


/* ---------- EFFECT SOUNDS (Effects tab) ---------- */
function fxSoundSec(type) {
  D.fxSounds = D.fxSounds || {}; const c = D.fxSounds[type] = Object.assign({ mode: type === 'flicker' || type === 'glitch' ? 'synth' : 'none', files: [], volume: 80 }, D.fxSounds[type]);
  const lst = h('div'); c.files.forEach((f, i) => lst.append(h('div', { style: 'display:flex;gap:6px;align-items:center;font-size:12px;margin:2px 0' }, btn('\u25B6', () => { const a = new Audio(f); a.volume = .6; a.play().catch(() => {}); }, 'sm'), h('span', { style: 'flex:1;overflow:hidden;text-overflow:ellipsis', title: f }, bn(f)), btn('\u2715', () => { c.files.splice(i, 1); changed(1); }, 'sm danger'))));
  return sec('EFFECT SOUND', row('Sound', sel(c, 'mode', [['synth', 'Built-in (synth)'], ['custom', 'Custom files'], ['none', 'Silent']], 1), 'Played every time this effect fires (a flicker, a glitch pulse...). Add several files to pick randomly.'),
    c.mode === 'custom' ? h('div', {}, lst, btn('+ Add / import sound(s)', async () => { const r = await pick({ kind: 'audio', importSub: 'Sound/fx', title: 'EFFECT SOUND' }); if (r.length) { c.files.push(...r); changed(1); } }, 'sm')) : null,
    row('Volume', rng(c, 'volume', 0, 100, 5)), btn('\u25B6 Test sound', () => { FX.sounds = D.fxSounds; FX.fxsfx(type); }, 'sm'));
}

/* ---------- CALLS: phone calls with subtitles ---------- */
let selC = null, callAu = null, callIv = 0; const byC = id => (D.calls || []).find(c => c.id === id);
const r1 = v => Math.round(v * 10) / 10, mmss = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + '.' + Math.floor((s % 1) * 10);
function renderCalls() {
  D.calls = D.calls || []; if (!byC(selC)) selC = D.calls[0] && D.calls[0].id;
  const L = $('list'); L.append(h('div', { class: 'lh' }, btn('+ New call', () => { const id = HTData.uid('call', D.calls); D.calls.push({ id, name: 'New call', speaker: 'Caller', nights: [], enabled: true, first: [35, 60], ring: 'Assets/Sound/calls/calling.ogg', audio: '', end: 'Assets/Sound/calls/endCall.ogg', ignore: 5, volume: 100, subtitles: [], style: {} }); selC = id; changed(1); }),
    btn('Duplicate', () => { const c = byC(selC); if (!c) return; const d = JSON.parse(JSON.stringify(c)); d.id = HTData.uid('call', D.calls); d.name += ' copy'; D.calls.push(d); selC = d.id; changed(1); }),
    btn('Delete', () => { const c = byC(selC); if (c && confirm('Delete call "' + c.name + '"?')) { D.calls.splice(D.calls.indexOf(c), 1); selC = D.calls[0] && D.calls[0].id; changed(1); } }, 'danger')));
  D.calls.forEach(c => L.append(h('div', { class: 'li' + (c.id === selC ? ' on' : '') + (c.enabled === false ? ' off' : ''), onclick: () => { selC = c.id; render(); } }, h('span', { class: 'dot' }), c.name, h('small', {}, (c.subtitles || []).length + ' sub'))));
  const c = byC(selC), C = $('center'), I = $('insp');
  if (!c) { C.append(h('p', { style: 'padding:20px;color:#888' }, 'No calls. Press + New call.')); return; } c.subtitles = c.subtitles || []; c.style = c.style || {}; c.first = c.first || [35, 60];
  const au = new Audio(); au.preload = 'metadata'; au.src = c.audio || ''; au.volume = .8; callAu = au; let dur = 0, state = {}, selSub = -1, drawTl = () => {};
  const style = () => Object.assign({}, D.subtitleStyle, c.style);
  const tdur = () => dur > 0 ? dur : Math.max(30, Math.max(0, ...c.subtitles.map(s => s.end)) + 5);
  const box = h('div', { style: 'position:relative;height:190px;background:#08080a;border:1px solid #333;overflow:hidden;flex:none' }, h('div', { style: 'position:absolute;left:8px;top:6px;color:#555;font-size:11px' }, 'Subtitle preview (plays with the audio)')); SUB.setHost(box);
  const seek = h('input', { type: 'range', min: 0, max: 1000, value: 0, style: 'flex:1' }), tl = h('div', { style: 'position:relative;height:74px;background:#0b0b0e;border:1px solid #333;flex:none;user-select:none;cursor:pointer' }), time = h('span', { style: 'color:#a99;min-width:150px;text-align:right' }, '0:00.0');
  const play = btn('\u25B6', () => { if (au.paused) { au.play().catch(() => {}); play.textContent = '\u23F8'; } else { au.pause(); play.textContent = '\u25B6'; } });
  seek.oninput = () => { au.currentTime = seek.value / 1000 * tdur(); };
  const rate = h('select', {}, ...[[.5, '0.5x'], [1, '1x'], [1.5, '1.5x']].map(([v, n]) => h('option', { value: v, selected: v === 1 ? '' : null }, n))); rate.onchange = () => { au.playbackRate = +rate.value; };
  const addHere = () => { const t0 = r1(au.currentTime); c.subtitles.push({ start: t0, end: r1(t0 + 3), text: 'New subtitle' }); c.subtitles.sort((a, b) => a.start - b.start); selSub = c.subtitles.findIndex(s => s.start === t0); changed(1); };
  const tools = h('div', { class: 'tbar' }, play, btn('-1s', () => { au.currentTime = Math.max(0, au.currentTime - 1); }, 'sm'), btn('+1s', () => { au.currentTime += 1; }, 'sm'), seek, time, rate, btn('+ Add subtitle here', addHere));
  drawTl = () => {
    tl.innerHTML = ''; const TT = tdur(); for (let i = 0; i <= 10; i++) tl.append(h('div', { style: `position:absolute;left:${i * 10}%;top:0;bottom:0;border-left:1px solid #222;color:#555;font-size:10px;padding-left:2px` }, mmss(TT * i / 10).slice(0, -2)));
    c.subtitles.forEach((s, i) => { const b = h('div', { title: s.text, style: `position:absolute;top:${22 + (i % 3) * 16}px;height:14px;left:${s.start / TT * 100}%;width:${Math.max(.6, (s.end - s.start) / TT * 100)}%;background:${i === selSub ? '#e55' : '#a8741f'};border:1px solid #000;overflow:hidden;font-size:10px;color:#000;cursor:grab;white-space:nowrap` }, s.text);
      b.onpointerdown = e => { e.stopPropagation(); selSub = i; const r = tl.getBoundingClientRect(), edge = e.offsetX > b.offsetWidth - 7, x0 = e.clientX, s0 = s.start, e0 = s.end; b.setPointerCapture(e.pointerId);
        b.onpointermove = ev => { const d = (ev.clientX - x0) / r.width * TT; if (edge) s.end = r1(Math.max(s.start + .2, e0 + d)); else { const len = e0 - s0; s.start = r1(Math.max(0, s0 + d)); s.end = r1(s.start + len); } drawTl(); }; b.onpointerup = () => { b.onpointermove = b.onpointerup = null; c.subtitles.sort((a, b2) => a.start - b2.start); changed(1); }; }; tl.append(b); });
    tl.append(h('div', { id: 'plh', style: 'position:absolute;top:0;bottom:0;width:2px;background:#4af;pointer-events:none;left:' + (au.currentTime / TT * 100) + '%' }));
  };
  tl.onpointerdown = e => { const r = tl.getBoundingClientRect(); au.currentTime = (e.clientX - r.left) / r.width * tdur(); };
  au.onloadedmetadata = () => { dur = au.duration || 0; drawTl(); }; au.onended = () => { play.textContent = '\u25B6'; };
  callIv = setInterval(() => { const TT = tdur(), t = au.currentTime; seek.value = t / TT * 1000; time.textContent = mmss(t) + ' / ' + mmss(TT); const ph = tl.querySelector('#plh'); if (ph) ph.style.left = t / TT * 100 + '%'; SUB.sync(c.subtitles, t, state, style()); if (au.paused) play.textContent = '\u25B6'; }, 50);
  const fr = h('iframe', { class: 'gframe', src: 'Game.html?mode=test&night=' + selN, style: 'position:static;height:240px;flex:none' }); T.frame = fr; T.ready = false;
  C.append(h('div', { style: 'padding:10px;display:flex;flex-direction:column;gap:10px;overflow:auto;flex:1' }, tools, tl, box, h('div', { class: 'tbar' }, btn('\u25B6 Ring this call in the game', () => send({ cmd: 'call', id: c.id })), h('span', { style: 'color:#777;font-size:11px' }, 'Plays the ring, then the message with these subtitles, inside the real game.')), fr));
  drawTl();
  I.append(sec('CALL', row('Name', tIn(c, 'name', 1)), row('Caller name', tIn(c, 'speaker')), row('Enabled', chk(c, 'enabled', 1)),
    row('On nights', h('div', { class: 'chk' }, ...Object.keys(D.nights).map(k => h('label', {}, h('input', { type: 'checkbox', checked: (c.nights || []).includes(k) ? '' : null, onchange: e => { c.nights = c.nights || []; e.target.checked ? c.nights.includes(k) || c.nights.push(k) : c.nights.splice(c.nights.indexOf(k), 1); changed(); } }), D.nights[k].name))), 'The caller rings ONCE per night. If two enabled calls share a night, the first in the list is used.'),
    row('First ring between (s)', h('div', { style: 'display:flex;gap:6px' }, nIn(c.first, 0, { min: 1 }), nIn(c.first, 1, { min: 1 }))), row('Auto-play after (s)', nIn(c, 'ignore', { min: 1, def: 5 }), 'If the player ignores the ring, the message starts by itself.')));
  I.append(sec('AUDIO FOR THIS NIGHT', row('Message audio', fileRow(c, 'audio', 'audio', 'Sound/calls', 'CALL AUDIO')), row('Ring sound', fileRow(c, 'ring', 'audio', 'Sound/calls', 'RING')), row('Hang-up sound', fileRow(c, 'end', 'audio', 'Sound/calls', 'HANG-UP')), row('Volume', rng(c, 'volume', 0, 100, 5))));
  const sl = h('div'); c.subtitles.forEach((s, i) => { const ri = h('div', { style: `border:1px solid ${i === selSub ? '#e55' : '#2a2a30'};padding:6px;margin:4px 0;background:#121216` }, h('div', { style: 'display:flex;gap:6px;align-items:center;font-size:11px;color:#888' }, 'from', nIn(s, 'start', { step: .1, min: 0, cb: drawTl }), btn('now', () => { s.start = r1(au.currentTime); changed(1); }, 'sm'), 'to', nIn(s, 'end', { step: .1, min: 0, cb: drawTl }), btn('now', () => { s.end = r1(au.currentTime); changed(1); }, 'sm'), btn('\u25B6', () => { au.currentTime = s.start; au.play().catch(() => {}); }, 'sm'), btn('\u2715', () => { c.subtitles.splice(i, 1); changed(1); }, 'sm danger')), h('input', { type: 'text', value: s.text || '', style: 'margin-top:4px', oninput: e => { s.text = e.target.value; drawTl(); changed(); } })); ri.onclick = () => { selSub = i; drawTl(); }; sl.append(ri); });
  I.append(sec('SUBTITLES', h('div', { class: 'help', style: 'grid-column:auto;margin-bottom:6px' }, 'Press play, then "+ Add subtitle here" when the voice starts. Drag a bar on the timeline to move it, drag its right edge to resize. "now" copies the current playback time.'), sl, btn('+ Add subtitle here', addHere, 'sm')));
  I.append(sec('SUBTITLE LOOK (this call; empty = default)', styleForm(c.style, D.subtitleStyle)));
}


/* ---------- SCRIPT: scripted nights (a timeline that plays like a video) ---------- */
const EVT = {
  anomaly: ['Anomaly appears', '#e55', 0], jumpscare: ['Jumpscare', '#f84', 0], die: ['Kill the player', '#f22', 0], sound: ['Play sound', '#4ae', 1], music: ['Music', '#6ae', 1], odd: ['Odd sound', '#8ac', 1], subtitle: ['Subtitle', '#fd4', 2],
  fx: ['Screen effect', '#b6f', 3], blackout: ['Lights out', '#999', 3], look: ['Force camera', '#6cc', 3], battery: ['Set battery', '#9c6', 3], call: ['Phone call', '#e8a', 4], emil: ['Emil', '#c7f', 4], achievement: ['Achievement', '#4d6', 5], end: ['END of night', '#fff', 5]
};
const evDef = {
  anomaly: () => ({ anomaly: (D.anomalies[0] || {}).id, limit: 0, forever: false, appear: 'default', cue: 'default', fail: 'jumpscare', onAppear: [], onClear: [], onFail: [] }), sound: () => ({ file: '', volume: 80, loop: false, dur: 0, pan: 0, pitch: 1, lowpass: 0, echo: 0, distort: 0 }), subtitle: () => ({ text: 'Hello...', dur: 3, style: {} }),
  fx: () => ({ fx: 'glitch', i: 1, dur: 2 }), jumpscare: () => ({ jumpscare: (D.jumpscares[0] || {}).id, die: false }), die: () => ({ how: 'blackout', jumpscare: (D.jumpscares[0] || {}).id, hold: 1500, sound: '', by: '' }), achievement: () => ({ id: 'survived' }),
  blackout: () => ({ ms: 1200, flicker: true }), look: () => ({ side: 'right', lock: 3000 }), battery: () => ({ value: 50 }), music: () => ({ op: 'play', file: '', volume: 100, loop: true }), call: () => ({ id: (D.calls[0] || {}).id }), emil: () => ({}), odd: () => ({ id: (D.sounds[0] || {}).id }), end: () => ({})
};
function evSum(e) {
  const nm = (arr, id) => ((arr || []).find(x => x.id === id) || {}).name || id;
  switch (e.type) { case 'anomaly': return nm(D.anomalies, e.anomaly); case 'sound': return bn(e.file || '(no file)'); case 'subtitle': return '"' + String(e.text || '').slice(0, 28) + '"'; case 'fx': return e.fx + ' x' + e.i + ' ' + e.dur + 's'; case 'jumpscare': return nm(D.jumpscares, e.jumpscare) + (e.die ? ' (kills)' : ' (harmless)'); case 'die': return e.how === 'jumpscare' ? 'jumpscare ' + nm(D.jumpscares, e.jumpscare) : 'black out'; case 'achievement': return e.id; case 'blackout': return e.ms + 'ms'; case 'look': return e.side + ' lock ' + e.lock + 'ms'; case 'battery': return e.value + '%'; case 'music': return e.op + ' ' + bn(e.file || ''); case 'call': return nm(D.calls, e.id); case 'odd': return nm(D.sounds, e.id); default: return ''; }
}
let selEv = null, pendingRun = null;
const isCustom = id => !['night1', 'night2', 'nightmare'].includes(id);
function newNight() {
  const base = JSON.parse(JSON.stringify(D.nights.night1)); let k = 1; while (D.nights['scripted' + k]) k++; const id = 'scripted' + k;
  Object.assign(base, { name: 'Scripted night ' + k, title: 'Scripted', subtitle: '', duration: 120, hourChance: [0, 0, 0, 0, 0, 0], next: '', script: { enabled: true, random: false, endTo: '6am', endChoices: [{ label: 'Main menu', action: 'page:Index.html' }, { label: 'Credits', action: 'page:Credits.html' }], events: [] } });
  D.nights[id] = base; selN = id; selEv = null; changed(1);
}
function subActions(list, title, help) {
  const w = h('div', { style: 'border-left:2px solid #333;padding-left:8px;margin:6px 0' }, h('div', { style: 'color:#e66;font-size:11px;letter-spacing:.15em' }, title), help ? h('div', { class: 'help', style: 'grid-column:auto' }, help) : null);
  list.forEach((a, i) => { const d = h('details', { style: 'margin:3px 0;background:#121216;border:1px solid #2a2a30', open: a._open ? '' : null }, h('summary', { style: 'cursor:pointer;padding:3px 6px;font-size:12px' }, '+' + (a.t || 0) + 's  ' + (EVT[a.type] || ['?'])[0] + '  ' + evSum(a)), h('div', { style: 'padding:6px' }, row('After (s)', nIn(a, 't', { step: .1, min: 0 })), evFields(a), btn('Remove', () => { list.splice(i, 1); changed(1); }, 'sm danger'))); d.ontoggle = () => { a._open = d.open; }; w.append(d); });
  const ts = h('select', {}, ...Object.keys(EVT).filter(k => k !== 'anomaly').map(k => h('option', { value: k }, EVT[k][0]))); w.append(h('div', { style: 'display:flex;gap:4px;margin-top:4px' }, ts, btn('+ Add', () => { list.push(Object.assign({ t: 0, type: ts.value }, evDef[ts.value]())); changed(1); }, 'sm'))); return w;
}
function evFields(e) {
  const w = h('div'), A = (l, el, hp) => w.append(row(l, el, hp)), jsOpts = D.jumpscares.map(j => [j.id, j.name]);
  switch (e.type) {
    case 'anomaly': A('Anomaly', sel(e, 'anomaly', D.anomalies.map(a => [a.id, a.name]), 1), 'Pick Emil to make her appear.'); A('Time limit (s)', nIn(e, 'limit', { min: 0, step: .5 }), '0 = the anomaly / night default.'); A('Never times out', chk(e, 'forever')); A('Appear style', sel(e, 'appear', [['default', '(its own)'], ['instant', 'Instant'], ['fade', 'Fade'], ['blurIn', 'Blur-in'], ['flicker', 'Flicker'], ['glitch', 'Glitch'], ['blackout', 'Lights cut off']], 0)); A('Appear cue', sel(e, 'cue', [['default', '(its own)'], ['boom', 'Big boom'], ['silent', 'Silent']], 0));
      A('If NOT cleared in time', sel(e, 'fail', [['jumpscare', 'Kill: its jumpscare'], ['blackout', 'Kill: black out'], ['harmless', 'Harmless jumpscare, night goes on'], ['nothing', 'It just vanishes']], 0)); e.onAppear = e.onAppear || []; e.onClear = e.onClear || []; e.onFail = e.onFail || [];
      w.append(subActions(e.onAppear, 'WHEN IT APPEARS DO...', 'Let it talk to the player: a sound with your voice acting + a subtitle.'), subActions(e.onClear, 'IF THE PLAYER REMOVES IT DO...'), subActions(e.onFail, 'IF THE PLAYER FAILS DO... (before the outcome above)')); break;
    case 'sound': A('Sound file', fileRow(e, 'file', 'audio', 'Sound/script', 'SCRIPT SOUND')); A('Volume', rng(e, 'volume', 0, 100, 5)); A('Loop', chk(e, 'loop')); A('Stop after (s)', nIn(e, 'dur', { min: 0, step: .5 }), '0 = play to the end.'); A('Pan', rng(e, 'pan', -1, 1, .1)); A('Pitch', rng(e, 'pitch', .5, 1.6, .05)); A('Muffle', rng(e, 'lowpass', 0, 1, .05)); A('Echo', rng(e, 'echo', 0, 1, .05)); A('Distortion', rng(e, 'distort', 0, 1, .05)); break;
    case 'subtitle': { const ta = h('textarea', { rows: 3, style: 'width:100%;box-sizing:border-box;background:#0a0a0c;color:#e8e2d0;border:1px solid #444;font:13px "Courier New",monospace' }); ta.value = e.text || ''; ta.oninput = () => { e.text = ta.value; changed(); }; A('Text', ta); A('Shows for (s)', nIn(e, 'dur', { min: 0, step: .5 }), '0 = until the end of the night.'); e.style = e.style || {}; w.append(h('details', { style: 'margin:6px 0' }, h('summary', { style: 'cursor:pointer;color:#e66' }, 'Look of this subtitle (font, colour, effects, typing sound...)'), styleForm(e.style, D.subtitleStyle))); break; }
    case 'fx': A('Effect', sel(e, 'fx', EFX.filter(x => x[0] !== 'camera'), 0)); A('Intensity', nIn(e, 'i', { step: .1, min: 0, max: 3, def: 1 })); A('Lasts (s)', nIn(e, 'dur', { step: .5, min: .1, def: 2 })); break;
    case 'jumpscare': A('Jumpscare', sel(e, 'jumpscare', jsOpts, 0)); A('Kills the player', chk(e, 'die'), 'OFF = harmless, the night goes on.'); break;
    case 'die': A('How', sel(e, 'how', [['blackout', 'Black out'], ['jumpscare', 'Jumpscare']], 1)); if (e.how === 'jumpscare') A('Jumpscare', sel(e, 'jumpscare', jsOpts, 0)); else A('Black for (ms)', nIn(e, 'hold', { min: 0, step: 100, def: 1500 })); A('Sound', fileRow(e, 'sound', 'audio', 'Sound/script', 'DEATH SOUND')); A('"Taken by" text', tIn(e, 'by')); break;
    case 'achievement': A('Achievement', sel(e, 'id', HTAch.ACH.map(a => [a.id, a.name]), 0), 'Make your own in the SCRIPT tab > Custom achievements.'); break;
    case 'blackout': A('Length (ms)', nIn(e, 'ms', { min: 100, step: 100, def: 1200 })); A('Flickering', chk(e, 'flicker')); break;
    case 'look': A('Look', sel(e, 'side', [['left', 'Left'], ['right', 'Right'], ['center', 'Middle']], 0)); A('Lock the camera (ms)', nIn(e, 'lock', { min: 0, step: 500 }), '0 = the player can move again at once.'); break;
    case 'battery': A('Battery %', nIn(e, 'value', { min: 0, max: 100 })); break;
    case 'music': A('Do', sel(e, 'op', [['play', 'Play this music'], ['stop', 'Stop the music'], ['volume', 'Change volume']], 1)); if (e.op === 'play') { A('File', fileRow(e, 'file', 'audio', 'Music', 'MUSIC')); A('Loop', chk(e, 'loop')); } if (e.op !== 'stop') A('Volume', rng(e, 'volume', 0, 100, 5)); break;
    case 'call': A('Call', sel(e, 'id', (D.calls || []).map(c => [c.id, c.name]), 0), 'Rings the phone now (edit it in the CALLS tab).'); break;
    case 'odd': A('Odd sound', sel(e, 'id', (D.sounds || []).map(s => [s.id, s.name]), 0)); break;
    case 'emil': w.append(h('div', { class: 'help', style: 'grid-column:auto' }, 'Emil appears now (the player must look right).')); break;
    case 'end': w.append(h('div', { class: 'help', style: 'grid-column:auto' }, 'Ends the night here. Where the player goes is set in "WHEN THE NIGHT ENDS".')); break;
  }
  return w;
}
function renderScript() {
  const L = $('list'); L.append(h('div', { class: 'lh' }, btn('+ New scripted night', newNight), btn('Delete', () => { const n = D.nights[selN]; if (n && isCustom(selN) && confirm('Delete night "' + n.name + '"?')) { delete D.nights[selN]; Object.values(D.nights).forEach(x => { if (x.next === selN) x.next = ''; }); selN = 'night1'; selEv = null; changed(1); } }, 'danger')));
  Object.keys(D.nights).forEach(k => L.append(h('div', { class: 'li' + (k === selN ? ' on' : ''), onclick: () => { selN = k; selEv = null; render(); } }, h('span', { class: 'dot', style: D.nights[k].script && D.nights[k].script.enabled ? '' : 'background:#555' }), D.nights[k].name, h('small', {}, D.nights[k].script && D.nights[k].script.enabled ? '\u25B6 script' : 'random'))));
  const n = D.nights[selN], C = $('center'), I = $('insp'); if (!n) return; n.script = Object.assign({ enabled: false, random: false, endTo: '6am', endChoices: [], events: [] }, n.script); const S = n.script, EV = S.events, TD = n.duration || 120;
  const wrap = h('div', { style: 'display:flex;flex-direction:column;flex:1;min-height:0' });
  const run = from => { pendingRun = { from }; T.ready = false; fr.contentWindow.location.reload(); }; const clock = h('span', { style: 'color:#a99;min-width:110px' }, '0:00'); const fromIn = h('input', { type: 'number', value: 0, step: 1, min: 0, style: 'width:70px' });
  const bar = h('div', { class: 'tbar' }, btn('\u25B6 Run from start', () => run(0)), btn('\u25B6 Run from', () => run(+fromIn.value || 0)), fromIn, 's', btn('\u25A0 Stop / reset', () => { pendingRun = null; fr.contentWindow.location.reload(); }), clock, h('span', { style: 'color:#777;font-size:11px' }, S.enabled ? 'Plays your script in the real game.' : 'Tick "Scripted night" on the right first.'));
  const fr = h('iframe', { class: 'gframe', src: 'Game.html?mode=test&night=' + selN }); T.frame = fr; T.ready = false;
  const tl = h('div', { style: 'position:relative;height:170px;background:#0b0b0e;border-top:1px solid #333;flex:none;user-select:none;overflow:hidden' }), pl = h('div', { style: 'position:absolute;top:0;bottom:0;width:2px;background:#4af;pointer-events:none;left:0;z-index:5' });
  function drawTl() {
    tl.innerHTML = ''; for (let i = 0; i <= 6; i++) tl.append(h('div', { style: `position:absolute;left:${i / 6 * 100}%;top:0;bottom:0;border-left:1px solid #222;color:#666;font-size:10px;padding-left:3px` }, ['12 AM', '1 AM', '2 AM', '3 AM', '4 AM', '5 AM', '6 AM'][i] + '  ' + mmss(TD * i / 6).slice(0, -2)));
    EV.forEach(e => { const lane = (EVT[e.type] || [0, '#fff', 0])[2], b = h('div', { title: (EVT[e.type] || ['?'])[0] + ' - ' + evSum(e) + ' @' + e.t + 's', style: `position:absolute;top:${20 + lane * 24}px;left:calc(${e.t / TD * 100}% - 6px);width:12px;height:18px;background:${(EVT[e.type] || [0, '#fff'])[1]};border:${e === selEv ? '2px solid #fff' : '1px solid #000'};cursor:grab;border-radius:2px;z-index:3` });
      b.onpointerdown = ev => { ev.stopPropagation(); selEv = e; b.setPointerCapture(ev.pointerId); const r = tl.getBoundingClientRect(), x0 = ev.clientX, t0 = e.t; b.onpointermove = m => { e.t = Math.max(0, Math.min(TD, r1(t0 + (m.clientX - x0) / r.width * TD))); b.style.left = `calc(${e.t / TD * 100}% - 6px)`; clock.textContent = 'event @ ' + mmss(e.t); }; b.onpointerup = () => { b.onpointermove = b.onpointerup = null; EV.sort((a, c) => a.t - c.t); changed(1); }; }; tl.append(b); });
    tl.append(pl);
  }
  tl.ondblclick = ev => { const r = tl.getBoundingClientRect(); fromIn.value = r1((ev.clientX - r.left) / r.width * TD); }; drawTl();
  wrap.append(bar, h('div', { class: 'gwrap' }, fr), tl); C.append(wrap);
  const chs = S.endChoices = S.endChoices || [];
  I.append(sec('SCRIPTED NIGHT: ' + n.name.toUpperCase(), row('Scripted night', chk(S, 'enabled', 1), 'ON: this night plays your timeline. Anomalies, calls, Emil and odd sounds only happen when YOU add them.'), row('Length (s)', nIn(n, 'duration', { min: 10, step: 5, def: 120, re: 1 }), 'The clock goes 12 AM to 6 AM over this time.'), row('Also random stuff', chk(S, 'random'), 'ON: normal chance-based anomalies / calls / odd sounds run too.'), row('Name', tIn(n, 'name', 1))));
  const endTo = S.endTo && S.endTo.startsWith('page:') ? 'page' : S.endTo; const es = h('select'); [['6am', 'Normal: 6 AM screen, then the next night'], ['menu', 'Main menu'], ['credits', 'Credits page'], ['choose', 'Let the player CHOOSE a page'], ['page', 'A specific page']].forEach(([v, nn]) => es.append(h('option', { value: v }, nn))); es.value = endTo || '6am'; es.onchange = () => { S.endTo = es.value === 'page' ? 'page:Index.html' : es.value; changed(1); };
  I.append(sec('WHEN THE NIGHT ENDS', row('Go to', es), endTo === 'page' ? row('Page file', h('input', { type: 'text', value: S.endTo.slice(5), oninput: e => { S.endTo = 'page:' + e.target.value; changed(); } })) : null,
    endTo === 'choose' ? h('div', {}, ...chs.map((c, i) => h('div', { style: 'border:1px solid #2a2a30;padding:6px;margin:4px 0' }, row('Button text', tIn(c, 'label')), actionRow(c, 'action', 'Goes to'), btn('Remove', () => { chs.splice(i, 1); changed(1); }, 'sm danger'))), btn('+ Add choice', () => { chs.push({ label: 'New choice', action: 'page:Index.html' }); changed(1); }, 'sm')) : null,
    h('div', { class: 'help', style: 'grid-column:auto' }, 'Tip: the Credits page (PAGES tab) scrolls your credits, shows the end title, then lets the player pick where to go.')));
  const types = h('select'); Object.keys(EVT).forEach(k => types.append(h('option', { value: k }, EVT[k][0]))); const tIn2 = h('input', { type: 'number', value: 5, step: 1, min: 0, style: 'width:70px' });
  const list = h('div', { style: 'border:1px solid #2a2a30;max-height:230px;overflow:auto' }); EV.forEach(e => list.append(h('div', { class: 'li' + (e === selEv ? ' on' : ''), style: 'padding:4px 8px', onclick: () => { selEv = e; render(); } }, h('span', { class: 'dot', style: `background:${(EVT[e.type] || [0, '#fff'])[1]}` }), mmss(e.t).slice(0, -2) + ' ', h('b', { style: 'margin:0 4px' }, (EVT[e.type] || ['?'])[0]), h('small', { style: 'margin-left:6px;overflow:hidden;text-overflow:ellipsis' }, evSum(e)))));
  I.append(sec('EVENTS (' + EV.length + ')', h('div', { style: 'display:flex;gap:4px;margin-bottom:6px;align-items:center' }, 'at', tIn2, 's', types, btn('+ Add', () => { const e = Object.assign({ t: +tIn2.value || 0, type: types.value }, evDef[types.value]()); EV.push(e); EV.sort((a, b) => a.t - b.t); selEv = e; changed(1); }, 'sm')), list, h('div', { class: 'help', style: 'grid-column:auto' }, 'Click a marker on the timeline to edit it, drag it to move it in time. Double-click the timeline to set "Run from".')));
  if (selEv && EV.includes(selEv)) {
    const e = selEv;
    I.append(sec('EVENT: ' + EVT[e.type][0].toUpperCase(), row('At (s)', h('div', { style: 'display:flex;gap:6px' }, nIn(e, 't', { step: .1, min: 0, def: 0, re: 1 }), btn('= preview time', () => { e.t = r1(+clock.dataset.t || 0); changed(1); }, 'sm'))), evFields(e), h('div', { style: 'display:flex;gap:6px;margin-top:8px' }, btn('Duplicate', () => { const c = JSON.parse(JSON.stringify(e)); c.t = r1(e.t + 1); EV.push(c); EV.sort((a, b) => a.t - b.t); selEv = c; changed(1); }, 'sm'), btn('Delete event', () => { EV.splice(EV.indexOf(e), 1); selEv = null; changed(1); }, 'sm danger'))));
  }
  const ca = D.customAch = D.customAch || [];
  I.append(sec('CUSTOM ACHIEVEMENTS', ...ca.map((a, i) => h('div', { style: 'border:1px solid #2a2a30;padding:6px;margin:4px 0' }, row('Name', tIn(a, 'name')), row('Description', tIn(a, 'desc')), row('How to get it', tIn(a, 'how')), row('Colour', sel(a, 'mood', Object.keys(HTAch.MOODS).map(m => [m, m]), 0)), row('Secret', chk(a, 'secret')), h('div', { class: 'help' }, 'ID: ' + a.id + ' (use it in an Achievement event)'), btn('Delete', () => { ca.splice(i, 1); changed(1); }, 'sm danger'))), btn('+ New achievement', () => { const id = HTData.uid('custom_', ca.map(x => ({ id: x.id }))); ca.push({ id, name: 'New achievement', desc: 'Description', how: 'Do the thing.', mood: 'blood', secret: false }); HTAch.ACH.push(ca[ca.length - 1]); changed(1); }, 'sm')));
  I.append(sec('DEFAULT SUBTITLE LOOK (all subtitles and calls)', styleForm(D.subtitleStyle, {})));
  fr._onTime = t => { pl.style.left = (t / TD * 100) + '%'; clock.textContent = mmss(t); clock.dataset.t = t; };
}

/* ---------- shell ---------- */
const TABS = { ANOMALIES: renderAnomalies, JUMPSCARES: renderJumpscares, EFFECTS: renderEffects, SOUNDS: renderSounds, CALLS: renderCalls, NIGHTS: renderNights, SCRIPT: renderScript, PAGES: renderPages, TEST: renderTest };
function render() {
  if (jsPlay) { jsPlay.stop(); jsPlay = null; } if (callAu) { callAu.pause(); callAu = null; } clearInterval(callIv); const sp = document.getElementById('subPrev'); if (sp) sp.style.display = 'none';
  localStorage.setItem('ht_edtab', tab); T.frame = null; T.ready = false; T.log = null;
  ['list', 'center', 'insp'].forEach(i => $(i).innerHTML = '');
  $('tabs').innerHTML = ''; Object.keys(TABS).forEach(n => $('tabs').append(h('div', { class: 'tb' + (n === tab ? ' on' : ''), onclick: () => { tab = n; render(); } }, n)));
  const sx = $('insp').scrollTop; TABS[tab](); $('insp').scrollTop = sx;
}
$('bSave').onclick = () => { clearTimeout(saveT); doSave(); };
$('bExp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(D, null, 1)], { type: 'application/json' })); a.download = 'gamedata.json'; a.click(); };
$('bImp').onclick = () => $('fImp').click();
$('fImp').onchange = async e => { try { D = HTData.merge(HTData.defaults(), JSON.parse(await e.target.files[0].text())); HTData.set(D); selA = D.anomalies[0] && D.anomalies[0].id; selJ = D.jumpscares[0] && D.jumpscares[0].id; changed(1); } catch (err) { alert('Not a valid gamedata.json'); } };
$('bRes').onclick = () => { if (confirm('Reset ALL anomalies, jumpscares and nights to the defaults? This cannot be undone.')) { D = HTData.defaults(); HTData.set(D); selA = D.anomalies[0].id; selJ = D.jumpscares[0].id; changed(1); } };
$('bBack').onclick = async () => { clearTimeout(saveT); await HTData.save(D); location.href = 'Index.html'; };
addEventListener('beforeunload', () => { if (saveT) HTData.save(D); });
render();
})();

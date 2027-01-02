/* gamedata.js - everything the Game Editor can change + player settings. Loaded by every page. */
(function () {
'use strict';
const A = window.HTAPI || null;
const rng = (n, f) => Array.from({ length: n }, (_, i) => f(i + 1));

const DEFAULT_SETTINGS = {
  fullscreen: true, windowSize: '1280x720', res: 'auto', pix: 'auto', wide: true, fps: false, fpsLimit: 0, software: false,
  lowgfx: false, grain: true, camMove: 1, motionBlur: true, glitch: true, fisheye: true, reduceFlash: false,
  camMode: 'edge', master: 100, music: 100, sfx: 100,
  cheats: { indicators: false, infBattery: false, extraTime: false },
  keyboard: true, keys: { left: 'f', right: 'j', notebook: 'e', up: 'w', down: 's', select: 'enter', cassette: 'i', cassPlay: 'k' }
};

const NOTES = ["It hunts you", "you are not alone", "Don't look back", "They whisper at night", "Shadows move on their own", "Leave while you can", "It sees everything", "Silence is your only friend", "You can't escape", "Turn around", "There is no way out", "The walls have eyes", "Every step you take, it's closer", "Run now", "The darkness is alive", "Faint breathing behind you", "Your heartbeat is not alone", "Turn off the light", "You are not safe", "Listen closely", "Footsteps in the distance", "A figure in the corner", "Time is running out", "Your reflection is wrong", "Don't answer the knock", "They are in the walls", "You were warned", "Something is smiling in the dark", "Don't let it hear you breathe"];
function defaultPages() {
  const btn = (id, label, action, o) => Object.assign({ id, label, sub: '', action, enabled: true, style: '', unlockAfter: '', hoverSound: '', clickSound: '', hoverFx: 'scramble' }, o);
  return {
    menu: {
      logoText: 'HUNTED THRESHOLD', logoImage: 'Assets/Menu/title.png', useImage: true, tag: '', bg: 'Assets/Menu/Bg.png', music: 'Assets/Music/Menu.ogg', musicVolume: 100, version: "Wenzel's Project - 1.0.0v",
      hoverSound: '', clickSound: 'Assets/Sound/Confirm.ogg', lockedSound: 'Assets/Sound/Denied.ogg', tint: '',
      buttons: [btn('new', 'NEW GAME', 'night:night1', { sub: 'night 1' }), btn('cont', 'CONTINUE', 'night:night2', { sub: 'night 2', unlockAfter: 'night1' }), btn('nm', 'NIGHTMARE', 'nightmare', { style: 'nm' }), btn('ach', 'ACHIEVEMENTS', 'page:Achievements.html', { sub: '{ach}' }),
        btn('set', 'SETTINGS', 'page:Options.html'), btn('quit', 'QUIT', 'quit', { style: 'dev' })],
      fx: { parallax: true, breathe: true, mist: true, fog: true, staticVideo: true, flashes: true, eyes: true, blackouts: true, grain: true, scanlines: true, vignette: true, whispers: true, logoGlitch: true, logoGlow: true },
      whispers: ["It hunts you", "you are not alone", "Don't look back", "They whisper at night", "Shadows move on their own", "It sees everything", "Silence is your only friend", "The walls have eyes", "Something is smiling in the dark", "Don't let it hear you breathe", "Your reflection is wrong", "Turn around"]
    },
    splash: { image: 'Assets/Menu/title.png', text: 'HUNTED THRESHOLD', hold: 3.5 },
    warning: { title: 'WARNING', subtitle: 'This game contains:', text: 'flashing lights, disturbing imagery, loud sounds, jumpscares, and high-frequency audio. If you are sensitive to any of these elements, proceed with caution. (Settings has a "Reduce flashing" option.)', button: 'Continue', bg: 'Assets/BgW.png', music: 'Assets/Music/Warned.ogg', blur: true, confirmSound: 'Assets/Sound/Confirm.ogg' },
    note: { notes: NOTES, bg: 'Assets/Load/End.png', typing: true, sound: 'Assets/Sound/danger.ogg' },
    load: { duration: 10, durationRed: 5, blur: true, zoom: true, glitchRed: true, staticRed: true, textDelay: 2, music: true },
    sixam: { first: '5:59', second: '6:00', sound: 'Assets/Sound/6am.ogg', hold: 10 },
    credits: { bg: 'Assets/Menu/Bg.png', music: '', musicVolume: 100, speed: 42, fontSize: 22, color: '#d9d2c0', text: "# HUNTED THRESHOLD\n\nA game by Wenzel\n\n# Programming\nWenzel\n\n# Art & Design\nWenzel\n\n# Music & Sound\nWenzel\n\n# Voice Acting\nWenzel\n\n# Special Thanks\nEveryone who played\n\nThank you for playing.", endTitle: 'THE END', endSub: '', endMusic: '', endHold: 6, buttons: [{ label: 'Main menu', action: 'page:Index.html' }, { label: 'Quit', action: 'quit' }] },
    gameover: { video: 'Assets/Video/EndGame.mp4', image: 'Assets/EndGame/GameOver.png', retry: 'Try again', menu: 'Main menu', showBy: true, sound: 'Assets/Sound/Stat.ogg', delay: 9 }
  };
}

function defaults() {
  const FX0 = { camera: 1, motionBlur: 1, glitch: 0, fisheye: 0 };
  const mech = o => Object.assign({ hourFrom: 0, hourTo: 5, weight: 1, limit: null, appear: 'instant', appearMs: 600, vanish: 'instant', behavior: 'static', rate: 4, scanMult: 1, cue: 'boom', shake: true, snd: { file: '', volume: 80, mode: 'once', pitch: 1, lowpass: 0, echo: 0, distort: 0, pan: 0 }, effects: [] }, o);
  const AX = [.12, .17, .69, .45, .6, .26, .5, .74, .44, .4, .95];
  const anomalies = [].concat(
    rng(11, i => ({ id: 'ano' + i, name: 'Anomaly ' + i, enabled: true, x: AX[i - 1], modes: ['night1', 'night2'], bg: { frames: ['Assets/Game/ano' + i + '.png'], fps: 6 }, jumpscare: 'jen', mech: mech({}) })),
    rng(11, i => ({ id: 'nano' + i, name: 'Nightmare ' + i, enabled: true, x: AX[i - 1], modes: ['nightmare'], bg: { frames: ['Assets/Game/nightmare/Ano' + i + '.png'], fps: 6 }, jumpscare: 'galan', mech: mech({ appear: 'blackout', appearMs: 800, vanish: 'blackout', cue: 'silent', shake: false }) })),
    [{ id: 'emil', name: 'Emil', special: 'emil', enabled: true, x: .95, modes: ['night1', 'night2', 'nightmare'], bg: { frames: ['Assets/Game/Emil.png'], fps: 0 }, jumpscare: 'emil', mech: mech({ appear: 'fade', appearMs: 700 }) }]);
  const jump = (id, name, folder, red) => ({
    id, name, fps: 15, x: 0, y: 0, s: 1, entry: 'cut', holdMs: 500, loops: 1,
    frames: rng(16, i => ({ file: 'Assets/JumpS/' + folder + '/' + i + '.png', x: 0, y: 0, s: 1, on: true })),
    filter: { from: 1, to: 16, step: 1, mode: 'forward' },
    audio: { files: rng(5, i => 'Assets/Sound/JumpS/' + i + '.ogg'), pick: 'random', volume: 100 },
    redBg: { on: !!red, color: '#b00000', opacity: .55, mode: 'pulse' },
    effects: red ? [{ type: 'glitch', i: 1, dur: 0 }, { type: 'shake', i: 1, dur: 0 }] : [{ type: 'shake', i: .6, dur: 0 }]
  });
  const emilJump = () => ({ id: 'emil', name: 'Emil (harmless)', fps: 16, x: 0, y: 0, s: 1, entry: 'cut', holdMs: 300, fadeMs: 900, loops: 1,
    frames: rng(9, i => ({ file: 'Assets/JumpS/emil/' + i + '.png', x: 0, y: 0, s: 1, on: true })), filter: { from: 1, to: 9, step: 1, mode: 'forward' },
    audio: { files: ['Assets/Sound/JumpS/emil.ogg'], pick: 'random', volume: 100 }, redBg: { on: true, color: '#8a0000', opacity: 1, mode: 'radial' }, effects: [] });
  const night = o => Object.assign({
    theme: 'normal', bg: 'Assets/Game/None.png', notebook: 'Assets/Game/Items/Notebook.png', cassetteImg: 'Assets/Game/Items/CassetPlayer.png',
    limit: [10, 15], blood: '', vig: '', blind: '', battery: { drainMs: 1000, rechargeMs: 5000 }, scan: { min: 1000, max: 1500, detect: 2000, clear: 3000 },
    cassette: { on: true, fail: .3, cooldown: 5000 }, radar: { wave: 1300, show: 3500, near: 20, mid: 60 }, spam: { window: 30000, chance: [0, .25, .6, 1], fix: 5 }, cooldown: [5, 10], guarantee: 150, script: { enabled: false, random: false, endTo: '6am', endChoices: [{ label: 'Main menu', action: 'page:Index.html' }, { label: 'Credits', action: 'page:Credits.html' }], events: [] }, fx: Object.assign({ flicker: 0 }, FX0), next: ''
  }, o);
  return {
    version: 5, fxSounds: { flicker: { mode: 'synth', files: [], volume: 80 }, glitch: { mode: 'synth', files: [], volume: 80 }, fisheye: { mode: 'none', files: [], volume: 80 }, shake: { mode: 'none', files: [], volume: 80 }, flash: { mode: 'none', files: [], volume: 80 } },
    subtitleStyle: { font: 'Georgia, serif', fontFile: '', size: 26, weight: '700', italic: false, color: '#f2ece0', outline: '#000000', glow: '', bg: 'rgba(0,0,0,.45)', pos: 'bottom', letterSpacing: 1, effect: 'none', typewriter: false, typeSpeed: 45, typeSound: '', inAnim: 'fade', inMs: 400, loop: 'none', outAnim: 'fade', outMs: 500 },
    calls: [['call1', 'Jen - Night 1', 'night1'], ['call2', 'Jen - Night 2', 'night2'], ['call3', 'Jen - Nightmare', 'nightmare']].map(([id, name, n]) => ({ id, name, speaker: 'Jen', nights: [n], enabled: true, first: [35, 60], ring: 'Assets/Sound/calls/calling.ogg', audio: 'Assets/Sound/calls/call.ogg', end: 'Assets/Sound/calls/endCall.ogg', ignore: 5, volume: 100, subtitles: [], style: {} })),
    customAch: [], sounds: [], soundsCfg: { gapMin: 25, gapMax: 70 }, pages: defaultPages(), special: { emil: { first: 50, away: [55, 80], awayNightmare: [40, 65], window: 10, stare: 5, side: 'right', blurStart: 3.5, redMax: .55 } }, anomalies,
    jumpscares: [jump('jen', 'Jen', 'Jen', false), jump('galan', 'Galan', 'Galan', true), emilJump()],
    nights: {
      night1: night({ name: 'Night 1', title: 'Monday', subtitle: '"The first fallen"', loadImg: 'Assets/Load/Act1.png', loadMusic: 'Assets/Music/Act1.ogg', music: 'Assets/Sound/amb1.ogg', duration: 293.09, hourChance: [0, 0, .003, .006, .01, .014], next: 'night2' }),
      night2: night({ name: 'Night 2', title: 'Tuesday', subtitle: '"The beginning"', loadImg: 'Assets/Load/Act2.png', loadMusic: 'Assets/Music/Act2.ogg', music: 'Assets/Sound/amb1.ogg', duration: 293.09, hourChance: [0, .005, .01, .03, .06, .15], limit: [5, 10], battery: { drainMs: 500, rechargeMs: 5000 }, scan: { min: 3000, max: 5000, detect: 3000, clear: 3000 }, fx: { camera: 1.2, motionBlur: 1, glitch: .15, fisheye: 0, flicker: .2 } }),
      nightmare: night({ name: 'Nightmare', title: '???', subtitle: '"Preparing your destination."', loadImg: 'Assets/Bgs/Load.png', loadMusic: '', music: 'Assets/Music/RedNight/ThefinalNight.ogg', duration: 300, theme: 'red', blood: 'Assets/Game/nightmare/BloodOverlay.png', vig: 'Assets/Game/nightmare/VigOverlay.png', blind: 'Assets/Game/nightmare/Blind.png', bg: 'Assets/Game/nightmare/None.png', notebook: 'Assets/Game/Items/RedNotebook.png', hourChance: [0, .0005, .01, .03, .05, 1], battery: { drainMs: 1000, rechargeMs: 2000 }, scan: { min: 500, max: 1000, detect: 2000, clear: 3000 }, cassette: { on: false, fail: .3, cooldown: 5000 }, fx: { camera: 1.5, motionBlur: 1.2, glitch: .4, fisheye: .25, flicker: .9 } })
    }
  };
}

function merge(def, sav) {                      // saved data wins; missing pieces come from the defaults
  if (!sav || typeof sav !== 'object') return def;
  const out = Object.assign({}, def, sav);
  out.nights = {}; for (const k of new Set([...Object.keys(def.nights), ...Object.keys(sav.nights || {})])) {
    const d = def.nights[k] || {}, s = (sav.nights || {})[k] || {};
    out.nights[k] = Object.assign({}, d, s, { radar: Object.assign({}, d.radar, s.radar), spam: Object.assign({}, d.spam, s.spam), script: Object.assign({}, d.script, s.script), battery: Object.assign({}, d.battery, s.battery), scan: Object.assign({}, d.scan, s.scan), cassette: Object.assign({}, d.cassette, s.cassette), fx: Object.assign({}, d.fx, s.fx) });
  }
  if (!sav.special) out.special = def.special; else out.special = { emil: Object.assign({}, def.special.emil, sav.special.emil) };
  if (Array.isArray(sav.anomalies) && !sav.anomalies.some(a => a.id === 'emil') && (sav.version || 1) < 3) out.anomalies = sav.anomalies.concat(def.anomalies.filter(a => a.id === 'emil'));
  if (Array.isArray(sav.jumpscares) && !sav.jumpscares.some(j => j.id === 'emil') && (sav.version || 1) < 3) out.jumpscares = sav.jumpscares.concat(def.jumpscares.filter(j => j.id === 'emil'));
  if (Array.isArray(out.anomalies)) out.anomalies.forEach((a, i) => { if (a.x == null) a.x = [.12, .17, .69, .45, .6, .26, .5, .74, .44, .4, .95][i % 11]; });
  out.version = 5; out.fxSounds = {}; for (const k of Object.keys(def.fxSounds)) out.fxSounds[k] = Object.assign({}, def.fxSounds[k], (sav.fxSounds || {})[k]); out.subtitleStyle = Object.assign({}, def.subtitleStyle, sav.subtitleStyle); if (!Array.isArray(out.calls)) out.calls = def.calls; if (!Array.isArray(out.customAch)) out.customAch = []; if (!Array.isArray(out.sounds)) out.sounds = def.sounds; out.soundsCfg = Object.assign({}, def.soundsCfg, sav.soundsCfg);
  out.pages = {}; for (const k of Object.keys(def.pages)) { const s = (sav.pages || {})[k] || {}; out.pages[k] = Object.assign({}, def.pages[k], s); if (k === 'menu') out.pages.menu.fx = Object.assign({}, def.pages.menu.fx, s.fx); }
  if (!Array.isArray(out.anomalies)) out.anomalies = def.anomalies; if (!Array.isArray(out.jumpscares)) out.jumpscares = def.jumpscares;
  return out;
}

let data = null;
function load() {
  let sav = null;
  try { sav = JSON.parse((A && A.dataJSON) || (() => { try { const x = new XMLHttpRequest(); x.open('GET', 'gamedata.json', false); x.send(); return x.status === 200 ? x.responseText : null; } catch (e) { return null; } })() || localStorage.getItem('ht_data') || 'null'); } catch (e) {}
  data = merge(defaults(), sav); return data;
}
async function save(d) {
  data = d || data; const json = JSON.stringify(data, null, 1);
  try { localStorage.setItem('ht_data', json); } catch (e) {}
  if (A) return A.saveData(json); return { ok: true, path: 'browser storage' };
}
function loadSettings() {
  let s = {}; try { s = (A && A.settings && Object.keys(A.settings).length) ? A.settings : JSON.parse(localStorage.getItem('ht_settings') || '{}'); } catch (e) {}
  const o = Object.assign({}, DEFAULT_SETTINGS, s); o.cheats = Object.assign({}, DEFAULT_SETTINGS.cheats, s.cheats); o.keys = Object.assign({}, DEFAULT_SETTINGS.keys, s.keys); return o;
}
function saveSettings(s) { try { localStorage.setItem('ht_settings', JSON.stringify(s)); } catch (e) {} if (A) A.setSettings(s); }
const uid = (prefix, list) => { let n = 1; const ids = new Set(list.map(x => x.id)); while (ids.has(prefix + n)) n++; return prefix + n; };
const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'item';

window.HTData = { DEFAULT_SETTINGS, defaults, load, save, get: () => data || load(), set: d => { data = d; }, loadSettings, saveSettings, uid, slug, merge,
  progress: { get: () => { try { return JSON.parse(localStorage.getItem('ht_progress') || '{}'); } catch (e) { return {}; } }, win(id) { const p = this.get(); p[id] = (p[id] || 0) + 1; localStorage.setItem('ht_progress', JSON.stringify(p)); } } };
})();

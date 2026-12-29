/* achievements.js - achievements (stored locally) + a deliberately unsettling unlock popup */
window.HTAch = (() => {
'use strict';
const MOODS = { blood: '#ff3030', gold: '#ffd23c', brown: '#c9904f', orange: '#ff8a3c', plum: '#e07be0', steel: '#9fb0c2', green: '#5fd068', blue: '#4aa8ff', yellow: '#ffe45c', violet: '#a98bff', crimson: '#e0245e', indigo: '#7a7aff', teal: '#3ad6c4', pink: '#ff7ab8' };
const ACH = [
  { id: 'beat_nightmare', name: 'BEAT NIGHTMARE MODE!', desc: 'The End of Suffering', how: 'Survive NIGHTMARE mode.', mood: 'blood' },
  { id: 'survived', name: 'Survived The Night!', desc: "It's nothing too hard, honestly.", how: 'Survive Night 1.', mood: 'gold' },
  { id: 'night2', name: 'Second Wind', desc: 'It only gets worse.', how: 'Survive Night 2.', mood: 'orange' },
  { id: 'luddites', name: 'Luddites', desc: 'THAT THING IS TOO OUTDATED!', how: 'Survive a normal night clearing anomalies with the cassette tape only, never the notebook.', mood: 'brown' },
  { id: 'darn_it', name: 'Darn it!', desc: 'Maybe next time?', how: 'Die at 5:50 AM or later.', mood: 'orange' },
  { id: 'overheated', name: 'Overheated', desc: 'Scanner go brrr... then bzzt.', how: 'Break the scanner by spamming it.', mood: 'orange' },
  { id: 'close_call', name: 'Close Call', desc: 'That was way too close.', how: 'Clear an anomaly with 3 seconds or less left.', mood: 'yellow' },
  { id: 'exterminator', name: 'Exterminator', desc: 'Not on my watch.', how: 'Clear 5 anomalies in a single night.', mood: 'yellow' },
  { id: 'hello_jen', name: 'Hello?', desc: 'Jen, is that you?', how: 'Press Play message when Jen calls.', mood: 'pink' },
  { id: 'rude', name: 'Left on Read', desc: 'Wow. Rude.', how: "End Jen's message within 3 seconds of starting it.", mood: 'steel' },
  { id: 'voicemail', name: 'Voicemail', desc: 'Ring ring... ring ring...', how: 'Ignore Jen until her message plays by itself.', mood: 'brown' },
  { id: 'listener', name: 'Good Listener', desc: 'You heard every word.', how: "Let Jen's whole message play to the very end.", mood: 'green' },
  { id: 'emil_stare', name: "Don't Blink", desc: 'Eyes on her. Eyes on her.', how: 'Stare Emil away by looking right for 5 seconds.', mood: 'blue' },
  { id: 'emil_boo', name: 'Hello, Emil', desc: 'She is harmless. Mostly.', how: 'Get jumpscared by Emil.', mood: 'plum' },
  { id: 'emil_blur', name: 'Eyes Wide Shut', desc: 'Is it me, or is everything blurry?', how: 'Get jumpscared by Emil 3 times in one night.', mood: 'crimson' },
  { id: 'emil_dontleave', name: "Don't Leave me.", desc: 'Emil seemed to get used to you.', how: 'Secret: Emil begs you to stay after you stare her away.', mood: 'plum', secret: true },
  { id: 'emil_chant', name: 'Just go to sleep.', desc: 'A lullaby?', how: 'Secret: Emil sings after you stare her away.', mood: 'indigo', secret: true },
  { id: 'konami', name: 'Old School', desc: 'Up, up, down, down...', how: 'Secret: some codes never die.', mood: 'gold', secret: true },
  { id: 'title7', name: 'Persistent', desc: 'Stop poking the title!', how: 'Secret: click the game title many times.', mood: 'violet', secret: true },
  { id: 'whos_there', name: "Who's There?", desc: 'Knock knock. Nobody answers. Right?', how: 'Secret: knock on the door in the room.', mood: 'indigo', secret: true },
  { id: 'tick_tock', name: 'Tick Tock', desc: 'Time does not like being poked.', how: 'Secret: poke the clock during a night.', mood: 'teal', secret: true },
  { id: 'editor', name: 'Behind the Curtain', desc: 'You are not supposed to be here.', how: 'Secret: open the Game Editor.', mood: 'steel', secret: true }
];
const KEY = 'ht_ach', color = a => MOODS[a.mood] || '#ccc', esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let disabled = false; const cheating = () => { try { const c = HTData.loadSettings().cheats; return !!c && Object.values(c).some(Boolean); } catch (e) { return false; } }; const get = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
const count = () => { const s = get(); return ACH.filter(a => s[a.id]).length; };
const stars = () => { const n = count(), t = ACH.length; return n >= t ? 3 : n >= Math.ceil(t * 2 / 3) ? 2 : n >= Math.ceil(t / 3) ? 1 : 0; };
function unlock(id) {
  if (disabled || cheating()) return; const a = ACH.find(x => x.id === id), s = get(); if (!a || s[id]) return;
  s[id] = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) {} toast(a);
}
function reset() { try { localStorage.removeItem(KEY); } catch (e) {} }

/* ---------- the popup: it creeps in, bleeds, whispers and corrupts ---------- */
const css = document.createElement('style'); css.textContent = `
#achBox{position:fixed;right:18px;bottom:18px;z-index:2147483000;display:flex;flex-direction:column;gap:12px;align-items:flex-end;pointer-events:none;font-family:"Courier New",monospace}
.ach-t{position:relative;width:360px;padding:14px 18px 18px 22px;background:linear-gradient(100deg,#050000,#140202 70%,#0a0000);border:1px solid #3a0505;border-left:5px solid var(--c);color:#e8e2d0;
  transform:translateX(120%) skewX(-8deg);opacity:0;transition:transform .55s cubic-bezier(.2,1.4,.3,1),opacity .3s;box-shadow:0 0 0 1px #000,0 0 28px rgba(160,0,0,.55),inset 0 0 40px rgba(0,0,0,.9);overflow:visible}
.ach-t.in{transform:none;opacity:1;animation:ach-shake .12s 6,ach-pulse 1.4s .7s infinite alternate}
.ach-t.out{transform:translateX(120%);opacity:0;transition:transform .7s ease-in,opacity .6s}
.ach-t::before{content:"";position:absolute;inset:0;background:repeating-linear-gradient(0deg,rgba(255,255,255,.04) 0 1px,transparent 1px 3px);pointer-events:none}
.ach-t::after{content:"";position:absolute;left:10px;right:0;bottom:-1px;height:9px;background:repeating-linear-gradient(90deg,#7a0000 0 14px,transparent 14px 22px);clip-path:polygon(0 0,100% 0,100% 40%,92% 100%,84% 40%,70% 70%,52% 30%,40% 100%,28% 50%,10% 90%,0 40%);opacity:.85}
.ach-t .k{font-size:11px;letter-spacing:.42em;color:#b03030;margin-bottom:6px;animation:ach-k 2.4s infinite}
.ach-t .n{font:700 22px Georgia,serif;letter-spacing:.06em;color:var(--c);text-shadow:0 0 12px var(--c),2px 0 #f00,-2px 0 #0cf;min-height:28px}
.ach-t .d{font:italic 14px Georgia,serif;color:#a49e91;margin-top:4px;opacity:0;transition:opacity 1.2s .9s}.ach-t.in .d{opacity:1}
.ach-t .eye{position:absolute;right:12px;top:10px;width:34px;height:14px;border-radius:50%;background:radial-gradient(circle,#111 0 28%,#c0b8a4 30% 100%);border:1px solid #400;animation:ach-eye 3.6s infinite}
.ach-t .eye::after{content:"";position:absolute;left:12px;top:3px;width:8px;height:8px;border-radius:50%;background:radial-gradient(circle,#000 0 40%,var(--c) 42%)}
.ach-flash{position:fixed;inset:0;z-index:2147482999;pointer-events:none;background:radial-gradient(ellipse at 90% 95%,rgba(180,0,0,.0) 0,rgba(120,0,0,.5) 55%,rgba(40,0,0,.85) 100%);opacity:0;animation:ach-fl 1.4s ease-out}
.noflash .ach-flash{display:none}.noflash .ach-t.in{animation:none}
@keyframes ach-shake{0%{transform:translate(0,0)}25%{transform:translate(-4px,2px) skewX(-3deg)}50%{transform:translate(3px,-2px)}75%{transform:translate(-2px,1px) skewX(2deg)}}
@keyframes ach-pulse{from{box-shadow:0 0 0 1px #000,0 0 18px rgba(160,0,0,.4),inset 0 0 40px rgba(0,0,0,.9)}to{box-shadow:0 0 0 1px #000,0 0 42px rgba(220,0,0,.75),inset 0 0 40px rgba(0,0,0,.9)}}
@keyframes ach-k{0%,86%,100%{opacity:1}88%{opacity:.2}90%{opacity:1}93%{opacity:.4}}
@keyframes ach-eye{0%,44%,50%,100%{transform:scaleY(1)}47%{transform:scaleY(.05)}}
@keyframes ach-fl{0%{opacity:0}12%{opacity:1}100%{opacity:0}}`;
document.head.appendChild(css);
const GL = '#@%&\u2593\u2592\u2591\u00A7\u0416\u0489';
function corrupt(el, text) {                       // the name types out corrupted and resolves
  let i = 0; const iv = setInterval(() => { i++; el.textContent = text.split('').map((c, k) => k < i - 3 || c === ' ' ? c : (k < i ? GL[Math.floor(Math.random() * GL.length)] : '')).join(''); if (i >= text.length + 3) { clearInterval(iv); el.textContent = text; } }, 55);
}
function toast(a) {
  let box = document.getElementById('achBox'); if (!box) { box = document.createElement('div'); box.id = 'achBox'; document.body.appendChild(box); }
  const t = document.createElement('div'); t.className = 'ach-t'; t.style.setProperty('--c', color(a));
  t.innerHTML = '<div class="eye"></div><div class="k">ACHIEVEMENT UNLOCKED</div><div class="n"></div><div class="d">' + esc(a.desc) + '</div>';
  box.appendChild(t);
  const reduce = window.HT && HT.S.reduceFlash; if (!reduce) { const f = document.createElement('div'); f.className = 'ach-flash'; document.body.appendChild(f); setTimeout(() => f.remove(), 1500); }
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('in')));
  try { if (window.SND) { SND.thud(.5, .7); setTimeout(() => SND.whisper(.7), 250); setTimeout(() => SND.heartbeat(.4), 900); } } catch (e) {}
  corrupt(t.querySelector('.n'), a.name);
  setTimeout(() => { t.classList.remove('in'); t.classList.add('out'); setTimeout(() => t.remove(), 800); }, 6200);
}
try { (HTData.load().customAch || []).forEach(c => { if (c && c.id && !ACH.some(x => x.id === c.id)) ACH.push(c); }); } catch (e) {}
return { ACH, MOODS, unlock, cheating, get, count, stars, reset, color, esc, toast, disable: v => { disabled = v !== false; } };
})();

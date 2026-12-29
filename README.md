# Hunted Threshold - Electron v0.6 (debug / testing build)

## Run
1. Copy your `Assets/` folders into this folder (merge): first the Electron game's old one (Menu, Load, Opti...), then the `Assets/` from Hunted_New.zip (Emil, calls, near, laughs, heartbeat...). This zip only has 3 files in Assets.
2. `npm install electron` (once), then `npm start`.  `npm run dev` also enables F12 dev tools.
Keys: F11 fullscreen, Esc pause (in game) / back (settings).

## Flow
Index2 (title) -> Warning -> Note -> **Index (new menu)** -> NEW GAME (Night 1) / CONTINUE (Night 2, unlocks after Night 1) / NIGHTMARE / SETTINGS / GAME EDITOR / QUIT
Night: Load.html -> Game.html -> 6am.html -> next night (or menu) ; death -> Jumpscare -> gameover.html (Try again / Menu)
Game.html is ONE engine for all nights, driven by data. The old act1/act2/NIGHTMARE pages are in `legacy/`.

## Game Editor (menu -> GAME EDITOR)
- ANOMALIES: add / duplicate / delete / rename; backgrounds (1+ images, animated by FPS); appearance (instant, fade, blur-in, flicker, glitch, creep); behavior (static, flicker, pulse); hour window, weight, own time limit, scan time; sounds; effects; connected jumpscare. "Test appear" runs the real game.
- JUMPSCARES: frames (add / remove / reorder / duplicate / on-off), FPS, filter by frames (from, to, every Nth, forward / reverse / ping-pong), drag frames to position them in the game frame (wheel = scale; drag one frame or all), audio (pick or import, random / first / all), red background, effects, entrance (cut / slide / zoom / punch), connected anomalies (checklist).
- EFFECTS: realistic camera, motion blur, glitch, catfish (fisheye lens) - intensity per night, preview.
- NIGHTS: length, chance of an anomaly per second for each hour, time limit, notebook, scan, battery, cassette.
- TEST: the real game; spawn anomalies, play jumpscares, preview effects. Every edit reaches it instantly.
Saved automatically to `gamedata.json` (next to main.js; falls back to the user-data folder). Imported files are copied into `Assets/`. Export/Import/Reset buttons at the top.

## Settings (new, Electron)
Display: fullscreen, window size, Resolution (render scale 100/75/50/35/25 for every page), pixel look, wide view, FPS counter + limit, compatibility (GPU off, restart).
Graphics: lower graphics, film grain, camera movement, motion blur, glitch, fisheye, reduce flashing. Audio: master / music / effects. Gameplay: classic edge camera or follow cursor.

## Notes
- Defaults reuse the asset names from your old pages (Assets/Game/ano1..11.png, Assets/Game/nightmare/Ano1..11.png, Assets/JumpS/Jen|Galan/1..16.png ...). Missing files do not crash the game.
- Night 1's anomaly chances were raised (the old ones were almost never). Edit them in NIGHTS.
- Electron 22 or newer recommended. Pages use contextIsolation + a small preload bridge (no node in pages).

## v0.4 - gameplay brought over from the browser version
- **Emil** (anomaly + her jumpscare, editable in the editor): harmless. Keep the camera off the RIGHT side for a while and she appears; look right for 5 s and she leaves (laugh, rarely dontleave / chant = secret achievements). If you miss the 10 s window: 9-frame jumpscare, blur that recovers, red that NEVER recovers, heartbeat. Rules are in Game Editor > Anomalies > Emil.
- **Laptop**: glowing screen (power-on flicker, light spilling into the room, bloom around the frame) that fades with the battery; ROOM RADAR (blue far / yellow nearby / red near) with a scan wave across the room and the camera sweeping both ways; scanner overheats if you spam it (Fix Scanner, 5 s); a dead computer attracts anomalies faster; Jen's audio message; synthesized BOOM / static / creak cues; "near" ambience; anomaly laugh when cleared.
- **Cassette**: indicator light + label (READY green, COOLING amber, FAILED red) and the button colours (red = failed, dark/faded = cooling).
- **Achievements** (menu button, 22 achievements, 3 stars, secrets): new unsettling popup - it creeps in, bleeds, whispers, corrupts its own text, blinks an eye. "Reduce flashing" calms it. The editor's TEST mode never gives achievements.
- Not ported (not in this Electron game yet): DARK MODE, fear/panic buttons, generator/lights-out, NIGHTMARE finale timeline, tutorials, accounts/admin.

## v0.4.1
- Removed "EARLY ACCESS" from the menu.
- Hidden CHEATS: Settings > GAMEPLAY tab, then type `cheater` or `6534732` (no field to click, just type). A CHEATS section appears (only on that tab): Indicators (hint text + countdown, as in the browser version), Infinite battery, Double anomaly time. Any cheat ON = no achievements.

## v0.5
**Bug fixes**
- Jumpscares are drawn above EVERYTHING (laptop, buttons, clock, hints) and the red layer covers the whole window.
- The notebook button disappears and the notebook closes when you look RIGHT; the cassette button disappears and the cassette closes when you look LEFT (a gadget's button also hides while the other gadget is open), so they never overlap.
- NIGHTMARE is red everywhere: room, laptop glow + radar, cassette, jumpscares.
- The big BOOM + camera shake is now optional per anomaly.

**Game Editor**
- ANOMALIES: appear style now includes LIGHTS CUT OFF (pitch-black flicker, it appears in the dark) and glitch; new Disappear style (instant / fade / glitch / lights cut off); Appear cue (big boom or silent); camera shake on/off. New SOUND section: custom file, once or looped, volume, pitch, muffle, echo, distortion, pan, Test button. Add screen effects in "Effects on this anomaly".
- EFFECTS: new Light flicker (intensity per night - strong for Nightmare). It is also available on anomalies and jumpscares.
- SOUNDS (new tab): odd sounds while you play: file, chance per roll, repeat count, gap, weight, pan, volume, pitch, muffle, echo, nights. Only ONE odd sound plays at a time. Test button plays it like in the game.
- PAGES (new tab): main menu (click a button in the live preview to edit it; add / delete / reorder / rename buttons, action: start night / nightmare / open page / link / quit / nothing, hover + click sound, hover effect, locked until a night is cleared, every background effect can be switched off, logo, music, whispers), plus splash, warning, note, load, 6 AM and game over pages.

**Settings > CONTROLS**
- Keyboard controls ON/OFF. Defaults: look left F, look right J, notebook E, notebook select up W / down S / confirm Enter, cassette I, cassette play K. All rebindable (conflicts swap). With the notebook open an animated selector moves with W/S. Press Shift once in game for small key hints on the HUD, again to hide. W/S/Enter also work on the main menu.

## v0.6
**Fixes**
- Jumpscare sound no longer cuts when the animation is short: Game Editor > JUMPSCARES > AUDIO > "Let the sound finish" (ON by default). A death jumpscare then waits on a black screen until the sound ends; a harmless one (Emil) just keeps playing.
- The phone rings ONCE per night (it used to ring up to 3 times).

**New**
- EFFECTS tab: every effect has an EFFECT SOUND (built-in synth, custom files, or silent): light flicker, glitch, catfish/fisheye, shake, flash.
- CALLS tab: one call per night with its own audio, ring and hang-up sounds, when it rings; a player with a timeline to add subtitles (press play, "+ Add subtitle here", drag bars to move/resize, "now" buttons); subtitle look per call.
- SCRIPT tab (SCRIPTED NIGHTS): "+ New scripted night" (or tick "Scripted night" on a night). A timeline that plays like a video with events at exact times: anomaly (with its own limit, appear style, cue, and "when it appears / when removed / when failed" actions), sound (custom, loop, pan, pitch, muffle, echo, distortion), subtitle, screen effect, jumpscare (harmless or killing), kill the player (blackout or jumpscare), achievement, lights out, force/lock the camera, set battery, music, phone call, Emil, odd sound, END of night. Drag markers to move them, Run from start / from a time in the real game.
- Subtitles: font (list or your own .ttf/.otf/.woff file), size, weight, colour, outline, glow, background, position, text effect (glitch, shake, flicker, wave, glow), typewriter + sound per letter, start / loop / end animations. Default look in the SCRIPT tab, override per call or per subtitle.
- When the night ends: normal 6 AM flow, main menu, Credits, a specific page, or let the player CHOOSE (buttons you define). Custom achievements can be created and unlocked at a time.
- PAGES > Credits page (Credits.html): scrolling credits (# Heading lines), background + music, then an end title screen, then buttons to choose where to go.

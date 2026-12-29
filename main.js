// Hunted Threshold - Electron main process
const { app, BrowserWindow, ipcMain, shell } = require('electron');
const path = require('path'), fs = require('fs');

const ROOT = __dirname, ASSETS = path.join(ROOT, 'Assets');
const DEV = process.argv.includes('--dev');
const userDir = () => app.getPath('userData');
const writable = d => { try { fs.accessSync(d, fs.constants.W_OK); return true; } catch (e) { return false; } };
const dataFile = () => path.join(writable(ROOT) ? ROOT : userDir(), 'gamedata.json');   // anomalies / jumpscares / nights (editor)
const settingsFile = () => path.join(userDir(), 'settings.json');                       // player settings
const readJSON = f => { try { return fs.readFileSync(f, 'utf8'); } catch (e) { return null; } };
const writeFile = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };

let settings = {}; try { settings = JSON.parse(readJSON(settingsFile()) || '{}'); } catch (e) {}
if (settings.software) app.disableHardwareAcceleration();                    // "Compatibility mode" (needs restart)
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

let win;
function sizeOf(s) { const m = /^(\d+)x(\d+)$/.exec(s || ''); return m ? [+m[1], +m[2]] : [1280, 720]; }
function applyWindow() {
  if (!win) return;
  win.setFullScreen(settings.fullscreen !== false);
  if (settings.fullscreen === false) { const [w, h] = sizeOf(settings.windowSize); win.setSize(w, h); win.center(); }
}
function create() {
  const [w, h] = sizeOf(settings.windowSize);
  const icon = path.join(ASSETS, 'Icon.ico');
  win = new BrowserWindow({
    width: w, height: h, minWidth: 640, minHeight: 400, backgroundColor: '#000000', show: false,
    fullscreen: settings.fullscreen !== false, autoHideMenuBar: true, icon: fs.existsSync(icon) ? icon : undefined,
    webPreferences: { preload: path.join(ROOT, 'preload.js'), contextIsolation: true, nodeIntegration: false, backgroundThrottling: false, devTools: DEV }
  });
  win.setMenuBarVisibility(false);
  win.once('ready-to-show', () => win.show());
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type === 'keyDown' && i.key === 'F11') { settings.fullscreen = !win.isFullScreen(); applyWindow(); writeFile(settingsFile(), JSON.stringify(settings)); win.webContents.send('ht:fullscreen', settings.fullscreen); e.preventDefault(); }
    if (DEV && i.type === 'keyDown' && i.key === 'F12') win.webContents.toggleDevTools();
  });
  win.loadFile(path.join(ROOT, 'Index2.html'));
}
app.whenReady().then(create);
app.on('window-all-closed', () => app.quit());

// ---- settings (sync read on page load, async write) ----
ipcMain.on('settings:get', e => { e.returnValue = settings; });
ipcMain.on('settings:set', (e, s) => {
  const wasFs = settings.fullscreen, wasSize = settings.windowSize;
  settings = Object.assign({}, settings, s); writeFile(settingsFile(), JSON.stringify(settings));
  if (settings.fullscreen !== wasFs || settings.windowSize !== wasSize) applyWindow();
});
// ---- game data (anomalies, jumpscares, nights) ----
ipcMain.on('data:get', e => { e.returnValue = readJSON(dataFile()); });
ipcMain.handle('data:set', (e, json) => { try { JSON.parse(json); writeFile(dataFile(), json); return { ok: true, path: dataFile() }; } catch (err) { return { ok: false, error: String(err) }; } });
ipcMain.handle('data:path', () => dataFile());
// ---- assets: list + import (used by the Game Editor) ----
const safe = rel => { const p = path.resolve(ASSETS, rel || '.'); return p.startsWith(ASSETS) ? p : null; };
function walk(dir, out, exts) {
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch (e) { return; }
  for (const d of ents) { const f = path.join(dir, d.name); if (d.isDirectory()) walk(f, out, exts); else if (!exts || exts.includes(path.extname(d.name).toLowerCase())) out.push('Assets/' + path.relative(ASSETS, f).split(path.sep).join('/')); }
}
ipcMain.handle('assets:list', (e, sub, exts) => { const base = safe(sub || ''); const out = []; if (base) walk(base, out, exts); return out.sort((a, b) => a.localeCompare(b, undefined, { numeric: true })); });
ipcMain.handle('assets:import', (e, sub, name, bytes) => {
  const dir = safe(sub); if (!dir) return null;
  fs.mkdirSync(dir, { recursive: true });
  const ext = path.extname(name), base = path.basename(name, ext).replace(/[^\w.\- ]/g, '_');
  let f = path.join(dir, base + ext), n = 1; while (fs.existsSync(f)) f = path.join(dir, base + '_' + (n++) + ext);
  fs.writeFileSync(f, Buffer.from(bytes)); return 'Assets/' + path.relative(ASSETS, f).split(path.sep).join('/');
});
ipcMain.handle('assets:read', (e, rel) => { try { const p = path.resolve(ROOT, String(rel)); if (!p.startsWith(ASSETS)) return null; const b = fs.readFileSync(p); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); } catch (err) { return null; } });
// ---- window / app ----
ipcMain.on('win:fullscreen', () => { settings.fullscreen = !(win && win.isFullScreen()); applyWindow(); writeFile(settingsFile(), JSON.stringify(settings)); });
ipcMain.on('app:relaunch', () => { app.relaunch(); app.exit(0); });
ipcMain.on('app:quit', () => app.quit());
ipcMain.on('shell:open', (e, url) => { if (/^https?:\/\//.test(url)) shell.openExternal(url); });

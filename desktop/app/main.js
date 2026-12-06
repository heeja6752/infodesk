// InfoDesk 데스크톱 – Electron 메인 프로세스
// - 대시보드를 바탕화면 아이콘 "뒤"에 붙임 (wallpaper-helper.exe)
// - 바탕화면에서의 마우스 동작(이동·클릭·휠)을 대시보드로 전달 → 버튼·탭·링크가 바로 동작
// - 글자 입력이 필요한 설정 / 특별한 날 추가만 작은 팝업 창으로 엶
// - 트레이(작업표시줄 시계 옆) 아이콘으로 언제든 종료
'use strict'
const { app, BrowserWindow, Tray, Menu, protocol, screen, shell, ipcMain, globalShortcut, nativeImage, dialog } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const readline = require('node:readline')
const { spawn } = require('node:child_process')

const IS_WIN = process.platform === 'win32'
const APP_URL = 'infodesk://app/'

// 바탕화면 뒤에 있어도 화면이 계속 갱신되도록 (가려짐 계산 끄기)
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-background-timer-throttling')
if (IS_WIN) app.setAppUserModelId('com.infodesk.desktop')

/* ---------------- 단일 실행 ---------------- */
if (!app.requestSingleInstanceLock()) { app.quit(); process.exit(0) }

protocol.registerSchemesAsPrivileged([
  { scheme: 'infodesk', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }
])

/* ---------------- 설정 저장 ---------------- */
const prefsFile = () => path.join(app.getPath('userData'), 'desktop-prefs.json')
let prefs = { displayId: null, firstRun: true, autoStart: true, input: true }
function loadPrefs() { try { prefs = { ...prefs, ...JSON.parse(fs.readFileSync(prefsFile(), 'utf8')) } } catch {} }
function savePrefs() { try { fs.writeFileSync(prefsFile(), JSON.stringify(prefs, null, 2)) } catch {} }

const res = (...p) => (app.isPackaged ? path.join(process.resourcesPath, ...p) : path.join(__dirname, '..', 'resources', ...p))
const ICON = () => (IS_WIN ? res('icon.ico') : res('icon.png'))

/* ---------------- 내장 데이터 서버 (Hono) ---------------- */
const MIME = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' }
function registerProtocol() {
  const honoApp = require('./server.cjs').default
  const staticRoot = path.join(__dirname, 'public')
  protocol.handle('infodesk', async (req) => {
    const u = new URL(req.url)
    if (u.pathname.startsWith('/static/')) {
      const file = path.normalize(path.join(staticRoot, decodeURIComponent(u.pathname)))
      if (!file.startsWith(staticRoot)) return new Response('forbidden', { status: 403 })
      try {
        return new Response(fs.readFileSync(file), { headers: { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' } })
      } catch { return new Response('not found', { status: 404 }) }
    }
    const inner = new Request('http://localhost' + u.pathname + u.search, { method: req.method, headers: req.headers })
    try { return await honoApp.fetch(inner) } catch (e) { return new Response(String(e), { status: 500 }) }
  })
}

const WEB_PREFS = () => ({
  preload: path.join(__dirname, 'preload.js'),
  contextIsolation: true,
  nodeIntegration: false,
  backgroundThrottling: false,
  spellcheck: false
})
function externalLinks(w) {
  w.webContents.setWindowOpenHandler(({ url }) => { if (/^https?:/.test(url)) shell.openExternal(url); return { action: 'deny' } })
  w.webContents.on('will-navigate', (e, url) => { if (!url.startsWith(APP_URL)) { e.preventDefault(); if (/^https?:/.test(url)) shell.openExternal(url) } })
}

/* ---------------- 바탕화면 창 ---------------- */
let win = null, popup = null, helper = null, tray = null, quitting = false, attachFails = 0
let fallback = !IS_WIN          // 바탕화면 부착이 불가능할 때만 일반 전체화면 창
let origin = { x: 0, y: 0, width: 0, height: 0 } // 창 위치 (DIP)

function targetDisplay() {
  return screen.getAllDisplays().find((d) => d.id === prefs.displayId) || screen.getPrimaryDisplay()
}

function killHelper() {
  if (helper) { const h = helper; helper = null; try { h.stdin.end() } catch {} setTimeout(() => { try { h.kill() } catch {} }, 1500) }
}

function createWindow() {
  killHelper()
  if (win && !win.isDestroyed()) { win.removeAllListeners('close'); win.destroy() }
  const d = targetDisplay()
  const b = fallback ? d.workArea : d.bounds
  origin = { ...b }

  win = new BrowserWindow({
    x: b.x, y: b.y, width: b.width, height: b.height,
    show: false, frame: false, resizable: false, movable: false, minimizable: false, maximizable: false,
    skipTaskbar: !fallback,
    focusable: fallback,       // 바탕화면 창은 포커스를 받지 않음 (클릭은 전달 방식)
    hasShadow: false,
    backgroundColor: '#000000',
    title: 'InfoDesk',
    icon: ICON(),
    webPreferences: WEB_PREFS()
  })
  win.setMenu(null)
  externalLinks(win)
  win.on('close', (e) => { if (!quitting) e.preventDefault() })
  // 전체화면 전환은 바탕화면 배치를 깨뜨리므로 막음
  const noFull = () => { if (win && !win.isDestroyed() && win.isFullScreen()) win.setFullScreen(false) }
  win.on('enter-full-screen', noFull)
  win.on('enter-html-full-screen', () => { win.webContents.executeJavaScript('document.exitFullscreen && document.fullscreenElement && document.exitFullscreen()').catch(() => {}); noFull() })
  win.setFullScreenable(false)
  win.loadURL(APP_URL + '?mode=' + (fallback ? 'fallback' : 'wallpaper'))
  win.once('ready-to-show', () => {
    if (fallback) { win.show() } else { win.showInactive(); attachToDesktop() }
  })
}

function attachToDesktop() {
  const exe = res('wallpaper-helper.exe')
  if (!fs.existsSync(exe)) return useFallback('wallpaper-helper.exe 없음')
  const hwnd = win.getNativeWindowHandle()
  const id = hwnd.length >= 8 ? hwnd.readBigUInt64LE(0).toString() : String(hwnd.readUInt32LE(0))
  const p = spawn(exe, prefs.input ? [id, '--input'] : [id], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] })
  helper = p
  readline.createInterface({ input: p.stdout }).on('line', (line) => {
    if (line.startsWith('OK')) attachFails = 0
    else if (line.startsWith('FAIL')) { p.removeAllListeners('exit'); useFallback(line) }
    else if (line === 'INPUT fail') balloon('바탕화면 클릭 기능을 켤 수 없어요', '트레이 메뉴의 설정으로 바꿀 수 있어요.')
    else if (helper === p) onInput(line)
  })
  p.on('error', (e) => useFallback(String(e.message)))
  p.on('exit', () => {
    if (helper !== p || quitting) return
    // 탐색기 재시작 등으로 떨어지면 다시 붙이기
    helper = null
    if (++attachFails <= 5) setTimeout(createWindow, 2500)
    else useFallback('바탕화면 연결이 반복해서 끊어짐')
  })
}

function useFallback(reason) {
  console.warn('[InfoDesk] 바탕화면 부착 실패:', reason)
  fallback = true
  createWindow()
  balloon('바탕화면에 붙이지 못해 일반 화면으로 열었어요.', String(reason).slice(0, 120))
}

/* ---------------- 바탕화면 마우스 → 대시보드 전달 ---------------- */
let hovering = false, btnDown = false
function toLocal(px, py) {
  // 도우미는 물리 픽셀 좌표 → Electron DIP 좌표로 변환 (모니터 배율 대응)
  const p = IS_WIN ? screen.screenToDipPoint({ x: px, y: py }) : { x: px, y: py }
  return { x: Math.round(p.x - origin.x), y: Math.round(p.y - origin.y) }
}
function onInput(line) {
  if (!win || win.isDestroyed()) return
  const wc = win.webContents
  const [t, a, b, c] = line.trim().split(' ')
  const leave = () => { if (hovering) { hovering = false; wc.sendInputEvent({ type: 'mouseLeave', x: -1, y: -1 }) } }
  if (t === 'L') return leave()
  if (!['M', 'D', 'U', 'W'].includes(t)) return
  const { x, y } = toLocal(+a, +b)
  const inside = x >= 0 && y >= 0 && x < origin.width && y < origin.height
  if (!inside && t !== 'U') { if (t === 'M') leave(); return }
  try {
    // 버튼을 누른 채 움직이면 드래그로 인식되도록 leftButtonDown 표시
    if (t === 'M') { hovering = true; wc.sendInputEvent({ type: 'mouseMove', x, y, modifiers: btnDown ? ['leftButtonDown'] : [] }) }
    else if (t === 'D') { btnDown = true; wc.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }) }
    else if (t === 'U') { btnDown = false; wc.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }) }
    else if (t === 'W') {
      const d = +c || 0
      wc.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: 0, deltaY: d, wheelTicksX: 0, wheelTicksY: d / 120, canScroll: true })
    }
  } catch {}
}

function runInPage(action) {
  if (!win || win.isDestroyed()) return
  win.webContents.executeJavaScript(`window.InfoDesk && window.InfoDesk.${action}`).catch(() => {})
}

/* ---------------- 설정 / 특별한 날 팝업 ---------------- */
function openPopup(kind) {
  kind = kind === 'events' ? 'events' : 'settings'
  const url = APP_URL + '?mode=popup&open=' + kind
  const title = kind === 'events' ? 'InfoDesk · 특별한 날 추가' : 'InfoDesk · 설정'
  if (popup && !popup.isDestroyed()) { popup.setTitle(title); popup.loadURL(url); popup.show(); popup.focus(); return }
  const wa = targetDisplay().workArea
  const w = 600, h = Math.min(kind === 'events' ? 760 : 920, wa.height - 40)
  popup = new BrowserWindow({
    x: Math.round(wa.x + (wa.width - w) / 2), y: Math.round(wa.y + (wa.height - h) / 2), width: w, height: h,
    show: false, title, icon: ICON(), autoHideMenuBar: true, alwaysOnTop: true,
    minimizable: false, maximizable: false, backgroundColor: '#111111', webPreferences: WEB_PREFS()
  })
  popup.setMenu(null)
  popup.on('page-title-updated', (e) => e.preventDefault()) // 창 제목 유지
  externalLinks(popup)
  popup.loadURL(url)
  popup.once('ready-to-show', () => { popup.show(); popup.focus() })
  popup.on('closed', () => { popup = null; runInPage('previewZone(null)') })
}

/* ---------------- 트레이 아이콘 ---------------- */
const THEMES = [['dark', '검은 화면'], ['light', '흰 화면'], ['cyan', '시안'], ['pink', '분홍'], ['lightred', '연빨강'], ['sky', '연하늘'], ['auto', '자동 (낮/밤)']]

function balloon(title, content) {
  if (tray && IS_WIN) try { tray.displayBalloon({ iconType: 'info', title, content: content || ' ' }) } catch {}
}

function autoStartPath() { return process.env.PORTABLE_EXECUTABLE_FILE || process.execPath }
function isAutoStart() { try { return app.getLoginItemSettings({ path: autoStartPath() }).openAtLogin } catch { return false } }
// 자동 실행 등록 (매 실행마다 현재 exe 경로로 갱신 → 파일을 옮겨도 다시 맞춰짐)
function applyAutoStart() {
  if (!IS_WIN || !app.isPackaged) return
  try { app.setLoginItemSettings({ openAtLogin: !!prefs.autoStart, path: autoStartPath(), args: [] }) } catch (e) { console.warn(e) }
}

async function buildMenu() {
  const ask = async (expr, def) => { try { return (await win.webContents.executeJavaScript(expr)) ?? def } catch { return def } }
  const theme = await ask('window.InfoDesk ? window.InfoDesk.getTheme() : "dark"', 'dark')
  const zone = await ask('window.InfoDesk ? window.InfoDesk.getIconZone() : [100,100]', [100, 100])
  const lock = await ask('window.InfoDesk && window.InfoDesk.getLock ? window.InfoDesk.getLock() : false', false)
  const ZONES = [['없음', 0, 0], ['왼쪽 1줄', 100, 0], ['왼쪽 2줄', 200, 0], ['왼쪽 3줄', 300, 0], ['양쪽 1줄', 100, 100], ['양쪽 2줄', 200, 200], ['오른쪽 1줄', 0, 100], ['오른쪽 2줄', 0, 200]]
  const displays = screen.getAllDisplays()
  const cur = targetDisplay()
  return Menu.buildFromTemplate([
    { label: 'InfoDesk 정보 바탕화면  ·  feat. 구냥 길드', enabled: false },
    { type: 'separator' },
    { label: '⚙️  설정', click: () => openPopup('settings') },
    { label: '📅  특별한 날 추가', click: () => openPopup('events') },
    { label: '🔄  새로고침', click: () => runInPage('refresh()') },
    { type: 'separator' },
    { label: '🎨  테마', submenu: THEMES.map(([k, n]) => ({ label: n, type: 'radio', checked: theme === k, click: () => runInPage(`setTheme(${JSON.stringify(k)})`) })) },
    {
      label: '📁  아이콘 공간 (양옆 비우기)',
      submenu: [
        ...ZONES.map(([n, l, r]) => ({ label: `${n}${l || r ? `  (${l}px / ${r}px)` : ''}`, type: 'radio', checked: zone[0] === l && zone[1] === r, click: () => runInPage(`setIconZone(${l}, ${r})`) })),
        { type: 'separator' },
        { label: '직접 조절하기…', click: () => openPopup('settings') }
      ]
    },
    { label: '🧩  패널 배치 초기화', click: () => runInPage('resetLayout()') },
    { label: '🔒  패널 위치 잠금', type: 'checkbox', checked: !!lock, click: (item) => runInPage(`setLock(${item.checked})`) },
    {
      label: '🖥️  표시할 모니터', enabled: displays.length > 1,
      submenu: displays.map((d, i) => ({
        label: `모니터 ${i + 1}  (${d.size.width}×${d.size.height})${d.id === screen.getPrimaryDisplay().id ? ' · 주 모니터' : ''}`,
        type: 'radio', checked: d.id === cur.id,
        click: () => { prefs.displayId = d.id; savePrefs(); createWindow() }
      }))
    },
    { type: 'separator' },
    {
      label: '🖱️  바탕화면에서 클릭 사용', type: 'checkbox', checked: !!prefs.input, enabled: IS_WIN && !fallback,
      click: (item) => { prefs.input = item.checked; savePrefs(); createWindow() }
    },
    {
      label: 'Windows 시작 시 자동 실행', type: 'checkbox', checked: IS_WIN && app.isPackaged ? isAutoStart() : !!prefs.autoStart, enabled: IS_WIN,
      click: (item) => { prefs.autoStart = item.checked; savePrefs(); applyAutoStart(); balloon(item.checked ? '✅ Windows 시작 시 자동으로 실행돼요' : '자동 실행을 껐어요') }
    },
    { type: 'separator' },
    { label: '⏻  InfoDesk 종료', click: quitApp }
  ])
}

function createTray() {
  let img = nativeImage.createFromPath(ICON())
  if (img.isEmpty()) img = nativeImage.createFromPath(res('icon.png'))
  tray = new Tray(img)
  tray.setToolTip('InfoDesk feat. 구냥 길드\n클릭: 메뉴 · 더블클릭: 설정')
  const pop = async () => tray.popUpContextMenu(await buildMenu())
  tray.on('click', pop)
  tray.on('right-click', pop)
  tray.on('double-click', () => openPopup('settings'))
}

function quitApp() {
  quitting = true
  killHelper()
  globalShortcut.unregisterAll()
  if (tray) { tray.destroy(); tray = null }
  if (popup && !popup.isDestroyed()) popup.destroy()
  if (win && !win.isDestroyed()) win.destroy()
  app.quit()
}

/* ---------------- IPC (페이지 안 버튼) ---------------- */
ipcMain.on('infodesk:quit', async () => {
  const r = await dialog.showMessageBox({ type: 'question', title: 'InfoDesk', message: 'InfoDesk 를 종료할까요?', buttons: ['종료', '취소'], defaultId: 0, cancelId: 1, noLink: true })
  if (r.response === 0) quitApp()
})
ipcMain.on('infodesk:popup', (_e, kind) => openPopup(kind))
ipcMain.on('infodesk:popup-close', (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w && w === popup) w.close() })
ipcMain.on('infodesk:preview-zone', (_e, l, r) => runInPage(`previewZone(${+l || 0}, ${+r || 0})`))
ipcMain.handle('infodesk:info', () => ({ fallback, input: prefs.input, platform: process.platform, version: app.getVersion() }))

/* ---------------- 시작 ---------------- */
app.whenReady().then(() => {
  loadPrefs()
  delete prefs.mode // 이전 버전의 창 모드 설정 정리
  applyAutoStart()
  registerProtocol()
  createTray()
  createWindow()

  // 비상 단축키
  globalShortcut.register('Control+Alt+Q', quitApp)                  // 즉시 종료
  globalShortcut.register('Control+Alt+S', () => openPopup('settings')) // 설정

  // 해상도·모니터 구성이 바뀌면 다시 배치
  let t
  const relayout = () => { clearTimeout(t); t = setTimeout(() => { if (!quitting) createWindow() }, 1200) }
  screen.on('display-metrics-changed', relayout)
  screen.on('display-added', relayout)
  screen.on('display-removed', relayout)

  if (prefs.firstRun) {
    prefs.firstRun = false; savePrefs()
    setTimeout(() => balloon('InfoDesk 가 실행 중이에요 🎉', '바탕화면에서 바로 클릭할 수 있어요. 오른쪽 아래 아이콘으로 설정·종료할 수 있어요. (비상 종료: Ctrl+Alt+Q)'), 2500)
  }
})

app.on('second-instance', () => openPopup('settings'))
app.on('window-all-closed', (e) => { if (!quitting) e.preventDefault() })
app.on('before-quit', () => { quitting = true; killHelper() })

process.on('uncaughtException', (e) => {
  console.error(e)
  try { dialog.showErrorBox('InfoDesk 오류', String(e && e.stack || e)) } catch {}
})

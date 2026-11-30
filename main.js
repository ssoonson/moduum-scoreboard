// 앱의 "창"을 담당하는 파일: 항상 위에 띄우기, 펼치기/접기 크기 조절
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');
const fs = require('fs');

const HANDLE_W = 18;   // 접혔을 때 손잡이 폭
const HANDLE_H = 120;  // 접혔을 때 손잡이 높이
const PANEL_W = 360;   // 펼쳤을 때 폭

let win;
let expandedHeight = null; // 펼쳐져 있으면 그 높이, 접혀 있으면 null

// ---------- 어느 모니터에 띄울지 (주모니터 / 보조모니터) ----------
// 선택은 %APPDATA%\moduum-scoreboard\settings.json 에 저장해서 다음에 켤 때도 유지
const settingsFile = () => path.join(app.getPath('userData'), 'settings.json');
let monitor = 'primary'; // 'primary' 또는 'secondary'

function loadSettings() {
  try {
    const s = JSON.parse(fs.readFileSync(settingsFile(), 'utf8'));
    if (s.monitor === 'secondary') monitor = 'secondary';
  } catch (e) { /* 저장된 설정이 없으면 주모니터 */ }
}
function saveSettings() {
  try { fs.writeFileSync(settingsFile(), JSON.stringify({ monitor })); } catch (e) { /* 무시 */ }
}

function secondaryDisplay() {
  const primaryId = screen.getPrimaryDisplay().id;
  return screen.getAllDisplays().find((d) => d.id !== primaryId) || null;
}

// 보조모니터를 골랐는데 연결이 안 되어 있으면 주모니터에 띄움
function targetDisplay() {
  return (monitor === 'secondary' && secondaryDisplay()) || screen.getPrimaryDisplay();
}

function workArea() {
  return targetDisplay().workArea; // 작업표시줄을 뺀 화면 영역
}

// 현재 상태(접힘/펼침) 그대로 선택된 모니터 오른쪽에 다시 배치
function place() {
  if (!win) return;
  win.setBounds(expandedHeight === null ? collapsedBounds() : expandedBounds(expandedHeight));
}

function monitorState() {
  return { monitor, hasSecondary: !!secondaryDisplay() };
}
function sendMonitorState() {
  if (win) win.webContents.send('monitor-state', monitorState());
}

function collapsedBounds() {
  const a = workArea();
  return {
    x: a.x + a.width - HANDLE_W,
    y: Math.round(a.y + (a.height - HANDLE_H) / 2),
    width: HANDLE_W,
    height: HANDLE_H,
  };
}

function expandedBounds(wantedHeight) {
  const a = workArea();
  const height = Math.min(Math.max(Math.round(wantedHeight), 200), a.height - 20);
  return {
    x: a.x + a.width - PANEL_W,
    y: Math.round(a.y + (a.height - height) / 2),
    width: PANEL_W,
    height,
  };
}

function createWindow() {
  win = new BrowserWindow({
    ...collapsedBounds(),
    frame: false,          // 제목표시줄 없음
    transparent: true,     // 둥근 모서리를 위해 투명 배경
    resizable: false,
    skipTaskbar: true,     // 작업표시줄에 안 보이게
    alwaysOnTop: true,
    focusable: false,      // 클릭해도 PPT 등의 포커스를 뺏지 않음
    hasShadow: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
    },
  });
  win.setAlwaysOnTop(true, 'screen-saver'); // 전체화면 슬라이드쇼 위에도 표시
  win.loadFile('index.html');
}

ipcMain.on('expand', (_e, height) => { expandedHeight = height; place(); });
ipcMain.on('collapse', () => { expandedHeight = null; place(); });
ipcMain.handle('get-monitor', () => monitorState());
ipcMain.on('set-monitor', (_e, which) => {
  monitor = which === 'secondary' ? 'secondary' : 'primary';
  saveSettings();
  place();
  sendMonitorState();
  if (win) win.webContents.send('peek'); // 옮겨 간 화면에서 잠깐 펼쳐서 위치를 알려 줌
});
ipcMain.on('set-focusable', (_e, focusable) => {
  if (!win) return;
  win.setFocusable(focusable); // 이름을 입력할 때만 키보드 입력을 받음
  if (focusable) win.focus();
});
ipcMain.on('quit', () => app.quit());

// 앱이 두 번 실행되지 않도록
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  // 이미 켜져 있는데 또 실행하면, 켜져 있는 점수판을 잠깐 펼쳐서 위치를 알려 줌
  app.on('second-instance', () => {
    if (win) win.webContents.send('peek');
  });
  app.whenReady().then(() => {
    loadSettings();
    createWindow();
    // 모니터를 꽂거나 빼거나 해상도를 바꾸면 위치를 다시 맞춤
    const onDisplayChange = () => { place(); sendMonitorState(); };
    screen.on('display-added', onDisplayChange);
    screen.on('display-removed', onDisplayChange);
    screen.on('display-metrics-changed', onDisplayChange);
  });
  app.on('window-all-closed', () => app.quit());
}

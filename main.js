// 앱의 "창"을 담당하는 파일: 항상 위에 띄우기, 펼치기/접기 크기 조절
const { app, BrowserWindow, ipcMain, screen } = require('electron');
const path = require('path');

const HANDLE_W = 18;   // 접혔을 때 손잡이 폭
const HANDLE_H = 120;  // 접혔을 때 손잡이 높이
const PANEL_W = 360;   // 펼쳤을 때 폭

let win;

function workArea() {
  return screen.getPrimaryDisplay().workArea; // 작업표시줄을 뺀 화면 영역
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

ipcMain.on('expand', (_e, height) => win && win.setBounds(expandedBounds(height)));
ipcMain.on('collapse', () => win && win.setBounds(collapsedBounds()));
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
  app.whenReady().then(createWindow);
  app.on('window-all-closed', () => app.quit());
}
